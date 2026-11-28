export type SettlementId = string;
export interface SettlementEntry { memberAddress: string; contributionAtomic: string; expenseAtomic: string; netAtomic: string; debtPaidAtomic: string; refundPaidAtomic: string }
