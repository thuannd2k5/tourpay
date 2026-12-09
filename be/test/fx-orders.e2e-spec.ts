import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {Account,Contract,Keypair,Networks,TransactionBuilder,nativeToScVal,scValToNative} from '@stellar/stellar-sdk';
import type {FxScope,MerchantAction,OrderView} from '@tourpay/shared-types';
import {FxQuotesService} from '../src/modules/fx/fx-quotes.service';
import {FxBindingService} from '../src/modules/fx/fx-binding.service';
import {TripsService} from '../src/modules/trips/trips.service';
import {IntentRepository} from '../src/blockchain/intent-repository';
import {OrdersService} from '../src/modules/merchants/orders.service';
import type {FundReader} from '../src/blockchain/fund-reader';
import {testDatabase} from './helpers/test-database';
const f=testDatabase(),db=f.db,contractId='CB4FRAPOQGMPP7VNJZ2QWHYRFPB5HPAGITQSTREDI7FMOWYGNUO3I4LZ',sacId='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
let quotes:FxQuotesService,bindings:FxBindingService;const hashes=new Map<string,Uint8Array>();
async function fixture(){
 const key=Keypair.random(),address=key.publicKey(),user=await db.user.create({data:{walletAddress:address}}),actor={userId:user.id,address};
 const q=await quotes.create(actor,{clientRequestId:randomUUID(),purpose:'SPEND',currency:'THB',localMinor:'10500'}),orderId='FX-'+randomUUID().replaceAll('-','').slice(0,24).toUpperCase();
 const scope:FxScope={kind:'ORDER',network:'testnet',contractId,merchantAddress:address,orderId,version:1};
 const action:MerchantAction={action:'CREATE_ORDER',input:{contractId,orderId,recipient:address,amountAtomic:'30000000'}};
 const binding=await bindings.bind(actor,q.id,scope,action),tx=new TransactionBuilder(new Account(address,'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(contractId).call('create_order_fx',nativeToScVal(address,{type:'address'}),nativeToScVal(orderId),nativeToScVal(30000000n,{type:'i128'}),nativeToScVal(address,{type:'address'}),nativeToScVal(Buffer.from(binding.digest,'hex')))).setTimeout(180).build();
 const intent=await new IntentRepository(db).create({actor:address,clientRequestId:randomUUID(),capabilityHash:'a'.repeat(64),payloadHash:'b'.repeat(64),unsignedXdr:tx.toXDR(),txHash:Buffer.from(tx.hash()).toString('hex'),expiresAt:new Date(Date.now()+180000),action:'CREATE_ORDER',actionInput:action.input,fxBindingId:binding.id});
 await db.transactionIntent.update({where:{id:intent.id},data:{status:'SUCCESS',confirmedLedger:100n}});
 hashes.set(orderId,Buffer.from(binding.digest,'hex'));
 const order:OrderView={merchantAddress:address,orderId,token:sacId,amountAtomic:'30000000',createdAt:'1',expiresAt:'901',paidAt:null,paidFundId:null,paidRequestId:null};return {actor,q,scope,action,binding,intent,order};
}
describe('ABI7 order FX commitments',()=>{
 beforeAll(async()=>{await f.start();quotes=new FxQuotesService(db);await quotes.onModuleInit();const reader={deployment:()=>({contractId,sacId,contractVersion:7}),query:async(_actor:string,_method:string,args:Array<ReturnType<typeof nativeToScVal>>)=>({value:hashes.get(scValToNative(args[1]!) as string)??null,ledger:100})} as unknown as FundReader;bindings=new FxBindingService(db,quotes,new TripsService(db),reader);},45000);afterAll(()=>f.stop());
 it('verifies only the same contract-stored digest and successful creation transaction',async()=>{
  const x=await fixture();expect(await bindings.verifyOrderMetadata(contractId,x.order,x.intent.txHash)).toMatchObject({status:'VERIFIED',digest:x.binding.digest,snapshot:{localMinor:'10500',usdcAtomic:'30000000'}});
  expect(await bindings.verifyOrderMetadata(contractId,x.order,'c'.repeat(64))).toEqual({status:'MISMATCH'});
  expect(await bindings.verifyOrderMetadata(contractId,{...x.order,amountAtomic:'40000000'},x.intent.txHash)).toEqual({status:'MISMATCH'});
  expect(await bindings.verifyOrderMetadata(contractId,x.order,null)).toEqual({status:'MISSING'});
  expect(await bindings.verifyOrderMetadata(contractId,x.order,x.intent.txHash,101)).toEqual({status:'MISSING'});
 });
 it('does not invent metadata when storage or creation proof is missing',async()=>{
  const x=await fixture();hashes.set(x.order.orderId,Buffer.alloc(32,9));expect(await bindings.verifyOrderMetadata(contractId,x.order,x.intent.txHash)).toEqual({status:'MISSING'});
  hashes.delete(x.order.orderId);expect(await bindings.verifyOrderMetadata(contractId,x.order,x.intent.txHash)).toEqual({status:'MISMATCH'});
  expect(await bindings.verifyOrderMetadata(contractId,{...x.order,orderId:'PLAIN-ORDER'},null)).toEqual({status:'NONE'});
 });
 it('leaves legacy contracts available for plain USDC but does not create FX orders on them',async()=>{
  const x=await fixture(),legacy=new FxBindingService(db,quotes,new TripsService(db),{deployment:()=>({contractId,sacId,contractVersion:6})} as FundReader);
  await expect(legacy.bind(x.actor,x.q.id,x.scope,x.action)).rejects.toThrow();expect(await legacy.verifyOrderMetadata(contractId,x.order,null)).toEqual({status:'NONE'});
 });
 it('exposes verified order metadata but blocks a plain QR payment from bypassing the FX review',async()=>{
  const x=await fixture();await db.orderProjection.create({data:{network:'testnet',contractId,merchantAddress:x.actor.address,orderId:x.order.orderId,token:sacId,amountAtomic:x.order.amountAtomic,createdAt:1n,expiresAt:901n,ledger:100n,createdTxHash:x.intent.txHash}});
  const raw={merchant:x.actor.address,order_id:x.order.orderId,token:sacId,amount:30000000n,created_at:1n,expires_at:901n,paid_at:null,paid_fund:null,paid_request:null};
  const reader={deployment:()=>({contractId,sacId,contractVersion:7}),verify:async()=>{},query:async()=>({value:[raw,100n],ledger:100})} as unknown as FundReader;
  const service=new OrdersService(db,reader,bindings),ref={merchantAddress:x.actor.address,orderId:x.order.orderId};
  expect((await service.get(x.actor.address,contractId,x.actor.address,x.order.orderId)).order?.fx?.status).toBe('VERIFIED');
  await expect(service.payable(x.actor.address,contractId,ref,{recipient:x.actor.address,amountAtomic:'30000000',memo:'Plain',allocations:[{memberAddress:x.actor.address,amountAtomic:'30000000'}]})).rejects.toThrow(/quy đổi/);
  hashes.set(x.order.orderId,Buffer.alloc(32,9));
  await expect(service.payable(x.actor.address,contractId,ref,{recipient:x.actor.address,amountAtomic:'30000000',memo:'Plain',allocations:[{memberAddress:x.actor.address,amountAtomic:'30000000'}]})).rejects.toThrow(/quy đổi/);
 });
 it('derives a customer-owned QR review from the live order snapshot without consuming the merchant quote again',async()=>{
  const x=await fixture(),address=Keypair.random().publicKey(),u=await db.user.create({data:{walletAddress:address}}),actor={userId:u.id,address};
  const trip=await db.trip.create({data:{name:'QR FX',ownerId:u.id,fundId:'1',contractId}}),ref={merchantAddress:x.actor.address,orderId:x.order.orderId};
  await db.orderProjection.create({data:{network:'testnet',contractId,...ref,token:sacId,amountAtomic:'30000000',createdAt:1n,expiresAt:901n,ledger:100n,createdTxHash:x.intent.txHash}});
  const raw={merchant:ref.merchantAddress,order_id:ref.orderId,token:sacId,amount:30000000n,created_at:1n,expires_at:901n,paid_at:null,paid_fund:null,paid_request:null};
  const sourceReader={deployment:()=>({contractId,sacId,contractVersion:7}),query:async(_a:string,method:string)=>({value:method==='order_context'?[raw,100n]:hashes.get(ref.orderId),ledger:100})} as unknown as FundReader;
  const service=new FxBindingService(db,quotes,new TripsService(db),sourceReader);
  const scope:FxScope={kind:'REQUEST',network:'testnet',contractId,tripId:trip.id,fundId:'1',requestId:'8',requestVersion:1,requestKind:'QR',orderRef:ref};
  const action={action:'CREATE_QR_REQUEST' as const,input:{tripId:trip.id,contractId,fundId:'1',requestId:'8',orderRef:ref,request:{recipient:ref.merchantAddress,amountAtomic:'30000000',memo:'Ăn',allocations:[{memberAddress:address,amountAtomic:'30000000'}]}}};
  await db.fxRatePolicy.create({data:{revision:'CHANGED-'+randomUUID(),rates:{VND:{numerator:'99999',denominator:'1'},THB:{numerator:'70',denominator:'1'}}}});
  const b=await service.bindOrderRequest(actor,scope,ref,action);
  expect(b.snapshot).toMatchObject({localMinor:'10500',usdcAtomic:'30000000',policy:{revision:'DEMO-FX-1'}});
  expect(b.id).not.toBe(x.binding.id);expect((await db.fxBinding.findUniqueOrThrow({where:{id:b.id}})).ownerUserId).toBe(u.id);
  expect((await service.bindOrderRequest(actor,scope,ref,action)).id).toBe(b.id);
  await expect(service.bindOrderRequest(actor,scope,ref,{...action,input:{...action.input,request:{...action.input.request,amountAtomic:'40000000'}}})).rejects.toThrow();
 });
});
