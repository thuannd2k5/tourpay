export type TxStatus = 'PREPARED' | 'SUBMITTED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'UNKNOWN' | 'EXPIRED';
export interface PreparedTransaction { intentId: string; unsignedXdr: string; networkPassphrase: string; expiresAt: string }
export interface TransactionView { intentId: string; txHash: string | null; status: TxStatus; errorCode: string | null }
