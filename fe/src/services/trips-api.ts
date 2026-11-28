import type { TripInput,TripView } from '@tourpay/shared-types';
import { apiRequest } from './api-client';
export const tripsApi={
  list:()=>apiRequest<TripView[]>('/v1/trips'),
  get:(id:string)=>apiRequest<TripView>(`/v1/trips/${encodeURIComponent(id)}`),
  create:(input:TripInput)=>apiRequest<TripView>('/v1/trips',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
  update:(id:string,input:TripInput)=>apiRequest<TripView>(`/v1/trips/${encodeURIComponent(id)}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}),
};
