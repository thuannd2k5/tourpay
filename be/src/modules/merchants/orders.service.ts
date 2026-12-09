import {hasFxMarker} from '../fx/fx-binding';
import {FxBindingService} from '../fx/fx-binding.service';
import {Inject,Injectable,Optional,ConflictException,ForbiddenException,ServiceUnavailableException,BadRequestException} from '@nestjs/common';
import {nativeToScVal} from '@stellar/stellar-sdk';
import {validOrderId,parseOrderQr} from '@tourpay/validators';
import type {OrderConfig,OrderContext,OrderView,MerchantAction,OrderRef,DirectRequestInput} from '@tourpay/shared-types';
import {PrismaService} from '../../database/prisma.service';
import type {PrismaClient} from '../../generated/prisma/client';
import {FundReader} from '../../blockchain/fund-reader';
import {decodeOrder} from '../../blockchain/order-decoder';
@Injectable()
export class OrdersService {
 constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(FundReader) readonly reader:FundReader,@Optional() @Inject(FxBindingService) readonly fx?:FxBindingService){}
 config():OrderConfig{const d=this.reader.deployment();if(d.contractVersion<5)throw new ConflictException('Contract hiện tại chưa hỗ trợ QR');return {contractId:d.contractId,token:d.sacId,network:'testnet',supportsFx:d.contractVersion>=7};}
 async get(actor:string,contractId:string,merchantAddress:string,orderId:string):Promise<OrderContext>{
  try{parseOrderQr(JSON.stringify({v:1,network:'testnet',contractId,merchantAddress,orderId}));}catch{throw new BadRequestException('Tham chiếu đơn QR không hợp lệ');}
  const d=this.reader.deployment(contractId);if(d.contractVersion<5)throw new ConflictException('Contract chưa hỗ trợ đơn QR');await this.reader.verify(d.contractId,actor);
  const r=await this.reader.query(actor,'order_context',[nativeToScVal(merchantAddress,{type:'address'}),nativeToScVal(orderId)],contractId);if(!Array.isArray(r.value)||r.value.length!==2||typeof r.value[1]!=='bigint'||r.value[1]<0n||!Number.isSafeInteger(r.ledger)||r.ledger<1)throw new ServiceUnavailableException('Chưa xác minh được đơn hàng');const [value,time]=r.value;
  const projection=await this.db.orderProjection.findUnique({where:{network_contractId_merchantAddress_orderId:{network:'testnet',contractId,merchantAddress,orderId}}});if(projection&&projection.ledger>BigInt(r.ledger))throw new ServiceUnavailableException('Dữ liệu đơn cũ hơn lần xác nhận trước');
  const order=value===null?null:decodeOrder(value,merchantAddress,orderId,d.sacId);if(projection?.paidAt&&(order?.paidAt!==projection.paidAt.toString()||order.paidFundId!==projection.paidFundId?.toString()||order.paidRequestId!==projection.paidRequestId?.toString()))throw new ServiceUnavailableException('Biên nhận đã xác nhận chưa khớp dữ liệu đọc lại');
  return {contractId,order:order?{...order,...(this.fx?{fx:await this.fx.verifyOrderMetadata(contractId,order,projection?.createdTxHash??null,r.ledger,actor).catch(()=>({status:'MISSING'} as const))}:{}),txHash:projection?.paidTxHash??null}:null,chainTimestamp:time.toString(),ledger:String(r.ledger)};
 }
 async authorize(actor:string,action:MerchantAction){if(action.input.recipient!==actor||!validOrderId(action.input.orderId))throw new ForbiddenException('Chỉ cửa hàng ký tạo đơn nhận về chính ví của mình');const r=await this.get(actor,action.input.contractId,actor,action.input.orderId);if(r.order)throw new ConflictException('Mã đơn đã tồn tại; dùng mã mới');}
 async payable(actor:string,contractId:string,reference:OrderRef,input:DirectRequestInput,expiresAt?:string){const r=await this.get(actor,contractId,reference.merchantAddress,reference.orderId),o=r.order;if(!o||o.paidAt||BigInt(r.chainTimestamp)>=BigInt(o.expiresAt))throw new ConflictException('Đơn không tồn tại, đã trả hoặc đã hết hạn');if(o.fx&&o.fx.status!=='NONE'&&(o.fx.status!=='VERIFIED'||!hasFxMarker(input.memo)))throw new ConflictException('Thông tin quy đổi cần được xác minh và gắn vào bản xem lại QR trước khi ký');if(input.recipient!==o.merchantAddress||input.amountAtomic!==o.amountAtomic||(expiresAt&&expiresAt!==o.expiresAt))throw new ConflictException('Người nhận, số tiền hoặc hạn dùng không khớp đơn');return o;}
 async list(merchantAddress:string):Promise<Array<OrderView&{contractId:string}>>{const rows=await this.db.orderProjection.findMany({where:{network:'testnet',merchantAddress},orderBy:[{createdAt:'desc'},{id:'desc'}],take:20});return rows.map(r=>({contractId:r.contractId,merchantAddress:r.merchantAddress,orderId:r.orderId,token:r.token,amountAtomic:r.amountAtomic.toString(),createdAt:r.createdAt.toString(),expiresAt:r.expiresAt.toString(),paidAt:r.paidAt?.toString()??null,paidFundId:r.paidFundId?.toString()??null,paidRequestId:r.paidRequestId?.toString()??null,txHash:r.paidTxHash}));}
}
