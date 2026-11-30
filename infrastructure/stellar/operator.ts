import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { Asset, Networks, rpc, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { verifyRecordedReceipts, writeJsonAtomic } from './operator-state';

export const rpcServer=new rpc.Server('https://soroban-testnet.stellar.org');
export const keyDirectory=resolve(process.env.TOURPAY_STELLAR_CONFIG_DIR || resolve(homedir(),'.tourpay','stellar-testnet'));
const journalDirectory=resolve(keyDirectory,'tourpay-journal');
mkdirSync(journalDirectory,{recursive:true});
export function importLegacyJournals():void {
  const legacyDirectory=resolve('.local/testnet-journal');
  if(!existsSync(legacyDirectory)) return;
  for(const name of readdirSync(legacyDirectory)) {
    if(!/^[a-zA-Z0-9_-]+\.json$/.test(name)) continue;
    const target=resolve(journalDirectory,name);
    if(!existsSync(target)) writeJsonAtomic(target,JSON.parse(readFileSync(resolve(legacyDirectory,name),'utf8')));
  }
}
export function cli(args:string[]):string {
  return execFileSync('stellar',['--config-dir',keyDirectory,'--quiet',...args],{encoding:'utf8',stdio:['pipe','pipe','pipe'],timeout:90000}).trim();
}
export async function ensureNetwork() {
  const network=await rpcServer.getNetwork();
  if(network.passphrase!==Networks.TESTNET) throw new Error('Refusing a non-testnet network');
}
export async function confirmedReceipt(hash:string):Promise<boolean> {
  const response=await fetch(`https://horizon-testnet.stellar.org/transactions/${hash}`,{signal:AbortSignal.timeout(10000)});
  return response.ok && (await response.json() as {successful:boolean}).successful;
}
export async function ensureAccount(address:string) {
  const existing=await fetch(`https://horizon-testnet.stellar.org/accounts/${address}`);
  if(existing.ok) return;
  if(existing.status!==404) throw new Error('Cannot check testnet account');
  const funded=await fetch(`https://friendbot.stellar.org/?addr=${address}`);
  if(!funded.ok) throw new Error(`Friendbot failed for public address ${address}`);
  console.log(`Funded test XLM: ${address}`);
}
export function ensureIdentity(name:string):string {
  try {return cli(['keys','address',name]);}
  catch {cli(['keys','generate',name]);return cli(['keys','address',name]);}
}
export function existingIdentity(name:string,expected:string):void {
  let actual:string;
  try {actual=cli(['keys','address',name]);} catch {throw new Error(`Missing existing CLI identity ${name}; check TOURPAY_STELLAR_CONFIG_DIR or explicitly create a new environment. No replacement key was generated.`);}
  if(actual!==expected) throw new Error(`Existing CLI identity does not match public config: ${name}`);
}
export async function balance(address:string,asset:Asset):Promise<string|null> {
  const response=await fetch(`https://horizon-testnet.stellar.org/accounts/${address}`);
  if(!response.ok) throw new Error(`Cannot read account ${address}`);
  const account=await response.json() as {balances:Array<{asset_code?:string;asset_issuer?:string;balance:string}>};
  return account.balances.find(row=>row.asset_code===asset.code && row.asset_issuer===asset.issuer)?.balance ?? null;
}
export async function submitOnce(key:string,identity:string,source:string,operations:Parameters<TransactionBuilder['addOperation']>[0][],soroban=false,leeway?:{cpuInstructions:number}):Promise<string> {
  if(!/^[a-zA-Z0-9_-]+$/.test(key)) throw new Error('Invalid journal key');
  const journal=resolve(journalDirectory,`${key}.json`);
  const legacyJournal=resolve('.local/testnet-journal',`${key}.json`);
  let record:{hash:string;signedXdr:string;success:boolean};
  if(existsSync(journal)) record=JSON.parse(readFileSync(journal,'utf8')) as typeof record;
  else if(existsSync(legacyJournal)) {record=JSON.parse(readFileSync(legacyJournal,'utf8')) as typeof record;writeJsonAtomic(journal,record);}
  else {
    const account=await rpcServer.getAccount(source);
    let builder=new TransactionBuilder(account,{fee:'100',networkPassphrase:Networks.TESTNET});
    for(const operation of operations) builder=builder.addOperation(operation);
    const raw=builder.setTimeout(180).build();
    const tx=soroban?(leeway?rpc.assembleTransaction(raw,await rpcServer.simulateTransaction(raw,leeway)).build():await rpcServer.prepareTransaction(raw)):raw;
    const unsignedPath=resolve(journalDirectory,`${key}.xdr`);
    writeFileSync(unsignedPath,tx.toXDR(),{mode:0o600});
    const signedXdr=cli(['tx','sign','--network','testnet','--sign-with-key',identity,unsignedPath]);
    record={hash:Buffer.from(tx.hash()).toString('hex'),signedXdr,success:false};
    writeJsonAtomic(journal,record);
  }
  if(!/^[a-f0-9]{64}$/.test(record.hash)) {
    record.hash=Buffer.from(TransactionBuilder.fromXDR(record.signedXdr,Networks.TESTNET).hash()).toString('hex');
    writeJsonAtomic(journal,record);
  }
  if(record.success) {await verifyRecordedReceipts({[key]:record.hash},confirmedReceipt);return record.hash;}
  const prior=await rpcServer.getTransaction(record.hash);
  if(prior.status===rpc.Api.GetTransactionStatus.SUCCESS) {
    record.success=true;writeJsonAtomic(journal,record);return record.hash;
  }
  if(prior.status===rpc.Api.GetTransactionStatus.FAILED) throw new Error(`Recorded transaction failed: ${record.hash}`);
  const tx=TransactionBuilder.fromXDR(record.signedXdr,Networks.TESTNET);
  if(!(tx instanceof Transaction)) throw new Error('Unexpected fee bump');
  if(Number(tx.timeBounds?.maxTime ?? 0)*1000<Date.now()) throw new Error(`Pending transaction expired; inspect hash before repairing journal: ${record.hash}`);
  await rpcServer.sendTransaction(tx);
  for(let attempt=0;attempt<45;attempt++) {
    const result=await rpcServer.getTransaction(record.hash);
    if(result.status===rpc.Api.GetTransactionStatus.SUCCESS) {
      record.success=true;writeJsonAtomic(journal,record);return record.hash;
    }
    if(result.status===rpc.Api.GetTransactionStatus.FAILED) throw new Error(`Transaction failed: ${record.hash}`);
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  throw new Error(`Unconfirmed transaction; rerun to reconcile the same hash: ${record.hash}`);
}
