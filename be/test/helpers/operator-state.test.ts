import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { verifyRecordedReceipts, withOperatorLock, writeJsonAtomic } from '../../../infrastructure/stellar/operator-state';
const directories:string[]=[];
function directory() {const value=mkdtempSync(resolve(tmpdir(),'tourpay-operator-test-'));directories.push(value);return value;}
afterEach(()=>{for(const path of directories.splice(0)) {if(dirname(resolve(path))!==resolve(tmpdir()) || !basename(path).startsWith('tourpay-operator-test-')) throw new Error('Unsafe test cleanup');rmSync(path,{recursive:true});}});
describe('operator durable state',()=>{
  it('rejects another operator while the lock is held, then releases it',async()=>{
    const path=directory();let finish!:(value:string)=>void;
    const first=withOperatorLock(path,()=>new Promise<string>(resolve=>{finish=resolve;}));
    await Promise.resolve();
    await expect(withOperatorLock(path,async()=> 'second')).rejects.toThrow(/lock/i);
    finish('first');expect(await first).toBe('first');
    expect(await withOperatorLock(path,async()=> 'third')).toBe('third');
  });
  it('releases the lock when work fails',async()=>{
    const path=directory();await expect(withOperatorLock(path,async()=>{throw new Error('operation failed');})).rejects.toThrow('operation failed');
    expect(await withOperatorLock(path,async()=> 'recovered')).toBe('recovered');
  });
  it('atomically replaces JSON without leaving partial temporary files',()=>{
    const path=directory(),file=resolve(path,'state.json');writeJsonAtomic(file,{count:1});writeJsonAtomic(file,{count:2});
    expect(JSON.parse(readFileSync(file,'utf8'))).toEqual({count:2});expect(readdirSync(path)).toEqual(['state.json']);
  });
  it('checks recorded network receipts even during a partial setup',async()=>{
    await expect(verifyRecordedReceipts({'old-issue':'oldhash'},async()=> false)).rejects.toThrow(/reset|history/i);
  });
  it('accepts confirmed receipts or a fresh environment without receipts',async()=>{
    await expect(verifyRecordedReceipts({'env-issue':'hash'},async()=> true)).resolves.toBeUndefined();
    await expect(verifyRecordedReceipts({},async()=> false)).resolves.toBeUndefined();
  });
});
