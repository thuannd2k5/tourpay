import {assertJournalDestination,nativeCommitProof,assertMatchingFinalProof,policyRecoverySelection} from './recovery-validation';
import {readRecoveryCheckpoint,validateRecoveryCheckpoint,orderRecoveryModels} from './recovery-checkpoint';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient,type Prisma,type TransactionStatus} from '../../generated/prisma/client';
import {Networks,StrKey} from '@stellar/stellar-sdk';
import {createHash} from 'node:crypto';import {mkdir,readFile,writeFile} from 'node:fs/promises';import {resolve,dirname} from 'node:path';
import type {AppConfig} from '../../config/env';import type {FiatCurrency,FxQuoteView} from '@tourpay/shared-types';
import {quoteDeposit,quoteWithdrawal} from '@tourpay/validators';
import {canonicalJson} from '../fx/fx-binding';import {FiatLedgerService,hashValue,stableId} from '../simulated-money/fiat-ledger.service';
import type {OperatorEnvironment} from './operator-target';import {SimulationRecoveryJournal} from './recovery-journal';
import {verifyRecoverySnapshot,assertRecoveryDestination,type PortableRecoveryEvent} from './recovery-snapshot';
import {checkPayment,verifyStoredPaymentProof,type ExpectedPayment,type ClassicProofResult} from './classic-payment-proof';
import {withdrawalMemo} from './withdrawal-builder';
interface Mapping {userId:string;walletAddress:string;simulation:true}
interface Accepted {id:string;ownerUserId:string;clientRequestId:string;ownerWallet:string;quote:FxQuoteView;channel:'BANK'|'MONEYGRAM';reserveAddress:string;fiatHoldId:string|null;direction?:'WITHDRAW'}
interface Prepared {rampId:string;attemptId:string;unsignedXdr:string;expected:ExpectedPayment;intentId?:string;intent?:{actor:string;action:string;actionInput:Prisma.InputJsonObject;clientRequestId:string;capabilityHash:string;payloadHash:string;unsignedXdr:string;txHash:string;expiresAt:string}}
interface FiatEffect {kind:'GRANT'|'DEBIT'|'CREDIT';currency:FiatCurrency;amountMinor:string;from:string;to:string;ownerUserId:string;ownerWallet:string}
type HoldState='ACTIVE'|'COMMITTED'|'RELEASED';
export interface Model {r:Accepted;direction:'DEPOSIT'|'WITHDRAW';p?:Prepared;signedXdr:string|null;result:ClassicProofResult;status:string;holdState:HoldState;intentStatus:TransactionStatus;fiat?:{key:string;snapshot:FiatEffect};createdAt:Date}
export interface ReplayRecoveryOptions {sourceUrl:string;targetUrl:string;sourceEnvironment:OperatorEnvironment;targetIdentity:string;sourceJournalDir:string;targetJournalDir:string;snapshotPayload:string;expectedSnapshotSha256:string;lookup:(e:ExpectedPayment)=>Promise<ClassicProofResult>;activePolicyId?:string}
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const same=(a:unknown,b:unknown)=>canonicalJson(a)===canonicalJson(b);
const address=(v:string)=>StrKey.isValidEd25519PublicKey(v);
const json=(v:unknown)=>v as Prisma.InputJsonValue;
const eventDigest=(key:string,snapshot:unknown)=>hashValue({version:1,eventKey:key,snapshot});
const accountId=(owner:string,currency:string)=>stableId('fiat:'+owner+':'+currency);
function fiatEffect(r:Accepted,kind:'DEBIT'|'CREDIT'):FiatEffect{const user=accountId(r.ownerUserId,r.quote.currency),clearing=accountId('CLEARING',r.quote.currency);return {kind,currency:r.quote.currency,amountMinor:r.quote.localMinor,from:kind==='DEBIT'?user:clearing,to:kind==='DEBIT'?clearing:user,ownerUserId:r.ownerUserId,ownerWallet:r.ownerWallet};}
function positive(v:string){if(!/^[1-9][0-9]{0,18}$/.test(v)||BigInt(v)>9223372036854775807n)throw Error('Invalid replay minor amount');}
export async function replayRecovery(o:ReplayRecoveryOptions){
 const snapshot=verifyRecoverySnapshot(o.snapshotPayload,o.expectedSnapshotSha256,o.sourceEnvironment),target=assertRecoveryDestination(o.sourceUrl,o.targetUrl,o.sourceEnvironment.identity,o.targetIdentity),sourceUrl=new URL(o.sourceUrl);
 if(sourceUrl.pathname.slice(1)!==o.sourceEnvironment.databaseName||(sourceUrl.searchParams.get('schema')??'public')!==o.sourceEnvironment.schemaName)throw Error('Source manifest differs from configured source');
 const targetDir=resolve(o.targetJournalDir);await assertJournalDestination(o.sourceJournalDir,targetDir,target.schemaName==='public'?target.databaseName:target.schemaName);
 const environment:OperatorEnvironment={...o.sourceEnvironment,identity:o.targetIdentity,...target},metadataPath=resolve(dirname(targetDir),'recovery.json');
 let metadata:{sourceSha256:string;targetEnvironment:OperatorEnvironment}|undefined;try{metadata=JSON.parse(await readFile(metadataPath,'utf8'));}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
 if(metadata&&(!same(metadata.targetEnvironment,environment)||metadata.sourceSha256!==o.expectedSnapshotSha256))throw Error('Recovery target belongs to another pinned snapshot');
 if(!metadata){await mkdir(dirname(targetDir),{recursive:true,mode:0o700});await writeFile(metadataPath,canonicalJson({sourceSha256:o.expectedSnapshotSha256,targetEnvironment:environment,sourceEnvironment:o.sourceEnvironment,paused:true})+'\n',{flag:'wx',mode:0o600});}
 const journal=new SimulationRecoveryJournal(targetDir),existing=await journal.inspect(),events=new Map(snapshot.events.map(e=>[e.eventKey,e]));
 for(const e of existing.events){if(e.eventKey==='environment')continue;const input=events.get(e.eventKey);if(input&&!same(input.snapshot,e.snapshot))throw Error('Target journal conflicts with source snapshot');if(!input){if(!/^(receipt|payout|fiat:deposit|fiat:withdraw|release|cancel|cancel-request):/.test(e.eventKey))throw Error('Target contains operations outside this recovery snapshot');events.set(e.eventKey,{eventKey:e.eventKey,digest:e.digest,snapshot:e.snapshot,committed:e.committed,...(e.committed?{proof:e.proof}:{})});}}
 const get=(key:string)=>events.get(key),need=(key:string)=>{const e=get(key);if(!e)throw Error('Missing recovery evidence: '+key);return e;};
 const add=(key:string,value:unknown)=>{const old=get(key);if(old){if(!same(old.snapshot,value))throw Error('Conflicting reconstructed event: '+key);return old;}const e:PortableRecoveryEvent={eventKey:key,digest:eventDigest(key,value),snapshot:value,committed:false};events.set(key,e);return e;};
 const mappings=[...events.values()].filter(e=>e.eventKey.startsWith('mapping:')).map(e=>{const m=e.snapshot as Mapping;if(!uuid(m.userId)||!address(m.walletAddress)||m.simulation!==true||e.eventKey!=='mapping:'+m.walletAddress)throw Error('Invalid wallet mapping');return m;});
 const owners=new Map(mappings.map(m=>[m.userId,m.walletAddress]));if(new Set(mappings.map(m=>m.walletAddress)).size!==mappings.length)throw Error('Ambiguous wallet mapping');
 const db=new PrismaClient({adapter:new PrismaPg({connectionString:o.targetUrl},{schema:target.schemaName})});
 try{
  await db.$connect();const names=await db.$queryRaw<Array<{name:string}>>`SELECT current_database() AS name`;if(names[0]?.name!==target.databaseName)throw Error('Connected recovery database mismatch');
  const checkpoint=await readRecoveryCheckpoint(db),targetRamps=checkpoint.ramps,policies=await db.fxRatePolicy.findMany(),policySelection=policyRecoverySelection([...policies.map(p=>p.id),...snapshot.events.filter(e=>e.eventKey.startsWith('accept:')).map(e=>(e.snapshot as Accepted).quote.policy.id)],o.activePolicyId);for(const r of targetRamps)if(!get('accept:'+r.id))throw Error('Recovery target contains newer unknown operations');
  const oldFiat=await db.fiatJournal.findMany();for(const f of oldFiat)if(!get('fiat:'+f.businessKey))throw Error('Checkpoint references missing financial journal');
  const models:Model[]=[];
  for(const event of [...events.values()].filter(e=>e.eventKey.startsWith('accept:'))){
   const r=event.snapshot as Accepted,direction=r.direction??'DEPOSIT',q=r.quote;
   if(!uuid(r.id)||event.eventKey!=='accept:'+r.id||!uuid(r.clientRequestId)||owners.get(r.ownerUserId)!==r.ownerWallet||r.reserveAddress!==environment.reserveAddress||!address(r.reserveAddress)||!['BANK','MONEYGRAM'].includes(r.channel)||!q||!uuid(q.id)||!uuid(q.policy?.id)||q.network!=='testnet'||q.asset!=='USDC'||q.purpose!==direction||!Number.isFinite(Date.parse(q.expiresAt)))throw Error('Invalid accepted recovery operation');
   const conversion=direction==='DEPOSIT'?quoteDeposit(q.currency,q.localMinor,q.policy):quoteWithdrawal(q.currency,q.usdcAtomic,q.policy);
   if(conversion.localMinor!==q.localMinor||conversion.usdcAtomic!==q.usdcAtomic||conversion.rounding!==q.rounding||BigInt(q.usdcAtomic)>(direction==='DEPOSIT'?50000000n:200000000n))throw Error('Recovery quote mismatch');
   const prepared=get('prepared:'+r.id),p=prepared?.snapshot as Prepared|undefined,signed=get('signed:'+r.id)?.snapshot as {rampId:string;attemptId:string;txHash:string;signedXdr:string}|undefined;
   if(!event.committed&&!targetRamps.some(x=>x.id===r.id)&&!p)throw Error('Uncommitted acceptance requires manual resolution');
   let result:ClassicProofResult={status:'UNKNOWN'};
   if(p){
    const e=p.expected,memo=direction==='WITHDRAW'?withdrawalMemo(r.id):createHash('sha256').update('tourpay:demo:deposit:'+r.id+':1').digest('hex');
    if(p.rampId!==r.id||p.attemptId!==stableId('attempt:'+r.id)||e.network!==Networks.TESTNET||e.source!==(direction==='DEPOSIT'?r.reserveAddress:r.ownerWallet)||e.destination!==(direction==='DEPOSIT'?r.ownerWallet:r.reserveAddress)||e.amountAtomic!==q.usdcAtomic||e.memoHash!==memo)throw Error('Prepared recovery body mismatch');
    checkPayment(p.unsignedXdr,e,false);if(signed){if(signed.rampId!==r.id||signed.attemptId!==p.attemptId||signed.txHash!==e.txHash)throw Error('Signed recovery link mismatch');checkPayment(signed.signedXdr,e);}
    if(direction==='WITHDRAW'){const i=p.intent;if(!i||p.intentId!==stableId('withdraw-intent:'+r.id)||i.actor!==r.ownerWallet||i.action!=='RAMP_WITHDRAW'||!uuid(i.clientRequestId)||!/^[a-f0-9]{64}$/.test(i.capabilityHash)||!/^[a-f0-9]{64}$/.test(i.payloadHash)||i.unsignedXdr!==p.unsignedXdr||i.txHash!==e.txHash||Date.parse(i.expiresAt)!==Number(e.maxTime)*1000||!same(i.actionInput,{rampId:r.id,reserveAddress:r.reserveAddress,amountAtomic:q.usdcAtomic}))throw Error('Withdrawal intent recovery mismatch');}
    const receipt=get('receipt:'+r.id),saved=receipt?verifyStoredPaymentProof(e,(receipt.snapshot as {result:ClassicProofResult}).result):undefined;
    let live:ClassicProofResult;try{live=await o.lookup(e);if(live.status!=='UNKNOWN')verifyStoredPaymentProof(e,live);}catch{live={status:'UNKNOWN'};}
    if(saved)assertMatchingFinalProof(saved,live);result=saved??live;
    if(result.status!=='UNKNOWN')add('receipt:'+r.id,{rampId:r.id,attemptId:p.attemptId,txHash:e.txHash,result});
   }
   const cancel=get('cancel:'+r.id),request=get('cancel-request:'+r.id),reject=get('provider-reject:'+r.id);let status:string,intentStatus:TransactionStatus='PREPARED',holdState:HoldState='ACTIVE';let effect:Model['fiat'];
   if(result.status==='SUCCESS'){
    if(direction==='DEPOSIT'){status='COMPLETED';holdState='COMMITTED';effect={key:'deposit:'+r.id,snapshot:fiatEffect(r,'DEBIT')};}
    else{
     const payout=get('payout:'+r.id),v=payout?.snapshot as {rampId:string;proofDigest:string;channel:string;currency:string;localMinor:string;authorization?:string;authorizedBy?:string}|undefined;
     if(v&&(v.rampId!==r.id||v.proofDigest!==result.digest||v.channel!==r.channel||v.currency!==q.currency||v.localMinor!==q.localMinor))throw Error('Recovery payout differs from frozen proof');
     if(r.channel==='MONEYGRAM'&&v&&(v.authorization!=='OWNER_CASH_CLAIM'||v.authorizedBy!==r.ownerUserId))throw Error('MoneyGram recovery lacks owner claim authorization');
     if(r.channel==='BANK'||v){status='COMPLETED';effect={key:'withdraw:'+r.id,snapshot:fiatEffect(r,'CREDIT')};if(!payout)add('payout:'+r.id,{rampId:r.id,proofDigest:result.digest,channel:r.channel,localMinor:q.localMinor,currency:q.currency});}else status='CASH_READY';
     intentStatus='SUCCESS';
    }
   }else if(result.status==='FAILED'||result.status==='PROVEN_ABSENT'){
    status=direction==='WITHDRAW'&&request&&result.status==='PROVEN_ABSENT'?'CANCELLED':'FAILED';holdState='RELEASED';intentStatus=result.status==='PROVEN_ABSENT'?'EXPIRED':'FAILED';if(status==='CANCELLED')add('cancel:'+r.id,{rampId:r.id});
   }else if(!p&&(cancel||reject)){status=cancel?'CANCELLED':'FAILED';holdState='RELEASED';intentStatus='CANCELLED';}
   else if(direction==='DEPOSIT')status=p?'USDC_UNKNOWN':get('claim:'+r.id)?'PROCESSING':'AWAITING_OPERATOR';
   else{const cancelRequested=!!request||!!p&&!prepared!.committed;status=cancelRequested?'CANCEL_REQUESTED':signed?'USDC_UNKNOWN':'AWAITING_SIGNATURE';intentStatus=cancelRequested?'CANCELLED':signed?'UNKNOWN':'PREPARED';if(cancelRequested&&!request)add('cancel-request:'+r.id,{rampId:r.id});}
   if(direction==='DEPOSIT'){
    const h=need('hold:ramp:'+r.id).snapshot as {id:string;accountId:string;amountMinor:string;currency:string;userId:string;ownerWallet:string};
    if(r.fiatHoldId!==stableId('hold:ramp:'+r.id)||h.id!==r.fiatHoldId||h.accountId!==accountId(r.ownerUserId,q.currency)||h.amountMinor!==q.localMinor||h.currency!==q.currency||h.userId!==r.ownerUserId||h.ownerWallet!==r.ownerWallet)throw Error('Recovery hold mismatch');
    if(p&&!get('claim:'+r.id))throw Error('Deposit recovery lacks claim');if(holdState==='RELEASED')add('release:'+r.fiatHoldId,{holdId:r.fiatHoldId,action:'RELEASE'});
   }else if(r.fiatHoldId!==null)throw Error('Withdrawal cannot have a fiat hold');
   if(effect)add('fiat:'+effect.key,effect.snapshot);
   models.push({r,direction,p,signedXdr:signed?.signedXdr??null,result,status,holdState,intentStatus,fiat:effect,createdAt:new Date((p?.expected.createdAt??Math.floor(Date.parse(snapshot.createdAt)/1000))*1000)});
  }
  validateRecoveryCheckpoint(checkpoint,models,events);
  const effects:Array<{key:string;snapshot:FiatEffect;event:PortableRecoveryEvent}>=[];
  for(const e of events.values()){if(!e.eventKey.startsWith('fiat:'))continue;const f=e.snapshot as FiatEffect,key=e.eventKey.slice(5);positive(f.amountMinor);if(!['VND','THB'].includes(f.currency)||owners.get(f.ownerUserId)!==f.ownerWallet)throw Error('Unmapped fiat recovery entry');
   if(f.kind==='GRANT'){
    const user=accountId(f.ownerUserId,f.currency),treasury=accountId('TREASURY',f.currency);if(key!=='grant:'+f.ownerWallet+':'+f.currency||f.amountMinor!==(f.currency==='VND'?'500000':'100000')||f.from!==treasury||f.to!==user||!e.committed&&!oldFiat.some(x=>x.businessKey===key&&x.payloadHash===hashValue(f)))throw Error('Ambiguous or invalid recovered grant');
   }else{const m=models.find(m=>m.fiat?.key===key);if(!m||!same(m.fiat!.snapshot,f))throw Error('Fiat effect has no matching final chain authorization');}
   effects.push({key,snapshot:f,event:e});
  }
  // Stage all independent evidence first; the isolated target is never promoted here.
  await journal.stage('environment',environment);for(const e of events.values())if(e.eventKey!=='environment')await journal.stage(e.eventKey,e.snapshot);
  await db.$transaction(async tx=>{
   for(const m of mappings){const owner=await tx.user.findUnique({where:{walletAddress:m.walletAddress}});if(owner&&owner.id!==m.userId)throw Error('Checkpoint wallet UUID differs from source mapping');await tx.user.upsert({where:{id:m.userId},create:{id:m.userId,walletAddress:m.walletAddress},update:{}});await tx.simulationAccess.upsert({where:{userId:m.userId},create:{userId:m.userId},update:{}});}
   for(const f of effects){const v=f.snapshot;for(const [id,ownerUserId,systemCode] of [[accountId(v.ownerUserId,v.currency),v.ownerUserId,null],[accountId('TREASURY',v.currency),null,'TREASURY'],[accountId('CLEARING',v.currency),null,'CLEARING']] as const)await tx.fiatAccount.upsert({where:{id},create:{id,ownerUserId,systemCode,currency:v.currency},update:{}});}
   // Release checkpoint holds before posting debits. New active holds are added last.
   for(const m of models.filter(m=>m.direction==='DEPOSIT')){const h=await tx.fiatHold.findUnique({where:{id:m.r.fiatHoldId!}});if(h&&h.state==='ACTIVE'&&m.holdState!=='ACTIVE'){await tx.fiatAccount.update({where:{id:h.accountId},data:{heldMinor:{decrement:h.amountMinor}}});await tx.fiatHold.update({where:{id:h.id},data:{state:m.holdState,committedBusinessKey:m.holdState==='COMMITTED'?'deposit:'+m.r.id:null,version:{increment:1}}});}else if(h&&h.state!==m.holdState)throw Error('Recovery would reverse a final hold');}
   for(const f of effects.sort((a,b)=>Number(a.snapshot.kind==='DEBIT')-Number(b.snapshot.kind==='DEBIT'))){const v=f.snapshot,old=await tx.fiatJournal.findUnique({where:{businessKey:f.key},include:{postings:true}});if(old){if(old.id!==stableId('journal:'+f.key)||old.kind!==v.kind||old.currency!==v.currency||old.payloadHash!==hashValue(v)||old.recoveryDigest!==f.event.digest||old.postings.length!==2||!old.postings.some(p=>p.accountId===v.from&&p.amountMinor.toString()==='-'+v.amountMinor)||!old.postings.some(p=>p.accountId===v.to&&p.amountMinor.toString()===v.amountMinor))throw Error('Checkpoint posting mismatch');continue;}const id=stableId('journal:'+f.key);await tx.fiatJournal.create({data:{id,businessKey:f.key,kind:v.kind,currency:v.currency,payloadHash:hashValue(v),recoveryDigest:f.event.digest}});for(const [accountId,amountMinor] of [[v.from,'-'+v.amountMinor],[v.to,v.amountMinor]])await tx.fiatPosting.create({data:{id:stableId('posting:'+id+':'+accountId),journalId:id,accountId:accountId!,currency:v.currency,amountMinor:amountMinor!}});}
   let outgoing=0n;
   for(const m of orderRecoveryModels(models)){const {r,p,result}=m,q=r.quote,policy=await tx.fxRatePolicy.findUnique({where:{id:q.policy.id}});if(policy&&(!same(policy.rates,q.policy.rates)||policy.revision!==q.policy.revision))throw Error('Historical FX policy mismatch');if(!policy)await tx.fxRatePolicy.create({data:{id:q.policy.id,revision:q.policy.revision,rates:json(q.policy.rates)}});
    const quote=await tx.fxQuote.findUnique({where:{id:q.id},include:{policy:true}});if(quote){if(quote.ownerUserId!==r.ownerUserId||quote.purpose!==q.purpose||quote.localMinor.toString()!==q.localMinor||quote.usdcAtomic.toString()!==q.usdcAtomic||quote.currency!==q.currency||quote.policyId!==q.policy.id||quote.consumedBindingKey||quote.consumedRampId&&quote.consumedRampId!==r.id)throw Error('Historical quote differs from frozen ramp');if(!quote.consumedRampId)await tx.fxQuote.update({where:{id:q.id},data:{consumedRampId:r.id}});}else await tx.fxQuote.create({data:{id:q.id,ownerUserId:r.ownerUserId,clientRequestId:stableId('recovered-quote:'+q.id),payloadHash:hashValue({recoveredFromSnapshot:o.expectedSnapshotSha256,quote:q}),purpose:q.purpose,currency:q.currency,localMinor:q.localMinor,usdcAtomic:q.usdcAtomic,rounding:q.rounding,policyId:q.policy.id,expiresAt:new Date(q.expiresAt),consumedRampId:r.id}});
    if(m.direction==='DEPOSIT'){const id=r.fiatHoldId!,old=await tx.fiatHold.findUnique({where:{id}});if(!old){await tx.fiatHold.create({data:{id,accountId:accountId(r.ownerUserId,q.currency),businessKey:'ramp:'+r.id,amountMinor:q.localMinor,state:m.holdState,committedBusinessKey:m.holdState==='COMMITTED'?'deposit:'+r.id:null}});if(m.holdState==='ACTIVE')await tx.fiatAccount.update({where:{id:accountId(r.ownerUserId,q.currency)},data:{heldMinor:{increment:q.localMinor}}});}}
    const data={ownerUserId:r.ownerUserId,clientRequestId:r.clientRequestId,payloadHash:hashValue({quoteId:q.id,channel:r.channel,clientRequestId:r.clientRequestId}),quoteId:q.id,snapshot:json(q),reserveAddress:r.reserveAddress,direction:m.direction,channel:r.channel,status:m.status,fiatHoldId:r.fiatHoldId,errorCode:result.status==='UNKNOWN'&&p?'RECOVERY_PENDING_CHAIN_EVIDENCE':null};
    const oldRamp=await tx.rampOperation.findUnique({where:{id:r.id}});if(oldRamp&&['COMPLETED','FAILED','CANCELLED'].includes(oldRamp.status)&&oldRamp.status!==m.status)throw Error('Recovery would reverse a final operation');await tx.rampOperation.upsert({where:{id:r.id},create:{id:r.id,...data,createdAt:m.createdAt},update:{status:data.status,errorCode:data.errorCode}});
    if(m.direction==='DEPOSIT')await tx.reserveReservation.upsert({where:{rampId:r.id},create:{rampId:r.id,amountAtomic:q.usdcAtomic,state:m.holdState==='COMMITTED'?'SPENT':m.holdState==='RELEASED'?'RELEASED':'ACTIVE'},update:{state:m.holdState==='COMMITTED'?'SPENT':m.holdState==='RELEASED'?'RELEASED':'ACTIVE'}});
    if(p){const e=p.expected;if(m.direction==='WITHDRAW'){const i=p.intent!,cancelled=m.intentStatus==='CANCELLED';await tx.transactionIntent.upsert({where:{id:p.intentId!},create:{id:p.intentId!,userId:r.ownerUserId,network:'testnet',action:'RAMP_WITHDRAW',actionInput:i.actionInput,clientRequestId:i.clientRequestId,capabilityHash:i.capabilityHash,payloadHash:i.payloadHash,unsignedXdr:p.unsignedXdr,txHash:cancelled?null:e.txHash,signedXdr:m.signedXdr,status:m.intentStatus,expiresAt:new Date(Number(e.maxTime)*1000),...(m.signedXdr&&!cancelled?{broadcastAt:m.createdAt}:{}),...(result.status==='SUCCESS'?{confirmedLedger:BigInt(result.ledger)}:{})},update:{status:m.intentStatus,txHash:cancelled?null:e.txHash,signedXdr:m.signedXdr,confirmedLedger:result.status==='SUCCESS'?BigInt(result.ledger):null}});}
     const state=result.status==='PROVEN_ABSENT'?'ABSENT':result.status==='UNKNOWN'?(m.signedXdr?'UNKNOWN':'PREPARED'):result.status;await tx.rampTransferAttempt.upsert({where:{id:p.attemptId},create:{id:p.attemptId,rampId:r.id,intentId:p.intentId??null,source:e.source,txHash:e.txHash,expected:json(e),unsignedXdr:p.unsignedXdr,signedXdr:m.signedXdr,state,expiresAt:new Date(Number(e.maxTime)*1000),proofDigest:result.status==='UNKNOWN'?null:result.digest,...('ledger'in result?{ledger:BigInt(result.ledger)}:{})},update:{state,signedXdr:m.signedXdr,proofDigest:result.status==='UNKNOWN'?null:result.digest,...('ledger'in result?{ledger:BigInt(result.ledger)}:{})}});if(m.direction==='DEPOSIT'&&'ledger'in result&&BigInt(result.ledger)>outgoing)outgoing=BigInt(result.ledger);
    }
   }
   const state=await tx.reserveState.findUnique({where:{id:'circle-usdc-testnet'}});if(state&&state.address!==environment.reserveAddress)throw Error('Checkpoint reserve differs from recovery');await tx.reserveState.upsert({where:{id:'circle-usdc-testnet'},create:{id:'circle-usdc-testnet',address:environment.reserveAddress,outgoingLedger:outgoing},update:{observedAt:null,generation:{increment:1},outgoingLedger:state&&state.outgoingLedger>outgoing?state.outgoingLedger:outgoing}});
   if(o.activePolicyId)await tx.fxRatePolicy.update({where:{id:o.activePolicyId},data:{createdAt:new Date()}});
   const oldEnvironment=await tx.simulationEnvironment.findUnique({where:{key:'circle-usdc-testnet'}});if(oldEnvironment){const {key:unused,...actual}=oldEnvironment;void unused;if(!same(actual,o.sourceEnvironment)&&!same(actual,environment))throw Error('Target environment differs from recovery provenance');}await tx.simulationEnvironment.upsert({where:{key:'circle-usdc-testnet'},create:{key:'circle-usdc-testnet',...environment},update:environment});
  },{isolationLevel:'Serializable',timeout:60000});
  await journal.seal('environment',{identity:environment.identity});for(const e of events.values())if(e.eventKey!=='environment'){const old=existing.events.find(x=>x.eventKey===e.eventKey);if(!old?.committed)await journal.seal(e.eventKey,e.committed?e.proof:nativeCommitProof(e.eventKey,e.snapshot));}
  const configuration={databaseUrl:o.targetUrl,networkPassphrase:Networks.TESTNET,simulation:{enabled:true,reserveAddress:environment.reserveAddress,journalDir:targetDir,databaseIdentity:o.targetIdentity,databaseName:target.databaseName,schemaName:target.schemaName,databasePort:new URL(o.targetUrl).port}} as AppConfig;
  const ledger=new FiatLedgerService(db,configuration,journal);await ledger.assertRecovery();for(const account of await db.fiatAccount.findMany({where:{ownerUserId:{not:null}},include:{postings:true,holds:{where:{state:'ACTIVE'}}}})){const booked=account.postings.reduce((n,p)=>n+BigInt(p.amountMinor.toString()),0n),held=account.holds.reduce((n,h)=>n+BigInt(h.amountMinor.toString()),0n);if(booked!==BigInt(account.bookedMinor.toString())||held!==BigInt(account.heldMinor.toString())||held<0n||booked<held)throw Error('Recovered account totals differ: '+account.id);}
  const pending=models.filter(m=>m.p&&m.result.status==='UNKNOWN').map(m=>m.r.id);return {ready:pending.length===0&&!policySelection.required,policySelectionRequired:policySelection.required,paused:true,sourceUnchanged:true,target:{...target,identity:o.targetIdentity,journalDir:targetDir},pendingOperations:pending,verifiedTransfers:models.filter(m=>m.p&&m.result.status==='SUCCESS').map(m=>({direction:m.direction,txHash:m.p!.expected.txHash,ledger:(m.result as {ledger:string}).ledger,usdcAtomic:m.r.quote.usdcAtomic})),simulation:true};
 }catch(error){if(error&&typeof error==='object')Object.assign(error,{recovery:{stage:'REPLAY_VALIDATION',operationIds:snapshot.events.filter(e=>e.eventKey.startsWith('accept:')).map(e=>e.eventKey.slice(7))}});throw error;}finally{await db.$disconnect();}
}
