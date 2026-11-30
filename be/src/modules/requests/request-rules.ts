import {isDeepStrictEqual} from 'node:util';
import type {FundDetail,RequestView,RequestAction} from '@tourpay/shared-types';
import {BadRequestException,ConflictException,ForbiddenException} from '@nestjs/common';
import {validateAllocations} from '@tourpay/validators';
import type {Allocation} from '@tourpay/shared-types';
export function authorizeRequestAction(actor:string,action:RequestAction,fund:FundDetail,request:RequestView|null,now:bigint):void{
  if(fund.state!=='ACTIVE'||!fund.memberAddresses.includes(actor))throw new ForbiddenException('Chỉ thành viên quỹ đang hoạt động được thao tác');
  const input=action.input;
  if('request' in input){try{validateAllocations(input.request.amountAtomic,input.request.allocations as Allocation[],fund.memberAddresses);}catch{throw new BadRequestException('Phần chia phải đúng thành viên và bằng tổng số tiền');}}
  if(action.action==='CREATE_QR_REQUEST'||action.action==='CREATE_REQUEST'||action.action==='CREATE_REIMBURSEMENT_REQUEST'){if(request&&!(action.action==='CREATE_REIMBURSEMENT_REQUEST'&&request.kind==='REIMBURSEMENT'&&request.advanceExpenseId===action.input.expenseId&&request.creatorAddress===actor&&['CANCELLED','REJECTED','EXPIRED'].includes(request.state)&&isDeepStrictEqual(request.input,action.input.request)))throw new ConflictException('Mã yêu cầu đã tồn tại');return;}
  if(!request||request.fundId!==fund.id||request.id!==input.requestId)throw new ConflictException('Không tìm thấy yêu cầu đúng quỹ');
  if(!('expectedVersion' in input)||request.version!==input.expectedVersion)throw new ConflictException('Nội dung đã thay đổi. Hãy đọc và duyệt phiên bản mới');
  if(!['PENDING','APPROVED'].includes(request.state))throw new ConflictException('Yêu cầu đã kết thúc');
  if(action.action==='EXPIRE_REQUEST'){if(now<BigInt(request.expiresAt))throw new ConflictException('Yêu cầu chưa hết hạn trên Stellar');return;}
  if(now>=BigInt(request.expiresAt))throw new ConflictException('Yêu cầu đã hết hạn. Hãy giải phóng khoản giữ');
  if(action.action==='REVISE_REQUEST'&&request.advanceBooked)throw new ConflictException('Chi phí ứng đã được xác nhận; chỉ có thể hủy và tạo lại yêu cầu hoàn đúng khoản này');
  if(action.action==='REVISE_REQUEST'&&request.kind==='REIMBURSEMENT'&&'request' in input&&input.request.recipient!==request.creatorAddress)throw new ForbiddenException('Chỉ hoàn về ví người ứng');
  if(action.action==='REVISE_REQUEST'||action.action==='CANCEL_REQUEST'){if(actor!==request.creatorAddress)throw new ForbiddenException('Chỉ người tạo được sửa hoặc hủy yêu cầu');return;}
  if(action.action==='APPROVE_REQUEST'||action.action==='REJECT_REQUEST'){
    if(actor===request.creatorAddress)throw new ForbiddenException('Người tạo không được tự duyệt hoặc từ chối');
    if(action.action==='REJECT_REQUEST')return;
    if(request.state!=='PENDING'||request.approvalAddresses.includes(actor))throw new ConflictException('Ví này đã duyệt hoặc yêu cầu đã đủ duyệt');
    if(request.approvalAddresses.length===1&&BigInt(fund.balanceAtomic)-BigInt(fund.reservedAtomic)<BigInt(request.input.amountAtomic))throw new ConflictException('Tiền khả dụng chưa đủ để hoàn tất lượt duyệt cuối');return;
  }
  if(request.state!=='APPROVED'||request.approvalAddresses.length!==2||BigInt(fund.reservedAtomic)<BigInt(request.input.amountAtomic)||BigInt(fund.balanceAtomic)<BigInt(request.input.amountAtomic))throw new ConflictException('Yêu cầu chưa đủ duyệt hoặc chưa giữ đủ tiền');
}
