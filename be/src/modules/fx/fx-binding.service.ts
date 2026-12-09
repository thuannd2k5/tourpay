import {requestCall} from '../../blockchain/request-call';
import {validateAction} from '../../blockchain/transaction-validation';
import {nativeToScVal,Networks,Transaction,TransactionBuilder} from '@stellar/stellar-sdk';
import {decodeRequest} from '../../blockchain/request-decoder';
import {decodeOrder} from '../../blockchain/order-decoder';
import {BadRequestException,ConflictException,ForbiddenException,Inject,Injectable} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {TESTNET_USDC,type ChainAction,type FxScope,type FxSnapshot,type FxBindingView,type FxMetadataResult,type RequestView,type OrderView,type OrderRef} from '@tourpay/shared-types';
import type {PrismaClient,Prisma,FxBinding} from '../../generated/prisma/client';
import {PrismaService} from '../../database/prisma.service';
import {TripsService,type TripActor} from '../trips/trips.service';
import {FundReader} from '../../blockchain/fund-reader';
import {FxQuotesService,fxUuid} from './fx-quotes.service';
import {bindFxContent,canonicalJson,fxDigest,fxScopeKey,fxMarker,hasFxMarker} from './fx-binding';
export type VerifiedFxBinding=FxBindingView&{ownerUserId:string;clientRequestId:string};
const json=(v:unknown)=>v as Prisma.InputJsonObject;
@Injectable()
export class FxBindingService {
 constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(FxQuotesService) readonly quotes:FxQuotesService,@Inject(TripsService) readonly trips:TripsService,@Inject(FundReader) readonly reader:FundReader){}
 view(row:FxBinding):FxBindingView{const scope=row.scope as unknown as FxScope;return {id:row.id,digest:row.digest,scope,snapshot:row.snapshot as unknown as FxSnapshot,boundAction:row.boundAction as unknown as ChainAction,expiresAt:row.expiresAt.toISOString(),...(scope.kind==='ORDER'?{contractFxHash:row.digest}:{})};}
 async ownedView(actor:TripActor,id:string){await this.quotes.assertActor(actor);if(!fxUuid(id))throw new BadRequestException('Sai mã bản xem lại');const row=await this.db.fxBinding.findFirst({where:{id,ownerUserId:actor.userId}});if(!row)throw new ForbiddenException('Bản xem lại không thuộc ví này');return this.checked(row,actor.address);}
 private checked(row:FxBinding,owner:string){
  const view=this.view(row),raw=structuredClone(view.boundAction);
  if('request'in raw.input){const marker=fxMarker(raw.input.request.memo),carry=view.scope.kind==='REQUEST'&&view.scope.sourceDigest;if(marker!==(carry||row.digest))throw new ConflictException('Dấu quy đổi không khớp');if(!carry)raw.input.request.memo=raw.input.request.memo.slice(0,-71);}
  try{const rebuilt=bindFxContent(owner,view.scope,view.snapshot,raw);if(rebuilt.digest!==row.digest||canonicalJson(rebuilt.boundAction)!==canonicalJson(view.boundAction))throw Error('changed');}
  catch{throw new ConflictException('Chưa xác minh được thông tin quy đổi');}return view;
 }
 async bind(actor:TripActor,quoteId:string,scope:FxScope,action:ChainAction,derived=false):Promise<FxBindingView>{
  const quote=await this.quotes.getOwned(actor,quoteId);
  if(!scope||typeof scope!=='object'||!action||typeof action!=='object')throw new BadRequestException('Sai bản xem lại');
  const d=this.reader.deployment(scope.contractId);if(d.sacId!==TESTNET_USDC.sacId)throw new ConflictException('Quy đổi chỉ dùng Circle USDC Testnet');
  if(scope.kind==='ORDER'&&d.contractVersion<7)throw new ConflictException('Contract cũ chưa hỗ trợ quy đổi đơn QR');
  if(scope.kind==='REQUEST'){
   if((action.action==='CREATE_QR_REQUEST'||scope.requestKind==='QR'||scope.sourceDigest||scope.sourceBindingId)&&!derived)throw new BadRequestException('Cần lấy bản xem lại từ đơn hoặc khoản hoàn ứng gốc');
   const trip=await this.trips.record(actor,scope.tripId);if(trip.contractId!==scope.contractId||trip.fundId?.toString()!==scope.fundId)throw new ForbiddenException('Sai phạm vi quỹ');
   if(action.action==='REVISE_REQUEST'){
    const fund=await this.reader.read(scope.fundId,trip.owner.walletAddress,scope.contractId);if(!fund||!fund.memberAddresses.includes(actor.address))throw new ForbiddenException('Không thuộc quỹ');
    const raw=await this.reader.query(trip.owner.walletAddress,'get_request',[nativeToScVal(BigInt(scope.fundId),{type:'u64'}),nativeToScVal(BigInt(scope.requestId),{type:'u64'})],scope.contractId);
    let existing;try{existing=decodeRequest(raw.value,scope.fundId,d.sacId,fund.memberAddresses,d.contractVersion);}catch{throw new ConflictException('Chưa xác minh được yêu cầu cũ');}
    if((existing.kind??'DIRECT')!==(scope.requestKind??'DIRECT')||existing.version!==action.input.expectedVersion||existing.creatorAddress!==actor.address||existing.kind==='QR'&&canonicalJson(existing.orderRef)!==canonicalJson(scope.orderRef)||existing.kind==='REIMBURSEMENT'&&existing.advanceExpenseId!==scope.expenseId)throw new ConflictException('Danh tính hoặc phiên bản yêu cầu đã thay đổi');
   }
   if(action.action==='CREATE_REIMBURSEMENT_REQUEST')await this.receipt(actor,scope,action);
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
   return tx.fxBinding.create({data:{id,ownerUserId:actor.userId,quoteId,digest:content.digest,scopeKey:fxScopeKey(scope),scope:json(scope),snapshot:json(snapshot),boundAction:json(content.boundAction),expiresAt:new Date(quote.expiresAt)}});
  }));}catch(error){const concurrent=await this.db.fxBinding.findUnique({where:{quoteId}});if(concurrent)return reuse(concurrent);throw error;}
 }
 private async receipt(actor:TripActor,scope:Extract<FxScope,{kind:'REQUEST'}>,action:Extract<ChainAction,{action:'CREATE_REIMBURSEMENT_REQUEST'}>){
  const meta=await this.db.advanceMetadata.findFirst({where:{tripId:scope.tripId,creatorId:actor.userId,contractId:scope.contractId,fundId:scope.fundId,expenseId:action.input.expenseId},include:{upload:true}});
  if(scope.requestKind!=='REIMBURSEMENT'||scope.expenseId!==action.input.expenseId||action.input.request.recipient!==actor.address||!meta||meta.upload.status!=='COMPLETE'||meta.upload.uploaderId!==actor.userId||meta.upload.tripId!==scope.tripId||meta.upload.sha256!==action.input.proofHash)throw new ForbiddenException('Hóa đơn hoặc danh tính khoản hoàn ứng không khớp');
 }
 private async copiedQuote(actor:TripActor,snapshot:FxSnapshot,key:unknown){
  await this.quotes.assertActor(actor);const base=fxDigest(key),previous=await this.db.fxQuote.findFirst({where:{ownerUserId:actor.userId,payloadHash:base},include:{binding:true},orderBy:[{createdAt:'desc'},{id:'desc'}]});
  if(previous&&previous.expiresAt.getTime()>Date.now()&&!previous.binding?.acceptedAt)return previous.id;
  const hash=fxDigest({base,previous:previous?.id??null}),clientRequestId=`${hash.slice(0,8)}-${hash.slice(8,12)}-${hash.slice(12,16)}-${hash.slice(16,20)}-${hash.slice(20,32)}`;
  const quote=await this.db.fxQuote.upsert({where:{ownerUserId_clientRequestId:{ownerUserId:actor.userId,clientRequestId}},update:{},create:{ownerUserId:actor.userId,clientRequestId,payloadHash:base,purpose:'SPEND',currency:snapshot.currency,localMinor:snapshot.localMinor,usdcAtomic:snapshot.usdcAtomic,rounding:snapshot.rounding,policyId:snapshot.policy.id,expiresAt:new Date(Date.now()+300000)}});
  return quote.id;
 }
 async bindOrderRequest(actor:TripActor,scope:FxScope,ref:OrderRef,action:ChainAction){
  if(scope.kind!=='REQUEST'||scope.requestKind!=='QR'||!['CREATE_QR_REQUEST','REVISE_REQUEST'].includes(action.action)||canonicalJson(ref)!==canonicalJson(scope.orderRef)||action.action==='CREATE_QR_REQUEST'&&canonicalJson(ref)!==canonicalJson(action.input.orderRef)||!('request'in action.input))throw new BadRequestException('Sai danh tính đơn QR');
  const d=this.reader.deployment(scope.contractId),r=await this.reader.query(actor.address,'order_context',[nativeToScVal(ref.merchantAddress,{type:'address'}),nativeToScVal(ref.orderId)],scope.contractId);
  if(d.sacId!==TESTNET_USDC.sacId||!Array.isArray(r.value)||r.value.length!==2||typeof r.value[1]!=='bigint'||r.value[0]===null)throw new ConflictException('Chưa xác minh được đơn QR');
  const order=decodeOrder(r.value[0],ref.merchantAddress,ref.orderId,d.sacId),projection=await this.db.orderProjection.findUnique({where:{network_contractId_merchantAddress_orderId:{network:'testnet',contractId:scope.contractId,...ref}}});
  if(order.paidAt||r.value[1]>=BigInt(order.expiresAt)||projection&&projection.ledger>BigInt(r.ledger)||action.input.request.recipient!==order.merchantAddress||action.input.request.amountAtomic!==order.amountAtomic)throw new ConflictException('Đơn đã thay đổi, hết hạn hoặc không khớp số tiền');
  const fx=await this.verifyOrderMetadata(scope.contractId,order,projection?.createdTxHash??null,r.ledger,actor.address);if(fx.status!=='VERIFIED')throw new ConflictException('Chưa xác minh được tỷ giá của đơn');
  const quoteId=await this.copiedQuote(actor,fx.snapshot,{scope,action,sourceDigest:fx.digest});
  return this.bind(actor,quoteId,scope,action,true);
 }
 async bindReimbursementRetry(actor:TripActor,scope:FxScope,action:ChainAction){
  if(scope.kind!=='REQUEST'||action.action!=='CREATE_REIMBURSEMENT_REQUEST')throw new BadRequestException('Sai khoản hoàn ứng');
  const marker=fxMarker(action.input.request.memo),source=marker?await this.db.fxBinding.findUnique({where:{digest:marker},include:{owner:true,intent:true}}):null;
  if(!source||source.ownerUserId!==actor.userId)throw new ForbiddenException('Không tìm thấy bản hoàn ứng gốc của ví');
  const original=this.checked(source,actor.address);if(original.scope.kind!=='REQUEST'||original.scope.sourceDigest||!['CREATE_REIMBURSEMENT_REQUEST','REVISE_REQUEST'].includes(original.boundAction.action))throw new ConflictException('Nguồn hoàn ứng không hợp lệ');
  const linked:FxScope={...scope,requestKind:'REIMBURSEMENT',expenseId:action.input.expenseId,sourceBindingId:source.id,sourceDigest:source.digest};
  await this.validateCarry(actor,linked,action,true);
  const q=await this.copiedQuote(actor,original.snapshot,{scope:linked,action});return this.bind(actor,q,linked,action,true);
 }
 private async validateCarry(actor:TripActor,scope:Extract<FxScope,{kind:'REQUEST'}>,action:ChainAction,closed:boolean){
  const root=scope.sourceBindingId?await this.db.fxBinding.findUnique({where:{id:scope.sourceBindingId},include:{owner:true,intent:true}}):null;
  if(!root||root.ownerUserId!==actor.userId||root.digest!==scope.sourceDigest)throw new ConflictException('Nguồn hoàn ứng không khớp');
  const v=this.checked(root,actor.address),s=v.scope,i=root.intent;
  if(s.kind!=='REQUEST'||s.sourceDigest||s.requestKind!=='REIMBURSEMENT'||s.tripId!==scope.tripId||s.contractId!==scope.contractId||s.fundId!==scope.fundId||s.requestId!==scope.requestId||s.expenseId!==scope.expenseId||!('request'in v.boundAction.input)||!('request'in action.input)||canonicalJson(v.boundAction.input.request)!==canonicalJson(action.input.request)||v.boundAction.action==='CREATE_REIMBURSEMENT_REQUEST'&&action.action==='CREATE_REIMBURSEMENT_REQUEST'&&v.boundAction.input.proofHash!==action.input.proofHash||!root.acceptedAt||root.acceptedAt>root.expiresAt||!i||i.status!=='SUCCESS'||!i.confirmedLedger||i.clientRequestId!==root.acceptedClientRequestId||i.userId!==root.ownerUserId||canonicalJson(i.actionInput)!==canonicalJson(v.boundAction.input)||i.action!==v.boundAction.action||!i.unsignedXdr)throw new ConflictException('Chưa xác minh được khoản hoàn ứng gốc');
  const tx=TransactionBuilder.fromXDR(i.unsignedXdr,Networks.TESTNET);if(!(tx instanceof Transaction)||tx.source!==actor.address||Buffer.from(tx.hash()).toString('hex')!==i.txHash)throw new ConflictException('Chữ ký gốc không khớp');
  if(closed){const trip=await this.trips.record(actor,scope.tripId),fund=await this.reader.read(scope.fundId,trip.owner.walletAddress,scope.contractId);if(!fund)throw new ConflictException('Không có quỹ');const r=await this.reader.query(actor.address,'get_request',[nativeToScVal(BigInt(scope.fundId),{type:'u64'}),nativeToScVal(BigInt(scope.requestId),{type:'u64'})],scope.contractId),request=decodeRequest(r.value,scope.fundId,TESTNET_USDC.sacId,fund.memberAddresses,this.reader.deployment(scope.contractId).contractVersion);
   if(!['REJECTED','CANCELLED','EXPIRED'].includes(request.state)||request.version+1!==scope.requestVersion||request.creatorAddress!==actor.address||request.advanceExpenseId!==scope.expenseId||!('request'in action.input)||canonicalJson(request.input)!==canonicalJson(action.input.request))throw new ConflictException('Chỉ mở lại đúng khoản hoàn ứng đã đóng, giữ nguyên hóa đơn và số tiền');
  }
  return v.snapshot;
 }
 async authorizeBinding(address:string,action:ChainAction,id:string,clientRequestId:string):Promise<VerifiedFxBinding>{
  if(!fxUuid(id)||!fxUuid(clientRequestId))throw new BadRequestException('Sai mã bản xem lại');
  const row=await this.db.fxBinding.findUnique({where:{id},include:{owner:true}});
  if(!row||row.owner.walletAddress!==address)throw new ForbiddenException('Bản xem lại thuộc ví khác');
  const view=this.checked(row,address);
  if(canonicalJson(action)!==canonicalJson(view.boundAction))throw new ConflictException('Nội dung ký khác bản xem lại');
  if(row.acceptedClientRequestId?row.acceptedClientRequestId!==clientRequestId:row.expiresAt.getTime()<=Date.now())throw new ConflictException('Bản xem lại đã hết hạn hoặc đã dùng cho lượt ký khác');
  if(this.reader.deployment(view.scope.contractId).sacId!==TESTNET_USDC.sacId)throw new ConflictException('Sai tài sản quy đổi');
  if(view.scope.kind==='REQUEST'&&view.scope.sourceDigest){const original=await this.validateCarry({userId:row.ownerUserId,address},view.scope,action,true);if(canonicalJson({...view.snapshot,quoteId:original.quoteId})!==canonicalJson(original))throw new ConflictException('Tỷ giá hoàn ứng gốc đã thay đổi');}
  return {...view,ownerUserId:row.ownerUserId,clientRequestId};
 }
 async verifyRequestMetadata(scope:Extract<FxScope,{kind:'REQUEST'}>,request:RequestView):Promise<FxMetadataResult>{
  const marker=fxMarker(request.input.memo),scopeKey=fxScopeKey(scope);
  const prior=await this.db.fxBinding.findFirst({where:{scopeKey,acceptedAt:{not:null},owner:{walletAddress:request.creatorAddress},intent:{status:'SUCCESS',confirmedLedger:{not:null}}}});
  if(!marker)return {status:hasFxMarker(request.input.memo)||prior?'MISMATCH':'NONE'};
  const carried=await this.db.fxBinding.findFirst({where:{scopeKey,owner:{walletAddress:request.creatorAddress},intent:{status:'SUCCESS',confirmedLedger:{not:null}}},include:{owner:true,intent:true}});
  const row=carried??await this.db.fxBinding.findUnique({where:{digest:marker},include:{owner:true,intent:true}});if(!row)return {status:'MISSING'};
  try{
   if(row.scopeKey!==scopeKey||row.owner.walletAddress!==request.creatorAddress||request.token!==TESTNET_USDC.sacId||request.id!==scope.requestId||request.fundId!==scope.fundId||request.version!==scope.requestVersion)throw Error('scope');
   const v=this.checked(row,request.creatorAddress),a=v.boundAction,intent=row.intent;
   if(!row.acceptedAt||row.acceptedAt>row.expiresAt||!intent||intent.clientRequestId!==row.acceptedClientRequestId||intent.userId!==row.ownerUserId)throw Error('Not accepted within quote validity');
   if(intent.status!=='SUCCESS'||!intent.confirmedLedger)return {status:'MISSING'};
   if(!intent.unsignedXdr||intent.action!==a.action||canonicalJson(intent.actionInput)!==canonicalJson(a.input))throw Error('Intent mismatch');
   const tx=TransactionBuilder.fromXDR(intent.unsignedXdr,Networks.TESTNET);if(!(tx instanceof Transaction)||tx.source!==request.creatorAddress||Buffer.from(tx.hash()).toString('hex')!==intent.txHash)throw Error('Intent proof mismatch');
   const s=v.scope;if(s.kind!=='REQUEST'||(s.requestKind??'DIRECT')!==(request.kind??'DIRECT')||s.sourceDigest&&s.sourceDigest!==marker||!s.sourceDigest&&v.digest!==marker)throw Error('Request identity');
   if(s.requestKind==='QR'&&canonicalJson(s.orderRef)!==canonicalJson(request.orderRef)||s.requestKind==='REIMBURSEMENT'&&s.expenseId!==request.advanceExpenseId)throw Error('Linked identity');
   if(s.sourceDigest){const original=await this.validateCarry({userId:row.ownerUserId,address:request.creatorAddress},s,a,false);if(canonicalJson({...v.snapshot,quoteId:original.quoteId})!==canonicalJson(original))throw Error('Original snapshot');}
   if(!('request'in a.input)||canonicalJson(a.input.request)!==canonicalJson(request.input))throw Error('content');
   if(a.action==='CREATE_QR_REQUEST'&&(request.kind!=='QR'||canonicalJson(request.orderRef)!==canonicalJson(a.input.orderRef)))throw Error('order');
   if(a.action==='CREATE_REIMBURSEMENT_REQUEST'&&(request.kind!=='REIMBURSEMENT'||request.advanceExpenseId!==a.input.expenseId))throw Error('expense');
   if(a.action==='CREATE_REQUEST'&&request.kind&&request.kind!=='DIRECT')throw Error('kind');
   return {status:'VERIFIED',snapshot:v.snapshot,digest:v.digest};
  }catch{return {status:'MISMATCH'};}
 }
 async verifyOrderMetadata(contractId:string,order:OrderView,creationHash:string|null,minimumLedger=0,viewer=order.merchantAddress):Promise<FxMetadataResult>{
  const d=this.reader.deployment(contractId);if(d.contractVersion<7)return {status:'NONE'};
  const scope:FxScope={kind:'ORDER',network:'testnet',contractId,merchantAddress:order.merchantAddress,orderId:order.orderId,version:1},scopeKey=fxDigest(scope);
  const result=await this.reader.query(viewer,'order_fx_hash',[nativeToScVal(order.merchantAddress,{type:'address'}),nativeToScVal(order.orderId)],contractId);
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

 private historyAction(intent:Prisma.TransactionIntentGetPayload<{include:{user:true}}>) {
  if(!intent.unsignedXdr||!intent.actionInput||intent.status!=='SUCCESS'||!intent.confirmedLedger)throw Error('Missing intent proof');
  const actor=intent.user.walletAddress,a=validateAction(actor,{action:intent.action,input:intent.actionInput});if(!a.action.endsWith('_REQUEST'))throw Error('Not request');
  const tx=TransactionBuilder.fromXDR(intent.unsignedXdr,Networks.TESTNET);if(!(tx instanceof Transaction)||tx.source!==actor||Buffer.from(tx.hash()).toString('hex')!==intent.txHash)throw Error('Invalid envelope');
  const e=tx.toEnvelope(),expected=requestCall(actor,a as import('@tourpay/shared-types').RequestAction).body;if(e.type!=='envelopeTypeTx'||e.v1.tx.operations.length!==1)throw Error('Invalid operations');const actual=e.v1.tx.operations[0]!.body;
  if(actual.type!=='invokeHostFunction'||expected.type!=='invokeHostFunction'||actual.invokeHostFunctionOp.hostFunction.toXDR('base64')!==expected.invokeHostFunctionOp.hostFunction.toXDR('base64'))throw Error('Action differs from envelope');
  return a as import('@tourpay/shared-types').RequestAction;
 }
 async verifyHistoryMetadata(tripId:string,contractId:string,p:Record<string,unknown>,txHash:string):Promise<FxMetadataResult>{
  if(typeof p.requestId!=='string'||typeof p.version!=='string'||typeof p.fundId!=='string')return {status:'NONE'};
  const scope:Extract<FxScope,{kind:'REQUEST'}>={kind:'REQUEST',network:'testnet',tripId,contractId,fundId:p.fundId,requestId:p.requestId,requestVersion:Number(p.version)},created=/^request_(created|revised|reopened)$/.test(String(p.kind));
  const row=await this.db.fxBinding.findFirst({where:{scopeKey:fxScopeKey(scope),intent:{status:'SUCCESS',confirmedLedger:{not:null}}},include:{owner:true,intent:true}});
  try{
   const proof=await this.db.transactionIntent.findUnique({where:{network_txHash:{network:'testnet',txHash}},include:{user:true}});
   if(!proof)return {status:row?'MISSING':'NONE'};
   const action=this.historyAction(proof),i=action.input;
   const verbs:Record<string,string>={request_created:action.action==='CREATE_REQUEST'||action.action==='CREATE_QR_REQUEST'?'CREATE':action.action==='CREATE_REIMBURSEMENT_REQUEST'?'CREATE':'',request_revised:'REVISE_REQUEST',request_reopened:'CREATE_REIMBURSEMENT_REQUEST',request_paid:'EXECUTE_REQUEST',request_approved:'APPROVE_REQUEST',request_cancelled:'CANCEL_REQUEST',request_rejected:'REJECT_REQUEST',request_expired:'EXPIRE_REQUEST'};
   if(i.tripId!==tripId||i.contractId!==contractId||i.fundId!==p.fundId||i.requestId!==p.requestId||p.actor!==proof.user.walletAddress||!verbs[String(p.kind)]||verbs[String(p.kind)]!=='CREATE'&&verbs[String(p.kind)]!==action.action||('expectedVersion'in i&&(action.action==='REVISE_REQUEST'?i.expectedVersion+1:i.expectedVersion)!==Number(p.version))||p.kind==='request_created'&&Number(p.version)!==1)throw Error('Event action/version mismatch');
   const origin=created?proof:await (async()=>{const event=await this.db.chainEvent.findFirst({where:{network:'testnet',AND:[...['contractId','fundId','requestId','version'].map(k=>({payload:{path:[k],equals:p[k] as string}})),{OR:['request_created','request_revised','request_reopened'].map(kind=>({payload:{path:['kind'],equals:kind}}))}]}});return event?this.db.transactionIntent.findUnique({where:{network_txHash:{network:'testnet',txHash:event.txHash}},include:{user:true}}):null;})();
   if(!origin)return {status:row?'MISSING':'NONE'};const originalAction=this.historyAction(origin);if(!('request'in originalAction.input))throw Error('Missing version creation');
   if(!row)return {status:hasFxMarker(originalAction.input.request.memo)?'MISSING':'NONE'};
   const v=this.checked(row,row.owner.walletAddress),s=v.scope,a=v.boundAction;if(origin.fxBindingId!==row.id||row.intent?.txHash!==origin.txHash||s.kind!=='REQUEST'||!('request'in a.input)||canonicalJson(originalAction)!==canonicalJson(a)||p.contractId!==contractId||p.amountAtomic!==a.input.request.amountAtomic||p.recipient!==a.input.request.recipient||canonicalJson(JSON.parse(String(p.allocations)))!==canonicalJson(a.input.request.allocations)||(p.expenseKind??'DIRECT')!==(s.requestKind??'DIRECT'))throw Error('Event mismatch');
   return this.verifyRequestMetadata(scope,{id:scope.requestId,fundId:scope.fundId,version:scope.requestVersion,creatorAddress:row.owner.walletAddress,token:TESTNET_USDC.sacId,kind:s.requestKind??'DIRECT',orderRef:s.orderRef,advanceExpenseId:s.expenseId,input:a.input.request,state:'PENDING',approvalAddresses:[],createdAt:'0',expiresAt:'0',paidAt:null,reason:null,expenseId:null});
  }catch{return {status:'MISMATCH'};}
 }


}
