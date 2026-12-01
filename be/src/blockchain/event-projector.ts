import {Inject,Injectable,Logger,type OnModuleDestroy,type OnModuleInit} from '@nestjs/common';
import {scValToNative,type rpc} from '@stellar/stellar-sdk';
import {PrismaService} from '../database/prisma.service';
import type {PrismaClient} from '../generated/prisma/client';
import {FundReader} from './fund-reader';
import {decodeSettlementEvent} from './settlement-events';
import {decodeOrderEvent} from './order-events';
import {decodeFundEvent} from './fund-events';
import {FundsService} from '../modules/funds/funds.service';
@Injectable()
export class EventProjector implements OnModuleInit,OnModuleDestroy {
  private timer?:NodeJS.Timeout;private running=false;private readonly logger=new Logger(EventProjector.name);
  constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(FundReader) readonly reader:FundReader,@Inject(FundsService) readonly funds:FundsService){}
  onModuleInit(){this.timer=setInterval(()=>void this.tick(),5000);this.timer.unref();void this.tick();}
  onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
  async savePage(contractId:string,page:rpc.Api.GetEventsResponse,version=3){
    const events=page.events.map(event=>version>=6&&scValToNative(event.topic[0]!)==='settlement_changed'?decodeSettlementEvent(event,contractId):version>=5&&scValToNative(event.topic[0]!)==='order_changed'?decodeOrderEvent(event,contractId,this.reader.deployment(contractId).sacId):decodeFundEvent(event,contractId,version));
    if(typeof page.cursor!=='string'||!page.cursor)throw new Error('Missing event pagination cursor');
    await this.db.$transaction(async tx=>{
      for(const e of events){
        await tx.chainEvent.upsert({where:{network_txHash_eventIndex:{network:'testnet',txHash:e.txHash,eventIndex:e.eventIndex}},create:{network:'testnet',...e,projectedAt:new Date()},update:{}});
        if(e.payload.kind==='order_created'||e.payload.kind==='order_paid'){
          const p=e.payload as Record<string,string|null>,key={network:'testnet',contractId,merchantAddress:p.merchantAddress!,orderId:p.orderId!},prior=await tx.orderProjection.findUnique({where:{network_contractId_merchantAddress_orderId:key}});
          if(prior&&(prior.token!==p.token||prior.amountAtomic.toString()!==p.amountAtomic||prior.expiresAt.toString()!==p.expiresAt||prior.createdAt.toString()!==p.createdAt||(prior.paidTxHash&&p.paidAt&&(prior.paidTxHash!==e.txHash||prior.paidFundId?.toString()!==p.paidFundId||prior.paidRequestId?.toString()!==p.paidRequestId))))throw Error('Conflicting order projection');
          const paid=p.paidAt?{paidAt:BigInt(p.paidAt),paidFundId:p.paidFundId,paidRequestId:p.paidRequestId,paidTxHash:e.txHash}:{};
          await tx.orderProjection.upsert({where:{network_contractId_merchantAddress_orderId:key},create:{...key,token:p.token!,amountAtomic:p.amountAtomic!,createdAt:BigInt(p.createdAt!),expiresAt:BigInt(p.expiresAt!),createdTxHash:e.txHash,ledger:e.ledger,...paid},update:p.paidAt?{...paid,ledger:e.ledger}:{} });
        }
        if(e.payload.kind==='request_paid'){
          const p=e.payload,key={network:'testnet',contractId,fundId:p.fundId!,requestId:p.requestId!};
          const prior=await tx.paymentProjection.findUnique({where:{network_contractId_fundId_requestId:key}});
          if(prior&&(prior.txHash!==e.txHash||prior.amountAtomic.toString()!==p.amountAtomic||prior.version!==BigInt(p.version!)))throw new Error('Conflicting payment projection');
          await tx.paymentProjection.upsert({where:{network_contractId_fundId_requestId:key},create:{...key,kind:p.expenseKind??'DIRECT',expenseId:p.expenseId!,version:BigInt(p.version!),recipient:p.recipient!,amountAtomic:p.amountAtomic!,allocations:JSON.parse(p.allocations!),txHash:e.txHash,ledger:e.ledger},update:{}});
        }
      }
      await tx.syncCursor.upsert({where:{network_contractId:{network:'testnet',contractId}},create:{network:'testnet',contractId,lastLedger:BigInt(page.latestLedger),eventCursor:page.cursor},update:{lastLedger:BigInt(page.latestLedger),eventCursor:page.cursor}});
    });
  }
  async tick(){
    if(this.running)return;this.running=true;
    try{
      await this.db.$transaction(async tx=>{
        const locked=await tx.$queryRaw<Array<{locked:boolean}>>`SELECT pg_try_advisory_xact_lock(847263, 3) AS locked`;if(!locked[0]?.locked)return;
        const deployments=this.reader.deployments();
        if((await this.reader.server.getNetwork()).passphrase!==this.reader.config.networkPassphrase)throw new Error('Wrong RPC network');
        for(const d of deployments){
        for(let i=0;i<3;i++){
          const cursor=await this.db.syncCursor.findUnique({where:{network_contractId:{network:'testnet',contractId:d.contractId}}});
          const page=await this.reader.server.getEvents({filters:[{type:'contract',contractIds:[d.contractId]}],limit:100,...(cursor?.eventCursor?{cursor:cursor.eventCursor}:{startLedger:d.deployLedger})});
          await this.savePage(d.contractId,page,d.contractVersion);if(page.events.length<100)break;
        }
        }
        const rows=await this.db.trip.findMany({where:{proposedFundId:{not:null},OR:[{contractId:null},{contractId:{in:deployments.map(d=>d.contractId)}}]},include:{owner:true},orderBy:[{chainCheckedAt:{sort:'asc',nulls:'first'}},{id:'asc'}],take:10});
        for(const row of rows){try{await this.funds.synchronize(row);}catch{await this.db.trip.update({where:{id:row.id},data:{chainCheckedAt:new Date()}});}}
      },{timeout:240000});
    }catch{this.logger.warn('Fund synchronization deferred; retained verified data and event cursor');}
    finally{this.running=false;}
  }
}
