import {beforeAll,afterAll,describe,it,expect,vi} from 'vitest';
import {randomUUID,randomBytes} from 'node:crypto';
import {Account,Contract,Keypair,Networks,TransactionBuilder,Transaction,nativeToScVal,scValToNative} from '@stellar/stellar-sdk';
import type {ChainAction,FxScope} from '@tourpay/shared-types';
import {FxQuotesService} from '../src/modules/fx/fx-quotes.service';
import {FxBindingService} from '../src/modules/fx/fx-binding.service';
import {TripsService} from '../src/modules/trips/trips.service';
import type {FundsService} from '../src/modules/funds/funds.service';
import {RequestsService} from '../src/modules/requests/requests.service';
import type {OrdersService} from '../src/modules/merchants/orders.service';
import type {FundReader} from '../src/blockchain/fund-reader';
import {TransactionIntentsService} from '../src/blockchain/transaction-intents.service';
import {requestCall} from '../src/blockchain/request-call';
import {IntentRepository} from '../src/blockchain/intent-repository';
import type {GatewayPort} from '../src/blockchain/stellar-gateway';
import {testDatabase as fxDatabase} from './helpers/test-database';
const f=fxDatabase(),db=f.db,contractId='CB4FRAPOQGMPP7VNJZ2QWHYRFPB5HPAGITQSTREDI7FMOWYGNUO3I4LZ',sacId='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
let quotes:FxQuotesService,bindings:FxBindingService;
async function fixture(order=false){
 const key=Keypair.random(),address=key.publicKey(),u=await db.user.create({data:{walletAddress:address}}),actor={userId:u.id,address};
 const trip=await db.trip.create({data:{name:'FX',ownerId:u.id,contractId,fundId:'1'}});
 const q=await quotes.create(actor,{clientRequestId:randomUUID(),purpose:'SPEND',currency:'THB',localMinor:'10500'});
 const scope:FxScope=order?{kind:'ORDER',network:'testnet',contractId,merchantAddress:address,orderId:'CAFE-001',version:1}:{kind:'REQUEST',network:'testnet',contractId,tripId:trip.id,fundId:'1',requestId:'8',requestVersion:1};
 const action:ChainAction=order?{action:'CREATE_ORDER',input:{contractId,orderId:'CAFE-001',recipient:address,amountAtomic:'30000000'}}:{action:'CREATE_REQUEST',input:{tripId:trip.id,fundId:'1',contractId,requestId:'8',request:{recipient:Keypair.random().publicKey(),amountAtomic:'30000000',memo:'Ăn uống',allocations:[{memberAddress:address,amountAtomic:'30000000'}]}}};
 const binding=await bindings.bind(actor,q.id,scope,action),broadcasts:string[]=[],control={block:false,timeout:false};
 const gateway:GatewayPort={prepare:async(a,action,context)=>{
   const builder=new TransactionBuilder(new Account(a,'1'),{fee:'100',networkPassphrase:Networks.TESTNET});
   const op=action.action==='CREATE_ORDER'?new Contract(contractId).call(context?.fxBinding.contractFxHash?'create_order_fx':'create_order',nativeToScVal(a,{type:'address'}),nativeToScVal(action.input.orderId),nativeToScVal(BigInt(action.input.amountAtomic),{type:'i128'}),nativeToScVal(action.input.recipient,{type:'address'}),...(context?.fxBinding.contractFxHash?[nativeToScVal(Buffer.from(context.fxBinding.contractFxHash,'hex'))]:[])):requestCall(a,action as import('@tourpay/shared-types').RequestAction);
   return builder.addOperation(op).setTimeout(180).build();
  },broadcast:async tx=>{broadcasts.push(tx.toXDR());if(control.timeout)throw Error('network timeout');},result:async()=>({status:'NOT_FOUND'})};
 const requests={authorize:async()=>{if(control.block)throw Error('Chưa xác minh được thông tin quy đổi');}} as unknown as RequestsService;
 const service=new TransactionIntentsService(new IntentRepository(db),gateway,{authorize:async()=>{}} as unknown as FundsService,requests,{authorize:async()=>{}} as unknown as OrdersService,undefined,bindings);
 const input={actor:address,clientRequestId:randomUUID(),action:binding.boundAction,fxBindingId:binding.id},token=randomBytes(32).toString('hex');
 const sign=(unsigned:string)=>{const tx=TransactionBuilder.fromXDR(unsigned,Networks.TESTNET);tx.sign(key);return tx.toXDR();};
 return {actor,key,binding,service,input,token,sign,broadcasts,control,gateway};
}
describe('FX snapshot pinning through prepare and signed submission',()=>{
 beforeAll(async()=>{await f.start();quotes=new FxQuotesService(db);await quotes.onModuleInit();bindings=new FxBindingService(db,quotes,new TripsService(db),{deployment:()=>({contractId,sacId,contractVersion:7})} as FundReader);},45000);afterAll(()=>f.stop());
 it('blocks an expired draft before preparing another signature',async()=>{
  const x=await fixture();vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(Date.now()+301000);
  try{await expect(x.service.prepare(x.input,x.token,x.actor.address)).rejects.toThrow();expect(await db.transactionIntent.count({where:{userId:x.actor.userId}})).toBe(0);}finally{vi.useRealTimers();}
 });
 it('keeps the accepted snapshot after quote expiry and policy change',async()=>{
  const x=await fixture();vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(Date.now()+295000);
  try{
   const p=await x.service.prepare(x.input,x.token,x.actor.address);vi.setSystemTime(Date.now()+10000);
   await db.fxRatePolicy.create({data:{revision:'FX-NEW-'+randomUUID(),rates:{VND:{numerator:'30000',denominator:'1'},THB:{numerator:'35',denominator:'1'}}}});
   expect(await x.service.prepare(x.input,x.token,x.actor.address)).toEqual(p);
   expect((await x.service.submit(p.intentId,x.sign(p.unsignedXdr),x.token,x.actor.address)).status).toBe('PENDING');
   const row=await db.transactionIntent.findUniqueOrThrow({where:{id:p.intentId}});expect(row.fxBindingId).toBe(x.binding.id);expect(x.broadcasts).toHaveLength(1);
   expect((await db.fxBinding.findUniqueOrThrow({where:{id:x.binding.id}})).acceptedClientRequestId).toBe(x.input.clientRequestId);
  }finally{vi.useRealTimers();}
 });
 it('rejects tampering and a reserved marker without an authorized binding',async()=>{
  const x=await fixture(),action=structuredClone(x.input.action);if(!('request'in action.input))throw Error('request');action.input.request.recipient=x.actor.address;
  await expect(x.service.prepare({...x.input,action},x.token,x.actor.address)).rejects.toThrow();
  const {fxBindingId:removed,...plain}=x.input;void removed;await expect(x.service.prepare(plain,x.token,x.actor.address)).rejects.toThrow();
 });
 it('includes the binding in idempotency and atomically forbids use for another attempt',async()=>{
  const x=await fixture(),p=await x.service.prepare(x.input,x.token,x.actor.address);
  await expect(x.service.prepare({...x.input,fxBindingId:randomUUID()},x.token,x.actor.address)).rejects.toThrow();
  await x.service.abandon(p.intentId,x.token,x.actor.address);
  await expect(x.service.prepare({...x.input,clientRequestId:randomUUID()},x.token,x.actor.address)).rejects.toThrow();
 });
 it('signs the exact FX hash in the contract call and rejects a changed hash',async()=>{
  const x=await fixture(true),p=await x.service.prepare(x.input,x.token,x.actor.address),tx=TransactionBuilder.fromXDR(p.unsignedXdr,Networks.TESTNET);
  if(!(tx instanceof Transaction)||x.input.action.action!=='CREATE_ORDER')throw Error('order');
  expect(tx.memo.type).toBe('none');const op=tx.operations[0]!;if(op.type!=='invokeHostFunction'||op.func.type!=='hostFunctionTypeInvokeContract')throw Error('call');expect(Buffer.from(scValToNative(op.func.invokeContract.args[4]!) as Uint8Array).toString('hex')).toBe(x.binding.digest);
  const i=x.input.action.input,changed=new TransactionBuilder(new Account(x.actor.address,'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(contractId).call('create_order_fx',nativeToScVal(x.actor.address,{type:'address'}),nativeToScVal(i.orderId),nativeToScVal(BigInt(i.amountAtomic),{type:'i128'}),nativeToScVal(i.recipient,{type:'address'}),nativeToScVal(Buffer.alloc(32,1)))).setTimeout(180).build();changed.sign(x.key);
  await expect(x.service.submit(p.intentId,changed.toXDR(),x.token,x.actor.address)).rejects.toThrow();expect(x.broadcasts).toHaveLength(0);
 });
 it('rechecks request authorization before broadcasting an approval signature',async()=>{
  const x=await fixture(),action:ChainAction={action:'APPROVE_REQUEST',input:{tripId:('tripId'in x.input.action.input?x.input.action.input.tripId:''),fundId:'1',contractId,requestId:'8',expectedVersion:1}};
  const p=await x.service.prepare({...x.input,fxBindingId:undefined,action},x.token,x.actor.address);x.control.block=true;
  await expect(x.service.submit(p.intentId,x.sign(p.unsignedXdr),x.token,x.actor.address)).rejects.toThrow(/quy đổi/);expect(x.broadcasts).toHaveLength(0);
 });
 it('exposes verified FX, blocks unverified approval, but allows cancellation and explicit revision to plain USDC',async()=>{
  const x=await fixture(),a=x.binding.boundAction;await x.service.prepare(x.input,x.token,x.actor.address);if(!('request'in a.input)||!('tripId'in a.input))throw Error('request');
  const b=Keypair.random().publicKey(),c=Keypair.random().publicKey(),members=[x.actor.address,b,c];
  const user=await db.user.create({data:{walletAddress:b}});await db.tripMember.create({data:{tripId:a.input.tripId,userId:user.id}});
  const rawFund={id:1n,owner:x.actor.address,state:['Active'],members,invited:[],contributions:Object.fromEntries(members.map(m=>[m,50000000n])),expenses:Object.fromEntries(members.map(m=>[m,0n])),balance:150000000n,reserved:0n,outstanding:0n,settlement_deposits:0n,settlement_refunds:0n};
  const rawRequest={id:8n,fund_id:1n,creator:x.actor.address,token:sacId,version:1,state:['Pending'],input:{recipient:a.input.request.recipient,amount:30000000n,allocations:[{member:x.actor.address,amount:30000000n}],memo:a.input.request.memo},approvals:[],created_at:1n,expires_at:86401n,paid_at:null,reason:null,expense_id:null,advance_id:null,advance_booked:false,order_merchant:null,order_id:null};
  const reader={deployment:()=>({contractId,sacId,contractVersion:6}),query:async(_actor:string,method:string)=>({ledger:100,value:method==='get_request'?rawRequest:[rawFund,[rawRequest],100n,1]})} as unknown as FundReader;
  const funds={synchronize:async()=>({contractId,supportsSpending:true,fund:{id:'1',ledger:'99'}}),project:async()=>{}} as unknown as FundsService;
  const service=new RequestsService(db,new TripsService(db),funds,reader,undefined,bindings);
  const intent=await db.transactionIntent.findUniqueOrThrow({where:{clientRequestId:x.input.clientRequestId}});await db.transactionIntent.update({where:{id:intent.id},data:{status:'SUCCESS',confirmedLedger:100n}});
  expect((await service.get(x.actor,a.input.tripId)).requests[0]?.fx?.status).toBe('VERIFIED');
  const input={tripId:a.input.tripId,fundId:'1',contractId,requestId:'8',expectedVersion:1};
  await expect(service.authorize(b,{action:'APPROVE_REQUEST',input})).resolves.toBeUndefined();
  rawRequest.input.memo='Ăn uống';
  await expect(service.authorize(b,{action:'APPROVE_REQUEST',input})).rejects.toThrow(/quy đổi/);
  await expect(service.authorize(x.actor.address,{action:'CANCEL_REQUEST',input})).resolves.toBeUndefined();
  await expect(service.authorize(x.actor.address,{action:'REVISE_REQUEST',input:{...input,request:{...a.input.request,memo:'Chuyển sang USDC thuần'}}})).resolves.toBeUndefined();
 });
 it('does not rebroadcast an unresolved approval when its FX metadata can no longer be authorized',async()=>{
  const x=await fixture(),action:ChainAction={action:'APPROVE_REQUEST',input:{tripId:('tripId'in x.input.action.input?x.input.action.input.tripId:''),fundId:'1',contractId,requestId:'8',expectedVersion:1}};
  const p=await x.service.prepare({...x.input,fxBindingId:undefined,action},x.token,x.actor.address);x.control.timeout=true;
  await x.service.submit(p.intentId,x.sign(p.unsignedXdr),x.token,x.actor.address);x.control.block=true;
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(Date.now()+16000);
  try{expect((await x.service.reconcile(p.intentId,x.token,x.actor.address)).status).toBe('UNKNOWN');expect(x.broadcasts).toHaveLength(1);}finally{vi.useRealTimers();}
 });
});
