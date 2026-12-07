import {createHash} from 'node:crypto';
import {readFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {Asset,Contract,Networks,TransactionBuilder,nativeToScVal,rpc,scValToNative} from '@stellar/stellar-sdk';
import type {RequestAction} from '@tourpay/shared-types';
import {requestCall} from '../../be/src/blockchain/request-call';
import {readConfigForAsset} from './demo-config';
import {balance,ensureNetwork,existingIdentity,keyDirectory,rpcServer,submitOnce} from './operator';
import {withOperatorLock,writeJsonAtomic} from './operator-state';
async function main(){
  await ensureNetwork();
  const deploymentPath=process.argv[2]??'infrastructure/stellar/fund-deployments/m4-spending-v1.json';
  const d=JSON.parse(readFileSync(resolve(deploymentPath),'utf8')) as {network:string;contractVersion:number;contractId:string;sacId:string;wasmHash:string;revision:string};const demo=readConfigForAsset(d.sacId);
  if(d.network!=='testnet'||d.contractVersion!==3||d.sacId!==demo.sacId)throw new Error('Untrusted spending deployment');
  const canonical=JSON.parse(readFileSync(resolve('infrastructure/stellar/fund-deployments',d.revision+'.json'),'utf8'));if(canonical.contractId!==d.contractId||canonical.wasmHash!==d.wasmHash||canonical.sacId!==d.sacId)throw Error('Deployment does not match archived registry');
  const contract=new Contract(d.contractId),entry=(await rpcServer.getLedgerEntries(contract.getFootprint())).entries[0]?.val;
  if(entry?.type!=='contractData'||entry.contractData.val.type!=='scvContractInstance'||entry.contractData.val.instance.executable.type!=='contractExecutableWasm'||Buffer.from(entry.contractData.val.instance.executable.wasmHash.value).toString('hex')!==d.wasmHash)throw new Error('Contract executable mismatch');
  const people=['an','linh','minh','vy'].map(name=>demo.identities[name]!),owner=people[0]!,merchant=demo.identities.merchant!;
  for(const person of [...people,merchant])existingIdentity(person.name,person.address);
  const prefix=`${demo.environmentId}-m4-${d.contractId.slice(0,16)}`,id=createHash('sha256').update(prefix).digest().readBigUInt64BE()||1n,fund=nativeToScVal(id,{type:'u64'}),addr=(s:string)=>nativeToScVal(s,{type:'address'}),receipts:Record<string,string>={};
  const read=async(method:string,args:ReturnType<typeof nativeToScVal>[]=[])=>{
    const tx=new TransactionBuilder(await rpcServer.getAccount(owner.address),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(contract.call(method,...args)).setTimeout(180).build(),r=await rpcServer.simulateTransaction(tx);
    if(!rpc.Api.isSimulationSuccess(r)||!r.result)throw new Error('Cannot read spending proof');return {value:scValToNative(r.result.retval),ledger:r.latestLedger};
  };
  if((await read('asset')).value!==demo.sacId)throw new Error('Asset mismatch');
  const call=async(label:string,p:typeof owner,method:string,args:ReturnType<typeof nativeToScVal>[]=[])=>(receipts[label]=await submitOnce(`${prefix}-${label}`,p.name,p.address,[contract.call(method,addr(p.address),fund,...args)],true));
  await call('create',owner,'create_fund');
  for(const [i,p] of people.entries())if(i>0){await call(`invite-${i}`,owner,'invite_member',[addr(p.address)]);await call(`accept-${i}`,p,'accept_invite');}
  await call('activate',owner,'activate_fund');
  for(const [i,p] of people.entries())await call(`contribute-${i}`,p,'contribute',[nativeToScVal(1000000000n,{type:'i128'})]);
  const input={tripId:'00000000-0000-4000-8000-000000000004',fundId:id.toString(),contractId:d.contractId,requestId:'1'};
  const request=async(label:string,p:typeof owner,action:RequestAction)=>(receipts[label]=await submitOnce(`${prefix}-${label}`,p.name,p.address,[requestCall(p.address,action)],true));
  await request('request',owner,{action:'CREATE_REQUEST',input:{...input,request:{recipient:merchant.address,amountAtomic:'1200000000',allocations:people.map(p=>({memberAddress:p.address,amountAtomic:'300000000'})),memo:'Khách sạn demo'}}});
  await request('approve-1',people[1]!,{action:'APPROVE_REQUEST',input:{...input,expectedVersion:1}});
  await request('approve-2',people[2]!,{action:'APPROVE_REQUEST',input:{...input,expectedVersion:1}});
  const asset=new Asset(demo.assetCode,demo.issuer),journal=resolve(keyDirectory,'tourpay-journal'),baselinePath=resolve(journal,`${prefix}-merchant-before.json`);
  if(!existsSync(baselinePath)){
    if(existsSync(resolve(journal,`${prefix}-pay.json`)))throw new Error('Payment journal exists without baseline; inspect existing receipt before continuing');
    writeJsonAtomic(baselinePath,{balance:await balance(merchant.address,asset)});
  }
  const merchantBefore=(JSON.parse(readFileSync(baselinePath,'utf8')) as {balance:string}).balance;
  await request('pay',people[3]!,{action:'EXECUTE_REQUEST',input:{...input,expectedVersion:1}});
  const result=await read('request_context',[fund,nativeToScVal(0,{type:'u32'}),nativeToScVal(20,{type:'u32'})]);
  const [snapshot,requests]=result.value as [{balance:bigint;reserved:bigint;contributions:Record<string,bigint>;expenses:Record<string,bigint>},Array<{state:string[];expense_id:bigint;approvals:string[]}>];
  if(snapshot.balance!==2800000000n||snapshot.reserved!==0n||people.some(p=>snapshot.contributions[p.address]!==1000000000n||snapshot.expenses[p.address]!==300000000n)||requests[0]?.state[0]!=='Paid'||requests[0]?.expense_id!==1n||requests[0]?.approvals.length!==2)throw new Error('Spending proof failed: expected400->280 and allocations120 once');
  const merchantAfter=await balance(merchant.address,asset);if(!merchantAfter)throw new Error('Missing merchant trustline');
  const atomic=(s:string)=>{const [whole,fraction='']=s.split('.');return BigInt(whole!)*10000000n+BigInt(fraction.padEnd(7,'0'));};
  if(atomic(merchantAfter)-atomic(merchantBefore)<1200000000n)throw new Error('Merchant did not receive120');
  const check=(await read('reconciliation')).value as bigint[];
  if(typeof check[0]!=='bigint'||typeof check[1]!=='bigint'||typeof check[2]!=='bigint'||check[0]-check[1]!==check[2]||check[1]<snapshot.balance)throw new Error('Reconciliation mismatch');
  const output=resolve('infrastructure/stellar/spending-proof.json');if(existsSync(output)){const previous=JSON.parse(readFileSync(output,'utf8')) as {revision:string;contractId:string};if(previous.contractId!==d.contractId){const archive=resolve('infrastructure/stellar/spending-proofs');mkdirSync(archive,{recursive:true});writeJsonAtomic(resolve(archive,`${previous.revision}.json`),previous);}}
  const json={network:'testnet',revision:d.revision,contractId:d.contractId,fundId:id.toString(),requestId:'1',merchantAddress:merchant.address,merchantBefore,merchantAfter,balanceAtomic:snapshot.balance.toString(),reservedAtomic:'0',spentAtomic:'1200000000',ledger:result.ledger,snapshot:JSON.parse(JSON.stringify(snapshot,(_k,v)=>typeof v==='bigint'?v.toString():v)),request:JSON.parse(JSON.stringify(requests[0],(_k,v)=>typeof v==='bigint'?v.toString():v)),reconciliation:check.map(n=>n.toString()),receipts};
  writeJsonAtomic(output,json);console.log(JSON.stringify(json));
}
void withOperatorLock(keyDirectory,main).catch(error=>{console.error(error instanceof Error?error.message:'Spending proof failed');process.exitCode=1;});
