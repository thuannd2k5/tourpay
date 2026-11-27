import { describe, expect, it } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { StellarWalletAdapter } from '../../services/stellar-wallet-adapter';
import { TESTNET_PASSPHRASE, type WalletPort, type WalletSession } from '../../services/wallet-adapter';

function fixture() {
  const address=Keypair.random().publicKey();
  const state={address,networkPassphrase:TESTNET_PASSPHRASE};
  let listener:((session:WalletSession|null)=>void)|undefined;
  const port:WalletPort={
    isConnected:async()=>({isConnected:true}),requestAccess:async()=>({address:state.address}),
    getAddress:async()=>({address:state.address}),getNetworkDetails:async()=>({networkPassphrase:state.networkPassphrase}),
    signTransaction:async()=>({signedTxXdr:'signed-envelope',signerAddress:state.address}),
    signMessage:async()=>({signedMessage:'signed-message',signerAddress:state.address}),disconnect:async()=>({}),
    watch:cb=>{listener=cb;return()=>{listener=undefined;};},
  };
  return {port,state,address,emit:()=>listener?.({...state}),adapter:new StellarWalletAdapter(port)};
}
describe('wallet connection and signing context',()=>{
  it('connects to a testnet wallet',async()=>{const f=fixture();expect(await f.adapter.connect()).toEqual({address:f.address,networkPassphrase:TESTNET_PASSPHRASE});});
  it('propagates user rejection and does not create a session',async()=>{const f=fixture();f.port.requestAccess=async()=>({address:'',error:{message:'User declined'}});await expect(f.adapter.connect()).rejects.toThrow('User declined');await expect(f.adapter.signTransaction('xdr',TESTNET_PASSPHRASE)).rejects.toThrow();});
  it('rejects a mainnet connection',async()=>{const f=fixture();f.state.networkPassphrase='Public Global Stellar Network ; September 2015';await expect(f.adapter.connect()).rejects.toThrow(/testnet/i);});
  it('refuses signing after account changes',async()=>{const f=fixture();await f.adapter.connect();f.state.address=Keypair.random().publicKey();await expect(f.adapter.signTransaction('xdr',TESTNET_PASSPHRASE)).rejects.toThrow(/changed/i);});
  it('refuses a result if network changes during the wallet prompt',async()=>{const f=fixture();await f.adapter.connect();f.port.signTransaction=async()=>{f.state.networkPassphrase='mainnet';return{signedTxXdr:'do-not-submit',signerAddress:f.address};};await expect(f.adapter.signTransaction('xdr',TESTNET_PASSPHRASE)).rejects.toThrow();});
  it('propagates a rejected signing request',async()=>{const f=fixture();await f.adapter.connect();f.port.signTransaction=async()=>({signedTxXdr:'',signerAddress:f.address,error:{message:'User declined signature'}});await expect(f.adapter.signTransaction('xdr',TESTNET_PASSPHRASE)).rejects.toThrow('User declined signature');});
  it('clears state on disconnect even if wallet disconnect fails',async()=>{const f=fixture();await f.adapter.connect();f.port.disconnect=async()=>{throw new Error('extension unavailable');};await f.adapter.disconnect();await expect(f.adapter.signMessage('test')).rejects.toThrow();});
  it('notifies the UI to discard state on wallet change',async()=>{const f=fixture();const changes:Array<WalletSession|null>=[];const stop=f.adapter.subscribe(value=>changes.push(value));await f.adapter.connect();f.state.address=Keypair.random().publicKey();f.emit();expect(changes.at(-1)).toBeNull();stop();});
  it('does not establish a late connection after disconnect',async()=>{const f=fixture();let finish!:(value:{address:string})=>void;f.port.requestAccess=()=>new Promise(resolve=>{finish=resolve;});const pending=f.adapter.connect();await Promise.resolve();await Promise.resolve();await f.adapter.disconnect();finish({address:f.address});await expect(pending).rejects.toThrow();});
  it('invalidates a captured signing context even after reconnecting the same address',async()=>{const f=fixture();await f.adapter.connect();const guard=f.adapter.contextGuard(f.address);await guard();await f.adapter.disconnect();await f.adapter.connect();await expect(guard()).rejects.toThrow(/context changed/i);await f.adapter.contextGuard(f.address)();});
});
