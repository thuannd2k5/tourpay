import type { ChainAction, PreparedTransaction, TransactionView } from '@tourpay/shared-types';
export interface IntentApi {
  prepare(actor:string,clientRequestId:string,action:ChainAction,token:string):Promise<PreparedTransaction>;
  submit(id:string,signedXdr:string,token:string):Promise<TransactionView>;
  reconcile(id:string,token:string):Promise<TransactionView>;
}
interface StoredIntent {clientRequestId:string;token:string;action:ChainAction;prepared?:PreparedTransaction;signedXdr?:string;view?:TransactionView}
const terminal=(view?:TransactionView)=>!!view && ['SUCCESS','FAILED','EXPIRED'].includes(view.status);
export class TransactionFlow {
  constructor(private api:IntentApi,private storage:Storage,private actor:string,private assertCurrent:()=>Promise<void>,private reuseSignedXdr=true) {}
  private key() {return `tourpay:testnet:intent:${this.actor}`;}
  private read():StoredIntent|null {const value=this.storage.getItem(this.key());return value ? JSON.parse(value) as StoredIntent : null;}
  private save(record:StoredIntent,replace=false) {
    const current=this.read();
    if(current && current.clientRequestId!==record.clientRequestId && !replace) return;
    this.storage.setItem(this.key(),JSON.stringify(record));
  }
  pendingAction():ChainAction|null {const record=this.read();return record && !terminal(record.view) ? record.action : null;}
  currentAction():ChainAction|null {return this.read()?.action??null;}
  async run(action:ChainAction,sign:(xdr:string,network:string)=>Promise<string>):Promise<TransactionView> {
    if(typeof navigator!=='undefined' && navigator.locks) return navigator.locks.request(this.key(),{mode:'exclusive',ifAvailable:true},lock=>{
      if(!lock) throw new Error('An unfinished transaction is being handled in another tab');
      return this.execute(action,sign);
    });
    return this.execute(action,sign);
  }
  private async execute(action:ChainAction,sign:(xdr:string,network:string)=>Promise<string>):Promise<TransactionView> {
    await this.assertCurrent();
    let record=this.read();
    if(record && !this.reuseSignedXdr && record.signedXdr) {delete record.signedXdr;this.save(record);}
    if(record && !terminal(record.view) && JSON.stringify(record.action)!==JSON.stringify(action)) throw new Error('An unfinished transaction must be reconciled first');
    if(record?.view && !terminal(record.view) && record.view.status!=='PREPARED') throw new Error('An unfinished transaction must be reconciled first');
    if(!record || terminal(record.view)) {
      record={clientRequestId:crypto.randomUUID(),token:Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join(''),action};
      this.save(record,true);
    }
    if(!record.prepared) {
      try{record.prepared=await this.api.prepare(this.actor,record.clientRequestId,record.action,record.token);this.save(record);}
      catch(error){
        // Only definitive pre-prepare validation/authorization rejections permit editing.
        // A timeout can hide a created intent and must retain the original key.
        if(error&&typeof error==='object'&&'status' in error&&[400,403,404,409,422].includes(Number(error.status))&&this.read()?.clientRequestId===record.clientRequestId)this.storage.removeItem(this.key());
        throw error;
      }
    }
    await this.assertCurrent();
    let signedXdr=record.signedXdr;
    if(!signedXdr) {signedXdr=await sign(record.prepared.unsignedXdr,record.prepared.networkPassphrase);if(this.reuseSignedXdr) {record.signedXdr=signedXdr;this.save(record);}}
    await this.assertCurrent();
    record.view=await this.api.submit(record.prepared.intentId,signedXdr,record.token);
    if(record.view.status!=='PREPARED') delete record.signedXdr;
    this.save(record);
    return record.view;
  }
  async reconcile():Promise<TransactionView|null> {
    const record=this.read();if(!record?.prepared) return null;
    record.view=await this.api.reconcile(record.prepared.intentId,record.token);
    if(record.view.status!=='PREPARED') delete record.signedXdr;
    this.save(record);return record.view;
  }
}
