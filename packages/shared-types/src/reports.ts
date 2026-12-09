import type {FundDetail} from './funds';
export type HistoryKind='CONTRIBUTION'|'PAYMENT'|'APPROVAL'|'REQUEST'|'MEMBERSHIP'|'SETTLEMENT';
export interface HistoryEntry {id:string;txHash:string;ledger:string;kind:string;actor:string|null;member:string|null;recipient:string|null;amountAtomic:string|null;requestId:string|null;settlementId:string|null;version:string|null;observedAt:string|null;fx?:import('./fx').FxMetadataResult}
export interface HistoryPage {assetCode?:import('./assets').AssetCode;items:HistoryEntry[];nextCursor:string|null;sync:SyncView}
export interface SyncView {fundLedger?:string;indexedThroughLedger:string|null;gapStartLedger:string|null;gapEndLedger:string|null;partial:boolean}
export interface ReportView {originalTotalsByCurrency?:Partial<Record<import('./currencies').FiatCurrency,string>>;originals?:{complete:boolean;unverifiedCount:number};contractId:string;fund:FundDetail;totals:{contributedAtomic:string;costAtomic:string;paidOutAtomic:string;outstandingAtomic:string;settlementDepositsAtomic:string;settlementRefundsAtomic:string};members:Array<{address:string;contributionAtomic:string;costAtomic:string;netAtomic:string}>;reconciliation:{actualAtomic:string;accountedAtomic:string;surplusAtomic:string;ledger:string};sync:SyncView}
export interface ProfileView {address:string;displayName:string|null;notificationsEnabled:boolean;onboardingComplete:boolean}
export interface NotificationView {id:string;tripId:string;tripName:string;kind:string;txHash:string;ledger:string;amountAtomic:string|null;readAt:string|null;href:string}
export interface NotificationPage {enabled:boolean;items:NotificationView[];unread:number;nextCursor:string|null}
