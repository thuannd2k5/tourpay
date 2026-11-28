import type { FundState } from './funds';
export interface SessionView {userId:string;address:string;displayName:string|null;expiresAt:string}
export interface TripInput {name:string;description?:string;destination?:string;startDate?:string;endDate?:string;suggestedContribution?:string}
export interface TripMemberView {address:string;displayName:string|null;accepted:boolean;role:'OWNER'|'MEMBER'}
export interface TripView {id:string;name:string;description:string|null;destination:string|null;startDate:string|null;endDate:string|null;state:FundState;ownerAddress:string;proposedFundId:string;fundId:string|null;contractId:string|null;suggestedContributionAtomic:string|null;members:TripMemberView[]}
