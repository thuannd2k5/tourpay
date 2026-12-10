import type {FiatAccountView,FiatCurrency,FxQuoteView,RampChannel,RampView,SimulationConfigView} from '@tourpay/shared-types';import {walletRequest} from './private-request';import type {PrivateOperation} from './private-operation';
export const readRampConfig=(address:string,signal?:AbortSignal)=>walletRequest<SimulationConfigView>(address,'/v1/ramps/config',{signal});
export const readSimulatedAccounts=(address:string,signal?:AbortSignal)=>walletRequest<FiatAccountView[]>(address,'/v1/simulated-money/accounts',{signal});
export const readRamps=(address:string,signal?:AbortSignal)=>walletRequest<RampView[]>(address,'/v1/ramps',{signal});
export const readRamp=(address:string,id:string,signal?:AbortSignal)=>walletRequest<RampView>(address,'/v1/ramps/'+encodeURIComponent(id),{signal});
async function mutate<T>(address:string,path:string,body:unknown,operation:PrivateOperation){const signal=AbortSignal.any([operation.signal,AbortSignal.timeout(20000)]);await operation.assertCurrent();signal.throwIfAborted();const response=await walletRequest<T>(address,path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});signal.throwIfAborted();await operation.assertCurrent();return response;}
export const depositQuote=(address:string,currency:FiatCurrency,localMinor:string,clientRequestId:string,operation:PrivateOperation)=>mutate<FxQuoteView>(address,'/v1/fx/quotes',{purpose:'DEPOSIT',currency,localMinor,clientRequestId},operation);
export const createDeposit=(address:string,quoteId:string,channel:RampChannel,clientRequestId:string,operation:PrivateOperation)=>mutate<RampView>(address,'/v1/ramps',{quoteId,channel,clientRequestId},operation);
export const cancelRamp=(address:string,id:string,operation:PrivateOperation)=>mutate<RampView>(address,`/v1/ramps/${encodeURIComponent(id)}/cancel`,{},operation);
export const reconcileRamp=(address:string,id:string,operation:PrivateOperation)=>mutate<RampView>(address,`/v1/ramps/${encodeURIComponent(id)}/reconcile`,{},operation);

export const readRampByClientRequest=(address:string,id:string,signal?:AbortSignal)=>walletRequest<RampView>(address,'/v1/ramps/by-client-request/'+encodeURIComponent(id),{signal});

export const withdrawalQuote=(address:string,currency:FiatCurrency,usdcAtomic:string,clientRequestId:string,operation:PrivateOperation)=>mutate<FxQuoteView>(address,'/v1/fx/quotes',{purpose:'WITHDRAW',currency,usdcAtomic,clientRequestId},operation);
export const claimDemoCash=(address:string,id:string,operation:PrivateOperation)=>mutate<RampView>(address,'/v1/ramps/'+encodeURIComponent(id)+'/claim-cash',{},operation);
