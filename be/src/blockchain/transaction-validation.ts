import { Keypair, Networks, StrKey, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import type { ChainAction } from '@tourpay/shared-types';
import { parseAtomicAmount } from '@tourpay/validators';
export function validateAction(actor:string,input:unknown):ChainAction {
  if(!StrKey.isValidEd25519PublicKey(actor) || !input || typeof input!=='object') throw new Error('Invalid actor or action');
  const value=input as Record<string,unknown>;
  if(Object.keys(value).some(key=>!['action','input'].includes(key)) || !value.input || typeof value.input!=='object' || Array.isArray(value.input)) throw new Error('Invalid action shape');
  const data=value.input as Record<string,unknown>;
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
