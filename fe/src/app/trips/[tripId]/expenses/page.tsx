import {TripShell} from '../../../../features/trips/trip-shell';
import {ExpensesClient} from '../../../../features/expenses/expenses-client';
export default async function Page({params}:{params:Promise<{tripId:string}>}){const {tripId}=await params;return <TripShell><ExpensesClient tripId={tripId}/></TripShell>;}
