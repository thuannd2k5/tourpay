import {StrKey} from '@stellar/stellar-sdk';
import {validOrderId} from '@tourpay/validators';
import type {OrderView} from '@tourpay/shared-types';
export function decodeOrder(value:unknown,merchant:string,id:string,token:string):Omit<OrderView,'fx'> {
 const fail=():never=>{throw Error('Invalid on-chain order');};if(!value||typeof value!=='object')return fail();const raw=value as Record<string,unknown>,o:Record<string,unknown>={...raw,paid_at:raw.paid_at??null,paid_fund:raw.paid_fund??null,paid_request:raw.paid_request??null},u64=(v:unknown):v is bigint=>typeof v==='bigint'&&v>=0n&&v<=18446744073709551615n;
 if(o.merchant!==merchant||(!StrKey.isValidEd25519PublicKey(merchant)&&!StrKey.isValidContract(merchant))||o.order_id!==id||!validOrderId(id)||o.token!==token||typeof o.amount!=='bigint'||o.amount<=0n||o.amount>(1n<<127n)-1n||o.amount%100000n!==0n||!u64(o.created_at)||!u64(o.expires_at)||o.expires_at-o.created_at!==900n)return fail();
 if(o.paid_at===null?(o.paid_fund!==null||o.paid_request!==null):(!u64(o.paid_at)||o.paid_at<o.created_at||o.paid_at>=o.expires_at||!u64(o.paid_fund)||!u64(o.paid_request)))return fail();
 return {merchantAddress:merchant,orderId:id,token,amountAtomic:o.amount.toString(),createdAt:o.created_at.toString(),expiresAt:o.expires_at.toString(),paidAt:o.paid_at===null?null:String(o.paid_at),paidFundId:o.paid_fund===null?null:String(o.paid_fund),paidRequestId:o.paid_request===null?null:String(o.paid_request)};
}
