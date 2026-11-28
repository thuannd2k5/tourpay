import {TripShell} from '../../../../features/trips/trip-shell';
import {RequestsClient} from '../../../../features/requests/requests-client';
export default async function Page({params}:{params:Promise<{tripId:string}>}){const {tripId}=await params;return <TripShell><RequestsClient tripId={tripId}/></TripShell>;}
