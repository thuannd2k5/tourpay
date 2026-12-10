export type PayoutScenario='SUCCESS'|'DELAY_PAYOUT';
/** No external provider, bank details, callbacks, or USDC send. */
export class SimulatedProvider {
 advance(channel:string,scenario:PayoutScenario):'COMPLETED'|'CASH_READY'|'PAYOUT_RETRY'{
  if(scenario==='DELAY_PAYOUT')return 'PAYOUT_RETRY';
  return channel==='MONEYGRAM'?'CASH_READY':'COMPLETED';
 }
}
