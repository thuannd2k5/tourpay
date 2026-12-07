import {TESTNET_USDC} from '@tourpay/shared-types';
import {BadRequestException,ConflictException,ForbiddenException,Inject,Injectable,ServiceUnavailableException} from '@nestjs/common';
import type {TripChainAction,FundContext,FundDetail,FundEventView} from '@tourpay/shared-types';
import type {PrismaClient} from '../../generated/prisma/client';
import {PrismaService} from '../../database/prisma.service';
import {FundReader} from '../../blockchain/fund-reader';
import {TripsService,type TripActor} from '../trips/trips.service';
@Injectable()
export class FundsService {
  constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(TripsService) readonly trips:TripsService,@Inject(FundReader) readonly reader:FundReader){}
  async project(tripId:string,fund:FundDetail,contractId:string){
    await this.db.$transaction(async tx=>{
      const changed=await tx.trip.updateMany({where:{id:tripId,proposedFundId:fund.id,owner:{walletAddress:fund.ownerAddress},AND:[{OR:[{contractId:null},{contractId}]},{OR:[{fundSyncedLedger:null},{fundSyncedLedger:{lt:BigInt(fund.ledger)}}]}]},data:{network:'testnet',contractId,fundId:fund.id,state:fund.state,fundSyncedLedger:BigInt(fund.ledger),chainCheckedAt:new Date()}});
      if(!changed.count)return;
      for(const address of [...fund.memberAddresses,...fund.invitedAddresses]){
        const u=await tx.user.upsert({where:{walletAddress:address},create:{walletAddress:address},update:{}}),accepted=fund.memberAddresses.includes(address);
        await tx.tripMember.upsert({where:{tripId_userId:{tripId,userId:u.id}},create:{tripId,userId:u.id,acceptedAt:accepted?new Date():null},update:accepted?{acceptedAt:new Date()}: {}});
      }
    });
  }
  async synchronize(row:{id:string;proposedFundId:{toString():string}|null;fundId:{toString():string}|null;contractId:string|null;owner:{walletAddress:string}}){
    if(!row.proposedFundId)throw new BadRequestException('Chuyến đi chưa có mã quỹ');
    let target=row.contractId??undefined;
    if(!target){const intent=await this.db.transactionIntent.findFirst({where:{tripId:row.id,action:'CREATE_FUND',status:{in:['PREPARED','SUBMITTED','PENDING','UNKNOWN','SUCCESS']}},orderBy:{createdAt:'desc'}});const input=intent?.actionInput as Record<string,unknown>|null;if(typeof input?.contractId==='string'&&(intent?.status!=='PREPARED'||intent.expiresAt.getTime()>Date.now()))target=input.contractId;}
    const deployment=this.reader.deployment(target);
    const fund=await this.reader.read(row.proposedFundId.toString(),row.owner.walletAddress,deployment.contractId);
    if(!fund&&row.fundId)throw new ServiceUnavailableException('Không xác minh được quỹ đã liên kết');
    if(fund)await this.project(row.id,fund,deployment.contractId);
    else await this.db.trip.update({where:{id:row.id},data:{chainCheckedAt:new Date()}});
    const latest=await this.db.trip.findUnique({where:{id:row.id},select:{fundSyncedLedger:true}});
    if(fund&&latest?.fundSyncedLedger&&BigInt(fund.ledger)<latest.fundSyncedLedger)throw new ServiceUnavailableException('Dữ liệu Stellar đang chậm hơn lần xác nhận trước. Hãy làm mới.');
    return {assetCode:deployment.sacId===TESTNET_USDC.sacId?'USDC' as const:'DEMOUSD' as const,contractId:deployment.contractId,fund,contractVersion:deployment.contractVersion??2,supportsSpending:deployment.contractVersion>=3,currentContractId:this.reader.deployment().contractId};
  }
  async get(actor:TripActor,id:string):Promise<FundContext>{
    const row=await this.trips.record(actor,id),context=await this.synchronize(row);
    const events=await this.db.chainEvent.findMany({where:{network:'testnet',AND:[{payload:{path:['contractId'],equals:context.contractId}},{payload:{path:['fundId'],equals:row.proposedFundId!.toString()}}]},orderBy:[{ledger:'desc'},{eventIndex:'desc'}],take:30});
    const history:FundEventView[]=events.map(e=>{const p=e.payload as Record<string,unknown>;return {txHash:e.txHash,ledger:e.ledger.toString(),kind:String(p.kind),actor:typeof p.actor==='string'?p.actor:null,amountAtomic:typeof p.amountAtomic==='string'?p.amountAtomic:null};});
    return {...context,history};
  }
  async authorize(address:string,action:TripChainAction){
    const user=await this.db.user.findUnique({where:{walletAddress:address}});if(!user)throw new ForbiddenException('Đăng nhập bằng ví trước');
    const row=await this.trips.record({userId:user.id,address},action.input.tripId);
    const context=await this.synchronize(row);
    if(row.proposedFundId?.toString()!==action.input.fundId||context.contractId!==action.input.contractId)throw new ForbiddenException('Sai quỹ hoặc contract của chuyến đi');
    const {fund}=context,owner=row.owner.walletAddress===address;
    if(action.action==='CREATE_FUND'){if(!owner||fund)throw new ConflictException('Quỹ đã tồn tại hoặc bạn không phải trưởng nhóm');return;}
    if(!fund)throw new ConflictException('Chưa có quỹ trên Stellar');
    if(action.action==='INVITE_MEMBER'){
      if(!owner||fund.state!=='DRAFT')throw new ForbiddenException('Chỉ trưởng nhóm được mời trước khi khóa danh sách');
      if(fund.memberAddresses.includes(action.input.member)||fund.invitedAddresses.includes(action.input.member)||fund.memberAddresses.length+fund.invitedAddresses.length>=10)throw new ConflictException('Ví đã có trong nhóm hoặc nhóm đã đủ 10 người');
    }else if(action.action==='ACCEPT_INVITE'){
      if(fund.state!=='DRAFT'||!fund.invitedAddresses.includes(address))throw new ForbiddenException('Không có lời mời đang chờ cho ví này');
    }else if(action.action==='ACTIVATE_FUND'){
      if(!owner||fund.state!=='DRAFT'||fund.memberAddresses.length<3||fund.invitedAddresses.length)throw new ConflictException('Cần 3–10 thành viên và tất cả lời mời đã được xác nhận');
    }else if(fund.state!=='ACTIVE'||!fund.memberAddresses.includes(address))throw new ForbiddenException('Chỉ thành viên đã xác nhận được góp vào quỹ đang hoạt động');
  }
}
