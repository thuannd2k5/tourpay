import {afterEach,it,expect} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {OriginalCurrencyTotals} from './original-currency-totals';
afterEach(cleanup);
it('separates original currencies and identifies incomplete proof without inventing an aggregate',()=>{
 render(<OriginalCurrencyTotals report={{originalTotalsByCurrency:{THB:'10500',VND:'75000'},originals:{complete:false,unverifiedCount:1}}}/>);
 expect(screen.getByText('105,00 THB')).toBeTruthy();expect(screen.getByText('75.000 VND')).toBeTruthy();expect(screen.getByRole('alert').textContent).toContain('1 khoản');
});
