import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {QrPaymentClient} from './qr-payment-flow';
const state=vi.hoisted(()=>({offline:false,busy:false,push:vi.fn(),execute:vi.fn(),address:'GBI72JREMS5LMDLIR2YUO54Z6SHNES6FID4BNXUQOCFHBELCXHRZRD2D',contract:'CBUBR54JO6RA7QEIJILFXCGQT2FDRNKCWA5XQVHF77XK27ZD36CBNZ5A'}));
vi.mock('next/navigation',()=>({useRouter:()=>({push:state.push})}));
vi.mock('../wallet/wallet-provider',()=>({useWallet:()=>({session:{address:state.address},adapter:{}})}));
vi.mock('../auth/auth-provider',()=>({useAuth:()=>({session:{userId:'u',address:state.address}})}));
vi.mock('../../hooks/use-transaction',()=>({useTransaction:()=>({execute:state.execute,pendingAction:null,view:null,offline:state.offline,busy:state.busy})}));
vi.mock('./qr-scanner',()=>({QrScanner:({onScan}:{onScan:(raw:string)=>void})=><button onClick={()=>onScan(JSON.stringify({v:1,network:'testnet',contractId:state.contract,merchantAddress:state.address,orderId:'BKK-001'}))}>Quét fixture</button>}));
afterEach(()=>{cleanup();state.offline=false;state.busy=false;vi.clearAllMocks();});
it('opens a separate order screen using only public QR reference',async()=>{const client=new QueryClient();render(<QueryClientProvider client={client}><QrPaymentClient initialTrip="trip1"/></QueryClientProvider>);expect(screen.queryByRole('combobox')).toBeNull();await userEvent.click(screen.getByRole('button',{name:'Quét fixture'}));expect(state.push).toHaveBeenCalledTimes(1);const target=new URL(state.push.mock.calls[0]![0] as string,'https://app.tourpay.xyz');expect(target.pathname).toBe('/pay/confirm');expect(target.searchParams.get('tripId')).toBe('trip1');expect(JSON.parse(target.searchParams.get('qr')!)).toMatchObject({orderId:'BKK-001',merchantAddress:state.address});expect(state.execute).not.toHaveBeenCalled();client.clear();});

it.each(['offline','busy'] as const)('does not announce an open transaction while merely %s',async mode=>{state[mode]=true;const client=new QueryClient();render(<QueryClientProvider client={client}><QrPaymentClient/></QueryClientProvider>);expect(screen.queryByRole('heading',{name:'Có giao dịch đang mở'})).toBeNull();expect(screen.getByRole('status')).toBeTruthy();expect(state.execute).not.toHaveBeenCalled();client.clear();});
