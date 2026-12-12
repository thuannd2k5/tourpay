import userEvent from '@testing-library/user-event';
import {WalletAccount} from './wallet-account';
import {afterEach,it,expect,vi} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {ConnectWallet} from './connect-wallet';
import {SimulatedAccounts} from '../ramps/simulated-accounts';
const configState=vi.hoisted(()=>({fail:true}));
const address='GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D';
vi.mock('./wallet-provider',()=>({useWallet:()=>({session:{address:'GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D'},adapter:{disconnect:vi.fn()}})}));
vi.mock('../auth/auth-provider',()=>({useAuth:()=>({session:{address:'GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D'}})}));
vi.mock('../../hooks/use-transaction',()=>({useTransaction:()=>({pendingAction:null,view:null,refresh:vi.fn()})}));
vi.mock('../../services/api-client',()=>({readDemoConfig:async()=>{if(configState.fail)throw Error('offline config');return {ready:true,assetCode:'USDC'};},readBalances:async()=>({address:'GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D',funded:true,trustline:false,assetCode:'USDC',assetBalance:'20',xlmBalance:'10'})}));
vi.mock('../../services/ramps-api',()=>({readRampConfig:async()=>({enabled:true,allowed:true}),readSimulatedAccounts:async()=>[{currency:'VND',availableMinor:'500000',bookedMinor:'500000',heldMinor:'0'}]}));
afterEach(cleanup);
function mount(ui:React.ReactNode){const client=new QueryClient({defaultOptions:{queries:{retry:false}}});render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);return client;}
it('keeps the entry page focused on connection and sign-in',async()=>{const client=mount(<ConnectWallet/>);await screen.findByRole('link',{name:'Vào TourPay'});await new Promise(r=>setTimeout(r,30));expect(screen.queryByRole('heading',{name:'Ví Testnet'})).toBeNull();expect(screen.queryByRole('button',{name:'Ký và gửi 1 USDC'})).toBeNull();expect(screen.queryByRole('heading',{name:'Tài khoản mô phỏng'})).toBeNull();client.clear();});
it('shows simulated money without redundant links to the current ramps page',async()=>{const client=mount(<SimulatedAccounts address={address}/>);await screen.findByText('500.000 VND',{selector:'strong'});expect(screen.queryAllByRole('link')).toHaveLength(0);client.clear();});

it('can retry asset configuration without reloading or signing',async()=>{configState.fail=true;const client=mount(<WalletAccount address={address}/>);const retry=await screen.findByRole('button',{name:'Thử lại cấu hình ví'});configState.fail=false;await userEvent.click(retry);await screen.findByRole('button',{name:'Cho phép nhận USDC'});client.clear();});
