import {TripShell} from '../../../features/trips/trip-shell';
import {QrPaymentClient} from '../../../features/qr/qr-payment-flow';
export default async function Page({searchParams}:{searchParams:Promise<{tripId?:string;qr?:string}>}){
 const query=await searchParams;
 return <TripShell><QrPaymentClient screen="order" initialTrip={typeof query.tripId==='string'?query.tripId:undefined} initialQr={typeof query.qr==='string'?query.qr:undefined}/></TripShell>;
}
