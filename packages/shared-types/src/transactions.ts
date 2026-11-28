export type TxStatus = 'PREPARED' | 'SUBMITTED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'UNKNOWN' | 'EXPIRED';
export interface PreparedTransaction { intentId: string; unsignedXdr: string; networkPassphrase: string; expiresAt: string }
export interface TransactionView { intentId: string; txHash: string | null; status: TxStatus; errorCode: string | null }
export type ChainAction =
  | { action:'ADD_TRUSTLINE'; input:Record<string,never> }
  | { action:'DEMO_TRANSFER'; input:{recipient:string;amountAtomic:string} };
export interface PrepareIntentInput { actor:string; clientRequestId:string; action:ChainAction }
export interface DemoNetworkView { ready:boolean; networkPassphrase:string; assetCode:'DEMOUSD'; issuer:string|null; sacId:string|null; merchantAddress:string|null }
export interface WalletBalanceView { address:string; funded:boolean; trustline:boolean; xlmBalance:string; demoUsdBalance:string }
