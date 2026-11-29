import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {validateReceiptDeclaration,validateReceiptBytes,signDownload,verifyDownload} from './receipt-policy';
const body=Buffer.from('%PDF-1.7\nDemo receipt\n%%EOF'),declaration={fileName:'Hóa đơn.pdf',mimeType:'application/pdf',size:body.length,sha256:createHash('sha256').update(body).digest('hex')};
describe('private receipt validation and short-lived grants',()=>{
 it('accepts a bounded declared file only when actual type, size and checksum match',()=>{expect(validateReceiptDeclaration(declaration)).toEqual(declaration);expect(()=>validateReceiptBytes(body,declaration)).not.toThrow();});
 it('rejects arbitrary object keys, oversized declarations, unsupported types and mismatched content',()=>{
  for(const d of [{...declaration,objectKey:'other-trip/secret'},{...declaration,size:10485761},{...declaration,mimeType:'text/html'},{...declaration,fileName:'../invoice.pdf'},{...declaration,fileName:'evil\r\n.pdf'}])expect(()=>validateReceiptDeclaration(d)).toThrow();
  for(const d of [{...declaration,size:body.length+1},{...declaration,sha256:'ab'.repeat(32)},{...declaration,mimeType:'image/png'}])expect(()=>validateReceiptBytes(body,d)).toThrow();
 });
 it('binds download grants to file, authenticated user and five-minute expiry',()=>{
  const secret='a'.repeat(64),token=signDownload(secret,'file-A','user-A',1000);expect(()=>verifyDownload(secret,token,'file-A','user-A',2000)).not.toThrow();
  for(const args of [[secret,token,'file-B','user-A',2000],[secret,token,'file-A','user-B',2000],[secret,token,'file-A','user-A',301000],[secret,token+'x','file-A','user-A',2000]] as const)expect(()=>verifyDownload(args[0],args[1],args[2],args[3],args[4])).toThrow();
 });
});
