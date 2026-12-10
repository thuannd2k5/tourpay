import { Keypair, Networks, StrKey, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import type { ChainAction,DirectRequestInput,Allocation } from '@tourpay/shared-types';
import {isSettlementAction} from '@tourpay/shared-types';
import { parseAtomicAmount,validateAllocations,validOrderId } from '@tourpay/validators';
export function validateDirectRequest(value:unknown):DirectRequestInput {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid request');const r=value as Record<string,unknown>;
  if(Object.keys(r).length!==4||Object.keys(r).some(k=>!['recipient','amountAtomic','allocations','memo'].includes(k))||typeof r.recipient!=='string'||!StrKey.isValidEd25519PublicKey(r.recipient)||typeof r.amountAtomic!=='string'||BigInt(parseAtomicAmount(r.amountAtomic))<=0n||typeof r.memo!=='string'||new TextEncoder().encode(r.memo).length>280||!Array.isArray(r.allocations)||!r.allocations.length||r.allocations.length>10)throw new Error('Invalid request input');
  const allocations=r.allocations.map(a=>{if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==2||Object.keys(a).some(k=>!['memberAddress','amountAtomic'].includes(k))||typeof a.memberAddress!=='string'||!StrKey.isValidEd25519PublicKey(a.memberAddress)||typeof a.amountAtomic!=='string')throw new Error('Invalid allocation');return {memberAddress:a.memberAddress as string,amountAtomic:parseAtomicAmount(a.amountAtomic)};});
  validateAllocations(r.amountAtomic,allocations as Allocation[],allocations.map(a=>a.memberAddress));return {recipient:r.recipient,amountAtomic:r.amountAtomic,allocations,memo:r.memo};
}
export function validateAction(actor:string,input:unknown):ChainAction {
  if(!StrKey.isValidEd25519PublicKey(actor) || !input || typeof input!=='object') throw new Error('Invalid actor or action');
  const value=input as Record<string,unknown>;
  if(Object.keys(value).some(key=>!['action','input'].includes(key)) || !value.input || typeof value.input!=='object' || Array.isArray(value.input)) throw new Error('Invalid action shape');
  const data=value.input as Record<string,unknown>;
  if(typeof value.action==='string'&&isSettlementAction({action:value.action})){
    const a=value.action,keys=['tripId','fundId','contractId',...(!['START_SETTLEMENT','CLOSE_FUND'].includes(a)?['settlementId']:[]),...(a==='PAY_SETTLEMENT_DEBT'?['amountAtomic']:[])];
    if(Object.keys(data).length!==keys.length||Object.keys(data).some(k=>!keys.includes(k))||('settlementId' in data&&data.settlementId!=='1'))throw Error('Invalid settlement reference');validateAction(actor,{action:'CREATE_FUND',input:{tripId:data.tripId,fundId:data.fundId,contractId:data.contractId}});if(a==='PAY_SETTLEMENT_DEBT'&&(typeof data.amountAtomic!=='string'||BigInt(parseAtomicAmount(data.amountAtomic))<=0n))throw Error('Invalid debt amount');return {action:a,input:{...data}} as ChainAction;
  }
  if(value.action==='RAMP_WITHDRAW'){
    if(Object.keys(data).length!==3||Object.keys(data).some(k=>!['rampId','reserveAddress','amountAtomic'].includes(k))||typeof data.rampId!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.rampId)||typeof data.reserveAddress!=='string'||!StrKey.isValidEd25519PublicKey(data.reserveAddress)||data.rampId!==data.rampId.toLowerCase()||data.reserveAddress===actor||typeof data.amountAtomic!=='string'||!/^[1-9][0-9]*$/.test(data.amountAtomic)||BigInt(data.amountAtomic)>200000000n||BigInt(data.amountAtomic)%100000n)throw Error('Invalid withdrawal');
    return {action:'RAMP_WITHDRAW',input:{...data}} as ChainAction;
  }
  if(value.action==='CREATE_ORDER'){

    if(Object.keys(data).length!==4||Object.keys(data).some(k=>!['contractId','orderId','amountAtomic','recipient'].includes(k))||typeof data.contractId!=='string'||!StrKey.isValidContract(data.contractId)||!validOrderId(data.orderId)||data.recipient!==actor||typeof data.amountAtomic!=='string'||BigInt(parseAtomicAmount(data.amountAtomic))<=0n)throw Error('Invalid merchant order');return {action:'CREATE_ORDER',input:{...data}} as ChainAction;
  }
  if(['CREATE_QR_REQUEST','CREATE_REIMBURSEMENT_REQUEST','CREATE_REQUEST','REVISE_REQUEST','APPROVE_REQUEST','REJECT_REQUEST','CANCEL_REQUEST','EXPIRE_REQUEST','EXECUTE_REQUEST'].includes(value.action as string)){
    const qr=value.action==='CREATE_QR_REQUEST',advance=value.action==='CREATE_REIMBURSEMENT_REQUEST',create=value.action==='CREATE_REQUEST'||advance||qr,edit=value.action==='REVISE_REQUEST';const extras=['requestId',...(!create?['expectedVersion']:[]),...(create||edit?['request']:[]),...(advance?['expenseId','proofHash']:[]),...(qr?['orderRef']:[]),...(value.action==='REJECT_REQUEST'?['reason']:[])];
    if(Object.keys(data).length!==3+extras.length||Object.keys(data).some(k=>!['tripId','fundId','contractId',...extras].includes(k))||typeof data.requestId!=='string'||!/^[1-9]\d{0,19}$/.test(data.requestId)||BigInt(data.requestId)>18446744073709551615n||(!create&&(!Number.isInteger(data.expectedVersion)||Number(data.expectedVersion)<1||Number(data.expectedVersion)>4294967295)))throw new Error('Invalid request reference');
    validateAction(actor,{action:'CREATE_FUND',input:{tripId:data.tripId,fundId:data.fundId,contractId:data.contractId}});
    if(qr){const ref=data.orderRef as Record<string,unknown>|undefined;if(!ref||typeof ref!=='object'||Array.isArray(ref)||Object.keys(ref).length!==2||typeof ref.merchantAddress!=='string'||!StrKey.isValidEd25519PublicKey(ref.merchantAddress)||!validOrderId(ref.orderId))throw Error('Invalid QR order reference');}
    if(advance&&(typeof data.expenseId!=='string'||!/^[1-9]\d{0,19}$/.test(data.expenseId)||BigInt(data.expenseId)>18446744073709551615n||typeof data.proofHash!=='string'||!/^[a-f0-9]{64}$/.test(data.proofHash)||/^0+$/.test(data.proofHash)||validateDirectRequest(data.request).recipient!==actor))throw new Error('Invalid reimbursement claimant or proof');
    if(value.action==='REJECT_REQUEST'&&(typeof data.reason!=='string'||!data.reason.trim()||new TextEncoder().encode(data.reason).length>280))throw new Error('Invalid rejection reason');
    return {action:value.action,input:{...data,...(create||edit?{request:validateDirectRequest(data.request)}:{})}} as ChainAction;
  }
  if(['CREATE_FUND','INVITE_MEMBER','ACCEPT_INVITE','ACTIVATE_FUND','CONTRIBUTE'].includes(value.action as string)) {
    const keys=['tripId','fundId','contractId',...(value.action==='INVITE_MEMBER'?['member']:[]),...(value.action==='CONTRIBUTE'?['amountAtomic']:[])];
    if(Object.keys(data).length!==keys.length||Object.keys(data).some(k=>!keys.includes(k))||typeof data.tripId!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.tripId)||typeof data.fundId!=='string'||!/^[1-9]\d{0,19}$/.test(data.fundId)||BigInt(data.fundId)>18446744073709551615n||typeof data.contractId!=='string'||!StrKey.isValidContract(data.contractId))throw new Error('Invalid fund reference');
    if(value.action==='INVITE_MEMBER'&&(typeof data.member!=='string'||!StrKey.isValidEd25519PublicKey(data.member)))throw new Error('Invalid invited wallet');
    if(value.action==='CONTRIBUTE'&&(typeof data.amountAtomic!=='string'||BigInt(parseAtomicAmount(data.amountAtomic))<=0n))throw new Error('Invalid contribution');
    return {action:value.action,input:{...data}} as ChainAction;
  }
  if(value.action==='ADD_TRUSTLINE' && Object.keys(data).length===0) return {action:'ADD_TRUSTLINE',input:{}};
  if(value.action==='DEMO_TRANSFER' && Object.keys(data).length===2 && typeof data.recipient==='string' && StrKey.isValidEd25519PublicKey(data.recipient) && typeof data.amountAtomic==='string') {
    const amountAtomic=parseAtomicAmount(data.amountAtomic);
    if(BigInt(amountAtomic)<=0n) throw new Error('Amount must be positive');
    return {action:'DEMO_TRANSFER',input:{recipient:data.recipient,amountAtomic}};
  }
  throw new Error('Unsupported testnet action');
}
export function verifySignedEnvelope(unsigned:string,signed:string,actor:string):Transaction {
  if(!StrKey.isValidEd25519PublicKey(actor) || signed.length>100000) throw new Error('Invalid signing input');
  const expected=TransactionBuilder.fromXDR(unsigned,Networks.TESTNET);
  const received=TransactionBuilder.fromXDR(signed,Networks.TESTNET);
  if(!(expected instanceof Transaction) || !(received instanceof Transaction) || received.source!==actor || !Buffer.from(expected.hash()).equals(Buffer.from(received.hash()))) throw new Error('Signed transaction does not match the prepared intent');
  if(!received.signatures.some(signature=>Keypair.fromPublicKey(actor).verify(received.hash(),signature.signature))) throw new Error('A valid signature from the source wallet is required');
  return received;
}
