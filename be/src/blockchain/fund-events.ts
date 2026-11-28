import {scValToNative,type rpc} from '@stellar/stellar-sdk';
export function decodeFundEvent(event:rpc.Api.EventResponse,contractId:string):{eventIndex:number;txHash:string;ledger:bigint;payload:Record<string,string|null>}{
  const index=event.id.match(/^\d+-(\d+)$/)?.[1],topic=event.topic.map(scValToNative),data=scValToNative(event.value) as Record<string,unknown>;
  if(event.contractId?.contractId()!==contractId||event.type!=='contract'||event.inSuccessfulContractCall===false||!index||!Number.isSafeInteger(Number(index))||Number(index)>2147483647||!/^[a-f0-9]{64}$/.test(event.txHash)||!Number.isSafeInteger(event.ledger)||event.ledger<=0||topic.length!==2||!['fund_created','member_invited','member_accepted','fund_activated','contribution'].includes(topic[0])||typeof topic[1]!=='bigint'||topic[1]<0n||topic[1]>18446744073709551615n||!data||typeof data!=='object')throw new Error('Unverified fund event');
  const actor=data.actor??data.owner;
  if(typeof actor!=='string'||(topic[0]==='contribution'&&(typeof data.amount!=='bigint'||data.amount<=0n||data.amount%100000n!==0n)))throw new Error('Invalid event payload');
  return {eventIndex:Number(index),txHash:event.txHash,ledger:BigInt(event.ledger),payload:{contractId,fundId:topic[1].toString(),kind:topic[0],actor,member:typeof data.member==='string'?data.member:null,amountAtomic:typeof data.amount==='bigint'?data.amount.toString():null}};
}
