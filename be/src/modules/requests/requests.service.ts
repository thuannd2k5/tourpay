import {FxBindingService} from '../fx/fx-binding.service';
import {hasFxMarker} from '../fx/fx-binding';
import {OrdersService} from '../merchants/orders.service';
import {BadRequestException,ConflictException,ForbiddenException,Inject,Injectable,ServiceUnavailableException,Optional} from '@nestjs/common';
import {nativeToScVal} from '@stellar/stellar-sdk';
import type {PrismaClient} from '../../generated/prisma/client';
import type {RequestAction,RequestsContext,RequestView} from '@tourpay/shared-types';
import {PrismaService} from '../../database/prisma.service';
import {TripsService,type TripActor} from '../trips/trips.service';
import {FundsService} from '../funds/funds.service';
import {FundReader} from '../../blockchain/fund-reader';
import {decodeRequest} from '../../blockchain/request-decoder';
import {decodeExpense} from '../../blockchain/expense-decoder';
import {decodeFund} from '../../blockchain/fund-decoder';
import {authorizeRequestAction} from './request-rules';
@Injectable()
export class RequestsService {
  constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(TripsService) readonly trips:TripsService,@Inject(FundsService) readonly funds:FundsService,@Inject(FundReader) readonly reader:FundReader,@Optional() @Inject(OrdersService) readonly orders?:OrdersService,@Optional() @Inject(FxBindingService) readonly fx?:FxBindingService){}
  async get(actor:TripActor,tripId:string,offset=0):Promise<RequestsContext>{
    if(!Number.isInteger(offset)||offset<0||offset>100)throw new BadRequestException('Trang yêu cầu không hợp lệ');
    const row=await this.trips.record(actor,tripId),context=await this.funds.synchronize(row);
    if(!context.fund||!context.supportsSpending)throw new ConflictException('Quỹ này chưa hỗ trợ yêu cầu chi. Hãy tạo chuyến đi mới để thử thanh toán');
    const d=this.reader.deployment(context.contractId),result=await this.reader.query(row.owner.walletAddress,'request_context',[nativeToScVal(BigInt(context.fund.id),{type:'u64'}),nativeToScVal(offset,{type:'u32'}),nativeToScVal(20,{type:'u32'})],d.contractId);
    if(BigInt(result.ledger)<BigInt(context.fund.ledger))throw new ServiceUnavailableException('Dữ liệu yêu cầu cũ hơn lần xác nhận quỹ. Hãy làm mới.');
    if(!Array.isArray(result.value)||result.value.length!==4)throw new ServiceUnavailableException('Chưa xác minh được danh sách yêu cầu');
    const [rawFund,rawRequests,time,count]=result.value;
    if(!Array.isArray(rawRequests)||rawRequests.length>20||typeof time!=='bigint'||time<0n||!Number.isInteger(count)||count<0||count>100)throw new ServiceUnavailableException('Dữ liệu yêu cầu không hợp lệ');
    const fund=decodeFund(rawFund,context.fund.id,row.owner.walletAddress,result.ledger,d.contractVersion,context.fund.assetCode),requests=rawRequests.map(r=>decodeRequest(r,fund.id,d.sacId,fund.memberAddresses,d.contractVersion));
    await this.funds.project(tripId,fund,d.contractId);
    const latest=await this.db.trip.findUnique({where:{id:tripId},select:{fundSyncedLedger:true}});
    if(latest?.fundSyncedLedger&&BigInt(fund.ledger)<latest.fundSyncedLedger)throw new ServiceUnavailableException('Dữ liệu yêu cầu cũ hơn lần xác nhận trước. Hãy làm mới.');
    const knownPayment=await this.db.paymentProjection.aggregate({where:{network:'testnet',contractId:d.contractId,fundId:fund.id},_max:{ledger:true}});
    if(knownPayment._max.ledger&&BigInt(fund.ledger)<knownPayment._max.ledger)throw new ServiceUnavailableException('Dữ liệu yêu cầu cũ hơn biên nhận thanh toán đã xác minh. Hãy làm mới.');
    const payments=await this.db.paymentProjection.findMany({where:{network:'testnet',contractId:d.contractId,fundId:fund.id,requestId:{in:requests.map(r=>r.id)}}});
    return {contractId:d.contractId,fund,requests:await Promise.all(requests.map(async r=>({...r,fx:await this.metadata(tripId,d.contractId,r),txHash:payments.find(p=>p.requestId.toString()===r.id)?.txHash??null}))),chainTimestamp:time.toString(),nextOffset:offset+requests.length<count?offset+requests.length:null};
  }
  private async metadata(tripId:string,contractId:string,request:RequestView):Promise<import('@tourpay/shared-types').FxMetadataResult>{
    if(!this.fx)return {status:hasFxMarker(request.input.memo)?'MISSING':'NONE'};
    try{return await this.fx.verifyRequestMetadata({kind:'REQUEST',network:'testnet',tripId,contractId,fundId:request.fundId,requestId:request.id,requestVersion:request.version},request);}catch{return {status:'MISSING'};}
  }
  async authorize(address:string,action:RequestAction){
    const user=await this.db.user.findUnique({where:{walletAddress:address}});if(!user)throw new ForbiddenException('Đăng nhập bằng ví trước');
    const actor={userId:user.id,address},context=await this.get(actor,action.input.tripId);
    if(context.contractId!==action.input.contractId||context.fund.id!==action.input.fundId)throw new ForbiddenException('Sai quỹ hoặc contract');
    const row=await this.trips.record(actor,action.input.tripId),d=this.reader.deployment(context.contractId);
    const result=await this.reader.query(row.owner.walletAddress,'get_request',[nativeToScVal(BigInt(context.fund.id),{type:'u64'}),nativeToScVal(BigInt(action.input.requestId),{type:'u64'})],d.contractId);
    const request:RequestView|null=result.value===null?null:decodeRequest(result.value,context.fund.id,d.sacId,context.fund.memberAddresses,d.contractVersion);
    authorizeRequestAction(address,action,context.fund,request,BigInt(context.chainTimestamp));
    if(request&&['APPROVE_REQUEST','EXECUTE_REQUEST'].includes(action.action)){const fx=await this.metadata(action.input.tripId,d.contractId,request);if(fx.status!=='NONE'&&fx.status!=='VERIFIED')throw new ConflictException('Chưa xác minh được thông tin quy đổi. Chưa thể duyệt hoặc thanh toán.');}
    const qrCreate=action.action==='CREATE_QR_REQUEST';
    if(qrCreate||request?.kind==='QR'&&['APPROVE_REQUEST','EXECUTE_REQUEST','REVISE_REQUEST'].includes(action.action)){
      if(!this.orders||d.contractVersion<5)throw new ConflictException('Quỹ chưa hỗ trợ QR');const reference=qrCreate?action.input.orderRef:request!.orderRef!,input='request' in action.input?action.input.request:request!.input;await this.orders.payable(address,d.contractId,reference,input,qrCreate?undefined:request!.expiresAt);
    }
    const create=action.action==='CREATE_REIMBURSEMENT_REQUEST';
    if(create||((action.action==='APPROVE_REQUEST'||action.action==='EXECUTE_REQUEST')&&request?.kind==='REIMBURSEMENT')){
      if(d.contractVersion<4)throw new ConflictException('Quỹ chưa hỗ trợ hoàn ứng');
      const expenseId=create?action.input.expenseId:request!.advanceExpenseId!,meta=await this.db.advanceMetadata.findFirst({where:{tripId:action.input.tripId,contractId:d.contractId,fundId:context.fund.id,expenseId},include:{upload:true,creator:true}});
      let proof=create?action.input.proofHash:'';
      if(!create){const e=await this.reader.query(row.owner.walletAddress,'get_expense',[nativeToScVal(BigInt(context.fund.id),{type:'u64'}),nativeToScVal(BigInt(expenseId),{type:'u64'})],d.contractId);const expense=decodeExpense(e.value,context.fund.id,context.fund.memberAddresses);if(expense.requestId!==request!.id||expense.claimantAddress!==request!.creatorAddress)throw new ConflictException('Khoản ứng không khớp yêu cầu');proof=expense.proofHash;}
      if(!meta||meta.creator.walletAddress!==(create?address:request!.creatorAddress)||meta.upload.tripId!==action.input.tripId||meta.upload.uploaderId!==meta.creatorId||meta.upload.status!=='COMPLETE'||meta.upload.sha256!==proof)throw new ForbiddenException('Hóa đơn chưa được xác minh hoặc không khớp khoản ứng');
    }
  }
}
