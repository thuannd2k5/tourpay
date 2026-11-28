export type TxStatus = 'PREPARED' | 'SUBMITTED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'UNKNOWN' | 'EXPIRED';
export interface PreparedTransaction { intentId: string; unsignedXdr: string; networkPassphrase: string; expiresAt: string }
export interface TransactionView { intentId: string; txHash: string | null; status: TxStatus; errorCode: string | null }
export interface FundActionInput {tripId:string;fundId:string;contractId:string}
export type FundAction =
  | {action:'CREATE_FUND'|'ACCEPT_INVITE'|'ACTIVATE_FUND';input:FundActionInput}
  | {action:'INVITE_MEMBER';input:FundActionInput&{member:string}}
  | {action:'CONTRIBUTE';input:FundActionInput&{amountAtomic:string}};
export type ChainAction = FundAction
  | { action:'ADD_TRUSTLINE'; input:Record<string,never> }
  | { action:'DEMO_TRANSFER'; input:{recipient:string;amountAtomic:string} };
export interface PrepareIntentInput { actor:string; clientRequestId:string; action:ChainAction }
export interface DemoNetworkView { ready:boolean; networkPassphrase:string; assetCode:'DEMOUSD'; issuer:string|null; sacId:string|null; merchantAddress:string|null }
export interface WalletBalanceView { address:string; funded:boolean; trustline:boolean; xlmBalance:string; demoUsdBalance:string }
