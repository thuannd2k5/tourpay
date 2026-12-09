import { createHash } from 'node:crypto';
import { existsSync,readFileSync,mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Address,Contract,Networks,Operation,TransactionBuilder,nativeToScVal,rpc,scValToNative } from '@stellar/stellar-sdk';
import { readDemoConfig,USDC_CONFIG_PATH,PUBLIC_CONFIG_PATH } from './demo-config';
import {validateAssetConfig} from '../../be/src/blockchain/asset-config';
import { cli,ensureNetwork,existingIdentity,keyDirectory,rpcServer,submitOnce } from './operator';
import { withOperatorLock,writeJsonAtomic } from './operator-state';
const output=resolve('infrastructure/stellar/fund-deployment.json');
async function main(){
  await ensureNetwork();
  const assetFlag=process.argv.indexOf('--asset'),requested=assetFlag>=0?process.argv[assetFlag+1]:undefined;
  if(requested&&requested!=='USDC')throw Error('Only an explicit USDC candidate is supported');
  const demo=requested==='USDC'?readDemoConfig(USDC_CONFIG_PATH):readDemoConfig(),source=demo.identities.distributor!;validateAssetConfig(demo);
  if(!demo.setupComplete)throw new Error('Set up the DEMOUSD environment first');
  existingIdentity(source.name,source.address);
  const wasm=readFileSync(resolve('target/wasm32v1-none/release/tourpay.wasm'));
  const wasmHash=createHash('sha256').update(wasm).digest('hex');
  const previous=existsSync(output)?JSON.parse(readFileSync(output,'utf8')) as {revision:string;wasmHash:string;contractId:string}:null;
  const flag=process.argv.indexOf('--revision'),explicit=flag>=0?process.argv[flag+1]:process.argv[2],revision=explicit??previous?.revision,activate=process.argv.includes('--activate')||process.argv.includes('activate');
  if(!revision||!/^(m3-funds|m4-spending|m5-reimbursements|m6-qr|m7-settlements|m10-fx)(-usdc)?-v[1-9]\d*$/.test(revision)||revision.includes('-usdc-')!==(demo.assetCode==='USDC'))throw new Error('Supply an explicit revision matching the selected asset');
  if(!explicit&&previous?.wasmHash!==wasmHash)throw new Error('Wasm changed: deploy an explicit new revision; never replace a contract holding funds');
  const directory=resolve('infrastructure/stellar/fund-deployments');mkdirSync(directory,{recursive:true});
  if(previous){const oldPath=resolve(directory,`${previous.revision}.json`);if(existsSync(oldPath)){const saved=JSON.parse(readFileSync(oldPath,'utf8')) as typeof previous;if(saved?.contractId!==previous.contractId||saved.wasmHash!==previous.wasmHash)throw new Error('Conflicting archived deployment');}else writeJsonAtomic(oldPath,previous);}
  const target=resolve(directory,`${revision}.json`);
  const salt=createHash('sha256').update(`tourpay-${revision}-${demo.environmentId}-${wasmHash}`).digest();
  const contractId=cli(['contract','id','wasm','--network','testnet','--source-account',source.address,'--salt',salt.toString('hex')]);
  if(existsSync(target)){
    const old=JSON.parse(readFileSync(target,'utf8')) as {wasmHash:string;contractId:string};
    if(old.wasmHash!==wasmHash||old.contractId!==contractId)throw new Error('A different immutable fund deployment is recorded. Retain its record and deploy an explicit new revision; do not upgrade a contract holding funds.');
  }
  const prefix=`${demo.environmentId}-${revision}-${wasmHash.slice(0,20)}`;
  const uploadHash=await submitOnce(`${prefix}-upload`,source.name,source.address,[Operation.uploadContractWasm({wasm})],true);
  const deployHash=await submitOnce(`${prefix}-deploy`,source.name,source.address,[Operation.createCustomContract({address:new Address(source.address),wasmHash:Buffer.from(wasmHash,'hex'),salt,constructorArgs:[nativeToScVal(demo.sacId,{type:'address'})]})],true);
  const account=await rpcServer.getAccount(source.address);
  const tx=new TransactionBuilder(account,{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(contractId).call('asset')).setTimeout(180).build();
  const result=await rpcServer.simulateTransaction(tx);
  if(!rpc.Api.isSimulationSuccess(result)||!result.result||scValToNative(result.result.retval)!==demo.sacId)throw new Error('Deployed contract token verification failed');
  const versionTx=new TransactionBuilder(await rpcServer.getAccount(source.address),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(contractId).call('version')).setTimeout(180).build(),versionResult=await rpcServer.simulateTransaction(versionTx);
  if(!rpc.Api.isSimulationSuccess(versionResult)||!versionResult.result)throw new Error('Cannot verify contract version');const contractVersion=scValToNative(versionResult.result.retval) as number;
  const expectedVersion=revision.startsWith('m10-')?7:revision.startsWith('m7-')?6:revision.startsWith('m6-')?5:revision.startsWith('m5-')?4:revision.startsWith('m4-')?3:2;if(contractVersion!==expectedVersion)throw new Error('Contract ABI version does not match the named revision');
  const receipt=await rpcServer.getTransaction(deployHash);
  if(receipt.status!=='SUCCESS')throw new Error('Deployment receipt is not confirmed');
  const value={network:'testnet',revision,contractVersion,contractId,assetCode:demo.assetCode,sacId:demo.sacId,wasmHash,deployer:source.address,salt:salt.toString('hex'),uploadHash,deployHash,deployLedger:receipt.ledger};
  writeJsonAtomic(target,value);if(activate||!previous||previous.contractId===contractId){writeJsonAtomic(output,value);if(requested==='USDC')writeJsonAtomic(PUBLIC_CONFIG_PATH,demo);}console.log(JSON.stringify({...value,active:activate||!previous||previous.contractId===contractId}));
}
void withOperatorLock(keyDirectory,main).catch(error=>{console.error(error instanceof Error?error.message:'Fund deployment failed');process.exitCode=1;});
