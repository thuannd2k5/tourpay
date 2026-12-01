export type SettlementId = string;
export interface SettlementEntry { memberAddress: string; contributionAtomic: string; expenseAtomic: string; reimbursedAtomic: string; netAtomic: string; debtPaidAtomic: string; refundPaidAtomic: string }

export interface SettlementView {id:string;fundId:string;token:string;createdAt:string;balanceAtStartAtomic:string;totalDebtAtomic:string;totalRefundAtomic:string;confirmationAddresses:string[];entries:SettlementEntry[];closedAt:string|null}
export interface SettlementContext {contractId:string;fund:import('./funds').FundDetail;settlement:SettlementView|null;openRequestIds:string[];chainTimestamp:string;history:import('./funds').FundEventView[];refundReceipts:Array<{memberAddress:string;txHash:string}>}
export type SettlementAction = {action:'START_SETTLEMENT'|'CLOSE_FUND';input:import('./transactions').FundActionInput}|{action:'CONFIRM_SETTLEMENT'|'CLAIM_REFUND';input:import('./transactions').FundActionInput&{settlementId:string}}|{action:'PAY_SETTLEMENT_DEBT';input:import('./transactions').FundActionInput&{settlementId:string;amountAtomic:string}};
export function isSettlementAction(action:{action:string}):action is SettlementAction{return ['START_SETTLEMENT','CONFIRM_SETTLEMENT','PAY_SETTLEMENT_DEBT','CLAIM_REFUND','CLOSE_FUND'].includes(action.action);}
