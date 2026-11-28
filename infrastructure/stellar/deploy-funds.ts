import { createHash } from 'node:crypto';
import { existsSync,readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Address,Contract,Networks,Operation,TransactionBuilder,nativeToScVal,rpc,scValToNative } from '@stellar/stellar-sdk';
import { readDemoConfig } from './demo-config';
import { cli,ensureNetwork,existingIdentity,keyDirectory,rpcServer,submitOnce } from './operator';
import { withOperatorLock,writeJsonAtomic } from './operator-state';
const output=resolve('infrastructure/stellar/fund-deployment.json');
async function main(){
  await ensureNetwork();
  const demo=readDemoConfig(),source=demo.identities.distributor!;
  if(!demo.setupComplete)throw new Error('Set up the DEMOUSD environment first');
  existingIdentity(source.name,source.address);
  const wasm=readFileSync(resolve('target/wasm32v1-none/release/tourpay.wasm'));
  const wasmHash=createHash('sha256').update(wasm).digest('hex');
  const salt=createHash('sha256').update(`tourpay-m3-${demo.environmentId}-${wasmHash}`).digest();
  const contractId=cli(['contract','id','wasm','--network','testnet','--source-account',source.address,'--salt',salt.toString('hex')]);
  if(existsSync(output)){
    const old=JSON.parse(readFileSync(output,'utf8')) as {wasmHash:string;contractId:string};
    if(old.wasmHash!==wasmHash||old.contractId!==contractId)throw new Error('A different immutable fund deployment is recorded. Retain its record and deploy an explicit new revision; do not upgrade a contract holding funds.');
  }
  const prefix=`${demo.environmentId}-m3-${wasmHash.slice(0,20)}`;
  const uploadHash=await submitOnce(`${prefix}-upload`,source.name,source.address,[Operation.uploadContractWasm({wasm})],true);
  const deployHash=await submitOnce(`${prefix}-deploy`,source.name,source.address,[Operation.createCustomContract({address:new Address(source.address),wasmHash:Buffer.from(wasmHash,'hex'),salt,constructorArgs:[nativeToScVal(demo.sacId,{type:'address'})]})],true);
  const account=await rpcServer.getAccount(source.address);
  const tx=new TransactionBuilder(account,{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(contractId).call('asset')).setTimeout(180).build();
  const result=await rpcServer.simulateTransaction(tx);
  if(!rpc.Api.isSimulationSuccess(result)||!result.result||scValToNative(result.result.retval)!==demo.sacId)throw new Error('Deployed contract token verification failed');
  const receipt=await rpcServer.getTransaction(deployHash);
  if(receipt.status!=='SUCCESS')throw new Error('Deployment receipt is not confirmed');
  const value={network:'testnet',revision:'m3-funds-v1',contractVersion:2,contractId,assetCode:'DEMOUSD',sacId:demo.sacId,wasmHash,deployer:source.address,salt:salt.toString('hex'),uploadHash,deployHash,deployLedger:receipt.ledger};
  writeJsonAtomic(output,value);console.log(JSON.stringify(value));
}
void withOperatorLock(keyDirectory,main).catch(error=>{console.error(error instanceof Error?error.message:'Fund deployment failed');process.exitCode=1;});
