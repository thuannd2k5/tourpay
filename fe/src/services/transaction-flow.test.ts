import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TransactionFlow, type IntentApi } from './transaction-flow';
import type { ChainAction } from '@tourpay/shared-types';
const action:ChainAction={action:'ADD_TRUSTLINE',input:{}};
function fixture() {
  const calls={prepare:0,submit:0,abandon:0},ids:string[]=[],tokens:string[]=[];
  const control={prepareTimeout:false,submitTimeout:false,current:true,status:'PENDING' as 'PENDING'|'SUCCESS'};
  const api:IntentApi={
    abandon:async id=>{calls.abandon++;return {intentId:id,status:'CANCELLED',txHash:null,errorCode:null};},
    prepare:async(_actor,id,_action,token)=>{calls.prepare++;ids.push(id);tokens.push(token);if(control.prepareTimeout) throw new Error('prepare timeout');return {intentId:id,unsignedXdr:'unsigned',networkPassphrase:'testnet',expiresAt:new Date(Date.now()+180000).toISOString()};},
    submit:async(id,_xdr,token)=>{calls.submit++;tokens.push(token);if(control.submitTimeout) throw new Error('submit timeout');return {intentId:id,status:control.status,txHash:'a'.repeat(64),errorCode:null};},
    reconcile:async(id)=>({intentId:id,status:control.status,txHash:'a'.repeat(64),errorCode:null}),
  };
  const guard=async()=>{if(!control.current) throw new Error('Wallet context changed');};
  return {api,calls,ids,tokens,control,guard,flow:new TransactionFlow(api,sessionStorage,'wallet-A',guard)};
}
describe('recoverable transaction flow',()=>{
  it('pins the reviewed FX binding across a lost prepare response and reload',async()=>{
    const f=fixture(),seen:Array<string|undefined>=[];f.control.prepareTimeout=true;
    const prepare=f.api.prepare;f.api.prepare=async(a,id,action,token,binding)=>{seen.push(binding);return prepare(a,id,action,token,binding);};
    await expect(f.flow.run(action,async()=> 'signed','binding-A')).rejects.toThrow('prepare timeout');
    const reloaded=new TransactionFlow(f.api,sessionStorage,'wallet-A',f.guard);f.control.prepareTimeout=false;
    await reloaded.reconcile();expect(seen).toEqual(['binding-A','binding-A']);
    await expect(reloaded.run(action,async()=> 'signed','binding-B')).rejects.toThrow(/binding|content|unfinished/i);
  });
  it('rejects a late signature after PWA suspension even if the timeout callback has not run',async()=>{
    const f=fixture();let finish!:(value:string)=>void;const sign=vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;}));
    const run=f.flow.run(action,sign);
    for(let i=0;i<30&&!sign.mock.calls.length;i++)await Promise.resolve();
    // iOS can suspend callbacks while the external wallet is open; wall time still advances.
    const actualNow=Date.now(),clock=vi.spyOn(Date,'now').mockReturnValue(actualNow+91000);
    finish('late-signed');const outcome=await run.then(()=>null,error=>error);clock.mockRestore();
    expect(outcome?.message).toMatch(/timed out/i);expect(f.calls.submit).toBe(0);
    expect(f.flow.pendingAction()).toEqual(action);
  });
  it('abandons a refused unsigned intent and immediately permits a different action without submitting the old one',async()=>{
    const f=fixture();await expect(f.flow.run(action,async()=>{throw Error('User rejected');})).rejects.toThrow();
    expect(f.flow.canAbandon()).toBe(true);expect((await f.flow.abandon()).status).toBe('CANCELLED');expect(f.flow.pendingAction()).toBeNull();
    await f.flow.run({action:'DEMO_TRANSFER',input:{recipient:'other',amountAtomic:'10000000'}},async()=> 'signed');expect(f.calls.prepare).toBe(2);expect(f.calls.abandon).toBe(1);expect(f.calls.submit).toBe(1);expect(f.ids[0]).not.toBe(f.ids[1]);
  });
  it('retains the same key on a lost abandon response and reconciles cancellation without signing',async()=>{
    const f=fixture();await expect(f.flow.run(action,async()=>{throw Error('User rejected');})).rejects.toThrow();f.api.abandon=async()=>{throw Error('Lost response');};
    await expect(f.flow.abandon()).rejects.toThrow('Lost response');expect(f.flow.pendingAction()).toEqual(action);
    f.api.reconcile=async id=>({intentId:id,status:'CANCELLED',txHash:null,errorCode:null});await f.flow.reconcile();expect(f.flow.pendingAction()).toBeNull();expect(f.calls.submit).toBe(0);
  });
  it('does not offer abandonment after a signed submit timeout with unknown result',async()=>{
    const f=fixture();f.control.submitTimeout=true;await expect(f.flow.run(action,async()=> 'signed')).rejects.toThrow();expect(f.flow.canAbandon()).toBe(false);await expect(f.flow.abandon()).rejects.toThrow();expect(f.calls.abandon).toBe(0);
  });
  it('keeps cancellation terminal when an older PREPARED status response arrives late',async()=>{
    const f=fixture();await expect(f.flow.run(action,async()=>{throw Error('User rejected');})).rejects.toThrow();let reply!:(value:import('@tourpay/shared-types').TransactionView)=>void;
    f.api.reconcile=()=>new Promise(resolve=>{reply=resolve;});const reading=f.flow.reconcile(),id=f.flow.currentIntentId()!;await f.flow.abandon();reply({intentId:id,status:'PREPARED',txHash:'a'.repeat(64),errorCode:null});expect((await reading)?.status).toBe('CANCELLED');expect(f.flow.pendingAction()).toBeNull();
  });
  it('recovers a lost prepare response on refresh using the same key without asking for another signature',async()=>{
    const f=fixture(),sign=vi.fn(async()=> 'signed');f.control.prepareTimeout=true;
    await expect(f.flow.run(action,sign)).rejects.toThrow('prepare timeout');
    const stored=JSON.parse(sessionStorage.getItem('tourpay:testnet:intent:wallet-A')!);
    f.control.prepareTimeout=false;f.api.reconcile=async id=>({intentId:id,status:'EXPIRED',txHash:'a'.repeat(64),errorCode:null});
    expect((await f.flow.reconcile())?.status).toBe('EXPIRED');
    expect(f.ids).toEqual([stored.clientRequestId,stored.clientRequestId]);expect(f.tokens).toEqual([stored.token,stored.token]);
    expect(sign).not.toHaveBeenCalled();expect(f.calls.submit).toBe(0);expect(f.flow.pendingAction()).toBeNull();
  });
  beforeEach(()=>sessionStorage.clear());
  afterEach(()=>vi.useRealTimers());
  it('does not reopen a cached envelope with only one second left or replace its intent',async()=>{
    const f=fixture(),prepare=f.api.prepare,sign=vi.fn(async()=> 'signed');f.api.prepare=async(...args)=>({...await prepare(...args),expiresAt:new Date(Date.now()+1000).toISOString()});
    await expect(f.flow.run(action,sign)).rejects.toThrow(/too close to expiry/i);
    const id=f.flow.currentIntentId();await expect(f.flow.run(action,sign)).rejects.toThrow(/too close to expiry/i);
    expect(sign).not.toHaveBeenCalled();expect(f.calls.submit).toBe(0);expect(f.calls.prepare).toBe(1);expect(f.flow.currentIntentId()).toBe(id);
  });
  it('reserves thirty seconds for submission when waiting on an older envelope',async()=>{
    vi.useFakeTimers();const f=fixture(),prepare=f.api.prepare,sign=vi.fn(()=>new Promise<string>(()=>{}));f.api.prepare=async(...args)=>({...await prepare(...args),expiresAt:new Date(Date.now()+60000).toISOString()});
    const result=f.flow.run(action,sign),stopped=expect(result).rejects.toThrow(/timed out/i);
    for(let i=0;i<30&&!sign.mock.calls.length;i++)await Promise.resolve();await vi.advanceTimersByTimeAsync(30001);await stopped;
    expect(f.calls.submit).toBe(0);expect(f.flow.pendingAction()).toEqual(action);
  });
  it('checks the submission margin again after a slow wallet context check',async()=>{
    vi.useFakeTimers();const f=fixture();const result=f.flow.run(action,async()=>{vi.setSystemTime(Date.now()+151000);return 'signed';});
    await expect(result).rejects.toThrow(/too close to expiry/i);expect(f.calls.submit).toBe(0);
  });
  it('does not open the signer if the wait was stopped before the signer started',async()=>{
    const f=fixture(),sign=vi.fn(async()=> 'signed');const flow=new TransactionFlow(f.api,sessionStorage,'wallet-A',f.guard,true,waiting=>{if(waiting)flow.cancelSignatureWait();});
    await expect(flow.run(action,sign)).rejects.toThrow(/stopped/i);expect(sign).not.toHaveBeenCalled();expect(f.calls.submit).toBe(0);
  });
  it('stops an unanswered signer, ignores its late signature and resumes the same intent with fresh confirmation',async()=>{
    const f=fixture();let finish!:(xdr:string)=>void;const sign=vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;}));
    const result=f.flow.run(action,sign),stopped=expect(result).rejects.toThrow(/stopped/i);
    for(let i=0;i<30&&!sign.mock.calls.length;i++)await Promise.resolve();expect(sign).toHaveBeenCalledTimes(1);
    const before=JSON.parse(sessionStorage.getItem('tourpay:testnet:intent:wallet-A')!);f.flow.cancelSignatureWait();await stopped;finish('late-signed');await Promise.resolve();expect(f.calls.submit).toBe(0);
    expect(JSON.parse(sessionStorage.getItem('tourpay:testnet:intent:wallet-A')!).signedXdr).toBeUndefined();expect(f.flow.pendingAction()).toEqual(action);
    await f.flow.run(action,async()=> 'fresh-signed');const after=JSON.parse(sessionStorage.getItem('tourpay:testnet:intent:wallet-A')!);expect(after.clientRequestId).toBe(before.clientRequestId);expect(after.token).toBe(before.token);expect(f.calls.prepare).toBe(1);expect(f.calls.submit).toBe(1);
  });
  it('times out an unanswered signature after 90 seconds without submitting or forgetting the intent',async()=>{
    vi.useFakeTimers();const f=fixture(),sign=vi.fn(()=>new Promise<string>(()=>{}));const result=f.flow.run(action,sign),timedOut=expect(result).rejects.toThrow(/timed out/i);
    for(let i=0;i<30&&!sign.mock.calls.length;i++)await Promise.resolve();await vi.advanceTimersByTimeAsync(90001);await timedOut;expect(f.calls.submit).toBe(0);expect(f.flow.pendingAction()).toEqual(action);
  });
  it('never opens an expired prepared transaction in the wallet',async()=>{
    const f=fixture(),prepare=f.api.prepare,sign=vi.fn(async()=> 'signed');f.api.prepare=async(...args)=>({...await prepare(...args),expiresAt:new Date(Date.now()-1000).toISOString()});
    await expect(f.flow.run(action,sign)).rejects.toThrow(/expired/i);expect(sign).not.toHaveBeenCalled();expect(f.calls.submit).toBe(0);
  });
  it('ends a pending signature when reconciliation proves the transaction expired and ignores a late reply',async()=>{
    const f=fixture();let finish!:(xdr:string)=>void;const sign=vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;}));const result=f.flow.run(action,sign),expired=expect(result).rejects.toThrow(/expired/i);
    for(let i=0;i<30&&!sign.mock.calls.length;i++)await Promise.resolve();f.api.reconcile=async id=>({intentId:id,status:'EXPIRED',txHash:'a'.repeat(64),errorCode:'NOT_SUBMITTED_BEFORE_EXPIRY'});expect((await f.flow.reconcile())?.status).toBe('EXPIRED');await expired;finish('late-signed');await Promise.resolve();expect(f.calls.submit).toBe(0);expect(f.flow.pendingAction()).toBeNull();
  });
  it('ignores reconciliation of an old intent while a new intent is waiting for a signature',async()=>{
    const f=fixture();f.control.status='SUCCESS';await f.flow.run(action,async()=> 'signed');let finishRead!:(view:{intentId:string;status:'SUCCESS';txHash:string;errorCode:null})=>void;const oldId=f.flow.currentIntentId()!;
    f.api.reconcile=()=>new Promise(resolve=>{finishRead=resolve;});const oldRead=f.flow.reconcile(),sign=vi.fn(()=>new Promise<string>(()=>{}));let settled=false;
    const result=f.flow.run(action,sign).then(()=>{settled=true;return null;},error=>{settled=true;return error;});for(let i=0;i<30&&!sign.mock.calls.length;i++)await Promise.resolve();
    finishRead({intentId:oldId,status:'SUCCESS',txHash:'a'.repeat(64),errorCode:null});await oldRead;for(let i=0;i<10;i++)await Promise.resolve();const settledByOldRead=settled;f.flow.cancelSignatureWait();const error=await result;expect(settledByOldRead).toBe(false);expect(error?.message).toMatch(/stopped/i);expect(f.calls.submit).toBe(1);
  });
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
