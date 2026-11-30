'use client';
import {useState,useEffect,useRef,useCallback,useId} from 'react';
import {useAuth} from '../auth/auth-provider';
import {limitPrivateOperation,type PrivateOperation} from '../../services/private-operation';
import {readReceipt,downloadReceipt,type ReceiptFile} from '../../services/expenses-api';

function ReceiptPreview({file,operation,onClose,onDownload,busy,error}:{file:ReceiptFile;operation:PrivateOperation;onClose:()=>void;onDownload:()=>void;busy:boolean;error:string|null}){
 const dialog=useRef<HTMLDialogElement>(null),title=useId();
 const [url,setUrl]=useState<string|null>(null);
 useEffect(()=>{
  if(operation.signal.aborted){onClose();return;}
  const source=URL.createObjectURL(file.blob);
  // Synchronize a browser-owned Blob URL; release it on close or identity change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  setUrl(source);dialog.current?.showModal();
  operation.signal.addEventListener('abort',onClose,{once:true});
  return()=>{operation.signal.removeEventListener('abort',onClose);URL.revokeObjectURL(source);};
 },[file,operation,onClose]);
 return <dialog ref={dialog} className="receipt-dialog" aria-label="Xem hóa đơn" aria-labelledby={title} onCancel={onClose} onClose={onClose}>
  <header className="receipt-dialog-header"><div><h2 id={title}>Xem hóa đơn</h2><p>{file.receipt.fileName}</p></div><button className="tp-button secondary" type="button" onClick={onClose} aria-label="Đóng hóa đơn" autoFocus>Đóng</button></header>
  <div className="receipt-preview-media">{!url?<p role="status">Đang mở hóa đơn…</p>:file.receipt.mimeType==='application/pdf'?<iframe src={url+'#view=FitH'} title={'Hóa đơn PDF: '+file.receipt.fileName} referrerPolicy="no-referrer"/>:
   // The authenticated Blob URL is local and temporary, not a Next image asset.
   // eslint-disable-next-line @next/next/no-img-element
   <img src={url} alt={'Hóa đơn: '+file.receipt.fileName}/>}</div>
  <footer className="receipt-dialog-footer"><button className="tp-button primary" type="button" aria-label="Tải tệp hóa đơn" disabled={busy} onClick={onDownload}>{busy?'Đang tải tệp…':'Tải tệp'}</button>{error&&<p className="tp-error" role="alert">{error}</p>}{file.receipt.mimeType==='application/pdf'&&<p>Trình duyệt cần hỗ trợ xem PDF. Bạn có thể tải tệp để mở bằng ứng dụng PDF.</p>}</footer>
 </dialog>;
}

export function ReceiptButton({tripId,expenseId}:{tripId:string;expenseId:string}){
 const auth=useAuth(),abort=useRef<AbortController|null>(null);
 const [busy,setBusy]=useState<'preview'|'download'|null>(null),[error,setError]=useState<string|null>(null),[preview,setPreview]=useState<{file:ReceiptFile;operation:PrivateOperation}|null>(null);
 useEffect(()=>()=>abort.current?.abort(),[]);
 const close=useCallback(()=>{abort.current?.abort();setPreview(null);},[]);
 async function open(mode:'preview'|'download'){
  if(busy)return;
  const controller=new AbortController();abort.current=controller;setBusy(mode);setError(null);
  try{
   const operation=limitPrivateOperation(auth.operation(),controller.signal);
   if(mode==='preview'){const file=await readReceipt(tripId,expenseId,operation);await operation.assertCurrent();setPreview({file,operation});}
   else await downloadReceipt(tripId,expenseId,preview?limitPrivateOperation(operation,preview.operation.signal):operation);
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Không mở được hóa đơn');}
  finally{if(abort.current===controller)setBusy(null);}
 }
 return <div className="receipt-actions"><div className="receipt-action-buttons"><button className="text-link" type="button" disabled={!!busy} onClick={()=>void open('preview')}>{busy==='preview'?'Đang mở hóa đơn…':'Xem hóa đơn'}</button><button className="text-link" type="button" disabled={!!busy} onClick={()=>void open('download')}>{busy==='download'?'Đang tải tệp…':'Tải tệp'}</button></div>{error&&!preview&&<p className="tp-error" role="alert">{error}</p>}{preview&&<ReceiptPreview file={preview.file} operation={preview.operation} onClose={close} busy={busy==='download'} error={error} onDownload={()=>void open('download')}/>}</div>;
}
