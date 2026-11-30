import {StrKey} from '@stellar/stellar-sdk';
export interface OrderReferenceV1 {v:1;network:'testnet';contractId:string;merchantAddress:string;orderId:string}
export function validOrderId(id:unknown):id is string{return typeof id==='string'&&/^[A-Z0-9][A-Z0-9_-]{0,31}$/.test(id);}
export function parseOrderQr(raw:unknown,expectedContract?:string):OrderReferenceV1 {
 if(typeof raw!=='string'||raw.length>512)throw Error('Mã QR không hợp lệ');let value:unknown;try{value=JSON.parse(raw);}catch{throw Error('Chỉ dùng QR đơn hàng TourPay');}
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Mã QR không hợp lệ');const r=value as Record<string,unknown>;
 if(Object.keys(r).length!==5||Object.keys(r).some(k=>!['v','network','contractId','merchantAddress','orderId'].includes(k))||r.v!==1||r.network!=='testnet'||typeof r.contractId!=='string'||!StrKey.isValidContract(r.contractId)||typeof r.merchantAddress!=='string'||!StrKey.isValidEd25519PublicKey(r.merchantAddress)||!validOrderId(r.orderId)||(expectedContract&&r.contractId!==expectedContract))throw Error('QR sai phiên bản, mạng, contract hoặc mã đơn');
 return {v:1,network:'testnet',contractId:r.contractId,merchantAddress:r.merchantAddress,orderId:r.orderId};
}
export function serializeOrderQr(ref:OrderReferenceV1):string{return JSON.stringify(parseOrderQr(JSON.stringify(ref)));}
