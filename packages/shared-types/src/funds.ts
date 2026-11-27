export type FundId = string;
export type FundState = 'DRAFT' | 'ACTIVE' | 'SETTLING' | 'CLOSED';
export interface FundView { id: FundId; state: FundState; memberAddresses: string[]; balanceAtomic: string; reservedAtomic: string }
