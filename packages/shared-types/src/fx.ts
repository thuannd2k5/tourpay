import type {FiatCurrency} from './currencies';
import type {ChainAction} from './transactions';
export interface FxPolicy {id:string;revision:string;rates:Record<FiatCurrency,{numerator:string;denominator:string}>}
export interface MoneyConversion {currency:FiatCurrency;localMinor:string;usdcAtomic:string;rounding:'UP_USDC_CENT'|'DOWN_USDC_CENT'|'DOWN_LOCAL_MINOR'}
export type FxPurpose='SPEND'|'DEPOSIT'|'WITHDRAW';
export type FxQuoteInput={clientRequestId:string}&(
  {purpose:'SPEND'|'DEPOSIT';currency:FiatCurrency;localMinor:string}|
  {purpose:'WITHDRAW';currency:FiatCurrency;usdcAtomic:string});
export interface FxQuoteView extends MoneyConversion {id:string;purpose:FxPurpose;network:'testnet';asset:'USDC';policy:FxPolicy;expiresAt:string}
export type FxScope=
 |{kind:'ORDER';network:'testnet';contractId:string;merchantAddress:string;orderId:string;version:1}
 |{kind:'REQUEST';tripId:string;network:'testnet';contractId:string;fundId:string;requestId:string;requestVersion:number;requestKind?:'QR'|'REIMBURSEMENT';orderRef?:import('./requests').OrderRef;expenseId?:string;sourceBindingId?:string;sourceDigest?:string};
export interface FxSnapshot extends MoneyConversion {quoteId:string;purpose:FxPurpose;policy:FxPolicy}
export interface FxBindingView {id:string;digest:string;scope:FxScope;snapshot:FxSnapshot;boundAction:ChainAction;contractFxHash?:string;expiresAt:string}
export type FxMetadataResult={status:'VERIFIED';snapshot:FxSnapshot;digest:string}|{status:'MISSING'|'MISMATCH'|'NONE'};
