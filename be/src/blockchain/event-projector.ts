import {cursorCoverage} from './sync-cursor';
import {VerifiedReceiptReader} from './verified-receipt-reader';
import {Inject,Injectable,Logger,Optional,type OnModuleDestroy,type OnModuleInit} from '@nestjs/common';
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
  constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(FundReader) readonly reader:FundReader,@Inject(FundsService) readonly funds:FundsService,@Optional() @Inject(VerifiedReceiptReader) readonly receipts?:VerifiedReceiptReader){}
  onModuleInit(){this.timer=setInterval(()=>void this.tick(),5000);this.timer.unref();void this.tick();}
  onModuleDestroy(){if(this.timer)clearInterval(this.timer);}

  async savePage(contractId:string,page:rpc.Api.GetEventsResponse,version=3,expectedCursor?:string|null){if(typeof page.cursor!=='string'||!page.cursor||!Number.isSafeInteger(page.latestLedger)||page.latestLedger<=0)throw Error('Missing event pagination cursor');return this.persist(contractId,page.events,version,page,expectedCursor);}
  async saveReceipt(contractId:string,events:rpc.Api.EventResponse[],version=3,intentId?:string){return this.persist(contractId,events,version,undefined,undefined,intentId);}
  private async persist(contractId:string,raw:rpc.Api.EventResponse[],version:number,page?:rpc.Api.GetEventsResponse,expectedCursor?:string|null,intentId?:string){
    const events=raw.map(event=>version>=6&&scValToNative(event.topic[0]!)==='settlement_changed'?decodeSettlementEvent(event,contractId):version>=5&&scValToNative(event.topic[0]!)==='order_changed'?decodeOrderEvent(event,contractId,this.reader.deployment(contractId).sacId):decodeFundEvent(event,contractId,version));
    await this.db.$transaction(async tx=>{
      const key={network:'testnet',contractId},prior=page?await tx.syncCursor.findUnique({where:{network_contractId:key}}):null;if(page&&expectedCursor!==undefined&&(prior?.eventCursor??null)!==expectedCursor)throw Error('Event cursor changed during poll');
      for(const e of events){
        await tx.chainEvent.upsert({where:{network_txHash_eventIndex:{network:'testnet',txHash:e.txHash,eventIndex:e.eventIndex}},create:{network:'testnet',...e,projectedAt:new Date()},update:{}});
        if(e.payload.kind==='order_created'||e.payload.kind==='order_paid'){
          const p=e.payload as Record<string,string|null>,key={network:'testnet',contractId,merchantAddress:p.merchantAddress!,orderId:p.orderId!},prior=await tx.orderProjection.findUnique({where:{network_contractId_merchantAddress_orderId:key}});
          if(prior&&e.payload.kind==='order_created'&&prior.createdTxHash&&prior.createdTxHash!==e.txHash)throw Error('Conflicting creation receipt');
          if(prior&&(prior.token!==p.token||prior.amountAtomic.toString()!==p.amountAtomic||prior.expiresAt.toString()!==p.expiresAt||prior.createdAt.toString()!==p.createdAt||(prior.paidTxHash&&p.paidAt&&(prior.paidTxHash!==e.txHash||prior.paidFundId?.toString()!==p.paidFundId||prior.paidRequestId?.toString()!==p.paidRequestId))))throw Error('Conflicting order projection');
          const paid=p.paidAt?{paidAt:BigInt(p.paidAt),paidFundId:p.paidFundId,paidRequestId:p.paidRequestId,paidTxHash:e.txHash}:{};
          await tx.orderProjection.upsert({where:{network_contractId_merchantAddress_orderId:key},create:{...key,token:p.token!,amountAtomic:p.amountAtomic!,createdAt:BigInt(p.createdAt!),expiresAt:BigInt(p.expiresAt!),createdTxHash:p.paidAt?null:e.txHash,ledger:e.ledger,...paid},update:p.paidAt?{...paid,ledger:e.ledger}:{createdTxHash:e.txHash} });
        }
        if(e.payload.kind==='request_paid'){
          const p=e.payload,key={network:'testnet',contractId,fundId:p.fundId!,requestId:p.requestId!};
          const prior=await tx.paymentProjection.findUnique({where:{network_contractId_fundId_requestId:key}});
          if(prior&&(prior.txHash!==e.txHash||prior.amountAtomic.toString()!==p.amountAtomic||prior.version!==BigInt(p.version!)))throw new Error('Conflicting payment projection');
          await tx.paymentProjection.upsert({where:{network_contractId_fundId_requestId:key},create:{...key,kind:p.expenseKind??'DIRECT',expenseId:p.expenseId!,version:BigInt(p.version!),recipient:p.recipient!,amountAtomic:p.amountAtomic!,allocations:JSON.parse(p.allocations!),txHash:e.txHash,ledger:e.ledger},update:{}});
        }
      }

      if(intentId){const intent=await tx.transactionIntent.findUnique({where:{id:intentId}});if(!intent||intent.status!=='SUCCESS'||!events.length||events.some(e=>e.txHash!==intent.txHash))throw Error('Receipt does not match successful intent');await tx.transactionIntent.update({where:{id:intentId},data:{eventsIndexedAt:new Date(),eventsRecoveryError:null}});}
      if(page&&(!prior||BigInt(page.latestLedger)>=prior.lastLedger)){
        const verified=cursorCoverage(page.cursor,page.latestLedger).verifiedThroughLedger;
        const sameLedgerOlder=prior?.lastLedger===BigInt(page.latestLedger)&&prior.eventCursor&&/^\d+-\d+$/.test(prior.eventCursor)&&/^\d+-\d+$/.test(page.cursor)&&page.cursor<prior.eventCursor;
        if(!sameLedgerOlder)await tx.syncCursor.upsert({where:{network_contractId:key},create:{...key,lastLedger:BigInt(page.latestLedger),verifiedThroughLedger:verified,eventCursor:page.cursor},update:{lastLedger:BigInt(page.latestLedger),verifiedThroughLedger:verified,eventCursor:page.cursor}});
      }

    });
  }

  async pollDeployment(d:{contractId:string;contractVersion:number;deployLedger:number}){
    const health=await this.reader.server.getHealth();if(health.status!=='healthy'||!Number.isSafeInteger(health.oldestLedger)||health.oldestLedger<=0)throw Error('RPC retention unavailable');
    for(let i=0;i<3;i++){
      let cursor=await this.db.syncCursor.findUnique({where:{network_contractId:{network:'testnet',contractId:d.contractId}}});
      const token=cursor?.eventCursor?.match(/^(\d+)-/),from=token?Number(BigInt(token[1]!)>>32n):d.deployLedger;
      if(from<health.oldestLedger){const gapStart=cursor?.gapStartLedger&&cursor.gapStartLedger<BigInt(from)?cursor.gapStartLedger:BigInt(from),gapEnd=BigInt(health.oldestLedger-1);cursor=await this.db.syncCursor.upsert({where:{network_contractId:{network:'testnet',contractId:d.contractId}},create:{network:'testnet',contractId:d.contractId,lastLedger:gapEnd,eventCursor:null,gapStartLedger:gapStart,gapEndLedger:gapEnd},update:{eventCursor:null,gapStartLedger:gapStart,gapEndLedger:gapEnd}});}
      const page=await this.reader.server.getEvents({filters:[{type:'contract',contractIds:[d.contractId]}],limit:100,...(cursor?.eventCursor?{cursor:cursor.eventCursor}:{startLedger:Math.max(d.deployLedger,health.oldestLedger)})});
      await this.savePage(d.contractId,page,d.contractVersion,cursor?.eventCursor??null);if(cursorCoverage(page.cursor,page.latestLedger).verifiedThroughLedger>=BigInt(page.latestLedger)||page.cursor===cursor?.eventCursor)break;
    }
  }
  async recoverReceipts(){if(this.receipts){const known=await this.db.transactionIntent.findMany({where:{status:'SUCCESS',txHash:{not:null},eventsIndexedAt:null,AND:[{OR:[{eventsRecoveryError:null},{eventsRecoveryError:{not:'HISTORICAL_METADATA_UNAVAILABLE'}},{eventsRecoveryAt:{lt:new Date(Date.now()-86400000)}}]}],OR:[{actionInput:{path:['contractId'],string_starts_with:'C'}},{trip:{contractId:{not:null}}}]},include:{user:true,trip:true},orderBy:[{eventsRecoveryAt:{sort:'asc',nulls:'first'}},{createdAt:'asc'},{id:'asc'}],take:5});for(const row of known){const input=row.actionInput as Record<string,unknown>|null,contractId=typeof input?.contractId==='string'?input.contractId:row.trip?.contractId;if(!contractId)continue;await this.db.transactionIntent.update({where:{id:row.id},data:{eventsRecoveryAt:new Date()}});try{const d=this.reader.deployment(contractId),events=await this.receipts.read(row.user.walletAddress,contractId,row.txHash!,row.confirmedLedger&&Array.isArray(row.verifiedEventsXdr)?{ledger:Number(row.confirmedLedger),eventsXdr:row.verifiedEventsXdr as string[]}:undefined);await this.saveReceipt(contractId,events,d.contractVersion,row.id);}catch(error){await this.db.transactionIntent.update({where:{id:row.id},data:{eventsRecoveryError:(error as {code?:string}).code==='HISTORICAL_METADATA_UNAVAILABLE'?'HISTORICAL_METADATA_UNAVAILABLE':'RECEIPT_TEMPORARILY_UNAVAILABLE'}});this.logger.warn('Recorded receipt recovery deferred; no unverified projection written');}}}}
  async tick(){
    if(this.running)return;this.running=true;
    try{
      await this.db.$transaction(async tx=>{
        const locked=await tx.$queryRaw<Array<{locked:boolean}>>`SELECT pg_try_advisory_xact_lock(847263, 3) AS locked`;if(!locked[0]?.locked)return;
        const deployments=this.reader.deployments();
        if((await this.reader.server.getNetwork()).passphrase!==this.reader.config.networkPassphrase)throw new Error('Wrong RPC network');

        for(const d of deployments){try{await this.pollDeployment(d);}catch{this.logger.warn('Contract event poll deferred; preserved history and cursor');}}
        await this.recoverReceipts();
        const rows=await this.db.trip.findMany({where:{proposedFundId:{not:null},OR:[{contractId:null},{contractId:{in:deployments.map(d=>d.contractId)}}]},include:{owner:true},orderBy:[{chainCheckedAt:{sort:'asc',nulls:'first'}},{id:'asc'}],take:10});
        for(const row of rows){try{await this.funds.synchronize(row);}catch{await this.db.trip.update({where:{id:row.id},data:{chainCheckedAt:new Date()}});}}
      },{timeout:240000});
    }catch{this.logger.warn('Fund synchronization deferred; retained verified data and event cursor');}
    finally{this.running=false;}
  }
}
