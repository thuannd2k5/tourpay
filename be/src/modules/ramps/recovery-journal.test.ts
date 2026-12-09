import {afterEach,describe,it,expect} from 'vitest';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {SimulationRecoveryJournal} from './recovery-journal';
const directories:string[]=[];
async function fixture(){const dir=await mkdtemp(join(tmpdir(),'tourpay-ramp-journal-'));directories.push(dir);return {dir,journal:new SimulationRecoveryJournal(dir)};}
afterEach(async()=>{for(const d of directories.splice(0))if(resolve(d).startsWith(join(resolve(tmpdir()),'tourpay-ramp-journal-')))await rm(d,{recursive:true,force:true});});
describe('durable simulation journal',()=>{
 it('persists immutable canonical stages and a linked commit acknowledgement',async()=>{
  const {journal}=await fixture(),first=await journal.stage('grant:alice',{b:2,a:'1'}),again=await journal.stage('grant:alice',{a:'1',b:2});expect(again.digest).toBe(first.digest);
  await expect(journal.stage('grant:alice',{a:'2',b:2})).rejects.toThrow();await journal.seal('grant:alice',{journalId:'j'});const inventory=await journal.inspect();expect(inventory.events).toHaveLength(1);expect(inventory.events[0]?.committed).toBe(true);
 });
 it('rejects truncated, changed, or unlinked files instead of interpreting them as payment proof',async()=>{
  const {journal}=await fixture(),record=await journal.stage('attempt:1',{txHash:'a'.repeat(64)});const raw=JSON.parse(await readFile(record.path,'utf8'));raw.snapshot.txHash='b'.repeat(64);await writeFile(record.path,JSON.stringify(raw));await expect(journal.inspect()).rejects.toThrow();
 });
 it('concurrent exact retries leave one complete file and a staged event stays uncommitted',async()=>{
  const {journal}=await fixture();await Promise.all(Array.from({length:4},()=>journal.stage('hold:1',{amount:'5'})));const r=await journal.inspect();expect(r.events).toHaveLength(1);expect(r.events[0]?.committed).toBe(false);
 });
});
