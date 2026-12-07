import {afterEach,describe,it,expect,vi} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Keypair} from '@stellar/stellar-sdk';
import type {RequestView} from '@tourpay/shared-types';
import {RequestForm} from './request-form';
import {ApprovalPanel} from './approval-panel';
const members=Array.from({length:3},()=>Keypair.random().publicKey());
const request:RequestView={id:'1',fundId:'12',creatorAddress:members[0]!,token:'token',version:2,state:'PENDING',input:{recipient:members[2]!,amountAtomic:'100000000',allocations:members.map((a,i)=>({memberAddress:a,amountAtomic:i===0?'33400000':'33300000'})),memo:'Khách sạn'},approvalAddresses:[],createdAt:'1000',expiresAt:'87400',paidAt:null,expenseId:null,reason:null};
afterEach(cleanup);
describe('request form and approval controls',()=>{
  it('splits 10.00 into 3.34/3.33/3.33 in fixed member order before opening a signing review',async()=>{
    const review=vi.fn();render(<RequestForm assetCode="DEMOUSD" members={members} onReview={review} onCancel={()=>{}}/>);
    await userEvent.type(screen.getByLabelText('Người nhận'),members[2]!);await userEvent.clear(screen.getByLabelText('Số tiền · DEMOUSD'));await userEvent.type(screen.getByLabelText('Số tiền · DEMOUSD'),'10.00');await userEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));
    expect(review).toHaveBeenCalledWith(expect.objectContaining({amountAtomic:'100000000',allocations:request.input.allocations}));
  });
  it('preserves custom revision amounts and blocks a changed total until allocations match',async()=>{
    const review=vi.fn();render(<RequestForm assetCode="DEMOUSD" members={members} initial={request} onReview={review} onCancel={()=>{}}/>);
    await userEvent.clear(screen.getByLabelText('Số tiền · DEMOUSD'));await userEvent.type(screen.getByLabelText('Số tiền · DEMOUSD'),'11.00');await userEvent.click(screen.getByRole('button',{name:'Xem lại yêu cầu'}));await screen.findByRole('alert');expect(review).not.toHaveBeenCalled();
  });
  it('gives the creator cancel/edit controls, without a self-approval control',()=>{
    render(<ApprovalPanel request={request} actor={members[0]!} chainTimestamp="1001" busy={false} onAction={()=>{}} onEdit={()=>{}}/>);
    expect(screen.queryByRole('button',{name:'Ký duyệt'})).toBeNull();expect(screen.getByRole('button',{name:'Ký hủy yêu cầu'})).toBeTruthy();expect(screen.getByRole('button',{name:'Sửa nội dung'})).toBeTruthy();
  });
  it('lets another member approve once and disables duplicate voting',async()=>{
    const action=vi.fn();const v=render(<ApprovalPanel request={request} actor={members[1]!} chainTimestamp="1001" busy={false} onAction={action} onEdit={()=>{}}/>);
    await userEvent.click(screen.getByRole('button',{name:'Ký duyệt'}));expect(action).toHaveBeenCalledWith('APPROVE_REQUEST');
    v.rerender(<ApprovalPanel request={{...request,approvalAddresses:[members[1]!]}} actor={members[1]!} chainTimestamp="1001" busy={false} onAction={action} onEdit={()=>{}}/>);expect(screen.getByRole('button',{name:'Ký duyệt'}).hasAttribute('disabled')).toBe(true);
  });
  it('allows any member to execute approved content and removes payment controls for paid requests',()=>{
    const v=render(<ApprovalPanel request={{...request,state:'APPROVED',approvalAddresses:[members[1]!,members[2]!]}} actor={members[0]!} chainTimestamp="1001" busy={false} onAction={()=>{}} onEdit={()=>{}}/>);expect(screen.getByRole('button',{name:'Ký thanh toán 10.00 DEMOUSD'})).toBeTruthy();
    v.rerender(<ApprovalPanel request={{...request,state:'PAID',paidAt:'1001',expenseId:'1',txHash:'a'.repeat(64)}} actor={members[0]!} chainTimestamp="1002" busy={false} onAction={()=>{}} onEdit={()=>{}}/>);expect(screen.queryByRole('button',{name:/Ký thanh toán/})).toBeNull();expect(screen.getByRole('link',{name:'Xem giao dịch thanh toán ↗'}).getAttribute('href')).toContain('a'.repeat(64));
  });
  it('uses confirmed chain time for expiry release rather than the device clock',()=>{
    const v=render(<ApprovalPanel request={request} actor={members[1]!} chainTimestamp="1001" busy={false} onAction={()=>{}} onEdit={()=>{}}/>);expect(screen.queryByRole('button',{name:'Ký giải phóng yêu cầu hết hạn'})).toBeNull();
    v.rerender(<ApprovalPanel request={request} actor={members[1]!} chainTimestamp="87400" busy={false} onAction={()=>{}} onEdit={()=>{}}/>);expect(screen.getByRole('button',{name:'Ký giải phóng yêu cầu hết hạn'})).toBeTruthy();expect(screen.queryByRole('button',{name:'Ký duyệt'})).toBeNull();
  });
});
