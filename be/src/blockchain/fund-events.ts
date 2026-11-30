import {validOrderId} from '@tourpay/validators';
import {scValToNative,type rpc} from '@stellar/stellar-sdk';
export function decodeFundEvent(event:rpc.Api.EventResponse,contractId:string,version=3):{eventIndex:number;txHash:string;ledger:bigint;payload:Record<string,string|null>}{
  const index=event.id.match(/^\d+-(\d+)$/)?.[1],topic=event.topic.map(scValToNative),data=scValToNative(event.value) as Record<string,unknown>;
  if(event.contractId?.contractId()!==contractId||event.type!=='contract'||event.inSuccessfulContractCall===false||!index||!Number.isSafeInteger(Number(index))||Number(index)>2147483647||!/^[a-f0-9]{64}$/.test(event.txHash)||!Number.isSafeInteger(event.ledger)||event.ledger<=0||topic.length!==2||!['fund_created','member_invited','member_accepted','fund_activated','contribution','request_changed'].includes(topic[0])||typeof topic[1]!=='bigint'||topic[1]<0n||topic[1]>18446744073709551615n||!data||typeof data!=='object')throw new Error('Unverified fund event');
  const actor=data.actor??data.owner;
  if(typeof actor!=='string'||(topic[0]==='contribution'&&(typeof data.amount!=='bigint'||data.amount<=0n||data.amount%100000n!==0n)))throw new Error('Invalid event payload');
  if(topic[0]==='request_changed'){
    const qr=version>=5&&data.order_merchant!=null;if(version>=5&&((qr&&(typeof data.order_merchant!=='string'||!validOrderId(data.order_id)||data.recipient!==data.order_merchant||data.advance_id!=null))||(!qr&&data.order_id!=null)))throw Error('Invalid QR payment event');
    const advance=version>=4?(data.advance_id??null):null;
    if(advance!==null&&(typeof advance!=='bigint'||advance<0n||advance>18446744073709551615n||typeof data.advance_booked!=='boolean'||(data.action==='paid'&&!data.advance_booked)))throw new Error('Invalid reimbursement event');
    if(typeof data.request_id!=='bigint'||data.request_id<0n||data.request_id>18446744073709551615n||!Number.isInteger(data.version)||Number(data.version)<1||typeof data.action!=='string'||!['created','revised',...(version>=4?['reopened']:[]),'approved','rejected','cancelled','expired','paid'].includes(data.action)||typeof data.recipient!=='string'||typeof data.amount!=='bigint'||data.amount<=0n||data.amount%100000n!==0n||(data.action==='paid'?data.expense_id!==(advance??data.request_id):(data.expense_id!==null&&data.expense_id!==undefined)))throw new Error('Invalid request event');
    if(!Array.isArray(data.allocations)||!data.allocations.length||data.allocations.length>10)throw new Error('Missing payment allocations');
    const seen=new Set<string>();let sum=0n;
    const allocations=data.allocations.map(a=>{if(!a||typeof a.member!=='string'||seen.has(a.member)||typeof a.amount!=='bigint'||a.amount<0n||a.amount%100000n!==0n)throw new Error('Invalid payment allocation');seen.add(a.member);sum+=a.amount;return {memberAddress:a.member,amountAtomic:a.amount.toString()};});
    if(sum!==data.amount)throw new Error('Payment allocation sum mismatch');
    return {eventIndex:Number(index),txHash:event.txHash,ledger:BigInt(event.ledger),payload:{contractId,fundId:topic[1].toString(),kind:`request_${data.action}`,actor,member:null,requestId:data.request_id.toString(),version:String(data.version),recipient:data.recipient,amountAtomic:data.amount.toString(),expenseId:typeof data.expense_id==='bigint'?data.expense_id.toString():null,allocations:JSON.stringify(allocations),...(version>=4?{expenseKind:qr?'QR':advance===null?'DIRECT':'REIMBURSEMENT'}:{})}};
  }
  return {eventIndex:Number(index),txHash:event.txHash,ledger:BigInt(event.ledger),payload:{contractId,fundId:topic[1].toString(),kind:topic[0],actor,member:typeof data.member==='string'?data.member:null,amountAtomic:typeof data.amount==='bigint'?data.amount.toString():null}};
}
