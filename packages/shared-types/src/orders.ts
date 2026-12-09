export interface OrderView {fx?:import('./fx').FxMetadataResult;merchantAddress:string;orderId:string;token:string;amountAtomic:string;createdAt:string;expiresAt:string;paidAt:string|null;paidFundId:string|null;paidRequestId:string|null;txHash?:string|null}
export interface OrderContext {contractId:string;order:OrderView|null;chainTimestamp:string;ledger:string}
export interface OrderConfig {supportsFx?:boolean;contractId:string;token:string;network:'testnet'}
export type MerchantAction={action:'CREATE_ORDER';input:{contractId:string;orderId:string;amountAtomic:string;recipient:string}};
