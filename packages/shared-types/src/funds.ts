export type FundId = string;
export type FundState = 'DRAFT' | 'ACTIVE' | 'SETTLING' | 'CLOSED';
export interface FundView { id: FundId; state: FundState; memberAddresses: string[]; balanceAtomic: string; reservedAtomic: string }
export interface FundDetail extends FundView {assetCode?:import('./assets').AssetCode;ownerAddress:string;invitedAddresses:string[];contributions:Array<{address:string;amountAtomic:string}>;ledger:string;expenses?:Array<{address:string;amountAtomic:string}>;spentAtomic?:string;availableAtomic?:string;outstandingAtomic?:string;reimbursements?: Array<{address:string;amountAtomic:string}>; settlementDepositsAtomic?:string;settlementRefundsAtomic?:string}
export interface FundEventView {txHash:string;ledger:string;kind:string;actor:string|null;amountAtomic:string|null}
export interface FundContext {contractId:string;assetCode?:import('./assets').AssetCode;fund:FundDetail|null;history:FundEventView[];supportsSpending?:boolean;contractVersion?:number;currentContractId?:string}
