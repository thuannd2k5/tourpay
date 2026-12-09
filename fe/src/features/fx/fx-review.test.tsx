import {describe,it,expect,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import type {FxSnapshot} from '@tourpay/shared-types';
import {FxReview,FxMetadata} from './fx-review';
afterEach(cleanup);
const snapshot:FxSnapshot={quoteId:'q',currency:'THB',localMinor:'10500',usdcAtomic:'30000000',purpose:'SPEND',rounding:'UP_USDC_CENT',policy:{id:'p',revision:'DEMO-FX-1',rates:{VND:{numerator:'25000',denominator:'1'},THB:{numerator:'35',denominator:'1'}}}};
describe('reviewed original currency and USDC',()=>{
 it('shows the frozen original amount, USDC and local allocation without current-rate calculations',()=>{
  render(<FxReview snapshot={snapshot} allocations={[{memberAddress:'A',amountAtomic:'10000000'},{memberAddress:'B',amountAtomic:'10000000'},{memberAddress:'C',amountAtomic:'10000000'}]}/>);
  expect(screen.getByText(/105,00 THB/)).toBeTruthy();expect(screen.getByText(/3.00 USDC/)).toBeTruthy();expect(screen.getAllByText(/35,00 THB/)).toHaveLength(3);
 });
 it('explains rounding for tiny expenses and never labels missing metadata as verified',()=>{
  render(<><FxReview snapshot={{...snapshot,localMinor:'100',usdcAtomic:'300000'}}/><FxMetadata metadata={{status:'MISSING'}}/></>);
  expect(screen.getByText(/0.03 USDC/)).toBeTruthy();expect(screen.getByText(/Làm tròn lên/)).toBeTruthy();expect(screen.getByText(/Chưa xác minh/)).toBeTruthy();
 });
});
