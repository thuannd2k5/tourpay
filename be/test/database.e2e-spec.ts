import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { assertLocalTestDatabase } from './helpers/local-database';

config({path:resolve(__dirname,'../../.env'),quiet:true});
const schema = `tourpay_test_${randomUUID().replaceAll('-','')}`;
const url = assertLocalTestDatabase(process.env.DATABASE_URL ?? '');
url.searchParams.set('schema', schema);
const pool = new Pool({connectionString:url.toString(),connectionTimeoutMillis:5000});
const db = new PrismaClient({adapter:new PrismaPg({connectionString:url.toString(),connectionTimeoutMillis:5000}, {schema})});
const wallet = () => `G${randomUUID().replaceAll('-','').toUpperCase()}`.padEnd(56,'A');
let createdSchema = false;

describe('database constraints on a disposable schema', () => {
  beforeAll(async () => {
    console.info('Database setup: create disposable schema');
    await pool.query(`CREATE SCHEMA "${schema}"`);
    createdSchema = true;
    const args = [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'];
    const options = {cwd:resolve(__dirname,'..'),env:{...process.env,DATABASE_URL:url.toString()},stdio:'pipe' as const,timeout:30000};
    console.info('Database setup: first migration');
    execFileSync(process.execPath, args, options);
    console.info('Database setup: connect and seed');
    await db.$connect();
    const probe = await db.user.create({data:{walletAddress:wallet()}});
    console.info('Database setup: repeat migration and verify preserved row');
    execFileSync(process.execPath, args, options); // Re-applying migrations must be safe.
    expect((await db.user.findUniqueOrThrow({where:{id:probe.id}})).walletAddress).toBe(probe.walletAddress);
  }, 60000);
  afterAll(async () => {
    try {
      await db.$disconnect();
      if (!/^tourpay_test_[a-f0-9]{32}$/.test(schema)) throw new Error('Unsafe test schema');
      if (createdSchema) await pool.query(`DROP SCHEMA "${schema}" CASCADE`);
    } finally { await pool.end(); }
  });
  it('rejects two users with the same wallet', async () => {
    const address = wallet();
    await db.user.create({data:{walletAddress:address}});
    await expect(db.user.create({data:{walletAddress:address}})).rejects.toMatchObject({code:'P2002'});
  });
  it('keeps distinct memberships scoped to their own trips', async () => {
    const user = await db.user.create({data:{walletAddress:wallet()}});
    const otherUser = await db.user.create({data:{walletAddress:wallet()}});
    const a = await db.trip.create({data:{name:'A',ownerId:user.id}});
    const b = await db.trip.create({data:{name:'B',ownerId:otherUser.id}});
    await db.tripMember.createMany({data:[{tripId:a.id,userId:user.id},{tripId:b.id,userId:otherUser.id}]});
    expect((await db.tripMember.findMany({where:{tripId:a.id}})).map(member=>member.userId)).toEqual([user.id]);
    expect((await db.tripMember.findMany({where:{tripId:b.id}})).map(member=>member.userId)).toEqual([otherUser.id]);
    await expect(db.tripMember.create({data:{tripId:a.id,userId:user.id}})).rejects.toMatchObject({code:'P2002'});
    await expect(db.tripMember.create({data:{tripId:randomUUID(),userId:user.id}})).rejects.toMatchObject({code:'P2003'});
  });
  it('rejects duplicate transaction hashes within one network', async () => {
    const user = await db.user.create({data:{walletAddress:wallet()}});
    const data = {userId:user.id,network:'testnet',action:'CONTRIBUTE',txHash:'a'.repeat(64),expiresAt:new Date(Date.now()+60000)};
    await db.transactionIntent.create({data});
    await expect(db.transactionIntent.create({data})).rejects.toMatchObject({code:'P2002'});
    await db.transactionIntent.create({data:{...data,txHash:null}});
    await db.transactionIntent.create({data:{...data,txHash:null}});
  });
  it('upserts the same chain event once without losing the ledger integer', async () => {
    const key = {network:'testnet',txHash:'b'.repeat(64),eventIndex:0};
    const data = {...key, ledger:9007199254740993n,payload:{type:'contributed'}};
    await db.chainEvent.upsert({where:{network_txHash_eventIndex:key},create:data,update:{}});
    await db.chainEvent.upsert({where:{network_txHash_eventIndex:key},create:data,update:{}});
    const events = await db.chainEvent.findMany({where:key});
    expect(events).toHaveLength(1);
    expect(events[0]?.ledger).toBe(9007199254740993n);
  });
});
