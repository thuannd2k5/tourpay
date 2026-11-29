import {BadRequestException,ConflictException,ForbiddenException,Inject,Injectable,NotFoundException,ServiceUnavailableException} from '@nestjs/common';
import {createHash,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import type {PrismaClient,ReceiptUpload} from '../generated/prisma/client';
import {PrismaService} from '../database/prisma.service';
import {TripsService,type TripActor} from '../modules/trips/trips.service';
import {APP_CONFIG} from '../config/config.module';
import type {AppConfig} from '../config/env';
import {S3StorageService,type StoragePort} from './s3-storage.service';
import {validateReceiptDeclaration,validateReceiptBytes,signDownload,verifyDownload} from './receipt-policy';
import type {UploadGrant,DownloadGrant,ReceiptView} from '@tourpay/shared-types';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const uuid=(s:string)=>/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
export type ReceiptActor=TripActor & {sessionBinding:string};
@Injectable()
export class UploadsService {
 constructor(@Inject(PrismaService) readonly db:PrismaClient,@Inject(TripsService) readonly trips:TripsService,@Inject(S3StorageService) readonly storage:StoragePort,@Inject(APP_CONFIG) readonly config:AppConfig){}
 private async member(actor:ReceiptActor,tripId:string){if(!/^[a-f0-9]{64}$/.test(actor.sessionBinding??''))throw new ForbiddenException('Phiên đăng nhập không hợp lệ');const row=await this.trips.record(actor,tripId);if(row.ownerId!==actor.userId&&!row.members.some(m=>m.userId===actor.userId&&m.acceptedAt))throw new ForbiddenException('Chỉ thành viên đã xác nhận được xem hóa đơn');return row;}
 private view(r:ReceiptUpload):ReceiptView{return {id:r.id,fileName:r.fileName,mimeType:r.mimeType,size:r.size,sha256:r.sha256};}
 private async record(actor:ReceiptActor,id:string){if(!uuid(id))throw new NotFoundException('Không tìm thấy tệp');const r=await this.db.receiptUpload.findUnique({where:{id}});if(!r)throw new NotFoundException('Không tìm thấy tệp');await this.member(actor,r.tripId);return r;}
 async presign(actor:ReceiptActor,tripId:string,input:unknown):Promise<UploadGrant>{
  await this.member(actor,tripId);if(!this.config.storage)throw new ServiceUnavailableException('Kho hóa đơn chưa được cấu hình');let d;try{d=validateReceiptDeclaration(input);}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Tệp không hợp lệ');}
  const token=randomBytes(32).toString('hex'),expiresAt=new Date(Date.now()+300000),existing=await this.db.receiptUpload.findUnique({where:{tripId_sha256:{tripId,sha256:d.sha256}}});

  if(existing){
   if(existing.status==='COMPLETE'){
    if(existing.uploaderId!==actor.userId||existing.mimeType!==d.mimeType||existing.size!==d.size)throw new ConflictException('Tệp này đã có trong chuyến đi');
    return {uploadId:existing.id,uploadUrl:'',token:'',expiresAt:expiresAt.toISOString(),receipt:this.view(existing)};
   }
   const expired=existing.expiresAt.getTime()<=Date.now();
   if((existing.uploaderId!==actor.userId&&!expired)||(existing.status==='UPLOADING'&&!expired))throw new ConflictException('Tệp đang có lượt tải chưa hết hạn');
   // Compare the observed lease: a concurrent completion must remain immutable.
   // A rotated object key also isolates a late storage write from the expired lease.
   const renewed=await this.db.receiptUpload.updateMany({where:{id:existing.id,status:existing.status,tokenHash:existing.tokenHash,expiresAt:existing.expiresAt,objectKey:existing.objectKey},data:{...d,uploaderId:actor.userId,sessionBinding:actor.sessionBinding,objectKey:'receipts/'+tripId+'/'+randomUUID(),status:'PENDING',tokenHash:hash(token),expiresAt}});
   if(!renewed.count){const current=await this.db.receiptUpload.findUnique({where:{id:existing.id}});if(current?.status==='COMPLETE'&&current.uploaderId===actor.userId&&current.mimeType===d.mimeType&&current.size===d.size)return {uploadId:current.id,uploadUrl:'',token:'',expiresAt:expiresAt.toISOString(),receipt:this.view(current)};throw new ConflictException('Lượt tải đã thay đổi. Chọn lại tệp để kiểm tra');}
   return {uploadId:existing.id,uploadUrl:'/v1/uploads/'+existing.id,token,expiresAt:expiresAt.toISOString()};
  }
  const id=randomUUID();try{await this.db.receiptUpload.create({data:{id,tripId,uploaderId:actor.userId,sessionBinding:actor.sessionBinding,...d,objectKey:'receipts/'+tripId+'/'+id,tokenHash:hash(token),expiresAt}});}catch(e){if(e&&typeof e==='object'&&'code' in e&&e.code==='P2002')throw new ConflictException('Tệp đã có một lượt tải; hãy thử lại để phục hồi');throw e;}return {uploadId:id,uploadUrl:'/v1/uploads/'+id,token,expiresAt:expiresAt.toISOString()};
 }
 async upload(actor:ReceiptActor,id:string,token:string,bytes:Buffer,mime:string):Promise<ReceiptView>{
  const r=await this.record(actor,id);if(r.uploaderId!==actor.userId||r.sessionBinding!==actor.sessionBinding||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||!timingSafeEqual(Buffer.from(hash(token),'hex'),Buffer.from(r.tokenHash,'hex'))||r.expiresAt.getTime()<=Date.now())throw new ForbiddenException('Lượt tải hết hạn hoặc không thuộc ví này');if(r.status!=='PENDING')throw new ConflictException('Tệp đã hoàn tất hoặc đang tải lên');
  try{if(mime.split(';')[0]!==r.mimeType||!Buffer.isBuffer(bytes))throw Error('Loại tệp không khớp');validateReceiptBytes(bytes,r);}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Tệp không hợp lệ');}
  const claimed=await this.db.receiptUpload.updateMany({where:{id,status:'PENDING',sessionBinding:actor.sessionBinding,tokenHash:r.tokenHash,expiresAt:{gt:new Date()}},data:{status:'UPLOADING'}});if(!claimed.count)throw new ConflictException('Lượt tải đã được xử lý');
  try{await this.storage.put(r.objectKey,bytes,r.mimeType,r.sha256);const head=await this.storage.head(r.objectKey);if(head.size!==r.size||head.mimeType!==r.mimeType||head.sha256!==r.sha256)throw Error('Storage verification mismatch');const finished=await this.db.receiptUpload.updateMany({where:{id,status:'UPLOADING',tokenHash:r.tokenHash},data:{status:'COMPLETE'}});if(!finished.count)throw Error('Upload grant changed');return this.view(r);}catch{await this.db.receiptUpload.updateMany({where:{id,status:'UPLOADING',tokenHash:r.tokenHash},data:{status:'PENDING'}});throw new ServiceUnavailableException('Chưa xác minh được tệp trong kho. Chọn lại cùng tệp để thử tải lại');}
 }
 async downloadGrant(actor:ReceiptActor,id:string):Promise<DownloadGrant>{const r=await this.record(actor,id);if(r.status!=='COMPLETE'||!this.config.storage)throw new ConflictException('Tệp chưa hoàn tất');const now=Date.now();return {downloadUrl:'/v1/uploads/'+id+'/content',token:signDownload(this.config.storage.ticketSecret,id,actor.userId+':'+actor.sessionBinding,now),expiresAt:new Date(now+300000).toISOString()};}
 async download(actor:ReceiptActor,id:string,token:string){const r=await this.record(actor,id);if(r.status!=='COMPLETE'||!this.config.storage)throw new NotFoundException('Tệp chưa hoàn tất');try{verifyDownload(this.config.storage.ticketSecret,token,id,actor.userId+':'+actor.sessionBinding);}catch{throw new ForbiddenException('Quyền tải tệp hết hạn; hãy mở lại hóa đơn');}const bytes=await this.storage.get(r.objectKey);try{validateReceiptBytes(bytes,r);}catch{throw new ServiceUnavailableException('Tệp lưu trữ không khớp mã kiểm tra');}return {bytes,fileName:r.fileName,mimeType:r.mimeType};}
}
