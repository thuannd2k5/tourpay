import {ConflictException} from '@nestjs/common';
import {Transaction,xdr} from '@stellar/stellar-sdk';
import {SUBMISSION_MARGIN_MS} from '@tourpay/shared-types';
export function assertSubmissionTime(tx:Transaction,expiresAt=Number(tx.timeBounds?.maxTime??0)*1000){
  if(!Number.isFinite(expiresAt)||expiresAt-Date.now()<=SUBMISSION_MARGIN_MS)throw new ConflictException('Prepared transaction too close to expiry. Wait for its status to expire before preparing a fresh signature.');
}
export function resultCode(result?:xdr.TransactionResult):string {
  const detail=result?.result;
  if(detail?.type==='txFailed'&&detail.results.some(op=>op.type==='opInner'&&op.tr.type==='invokeHostFunction'&&op.tr.invokeHostFunctionResult.type==='invokeHostFunctionResourceLimitExceeded'))return 'RESOURCE_LIMIT_EXCEEDED';
  if(detail?.type==='txTooLate')return 'TX_TOO_LATE';
  if(detail?.type==='txBadSeq')return 'TX_BAD_SEQ';
  if(detail?.type==='txSorobanInvalid')return 'TX_SOROBAN_INVALID';
  if(detail?.type==='txInsufficientFee')return 'TX_INSUFFICIENT_FEE';
  return 'TRANSACTION_REJECTED';
}
export function submissionErrorCode(error:unknown):string{
  const code=error&&typeof error==='object'&&'code' in error?error.code:null;
  return typeof code==='string'&&/^RPC_(TX_TOO_LATE|TX_BAD_SEQ|TX_SOROBAN_INVALID|TX_INSUFFICIENT_FEE|RESOURCE_LIMIT_EXCEEDED|TRANSACTION_REJECTED|TRY_AGAIN_LATER)$/.test(code)?code:'SUBMISSION_UNCONFIRMED';
}
