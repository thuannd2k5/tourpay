import type { SessionView } from '@tourpay/shared-types';
import { apiRequest,ApiError } from './api-client';
import type { AuthApi } from './auth-flow';
const post=(body:unknown):RequestInit=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
export const authApi:AuthApi={
  challenge:address=>apiRequest('/v1/auth/challenge',post({address})),
  verify:input=>apiRequest<SessionView>('/v1/auth/verify',post(input)),
  current:async()=>{try{return await apiRequest<SessionView>('/v1/auth/session');}catch(error){if(error instanceof ApiError&&error.status===401)return null;throw error;}},
  logout:async()=>{await apiRequest('/v1/auth/logout',post({}));},
};
