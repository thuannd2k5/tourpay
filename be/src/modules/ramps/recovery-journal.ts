import {createHash,randomUUID} from 'node:crypto';
import {mkdir,open,readFile,link,unlink,readdir,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {canonicalJson} from '../fx/fx-binding';
const digest=(v:unknown)=>createHash('sha256').update(canonicalJson(v)).digest('hex');
export interface JournalRef {eventKey:string;digest:string;path:string}
export interface JournalEvent extends JournalRef {snapshot:unknown;committed:boolean;proof?:unknown}
type RecordFile={version:1;eventKey:string;snapshot:unknown;digest:string};
export class SimulationRecoveryJournal {
 readonly directory:string;
 constructor(directory:string){this.directory=resolve(directory);}
 private async ready(){await mkdir(this.directory,{recursive:true,mode:0o700});if((await lstat(this.directory)).isSymbolicLink())throw Error('Journal directory cannot be a symbolic link');}
 private name(key:string){if(typeof key!=='string'||!key||Buffer.byteLength(key)>220)throw Error('Invalid journal event key');return createHash('sha256').update(key).digest('hex');}
 private async read(path:string):Promise<RecordFile>{const info=await lstat(path);if(info.isSymbolicLink()||!info.isFile()||info.size>2*1024*1024)throw Error('Invalid private journal file');const raw=await readFile(path,'utf8');if(Buffer.byteLength(raw)>2*1024*1024)throw Error('Journal record too large');const r=JSON.parse(raw) as RecordFile;if(r.version!==1||typeof r.eventKey!=='string'||Object.keys(r).length!==4||digest({version:1,eventKey:r.eventKey,snapshot:r.snapshot})!==r.digest)throw Error('Journal checksum mismatch');return r;}
 private async write(key:string,snapshot:unknown,suffix:string):Promise<JournalRef>{
  await this.ready();const path=join(this.directory,this.name(key)+suffix),body={version:1 as const,eventKey:key,snapshot},record={...body,digest:digest(body)},text=canonicalJson(record)+'\n';if(Buffer.byteLength(text)>2*1024*1024)throw Error('Journal event too large');
  const temporary=join(this.directory,'.tmp-'+randomUUID()),file=await open(temporary,'wx',0o600);
  try{await file.writeFile(text,'utf8');await file.sync();}finally{await file.close();}
  try{await link(temporary,path);}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;const old=await this.read(path);if(old.digest!==record.digest)throw Error('Conflicting immutable journal event',{cause:error});}finally{await unlink(temporary);}
  const stored=await open(path,'r+');try{await stored.sync();}finally{await stored.close();}
  // Flush directory metadata on platforms that expose it; NTFS flushes the stored file handle above.
  try{const dir=await open(this.directory,'r');try{await dir.sync();}finally{await dir.close();}}catch(e){if(process.platform!=='win32'||!['EPERM','EISDIR','EINVAL','ENOTSUP'].includes((e as NodeJS.ErrnoException).code??''))throw e;}
  return {eventKey:key,digest:record.digest,path};
 }
 stage(eventKey:string,snapshot:unknown){return this.write(eventKey,snapshot,'.stage.json');}
 async seal(eventKey:string,proof:unknown){const stage=await this.read(join(this.directory,this.name(eventKey)+'.stage.json'));return this.write(eventKey,{parentDigest:stage.digest,proof},'.commit.json');}
 async inspect(createIfMissing=true):Promise<{events:JournalEvent[];orphanTemps:string[]}>{
  if(createIfMissing)await this.ready();else{const info=await lstat(this.directory);if(info.isSymbolicLink()||!info.isDirectory())throw Error('Existing private journal directory is required');}const names=await readdir(this.directory),events:JournalEvent[]=[],orphanTemps=names.filter(n=>/^\.tmp-[a-f0-9-]+$/.test(n));
  if(names.length>20000||names.some(n=>!/^([a-f0-9]{64}\.(stage|commit)\.json|\.tmp-[a-f0-9-]+)$/.test(n)))throw Error('Unexpected journal inventory');
  for(const name of names.filter(n=>n.endsWith('.stage.json')).sort()){const path=join(this.directory,name),r=await this.read(path);if(this.name(r.eventKey)+'.stage.json'!==name)throw Error('Journal identity mismatch');const commitName=this.name(r.eventKey)+'.commit.json';let proof:unknown;const committed=names.includes(commitName);if(committed){const c=await this.read(join(this.directory,commitName)),s=c.snapshot as {parentDigest?:string;proof?:unknown};if(c.eventKey!==r.eventKey||s.parentDigest!==r.digest)throw Error('Unlinked journal commit');proof=s.proof;}events.push({eventKey:r.eventKey,digest:r.digest,path,snapshot:r.snapshot,committed,...committed?{proof}:{}});}
  if(names.filter(n=>n.endsWith('.commit.json')).length!==events.filter(e=>e.committed).length)throw Error('Orphan journal commit');return {events,orphanTemps};
 }
}
