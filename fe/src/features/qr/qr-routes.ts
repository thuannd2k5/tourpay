import {serializeOrderQr,type OrderReferenceV1} from '@tourpay/validators';
/** Public order identity only. Payment amounts and permissions are always read again. */
export function qrConfirmationRoute(reference?:OrderReferenceV1,tripId?:string):string {
 const query=new URLSearchParams();
 if(reference)query.set('qr',serializeOrderQr(reference));
 if(tripId)query.set('tripId',tripId);
 return '/pay/confirm'+(query.size?'?'+query.toString():'');
}
