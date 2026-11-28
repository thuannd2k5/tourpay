import {afterEach,it,expect,vi} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {RequestsClient} from './requests-client';
vi.mock('../auth/auth-provider',()=>({useAuth:()=>({session:{userId:'user',address:'wallet'}})}));
vi.mock('../wallet/wallet-provider',()=>({useWallet:()=>({session:null,adapter:{}})}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('shows a denied trip instead of waiting forever on its disabled requests query',async()=>{
  vi.stubGlobal('fetch',async()=>new Response(JSON.stringify({message:'Trip not found'}),{status:404}));const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  render(<QueryClientProvider client={client}><RequestsClient tripId="trip"/></QueryClientProvider>);
  expect((await screen.findByRole('alert')).textContent).toContain('Trip not found');client.clear();
});
