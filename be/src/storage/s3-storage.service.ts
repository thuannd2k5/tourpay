import {Inject,Injectable,ServiceUnavailableException} from '@nestjs/common';
import {CreateBucketCommand,GetObjectCommand,HeadBucketCommand,HeadObjectCommand,PutObjectCommand,S3Client} from '@aws-sdk/client-s3';
import {APP_CONFIG} from '../config/config.module';
import type {AppConfig} from '../config/env';
export interface StoragePort {put(key:string,body:Buffer,mimeType:string,sha256:string):Promise<void>;head(key:string):Promise<{size:number;mimeType:string;sha256:string}>;get(key:string):Promise<Buffer>}
@Injectable()
export class S3StorageService implements StoragePort {
 readonly client:S3Client|null;
 private bucketReady?:Promise<void>;
 constructor(@Inject(APP_CONFIG) readonly config:AppConfig){const s=config.storage;this.client=s?new S3Client({endpoint:s.endpoint,region:s.region,forcePathStyle:true,credentials:{accessKeyId:s.accessKeyId,secretAccessKey:s.secretAccessKey},maxAttempts:2,requestHandler:{connectionTimeout:5000,requestTimeout:15000}}):null;}
 private storage(){if(!this.config.storage||!this.client)throw new ServiceUnavailableException('Kho hóa đơn chưa được cấu hình');return {client:this.client,storage:this.config.storage};}
 private async ready(){
  const {client,storage}=this.storage();
  this.bucketReady??=(async()=>{try{await client.send(new HeadBucketCommand({Bucket:storage.bucket}),{abortSignal:AbortSignal.timeout(15000)});}catch(e){if(e&&typeof e==='object'&&'$metadata' in e&&(e.$metadata as {httpStatusCode?:number}).httpStatusCode===404){await client.send(new CreateBucketCommand({Bucket:storage.bucket}),{abortSignal:AbortSignal.timeout(15000)});}else throw e;}})().catch(e=>{this.bucketReady=undefined;throw e;});await this.bucketReady;
 }
 async put(key:string,body:Buffer,mimeType:string,sha256:string){await this.ready();const {client,storage}=this.storage();await client.send(new PutObjectCommand({Bucket:storage.bucket,Key:key,Body:body,ContentType:mimeType,ContentLength:body.length,Metadata:{sha256}}),{abortSignal:AbortSignal.timeout(20000)});}
 async head(key:string){const {client,storage}=this.storage();const r=await client.send(new HeadObjectCommand({Bucket:storage.bucket,Key:key}),{abortSignal:AbortSignal.timeout(15000)});return {size:r.ContentLength??-1,mimeType:r.ContentType??'',sha256:r.Metadata?.sha256??''};}
 async get(key:string){const {client,storage}=this.storage();const r=await client.send(new GetObjectCommand({Bucket:storage.bucket,Key:key}),{abortSignal:AbortSignal.timeout(20000)});if(!r.Body||!r.ContentLength||r.ContentLength>10485760)throw new ServiceUnavailableException('Tệp hóa đơn không hợp lệ');return Buffer.from(await r.Body.transformToByteArray());}
}
