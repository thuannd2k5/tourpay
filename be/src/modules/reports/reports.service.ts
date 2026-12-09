import {Optional} from '@nestjs/common';
import {nativeToScVal} from '@stellar/stellar-sdk';
import {TESTNET_USDC,type FundDetail} from '@tourpay/shared-types';
import {decodeFund} from '../../blockchain/fund-decoder';
import {decodeRequest} from '../../blockchain/request-decoder';
import {FxBindingService} from '../fx/fx-binding.service';
import {originalCosts} from './fx-report';
import {Inject,Injectable,ForbiddenException,BadRequestException,ServiceUnavailableException} from '@nestjs/common';import type {PrismaClient} from '../../generated/prisma/client';import {PrismaService} from '../../database/prisma.service';import {TripsService,type TripActor} from '../trips/trips.service';import {FundsService} from '../funds/funds.service';import {FundReader} from '../../blockchain/fund-reader';import {historyFilter,historyEntry,syncView} from './history';import type {HistoryPage,ReportView} from '@tourpay/shared-types';
@Injectable()export class ReportsService {
 constructor(@Inject(PrismaService)readonly db:PrismaClient,@Inject(TripsService)readonly trips:TripsService,@Inject(FundsService)readonly funds:FundsService,@Inject(FundReader)readonly reader:FundReader,@Optional() @Inject(FxBindingService)readonly fx?:FxBindingService){}
 private async context(actor:TripActor,id:string){const row=await this.trips.record(actor,id),c=await this.funds.synchronize(row);if(!c.fund||!c.fund.memberAddresses.includes(actor.address))throw new ForbiddenException('Chỉ thành viên đã xác nhận được xem báo cáo');const latest=await this.db.chainEvent.aggregate({where:historyFilter(c.contractId,c.fund.id).where,_max:{ledger:true}});if(latest._max.ledger&&latest._max.ledger>BigInt(c.fund.ledger))throw new ServiceUnavailableException('Bản đọc quỹ cũ hơn giao dịch đã xác nhận. Hãy làm mới');const cursor=await this.db.syncCursor.findUnique({where:{network_contractId:{network:'testnet',contractId:c.contractId}}});return {...c,fund:c.fund,sync:syncView(cursor,c.fund.ledger)};}
 async get(actor:TripActor,id:string):Promise<ReportView>{const c=await this.context(actor,id),f=c.fund;const r=await this.reader.query(actor.address,'reconciliation',[],c.contractId),v=r.value;if(r.ledger<Number(f.ledger)||!Array.isArray(v)||v.length!==3||v.some(n=>typeof n!=='bigint')||v[0]<0n||v[1]<0n||v[2]!==v[0]-v[1]||v[0]<v[1])throw new ServiceUnavailableException('Chưa đối soát được tài sản contract');const members=f.memberAddresses.map(address=>{const contributionAtomic=f.contributions.find(m=>m.address===address)?.amountAtomic??'0',costAtomic=f.expenses?.find(m=>m.address===address)?.amountAtomic??'0';return {address,contributionAtomic,costAtomic,netAtomic:String(BigInt(contributionAtomic)-BigInt(costAtomic))};}),contributed=members.reduce((s,m)=>s+BigInt(m.contributionAtomic),0n),cost=members.reduce((s,m)=>s+BigInt(m.costAtomic),0n),outstanding=BigInt(f.outstandingAtomic??'0');if(cost<outstanding)throw new ServiceUnavailableException('Chi phí chưa khớp nghĩa vụ ứng trước');return {...await this.originals(actor,id,c.contractId,f,cost),contractId:c.contractId,fund:f,totals:{contributedAtomic:String(contributed),costAtomic:String(cost),paidOutAtomic:String(cost-outstanding),outstandingAtomic:String(outstanding),settlementDepositsAtomic:f.settlementDepositsAtomic??'0',settlementRefundsAtomic:f.settlementRefundsAtomic??'0'},members,reconciliation:{actualAtomic:String(v[0]),accountedAtomic:String(v[1]),surplusAtomic:String(v[2]),ledger:String(r.ledger)},sync:c.sync};}
 async history(actor:TripActor,id:string,query:Record<string,string|undefined>={}):Promise<HistoryPage>{const c=await this.context(actor,id),{where,limit}=historyFilter(c.contractId,c.fund.id,query);if(query.cursor&&!await this.db.chainEvent.findFirst({where:{AND:[where,{id:query.cursor}]}}))throw new BadRequestException('Trang lịch sử không thuộc bộ lọc hiện tại');const rows=await this.db.chainEvent.findMany({where,orderBy:[{ledger:'desc'},{eventIndex:'desc'},{id:'desc'}],take:limit+1,...(query.cursor?{cursor:{id:query.cursor},skip:1}:{})});return {assetCode:c.fund.assetCode,items:await Promise.all(rows.slice(0,limit).map(async row=>({...historyEntry(row),...(this.fx?{fx:await this.fx.verifyHistoryMetadata(id,c.contractId,row.payload as Record<string,unknown>,row.txHash).catch(()=>({status:'MISSING'} as const))}:{})}))),nextCursor:rows.length>limit?rows[limit-1]!.id:null,sync:c.sync};}

 private async originals(actor:TripActor,tripId:string,contractId:string,fund:FundDetail,cost:bigint){
  if(!this.fx||fund.assetCode!=='USDC')return {};
  const empty={originalTotalsByCurrency:{},originals:{complete:false,unverifiedCount:0}};
  try{const d=this.reader.deployment(contractId);if(d.sacId!==TESTNET_USDC.sacId||d.contractVersion<3)return empty;
   const requests:import('@tourpay/shared-types').RequestView[]=[];let count=100;
   for(let offset=0;offset<count;offset+=20){
    const r=await this.reader.query(actor.address,'request_context',[nativeToScVal(BigInt(fund.id),{type:'u64'}),nativeToScVal(offset,{type:'u32'}),nativeToScVal(20,{type:'u32'})],contractId);
    if(r.ledger<Number(fund.ledger)||!Array.isArray(r.value)||r.value.length!==4)throw Error('stale');const [raw,items,time,n]=r.value;
    if(!Array.isArray(items)||items.length>20||typeof time!=='bigint'||!Number.isInteger(n)||n<0||n>100||offset>0&&n!==count||items.length!==Math.min(20,n-offset))throw Error('page');count=n;
    const current=decodeFund(raw,fund.id,fund.ownerAddress,r.ledger,d.contractVersion,'USDC');
    for(const key of ['balanceAtomic','reservedAtomic','spentAtomic','outstandingAtomic','settlementDepositsAtomic','settlementRefundsAtomic'] as const)if(current[key]!==fund[key])throw Error('Fund changed');
    requests.push(...items.map(item=>decodeRequest(item,fund.id,d.sacId,fund.memberAddresses,d.contractVersion)));
   }
   if(new Set(requests.map(r=>r.id)).size!==requests.length)throw Error('duplicate');
   const enriched=await Promise.all(requests.map(async request=>({...request,fx:await this.fx!.verifyRequestMetadata({kind:'REQUEST',network:'testnet',tripId,contractId,fundId:fund.id,requestId:request.id,requestVersion:request.version},request).catch(()=>({status:'MISSING'} as const))})));
   return originalCosts(enriched,cost);
  }catch{return empty;}
 }
}
