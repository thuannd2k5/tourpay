import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {WalletConnectPairing} from './walletconnect-pairing';
vi.mock('qrcode',()=>({toDataURL:async()=> 'data:image/png;base64,aW1hZ2U='}));
const makeUri=()=>`wc:${'a'.repeat(64)}@2?relay-protocol=irn&symKey=${'b'.repeat(64)}&expiryTimestamp=${Math.floor(Date.now()/1000)+300}`;
function mobile(){vi.spyOn(window.navigator,'userAgent','get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X)');}
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
describe('same-phone Varial connection',()=>{
  it('offers a user-initiated native link on iPhone and keeps QR/copy under a fallback',async()=>{
    mobile();const cancel=vi.fn(),uri=makeUri();render(<WalletConnectPairing uri={uri} onCancel={cancel}/>);
    const link=screen.getByRole('link',{name:'Mở Varial để kết nối'});
    expect(new URL(link.getAttribute('href')!).searchParams.get('uri')).toBe(uri);
    expect(cancel).not.toHaveBeenCalled();
    expect(screen.getByText(/quay lại.*TourPay/i)).toBeTruthy();
    expect(document.querySelector('details')?.open).toBe(false);
    fireEvent.click(screen.getByText('Kết nối bằng mã QR hoặc liên kết'));
    expect(await screen.findByAltText('Mã QR WalletConnect để kết nối ví điện thoại')).toBeTruthy();
  });
  it('keeps desktop QR and cancellation without a native link',async()=>{
    const cancel=vi.fn();render(<WalletConnectPairing uri={makeUri()} onCancel={cancel}/>);
    expect(screen.queryByRole('link',{name:'Mở Varial để kết nối'})).toBeNull();
    expect(await screen.findByAltText('Mã QR WalletConnect để kết nối ví điện thoại')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Hủy kết nối'}));expect(cancel).toHaveBeenCalledOnce();
  });
  it('blocks opening a pairing that expired while the user was away',()=>{
    mobile();const uri=makeUri(),cancel=vi.fn();render(<WalletConnectPairing uri={uri} onCancel={cancel}/>);
    const link=screen.getByRole('link',{name:'Mở Varial để kết nối'});
    vi.spyOn(Date,'now').mockReturnValue(Date.now()+301000);
    expect(fireEvent.click(link)).toBe(false);
    expect(screen.getByRole('alert').textContent).toMatch(/hết hạn/);
    expect(screen.queryByRole('link',{name:'Mở Varial để kết nối'})).toBeNull();
    expect(cancel).not.toHaveBeenCalled();
  });
  it('copies the original pairing, never the encoded app link',async()=>{
    mobile();const writeText=vi.fn().mockResolvedValue(undefined);vi.stubGlobal('navigator',{...window.navigator,userAgent:'iPhone',clipboard:{writeText}});
    const uri=makeUri();render(<WalletConnectPairing uri={uri} onCancel={()=>{}}/>);
    fireEvent.click(screen.getByText('Kết nối bằng mã QR hoặc liên kết'));
    fireEvent.click(screen.getByRole('button',{name:'Sao chép liên kết kết nối'}));
    await screen.findByText('Đã sao chép liên kết');expect(writeText).toHaveBeenCalledWith(uri);
  });
});
