import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {Account,Keypair,Networks,TransactionBuilder} from '@stellar/stellar-sdk';
import {IntentRepository} from '../src/blockchain/intent-repository';
import {requestCall} from '../src/blockchain/request-call';
import type {ChainAction,FxScope,RequestView} from '@tourpay/shared-types';
import {FxQuotesService} from '../src/modules/fx/fx-quotes.service';
import {FxBindingService} from '../src/modules/fx/fx-binding.service';
import {testDatabase as fxDatabase} from './helpers/test-database';
import {TripsService} from '../src/modules/trips/trips.service';
import {FundReader} from '../src/blockchain/fund-reader';
import {bindFxContent,fxScopeKey} from '../src/modules/fx/fx-binding';
const f=fxDatabase(),db=f.db;let quotes:FxQuotesService,bindings:FxBindingService;
const contractId='CB4FRAPOQGMPP7VNJZ2QWHYRFPB5HPAGITQSTREDI7FMOWYGNUO3I4LZ';
const sacId='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
async function fixture(){const address=Keypair.random().publicKey(),u=await db.user.create({data:{walletAddress:address}}),actor={userId:u.id,address};const trip=await db.trip.create({data:{name:'FX',ownerId:u.id,fundId:'1',contractId}});const quote=await quotes.create(actor,{clientRequestId:randomUUID(),purpose:'SPEND',currency:'THB',localMinor:'10500'});const scope:FxScope={kind:'REQUEST',network:'testnet',contractId,tripId:trip.id,fundId:'1',requestId:'8',requestVersion:1};const action:ChainAction={action:'CREATE_REQUEST',input:{tripId:trip.id,fundId:'1',contractId,requestId:'8',request:{recipient:Keypair.random().publicKey(),amountAtomic:'30000000',memo:'Ăn uống',allocations:[{memberAddress:address,amountAtomic:'30000000'}]}}};return {actor,scope,action,quote};}
function request(action:ChainAction,creatorAddress:string):RequestView{if(!('request'in action.input))throw Error('request');return {id:'8',fundId:'1',creatorAddress,token:sacId,version:1,state:'PENDING',input:action.input.request,approvalAddresses:[],createdAt:'1',expiresAt:'10000',paidAt:null,reason:null,expenseId:null,kind:'DIRECT'};}
async function accept(x:Awaited<ReturnType<typeof fixture>>,b:Awaited<ReturnType<FxBindingService['bind']>>,status:'PREPARED'|'SUCCESS'='PREPARED'){
 const tx=new TransactionBuilder(new Account(x.actor.address,String(1+await db.transactionIntent.count({where:{userId:x.actor.userId}}))),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(requestCall(x.actor.address,b.boundAction as import('@tourpay/shared-types').RequestAction)).setTimeout(180).build();
 const row=await new IntentRepository(db).create({actor:x.actor.address,clientRequestId:randomUUID(),capabilityHash:'a'.repeat(64),payloadHash:'b'.repeat(64),unsignedXdr:tx.toXDR(),txHash:Buffer.from(tx.hash()).toString('hex'),expiresAt:new Date(Date.now()+180000),action:b.boundAction.action,actionInput:b.boundAction.input as never,tripId:x.scope.kind==='REQUEST'?x.scope.tripId:undefined,fxBindingId:b.id});
 if(status==='SUCCESS')await db.transactionIntent.update({where:{id:row.id},data:{status:'SUCCESS',confirmedLedger:100n}});return row;
}
describe('draft FX snapshots and chain metadata verification',()=>{
 beforeAll(async()=>{await f.start();quotes=new FxQuotesService(db);await quotes.onModuleInit();const reader={deployment:()=>({sacId,contractId,contractVersion:6})} as FundReader;bindings=new FxBindingService(db,quotes,new TripsService(db),reader);},45000);afterAll(()=>f.stop());
 it('binds once, allows exact retries and verifies only matching on-chain content',async()=>{
  const x=await fixture(),b=await bindings.bind(x.actor,x.quote.id,x.scope,x.action),again=await bindings.bind(x.actor,x.quote.id,x.scope,x.action);expect(again.id).toBe(b.id);
  await accept(x,b,'SUCCESS');const chain=request(b.boundAction,x.actor.address);expect(await bindings.verifyRequestMetadata(x.scope,chain)).toMatchObject({status:'VERIFIED',digest:b.digest});
  const changed=structuredClone(chain);changed.input.recipient=x.actor.address;expect(await bindings.verifyRequestMetadata(x.scope,changed)).toEqual({status:'MISMATCH'});
  expect(await bindings.verifyRequestMetadata({...x.scope,fundId:'2'},chain)).toEqual({status:'MISMATCH'});
  const lost=structuredClone(chain);lost.input.memo='Ăn uống';expect(await bindings.verifyRequestMetadata(x.scope,lost)).toEqual({status:'MISMATCH'});
  await expect(bindings.bind(x.actor,x.quote.id,x.scope,{...x.action,input:{...x.action.input,requestId:'9'}} as ChainAction)).rejects.toThrow();
 });
 it.each(['QR','REIMBURSEMENT'] as const)('verifies the linked identity on every revision: %s',async kind=>{
  const x=await fixture();if(x.scope.kind!=='REQUEST'||x.action.action!=='CREATE_REQUEST')throw Error('fixture');
  const ref={merchantAddress:x.action.input.request.recipient,orderId:'FX-1'},scope={...x.scope,requestVersion:2,requestKind:kind,...(kind==='QR'?{orderRef:ref}:{expenseId:'9'})};
  const action:ChainAction={action:'REVISE_REQUEST',input:{...x.action.input,expectedVersion:1,request:{...x.action.input.request,recipient:kind==='QR'?ref.merchantAddress:x.actor.address}}},q=x.quote;
  const snapshot={quoteId:q.id,purpose:q.purpose,currency:q.currency,localMinor:q.localMinor,usdcAtomic:q.usdcAtomic,rounding:q.rounding,policy:q.policy},content=bindFxContent(x.actor.address,scope,snapshot,action),row=await db.fxBinding.create({data:{ownerUserId:x.actor.userId,quoteId:q.id,digest:content.digest,scopeKey:fxScopeKey(scope),scope:scope as never,snapshot:snapshot as never,boundAction:content.boundAction as never,expiresAt:new Date(q.expiresAt)}}),b=bindings.view(row);
  await accept(x,b,'SUCCESS');const chain={...request(b.boundAction,x.actor.address),version:2,kind,...(kind==='QR'?{orderRef:ref}:{advanceExpenseId:'9'})};expect((await bindings.verifyRequestMetadata(scope,chain)).status).toBe('VERIFIED');
  const changed={...chain,...(kind==='QR'?{orderRef:{...ref,orderId:'FX-OTHER'}}:{advanceExpenseId:'10'})};expect((await bindings.verifyRequestMetadata(scope,changed)).status).toBe('MISMATCH');
 });
 it('does not fabricate FX for old requests and reports unknown markers as missing',async()=>{
  const x=await fixture(),chain=request(x.action,x.actor.address);expect(await bindings.verifyRequestMetadata(x.scope,chain)).toEqual({status:'NONE'});
  chain.input.memo+='\n[FX1:'+'a'.repeat(64)+']';expect(await bindings.verifyRequestMetadata(x.scope,chain)).toEqual({status:'MISSING'});
 });
 it('denies a foreign trip and atomically assigns a quote to only one binding',async()=>{
  const a=await fixture(),b=await fixture();await expect(bindings.bind(b.actor,b.quote.id,a.scope,a.action)).rejects.toThrow();
  const results=await Promise.all([bindings.bind(a.actor,a.quote.id,a.scope,a.action),bindings.bind(a.actor,a.quote.id,a.scope,a.action)]);expect(results[0].id).toBe(results[1].id);expect(await db.fxBinding.count({where:{quoteId:a.quote.id}})).toBe(1);
 });
 it('does not let an unaccepted draft or another creator poison a plain request',async()=>{
  const x=await fixture(),b=await bindings.bind(x.actor,x.quote.id,x.scope,x.action);
  const plain=request(x.action,x.actor.address);expect(await bindings.verifyRequestMetadata(x.scope,plain)).toEqual({status:'NONE'});
  await accept(x,b,'SUCCESS');
  plain.creatorAddress=Keypair.random().publicKey();expect(await bindings.verifyRequestMetadata(x.scope,plain)).toEqual({status:'NONE'});
 });
 it('does not verify a draft published after expiry without timely acceptance',async()=>{
  const x=await fixture(),b=await bindings.bind(x.actor,x.quote.id,x.scope,x.action);
  expect(await bindings.verifyRequestMetadata(x.scope,request(b.boundAction,x.actor.address))).toEqual({status:'MISMATCH'});
 });
 it('does not treat an abandoned or failed FX attempt as a chain-effective version',async()=>{
  for(const status of ['CANCELLED','FAILED','EXPIRED'] as const){const x=await fixture(),b=await bindings.bind(x.actor,x.quote.id,x.scope,x.action),intent=await accept(x,b);await db.transactionIntent.update({where:{id:intent.id},data:{status}});expect(await bindings.verifyRequestMetadata(x.scope,request(x.action,x.actor.address))).toEqual({status:'NONE'});}
 });
 it('cannot verify revised direct metadata against a QR or reimbursement identity',async()=>{
  const x=await fixture(),a=x.action;if(a.action!=='CREATE_REQUEST'||x.scope.kind!=='REQUEST')throw Error('request');
  const revision={action:'REVISE_REQUEST' as const,input:{...a.input,expectedVersion:1}},scope={...x.scope,requestVersion:2};
  // The RPC port returns authoritative kind for the existing version.
  const reader={deployment:()=>({sacId,contractId,contractVersion:6}),read:async()=>({memberAddresses:[x.actor.address]}),query:async()=>({value:{kind:'QR'},ledger:1})} as unknown as FundReader;
  const service=new FxBindingService(db,quotes,new TripsService(db),reader);
  await expect(service.bind(x.actor,x.quote.id,scope,revision)).rejects.toThrow();
 });
 it('rejects FX reimbursement without a receipt identity and verified upload',async()=>{
  const x=await fixture(),a=x.action;if(a.action!=='CREATE_REQUEST')throw Error('request');
  const action:ChainAction={action:'CREATE_REIMBURSEMENT_REQUEST',input:{...a.input,expenseId:'8',proofHash:'a'.repeat(64),request:{...a.input.request,recipient:x.actor.address}}};
  await expect(bindings.bind(x.actor,x.quote.id,x.scope,action)).rejects.toThrow();
 });
 it('reopens a receipt with a new one-use binding, retaining original cost, policy, memo and proof',async()=>{
  const x=await fixture();if(x.scope.kind!=='REQUEST'||x.action.action!=='CREATE_REQUEST')throw Error('fixture');
  const upload=await db.receiptUpload.create({data:{tripId:x.scope.tripId,uploaderId:x.actor.userId,fileName:'receipt.pdf',mimeType:'application/pdf',size:100,sha256:'a'.repeat(64),objectKey:randomUUID(),tokenHash:'b'.repeat(64),sessionBinding:'c'.repeat(64),expiresAt:new Date(Date.now()+300000),status:'COMPLETE'}});
  await db.advanceMetadata.create({data:{tripId:x.scope.tripId,creatorId:x.actor.userId,contractId,fundId:'1',expenseId:'9',uploadId:upload.id}});
  const scope={...x.scope,requestKind:'REIMBURSEMENT' as const,expenseId:'9'},action:ChainAction={action:'CREATE_REIMBURSEMENT_REQUEST',input:{...x.action.input,expenseId:'9',proofHash:upload.sha256,request:{...x.action.input.request,recipient:x.actor.address}}};
  const root=await bindings.bind(x.actor,x.quote.id,scope,action);await accept(x,root,'SUCCESS');
  if(!('request'in root.boundAction.input))throw Error('request');const input=root.boundAction.input.request;
  const raw={id:8n,fund_id:1n,creator:x.actor.address,token:sacId,version:1,state:['Rejected'],approvals:[],created_at:1n,expires_at:86401n,paid_at:null,expense_id:null,advance_id:9n,advance_booked:false,order_merchant:null,order_id:null,reason:'Sai',input:{recipient:input.recipient,amount:BigInt(input.amountAtomic),memo:input.memo,allocations:input.allocations.map(a=>({member:a.memberAddress,amount:BigInt(a.amountAtomic)}))}};
  const reader={deployment:()=>({sacId,contractId,contractVersion:7}),read:async()=>({memberAddresses:[x.actor.address]}),query:async()=>({value:raw,ledger:100})} as unknown as FundReader;
  const service=new FxBindingService(db,quotes,new TripsService(db),reader),retryScope={...scope,requestVersion:2};
  const second=await service.bindReimbursementRetry(x.actor,retryScope,root.boundAction);expect(second.id).not.toBe(root.id);expect(second.boundAction).toEqual(root.boundAction);expect(second.snapshot.policy).toEqual(root.snapshot.policy);expect(second.snapshot.localMinor).toBe('10500');
  expect((await service.bindReimbursementRetry(x.actor,retryScope,root.boundAction)).id).toBe(second.id);
  await accept(x,second,'SUCCESS');const chain={...request(second.boundAction,x.actor.address),version:2,kind:'REIMBURSEMENT' as const,advanceExpenseId:'9'};
  expect(await service.verifyRequestMetadata(retryScope,chain)).toMatchObject({status:'VERIFIED',snapshot:{localMinor:'10500'}});
  const changed=structuredClone(root.boundAction);if(changed.action!=='CREATE_REIMBURSEMENT_REQUEST')throw Error('request');changed.input.proofHash='d'.repeat(64);await expect(service.bindReimbursementRetry(x.actor,retryScope,changed)).rejects.toThrow();
  raw.version=2;await expect(service.authorizeBinding(x.actor.address,second.boundAction,second.id,randomUUID())).rejects.toThrow();
 });
});
