import type { Allocation, AtomicAmount } from './money';
export type RequestId = string;
export type RequestState = 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
export type RequestKind = 'DIRECT' | 'REIMBURSEMENT' | 'QR';
export interface OrderRef { merchantAddress: string; orderId: string }
export interface RequestInput { fundId: string; recipient: string; amountAtomic: AtomicAmount; allocations: Allocation[]; kind: RequestKind; orderRef?: OrderRef; expenseId?: string }
export interface DirectRequestInput {recipient:string;amountAtomic:string;allocations:Array<{memberAddress:string;amountAtomic:string}>;memo:string}
export interface RequestView {fx?:import('./fx').FxMetadataResult;id:string;fundId:string;creatorAddress:string;token:string;version:number;state:RequestState;input:DirectRequestInput;approvalAddresses:string[];createdAt:string;expiresAt:string;paidAt:string|null;reason:string|null;expenseId:string|null;txHash?:string|null;kind?:'DIRECT'|'REIMBURSEMENT'|'QR';orderRef?:OrderRef|null;advanceExpenseId?:string|null;advanceBooked?:boolean}
export interface RequestsContext {contractId:string;fund:import('./funds').FundDetail;requests:RequestView[];chainTimestamp:string;nextOffset:number|null}
