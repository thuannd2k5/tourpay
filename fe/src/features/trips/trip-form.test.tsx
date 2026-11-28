import { afterEach,expect,it,vi } from 'vitest';
import { cleanup,render,screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import type { TripView } from '@tourpay/shared-types';
import { TripForm } from './trips-client';
afterEach(cleanup);
it('cancels editing without submitting or navigating to the same route',async()=>{
  const trip:TripView={id:'trip',name:'Bangkok',description:null,destination:null,startDate:null,endDate:null,state:'DRAFT',ownerAddress:'G',proposedFundId:'1',fundId:null,contractId:null,suggestedContributionAtomic:null,members:[]};
  const cancel=vi.fn(),saved=vi.fn(),client=new QueryClient();
  render(<QueryClientProvider client={client}><TripForm initial={trip} onSaved={saved} onCancel={cancel}/></QueryClientProvider>);
  await userEvent.click(screen.getByRole('link',{name:'Hủy'}));
  expect(cancel).toHaveBeenCalledOnce();expect(saved).not.toHaveBeenCalled();client.clear();
});
