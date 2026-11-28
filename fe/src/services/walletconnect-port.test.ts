import { afterEach, describe, expect, it, vi } from 'vitest';
import { Account, Asset, hash, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { WalletConnectPort, type WcProvider, type WcSession } from './walletconnect-port';
import { StellarWalletAdapter } from './stellar-wallet-adapter';
import { TESTNET_PASSPHRASE } from './wallet-adapter';
function fixture() {
  const key=Keypair.random(),recipient=Keypair.random().publicKey();
  const session:WcSession={topic:'topic-1',expiry:Math.floor(Date.now()/1000)+600,namespaces:{stellar:{accounts:[`stellar:testnet:${key.publicKey()}`],methods:['stellar_signXDR','stellar_signMessage'],events:['accountsChanged']}}};
  const listeners=new Map<string,Set<(data:unknown)=>void>>(),uris:Array<string|null>=[],requests:Array<{method:string;chain:string}>=[];
  const emit=(event:string,value:unknown)=>{for(const cb of listeners.get(event)??[]) cb(value);};
  const provider:WcProvider={session:undefined,
    connect:async()=>{provider.session=session;return session;},
    request:async(args,chain)=>{requests.push({method:args.method,chain});if(args.method==='stellar_signMessage') return {signature:Buffer.from(key.sign(hash(new TextEncoder().encode('Stellar Signed Message:\n'+String(args.params.message))))).toString('base64')};const tx=TransactionBuilder.fromXDR(String(args.params.xdr),Networks.TESTNET);tx.sign(key);return {signedXDR:tx.toXDR()};},
    disconnect:async()=>{provider.session=undefined;},cancelPairing:async()=>{},
    on:(name,cb)=>{if(!listeners.has(name)) listeners.set(name,new Set());listeners.get(name)!.add(cb);},
    removeListener:(name,cb)=>{listeners.get(name)?.delete(cb);},
  };
  const port=new WalletConnectPort(async()=>provider,uri=>uris.push(uri));
  const adapter=new StellarWalletAdapter(port);
  const transaction=(amount='1')=>new TransactionBuilder(new Account(key.publicKey(),'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(Operation.payment({destination:recipient,asset:Asset.native(),amount})).setTimeout(180).build();
  return {key,session,provider,port,adapter,requests,emit,uris,transaction};
}
describe('WalletConnect Testnet transport',()=>{
  afterEach(()=>vi.useRealTimers());
  it('connects an approved testnet account and maps its network',async()=>{const f=fixture();expect(await f.adapter.connect()).toEqual({address:f.key.publicKey(),networkPassphrase:TESTNET_PASSPHRASE});});
  it('rejects a mainnet-only approval',async()=>{const f=fixture();f.session.namespaces.stellar!.accounts=[`stellar:pubnet:${f.key.publicKey()}`];await expect(f.adapter.connect()).rejects.toThrow(/Testnet/i);});
  it('rejects a wallet that did not approve transaction signing',async()=>{const f=fixture();f.session.namespaces.stellar!.methods=['stellar_signMessage'];await expect(f.adapter.connect()).rejects.toThrow(/sign/i);});
  it('signs the same transaction on testnet without using sign-and-submit',async()=>{const f=fixture();await f.adapter.connect();const signed=await f.adapter.signTransaction(f.transaction().toXDR(),TESTNET_PASSPHRASE);expect(signed).toBeTruthy();expect(f.requests).toEqual([{method:'stellar_signXDR',chain:'stellar:testnet'}]);});
  it('rejects a valid signature on an altered transaction',async()=>{const f=fixture();await f.adapter.connect();f.provider.request=async()=>{const tx=f.transaction('2');tx.sign(f.key);return {signedXDR:tx.toXDR()};};await expect(f.adapter.signTransaction(f.transaction().toXDR(),TESTNET_PASSPHRASE)).rejects.toThrow(/match/i);});
  it('rejects a response signed only by another key',async()=>{const f=fixture();await f.adapter.connect();f.provider.request=async()=>{const tx=f.transaction();tx.sign(Keypair.random());return {signedXDR:tx.toXDR()};};await expect(f.adapter.signTransaction(f.transaction().toXDR(),TESTNET_PASSPHRASE)).rejects.toThrow(/sign/i);});
  it('verifies a SEP-53 message signature from the selected account',async()=>{const f=fixture();await f.adapter.connect();expect(await f.adapter.signMessage('TourPay mobile proof')).toBeTypeOf('string');expect(f.requests[0]?.method).toBe('stellar_signMessage');});
  it('invalidates wallet context when accounts change',async()=>{const f=fixture();await f.adapter.connect();let invalidated=false;f.adapter.subscribe(value=>{if(!value) invalidated=true;});f.emit('accountsChanged',[Keypair.random().publicKey()]);expect(invalidated).toBe(true);await expect(f.adapter.signMessage('proof')).rejects.toThrow();});
  it('rejects signing after the approved session expires',async()=>{const f=fixture();await f.adapter.connect();f.session.expiry=Math.floor(Date.now()/1000)-1;await expect(f.adapter.signTransaction(f.transaction().toXDR(),TESTNET_PASSPHRASE)).rejects.toThrow(/expired|connect/i);expect(f.requests).toHaveLength(0);});
  it('cancels pairing immediately and refuses a late approval',async()=>{
    const f=fixture();let approve!:(session:WcSession)=>void;
    f.provider.connect=()=>new Promise(resolve=>{approve=resolve;});
    const result=f.adapter.connect();const rejected=expect(result).rejects.toThrow(/cancel/i);
    for(let i=0;i<8 && !approve;i++) await Promise.resolve();
    await f.adapter.disconnect();await rejected;approve(f.session);await Promise.resolve();
    await expect(f.adapter.signMessage('proof')).rejects.toThrow();expect(f.uris.at(-1)).toBeNull();
  });
  it('requires new approval after an account-change event instead of reusing the old account',async()=>{
    const f=fixture();await f.adapter.connect();const next=Keypair.random().publicKey();
    f.emit('accountsChanged',[next]);
    f.provider.connect=async()=>{f.session.namespaces.stellar!.accounts=[`stellar:testnet:${next}`];f.provider.session=f.session;return f.session;};
    expect((await f.adapter.connect()).address).toBe(next);
  });
  it('requires explicit approval instead of trusting a restored SDK session',async()=>{
    const f=fixture();f.provider.session=f.session;const next=Keypair.random().publicKey();
    f.provider.connect=async()=>{f.session.namespaces.stellar!.accounts=[`stellar:testnet:${next}`];f.provider.session=f.session;return f.session;};
    expect((await f.adapter.connect()).address).toBe(next);
  });
  it('clears the connected UI at session expiry without waiting for another signature',async()=>{
    vi.useFakeTimers();const f=fixture();f.session.expiry=Math.floor(Date.now()/1000)+2;
    await f.adapter.connect();let cleared=false;f.adapter.subscribe(value=>{if(!value)cleared=true;});
    await vi.advanceTimersByTimeAsync(2100);expect(cleared).toBe(true);
  });
  it('shows the actual RPC error instead of an uninformative object rejection',async()=>{
    const f=fixture();await f.adapter.connect();f.provider.request=async()=>{throw {code:4001,message:'Please switch to Testnet in Varial'};};
    await expect(f.adapter.signTransaction(f.transaction().toXDR(),TESTNET_PASSPHRASE)).rejects.toBeInstanceOf(Error);
  });
});
