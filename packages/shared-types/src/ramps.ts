import type {FxQuoteView} from './fx';
import type {TxStatus} from './transactions';
export type RampStatus='AWAITING_OPERATOR'|'PROCESSING'|'AWAITING_SIGNATURE'|'USDC_PENDING'|'USDC_UNKNOWN'|'CANCEL_REQUESTED'|'PAYOUT_PENDING'|'PAYOUT_RETRY'|'CASH_READY'|'COMPLETED'|'FAILED'|'CANCELLED';
export type RampChannel='BANK'|'MONEYGRAM';
export interface RampView {id:string;direction:'DEPOSIT'|'WITHDRAW';channel:RampChannel;status:RampStatus;quote:FxQuoteView;reserveAddress?:string;transfer?:{txHash:string;status:TxStatus;ledger?:string};cashReference?:string;errorCode?:string;canCancel:boolean;canReconcile:boolean;createdAt:string;updatedAt:string;simulation:true}
