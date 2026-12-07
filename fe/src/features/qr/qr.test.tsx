import {afterEach,describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Keypair} from '@stellar/stellar-sdk';
import {QrScanner} from './qr-scanner';
import {RequestForm} from '../requests/request-form';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const address=Keypair.random().publicKey(),contract='CBUBR54JO6RA7QEIJILFXCGQT2FDRNKCWA5XQVHF77XK27ZD36CBNZ5A',ref={v:1,network:'testnet',contractId:contract,merchantAddress:address,orderId:'BKK-001'};
describe('QR scan and immutable money review',()=>{
 it('invalidates the previous review when manual input, an image, or camera replaces the QR',async()=>{
  const attempt=vi.fn(),scan=vi.fn();vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn().mockRejectedValue(new Error('Denied'))}});
  const props={onScan:scan,onAttempt:attempt};render(<QrScanner {...props}/>);
  await userEvent.type(screen.getByLabelText('Nhập nội dung QR'),'bad');expect(attempt).toHaveBeenCalled();attempt.mockClear();
  await userEvent.click(screen.getByRole('button',{name:'Đọc đơn QR'}));expect(attempt).toHaveBeenCalled();expect(scan).not.toHaveBeenCalled();attempt.mockClear();
  await userEvent.upload(screen.getByLabelText('Tải ảnh QR'),new File([],'qr.png',{type:'image/png'}));expect(attempt).toHaveBeenCalled();attempt.mockClear();
  await userEvent.click(screen.getByRole('button',{name:'Mở camera'}));expect(attempt).toHaveBeenCalled();
 });
 it('keeps image/manual input available after camera denial without creating a payment',async()=>{const scan=vi.fn();vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn().mockRejectedValue(new DOMException('Denied','NotAllowedError'))}});render(<QrScanner onScan={scan}/>);await userEvent.click(screen.getByRole('button',{name:'Mở camera'}));await screen.findByRole('alert');expect(screen.getByLabelText('Tải ảnh QR')).toBeTruthy();expect(scan).not.toHaveBeenCalled();await userEvent.type(screen.getByLabelText('Nhập nội dung QR'),'bad QR');await userEvent.click(screen.getByRole('button',{name:'Đọc đơn QR'}));expect(scan).not.toHaveBeenCalled();});
 it('reads only a valid order reference and never accepts an injected amount',async()=>{const scan=vi.fn();render(<QrScanner onScan={scan}/>);const field=screen.getByLabelText('Nhập nội dung QR');await userEvent.click(field);await userEvent.paste(JSON.stringify({...ref,amountAtomic:'1'}));await userEvent.click(screen.getByRole('button',{name:'Đọc đơn QR'}));expect(scan).not.toHaveBeenCalled();await userEvent.clear(field);await userEvent.click(field);await userEvent.paste(JSON.stringify(ref));await userEvent.click(screen.getByRole('button',{name:'Đọc đơn QR'}));expect(scan).toHaveBeenCalledWith(JSON.stringify(ref));});
 it('locks QR amount and merchant while retaining explicit cost allocations',async()=>{const review=vi.fn();render(<RequestForm assetCode="DEMOUSD" members={[address]} fixedRecipient={address} fixedAmount="40.00" recipientHint="Đơn cửa hàng đã khóa" onReview={review} onCancel={()=>{}}/>);expect((screen.getByLabelText('Người nhận') as HTMLInputElement).readOnly).toBe(true);expect((screen.getByLabelText('Số tiền · DEMOUSD') as HTMLInputElement).readOnly).toBe(true);await userEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));expect(review).toHaveBeenCalledWith(expect.objectContaining({recipient:address,amountAtomic:'400000000'}));});
});
