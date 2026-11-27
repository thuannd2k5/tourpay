export type AtomicAmount = string & { readonly __atomicAmount: unique symbol };
export interface Allocation { memberAddress: string; amountAtomic: AtomicAmount }
