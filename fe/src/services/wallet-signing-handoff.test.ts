import {describe,expect,it,vi} from 'vitest';
import {Account,Asset,hash,Keypair,Operation,TransactionBuilder} from '@stellar/stellar-sdk';
import {WalletConnectPort,type WcProvider,type WcSession} from './walletconnect-port';
import {TESTNET_PASSPHRASE} from './wallet-adapter';

async function fixture(){
  const key=Keypair.random(),listeners=new Map<string,Set<(v:unknown)=>void>>(),changed=vi.fn();
  const session:WcSession={topic:'qa-topic',expiry:Math.floor(Date.now()/1000)+600,namespaces:{stellar:{accounts:[`stellar:testnet:${key.publicKey()}`],methods:['stellar_signMessage','stellar_signXDR']}}};
  const requests:{method:string;params:Record<string,unknown>;resolve:(v:unknown)=>void;reject:(e:unknown)=>void}[]=[];
  const provider:WcProvider={session,connect:async()=>{provider.session=session;return session;},request:args=>new Promise((resolve,reject)=>requests.push({...args,resolve,reject})),disconnect:async()=>{provider.session=undefined;},cancelPairing:async()=>{},on:(name,cb)=>{if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name)!.add(cb);},removeListener:(name,cb)=>{listeners.get(name)?.delete(cb);}};
  const emit=(name:string,value:unknown)=>{for(const cb of listeners.get(name)??[])cb(value);};
  const port=new WalletConnectPort(async()=>provider,()=>{},changed);await port.requestAccess();changed.mockClear();
  const last=()=>changed.mock.calls.at(-1)?.[0];
  const sent=(index=0,patch:Record<string,unknown>={})=>emit('session_request_sent',{id:index+1,topic:session.topic,chainId:'stellar:testnet',request:{method:requests[index]!.method,params:requests[index]!.params},...patch});
  const answer=(index=0)=>{const q=requests[index]!;if(q.method==='stellar_signMessage')q.resolve({signature:Buffer.from(key.sign(hash(new TextEncoder().encode('Stellar Signed Message:\n'+String(q.params.message))))).toString('base64')});else{const tx=TransactionBuilder.fromXDR(String(q.params.xdr),TESTNET_PASSPHRASE);tx.sign(key);q.resolve({signedXDR:tx.toXDR()});}};
  const options={address:key.publicKey(),networkPassphrase:TESTNET_PASSPHRASE};
  return {key,port,provider,requests,changed,last,emit,sent,answer,options};
}

describe('native handoff for an existing signature request',()=>{
  it('shows sending, waits for the matching publish event and clears after a login signature',async()=>{
    const f=await fixture(),sign=f.port.signMessage('Login QA',f.options);
    expect(f.last()).toMatchObject({kind:'message',phase:'sending'});expect(Object.keys(f.last()).sort()).toEqual(['expiresAt','id','kind','phase']);
    expect(f.port.canOpenSigningRequest(f.last().id)).toBe(false);
    f.sent(0,{topic:'another-topic'});expect(f.last().phase).toBe('sending');
    f.sent(0,{chainId:'stellar:pubnet'});expect(f.last().phase).toBe('sending');
    f.sent(0,{request:{method:'stellar_signMessage',params:{message:'another message'}}});expect(f.last().phase).toBe('sending');
    f.sent();expect(f.last()).toMatchObject({kind:'message',phase:'ready'});expect(f.requests).toHaveLength(1);
    const id=f.last().id;expect(f.port.canOpenSigningRequest(id)).toBe(true);
    f.answer();await sign;expect(f.last()).toBeNull();expect(f.port.canOpenSigningRequest(id)).toBe(false);await f.port.disconnect();
  });
  it('covers XDR signing without creating a second request or exposing the XDR to UI state',async()=>{
    const f=await fixture(),tx=new TransactionBuilder(new Account(f.key.publicKey(),'1'),{fee:'100',networkPassphrase:TESTNET_PASSPHRASE}).addOperation(Operation.payment({destination:Keypair.random().publicKey(),asset:Asset.native(),amount:'1'})).setTimeout(180).build();
    const sign=f.port.signTransaction(tx.toXDR(),f.options);expect(f.last().kind).toBe('transaction');f.sent();expect(f.last().phase).toBe('ready');expect(JSON.stringify(f.last())).not.toContain(tx.toXDR());f.answer();await sign;expect(f.last()).toBeNull();expect(f.requests).toHaveLength(1);await f.port.disconnect();
  });
  it('clears on peer rejection or transport failure and retains existing recovery rules',async()=>{
    const f=await fixture(),sign=f.port.signMessage('First',f.options);f.sent();f.requests[0]!.reject({code:5000,message:'User rejected'});await expect(sign).rejects.toThrow(/rejected/);expect(f.last()).toBeNull();expect(f.port.signingRecovery).toBeNull();
    const second=f.port.signMessage('Second',f.options);f.sent(1);f.requests[1]!.reject(new Error('Transport expired'));await expect(second).rejects.toThrow(/expired/);expect(f.last()).toBeNull();expect(f.port.signingRecovery).toBe('reconnect');await f.port.disconnect();
  });
  it('an old response cannot clear a new request after disconnect and reconnect',async()=>{
    const f=await fixture(),first=f.port.signMessage('First',f.options);f.sent();await f.port.disconnect();expect(f.last()).toBeNull();await f.port.requestAccess();const second=f.port.signMessage('Second',f.options);f.sent(1);const currentId=f.last().id;f.answer(0);await first;expect(f.last().id).toBe(currentId);expect(f.last().phase).toBe('ready');f.answer(1);await second;expect(f.last()).toBeNull();await f.port.disconnect();
  });
  it('hides the handoff immediately on wallet/account invalidation',async()=>{
    const f=await fixture(),sign=f.port.signMessage('First',f.options);f.sent();f.emit('accountsChanged',[]);expect(f.last()).toBeNull();f.requests[0]!.reject({code:5000,message:'User rejected'});await expect(sign).rejects.toThrow();await f.port.disconnect();
  });
});
