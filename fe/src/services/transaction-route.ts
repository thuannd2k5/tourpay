import type {ChainAction} from '@tourpay/shared-types';
export function transactionRoute(action:ChainAction):string {
  if(!('tripId' in action.input))return '/';
  const trip=`/trips/${encodeURIComponent(action.input.tripId)}`;
  if(action.action==='CREATE_REIMBURSEMENT_REQUEST')return `${trip}/expenses`;
  return action.action.endsWith('_REQUEST')?`${trip}/requests`:trip;
}
