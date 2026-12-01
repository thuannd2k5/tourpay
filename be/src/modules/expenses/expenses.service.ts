import {BadRequestException,ConflictException,ForbiddenException,Inject,Injectable,ServiceUnavailableException} from '@nestjs/common';
import type {PrismaClient} from '../../generated/prisma/client';
import {PrismaService} from '../../database/prisma.service';
import {TripsService,type TripActor} from '../trips/trips.service';
import {FundsService} from '../funds/funds.service';
import {FundReader} from '../../blockchain/fund-reader';
import {decodeFund} from '../../blockchain/fund-decoder';
import {decodeRequest} from '../../blockchain/request-decoder';
import {decodeExpense} from '../../blockchain/expense-decoder';
import {nativeToScVal} from '@stellar/stellar-sdk';
import type {ExpensesContext} from '@tourpay/shared-types';
@Injectable()
export class ExpensesService {
 constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(TripsService) readonly trips:TripsService,@Inject(FundsService) readonly funds:FundsService,@Inject(FundReader) readonly reader:FundReader){}
 private async context(actor:TripActor,tripId:string){const row=await this.trips.record(actor,tripId),context=await this.funds.synchronize(row);if(!context.fund||context.contractVersion<4)throw new ConflictException('Quỹ này chưa hỗ trợ hoàn ứng. Hãy dùng quỹ demo Mốc 5');if(!context.fund.memberAddresses.includes(actor.address))throw new ForbiddenException('Chỉ thành viên đã xác nhận được thao tác khoản ứng');return {row,context,fund:context.fund};}
 async register(actor:TripActor,tripId:string,body:unknown):Promise<{expenseId:string;proofHash:string}>{
  const {context,fund}=await this.context(actor,tripId);if(!body||typeof body!=='object'||Array.isArray(body))throw new BadRequestException('Hồ sơ không hợp lệ');const b=body as Record<string,unknown>;if(Object.keys(b).length!==2||typeof b.expenseId!=='string'||!/^[1-9]\d{0,19}$/.test(b.expenseId)||BigInt(b.expenseId)>18446744073709551615n||typeof b.uploadId!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(b.uploadId))throw new BadRequestException('Mã khoản ứng hoặc tệp không hợp lệ');
  const upload=await this.db.receiptUpload.findUnique({where:{id:b.uploadId}});if(!upload||upload.tripId!==tripId||upload.uploaderId!==actor.userId||upload.status!=='COMPLETE')throw new ForbiddenException('Cần hóa đơn đã xác minh thuộc chuyến đi và ví của bạn');
  const prior=await this.db.advanceMetadata.findUnique({where:{uploadId:upload.id}});if(prior){if(prior.tripId!==tripId||prior.creatorId!==actor.userId||prior.contractId!==context.contractId||prior.fundId.toString()!==fund.id)throw new ConflictException('Hóa đơn đã liên kết với khoản ứng khác');return {expenseId:prior.expenseId.toString(),proofHash:upload.sha256};}
  try{await this.db.advanceMetadata.create({data:{tripId,creatorId:actor.userId,contractId:context.contractId,fundId:fund.id,expenseId:b.expenseId,uploadId:upload.id}});}catch(e){if(e&&typeof e==='object'&&'code' in e&&e.code==='P2002')throw new ConflictException('Mã khoản ứng hoặc hóa đơn đã được sử dụng');throw e;}return {expenseId:b.expenseId,proofHash:upload.sha256};
 }
 async get(actor:TripActor,tripId:string):Promise<ExpensesContext>{
  const {row,context,fund}=await this.context(actor,tripId),deployment=this.reader.deployment(context.contractId),r=await this.reader.query(row.owner.walletAddress,'expense_context',[nativeToScVal(BigInt(fund.id),{type:'u64'})],context.contractId);if(r.ledger<Number(fund.ledger)||!Array.isArray(r.value)||r.value.length!==4)throw new ServiceUnavailableException('Dữ liệu khoản ứng cũ hơn lần xác nhận quỹ');
  const [rawFund,rawExpenses,time,rawRequests]=r.value;if(!Array.isArray(rawExpenses)||rawExpenses.length>20||!Array.isArray(rawRequests)||rawRequests.length!==rawExpenses.length||typeof time!=='bigint'||time<0n)throw new ServiceUnavailableException('Dữ liệu khoản ứng không hợp lệ');const current=decodeFund(rawFund,fund.id,row.owner.walletAddress,r.ledger,context.contractVersion),expenses=rawExpenses.map(e=>decodeExpense(e,fund.id,current.memberAddresses)),requests=rawRequests.map(r=>decodeRequest(r,fund.id,deployment.sacId,current.memberAddresses,context.contractVersion));if(new Set(expenses.map(e=>e.id)).size!==expenses.length||expenses.reduce((sum,e)=>sum+(e.booked&&!e.paidAt?BigInt(e.input.amountAtomic):0n),0n)!==BigInt(current.outstandingAtomic!))throw new ServiceUnavailableException('Nghĩa vụ hoàn ứng không khớp quỹ');for(const expense of expenses){const req=requests.find(r=>r.id===expense.requestId);if(!req||req.advanceExpenseId!==expense.id||req.advanceBooked!==expense.booked||JSON.stringify(req.input)!==JSON.stringify(expense.input)||req.paidAt!==expense.paidAt)throw new ServiceUnavailableException('Yêu cầu hoàn ứng không khớp khoản chi');}await this.funds.project(tripId,current,context.contractId);
  const [latest,known,metadata]=await Promise.all([this.db.trip.findUnique({where:{id:tripId},select:{fundSyncedLedger:true}}),this.db.paymentProjection.aggregate({where:{network:'testnet',contractId:context.contractId,fundId:fund.id},_max:{ledger:true}}),this.db.advanceMetadata.findMany({where:{tripId,contractId:context.contractId,fundId:fund.id},include:{upload:true,creator:true}})]);if((latest?.fundSyncedLedger&&latest.fundSyncedLedger>BigInt(r.ledger))||(known._max.ledger&&known._max.ledger>BigInt(r.ledger)))throw new ServiceUnavailableException('Dữ liệu khoản ứng cũ hơn lần xác nhận trước');
  return {contractId:context.contractId,fund:current,chainTimestamp:time.toString(),expenses:expenses.map(e=>{const m=metadata.find(m=>m.expenseId.toString()===e.id&&m.creator.walletAddress===e.claimantAddress&&m.upload.tripId===tripId&&m.upload.status==='COMPLETE'&&m.upload.sha256===e.proofHash);return {...e,requestVersion:requests.find(r=>r.id===e.requestId)!.version,requestState:requests.find(r=>r.id===e.requestId)!.state,receipt:m?{id:m.upload.id,fileName:m.upload.fileName,mimeType:m.upload.mimeType,size:m.upload.size,sha256:m.upload.sha256}:null};})};
 }
 async receipt(actor:TripActor,tripId:string,expenseId:string):Promise<import('@tourpay/shared-types').ReceiptView>{
  if(!/^[1-9]\d{0,19}$/.test(expenseId)||BigInt(expenseId)>18446744073709551615n)throw new BadRequestException('Mã khoản ứng không hợp lệ');
  const {row,context,fund}=await this.context(actor,tripId),meta=await this.db.advanceMetadata.findFirst({where:{tripId,contractId:context.contractId,fundId:fund.id,expenseId},include:{upload:true,creator:true}});
  if(!meta||meta.upload.tripId!==tripId||meta.upload.uploaderId!==meta.creatorId||meta.upload.status!=='COMPLETE')throw new ForbiddenException('Không có hóa đơn hợp lệ cho khoản ứng này');
  const result=await this.reader.query(row.owner.walletAddress,'get_expense',[nativeToScVal(BigInt(fund.id),{type:'u64'}),nativeToScVal(BigInt(expenseId),{type:'u64'})],context.contractId);
  if(result.value!==null){const expense=decodeExpense(result.value,fund.id,fund.memberAddresses);if(expense.proofHash!==meta.upload.sha256||expense.claimantAddress!==meta.creator.walletAddress)throw new ForbiddenException('Hóa đơn không khớp khoản ứng');}
  return {id:meta.upload.id,fileName:meta.upload.fileName,mimeType:meta.upload.mimeType,size:meta.upload.size,sha256:meta.upload.sha256};
 }
}
