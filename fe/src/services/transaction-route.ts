import {isSettlementAction} from '@tourpay/shared-types';
import type {ChainAction} from '@tourpay/shared-types';
export function transactionRoute(action:ChainAction):string {
  if(isSettlementAction(action))return '/trips/'+action.input.tripId+'/settlement';
  if(action.action==='RAMP_WITHDRAW')return '/wallet/ramps/'+encodeURIComponent(action.input.rampId);
  if(action.action==='CREATE_ORDER')return '/merchant';
  if(action.action==='CREATE_QR_REQUEST')return '/pay/scan';
  if(!('tripId' in action.input))return '/';
  const trip=`/trips/${encodeURIComponent(action.input.tripId)}`;
  if(action.action==='CREATE_REIMBURSEMENT_REQUEST')return `${trip}/expenses`;
  return action.action.endsWith('_REQUEST')?`${trip}/requests`:trip;
}
