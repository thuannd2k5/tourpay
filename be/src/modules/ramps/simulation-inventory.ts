import {ServiceUnavailableException} from '@nestjs/common';import {createHash} from 'node:crypto';import type {PrismaClient} from '../../generated/prisma/client';import {canonicalJson} from '../fx/fx-binding';import type {JournalEvent} from './recovery-journal';
import {checkPayment,verifyOperatorSigned,verifyStoredPaymentProof,type ExpectedPayment,type ClassicProofResult} from './classic-payment-proof';
const same=(a:unknown,b:unknown)=>canonicalJson(a)===canonicalJson(b),hash=(v:unknown)=>createHash('sha256').update(canonicalJson(v)).digest('hex');
export async function verifySimulationInventory(db:PrismaClient,events:JournalEvent[],recovering:ReadonlySet<string>=new Set()){
 const map=new Map(events.map(e=>[e.eventKey,e]));const [access,holds,ramps,attempts,postings]=await Promise.all([db.simulationAccess.findMany({include:{user:true}}),db.fiatHold.findMany({include:{account:true}}),db.rampOperation.findMany(),db.rampTransferAttempt.findMany(),db.fiatJournal.findMany()]);
 const fail=(key:string):never=>{throw new ServiceUnavailableException('Cần phục hồi/đối soát nhật ký: '+key);};
 const need=(key:string)=>{const e=map.get(key);if(!e)fail(key);return e!;};
 for(const a of access){const e=need('mapping:'+a.user.walletAddress);if(!same(e.snapshot,{userId:a.userId,walletAddress:a.user.walletAddress,simulation:true}))fail(e.eventKey);}
 for(const row of postings){const e=need('fiat:'+row.businessKey);if(e.digest!==row.recoveryDigest||hash(e.snapshot)!==row.payloadHash)fail(e.eventKey);}
 for(const h of holds){const e=need('hold:'+h.businessKey),s=e.snapshot as {id:string;accountId:string;amountMinor:string};if(s.id!==h.id||s.accountId!==h.accountId||s.amountMinor!==h.amountMinor.toString())fail(e.eventKey);if(h.state==='RELEASED')need('release:'+h.id);if(h.state==='COMMITTED'&&(!h.committedBusinessKey||!postings.some(p=>p.businessKey===h.committedBusinessKey)))fail(e.eventKey);}
 for(const r of ramps){
  const e=need('accept:'+r.id),s=e.snapshot as Record<string,unknown>;
  if(s.id!==r.id||s.ownerUserId!==r.ownerUserId||s.clientRequestId!==r.clientRequestId||s.reserveAddress!==r.reserveAddress||s.fiatHoldId!==r.fiatHoldId||s.channel!==r.channel||!same(s.quote,r.snapshot))fail(e.eventKey);
  const a=attempts.find(a=>a.rampId===r.id);
  if(r.direction==='WITHDRAW'){
   if(r.fiatHoldId||s.direction!=='WITHDRAW')fail(e.eventKey);
   if(r.status==='CANCELLED')need('cancel:'+r.id);
   if(r.status==='CANCEL_REQUESTED')need('cancel-request:'+r.id);
   if(a){
    const prepared=need('prepared:'+r.id),v=prepared.snapshot as {intentId:string;intent:{actor:string;actionInput:unknown;unsignedXdr:string;txHash:string;clientRequestId:string;capabilityHash:string;payloadHash:string}};
    const i=a.intentId?await db.transactionIntent.findUnique({where:{id:a.intentId}}):null;
    if(!i||i.id!==v.intentId||i.userId!==r.ownerUserId||i.action!=='RAMP_WITHDRAW'||i.unsignedXdr!==a.unsignedXdr||i.unsignedXdr!==v.intent.unsignedXdr||i.clientRequestId!==v.intent.clientRequestId||i.capabilityHash!==v.intent.capabilityHash||i.payloadHash!==v.intent.payloadHash||!same(i.actionInput,v.intent.actionInput))fail(prepared.eventKey);
    const expected=a.expected as unknown as ExpectedPayment,q=r.snapshot as {usdcAtomic:string};
    if(expected.source!==s.ownerWallet||a.source!==expected.source||expected.destination!==r.reserveAddress||expected.amountAtomic!==q.usdcAtomic||v.intent.txHash!==a.txHash||expected.txHash!==a.txHash||!same(i!.actionInput,{rampId:r.id,reserveAddress:r.reserveAddress,amountAtomic:q.usdcAtomic}))fail(prepared.eventKey);
    checkPayment(a.unsignedXdr,expected,false);
    if(i!.signedXdr!==a.signedXdr||(i!.status==='CANCELLED'?i!.txHash!==null:i!.txHash!==a.txHash))fail(prepared.eventKey);
    if(a.state==='SUCCESS'||i!.status==='SUCCESS'){
     if(a.state!=='SUCCESS'||i!.status!=='SUCCESS'||!a.ledger||i!.confirmedLedger!==a.ledger||!['PAYOUT_PENDING','PAYOUT_RETRY','CASH_READY','COMPLETED'].includes(r.status))fail(prepared.eventKey);
    }else if(i!.confirmedLedger!==null)fail(prepared.eventKey);
    if(['FAILED','ABSENT'].includes(a.state)&&(!['FAILED','CANCELLED'].includes(r.status)||i!.status!==(a.state==='ABSENT'?'EXPIRED':'FAILED')))fail(prepared.eventKey);
    if(r.status==='FAILED'&&!['FAILED','ABSENT'].includes(a.state))fail(prepared.eventKey);
    if(!['SUCCESS','FAILED','ABSENT'].includes(a.state)&&!['PREPARED','EXPIRED','CANCELLED','SUBMITTED','PENDING','UNKNOWN'].includes(i!.status))fail(prepared.eventKey);
    if(i!.status==='CANCELLED'&&r.status!=='CANCEL_REQUESTED')fail(prepared.eventKey);
    if(['PAYOUT_PENDING','PAYOUT_RETRY','CASH_READY','COMPLETED'].includes(r.status)&&a.state!=='SUCCESS')fail(e.eventKey);
   }else if(!['AWAITING_SIGNATURE','CANCELLED'].includes(r.status))fail(e.eventKey);
   if(r.status==='COMPLETED'){need('payout:'+r.id);if(!postings.some(p=>p.businessKey==='withdraw:'+r.id))fail(e.eventKey);}
   continue;
  }
  const h=holds.find(h=>h.id===r.fiatHoldId);if(!h)fail(e.eventKey);
  if(r.status==='CANCELLED'){need('cancel:'+r.id);if(h!.state!=='RELEASED')fail(e.eventKey);}
  if(r.status==='FAILED'&&!a)need('provider-reject:'+r.id);
  if(['PROCESSING','USDC_PENDING','USDC_UNKNOWN','COMPLETED'].includes(r.status)||a)need('claim:'+r.id);
  if(r.status==='COMPLETED'&&(h!.state!=='COMMITTED'||a?.state!=='SUCCESS'))fail(e.eventKey);
 }
 for(const a of attempts){const e=need('prepared:'+a.rampId),s=e.snapshot as {attemptId:string;unsignedXdr:string;expected:unknown};if(s.attemptId!==a.id||s.unsignedXdr!==a.unsignedXdr||!same(s.expected,a.expected))fail(e.eventKey);if(a.signedXdr){const signed=need('signed:'+a.rampId),v=signed.snapshot as {signedXdr:string;attemptId:string;txHash:string};if(v.signedXdr!==a.signedXdr||v.attemptId!==a.id||v.txHash!==a.txHash)fail(signed.eventKey);verifyOperatorSigned(a.unsignedXdr,a.signedXdr,a.expected as unknown as ExpectedPayment);}if(['SUCCESS','FAILED','ABSENT'].includes(a.state)){const receipt=need('receipt:'+a.rampId),result=(receipt.snapshot as {result:ClassicProofResult}).result;verifyStoredPaymentProof(a.expected as unknown as ExpectedPayment,result);if(result.status==='UNKNOWN'||a.proofDigest!==result.digest)fail(receipt.eventKey);}}
 for(const e of events){if(recovering.has(e.eventKey)&&!e.committed)continue;const s=e.snapshot as Record<string,unknown>,key=e.eventKey;
  if(key==='environment')continue;
  if(key.startsWith('mapping:')){if(!access.some(a=>a.userId===s.userId&&a.user.walletAddress===s.walletAddress))fail(key);}
  else if(key.startsWith('fiat:')){if(!postings.some(p=>p.businessKey===key.slice(5)&&p.payloadHash===hash(e.snapshot)))fail(key);}
  else if(key.startsWith('hold:')){if(!holds.some(h=>h.id===s.id&&h.businessKey===key.slice(5)))fail(key);}
  else if(key.startsWith('release:')){if(!holds.some(h=>h.id===s.holdId&&h.state==='RELEASED'))fail(key);}
  else if(key.startsWith('accept:')){if(!ramps.some(r=>r.id===s.id))fail(key);}
  else if(key.startsWith('claim:')){if(!ramps.some(r=>r.id===s.rampId&&(r.direction==='WITHDRAW'?attempts.some(a=>a.rampId===r.id):!['AWAITING_OPERATOR','CANCELLED'].includes(r.status))))fail(key);}
  else if(key.startsWith('cancel-request:')){if(!ramps.some(r=>r.id===s.rampId&&r.direction==='WITHDRAW'&&['CANCEL_REQUESTED','CANCELLED','COMPLETED','FAILED','PAYOUT_PENDING','PAYOUT_RETRY','CASH_READY'].includes(r.status)))fail(key);}
  else if(key.startsWith('payout:')){const r=ramps.find(r=>r.id===s.rampId),q=r?.snapshot as {currency:string;localMinor:string}|undefined,a=attempts.find(a=>a.rampId===s.rampId);if(!r||r.direction!=='WITHDRAW'||r.status!=='COMPLETED'||a?.state!=='SUCCESS'||a.proofDigest!==s.proofDigest||q?.currency!==s.currency||q?.localMinor!==s.localMinor||r.channel!==s.channel||!postings.some(p=>p.businessKey==='withdraw:'+r.id))fail(key);}
  else if(key.startsWith('cancel:')){if(!ramps.some(r=>r.id===s.rampId&&r.status==='CANCELLED'))fail(key);}
  else if(key.startsWith('provider-reject:')){if(!ramps.some(r=>r.id===s.rampId&&r.status==='FAILED'))fail(key);}
  else if(key.startsWith('prepared:')){if(!attempts.some(a=>a.id===s.attemptId&&a.rampId===s.rampId&&a.unsignedXdr===s.unsignedXdr&&same(a.expected,s.expected)))fail(key);}
  else if(key.startsWith('signed:')){if(!attempts.some(a=>a.id===s.attemptId&&a.rampId===s.rampId&&a.signedXdr===s.signedXdr&&a.txHash===s.txHash))fail(key);}
  else if(key.startsWith('receipt:')){const result=s.result as {status?:string};if(!attempts.some(a=>a.id===s.attemptId&&a.rampId===s.rampId&&a.txHash===s.txHash&&a.state===(result.status==='PROVEN_ABSENT'?'ABSENT':result.status)))fail(key);}
  else fail(key);
 }
}
