import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MobileSignatureHandoff} from './mobile-signature-handoff';
import type {WalletSigningRequest} from '../../services/walletconnect-port';
function request(phase:'sending'|'ready'='ready'):WalletSigningRequest{return {id:1,kind:'transaction',phase,expiresAt:Date.now()+90000};}
function phone(){vi.spyOn(navigator,'userAgent','get').mockReturnValue('iPhone');}
afterEach(()=>{cleanup();vi.restoreAllMocks();});
describe('open existing Varial signature on PWA',()=>{
  it('waits for transport readiness and never opens the wallet automatically',()=>{
    phone();const check=vi.fn(()=>true),view=render(<MobileSignatureHandoff request={request('sending')} canOpen={check}/>);
    expect(screen.queryByRole('link',{name:'Mở Varial để xác nhận'})).toBeNull();expect(screen.getByText(/Đang gửi yêu cầu/)).toBeTruthy();expect(check).not.toHaveBeenCalled();
    view.rerender(<MobileSignatureHandoff request={request()} canOpen={check}/>);
    expect(screen.getByRole('link',{name:'Mở Varial để xác nhận'}).getAttribute('href')).toBe('freighterwallet://wc-redirect');expect(check).not.toHaveBeenCalled();
  });
  it('blocks stale or offline clicks and does not attach a pairing URI',()=>{
    phone();const check=vi.fn(()=>false);render(<MobileSignatureHandoff request={request()} canOpen={check}/>);const link=screen.getByRole('link',{name:'Mở Varial để xác nhận'});expect(link.getAttribute('href')).not.toContain('uri=');expect(fireEvent.click(link)).toBe(false);expect(check).toHaveBeenCalledWith(1);expect(screen.getByRole('status').textContent).toMatch(/không còn chờ|hết hạn/);
  });
  it('cannot open an expired request even if the tab was backgrounded',()=>{
    phone();const q=request(),view=render(<MobileSignatureHandoff request={q} canOpen={()=>true}/>);const link=screen.getByRole('link',{name:'Mở Varial để xác nhận'});vi.spyOn(Date,'now').mockReturnValue(q.expiresAt+1);expect(fireEvent.click(link)).toBe(false);view.rerender(<MobileSignatureHandoff request={q} canOpen={()=>true}/>);expect(screen.queryByRole('link',{name:'Mở Varial để xác nhận'})).toBeNull();
  });
  it('renders login wording and disappears when request clears, without redirecting on focus',()=>{
    phone();const check=vi.fn(()=>true),view=render(<MobileSignatureHandoff request={{...request(),kind:'message'}} canOpen={check}/>);expect(screen.getByText('Xác nhận đăng nhập trong Varial')).toBeTruthy();window.dispatchEvent(new Event('focus'));expect(check).not.toHaveBeenCalled();view.rerender(<MobileSignatureHandoff request={null} canOpen={check}/>);expect(screen.queryByRole('link')).toBeNull();
  });
  it('keeps desktop and offline views free of native-launch controls',()=>{
    const view=render(<MobileSignatureHandoff request={request()} canOpen={()=>true}/>);expect(screen.queryByRole('link')).toBeNull();phone();vi.spyOn(navigator,'onLine','get').mockReturnValue(false);view.rerender(<MobileSignatureHandoff request={request()} canOpen={()=>true}/>);expect(screen.queryByRole('link')).toBeNull();
  });
});
