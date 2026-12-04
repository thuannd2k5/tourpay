import { hash, Keypair, StrKey, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { TESTNET_PASSPHRASE, type WalletPort, type WalletSession } from './wallet-adapter';
export const STELLAR_TESTNET_CHAIN='stellar:testnet';
export interface WalletSigningRequest {id:number;kind:'message'|'transaction';phase:'sending'|'ready';expiresAt:number}
export interface WcSession {topic:string;expiry:number;namespaces:Record<string,{accounts:string[];methods:string[];events?:string[];chains?:string[]}>}
export interface WcProvider {
  session?:WcSession;
  connect(options:{namespaces:Record<string,{chains:string[];methods:string[];events:string[]}>}):Promise<WcSession|undefined>;
  request(args:{method:string;params:Record<string,unknown>},chain:string):Promise<unknown>;
  disconnect():Promise<void>;
  cancelPairing():Promise<void>;
  on(event:string,listener:(value:unknown)=>void):void;
  removeListener(event:string,listener:(value:unknown)=>void):void;
}
export class WalletConnectPort implements WalletPort {
  readonly reuseSignedXdr=false;
  private provider?:WcProvider;
  private topic:string|null=null;
  private approvedAddress:string|null=null;
  private expiryTimer?:ReturnType<typeof setTimeout>;
  private revision=0;
  private cancel?:()=>void;
  private pendingRequest?:symbol;
  private reconnectRequired=false;
  private signingSequence=0;
  private handoff?:{token:symbol;method:string;params:Record<string,unknown>;view:WalletSigningRequest};
  get signingRecovery(){return this.reconnectRequired?'reconnect' as const:this.pendingRequest?'pending' as const:null;}
  private listeners=new Set<(session:WalletSession|null)=>void>();
  private bindings:Array<[WcProvider,string,(value:unknown)=>void]>=[];
  constructor(private factory:()=>Promise<WcProvider>,private onUri:(uri:string|null)=>void,private onSigning:(request:WalletSigningRequest|null)=>void=()=>{}) {}
  private clearHandoff(){this.handoff=undefined;this.onSigning(null);}
  canOpenSigningRequest(id:number):boolean {
    const active=this.handoff;
    if(!active||active.token!==this.pendingRequest||active.view.id!==id||active.view.phase!=='ready'||active.view.expiresAt<=Date.now())return false;
    try{this.current();return true;}catch{return false;}
  }
  private invalidate() {if(this.expiryTimer)clearTimeout(this.expiryTimer);this.topic=null;this.approvedAddress=null;this.clearHandoff();this.onUri(null);for(const cb of this.listeners) cb(null);}
  private account(session:WcSession|undefined):string {
    if(!session || session.expiry*1000<=Date.now()) throw new Error('WalletConnect session expired. Connect again.');
    const namespace=session.namespaces.stellar ?? session.namespaces[STELLAR_TESTNET_CHAIN];
    const accounts=[...new Set(namespace?.accounts.filter(value=>value.startsWith(STELLAR_TESTNET_CHAIN+':')) ?? [])];
    if(accounts.length!==1) throw new Error('Choose one Testnet account in the wallet');
    const address=accounts[0]!.split(':')[2];
    if(!address || !StrKey.isValidEd25519PublicKey(address)) throw new Error('Invalid WalletConnect account');
    if(!namespace?.methods.includes('stellar_signXDR')) throw new Error('Wallet did not approve transaction signing');
    return address;
  }
  private current():{provider:WcProvider;address:string} {
    if(!this.provider || !this.topic || this.provider.session?.topic!==this.topic) throw new Error('Connect the mobile wallet again');
    let address:string;
    try {address=this.account(this.provider.session);} catch(error) {this.invalidate();throw error;}
    if(address!==this.approvedAddress) throw new Error('Wallet account changed. Connect again.');
    return {provider:this.provider,address};
  }
  private bind(provider:WcProvider) {
    const on=(name:string,callback:(data:unknown)=>void)=>{provider.on(name,callback);this.bindings.push([provider,name,callback]);};
    on('display_uri',value=>{if(typeof value==='string' && /^wc:[a-f0-9]{64}@2\?/i.test(value)) this.onUri(value);});
    on('session_request_sent',value=>{
      const active=this.handoff;
      if(!active||active.token!==this.pendingRequest||!value||typeof value!=='object')return;
      const event=value as {topic?:unknown;chainId?:unknown;request?:{method?:unknown;params?:Record<string,unknown>}};
      const field=active.method==='stellar_signMessage'?'message':'xdr';
      if(event.topic!==this.topic||event.chainId!==STELLAR_TESTNET_CHAIN||event.request?.method!==active.method||event.request.params?.[field]!==active.params[field])return;
      active.view={...active.view,phase:'ready'};this.onSigning(active.view);
    });
    for(const name of ['disconnect','accountsChanged','chainChanged','session_event']) on(name,()=>{if(this.topic) this.invalidate();});
    on('session_delete',value=>{if(this.topic && value && typeof value==='object' && 'topic' in value && value.topic===this.topic) this.invalidate();});
    on('session_update',()=>{if(this.topic) {try {this.current();} catch {this.invalidate();}}});
  }
  async isConnected(){return {isConnected:true};}
  async requestAccess():Promise<{address:string}> {
    if(this.cancel) throw new Error('Wallet pairing is already in progress');
    const revision=++this.revision;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const cancelled=new Promise<never>((_resolve,reject)=>{this.cancel=()=>reject(new Error('Wallet connection was cancelled'));});
    const connect=async()=>{
      const provider=this.provider ?? await this.factory();
      if(revision!==this.revision) throw new Error('Wallet connection was cancelled');
      if(!this.provider) {this.provider=provider;this.bind(provider);}
      this.pendingRequest=undefined;
      if(provider.session) await provider.disconnect();
      const session=await provider.connect({namespaces:{stellar:{chains:[STELLAR_TESTNET_CHAIN],methods:['stellar_signXDR','stellar_signMessage'],events:['accountsChanged']}}});
      if(revision!==this.revision) {if(session && provider.session?.topic===session.topic) await provider.disconnect();throw new Error('Wallet connection was cancelled');}
      const address=this.account(session);this.topic=session!.topic;this.approvedAddress=address;this.reconnectRequired=false;this.onUri(null);
      const topic=this.topic;
      this.expiryTimer=setTimeout(()=>{if(this.topic===topic)this.invalidate();},Math.min(session!.expiry*1000-Date.now(),2147483647));
      return {address};
    };
    try {
      timer=setTimeout(()=>{void this.disconnect().catch(()=>{});},300000);
      return await Promise.race([connect(),cancelled]);
    } catch(error) {this.onUri(null);throw error;}
    finally {if(timer) clearTimeout(timer);if(revision===this.revision) this.cancel=undefined;}
  }
  async getAddress():Promise<{address:string}>{return {address:this.current().address};}
  async getNetworkDetails():Promise<{networkPassphrase:string}>{this.current();return {networkPassphrase:TESTNET_PASSPHRASE};}
  private async request(provider:WcProvider,method:string,params:Record<string,unknown>):Promise<unknown> {
    if(this.reconnectRequired)throw new Error('Mobile wallet signing session requires reconnect');
    if(this.pendingRequest)throw new Error('An unanswered mobile wallet request must finish first');
    const token=Symbol();this.pendingRequest=token;
    this.handoff={token,method,params,view:{id:++this.signingSequence,kind:method==='stellar_signMessage'?'message':'transaction',phase:'sending',expiresAt:Math.min(this.provider!.session!.expiry*1000,Date.now()+90000)}};
    this.onSigning(this.handoff.view);
    try {return await provider.request({method,params},STELLAR_TESTNET_CHAIN);}
    catch(error) {
      // A peer JSON-RPC rejection answers the prompt. A local/transport timeout does not prove that it did.
      const answered=error&&typeof error==='object'&&'code' in error&&typeof error.code==='number'&&Number.isFinite(error.code);
      if(this.pendingRequest===token&&!answered)this.reconnectRequired=true;
      if(error instanceof Error) throw error;
      const message=error && typeof error==='object' && 'message' in error && typeof error.message==='string'?error.message:'Mobile wallet rejected the request. Reconnect and try again.';
      throw new Error(message,{cause:error});
    }
    finally {if(this.pendingRequest===token){this.pendingRequest=undefined;this.clearHandoff();}}
  }
  async signTransaction(xdr:string,options:{address:string;networkPassphrase:string}):Promise<{signedTxXdr:string;signerAddress:string}> {
    const {provider,address}=this.current();
    if(options.address!==address || options.networkPassphrase!==TESTNET_PASSPHRASE) throw new Error('Wallet signing context does not match Testnet');
    const result=await this.request(provider,'stellar_signXDR',{xdr});
    if(!result || typeof result!=='object' || !('signedXDR' in result) || typeof result.signedXDR!=='string' || result.signedXDR.length>100000) throw new Error('Invalid signed transaction response');
    const expected=TransactionBuilder.fromXDR(xdr,TESTNET_PASSPHRASE),received=TransactionBuilder.fromXDR(result.signedXDR,TESTNET_PASSPHRASE);
    if(!(expected instanceof Transaction) || !(received instanceof Transaction) || received.source!==address || !expected.hash().every((value,index)=>value===received.hash()[index])) throw new Error('Signed transaction does not match the prepared content');
    if(!received.signatures.some(signature=>Keypair.fromPublicKey(address).verify(received.hash(),signature.signature))) throw new Error('Invalid signature from the mobile wallet');
    return {signedTxXdr:result.signedXDR,signerAddress:address};
  }
  async signMessage(message:string,options:{address:string;networkPassphrase:string}):Promise<{signedMessage:string;signerAddress:string}> {
    const {provider,address}=this.current();
    if(options.address!==address || options.networkPassphrase!==TESTNET_PASSPHRASE) throw new Error('Wallet signing context changed');
    const namespace=provider.session!.namespaces.stellar ?? provider.session!.namespaces[STELLAR_TESTNET_CHAIN];
    if(!namespace?.methods.includes('stellar_signMessage')) throw new Error('Wallet did not approve message signing');
    if(!message || new TextEncoder().encode(message).length>1024) throw new Error('Message must contain 1–1024 UTF-8 bytes');
    const result=await this.request(provider,'stellar_signMessage',{message});
    if(!result || typeof result!=='object' || !('signature' in result) || typeof result.signature!=='string') throw new Error('Invalid message signature response');
    const bytes=Uint8Array.from(atob(result.signature),value=>value.charCodeAt(0));
    if(bytes.length!==64 || !Keypair.fromPublicKey(address).verify(hash(new TextEncoder().encode('Stellar Signed Message:\n'+message)),bytes)) throw new Error('Invalid mobile message signature');
    return {signedMessage:result.signature,signerAddress:address};
  }
  async disconnect():Promise<{error?:unknown}> {
    this.revision++;this.cancel?.();this.cancel=undefined;
    this.pendingRequest=undefined;this.reconnectRequired=false;
    const provider=this.provider;this.provider=undefined;this.invalidate();
    for(const [instance,name,callback] of this.bindings.splice(0)) instance.removeListener(name,callback);
    if(provider?.session) await provider.disconnect();
    else if(provider) await provider.cancelPairing();
    return {};
  }
  watch(callback:(session:WalletSession|null)=>void):()=>void {this.listeners.add(callback);return()=>{this.listeners.delete(callback);};}
}
