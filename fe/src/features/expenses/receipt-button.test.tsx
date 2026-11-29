import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {act,cleanup,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {ReceiptButton} from './receipt-button';
const state=vi.hoisted(()=>({read:vi.fn(),download:vi.fn(),controller:new AbortController()}));
vi.mock('../../services/expenses-api',()=>({readReceipt:state.read,downloadReceipt:state.download}));
vi.mock('../auth/auth-provider',()=>({useAuth:()=>({operation:()=>({signal:state.controller.signal,assertCurrent:()=>state.controller.signal.throwIfAborted()})})}));
beforeEach(()=>{
 state.controller=new AbortController();state.read.mockReset();state.download.mockReset();
 vi.stubGlobal('URL',class extends URL {static createObjectURL=vi.fn(()=> 'blob:private-receipt');static revokeObjectURL=vi.fn();});
 Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(){this.open=true;}});
 Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:function(){this.open=false;}});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
function file(mimeType='image/png'){return {receipt:{id:'file',fileName:mimeType==='application/pdf'?'bill.pdf':'bill.png',mimeType,size:12,sha256:'a'.repeat(64)},blob:new Blob(['receipt'],{type:mimeType})};}
describe('receipt preview and explicit download',()=>{
 it('previews an image without downloading and releases the private URL on close',async()=>{
  state.read.mockResolvedValue(file());render(<ReceiptButton tripId="trip" expenseId="99"/>);
  await userEvent.click(screen.getByRole('button',{name:'Xem hóa đơn'}));
  const dialog=await screen.findByRole('dialog',{name:'Xem hóa đơn'});
  expect(dialog.querySelector('img')?.getAttribute('src')).toBe('blob:private-receipt');expect(state.download).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button',{name:'Đóng hóa đơn'}));await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-receipt');
 });
 it('previews PDF and downloads only when the separate download button is pressed',async()=>{
  state.read.mockResolvedValue(file('application/pdf'));render(<ReceiptButton tripId="trip" expenseId="99"/>);
  await userEvent.click(screen.getByRole('button',{name:'Xem hóa đơn'}));
  const dialog=await screen.findByRole('dialog');expect(dialog.querySelector('iframe')?.getAttribute('title')).toBe('Hóa đơn PDF: bill.pdf');expect(state.download).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button',{name:'Tải tệp hóa đơn'}));expect(state.download).toHaveBeenCalledOnce();
 });
 it('closes and revokes a preview immediately when its authenticated session is invalidated',async()=>{
  state.read.mockResolvedValue(file());render(<ReceiptButton tripId="trip" expenseId="99"/>);await userEvent.click(screen.getByRole('button',{name:'Xem hóa đơn'}));await screen.findByRole('dialog');
  await act(async()=>state.controller.abort());await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull());expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-receipt');
 });
});
