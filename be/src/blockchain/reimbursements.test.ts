import {describe,it,expect} from 'vitest';
import {Keypair,Asset,Networks,scValToNative,Operation} from '@stellar/stellar-sdk';
import {decodeFund} from './fund-decoder';
import {decodeRequest} from './request-decoder';
import {validateAction} from './transaction-validation';
import {authorizeRequestAction} from '../modules/requests/request-rules';
import {requestCall} from './request-call';
const members=Array.from({length:3},()=>Keypair.random().publicKey()),asset=new Asset('DEMOUSD',members[0]!).contractId(Networks.TESTNET);
const fund=()=>({id:12n,owner:members[0],state:['Active'],members,invited:[],contributions:Object.fromEntries(members.map((m,i)=>[m,i===0?4000000000n:0n])),expenses:Object.fromEntries(members.map((m,i)=>[m,i===0?400000000n:0n])),balance:4000000000n,reserved:400000000n,outstanding:400000000n});
const input={recipient:members[0]!,amountAtomic:'400000000',memo:'Taxi đã ứng',allocations:[{memberAddress:members[0]!,amountAtomic:'400000000'}]};
const raw=()=>({id:10n,fund_id:12n,creator:members[0],token:asset,version:1,state:['Paid'],input:{recipient:members[0],amount:400000000n,memo:input.memo,allocations:[{member:members[0],amount:400000000n}]},approvals:[members[1],members[2]],created_at:1000n,expires_at:87400n,paid_at:1100n,reason:null,expense_id:99n,advance_id:99n,advance_booked:true});
describe('reimbursement ABI and accounting',()=>{
 it('decodes booked but unpaid costs without pretending cash left the fund',()=>{
  expect(decodeFund(fund(),'12',members[0]!,1,4)).toMatchObject({balanceAtomic:'4000000000',spentAtomic:'400000000',outstandingAtomic:'400000000'});
  expect(()=>decodeFund({...fund(),outstanding:0n},'12',members[0]!,1,4)).toThrow();
 });
 it('binds a paid request to its original expense and claimant',()=>{
  expect(decodeRequest(raw(),'12',asset,members,4)).toMatchObject({kind:'REIMBURSEMENT',advanceExpenseId:'99',advanceBooked:true,expenseId:'99'});
  expect(()=>decodeRequest({...raw(),input:{...raw().input,recipient:members[1]}},'12',asset,members,4)).toThrow();
 });
 it('validates and builds the exact proof-bound claim, but never permits another recipient',()=>{
  const action=validateAction(members[0]!,{action:'CREATE_REIMBURSEMENT_REQUEST',input:{tripId:'11111111-1111-4111-8111-111111111111',contractId:asset,fundId:'12',requestId:'10',expenseId:'99',proofHash:'01'.repeat(32),request:input}});
  const op=Operation.fromXDRObject(requestCall(members[0]!,action as import('@tourpay/shared-types').RequestAction));expect(op.type).toBe('invokeHostFunction');if(op.type!=='invokeHostFunction'||op.func.type!=='hostFunctionTypeInvokeContract')throw Error('Wrong operation');const call=op.func.invokeContract;expect(call.functionName.toString()).toBe('create_reimbursement_request');expect(call.args.map(scValToNative).slice(1,4)).toEqual([12n,10n,99n]);
  expect(()=>validateAction(members[1]!,action)).toThrow();
 });
 it('reopens only the same closed reimbursement identity and financial content',()=>{const request=decodeRequest({...raw(),state:['Cancelled'],paid_at:null,expense_id:null},'12',asset,members,4),f=decodeFund(fund(),'12',members[0]!,1,4),action={action:'CREATE_REIMBURSEMENT_REQUEST' as const,input:{tripId:'trip',contractId:asset,fundId:'12',requestId:'10',expenseId:'99',proofHash:'01'.repeat(32),request:input}};expect(()=>authorizeRequestAction(members[0]!,action,f,request,1200n)).not.toThrow();expect(()=>authorizeRequestAction(members[0]!,{...action,input:{...action.input,expenseId:'100'}},f,request,1200n)).toThrow();expect(()=>authorizeRequestAction(members[0]!,action,f,{...request,state:'PAID'},1200n)).toThrow();});

});
