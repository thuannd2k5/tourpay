import {afterEach,describe,expect,it} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import {signatureWaitMessage,TransactionFailureDetail} from './signature-wait';
afterEach(cleanup);
describe('signature recovery explanations',()=>{
  it('distinguishes an old envelope from the business request and never asks for a duplicate expense',()=>{
    expect(signatureWaitMessage(new Error('Prepared transaction too close to expiry'))).toContain('Không cần tạo lại yêu cầu chi');
    expect(signatureWaitMessage(new Error('Prepared transaction stale'))).toContain('Chưa gửi lên Stellar');
    expect(signatureWaitMessage(new Error('Prepared transaction stale'))).not.toContain('Trạng thái quỹ đã thay đổi');
  });
  it('keeps RPC rejection provisional while a proven on-chain failure can be prepared again',()=>{
    const view=render(<TransactionFailureDetail code="RPC_TX_TOO_LATE"/>);expect(screen.getByText(/Đang đối soát/)).toBeTruthy();
    view.rerender(<TransactionFailureDetail code="RESOURCE_LIMIT_EXCEEDED"/>);expect(screen.getByText(/Thao tác không được áp dụng/)).toBeTruthy();
  });
});
