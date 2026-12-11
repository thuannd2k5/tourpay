import {createHash,timingSafeEqual} from 'node:crypto';
import {canonicalJson} from '../fx/fx-binding';
import type {OperatorEnvironment} from './operator-target';
import {SimulationRecoveryJournal} from './recovery-journal';
const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
const uuid=(v:string)=>/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export interface PortableRecoveryEvent {eventKey:string;digest:string;snapshot:unknown;committed:boolean;proof?:unknown}
export interface RecoverySnapshot {version:1;network:'testnet';simulation:true;createdAt:string;environment:OperatorEnvironment;events:PortableRecoveryEvent[]}
const MAX_BYTES=64*1024*1024;
export async function exportRecoverySnapshot(journal:SimulationRecoveryJournal,environment:OperatorEnvironment,existingOnly=false){
 const inventory=await journal.inspect(!existingOnly);if(inventory.orphanTemps.length)throw Error('Journal has incomplete temporary writes; pause producers and inspect first');
 const events=inventory.events.map(({eventKey,digest,snapshot,committed,proof})=>({eventKey,digest,snapshot,committed,...(committed?{proof}:{})})).sort((a,b)=>a.eventKey.localeCompare(b.eventKey));
 const value:RecoverySnapshot={version:1,network:'testnet',simulation:true,createdAt:new Date().toISOString(),environment,events},payload=canonicalJson(value)+'\n',sha256=sha(payload);
 verifyRecoverySnapshot(payload,sha256,environment);return {payload,sha256};
}
export function verifyRecoverySnapshot(payload:string,expectedSha256:string,environment:OperatorEnvironment):RecoverySnapshot{
 if(typeof payload!=='string'||Buffer.byteLength(payload)>MAX_BYTES||!/^[a-f0-9]{64}$/.test(expectedSha256)||!timingSafeEqual(Buffer.from(sha(payload),'hex'),Buffer.from(expectedSha256,'hex')))throw Error('Missing or mismatched independently pinned journal checksum');
 const v=JSON.parse(payload) as RecoverySnapshot;
 if(v.version!==1||v.network!=='testnet'||v.simulation!==true||!Number.isFinite(Date.parse(v.createdAt))||!Array.isArray(v.events)||v.events.length>10000||canonicalJson(v.environment)!==canonicalJson(environment))throw Error('Invalid recovery snapshot environment');
 const keys=new Set<string>();for(const e of v.events){if(!e||typeof e.eventKey!=='string'||!e.eventKey||Buffer.byteLength(e.eventKey)>220||keys.has(e.eventKey)||typeof e.committed!=='boolean'||Object.keys(e).some(k=>!['eventKey','digest','snapshot','committed','proof'].includes(k))||(!e.committed&&Object.hasOwn(e,'proof'))||(e.committed&&!Object.hasOwn(e,'proof'))||e.digest!==sha(canonicalJson({version:1,eventKey:e.eventKey,snapshot:e.snapshot})))throw Error('Incomplete or changed recovery event');keys.add(e.eventKey);}
 const manifest=v.events.find(e=>e.eventKey==='environment');if(!manifest?.committed||canonicalJson(manifest.snapshot)!==canonicalJson(environment)||environment.network!=='testnet')throw Error('Missing source environment manifest');
 return v;
}
export function assertRecoveryDestination(sourceUrl:string,targetUrl:string,sourceIdentity:string,targetIdentity:string){
 const s=new URL(sourceUrl),t=new URL(targetUrl),local=(u:URL)=>['postgres:','postgresql:'].includes(u.protocol)&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)&&!u.hash&&!u.pathname.includes('%')&&Array.from(u.searchParams.keys()).every(k=>k==='schema')&&u.searchParams.getAll('schema').length<=1;
 const sourceSchema=s.searchParams.get('schema')??'public',targetSchema=t.searchParams.get('schema')??'public',targetDb=decodeURIComponent(t.pathname.slice(1));
 const isolatedSchema=decodeURIComponent(t.pathname)===decodeURIComponent(s.pathname)&&/^tourpay_recovery_[a-f0-9]{32}$/.test(targetSchema)&&targetSchema!==sourceSchema;
 const isolatedDatabase=/^tourpay_restore_[a-f0-9]{32}$/.test(targetDb)&&decodeURIComponent(t.pathname)!==decodeURIComponent(s.pathname)&&targetSchema==='public';
 if(!local(s)||!local(t)||t.hostname!==s.hostname||t.port!==s.port||t.username!==s.username||t.password!==s.password||!uuid(sourceIdentity)||!uuid(targetIdentity)||sourceIdentity===targetIdentity||(!isolatedSchema&&!isolatedDatabase))throw Error('Recovery requires a new isolated local target and identity; live replacement is forbidden');
 return {databaseName:targetDb,schemaName:targetSchema};
}

export function exportOfflineRecoverySnapshot(journal:SimulationRecoveryJournal,environment:OperatorEnvironment){return exportRecoverySnapshot(journal,environment,true);}
