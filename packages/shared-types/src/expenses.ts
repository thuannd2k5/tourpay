import type {DirectRequestInput,FundDetail} from './index';
export interface ReceiptView {id:string;fileName:string;mimeType:string;size:number;sha256:string}
export interface AdvanceExpenseView {id:string;fundId:string;claimantAddress:string;input:DirectRequestInput;proofHash:string;booked:boolean;paidAt:string|null;requestId:string;requestVersion?:number;requestState?:import('./requests').RequestState;receipt?:ReceiptView|null;fx?:import('./fx').FxMetadataResult}
export interface ExpensesContext {contractId:string;fund:FundDetail;expenses:AdvanceExpenseView[];chainTimestamp:string}
export interface UploadGrant {uploadId:string;uploadUrl:string;token:string;expiresAt:string;receipt?:ReceiptView}
export interface DownloadGrant {downloadUrl:string;token:string;expiresAt:string}
