import 'reflect-metadata';
import {afterAll,beforeAll,describe,it,expect,vi} from 'vitest';
import {randomUUID,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {config} from 'dotenv';
import {Pool} from 'pg';
import {PrismaPg} from '@prisma/adapter-pg';
import {Keypair} from '@stellar/stellar-sdk';
import {PrismaClient} from '../src/generated/prisma/client';
import {assertLocalTestDatabase} from './helpers/local-database';
import {TripsService} from '../src/modules/trips/trips.service';
import {UploadsService} from '../src/storage/uploads.service';
import type {StoragePort} from '../src/storage/s3-storage.service';
import type {AppConfig} from '../src/config/env';
config({path:resolve(__dirname,'../../.env'),quiet:true});
const schema=`tourpay_test_${randomUUID().replaceAll('-','')}`,url=assertLocalTestDatabase(process.env.DATABASE_URL??'');url.searchParams.set('schema',schema);
const pool=new Pool({connectionString:url.toString(),connectionTimeoutMillis:5000}),db=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString(),connectionTimeoutMillis:5000},{schema})});let created=false;
const settings:AppConfig={host:'127.0.0.1',port:3001,databaseUrl:url.toString(),feOrigin:'http://localhost:3000',networkPassphrase:'testnet',rpcUrl:'http://localhost',storage:{endpoint:'http://localhost',region:'us-east-1',bucket:'private',accessKeyId:'test',secretAccessKey:'test',ticketSecret:'a'.repeat(64)}};
const bytes=Buffer.from('%PDF-1.7\nReceipt\n%%EOF'),decl={fileName:'bill.pdf',mimeType:'application/pdf',size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
async function fixture(){
 const owner=await db.user.create({data:{walletAddress:Keypair.random().publicKey()}}),member=await db.user.create({data:{walletAddress:Keypair.random().publicKey()}}),outsider=await db.user.create({data:{walletAddress:Keypair.random().publicKey()}}),invited=await db.user.create({data:{walletAddress:Keypair.random().publicKey()}});
 const trip=await db.trip.create({data:{ownerId:owner.id,name:'Receipts',members:{create:[{userId:owner.id,acceptedAt:new Date()},{userId:member.id,acceptedAt:new Date()},{userId:invited.id}]}}}),actor={userId:owner.id,address:owner.walletAddress,sessionBinding:'a'.repeat(64)},other={userId:outsider.id,address:outsider.walletAddress,sessionBinding:'b'.repeat(64)},objects=new Map<string,{body:Buffer;mime:string;sha256:string}>(),control={badHead:false,puts:0};
 const storage:StoragePort={put:async(key,body,mime,sha256)=>{control.puts++;objects.set(key,{body,mime,sha256});},head:async key=>{const o=objects.get(key)!;return {size:control.badHead?-1:o.body.length,mimeType:o.mime,sha256:o.sha256};},get:async key=>objects.get(key)!.body};
 return {trip,actor,other,member:{userId:member.id,address:member.walletAddress,sessionBinding:'c'.repeat(64)},invited:{userId:invited.id,address:invited.walletAddress,sessionBinding:'d'.repeat(64)},control,service:new UploadsService(db,new TripsService(db),storage,settings)};
}
describe('private receipt uploads in PostgreSQL',()=>{
 beforeAll(async()=>{await pool.query(`CREATE SCHEMA "${schema}"`);created=true;execFileSync(process.execPath,[require.resolve('prisma/build/index.js'),'migrate','deploy'],{cwd:resolve(__dirname,'..'),env:{...process.env,DATABASE_URL:url.toString()},stdio:'pipe',timeout:30000});await db.$connect();},45000);
 afterAll(async()=>{try{await db.$disconnect();if(created)await pool.query(`DROP SCHEMA "${schema}" CASCADE`);}finally{await pool.end();}});
 it('validates uploaded objects before completion, binds byte identity and permits only accepted group members to read',async()=>{
  const f=await fixture(),g=await f.service.presign(f.actor,f.trip.id,decl);const result=await f.service.upload(f.actor,g.uploadId,g.token,bytes,decl.mimeType);expect(result.sha256).toBe(decl.sha256);expect((await db.receiptUpload.findUnique({where:{id:g.uploadId}}))?.status).toBe('COMPLETE');
  const grant=await f.service.downloadGrant(f.member,g.uploadId);expect((await f.service.download(f.member,g.uploadId,grant.token)).bytes).toEqual(bytes);await expect(f.service.download(f.actor,g.uploadId,grant.token)).rejects.toThrow();await expect(f.service.upload(f.actor,g.uploadId,g.token,bytes,decl.mimeType)).rejects.toThrow();expect(f.control.puts).toBe(1);
 });
 it('rejects outsiders, invited-only wallets and unauthorized upload completion',async()=>{
  const f=await fixture();for(const actor of [f.other,f.invited])await expect(f.service.presign(actor,f.trip.id,decl)).rejects.toThrow();const g=await f.service.presign(f.actor,f.trip.id,decl);await expect(f.service.upload(f.member,g.uploadId,g.token,bytes,decl.mimeType)).rejects.toThrow();await expect(f.service.upload(f.actor,g.uploadId,'b'.repeat(64),bytes,decl.mimeType)).rejects.toThrow();expect(f.control.puts).toBe(0);
 });
 it('does not complete mismatched, expired or unverifiable bytes and rejects arbitrary object keys',async()=>{
  const f=await fixture();await expect(f.service.presign(f.actor,f.trip.id,{...decl,objectKey:'other/secret'})).rejects.toThrow();const g=await f.service.presign(f.actor,f.trip.id,decl);
  await expect(f.service.upload(f.actor,g.uploadId,g.token,Buffer.from('wrong'),decl.mimeType)).rejects.toThrow();expect(f.control.puts).toBe(0);f.control.badHead=true;await expect(f.service.upload(f.actor,g.uploadId,g.token,bytes,decl.mimeType)).rejects.toThrow();expect((await db.receiptUpload.findUnique({where:{id:g.uploadId}}))?.status).toBe('PENDING');
  await db.receiptUpload.update({where:{id:g.uploadId},data:{expiresAt:new Date(0)}});await expect(f.service.upload(f.actor,g.uploadId,g.token,bytes,decl.mimeType)).rejects.toThrow();await expect(f.service.downloadGrant(f.actor,g.uploadId)).rejects.toThrow();
 });
 it('never renews a grant over a concurrently completed immutable receipt',async()=>{
  const f=await fixture(),g=await f.service.presign(f.actor,f.trip.id,decl),original=db.receiptUpload.findUnique.bind(db.receiptUpload);
  const spy=vi.spyOn(db.receiptUpload,'findUnique').mockImplementationOnce((async (args:Parameters<typeof original>[0])=>{const stale=await original(args);await f.service.upload(f.actor,g.uploadId,g.token,bytes,decl.mimeType);return stale;}) as unknown as typeof original);
  try{const renewed=await f.service.presign(f.actor,f.trip.id,decl);expect(renewed.receipt?.id).toBe(g.uploadId);expect((await original({where:{id:g.uploadId}}))?.status).toBe('COMPLETE');expect(f.control.puts).toBe(1);}finally{spy.mockRestore();}
 });
 it('allows another accepted member to reclaim only an expired incomplete declaration',async()=>{
  const f=await fixture(),g=await f.service.presign(f.actor,f.trip.id,decl);await expect(f.service.presign(f.member,f.trip.id,decl)).rejects.toThrow();await db.receiptUpload.update({where:{id:g.uploadId},data:{expiresAt:new Date(0)}});
  const next=await f.service.presign(f.member,f.trip.id,decl);await expect(f.service.upload(f.actor,g.uploadId,g.token,bytes,decl.mimeType)).rejects.toThrow();await f.service.upload(f.member,next.uploadId,next.token,bytes,decl.mimeType);expect(f.control.puts).toBe(1);
 });
 it('binds upload and download capabilities to the exact validated login session',async()=>{
  const f=await fixture(),g=await f.service.presign({...f.actor,sessionBinding:'a'.repeat(64)},f.trip.id,decl);
  await expect(f.service.upload({...f.actor,sessionBinding:'b'.repeat(64)},g.uploadId,g.token,bytes,decl.mimeType)).rejects.toThrow();
  await f.service.upload({...f.actor,sessionBinding:'a'.repeat(64)},g.uploadId,g.token,bytes,decl.mimeType);
  const grant=await f.service.downloadGrant({...f.actor,sessionBinding:'a'.repeat(64)},g.uploadId);await expect(f.service.download({...f.actor,sessionBinding:'b'.repeat(64)},g.uploadId,grant.token)).rejects.toThrow();
 });

});
