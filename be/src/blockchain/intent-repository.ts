import { ConflictException,Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { PrismaClient, Prisma } from '../generated/prisma/client';
export type IntentRecord=Prisma.TransactionIntentGetPayload<{include:{user:true}}>;
export interface NewIntent { actor:string;clientRequestId:string;capabilityHash:string;payloadHash:string;unsignedXdr:string;txHash:string;expiresAt:Date;action:string;tripId?:string;actionInput?:Prisma.InputJsonObject;fxBindingId?:string }
@Injectable()
export class IntentRepository {
  constructor(@Inject(PrismaService) readonly db:PrismaClient) {}
  findById(id:string) {return this.db.transactionIntent.findUnique({where:{id},include:{user:true}});}
  findByClientId(clientRequestId:string) {return this.db.transactionIntent.findUnique({where:{clientRequestId},include:{user:true}});}
  async expirePrepared(actor:string) {
    await this.db.transactionIntent.updateMany({where:{user:{walletAddress:actor},status:'PREPARED',broadcastAt:null,expiresAt:{lt:new Date()},capabilityHash:{not:null}},data:{status:'EXPIRED',errorCode:'NOT_SUBMITTED_BEFORE_EXPIRY'}});
  }
  findActive(actor:string) {return this.db.transactionIntent.findFirst({where:{user:{walletAddress:actor},network:'testnet',capabilityHash:{not:null},status:{in:['PREPARED','SUBMITTED','PENDING','UNKNOWN']}},include:{user:true}});}
  async create(input:NewIntent) {
    const user=await this.db.user.upsert({where:{walletAddress:input.actor},create:{walletAddress:input.actor},update:{}});
    return this.db.$transaction(async tx=>{
      if(input.fxBindingId){const now=new Date(),bound=await tx.fxBinding.updateMany({where:{id:input.fxBindingId,ownerUserId:user.id,acceptedClientRequestId:null,expiresAt:{gt:now}},data:{acceptedClientRequestId:input.clientRequestId,acceptedAt:now}});if(bound.count!==1)throw new ConflictException('Bản xem lại đã hết hạn hoặc đã dùng cho lượt ký khác');}
      return tx.transactionIntent.create({data:{userId:user.id,network:'testnet',action:input.action,tripId:input.tripId,actionInput:input.actionInput,unsignedXdr:input.unsignedXdr,txHash:input.txHash,expiresAt:input.expiresAt,clientRequestId:input.clientRequestId,capabilityHash:input.capabilityHash,payloadHash:input.payloadHash,fxBindingId:input.fxBindingId},include:{user:true}});
    });
  }
  async abandonPrepared(id:string){
    const result=await this.db.transactionIntent.updateMany({where:{id,status:'PREPARED',broadcastAt:null,signedXdr:null},data:{status:'CANCELLED',errorCode:null,txHash:null}});
    return result.count===1;
  }
  async markBroadcast(id:string,signedXdr:string) {
    const now=new Date();
    const result=await this.db.transactionIntent.updateMany({where:{id,status:'PREPARED',broadcastAt:null},data:{status:'SUBMITTED',broadcastAt:now,lastBroadcastAt:now,signedXdr,errorCode:null}});
    return result.count===1;
  }
  async claimRetry(id:string) {
    const result=await this.db.transactionIntent.updateMany({where:{id,status:{in:['SUBMITTED','PENDING','UNKNOWN']},signedXdr:{not:null},expiresAt:{gt:new Date()},OR:[{lastBroadcastAt:null},{lastBroadcastAt:{lt:new Date(Date.now()-15000)}}]},data:{lastBroadcastAt:new Date()}});
    return result.count===1;
  }
  async update(id:string,data:{status:'PENDING'|'UNKNOWN'|'SUCCESS'|'FAILED'|'EXPIRED';errorCode?:string|null;confirmedLedger?:bigint;verifiedEventsXdr?:Prisma.InputJsonArray}) {
    await this.db.transactionIntent.updateMany({where:{id,status:{notIn:['SUCCESS','FAILED','EXPIRED','CANCELLED']}},data});
    return this.findById(id);
  }
  listUnsettled() {return this.db.transactionIntent.findMany({where:{broadcastAt:{not:null},capabilityHash:{not:null},status:{in:['SUBMITTED','PENDING','UNKNOWN']}},include:{user:true},orderBy:[{updatedAt:'asc'},{id:'asc'}],take:20});}
  withReconciliationLock(work:()=>Promise<void>) {
    return this.db.$transaction(async tx=>{
      const rows=await tx.$queryRaw<Array<{locked:boolean}>>`SELECT pg_try_advisory_xact_lock(847263, 2) AS locked`;
      if(rows[0]?.locked) await work();
    },{timeout:240000});
  }
}
