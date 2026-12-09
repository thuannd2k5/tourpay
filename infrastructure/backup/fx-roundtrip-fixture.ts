// Disposable PostgreSQL fixture only. Never selects the application schema/database for restore.
import {execFileSync} from 'node:child_process';
import {randomBytes,randomUUID} from 'node:crypto';
import {Pool} from 'pg';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../be/src/generated/prisma/client';
import {openBackup,sealBackup} from '../../be/src/maintenance/backup-envelope';
export async function roundTripFxFixture(source:string,check:(db:PrismaClient)=>Promise<void>){
 const url=new URL(source),schema=url.searchParams.get('schema')??'',database='tourpay_restore_fx_'+randomUUID().replaceAll('-','');
 if(!['localhost','127.0.0.1'].includes(url.hostname)||url.port!=='55432'||!/^tourpay_test_[a-f0-9]{32}$/.test(schema)||!/^tourpay_restore_fx_[a-f0-9]{32}$/.test(database)||database===url.pathname.slice(1))throw Error('Disposable local fixture required');
 const names=execFileSync('docker',['ps','--filter','publish='+url.port,'--format','{{.Names}}'],{encoding:'utf8',timeout:10000}).trim().split(/\r?\n/);if(names.length!==1||!/^[a-zA-Z0-9_.-]+$/.test(names[0]!))throw Error('Cannot identify local fixture PostgreSQL');
 const docker=(script:string,args:string[]=[],input?:Buffer)=>execFileSync('docker',['exec','-i',names[0]!,'sh','-c',script,'fx-backup-fixture',...args],{input,timeout:45000,maxBuffer:16*1024*1024,stdio:['pipe','pipe','pipe']});
 const dump=docker('exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --schema="$1" --format=custom --no-owner --no-privileges',[schema]),key=randomBytes(32),archive=openBackup(sealBackup({version:1,network:'testnet',createdAt:new Date().toISOString(),schema,databaseDump:dump.toString('base64'),objects:[]},key),key);
 const controlUrl=new URL(url);controlUrl.pathname='/postgres';controlUrl.search='';const control=new Pool({connectionString:controlUrl.toString()});let created=false,restored:PrismaClient|undefined;
 try{await control.query('CREATE DATABASE "'+database+'"');created=true;docker('exec pg_restore --exit-on-error -U "$POSTGRES_USER" -d "$1" --no-owner --no-privileges',[database],Buffer.from(archive.databaseDump,'base64'));const target=new URL(url);target.pathname='/'+database;restored=new PrismaClient({adapter:new PrismaPg({connectionString:target.toString()},{schema})});await check(restored);}
 finally{await restored?.$disconnect();if(created&&/^tourpay_restore_fx_[a-f0-9]{32}$/.test(database)&&database!==url.pathname.slice(1))await control.query('DROP DATABASE "'+database+'"');await control.end();}
}
