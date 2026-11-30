import {describe,it,expect} from 'vitest';
import {Contract,Keypair,nativeToScVal} from '@stellar/stellar-sdk';
import {decodeFundEvent} from './fund-events';
const contractId='CCN3EIPJZRNO5ZURV24DECXRPEQJRBIQ2ZSZLIRY42VRZUIC4FZ7QEMQ',actor=Keypair.random().publicKey();
const event=()=>({id:'0025622696851197952-0000000004',type:'contract' as const,ledger:100,ledgerClosedAt:'2026-11-28T00:00:00Z',transactionIndex:1,operationIndex:0,txHash:'a'.repeat(64),contractId:new Contract(contractId),topic:[nativeToScVal('contribution',{type:'symbol'}),nativeToScVal(12n,{type:'u64'})],value:nativeToScVal({actor:nativeToScVal(actor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'}),balance:nativeToScVal(10000000n,{type:'i128'})})});
describe('fund event decoding',()=>{
  it('distinguishes repayment of an existing expense from booking a new direct expense',()=>{
    const data={actor:nativeToScVal(actor,{type:'address'}),request_id:nativeToScVal(10n,{type:'u64'}),version:nativeToScVal(1,{type:'u32'}),action:nativeToScVal('paid',{type:'symbol'}),recipient:nativeToScVal(actor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'}),expense_id:nativeToScVal(99n,{type:'u64'}),advance_id:nativeToScVal(99n,{type:'u64'}),advance_booked:nativeToScVal(true),allocations:nativeToScVal([{member:nativeToScVal(actor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'})}])};
    const e={...event(),topic:[nativeToScVal('request_changed',{type:'symbol'}),nativeToScVal(12n,{type:'u64'})],value:nativeToScVal(data)};
    expect(decodeFundEvent(e,contractId,4).payload).toMatchObject({requestId:'10',expenseId:'99',expenseKind:'REIMBURSEMENT'});
  });
  it('accepts a lifecycle event whose optional expense id is omitted by Soroban',()=>{
    const e={...event(),topic:[nativeToScVal('request_changed',{type:'symbol'}),nativeToScVal(12n,{type:'u64'})],value:nativeToScVal({actor:nativeToScVal(actor,{type:'address'}),request_id:nativeToScVal(1n,{type:'u64'}),version:nativeToScVal(1,{type:'u32'}),action:nativeToScVal('created',{type:'symbol'}),recipient:nativeToScVal(actor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'}),allocations:nativeToScVal([{member:nativeToScVal(actor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'})}])})};
    expect(decodeFundEvent(e,contractId).payload).toMatchObject({kind:'request_created',expenseId:null,requestId:'1'});
    expect(decodeFundEvent(e,contractId,5).payload).toMatchObject({kind:'request_created',expenseKind:'DIRECT'});
  });
  it('indexes versioned payment receipts with expense id without treating every lifecycle event as spending',()=>{
    const data={actor:nativeToScVal(actor,{type:'address'}),request_id:nativeToScVal(1n,{type:'u64'}),version:nativeToScVal(2,{type:'u32'}),action:nativeToScVal('paid',{type:'symbol'}),recipient:nativeToScVal(actor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'}),expense_id:nativeToScVal(1n,{type:'u64'}),allocations:nativeToScVal([{member:nativeToScVal(actor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'})}])};
    const e={...event(),topic:[nativeToScVal('request_changed',{type:'symbol'}),nativeToScVal(12n,{type:'u64'})],value:nativeToScVal(data)};
    expect(decodeFundEvent(e,contractId).payload).toMatchObject({kind:'request_paid',requestId:'1',version:'2',expenseId:'1',amountAtomic:'10000000'});
    const invalid={...e,value:nativeToScVal({...data,amount:nativeToScVal(20000000n,{type:'i128'})})};expect(()=>decodeFundEvent(invalid,contractId)).toThrow('sum mismatch');
  });
  it('keeps exact fund/contract/hash and unique event index',()=>expect(decodeFundEvent(event(),contractId)).toMatchObject({eventIndex:4,txHash:'a'.repeat(64),payload:{contractId,fundId:'12',kind:'contribution',actor,amountAtomic:'10000000'}}));
  it('indexes valid u64 fund zero so an external caller cannot poison the global cursor',()=>{
    const zero={...event(),topic:[nativeToScVal('fund_created',{type:'symbol'}),nativeToScVal(0n,{type:'u64'})],value:nativeToScVal({owner:nativeToScVal(actor,{type:'address'})})};
    expect(decodeFundEvent(zero,contractId).payload.fundId).toBe('0');
  });
  it('rejects another contract, failed call or malformed index rather than projecting it',()=>{
    for(const e of [{...event(),contractId:undefined},{...event(),inSuccessfulContractCall:false},{...event(),id:'bad'},{...event(),txHash:'bad'}])expect(()=>decodeFundEvent(e,contractId)).toThrow();
  });
});
