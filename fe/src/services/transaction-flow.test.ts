import { beforeEach, describe, expect, it } from 'vitest';
import { TransactionFlow, type IntentApi } from './transaction-flow';
import type { ChainAction } from '@tourpay/shared-types';
const action:ChainAction={action:'ADD_TRUSTLINE',input:{}};
function fixture() {
  const calls={prepare:0,submit:0},ids:string[]=[],tokens:string[]=[];
  const control={prepareTimeout:false,submitTimeout:false,current:true,status:'PENDING' as 'PENDING'|'SUCCESS'};
  const api:IntentApi={
    prepare:async(_actor,id,_action,token)=>{calls.prepare++;ids.push(id);tokens.push(token);if(control.prepareTimeout) throw new Error('prepare timeout');return {intentId:id,unsignedXdr:'unsigned',networkPassphrase:'testnet',expiresAt:new Date(Date.now()+180000).toISOString()};},
    submit:async(id,_xdr,token)=>{calls.submit++;tokens.push(token);if(control.submitTimeout) throw new Error('submit timeout');return {intentId:id,status:control.status,txHash:'a'.repeat(64),errorCode:null};},
    reconcile:async(id)=>({intentId:id,status:control.status,txHash:'a'.repeat(64),errorCode:null}),
  };
  const guard=async()=>{if(!control.current) throw new Error('Wallet context changed');};
  return {api,calls,ids,tokens,control,guard,flow:new TransactionFlow(api,sessionStorage,'wallet-A',guard)};
}
describe('recoverable transaction flow',()=>{
  beforeEach(()=>sessionStorage.clear());
  it.each([400,403,404,409,422])('allows correcting an action definitively rejected before preparation (%i)',async status=>{
    const f=fixture();f.api.prepare=async()=>{throw Object.assign(new Error('Invalid invited address'),{status});};
    await expect(f.flow.run(action,async()=> 'signed')).rejects.toThrow('Invalid invited address');
    expect(f.flow.pendingAction()).toBeNull();expect(f.calls.submit).toBe(0);
  });
  it('does not submit a refused wallet signature and resumes the same intent',async()=>{
    const f=fixture();await expect(f.flow.run(action,async()=>{throw new Error('rejected');})).rejects.toThrow('rejected');
    expect(f.calls.submit).toBe(0);
    await f.flow.run(action,async()=> 'signed');expect(f.calls.prepare).toBe(1);expect(f.calls.submit).toBe(1);
  });
  it('keeps the same idempotency key and token after a prepare timeout',async()=>{
    const f=fixture();f.control.prepareTimeout=true;
    await expect(f.flow.run(action,async()=> 'signed')).rejects.toThrow('prepare timeout');f.control.prepareTimeout=false;
    await new TransactionFlow(f.api,sessionStorage,'wallet-A',f.guard).run(action,async()=> 'signed');
    expect(new Set(f.ids).size).toBe(1);expect(new Set(f.tokens).size).toBe(1);
  });
  it('reconciles after reload without asking for another signature or creating a payment',async()=>{
    const f=fixture();f.control.submitTimeout=true;
    await expect(f.flow.run(action,async()=> 'signed')).rejects.toThrow('submit timeout');f.control.status='SUCCESS';
    expect((await new TransactionFlow(f.api,sessionStorage,'wallet-A',f.guard).reconcile())?.status).toBe('SUCCESS');
    expect(f.calls.prepare).toBe(1);expect(f.calls.submit).toBe(1);
  });
  it('blocks a new payment while the previous payment is pending',async()=>{
    const f=fixture();await f.flow.run(action,async()=> 'signed');
    await expect(f.flow.run({action:'DEMO_TRANSFER',input:{recipient:'other',amountAtomic:'10000000'}},async()=> 'signed')).rejects.toThrow(/unfinished/);
    expect(f.calls.prepare).toBe(1);expect(f.calls.submit).toBe(1);
  });
  it('keeps records separate for different wallet addresses',async()=>{
    const f=fixture();await f.flow.run(action,async()=> 'signed');
    expect(await new TransactionFlow(f.api,sessionStorage,'wallet-B',f.guard).reconcile()).toBeNull();
  });
  it('checks the initiating wallet again after a slow prepare before opening the signer',async()=>{
    const f=fixture(),prepare=f.api.prepare;let signCalls=0;
    f.api.prepare=async(...args)=>{const result=await prepare(...args);f.control.current=false;return result;};
    await expect(f.flow.run(action,async()=>{signCalls++;return 'signed';})).rejects.toThrow(/context changed/);
    expect(signCalls).toBe(0);expect(f.calls.submit).toBe(0);
  });
  it('checks wallet context even when retrying a cached signed envelope',async()=>{
    const f=fixture();f.control.submitTimeout=true;
    await expect(f.flow.run(action,async()=> 'signed')).rejects.toThrow('submit timeout');f.control.current=false;
    await expect(f.flow.run(action,async()=> 'signed')).rejects.toThrow(/context changed/);
    expect(f.calls.submit).toBe(1);
  });
  it('requests a fresh mobile signature on an unaccepted signed retry',async()=>{
    const f=fixture();let signatures=0;f.control.submitTimeout=true;
    const flow=new TransactionFlow(f.api,sessionStorage,'wallet-A',f.guard,false);
    const sign=async()=>{signatures++;return 'signed';};
    await expect(flow.run(action,sign)).rejects.toThrow('submit timeout');
    await expect(flow.run(action,sign)).rejects.toThrow('submit timeout');
    expect(signatures).toBe(2);expect(new Set(f.ids).size).toBe(1);
  });
  it('does not let an extension reuse an unaccepted mobile signature',async()=>{
    const f=fixture();let signatures=0;f.control.submitTimeout=true;const sign=async()=>{signatures++;return 'signed';};
    await expect(new TransactionFlow(f.api,sessionStorage,'wallet-A',f.guard,false).run(action,sign)).rejects.toThrow();
    await expect(new TransactionFlow(f.api,sessionStorage,'wallet-A',f.guard,true).run(action,sign)).rejects.toThrow();
    expect(signatures).toBe(2);
  });
});
