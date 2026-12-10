import {ConflictException} from '@nestjs/common';
import type {FxQuoteView,WithdrawalAction} from '@tourpay/shared-types';
import type {NewIntent} from '../../blockchain/intent-repository';
import {validateAction} from '../../blockchain/transaction-validation';
import type {Prisma} from '../../generated/prisma/client';
import {hashValue,stableId} from '../simulated-money/fiat-ledger.service';
import {fxUuid} from '../fx/fx-quotes.service';
import type {RampTransitionCoordinator} from './ramp-transition-coordinator';
import {checkPayment,verifyStoredPaymentProof,type ExpectedPayment,type ClassicProofResult} from './classic-payment-proof';
import {withdrawalMemo} from './withdrawal-builder';
interface Preparation {rampId:string;attemptId:string;intentId:string;unsignedXdr:string;expected:ExpectedPayment;intent:Omit<NewIntent,'expiresAt'>&{expiresAt:string}}
const same=(a:unknown,b:unknown)=>hashValue(a)===hashValue(b);
/** Reapply only a verified same-operation transition. Never sign or broadcast here. */
export async function recoverWithdrawalTransitions(c:RampTransitionCoordinator,onlyId?:string){
 const {db,ledger}=c.ramps,inventory=await ledger.journal.inspect();
 const ids=new Set(inventory.events.filter(e=>!e.committed&&/^(prepared|signed|cancel-request|cancel|payout):/.test(e.eventKey)).map(e=>e.eventKey.slice(e.eventKey.indexOf(':')+1)).filter(id=>!onlyId||id===onlyId));
 for(const id of ids){
  let r=await db.rampOperation.findUnique({where:{id},include:{attempt:true}});if(!r||r.direction!=='WITHDRAW')continue;
  const owner=await db.user.findUniqueOrThrow({where:{id:r.ownerUserId}}),q=r.snapshot as unknown as FxQuoteView;
  const event=(prefix:string)=>inventory.events.find(e=>e.eventKey===prefix+id);
  const prepared=event('prepared:');
  if(prepared&&!prepared.committed&&!r.attempt){
   const s=prepared.snapshot as Preparation,input=s.intent,expected=s.expected;
   if(r.status!=='AWAITING_SIGNATURE'||s.rampId!==id||s.attemptId!==stableId('attempt:'+id)||s.intentId!==stableId('withdraw-intent:'+id)||input.actor!==owner.walletAddress||input.action!=='RAMP_WITHDRAW'||!fxUuid(input.clientRequestId)||input.clientRequestId!==input.clientRequestId.toLowerCase()||!/^[a-f0-9]{64}$/.test(input.capabilityHash)||!/^[a-f0-9]{64}$/.test(input.payloadHash)||input.unsignedXdr!==s.unsignedXdr||input.txHash!==expected.txHash||Date.parse(input.expiresAt)!==Number(expected.maxTime)*1000||expected.source!==owner.walletAddress||expected.destination!==r.reserveAddress||expected.destination!==c.ramps.config.simulation!.reserveAddress||expected.amountAtomic!==q.usdcAtomic||expected.memoHash!==withdrawalMemo(id))throw new ConflictException('Không xác minh được bản chuẩn bị rút cần phục hồi');
   const action=validateAction(owner.walletAddress,{action:input.action,input:input.actionInput}) as WithdrawalAction;
   if(!same(action.input,{rampId:id,reserveAddress:r.reserveAddress,amountAtomic:q.usdcAtomic}))throw new ConflictException('Nội dung chuẩn bị khác yêu cầu đã khóa');
   checkPayment(s.unsignedXdr,expected,false);
   const keys=new Set([prepared.eventKey]);const cancelRequest=event('cancel-request:');if(cancelRequest&&!cancelRequest.committed){if(!same(cancelRequest.snapshot,{rampId:id}))throw new ConflictException('Sai nhật ký hủy');keys.add(cancelRequest.eventKey);}
   await ledger.transaction(async tx=>{
    await c.ramps.lockReserve(tx);const current=await tx.rampOperation.findUniqueOrThrow({where:{id}});if(await tx.rampTransferAttempt.findUnique({where:{rampId:id}}))return;if(current.status!=='AWAITING_SIGNATURE')throw new ConflictException('Yêu cầu đã đổi trong lúc phục hồi');
    await ledger.record(tx,prepared.eventKey,s,{rampId:id,attemptId:s.attemptId});
    // SQL never committed the preparation. Retain its exact hash conservatively,
    // but do not offer a replacement signature or compete with another active intent.
    await tx.transactionIntent.create({data:{id:s.intentId,userId:r!.ownerUserId,network:'testnet',action:'RAMP_WITHDRAW',actionInput:input.actionInput,clientRequestId:input.clientRequestId,capabilityHash:input.capabilityHash,payloadHash:input.payloadHash,unsignedXdr:s.unsignedXdr,txHash:null,status:'CANCELLED',expiresAt:new Date(input.expiresAt)}});
    await tx.rampTransferAttempt.create({data:{id:s.attemptId,rampId:id,intentId:s.intentId,source:owner.walletAddress,txHash:expected.txHash,expected:expected as unknown as Prisma.InputJsonValue,unsignedXdr:s.unsignedXdr,expiresAt:new Date(input.expiresAt)}});
    await ledger.record(tx,'cancel-request:'+id,{rampId:id},{rampId:id});
    await tx.rampOperation.update({where:{id},data:{status:'CANCEL_REQUESTED',version:{increment:1}}});
   },keys);
   r=await db.rampOperation.findUniqueOrThrow({where:{id},include:{attempt:true}});
  }
  const signed=event('signed:');
  if(signed&&!signed.committed&&r.attempt){
   const s=signed.snapshot as {rampId:string;attemptId:string;txHash:string;signedXdr:string},a=r.attempt;
   if(s.rampId!==id||s.attemptId!==a.id||s.txHash!==a.txHash||!a.intentId||a.signedXdr&&a.signedXdr!==s.signedXdr)throw new ConflictException('Chữ ký phục hồi không khớp');
   checkPayment(s.signedXdr,a.expected as unknown as ExpectedPayment);
   await ledger.transaction(async tx=>{
    await c.ramps.lockReserve(tx);const current=await tx.rampOperation.findUniqueOrThrow({where:{id}}),attempt=await tx.rampTransferAttempt.findUniqueOrThrow({where:{id:a.id}}),intent=await tx.transactionIntent.findUniqueOrThrow({where:{id:a.intentId!}});
    if(intent.unsignedXdr!==a.unsignedXdr||intent.userId!==r!.ownerUserId||intent.signedXdr&&intent.signedXdr!==s.signedXdr)throw new ConflictException('Sai liên kết chữ ký');
    await ledger.record(tx,signed.eventKey,s,{rampId:id,attemptId:a.id});
    if(!attempt.signedXdr){
     if(!['AWAITING_SIGNATURE','CANCEL_REQUESTED'].includes(current.status)||!['PREPARED','EXPIRED','CANCELLED'].includes(intent.status))throw new ConflictException('Không thể nối chữ ký vào trạng thái này');
     await tx.rampTransferAttempt.update({where:{id:a.id},data:{signedXdr:s.signedXdr,state:'SEALED'}});
     const cancelled=current.status==='CANCEL_REQUESTED';await tx.transactionIntent.update({where:{id:intent.id},data:{signedXdr:s.signedXdr,status:cancelled?'CANCELLED':'UNKNOWN',txHash:cancelled?null:a.txHash,...(!cancelled?{broadcastAt:new Date(),lastBroadcastAt:new Date()}:{}),errorCode:'RECOVERED_SUBMISSION_UNCERTAIN'}});
     if(!cancelled)await tx.rampOperation.update({where:{id},data:{status:'USDC_UNKNOWN',version:{increment:1}}});
    }
   },new Set([signed.eventKey]));
   r=await db.rampOperation.findUniqueOrThrow({where:{id},include:{attempt:true}});
  }
  const request=event('cancel-request:');
  if(request&&!request.committed){
   if(!same(request.snapshot,{rampId:id})||!r.attempt)throw new ConflictException('Không xác minh được yêu cầu hủy đã lưu');
   await ledger.transaction(async tx=>{
    await c.ramps.lockReserve(tx);const current=await tx.rampOperation.findUniqueOrThrow({where:{id},include:{attempt:true}});
    await ledger.record(tx,request.eventKey,{rampId:id},{rampId:id});
    if(['AWAITING_SIGNATURE','USDC_PENDING','USDC_UNKNOWN'].includes(current.status)){
     const i=await tx.transactionIntent.findUniqueOrThrow({where:{id:current.attempt!.intentId!}});
     if(!i.broadcastAt&&!i.signedXdr)await tx.transactionIntent.update({where:{id:i.id},data:{status:'CANCELLED',txHash:null}});
     await tx.rampOperation.update({where:{id},data:{status:'CANCEL_REQUESTED',version:{increment:1}}});
    }
   },new Set([request.eventKey]));
   r=await db.rampOperation.findUniqueOrThrow({where:{id},include:{attempt:true}});
  }
  const cancel=event('cancel:');
  if(cancel&&!cancel.committed&&!r.attempt){
   if(!same(cancel.snapshot,{rampId:id})||!['AWAITING_SIGNATURE','CANCELLED'].includes(r.status))throw new ConflictException('Không xác minh được hủy trước ký');
   await ledger.transaction(async tx=>{await c.ramps.lockReserve(tx);await ledger.record(tx,cancel.eventKey,{rampId:id},{rampId:id});await tx.rampOperation.update({where:{id},data:{status:'CANCELLED',version:{increment:1}}});},new Set([cancel.eventKey]));
  }
  const payout=event('payout:');
  if(payout&&!payout.committed&&r.channel==='MONEYGRAM'&&['CASH_READY','COMPLETED'].includes(r.status)){
   const s=payout.snapshot as {rampId:string;authorization:string;authorizedBy:string;proofDigest:string;channel:string;currency:string;localMinor:string},receipt=event('receipt:');
   if(!receipt||!r.attempt||s.rampId!==id||s.authorization!=='OWNER_CASH_CLAIM'||s.authorizedBy!==r.ownerUserId||s.channel!==r.channel||s.currency!==q.currency||s.localMinor!==q.localMinor)throw new ConflictException('Thiếu xác nhận nhận tiền đã lưu');
   const result=verifyStoredPaymentProof(r.attempt.expected as unknown as ExpectedPayment,(receipt.snapshot as {result:ClassicProofResult}).result);
   if(result.status!=='SUCCESS'||result.digest!==s.proofDigest||r.attempt.proofDigest!==result.digest)throw new ConflictException('Sai bằng chứng chi trả đã lưu');
   await c.claimDemoCash({userId:r.ownerUserId,address:owner.walletAddress},id);
  }
 }
}
