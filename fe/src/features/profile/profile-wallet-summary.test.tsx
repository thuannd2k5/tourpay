import {describe,it,expect,vi} from 'vitest';
import {render,screen,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {ProfileWalletSummary,formatWalletBalance} from './profile-wallet-summary';
import {readBalances} from '../../services/api-client';
vi.mock('../../services/api-client',()=>({readBalances:vi.fn()}));
describe('personal wallet balances',()=>{
 it('keeps all seven meaningful decimals and removes trailing zeroes',()=>{
  expect(formatWalletBalance('3.1234567')).toBe('3,1234567');expect(formatWalletBalance('20.0000000')).toBe('20');expect(()=>formatWalletBalance('NaN')).toThrow();
 });
 it('does not display a failed read as zero or keep another wallets balance',async()=>{
  vi.mocked(readBalances).mockResolvedValueOnce({address:'wallet-A',funded:true,trustline:true,assetCode:'USDC',assetBalance:'3.1234567',demoUsdBalance:'3.1234567',xlmBalance:'10.0000000'}).mockRejectedValueOnce(Error('Không đọc được số dư'));
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}}),wrap=(address:string)=><QueryClientProvider client={client}><ProfileWalletSummary address={address}/></QueryClientProvider>;
  const view=render(wrap('wallet-A'));expect(await screen.findByText('3,1234567')).toBeTruthy();view.rerender(wrap('wallet-B'));
  await waitFor(()=>expect(screen.queryByText('3,1234567')).toBeNull());expect(await screen.findByRole('alert')).toBeTruthy();expect(screen.queryByText('0 USDC')).toBeNull();
 });
});
