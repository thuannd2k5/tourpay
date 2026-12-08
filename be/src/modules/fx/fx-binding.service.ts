import {nativeToScVal,Networks,Transaction,TransactionBuilder} from '@stellar/stellar-sdk';
import {decodeRequest} from '../../blockchain/request-decoder';
import {BadRequestException,ConflictException,ForbiddenException,Inject,Injectable,ServiceUnavailableException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {TESTNET_USDC,type ChainAction,type FxScope,type FxSnapshot,type FxBindingView,type FxMetadataResult,type RequestView,type OrderView} from '@tourpay/shared-types';
import type {PrismaClient,Prisma,FxBinding} from '../../generated/prisma/client';
import {PrismaService} from '../../database/prisma.service';
import {TripsService,type TripActor} from '../trips/trips.service';
import {FundReader} from '../../blockchain/fund-reader';
import {FxQuotesService,fxUuid} from './fx-quotes.service';
import {bindFxContent,canonicalJson,fxDigest,fxMarker,hasFxMarker} from './fx-binding';
export type VerifiedFxBinding=FxBindingView&{ownerUserId:string;clientRequestId:string};
const json=(v:unknown)=>v as Prisma.InputJsonObject;
@Injectable()
export class FxBindingService {
 constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(FxQuotesService) readonly quotes:FxQuotesService,@Inject(TripsService) readonly trips:TripsService,@Inject(FundReader) readonly reader:FundReader){}
 view(row:FxBinding):FxBindingView{const scope=row.scope as unknown as FxScope;return {id:row.id,digest:row.digest,scope,snapshot:row.snapshot as unknown as FxSnapshot,boundAction:row.boundAction as unknown as ChainAction,expiresAt:row.expiresAt.toISOString(),...(scope.kind==='ORDER'?{contractFxHash:row.digest}:{})};}
 private checked(row:FxBinding,owner:string){
  const view=this.view(row),raw=structuredClone(view.boundAction);
  if('request'in raw.input){const marker=fxMarker(raw.input.request.memo);if(marker!==row.digest)throw new ConflictException('Dấu quy đổi không khớp');raw.input.request.memo=raw.input.request.memo.slice(0,-71);}
  try{const rebuilt=bindFxContent(owner,view.scope,view.snapshot,raw);if(rebuilt.digest!==row.digest||canonicalJson(rebuilt.boundAction)!==canonicalJson(view.boundAction))throw Error('changed');}
  catch{throw new ConflictException('Chưa xác minh được thông tin quy đổi');}return view;
 }
 async bind(actor:TripActor,quoteId:string,scope:FxScope,action:ChainAction):Promise<FxBindingView>{
  const quote=await this.quotes.getOwned(actor,quoteId);
  if(!scope||typeof scope!=='object'||!action||typeof action!=='object')throw new BadRequestException('Sai bản xem lại');
  const d=this.reader.deployment(scope.contractId);if(d.sacId!==TESTNET_USDC.sacId)throw new ConflictException('Quy đổi chỉ dùng Circle USDC Testnet');
  if(scope.kind==='ORDER'&&d.contractVersion<7)throw new ConflictException('Contract cũ chưa hỗ trợ quy đổi đơn QR');
  if(scope.kind==='REQUEST'){
   if(action.action==='CREATE_QR_REQUEST'||action.action==='CREATE_REIMBURSEMENT_REQUEST')throw new ServiceUnavailableException('Quy đổi QR và hoàn ứng chưa bật ở bước nền tảng này');
   const trip=await this.trips.record(actor,scope.tripId);if(trip.contractId!==scope.contractId||trip.fundId?.toString()!==scope.fundId)throw new ForbiddenException('Sai phạm vi quỹ');
   if(action.action==='REVISE_REQUEST'){
    const fund=await this.reader.read(scope.fundId,trip.owner.walletAddress,scope.contractId);if(!fund||!fund.memberAddresses.includes(actor.address))throw new ForbiddenException('Không thuộc quỹ');
    const raw=await this.reader.query(trip.owner.walletAddress,'get_request',[nativeToScVal(BigInt(scope.fundId),{type:'u64'}),nativeToScVal(BigInt(scope.requestId),{type:'u64'})],scope.contractId);
    let existing;try{existing=decodeRequest(raw.value,scope.fundId,d.sacId,fund.memberAddresses,d.contractVersion);}catch{throw new ConflictException('Chưa xác minh được yêu cầu cũ');}
    if((existing.kind??'DIRECT')!=='DIRECT'||existing.version!==action.input.expectedVersion||existing.creatorAddress!==actor.address)throw new ConflictException('Chỉ sửa quy đổi của yêu cầu trực tiếp đúng phiên bản');
   }
  }
  const {id:unused,network:unusedNetwork,asset:unusedAsset,expiresAt:unusedExpiry,...conversion}=quote;
  void unused;void unusedNetwork;void unusedAsset;void unusedExpiry;
  const snapshot:FxSnapshot={...conversion,quoteId};let content;
  try{content=bindFxContent(actor.address,scope,snapshot,action);}catch{throw new BadRequestException('Nội dung xem lại không khớp báo giá hoặc vượt giới hạn mô tả');}
  const old=await this.db.fxBinding.findUnique({where:{quoteId}});
  const reuse=(row:FxBinding)=>{if(row.ownerUserId!==actor.userId||row.digest!==content.digest)throw new ConflictException('Báo giá đã gắn với nội dung khác');return this.checked(row,actor.address);};
  if(old)return reuse(old);
  const id=randomUUID();
  try{return this.view(await this.db.$transaction(async tx=>{
   const claimed=await tx.fxQuote.updateMany({where:{id:quoteId,ownerUserId:actor.userId,consumedBindingKey:null,expiresAt:{gt:new Date()}},data:{consumedBindingKey:id}});
   if(claimed.count!==1)throw new ConflictException('Báo giá đã hết hạn hoặc đã dùng');
   return tx.fxBinding.create({data:{id,ownerUserId:actor.userId,quoteId,digest:content.digest,scopeKey:fxDigest(scope),scope:json(scope),snapshot:json(snapshot),boundAction:json(content.boundAction),expiresAt:new Date(quote.expiresAt)}});
  }));}catch(error){const concurrent=await this.db.fxBinding.findUnique({where:{quoteId}});if(concurrent)return reuse(concurrent);throw error;}
 }
 async authorizeBinding(address:string,action:ChainAction,id:string,clientRequestId:string):Promise<VerifiedFxBinding>{
  if(!fxUuid(id)||!fxUuid(clientRequestId))throw new BadRequestException('Sai mã bản xem lại');
  const row=await this.db.fxBinding.findUnique({where:{id},include:{owner:true}});
  if(!row||row.owner.walletAddress!==address)throw new ForbiddenException('Bản xem lại thuộc ví khác');
  const view=this.checked(row,address);
  if(canonicalJson(action)!==canonicalJson(view.boundAction))throw new ConflictException('Nội dung ký khác bản xem lại');
  if(row.acceptedClientRequestId?row.acceptedClientRequestId!==clientRequestId:row.expiresAt.getTime()<=Date.now())throw new ConflictException('Bản xem lại đã hết hạn hoặc đã dùng cho lượt ký khác');
  if(this.reader.deployment(view.scope.contractId).sacId!==TESTNET_USDC.sacId)throw new ConflictException('Sai tài sản quy đổi');
  return {...view,ownerUserId:row.ownerUserId,clientRequestId};
 }
 async verifyRequestMetadata(scope:Extract<FxScope,{kind:'REQUEST'}>,request:RequestView):Promise<FxMetadataResult>{
  const marker=fxMarker(request.input.memo),scopeKey=fxDigest(scope);
  const prior=await this.db.fxBinding.findFirst({where:{scopeKey,acceptedAt:{not:null},owner:{walletAddress:request.creatorAddress},intent:{status:'SUCCESS',confirmedLedger:{not:null}}}});
  if(!marker)return {status:hasFxMarker(request.input.memo)||prior?'MISMATCH':'NONE'};
  const row=await this.db.fxBinding.findUnique({where:{digest:marker},include:{owner:true,intent:true}});if(!row)return {status:'MISSING'};
  try{
   if(row.scopeKey!==scopeKey||row.owner.walletAddress!==request.creatorAddress||request.token!==TESTNET_USDC.sacId||request.id!==scope.requestId||request.fundId!==scope.fundId||request.version!==scope.requestVersion)throw Error('scope');
   const v=this.checked(row,request.creatorAddress),a=v.boundAction,intent=row.intent;
   if(!row.acceptedAt||row.acceptedAt>row.expiresAt||!intent||intent.clientRequestId!==row.acceptedClientRequestId||intent.userId!==row.ownerUserId)throw Error('Not accepted within quote validity');
   if(intent.status!=='SUCCESS'||!intent.confirmedLedger)return {status:'MISSING'};
   if(!intent.unsignedXdr||intent.action!==a.action||canonicalJson(intent.actionInput)!==canonicalJson(a.input))throw Error('Intent mismatch');
   const tx=TransactionBuilder.fromXDR(intent.unsignedXdr,Networks.TESTNET);if(!(tx instanceof Transaction)||tx.source!==request.creatorAddress||Buffer.from(tx.hash()).toString('hex')!==intent.txHash)throw Error('Intent proof mismatch');
   if((request.kind??'DIRECT')!=='DIRECT')throw Error('Unsupported request kind');
   if(!('request'in a.input)||canonicalJson(a.input.request)!==canonicalJson(request.input))throw Error('content');
   if(a.action==='CREATE_QR_REQUEST'&&(request.kind!=='QR'||canonicalJson(request.orderRef)!==canonicalJson(a.input.orderRef)))throw Error('order');
   if(a.action==='CREATE_REIMBURSEMENT_REQUEST'&&(request.kind!=='REIMBURSEMENT'||request.advanceExpenseId!==a.input.expenseId))throw Error('expense');
   if(a.action==='CREATE_REQUEST'&&request.kind&&request.kind!=='DIRECT')throw Error('kind');
   return {status:'VERIFIED',snapshot:v.snapshot,digest:v.digest};
  }catch{return {status:'MISMATCH'};}
 }
 async verifyOrderMetadata(contractId:string,order:OrderView,creationHash:string|null,minimumLedger=0):Promise<FxMetadataResult>{
  const d=this.reader.deployment(contractId);if(d.contractVersion<7)return {status:'NONE'};
  const scope:FxScope={kind:'ORDER',network:'testnet',contractId,merchantAddress:order.merchantAddress,orderId:order.orderId,version:1},scopeKey=fxDigest(scope);
  const result=await this.reader.query(order.merchantAddress,'order_fx_hash',[nativeToScVal(order.merchantAddress,{type:'address'}),nativeToScVal(order.orderId)],contractId);
  if(!Number.isSafeInteger(result.ledger)||result.ledger<minimumLedger)return {status:'MISSING'};
  if(result.value===null){const effective=await this.db.fxBinding.findFirst({where:{scopeKey,owner:{walletAddress:order.merchantAddress},intent:{status:'SUCCESS',confirmedLedger:{not:null}}}});return {status:effective?'MISMATCH':'NONE'};}
  if(!(result.value instanceof Uint8Array)||result.value.length!==32)return {status:'MISMATCH'};
  const digest=Buffer.from(result.value).toString('hex'),row=await this.db.fxBinding.findUnique({where:{digest},include:{owner:true,intent:true}});if(!row)return {status:'MISSING'};
  try{
   if(row.scopeKey!==scopeKey||row.owner.walletAddress!==order.merchantAddress||order.token!==TESTNET_USDC.sacId||d.sacId!==TESTNET_USDC.sacId)throw Error('scope');
   const v=this.checked(row,order.merchantAddress),intent=row.intent;
   if(v.boundAction.action!=='CREATE_ORDER'||v.snapshot.usdcAtomic!==order.amountAtomic||!row.acceptedAt||row.acceptedAt>row.expiresAt||!intent||intent.clientRequestId!==row.acceptedClientRequestId||intent.userId!==row.ownerUserId)throw Error('snapshot');
   if(intent.status!=='SUCCESS'||!intent.confirmedLedger||!creationHash)return {status:'MISSING'};
   if(intent.txHash!==creationHash||!intent.unsignedXdr||intent.action!=='CREATE_ORDER'||canonicalJson(intent.actionInput)!==canonicalJson(v.boundAction.input))throw Error('creation proof');
   const tx=TransactionBuilder.fromXDR(intent.unsignedXdr,Networks.TESTNET);if(!(tx instanceof Transaction)||tx.source!==order.merchantAddress||Buffer.from(tx.hash()).toString('hex')!==creationHash||tx.memo.type!=='none')throw Error('envelope');
   return {status:'VERIFIED',snapshot:v.snapshot,digest};
  }catch{return {status:'MISMATCH'};}
 }

}
