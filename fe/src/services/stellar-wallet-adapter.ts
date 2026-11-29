import { StrKey } from '@stellar/stellar-sdk';
import { TESTNET_PASSPHRASE, type WalletAdapter, type WalletPort, type WalletSession } from './wallet-adapter';

function checkError(result:{error?:unknown}):void {
  if (result.error) {
    const error=result.error;
    throw new Error(typeof error==='object' && error!==null && 'message' in error ? String(error.message) : 'Wallet request was rejected');
  }
}
export class StellarWalletAdapter implements WalletAdapter {
  private session:WalletSession|null=null;
  private revision=0;
  private listeners=new Set<(session:WalletSession|null)=>void>();
  private stopWatch?:()=>void;
  constructor(private readonly port:WalletPort) {}
  get reuseSignedXdr():boolean {return this.port.reuseSignedXdr!==false;}
  get signingRecovery(){return this.port.signingRecovery??null;}

  private publish(session:WalletSession|null) { this.session=session;for(const listener of this.listeners) listener(session); }
  private invalidate() { this.revision++;this.publish(null); }
  private async inspect():Promise<WalletSession> {
    const [address,network]=await Promise.all([this.port.getAddress(),this.port.getNetworkDetails()]);
    checkError(address);checkError(network);
    if (!StrKey.isValidEd25519PublicKey(address.address)) throw new Error('Wallet address is invalid');
    return {address:address.address,networkPassphrase:network.networkPassphrase};
  }
  private async requireCurrent(expected:WalletSession, revision:number) {
    if(this.signingRecovery==='pending')throw new Error('An unanswered mobile wallet request must finish first');
    if(this.signingRecovery==='reconnect')throw new Error('Mobile wallet signing session requires reconnect');
    const current=await this.inspect();
    if(revision!==this.revision || !this.session || current.address!==expected.address || current.networkPassphrase!==expected.networkPassphrase) {
      this.invalidate();throw new Error('Wallet account or network changed. Connect again.');
    }
    if(current.networkPassphrase!==TESTNET_PASSPHRASE) {this.invalidate();throw new Error('Please select Testnet in your wallet');}
  }
  async connect():Promise<WalletSession> {
    const revision=++this.revision;
    const installed=await this.port.isConnected();checkError(installed);
    if(!installed.isConnected) throw new Error('Install or unlock Varial / Freighter to connect');
    const access=await this.port.requestAccess();checkError(access);
    const current=await this.inspect();
    if(revision!==this.revision) throw new Error('Connection was cancelled');
    if(current.address!==access.address) throw new Error('Wallet account changed during connection');
    if(current.networkPassphrase!==TESTNET_PASSPHRASE) throw new Error('Please select Testnet in your wallet');
    this.publish(current);
    this.stopWatch?.();
    this.stopWatch=this.port.watch?.(session=>{
      if(this.session && (!session || session.address!==this.session.address || session.networkPassphrase!==this.session.networkPassphrase)) this.invalidate();
    });
    return current;
  }
  contextGuard(address:string):()=>Promise<void> {
    const session=this.session,revision=this.revision;
    return async()=>{
      if(!session || session.address!==address || this.revision!==revision) throw new Error('Wallet context changed. Connect again.');
      await this.requireCurrent(session,revision);
    };
  }
  async signTransaction(xdr:string,networkPassphrase:string):Promise<string> {
    const session=this.session,revision=this.revision;
    if(!session || networkPassphrase!==TESTNET_PASSPHRASE) throw new Error('Connect a Testnet wallet first');
    await this.requireCurrent(session,revision);
    const result=await this.port.signTransaction(xdr,{address:session.address,networkPassphrase});checkError(result);
    await this.requireCurrent(session,revision);
    if(result.signerAddress!==session.address || !result.signedTxXdr) throw new Error('Wallet returned an unexpected signer');
    return result.signedTxXdr;
  }
  async signMessage(message:string):Promise<string> {
    const session=this.session,revision=this.revision;
    if(!session) throw new Error('Connect a Testnet wallet first');
    await this.requireCurrent(session,revision);
    const result=await this.port.signMessage(message,session);checkError(result);
    await this.requireCurrent(session,revision);
    if(result.signerAddress!==session.address || !result.signedMessage) throw new Error('Wallet returned an invalid message signature');
    return typeof result.signedMessage==='string' ? result.signedMessage : btoa(String.fromCharCode(...result.signedMessage));
  }
  async disconnect():Promise<void> {
    this.stopWatch?.();this.stopWatch=undefined;this.invalidate();
    try {await this.port.disconnect();} catch { /* Local state is already cleared. */ }
  }
  subscribe(listener:(session:WalletSession|null)=>void):()=>void {this.listeners.add(listener);return()=>this.listeners.delete(listener);}
}
