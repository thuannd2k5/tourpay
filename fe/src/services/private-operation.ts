export interface PrivateOperation {signal:AbortSignal;assertCurrent:()=>void|Promise<void>}
export class PrivateOperationScope {
 private identity:unknown=null;private expiresAt=0;private controller=new AbortController();
 update(identity:unknown,expiresAt:number){if(identity===this.identity)return;this.controller.abort();this.controller=new AbortController();this.identity=identity;this.expiresAt=expiresAt;}
 activate(){if(this.controller.signal.aborted)this.controller=new AbortController();}
 invalidate(){this.controller.abort();}
 capture(check?:()=>Promise<void>):PrivateOperation {
  const controller=this.controller,identity=this.identity;
  const assert=()=>{if(!identity||identity!==this.identity||controller.signal.aborted||Date.now()>=this.expiresAt)throw Error('Phiên hoặc ví đã thay đổi. Mở lại thao tác bằng ví hiện tại.');};assert();
  return {signal:controller.signal,assertCurrent:async()=>{assert();await check?.();assert();}};
 }
}
export function limitPrivateOperation(operation:PrivateOperation,signal:AbortSignal):PrivateOperation{return {signal:AbortSignal.any([operation.signal,signal]),assertCurrent:async()=>{signal.throwIfAborted();await operation.assertCurrent();signal.throwIfAborted();}};}
