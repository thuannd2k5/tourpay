import {describe,it,expect} from 'vitest';
import type {RequestView,FxSnapshot} from '@tourpay/shared-types';
import {originalCosts} from './fx-report';
const snapshot:FxSnapshot={quoteId:'q',purpose:'SPEND',currency:'THB',localMinor:'10500',usdcAtomic:'30000000',rounding:'UP_USDC_CENT',policy:{id:'p',revision:'OLD',rates:{THB:{numerator:'35',denominator:'1'},VND:{numerator:'25000',denominator:'1'}}}};
const row=(id:string,state:RequestView['state']='PAID',fx:RequestView['fx']={status:'VERIFIED',snapshot,digest:'a'.repeat(64)}):RequestView=>({id,fundId:'1',version:1,creatorAddress:'A',token:'USDC',state,input:{recipient:'B',memo:'',amountAtomic:'30000000',allocations:[]},approvalAddresses:[],createdAt:'1',expiresAt:'86401',paidAt:state==='PAID'?'3':null,reason:null,expenseId:null,kind:'DIRECT',fx});
describe('historical original-currency totals',()=>{
 it('keeps currencies separate, ignores current rates and deduplicates paid/booked reimbursement costs',()=>{
  const thb=row('1'),vnd=row('2','PAID',{status:'VERIFIED',snapshot:{...snapshot,currency:'VND',localMinor:'75000'},digest:'b'.repeat(64)}),advance={...row('3','REJECTED'),kind:'REIMBURSEMENT' as const,advanceExpenseId:'9',advanceBooked:true};
  const r=originalCosts([thb,thb,vnd,advance,{...advance,state:'PAID'}],90000000n);
  expect(r).toEqual({originalTotalsByCurrency:{THB:'21000',VND:'75000'},originals:{complete:true,unverifiedCount:0}});
 });
 it('excludes pending/rejected direct requests and explains missing proof without guessing an FX rate',()=>{
  const r=originalCosts([row('1','PENDING'),row('2','REJECTED'),row('3','PAID',{status:'MISSING'})],30000000n);
  expect(r.originalTotalsByCurrency).toEqual({});expect(r.originals).toEqual({complete:false,unverifiedCount:1});
  expect(originalCosts([row('4','PAID',{status:'NONE'})],30000000n).originals.complete).toBe(true);
  expect(originalCosts([],30000000n).originals.complete).toBe(false);
 });
});
