'use client';
import {apiRequest,ApiError} from './api-client';
import type {PrivateOperation} from './private-operation';
import {currentApiBaseUrl} from './api-origin';
import type {ReceiptView,UploadGrant,DownloadGrant} from '@tourpay/shared-types';
export async function uploadReceipt(tripId:string,file:File,operation:PrivateOperation):Promise<ReceiptView>{
 if(!['image/jpeg','image/png','application/pdf'].includes(file.type)||file.size<1||file.size>10485760)throw new Error('Chọn JPEG, PNG hoặc PDF tối đa 10 MB');
 await operation.assertCurrent();const bytes=await file.arrayBuffer();await operation.assertCurrent();const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 await operation.assertCurrent();const grant=await apiRequest<UploadGrant>(`/v1/trips/${tripId}/uploads/presign`,{signal:AbortSignal.any([operation.signal,AbortSignal.timeout(25000)]),method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fileName:file.name,mimeType:file.type,size:file.size,sha256})});
 await operation.assertCurrent();if(grant.receipt)return grant.receipt;
 const result=await apiRequest<ReceiptView>(grant.uploadUrl,{signal:AbortSignal.any([operation.signal,AbortSignal.timeout(25000)]),method:'PUT',headers:{'Content-Type':file.type,'X-Upload-Token':grant.token},body:file});await operation.assertCurrent();return result;
}
export async function registerExpense(tripId:string,uploadId:string,expenseId:string,operation:PrivateOperation){await operation.assertCurrent();const result=await apiRequest<{expenseId:string;proofHash:string}>('/v1/trips/'+tripId+'/expenses',{signal:AbortSignal.any([operation.signal,AbortSignal.timeout(20000)]),method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expenseId,uploadId})});await operation.assertCurrent();return result;}
export interface ReceiptFile {receipt:ReceiptView;blob:Blob}
export async function readReceipt(tripId:string,expenseId:string,operation:PrivateOperation):Promise<ReceiptFile>{
 await operation.assertCurrent();const signal=AbortSignal.any([operation.signal,AbortSignal.timeout(25000)]);
 const receipt=await apiRequest<ReceiptView>('/v1/trips/'+tripId+'/expenses/'+expenseId+'/receipt',{signal});await operation.assertCurrent();
 const grant=await apiRequest<DownloadGrant>('/v1/uploads/'+receipt.id+'/download',{method:'POST',signal});await operation.assertCurrent();
 const response=await fetch(currentApiBaseUrl()+grant.downloadUrl,{headers:{'X-Upload-Token':grant.token,'X-TourPay-Origin':location.origin},credentials:'include',cache:'no-store',signal});await operation.assertCurrent();
 if(!response.ok)throw new ApiError('Không tải được hóa đơn. Hãy mở lại để lấy quyền tải mới.',response.status);
 const blob=await response.blob();await operation.assertCurrent();
 if(!['image/jpeg','image/png','application/pdf'].includes(receipt.mimeType))throw new Error('Loại hóa đơn không được hỗ trợ');
 return {receipt,blob:new Blob([blob],{type:receipt.mimeType})};
}
export async function downloadReceipt(tripId:string,expenseId:string,operation:PrivateOperation){
 const {receipt,blob}=await readReceipt(tripId,expenseId,operation);await operation.assertCurrent();
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=receipt.fileName;
 document.body.append(a);a.click();a.remove();
 const release=()=>{URL.revokeObjectURL(url);operation.signal.removeEventListener('abort',release);};
 operation.signal.addEventListener('abort',release,{once:true});setTimeout(release,60000);
}
