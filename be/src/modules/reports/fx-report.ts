import type {FiatCurrency,RequestView} from '@tourpay/shared-types';
export function originalCosts(requests:RequestView[],expectedCost:bigint){
 const originalTotalsByCurrency:Partial<Record<FiatCurrency,string>>={},seen=new Map<string,RequestView>();let total=0n,unverifiedCount=0,conflict=false;
 for(const r of requests){
  if(r.kind==='REIMBURSEMENT'?!r.advanceBooked:r.state!=='PAID')continue;
  const key=r.kind==='REIMBURSEMENT'?'advance:'+r.advanceExpenseId:'request:'+r.id,previous=seen.get(key);
  if(previous){if(previous.input.amountAtomic!==r.input.amountAtomic||JSON.stringify(previous.fx)!==JSON.stringify(r.fx))conflict=true;continue;}seen.set(key,r);total+=BigInt(r.input.amountAtomic);
  const fx=r.fx;if(fx?.status==='NONE')continue;
  if(fx?.status!=='VERIFIED'||fx.snapshot.usdcAtomic!==r.input.amountAtomic){unverifiedCount++;continue;}
  const c=fx.snapshot.currency;originalTotalsByCurrency[c]=String(BigInt(originalTotalsByCurrency[c]??'0')+BigInt(fx.snapshot.localMinor));
 }
 return {originalTotalsByCurrency,originals:{complete:!conflict&&total===expectedCost&&unverifiedCount===0,unverifiedCount}};
}
