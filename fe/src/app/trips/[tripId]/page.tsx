import { TripShell } from '../../../features/trips/trip-shell';
import { TripDetail } from '../../../features/trips/trips-client';
export default async function Page({params}:{params:Promise<{tripId:string}>}){const {tripId}=await params;return <TripShell><TripDetail id={tripId}/></TripShell>;}
