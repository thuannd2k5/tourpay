import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Asset,Contract,Networks,TransactionBuilder,nativeToScVal,rpc,scValToNative} from '@stellar/stellar-sdk';
import {readConfigForAsset} from './demo-config';
import {balance,ensureNetwork,existingIdentity,keyDirectory,rpcServer,submitOnce} from './operator';
import {withOperatorLock,writeJsonAtomic} from './operator-state';
async function main(){
  await ensureNetwork();
  // This command re-verifies the original M3 proof, independently of the current app deployment.
  const archived=resolve('infrastructure/stellar/fund-deployments/m3-funds-v1.json');
  const deployment=JSON.parse(readFileSync(existsSync(archived)?archived:resolve('infrastructure/stellar/fund-deployment.json'),'utf8')) as {revision:string;contractId:string;sacId:string;contractVersion:number};const demo=readConfigForAsset(deployment.sacId);
  if(deployment.contractVersion!==2||deployment.revision!=='m3-funds-v1')throw new Error('M3 archived deployment is required; use demo:prove:spending for M4');
  const proofPath=resolve('infrastructure/stellar/fund-proof.json');
  if(existsSync(proofPath)&&JSON.parse(readFileSync(proofPath,'utf8')).contractId!==deployment.contractId)throw new Error('Recorded M3 proof targets another contract; refusing to reuse its transaction journals');
  if(deployment.sacId!==demo.sacId)throw new Error('Asset mismatch');
  const people=['an','linh','minh','vy'].map(name=>demo.identities[name]!);
  for(const p of people)existingIdentity(p.name,p.address);
  const owner=people[0]!,id=createHash('sha256').update(`${demo.environmentId}-m3-proof`).digest().readBigUInt64BE()||1n;
  const contract=new Contract(deployment.contractId),addr=(s:string)=>nativeToScVal(s,{type:'address'}),fund=nativeToScVal(id,{type:'u64'}),receipts:Record<string,string>={};
  const call=async(label:string,p:typeof owner,method:string,args:ReturnType<typeof nativeToScVal>[]=[])=>(receipts[label]=await submitOnce(`${demo.environmentId}-m3-proof-${label}`,p.name,p.address,[contract.call(method,addr(p.address),fund,...args)],true));
  await call('create',owner,'create_fund');
  for(const [i,p] of people.entries())if(i>0){await call(`invite-${i}`,owner,'invite_member',[addr(p.address)]);await call(`accept-${i}`,p,'accept_invite');}
  await call('activate',owner,'activate_fund');
  for(const [i,p] of people.entries())await call(`contribute-${i}`,p,'contribute',[nativeToScVal(1000000000n,{type:'i128'})]);
  const tx=new TransactionBuilder(await rpcServer.getAccount(owner.address),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(contract.call('get_fund',fund)).setTimeout(180).build();
  const result=await rpcServer.simulateTransaction(tx);
  if(!rpc.Api.isSimulationSuccess(result)||!result.result)throw new Error('Cannot verify contributed fund');
  const value=scValToNative(result.result.retval) as {balance:bigint;contributions:Record<string,bigint>};
  if(value.balance!==4000000000n||people.some(p=>value.contributions[p.address]!==1000000000n))throw new Error('Four-person contribution proof does not match');
  const check=new TransactionBuilder(await rpcServer.getAccount(owner.address),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(contract.call('reconciliation')).setTimeout(180).build(),reconciled=await rpcServer.simulateTransaction(check);
  if(!rpc.Api.isSimulationSuccess(reconciled)||!reconciled.result)throw new Error('Cannot reconcile contract asset balance');
  const [actual,accounted,excess]=scValToNative(reconciled.result.retval) as bigint[];
  if(actual===undefined||accounted===undefined||excess===undefined||actual<accounted||accounted<value.balance||actual-accounted!==excess)throw new Error('Contract reconciliation failed');
  const memberBalances=await Promise.all(people.map(async p=>({address:p.address,demoUsdBalance:await balance(p.address,new Asset(demo.assetCode,demo.issuer))})));
  const json={network:'testnet',contractId:deployment.contractId,fundId:id.toString(),members:people.map(p=>p.address),balanceAtomic:value.balance.toString(),snapshot:JSON.parse(JSON.stringify(value,(_k,v)=>typeof v==='bigint'?v.toString():v)),reconciliation:{actualAtomic:actual.toString(),accountedAtomic:accounted.toString(),excessAtomic:excess.toString()},memberBalances,ledger:result.latestLedger,receipts};
  writeJsonAtomic(resolve('infrastructure/stellar/fund-proof.json'),json);console.log(JSON.stringify(json));
}
void withOperatorLock(keyDirectory,main).catch(error=>{console.error(error instanceof Error?error.message:'Fund proof failed');process.exitCode=1;});
