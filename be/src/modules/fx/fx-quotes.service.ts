import {APP_CONFIG} from '../../config/config.module';
import type {AppConfig} from '../../config/env';
import {BadRequestException,ConflictException,ForbiddenException,Inject,Injectable,Optional,NotFoundException,ServiceUnavailableException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {SUPPORTED_FIAT_CURRENCIES,type FxPolicy,type FxQuoteInput,type FxQuoteView} from '@tourpay/shared-types';
import {quoteSpend,quoteDeposit,quoteWithdrawal} from '@tourpay/validators';
import {PrismaService} from '../../database/prisma.service';
import type {PrismaClient,Prisma} from '../../generated/prisma/client';
import type {TripActor} from '../trips/trips.service';
export const fxUuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
type QuoteRow=Prisma.FxQuoteGetPayload<{include:{policy:true}}>;
const rates={VND:{numerator:'25000',denominator:'1'},THB:{numerator:'35',denominator:'1'}};
@Injectable()
export class FxQuotesService {
 constructor(@Inject(PrismaService) readonly db:PrismaClient,@Optional() @Inject(APP_CONFIG) readonly config?:AppConfig){}
 async onModuleInit(){await this.db.fxRatePolicy.upsert({where:{revision:'DEMO-FX-1'},create:{revision:'DEMO-FX-1',rates},update:{}});}
 async assertActor(actor:TripActor){const user=await this.db.user.findUnique({where:{id:actor.userId}});if(!user||user.walletAddress!==actor.address)throw new ForbiddenException('Ví không khớp phiên đăng nhập');}
 async policy(){const p=await this.db.fxRatePolicy.findFirst({orderBy:[{createdAt:'desc'},{id:'desc'}]});if(!p)throw new ServiceUnavailableException('Chưa có tỷ giá mô phỏng');return {id:p.id,revision:p.revision,rates:p.rates as unknown as FxPolicy['rates']};}
 view(q:QuoteRow):FxQuoteView{return {id:q.id,purpose:q.purpose as FxQuoteView['purpose'],currency:q.currency as FxQuoteView['currency'],network:'testnet',asset:'USDC',localMinor:q.localMinor.toString(),usdcAtomic:q.usdcAtomic.toString(),rounding:q.rounding as FxQuoteView['rounding'],policy:{id:q.policy.id,revision:q.policy.revision,rates:q.policy.rates as unknown as FxPolicy['rates']},expiresAt:q.expiresAt.toISOString()};}
 async create(actor:TripActor,input:FxQuoteInput):Promise<FxQuoteView>{
  await this.assertActor(actor);
  if(!input||typeof input!=='object'||Array.isArray(input)||!fxUuid(input.clientRequestId)||!Object.hasOwn(SUPPORTED_FIAT_CURRENCIES,input.currency))throw new BadRequestException('Báo giá không hợp lệ');
  if(input.purpose==='DEPOSIT'||input.purpose==='WITHDRAW'){const access=await this.db.simulationAccess.findUnique({where:{userId:actor.userId}});if(!this.config?.simulation?.enabled||!access?.enabled||actor.address===this.config.simulation.reserveAddress)throw new ForbiddenException('Ví chưa được cấp quyền nạp mô phỏng');}
  if(!['SPEND','DEPOSIT','WITHDRAW'].includes(input.purpose)||Object.keys(input).some(k=>!['clientRequestId','purpose','currency',input.purpose==='WITHDRAW'?'usdcAtomic':'localMinor'].includes(k)))throw new BadRequestException('Sai mục đích hoặc nội dung báo giá');
  const payloadHash=createHash('sha256').update(JSON.stringify({purpose:input.purpose,currency:input.currency,...(input.purpose==='WITHDRAW'?{usdcAtomic:input.usdcAtomic}:{localMinor:input.localMinor})})).digest('hex');
  const key={ownerUserId:actor.userId,clientRequestId:input.clientRequestId},old=await this.db.fxQuote.findUnique({where:{ownerUserId_clientRequestId:key},include:{policy:true}});
  if(old){if(old.payloadHash!==payloadHash)throw new ConflictException('Mã thử lại đã dùng với nội dung khác');return this.view(old);}
  const policy=await this.policy();let conversion;try{conversion=input.purpose==='WITHDRAW'?quoteWithdrawal(input.currency,input.usdcAtomic,policy):(input.purpose==='DEPOSIT'?quoteDeposit:quoteSpend)(input.currency,input.localMinor,policy);if(input.purpose==='WITHDRAW'&&BigInt(conversion.usdcAtomic)>200000000n)throw Error('Withdrawal cap');}catch{throw new BadRequestException('Số tiền quy đổi không hợp lệ');}
  try{return this.view(await this.db.fxQuote.create({data:{...key,...conversion,payloadHash,purpose:input.purpose,policyId:policy.id,expiresAt:new Date(Date.now()+300_000)},include:{policy:true}}));}
  catch(error){if(error&&typeof error==='object'&&'code'in error&&error.code==='P2002'){const row=await this.db.fxQuote.findUniqueOrThrow({where:{ownerUserId_clientRequestId:key},include:{policy:true}});if(row.payloadHash!==payloadHash)throw new ConflictException('Mã thử lại đã dùng với nội dung khác');return this.view(row);}throw error;}
 }
 async getOwned(actor:TripActor,id:string){await this.assertActor(actor);if(!fxUuid(id))throw new BadRequestException('Sai mã báo giá');const q=await this.db.fxQuote.findFirst({where:{id,ownerUserId:actor.userId},include:{policy:true}});if(!q)throw new NotFoundException('Không tìm thấy báo giá');return this.view(q);}
 async consumeForBinding(actor:TripActor,id:string,bindingKey:string){
  await this.getOwned(actor,id);if(!fxUuid(bindingKey))throw new BadRequestException('Sai mã bản xem lại');
  const r=await this.db.fxQuote.updateMany({where:{id,ownerUserId:actor.userId,expiresAt:{gt:new Date()},OR:[{consumedBindingKey:null},{consumedBindingKey:bindingKey}]},data:{consumedBindingKey:bindingKey}});
  if(r.count!==1)throw new ConflictException('Báo giá đã hết hạn hoặc đã dùng');return this.getOwned(actor,id);
 }
}
