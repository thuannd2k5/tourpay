import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { assertLocalTestDatabase } from './local-database';
export function testDatabase(prefix:'tourpay_test_'|'tourpay_recovery_'='tourpay_test_') {
  config({path:resolve(__dirname,'../../../.env'),quiet:true});
  const schema=`${prefix}${randomUUID().replaceAll('-','')}`;
  const url=assertLocalTestDatabase(process.env.DATABASE_URL ?? '');url.searchParams.set('schema',schema);
  const pool=new Pool({connectionString:url.toString(),connectionTimeoutMillis:5000});
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString(),connectionTimeoutMillis:5000},{schema})});
  let created=false;
  return {db,url:url.toString(),async start(){
    await pool.query(`CREATE SCHEMA "${schema}"`);created=true;
    execFileSync(process.execPath,[require.resolve('prisma/build/index.js'),'migrate','deploy'],{cwd:resolve(__dirname,'../..'),env:{...process.env,DATABASE_URL:url.toString()},stdio:'pipe',timeout:45000});
    await db.$connect();
  },async stop(){try{await db.$disconnect();if(created && /^tourpay_(test|recovery)_[a-f0-9]{32}$/.test(schema))await pool.query(`DROP SCHEMA "${schema}" CASCADE`);}finally{await pool.end();}}};
}
