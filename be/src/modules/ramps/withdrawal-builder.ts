import {Account,Memo,Networks,Operation,TransactionBuilder} from '@stellar/stellar-sdk';
import {createHash} from 'node:crypto';
import type {WithdrawalAction} from '@tourpay/shared-types';
import {USDC_ASSET} from './classic-payment-proof';
export const withdrawalMemo=(rampId:string)=>createHash('sha256').update('tourpay:demo:withdraw:'+rampId+':1').digest('hex');
export function prepareWithdrawal(account:Account,input:WithdrawalAction['input']){
 const amount=BigInt(input.amountAtomic);if(amount<=0n||amount>200000000n||amount%100000n)throw Error('Withdrawal cap or precision exceeded');
 return new TransactionBuilder(account,{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(Operation.payment({destination:input.reserveAddress,asset:USDC_ASSET,amount:(amount/10000000n).toString()+'.'+(amount%10000000n).toString().padStart(7,'0')})).addMemo(Memo.hash(Buffer.from(withdrawalMemo(input.rampId),'hex'))).setTimeout(180).build();
}
