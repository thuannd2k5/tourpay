import type { ChainAction, PreparedTransaction, TransactionView } from '@tourpay/shared-types';
import {SIGNING_OPEN_MARGIN_MS,SUBMISSION_MARGIN_MS} from '@tourpay/shared-types';
export interface IntentApi {
  abandon(id:string,token:string):Promise<TransactionView>;
  prepare(actor:string,clientRequestId:string,action:ChainAction,token:string,fxBindingId?:string):Promise<PreparedTransaction>;
  submit(id:string,signedXdr:string,token:string):Promise<TransactionView>;
  reconcile(id:string,token:string):Promise<TransactionView>;
}
interface StoredIntent {fxBindingId?:string;clientRequestId:string;token:string;action:ChainAction;prepared?:PreparedTransaction;signedXdr?:string;view?:TransactionView}
const terminal=(view?:TransactionView)=>!!view && ['SUCCESS','FAILED','EXPIRED','CANCELLED'].includes(view.status);
export class TransactionFlow {
  private signatureWait?:{controller:AbortController;intentId:string};
  constructor(private api:IntentApi,private storage:Storage,private actor:string,private assertCurrent:()=>Promise<void>,private reuseSignedXdr=true,private onSignatureWait?:(waiting:boolean)=>void) {}
  private key() {return `tourpay:testnet:intent:${this.actor}`;}
  private read():StoredIntent|null {const value=this.storage.getItem(this.key());return value ? JSON.parse(value) as StoredIntent : null;}
  private save(record:StoredIntent,replace=false) {
    const current=this.read();
    if(current && current.clientRequestId!==record.clientRequestId && !replace) return;
    if(current?.clientRequestId===record.clientRequestId&&terminal(current.view)&&!terminal(record.view))return;
    this.storage.setItem(this.key(),JSON.stringify(record));
  }
  pendingAction():ChainAction|null {const record=this.read();return record && !terminal(record.view) ? record.action : null;}
  currentFxBindingId():string|undefined{return this.read()?.fxBindingId;}
  currentAction():ChainAction|null {return this.read()?.action??null;}
  currentIntentId():string|null {return this.read()?.prepared?.intentId??null;}
  subscribeSignatureWait(listener:(waiting:boolean)=>void) {this.onSignatureWait=listener;return()=>{if(this.onSignatureWait===listener)this.onSignatureWait=undefined;};}
  cancelSignatureWait() {this.signatureWait?.controller.abort(new Error('Wallet signature wait stopped. Check the same transaction before continuing.'));}
  private checkExpiry(prepared:PreparedTransaction,margin=SUBMISSION_MARGIN_MS) {
    const remaining=Date.parse(prepared.expiresAt)-Date.now();
    if(!Number.isFinite(remaining)||remaining<=0)throw new Error('Prepared transaction expired. Check its status before continuing.');
    if(remaining<=margin)throw new Error('Prepared transaction too close to expiry. Wait for its status to expire before preparing a fresh signature.');
    return remaining;
  }
  private async sign(prepared:PreparedTransaction,sign:(xdr:string,network:string)=>Promise<string>):Promise<string> {
    const remaining=this.checkExpiry(prepared,SIGNING_OPEN_MARGIN_MS),controller=new AbortController();this.signatureWait={controller,intentId:prepared.intentId};
    const stopped=new Promise<never>((_resolve,reject)=>controller.signal.addEventListener('abort',()=>reject(controller.signal.reason),{once:true}));
    const duration=Math.min(90000,remaining-SUBMISSION_MARGIN_MS),deadline=Date.now()+duration;
    const timer=setTimeout(()=>controller.abort(new Error('Wallet signature timed out. Check the same transaction before continuing.')),duration);
    this.onSignatureWait?.(true);
    try {
      const signed=await Promise.race([Promise.resolve().then(()=>{if(controller.signal.aborted)throw controller.signal.reason;return sign(prepared.unsignedXdr,prepared.networkPassphrase);}),stopped]);
      if(controller.signal.aborted)throw controller.signal.reason;
      this.checkExpiry(prepared);
      if(Date.now()>=deadline)throw new Error('Wallet signature timed out. Check the same transaction before continuing.');
      return signed;
    }
    finally {clearTimeout(timer);if(this.signatureWait?.controller===controller)this.signatureWait=undefined;this.onSignatureWait?.(false);}
  }
  async run(action:ChainAction,sign:(xdr:string,network:string)=>Promise<string>,fxBindingId?:string):Promise<TransactionView> {
    if(typeof navigator!=='undefined' && navigator.locks) return navigator.locks.request(this.key(),{mode:'exclusive',ifAvailable:true},lock=>{
      if(!lock) throw new Error('An unfinished transaction is being handled in another tab');
      return this.execute(action,sign,fxBindingId);
    });
    return this.execute(action,sign,fxBindingId);
  }
  private async execute(action:ChainAction,sign:(xdr:string,network:string)=>Promise<string>,fxBindingId?:string):Promise<TransactionView> {
    await this.assertCurrent();
    let record=this.read();
    if(record&&!terminal(record.view)&&fxBindingId!==undefined&&record.fxBindingId!==fxBindingId)throw Error('FX binding differs from the unfinished transaction');
    if(record && !this.reuseSignedXdr && record.signedXdr) {delete record.signedXdr;this.save(record);}
    if(record && !terminal(record.view) && JSON.stringify(record.action)!==JSON.stringify(action)) throw new Error('An unfinished transaction must be reconciled first');
    if(record?.view && !terminal(record.view) && record.view.status!=='PREPARED') throw new Error('An unfinished transaction must be reconciled first');
    if(!record || terminal(record.view)) {
      record={clientRequestId:crypto.randomUUID(),token:Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join(''),action,...(fxBindingId?{fxBindingId}:{})};
      this.save(record,true);
    }
    if(!record.prepared) {
      try{record.prepared=await this.api.prepare(this.actor,record.clientRequestId,record.action,record.token,record.fxBindingId);this.save(record);}
      catch(error){
        // Only definitive pre-prepare validation/authorization rejections permit editing.
        // A timeout can hide a created intent and must retain the original key.
        if(error&&typeof error==='object'&&'status' in error&&[400,403,404,409,422].includes(Number(error.status))&&this.read()?.clientRequestId===record.clientRequestId)this.storage.removeItem(this.key());
        throw error;
      }
    }
    await this.assertCurrent();
    this.checkExpiry(record.prepared);
    let signedXdr=record.signedXdr;
    if(!signedXdr) signedXdr=await this.sign(record.prepared,sign);
    await this.assertCurrent();
    const latest=this.read();
    if(latest?.prepared?.intentId!==record.prepared.intentId)throw new Error('Transaction context changed. Check its status before continuing.');
    if(latest.view&&latest.view.status!=='PREPARED')return latest.view;
    this.checkExpiry(record.prepared);
    if(this.reuseSignedXdr) {record.signedXdr=signedXdr;this.save(record);}
    record.view=await this.api.submit(record.prepared.intentId,signedXdr,record.token);
    if(record.view.status!=='PREPARED') delete record.signedXdr;
    this.save(record);
    return record.view;
  }
  canAbandon():boolean{const r=this.read();return !!r?.prepared&&!r.signedXdr&&!this.signatureWait&&(!r.view||r.view.status==='PREPARED');}
  async abandon():Promise<TransactionView>{
    const work=async()=>{
      await this.assertCurrent();if(!this.canAbandon())throw Error('Only an unsigned, unbroadcast transaction can be abandoned. Check its status.');
      const record=this.read()!;record.view=await this.api.abandon(record.prepared!.intentId,record.token);delete record.signedXdr;this.save(record);return record.view;
    };
    if(typeof navigator!=='undefined'&&navigator.locks)return navigator.locks.request(this.key(),{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw Error('An unfinished transaction is being handled in another tab');return work();});
    return work();
  }
  async reconcile():Promise<TransactionView|null> {
    const record=this.read();if(!record)return null;
    if(!record.prepared){
      try {record.prepared=await this.api.prepare(this.actor,record.clientRequestId,record.action,record.token,record.fxBindingId);this.save(record);}
      catch(error){
        if(error&&typeof error==='object'&&'status' in error&&[400,403,404,409,422].includes(Number(error.status))&&this.read()?.clientRequestId===record.clientRequestId){this.storage.removeItem(this.key());return null;}
        throw error;
      }
    }
    record.view=await this.api.reconcile(record.prepared.intentId,record.token);
    const latest=this.read();if(latest?.clientRequestId===record.clientRequestId&&terminal(latest.view)&&!terminal(record.view))return latest.view!;
    if(record.view.status!=='PREPARED') delete record.signedXdr;
    this.save(record);
    if(record.view.status!=='PREPARED'&&this.signatureWait?.intentId===record.prepared.intentId)this.signatureWait.controller.abort(new Error(record.view.status==='EXPIRED'?'Prepared transaction expired. Check its status before continuing.':'Transaction state changed. Check its status before continuing.'));
    return record.view;
  }
}
