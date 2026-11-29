import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
export interface ReceiptDeclaration {fileName:string;mimeType:string;size:number;sha256:string}
const extensions:Record<string,RegExp>={'image/jpeg':/\.jpe?g$/i,'image/png':/\.png$/i,'application/pdf':/\.pdf$/i};
export function validateReceiptDeclaration(value:unknown):ReceiptDeclaration{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Thông tin tệp không hợp lệ');const d=value as Record<string,unknown>;
 if(Object.keys(d).length!==4||Object.keys(d).some(k=>!['fileName','mimeType','size','sha256'].includes(k))||typeof d.fileName!=='string'||d.fileName.length<1||d.fileName.length>140||/[\\/]/.test(d.fileName)||Array.from(d.fileName).some(ch=>ch.charCodeAt(0)<32)||typeof d.mimeType!=='string'||!extensions[d.mimeType]?.test(d.fileName)||!Number.isInteger(d.size)||Number(d.size)<1||Number(d.size)>10485760||typeof d.sha256!=='string'||!/^[a-f0-9]{64}$/.test(d.sha256)||/^0+$/.test(d.sha256))throw new Error('Chỉ nhận JPEG, PNG, PDF tối đa 10 MB');
 return {fileName:d.fileName,mimeType:d.mimeType,size:Number(d.size),sha256:d.sha256};
}
export function validateReceiptBytes(body:Buffer,d:ReceiptDeclaration):void{
 const magic=d.mimeType==='application/pdf'?body.subarray(0,5).equals(Buffer.from('%PDF-')):d.mimeType==='image/png'?body.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):d.mimeType==='image/jpeg'?body.subarray(0,3).equals(Buffer.from([255,216,255])):false;
 if(!Buffer.isBuffer(body)||body.length!==d.size||body.length>10485760||!magic||createHash('sha256').update(body).digest('hex')!==d.sha256)throw new Error('Nội dung tệp không khớp loại, kích thước hoặc mã kiểm tra');
}
export function signDownload(secret:string,upload:string,user:string,now=Date.now()):string{
 if(secret.length<32)throw new Error('Storage ticket secret not configured');const data=Buffer.from(JSON.stringify({upload,user,expiresAt:now+300000,nonce:randomBytes(12).toString('hex')})).toString('base64url');return data+'.'+createHmac('sha256',secret).update(data).digest('hex');
}
export function verifyDownload(secret:string,ticket:string,upload:string,user:string,now=Date.now()):void{
 if(secret.length<32||ticket.length>1500)throw new Error('Invalid receipt grant');const [data,signature,...rest]=ticket.split('.');if(!data||!signature||rest.length||!/^[a-f0-9]{64}$/.test(signature)||!timingSafeEqual(Buffer.from(signature,'hex'),createHmac('sha256',secret).update(data).digest()))throw new Error('Invalid receipt grant');
 const payload=JSON.parse(Buffer.from(data,'base64url').toString()) as {upload:string;user:string;expiresAt:number};if(payload.upload!==upload||payload.user!==user||!Number.isSafeInteger(payload.expiresAt)||payload.expiresAt<=now||payload.expiresAt>now+300000)throw new Error('Receipt grant expired or wrong scope');
}
