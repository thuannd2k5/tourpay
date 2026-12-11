import {lstat,realpath} from 'node:fs/promises';import {resolve,dirname,basename,sep,relative} from 'node:path';
import {canonicalJson} from '../fx/fx-binding';import {hashValue,stableId} from '../simulated-money/fiat-ledger.service';
import {assertRecoveryDestination,type PortableRecoveryEvent} from './recovery-snapshot';import type {OperatorEnvironment} from './operator-target';
const same=(a:unknown,b:unknown)=>canonicalJson(a)===canonicalJson(b);
export async function assertJournalDestination(source:string,target:string,namespace:string){
 const s=resolve(source),t=resolve(target),fold=(v:string)=>process.platform==='win32'?v.toLowerCase():v;
 if(basename(t)!=='journal'||basename(dirname(t))!==namespace||!/^tourpay_(restore|recovery)_[a-f0-9]{32}$/.test(namespace))throw Error('Recovery journal namespace differs from target');
 let targetPhysical:string|undefined;for(let p=t;;p=dirname(p)){try{if((await lstat(p)).isSymbolicLink())throw Error('Recovery journal ancestor is a symbolic link or junction');targetPhysical??=resolve(await realpath(p),relative(p,t));}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}if(dirname(p)===p)break;}
 let sourcePhysical=s;try{sourcePhysical=await realpath(s);}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 if(fold(targetPhysical??t)===fold(sourcePhysical)||fold(targetPhysical??t).startsWith(fold(sourcePhysical)+sep)||fold(sourcePhysical).startsWith(fold(targetPhysical??t)+sep))throw Error('Recovery journal aliases source');
}
export function assertEventSubset(older:ReadonlyArray<Pick<PortableRecoveryEvent,'eventKey'|'digest'|'committed'>>,newer:ReadonlyArray<Pick<PortableRecoveryEvent,'eventKey'|'digest'|'committed'>>){const map=new Map(newer.map(e=>[e.eventKey,e]));for(const old of older){const n=map.get(old.eventKey);if(!n||n.digest!==old.digest||old.committed&&!n.committed)throw Error('Recovery snapshot regresses checkpoint event: '+old.eventKey);}}
export function assertMatchingFinalProof(saved:{status:string;ledger?:string},live:{status:string;ledger?:string}){if(live.status!=='UNKNOWN'&&(saved.status!==live.status||saved.ledger!==live.ledger))throw Error('Chain contradicts durable final receipt');}
export function nativeCommitProof(key:string,snapshot:unknown){const s=snapshot as Record<string,unknown>;
 if(key.startsWith('fiat:'))return {journalId:stableId('journal:'+key.slice(5)),payloadHash:hashValue(s)};
 if(key.startsWith('mapping:'))return {userId:s.userId};if(key.startsWith('hold:'))return {holdId:s.id};if(key.startsWith('release:'))return {holdId:s.holdId};if(key.startsWith('accept:'))return {rampId:s.id};
 if(/^(prepared|signed|receipt):/.test(key))return {rampId:s.rampId,attemptId:s.attemptId};if(/^(claim|cancel|cancel-request|provider-reject|payout):/.test(key))return {rampId:s.rampId};throw Error('Unknown recovered commit proof');
}
export interface ResumeRecord {snapshotFile:string;sha256:string;targetDatabase:string;targetIdentity:string;targetJournalDir:string;sourceEnvironment:OperatorEnvironment;paused:true;objectPrefix:string;checkpointJournal?:{payload:string;sha256:string}}
export function assertResumeRecord(record:ResumeRecord,path:string,sourceUrl:string,environment:OperatorEnvironment){
 if(!record||!same(record.sourceEnvironment,environment)||record.paused!==true||!/^[a-f0-9]{64}$/.test(record.sha256)||!/^tourpay_restore_[a-f0-9]{32}$/.test(record.targetDatabase)||resolve(path)!==resolve('.local/recovery',record.targetDatabase,'restore.json')||resolve(record.targetJournalDir)!==resolve('.local/recovery',record.targetDatabase,'journal')||record.objectPrefix!=='restore-check/'+record.targetDatabase.slice(16)+'/')throw Error('Unowned recovery resume record');
 const target=new URL(sourceUrl);target.pathname='/'+record.targetDatabase;target.searchParams.set('schema','public');assertRecoveryDestination(sourceUrl,target.toString(),environment.identity,record.targetIdentity);return target.toString();
}

export function policyRecoverySelection(ids:string[],explicit?:string){const unique=[...new Set(ids)];if(explicit&&!unique.includes(explicit))throw Error('Selected recovery policy is not in verified history');return {required:unique.length>1&&!explicit,selected:explicit??(unique.length===1?unique[0]:undefined)};}
