import { closeSync, mkdirSync, openSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
export async function withOperatorLock<T>(directory:string,work:()=>Promise<T>):Promise<T> {
  mkdirSync(directory,{recursive:true});
  const path=resolve(directory,'tourpay-operator.lock');let descriptor:number;
  try {descriptor=openSync(path,'wx',0o600);} catch {throw new Error(`Operator lock is held or unavailable: ${path}. Check running operator processes before recovering a stale lock.`);}
  try {writeFileSync(descriptor,JSON.stringify({pid:process.pid,createdAt:new Date().toISOString()}));return await work();}
  finally {closeSync(descriptor);unlinkSync(path);}
}
export function writeJsonAtomic(path:string,value:unknown):void {
  const temporary=`${path}.${randomUUID()}.tmp`;
  try {writeFileSync(temporary,JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'});renameSync(temporary,path);}
  catch(error) {try{unlinkSync(temporary);}catch{ /* The failed write may not have created a temporary file. */ }throw error;}
}
export async function verifyRecordedReceipts(transactions:Record<string,string>,lookup:(hash:string)=>Promise<boolean>):Promise<void> {
  const hashes=[Object.values(transactions)[0],...Object.entries(transactions).filter(([key])=>key.endsWith('-issue')).map(([,hash])=>hash)].filter((value):value is string=>!!value);
  for(const hash of new Set(hashes)) if(!await lookup(hash)) throw new Error('Recorded network receipt is unavailable: check testnet reset/history before selecting --new-environment');
}
