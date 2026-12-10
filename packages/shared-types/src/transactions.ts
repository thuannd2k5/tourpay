export type TxStatus = 'CANCELLED' | 'PREPARED' | 'SUBMITTED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'UNKNOWN' | 'EXPIRED';
export interface PreparedTransaction { intentId: string; unsignedXdr: string; networkPassphrase: string; expiresAt: string }
export interface TransactionView { intentId: string; txHash: string | null; status: TxStatus; errorCode: string | null }
export interface FundActionInput {tripId:string;fundId:string;contractId:string}
export type FundAction =
  | {action:'CREATE_FUND'|'ACCEPT_INVITE'|'ACTIVATE_FUND';input:FundActionInput}
  | {action:'INVITE_MEMBER';input:FundActionInput&{member:string}}
  | {action:'CONTRIBUTE';input:FundActionInput&{amountAtomic:string}};
export type RequestAction =
  | {action:'CREATE_QR_REQUEST';input:FundActionInput&{requestId:string;orderRef:import('./requests').OrderRef;request:import('./requests').DirectRequestInput}}
  | {action:'CREATE_REIMBURSEMENT_REQUEST';input:FundActionInput&{requestId:string;expenseId:string;proofHash:string;request:import('./requests').DirectRequestInput}}
  | {action:'CREATE_REQUEST';input:FundActionInput&{requestId:string;request:import('./requests').DirectRequestInput}}
  | {action:'REVISE_REQUEST';input:FundActionInput&{requestId:string;expectedVersion:number;request:import('./requests').DirectRequestInput}}
  | {action:'APPROVE_REQUEST'|'CANCEL_REQUEST'|'EXPIRE_REQUEST'|'EXECUTE_REQUEST';input:FundActionInput&{requestId:string;expectedVersion:number}}
  | {action:'REJECT_REQUEST';input:FundActionInput&{requestId:string;expectedVersion:number;reason:string}};
export type TripChainAction=FundAction|RequestAction|import('./settlements').SettlementAction;
export type WithdrawalAction={action:'RAMP_WITHDRAW';input:{rampId:string;reserveAddress:string;amountAtomic:string}};
export type ChainAction = WithdrawalAction | TripChainAction | import('./orders').MerchantAction
  | { action:'ADD_TRUSTLINE'; input:Record<string,never> }
  | { action:'DEMO_TRANSFER'; input:{recipient:string;amountAtomic:string} };
export interface PrepareIntentInput { actor:string; clientRequestId:string; action:ChainAction;fxBindingId?:string }
export interface DemoNetworkView { ready:boolean; networkPassphrase:string; assetCode:import('./assets').AssetCode; issuer:string|null; sacId:string|null; merchantAddress:string|null }
export interface WalletBalanceView { address:string; funded:boolean; trustline:boolean; xlmBalance:string; assetCode?:import('./assets').AssetCode;assetBalance?:string;/** Legacy API alias for the configured asset balance. */demoUsdBalance:string }
