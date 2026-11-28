import {describe,it,expect} from 'vitest';
import {Contract,Keypair,nativeToScVal} from '@stellar/stellar-sdk';
import {decodeFundEvent} from './fund-events';
const contractId='CCN3EIPJZRNO5ZURV24DECXRPEQJRBIQ2ZSZLIRY42VRZUIC4FZ7QEMQ',actor=Keypair.random().publicKey();
const event=()=>({id:'0025622696851197952-0000000004',type:'contract' as const,ledger:100,ledgerClosedAt:'2026-11-28T00:00:00Z',transactionIndex:1,operationIndex:0,txHash:'a'.repeat(64),contractId:new Contract(contractId),topic:[nativeToScVal('contribution',{type:'symbol'}),nativeToScVal(12n,{type:'u64'})],value:nativeToScVal({actor:nativeToScVal(actor,{type:'address'}),amount:nativeToScVal(10000000n,{type:'i128'}),balance:nativeToScVal(10000000n,{type:'i128'})})});
describe('fund event decoding',()=>{
  it('keeps exact fund/contract/hash and unique event index',()=>expect(decodeFundEvent(event(),contractId)).toMatchObject({eventIndex:4,txHash:'a'.repeat(64),payload:{contractId,fundId:'12',kind:'contribution',actor,amountAtomic:'10000000'}}));
  it('indexes valid u64 fund zero so an external caller cannot poison the global cursor',()=>{
    const zero={...event(),topic:[nativeToScVal('fund_created',{type:'symbol'}),nativeToScVal(0n,{type:'u64'})],value:nativeToScVal({owner:nativeToScVal(actor,{type:'address'})})};
    expect(decodeFundEvent(zero,contractId).payload.fundId).toBe('0');
  });
  it('rejects another contract, failed call or malformed index rather than projecting it',()=>{
    for(const e of [{...event(),contractId:undefined},{...event(),inSuccessfulContractCall:false},{...event(),id:'bad'},{...event(),txHash:'bad'}])expect(()=>decodeFundEvent(e,contractId)).toThrow();
  });
});
