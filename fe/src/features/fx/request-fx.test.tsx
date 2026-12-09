import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import type {FxQuoteView} from '@tourpay/shared-types';
import {RequestForm} from '../requests/request-form';
afterEach(cleanup);
const members=['A','B','C'].map((v)=>'G'+v.repeat(55));
const quote:FxQuoteView={id:'quote',purpose:'SPEND',currency:'THB',localMinor:'10500',usdcAtomic:'30000000',rounding:'UP_USDC_CENT',network:'testnet',asset:'USDC',expiresAt:new Date(Date.now()+300000).toISOString(),policy:{id:'p',revision:'DEMO-FX-1',rates:{THB:{numerator:'35',denominator:'1'},VND:{numerator:'25000',denominator:'1'}}}};
function fill(){fireEvent.change(screen.getByLabelText('Người nhận'),{target:{value:members[0]}});fireEvent.change(screen.getByLabelText('Loại tiền'),{target:{value:'THB'}});fireEvent.change(screen.getByLabelText('Số tiền · THB'),{target:{value:'105'}});}
describe('local currency request entry',()=>{
 it('cancels an asynchronous fixed-amount review even though it has no new quote',async()=>{
  let signal:AbortSignal|undefined;const review=vi.fn(async(_input:unknown,_quote:unknown,provided?:AbortSignal)=>{signal=provided;});render(<RequestForm members={members} fixedAmount="3.00" fixedRecipient={members[0]} reviewSignal onReview={review} onCancel={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));await waitFor(()=>expect(review).toHaveBeenCalled());expect(signal).toBeInstanceOf(AbortSignal);fireEvent.change(screen.getByLabelText('Mô tả khoản chi'),{target:{value:'Nội dung mới'}});expect(signal!.aborted).toBe(true);
 });
 it('uses the server quote for the actual payment and preserves exact total allocations',async()=>{
  const review=vi.fn(),q=vi.fn(async()=>quote);render(<RequestForm members={members} onReview={review} onCancel={()=>{}} currencies={['THB','VND']} onQuote={q}/>);fill();fireEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));
  await waitFor(()=>expect(review).toHaveBeenCalled());expect(q.mock.calls[0]).toEqual(['THB','10500',expect.any(AbortSignal)]);expect(review.mock.calls[0]![0].amountAtomic).toBe('30000000');expect(review.mock.calls[0]![0].allocations.map((a:{amountAtomic:string})=>a.amountAtomic)).toEqual(['10000000','10000000','10000000']);
 });
 it('discards a quote response when the amount changed while it was loading',async()=>{
  let finish!:(v:FxQuoteView)=>void;const review=vi.fn();render(<RequestForm members={members} onReview={review} onCancel={()=>{}} currencies={['THB']} onQuote={()=>new Promise(r=>{finish=r;})}/>);fill();fireEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));fireEvent.change(screen.getByLabelText('Số tiền · THB'),{target:{value:'106'}});finish(quote);await waitFor(()=>expect((screen.getByRole('button',{name:'Xem lại yêu cầu'}) as HTMLButtonElement).disabled).toBe(false));expect(review).not.toHaveBeenCalled();
 });
});
