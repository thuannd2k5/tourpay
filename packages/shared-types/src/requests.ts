import type { Allocation, AtomicAmount } from './money';
export type RequestId = string;
export type RequestState = 'PENDING' | 'APPROVED' | 'PAID' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
export type RequestKind = 'DIRECT' | 'REIMBURSEMENT' | 'QR';
export interface OrderRef { merchantAddress: string; orderId: string }
export interface RequestInput { fundId: string; recipient: string; amountAtomic: AtomicAmount; allocations: Allocation[]; kind: RequestKind; orderRef?: OrderRef; expenseId?: string }
