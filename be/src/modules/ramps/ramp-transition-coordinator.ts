import {recoverWithdrawalTransitions} from './withdrawal-recovery';
import {fxUuid} from '../fx/fx-quotes.service';
import {ConflictException,ForbiddenException,Inject,Injectable,Optional} from '@nestjs/common';
import {Networks,Transaction,TransactionBuilder} from '@stellar/stellar-sdk';
import type {FiatCurrency,FxQuoteView,WithdrawalAction} from '@tourpay/shared-types';
import type {NewIntent} from '../../blockchain/intent-repository';
import type {Prisma} from '../../generated/prisma/client';
import {stableId,type LedgerTx} from '../simulated-money/fiat-ledger.service';
import {RampsService} from './ramps.service';
import {ReserveReader} from './reserve-reader';
import {ClassicPaymentProofReader,checkPayment,verifyStoredPaymentProof,type ExpectedPayment,type ClassicProofResult} from './classic-payment-proof';
import {withdrawalMemo} from './withdrawal-builder';
import {SimulatedProvider,type PayoutScenario} from './simulated-provider';
type Actor={userId:string;address:string};
const terminal=['COMPLETED','FAILED','CANCELLED'];
@Injectable()
export class RampTransitionCoordinator {
 readonly proof:ClassicPaymentProofReader;
 readonly provider=new SimulatedProvider();
 constructor(@Inject(RampsService) readonly ramps:RampsService,@Optional() @Inject(ClassicPaymentProofReader) proof?:ClassicPaymentProofReader){this.proof=proof??new ClassicPaymentProofReader((ramps.reserve as ReserveReader).server);}
 private async actor(address:string):Promise<Actor>{const u=await this.ramps.db.user.findUnique({where:{walletAddress:address}});if(!u)throw new ForbiddenException();return {userId:u.id,address};}
 async authorizeWithdrawal(address:string,action:WithdrawalAction,phase:'PREPARE'|'SUBMIT'){
  const actor=await this.actor(address);await this.ramps.ledger.assertAccess(actor);await this.ramps.ledger.assertRecovery();
  const r=await this.ramps.db.rampOperation.findUnique({where:{id:action.input.rampId}}),q=r?.snapshot as unknown as FxQuoteView;
  if(!r||r.direction!=='WITHDRAW'||r.ownerUserId!==actor.userId||r.reserveAddress!==this.ramps.config.simulation!.reserveAddress||r.reserveAddress!==action.input.reserveAddress||q.usdcAtomic!==action.input.amountAtomic||r.status!=='AWAITING_SIGNATURE')throw new ConflictException('Yêu cầu rút đã đổi hoặc không thuộc ví đang ký');
  if(phase==='PREPARE'&&await this.ramps.db.rampTransferAttempt.findUnique({where:{rampId:r.id}}))throw new ConflictException('Đã có lượt ký; đối soát cùng giao dịch thay vì tạo lượt mới');
  return r;
 }
 async prepareIntent(input:NewIntent){
  if(!fxUuid(input.clientRequestId)||input.clientRequestId!==input.clientRequestId.toLowerCase())throw new ConflictException('Mã yêu cầu rút phải là UUID chữ thường');
  const action={action:'RAMP_WITHDRAW' as const,input:input.actionInput as unknown as WithdrawalAction['input']};
  const r=await this.authorizeWithdrawal(input.actor,action,'PREPARE'),body=TransactionBuilder.fromXDR(input.unsignedXdr,Networks.TESTNET);
  if(!(body instanceof Transaction))throw new ConflictException('Sai loại giao dịch rút');
  const expected:ExpectedPayment={network:Networks.TESTNET,txHash:input.txHash,source:input.actor,destination:r.reserveAddress,amountAtomic:action.input.amountAtomic,memoHash:withdrawalMemo(r.id),maxTime:body.timeBounds!.maxTime,createdAt:Math.floor(Date.now()/1000),sequence:body.sequence};
  checkPayment(input.unsignedXdr,expected,false);
  return this.ramps.ledger.transaction(async tx=>{
   await this.ramps.lockReserve(tx);
   const current=await tx.rampOperation.findUniqueOrThrow({where:{id:r.id}});
   if(current.status!=='AWAITING_SIGNATURE'||await tx.rampTransferAttempt.findUnique({where:{rampId:r.id}})||await tx.transactionIntent.count({where:{userId:r.ownerUserId,status:{in:['PREPARED','SUBMITTED','PENDING','UNKNOWN']},capabilityHash:{not:null}}}))throw new ConflictException('Ví đã có giao dịch đang mở');
   const intentId=stableId('withdraw-intent:'+r.id),attemptId=stableId('attempt:'+r.id);
   await this.ramps.ledger.record(tx,'prepared:'+r.id,{rampId:r.id,attemptId,unsignedXdr:input.unsignedXdr,expected,intentId,intent:{...input,expiresAt:input.expiresAt.toISOString()}},{rampId:r.id,attemptId});
   const intent=await tx.transactionIntent.create({data:{id:intentId,userId:r.ownerUserId,network:'testnet',action:'RAMP_WITHDRAW',actionInput:input.actionInput,clientRequestId:input.clientRequestId,capabilityHash:input.capabilityHash,payloadHash:input.payloadHash,unsignedXdr:input.unsignedXdr,txHash:input.txHash,expiresAt:input.expiresAt},include:{user:true}});
   await tx.rampTransferAttempt.create({data:{id:attemptId,rampId:r.id,intentId,source:input.actor,txHash:input.txHash,expected:expected as unknown as Prisma.InputJsonValue,unsignedXdr:input.unsignedXdr,expiresAt:input.expiresAt}});
   return intent;
  });
 }
 async claimSubmission(intentId:string,signedXdr:string){
  const a=await this.ramps.db.rampTransferAttempt.findUniqueOrThrow({where:{intentId}});
  checkPayment(signedXdr,a.expected as unknown as ExpectedPayment);
  return this.ramps.ledger.transaction(async tx=>{
   await this.ramps.lockReserve(tx);
   const r=await tx.rampOperation.findUniqueOrThrow({where:{id:a.rampId}}),intent=await tx.transactionIntent.findUniqueOrThrow({where:{id:intentId}});
   if(r.status!=='AWAITING_SIGNATURE'||intent.status!=='PREPARED'||intent.broadcastAt)return false;
   if(intent.expiresAt.getTime()-Date.now()<15000)throw new ConflictException('Lượt ký sắp hết hạn; hãy đối soát cùng yêu cầu');
   await this.ramps.ledger.record(tx,'signed:'+r.id,{rampId:r.id,attemptId:a.id,txHash:a.txHash,signedXdr},{rampId:r.id,attemptId:a.id});
   const now=new Date();await tx.transactionIntent.update({where:{id:intentId},data:{signedXdr,status:'SUBMITTED',broadcastAt:now,lastBroadcastAt:now}});
   await tx.rampTransferAttempt.update({where:{id:a.id},data:{signedXdr,state:'SEALED'}});
   await tx.rampOperation.update({where:{id:r.id},data:{status:'USDC_PENDING',version:{increment:1}}});return true;
  });
 }
 async noteBroadcast(intentId:string,uncertain:boolean){
  await this.ramps.ledger.transaction(async tx=>{await this.ramps.lockReserve(tx);await tx.transactionIntent.updateMany({where:{id:intentId,status:'SUBMITTED'},data:{status:uncertain?'UNKNOWN':'PENDING',errorCode:uncertain?'SUBMISSION_UNCERTAIN':null}});});
 }
 async requestCancel(address:string,rampId:string){
  const actor=await this.actor(address);await this.ramps.assertOwnership(actor,rampId);
  await this.ramps.ledger.transaction(async tx=>{
   await this.ramps.lockReserve(tx);const r=await tx.rampOperation.findUniqueOrThrow({where:{id:rampId},include:{attempt:true}});
   if(r.direction!=='WITHDRAW')throw new ConflictException('Không phải yêu cầu rút');
   if(['CANCELLED','CANCEL_REQUESTED'].includes(r.status))return;
   if(r.status!=='AWAITING_SIGNATURE')throw new ConflictException('Đã bắt đầu chuyển USDC; cần đối soát cùng yêu cầu');
   const status=r.attempt?'CANCEL_REQUESTED':'CANCELLED';
   if(r.attempt?.intentId){const i=await tx.transactionIntent.findUniqueOrThrow({where:{id:r.attempt.intentId}});if(i.broadcastAt||i.signedXdr)throw new ConflictException('Giao dịch đã được gửi');await tx.transactionIntent.update({where:{id:i.id},data:{status:'CANCELLED',txHash:null}});}
   await this.ramps.ledger.record(tx,(r.attempt?'cancel-request:':'cancel:')+r.id,{rampId:r.id},{rampId:r.id});
   await tx.rampOperation.update({where:{id:r.id},data:{status,version:{increment:1}}});
  });return this.ramps.get(actor,rampId);
 }
 async reconcileIntent(intentId:string){const a=await this.ramps.db.rampTransferAttempt.findUniqueOrThrow({where:{intentId}});await this.reconcile(a.rampId);return this.ramps.db.transactionIntent.findUniqueOrThrow({where:{id:intentId},include:{user:true}});}
 async recoverStagedTransitions(rampId?:string){await recoverWithdrawalTransitions(this,rampId);}
 async reconcile(rampId:string){
  await this.recoverStagedTransitions(rampId);
  const {db,ledger}=this.ramps;ledger.enabled();const r=await db.rampOperation.findUniqueOrThrow({where:{id:rampId},include:{attempt:true}});
  if(r.direction!=='WITHDRAW')throw new ConflictException('Sai chiều chuyển tiền');
  if(terminal.includes(r.status)){await ledger.assertRecovery();return;}
  const a=r.attempt;if(!a){await ledger.assertRecovery();return;}
  const inventory=await ledger.journal.inspect(),receipt=inventory.events.find(e=>e.eventKey==='receipt:'+r.id),expected=a.expected as unknown as ExpectedPayment;
  const result=receipt?verifyStoredPaymentProof(expected,(receipt.snapshot as {result:ClassicProofResult}).result):await this.proof.lookup(expected);
  if(result.status!=='UNKNOWN')verifyStoredPaymentProof(expected,result);
  // Only a verified matching receipt can admit recovery of its own pending payout records.
  const recovering=new Set<string>();if(result.status!=='UNKNOWN')for(const key of ['receipt:'+r.id,'payout:'+r.id,'fiat:withdraw:'+r.id,...(result.status==='PROVEN_ABSENT'&&r.status==='CANCEL_REQUESTED'?['cancel:'+r.id]:[])]){if(inventory.events.some(e=>e.eventKey===key&&!e.committed))recovering.add(key);}
  await ledger.transaction(async tx=>{
   await this.ramps.lockReserve(tx);const current=await tx.rampOperation.findUniqueOrThrow({where:{id:r.id}}),attempt=await tx.rampTransferAttempt.findUniqueOrThrow({where:{id:a.id}});
   if(terminal.includes(current.status))return;
   if(['SUCCESS','FAILED','ABSENT'].includes(attempt.state)&&(result.status==='UNKNOWN'||attempt.proofDigest!==result.digest))return;
   if(result.status==='UNKNOWN'){
    // A user may still be reading a signature prompt. Reading never broadcasts.
    if(!['AWAITING_SIGNATURE','CANCEL_REQUESTED'].includes(current.status)){await tx.rampOperation.update({where:{id:r.id},data:{status:'USDC_UNKNOWN'}});await tx.rampTransferAttempt.update({where:{id:a.id},data:{state:'UNKNOWN'}});}
    return;
   }
   await ledger.record(tx,'receipt:'+r.id,{rampId:r.id,attemptId:a.id,txHash:a.txHash,result},{rampId:r.id,attemptId:a.id});
   await tx.rampTransferAttempt.update({where:{id:a.id},data:{state:result.status==='PROVEN_ABSENT'?'ABSENT':result.status,proofDigest:result.digest,...('ledger'in result?{ledger:BigInt(result.ledger)}:{})}});
   if(result.status==='SUCCESS'){
    if(!attempt.intentId)throw new ConflictException('Thiếu liên kết lượt ký');
    await this.completeFiatPayout(current.id,result.digest,tx);
    await tx.transactionIntent.update({where:{id:attempt.intentId},data:{status:'SUCCESS',txHash:a.txHash,confirmedLedger:BigInt(result.ledger),errorCode:null}});
   }else{
    const status=current.status==='CANCEL_REQUESTED'&&result.status==='PROVEN_ABSENT'?'CANCELLED':'FAILED';
    if(status==='CANCELLED')await ledger.record(tx,'cancel:'+r.id,{rampId:r.id},{rampId:r.id});
    await tx.rampOperation.update({where:{id:r.id},data:{status,errorCode:result.status,version:{increment:1}}});
    if(attempt.intentId)await tx.transactionIntent.update({where:{id:attempt.intentId},data:{status:result.status==='PROVEN_ABSENT'?'EXPIRED':'FAILED',txHash:a.txHash,errorCode:result.status}});
   }
  },recovering);
 }
 private async completeFiatPayout(rampId:string,proofDigest:string,tx:LedgerTx){
  const r=await tx.rampOperation.findUniqueOrThrow({where:{id:rampId},include:{attempt:true}}),q=r.snapshot as unknown as FxQuoteView;
  if(r.attempt?.state!=='SUCCESS'||r.attempt.proofDigest!==proofDigest)throw new ConflictException('Chưa có bằng chứng nhận USDC');
  const outcome=this.provider.advance(r.channel,r.providerScenario as PayoutScenario);
  if(outcome==='COMPLETED'){
   await this.ramps.ledger.record(tx,'payout:'+r.id,{rampId:r.id,proofDigest,channel:r.channel,localMinor:q.localMinor,currency:q.currency},{rampId:r.id});
   await this.ramps.ledger.credit(r.ownerUserId,q.currency,q.localMinor,'withdraw:'+r.id,tx);
  }
  await tx.rampOperation.update({where:{id:r.id},data:{status:outcome,version:{increment:1},errorCode:outcome==='PAYOUT_RETRY'?'DEMO_PAYOUT_DELAYED':null}});
 }
 async claimDemoCash(actor:Actor,rampId:string){
  await this.ramps.assertOwnership(actor,rampId);const r=await this.ramps.db.rampOperation.findUniqueOrThrow({where:{id:rampId},include:{attempt:true}});
  if(r.direction!=='WITHDRAW'||r.channel!=='MONEYGRAM'||!['CASH_READY','COMPLETED'].includes(r.status)||r.attempt?.state!=='SUCCESS')throw new ConflictException('Phiếu mô phỏng chưa sẵn sàng');
  const receipt=(await this.ramps.ledger.journal.inspect()).events.find(e=>e.eventKey==='receipt:'+r.id);if(!receipt)throw new ConflictException('Thiếu bằng chứng nhận USDC');
  const result=verifyStoredPaymentProof(r.attempt.expected as unknown as ExpectedPayment,(receipt.snapshot as {result:ClassicProofResult}).result);if(result.status!=='SUCCESS'||r.attempt.proofDigest!==result.digest)throw new ConflictException('Bằng chứng không khớp');
  await this.ramps.ledger.transaction(async tx=>{
   await this.ramps.lockReserve(tx);const current=await tx.rampOperation.findUniqueOrThrow({where:{id:r.id}});if(current.status==='COMPLETED')return;if(current.status!=='CASH_READY')throw new ConflictException('Trạng thái phiếu đã đổi');
   const q=current.snapshot as unknown as FxQuoteView;
   await this.ramps.ledger.record(tx,'payout:'+r.id,{rampId:r.id,proofDigest:result.digest,channel:r.channel,localMinor:q.localMinor,currency:q.currency,authorization:'OWNER_CASH_CLAIM',authorizedBy:actor.userId},{rampId:r.id});
   await this.ramps.ledger.credit(actor.userId,q.currency as FiatCurrency,q.localMinor,'withdraw:'+r.id,tx);
   await tx.rampOperation.update({where:{id:r.id},data:{status:'COMPLETED',version:{increment:1}}});
  },new Set(['payout:'+r.id,'fiat:withdraw:'+r.id]));
  return this.ramps.get(actor,r.id);
 }
 async setScenario(rampId:string,scenario:PayoutScenario){if(!['SUCCESS','DELAY_PAYOUT'].includes(scenario))throw new ConflictException('Sai kịch bản mô phỏng');await this.ramps.ledger.transaction(async tx=>{await this.ramps.lockReserve(tx);const r=await tx.rampOperation.findUniqueOrThrow({where:{id:rampId}});if(r.direction!=='WITHDRAW'||terminal.includes(r.status))throw new ConflictException('Không thể đổi kịch bản yêu cầu này');await tx.rampOperation.update({where:{id:r.id},data:{providerScenario:scenario}});});}
}
