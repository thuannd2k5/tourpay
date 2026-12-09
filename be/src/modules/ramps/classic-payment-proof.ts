import {Asset,Keypair,Networks,Transaction,TransactionBuilder,rpc,xdr} from '@stellar/stellar-sdk';
import {createHash} from 'node:crypto';
import {canonicalJson} from '../fx/fx-binding';
export const USDC_ISSUER='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
export const USDC_ASSET=new Asset('USDC',USDC_ISSUER);
export interface ExpectedPayment {network:string;txHash:string;source:string;destination:string;amountAtomic:string;memoHash:string;maxTime:string;createdAt:number;sequence:string}
export type ClassicProofResult={status:'SUCCESS'|'FAILED';ledger:string;digest:string;raw:unknown}|{status:'PROVEN_ABSENT';digest:string;raw:unknown}|{status:'UNKNOWN'};
export function atomicAmount(text:string){if(!/^(0|[1-9][0-9]*)(\.[0-9]{1,7})?$/.test(text))throw Error('Invalid chain amount');const [w,f='']=text.split('.');return (BigInt(w!)*10000000n+BigInt(f.padEnd(7,'0'))).toString();}
export function checkPayment(signed:string,e:ExpectedPayment,signature=true):Transaction{
 if(e.network!==Networks.TESTNET||!/^[a-f0-9]{64}$/.test(e.txHash)||!/^[a-f0-9]{64}$/.test(e.memoHash)||!/^[1-9][0-9]*$/.test(e.amountAtomic)||BigInt(e.amountAtomic)%100000n||BigInt(e.amountAtomic)>200000000n)throw Error('Invalid pinned payment');
 const tx=TransactionBuilder.fromXDR(signed,Networks.TESTNET);if(!(tx instanceof Transaction)||tx.toEnvelope().type!=='envelopeTypeTx'||Buffer.from(tx.hash()).toString('hex')!==e.txHash||tx.source!==e.source||tx.sequence!==e.sequence||tx.operations.length!==1||BigInt(tx.fee)>100000n||BigInt(tx.fee)<100n||tx.timeBounds?.maxTime!==e.maxTime||Number(e.maxTime)>e.createdAt+185||Number(e.maxTime)<=e.createdAt||tx.memo.type!=='hash'||Buffer.from(tx.memo.value as Uint8Array).toString('hex')!==e.memoHash)throw Error('Payment envelope mismatch');
 const op=tx.operations[0]!;if(op.type!=='payment'||op.source&&op.source!==e.source||op.destination!==e.destination||op.asset.code!=='USDC'||op.asset.issuer!==USDC_ISSUER||atomicAmount(op.amount)!==e.amountAtomic)throw Error('Payment body mismatch');
 if(signature&&!tx.signatures.some(s=>Keypair.fromPublicKey(e.source).verify(tx.hash(),s.signature)))throw Error('Missing reserve signature');return tx;
}
export function verifyOperatorSigned(unsigned:string,signed:string,e:ExpectedPayment){const before=checkPayment(unsigned,e,false),after=checkPayment(signed,e);if(Buffer.from(before.hash()).toString('hex')!==Buffer.from(after.hash()).toString('hex'))throw Error('Signer changed body');return after;}
type RpcPort={getNetwork():Promise<{passphrase:string}>;getTransaction(hash:string):Promise<unknown>};
type HorizonReceipt={hash:string;envelope_xdr:string;successful:boolean;ledger:number;created_at:string;operations:Array<{type:string;source_account?:string;to?:string;asset_type?:string;asset_code?:string;asset_issuer?:string;amount?:string}>};
const checksum=(raw:unknown)=>createHash('sha256').update(canonicalJson(raw)).digest('hex');
export function verifyStoredPaymentProof(e:ExpectedPayment,saved:ClassicProofResult):ClassicProofResult{
 if(e.network!==Networks.TESTNET||!Number.isSafeInteger(e.createdAt)||Number(e.maxTime)<=e.createdAt||Number(e.maxTime)>e.createdAt+185)throw Error('Invalid payment bounds');
 if(saved.status==='UNKNOWN')throw Error('No final evidence');const raw=saved.raw as Record<string,unknown>;if(saved.digest!==checksum(raw))throw Error('Receipt checksum mismatch');
 if(raw.source==='RPC'){
  const p=raw as {source:string;hash:string;envelope:string;result:string;ledger:number};checkPayment(p.envelope,e);const code=xdr.TransactionResult.fromXDR(p.result,'base64').result.type,status=code==='txSuccess'?'SUCCESS':code==='txFailed'?'FAILED':null;
  if(!status||p.hash!==e.txHash||!Number.isSafeInteger(p.ledger)||p.ledger<=0||saved.status!==status||!('ledger'in saved)||saved.ledger!==String(p.ledger))throw Error('Invalid RPC receipt');return saved;
 }
 if(raw.source==='HORIZON'){
  const t=raw.receipt as HorizonReceipt;checkPayment(t.envelope_xdr,e);if(typeof t.successful!=='boolean'||t.hash!==e.txHash||!Number.isSafeInteger(t.ledger)||t.ledger<=0||!Number.isFinite(Date.parse(t.created_at))||!Array.isArray(t.operations))throw Error('Malformed Horizon receipt');const op=t.operations[0],status=t.successful?'SUCCESS':'FAILED';
  if(t.successful&&(t.operations.length!==1||op?.type!=='payment'||op.source_account!==e.source||op.to!==e.destination||op.asset_code!=='USDC'||op.asset_issuer!==USDC_ISSUER||op.asset_type!=='credit_alphanum4'||atomicAmount(op.amount??'')!==e.amountAtomic))throw Error('Horizon payment mismatch');if(saved.status!==status||!('ledger'in saved)||saved.ledger!==String(t.ledger))throw Error('Receipt outcome mismatch');return saved;
 }
 if(raw.source==='RPC_ABSENCE'){
  const p=raw as {hash:string;network:string;observedAt:number;oldestLedgerCloseTime:number;latestLedgerCloseTime:number};if(saved.status!=='PROVEN_ABSENT'||p.hash!==e.txHash||p.network!==Networks.TESTNET||![p.observedAt,p.oldestLedgerCloseTime,p.latestLedgerCloseTime].every(Number.isSafeInteger)||p.observedAt<Number(e.maxTime)+30||p.observedAt>Math.floor(Date.now()/1000)+5||p.oldestLedgerCloseTime>e.createdAt-60||p.latestLedgerCloseTime<Number(e.maxTime)+30||p.latestLedgerCloseTime>p.observedAt+5)throw Error('Insufficient absence coverage');return saved;
 }
 throw Error('Unknown receipt source');
}
export class ClassicPaymentProofReader {
 constructor(readonly server:RpcPort,readonly horizon:(hash:string)=>Promise<HorizonReceipt|null>=async hash=>{const root='https://horizon-testnet.stellar.org',r=await fetch(`${root}/transactions/${hash}`,{signal:AbortSignal.timeout(10000)});if(!r.ok)return null;const t=await r.json() as HorizonReceipt,ops=await fetch(`${root}/transactions/${hash}/operations?limit=2&include_failed=true`,{signal:AbortSignal.timeout(10000)});if(!ops.ok)return null;return {...t,operations:(await ops.json() as {_embedded:{records:HorizonReceipt['operations']}})._embedded.records};}){}
 async lookup(e:ExpectedPayment):Promise<ClassicProofResult>{
  let response:unknown;try{if((await this.server.getNetwork()).passphrase!==Networks.TESTNET)return {status:'UNKNOWN'};response=await this.server.getTransaction(e.txHash);const r=response as rpc.Api.GetTransactionResponse;if((r.status==='SUCCESS'||r.status==='FAILED')&&r.envelopeXdr&&r.resultXdr){const raw={source:'RPC',hash:e.txHash,envelope:r.envelopeXdr.toXDR('base64'),result:r.resultXdr.toXDR('base64'),ledger:r.ledger};return verifyStoredPaymentProof(e,{status:r.status,ledger:String(r.ledger),digest:checksum(raw),raw});}}catch{/* Never infer a result from a transport or decoding error. */}
  try{const t=await this.horizon(e.txHash);if(t){const raw={source:'HORIZON',receipt:t};return verifyStoredPaymentProof(e,{status:t.successful===true?'SUCCESS':'FAILED',ledger:String(t.ledger),digest:checksum(raw),raw});}}catch{return {status:'UNKNOWN'};}
  const r=response as {status?:string;oldestLedgerCloseTime?:number;latestLedgerCloseTime?:number}|undefined;if(r?.status==='NOT_FOUND'){const raw={source:'RPC_ABSENCE',network:Networks.TESTNET,hash:e.txHash,observedAt:Math.floor(Date.now()/1000),oldestLedgerCloseTime:r.oldestLedgerCloseTime,latestLedgerCloseTime:r.latestLedgerCloseTime};try{return verifyStoredPaymentProof(e,{status:'PROVEN_ABSENT',digest:checksum(raw),raw});}catch{return {status:'UNKNOWN'};}}return {status:'UNKNOWN'};
 }
}
