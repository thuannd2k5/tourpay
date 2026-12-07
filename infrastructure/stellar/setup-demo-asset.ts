import { existsSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { Asset, Contract, Networks, Operation, StrKey, TransactionBuilder, rpc, scValToNative } from '@stellar/stellar-sdk';
import { PUBLIC_CONFIG_PATH, type DemoConfig } from './demo-config';
import { balance, cli, confirmedReceipt, ensureAccount, ensureIdentity, existingIdentity, ensureNetwork, importLegacyJournals, keyDirectory, rpcServer, submitOnce } from './operator';
import { verifyRecordedReceipts, withOperatorLock, writeJsonAtomic } from './operator-state';

async function main() {
  importLegacyJournals();
  await ensureNetwork();
  const fresh=process.argv.includes('--new-environment');
  let config:DemoConfig;
  if(existsSync(PUBLIC_CONFIG_PATH) && !fresh) config=JSON.parse(readFileSync(PUBLIC_CONFIG_PATH,'utf8')) as DemoConfig;
  else {
    const environmentId=randomUUID().slice(0,8);
    const identities:DemoConfig['identities']={};
    for(const label of ['issuer','distributor','an','linh','minh','vy','merchant']) {
      const name=`tourpay-${environmentId}-${label}`;
      identities[label]={name,address:ensureIdentity(name)};
    }
    const issuer=identities.issuer!.address;
    config={network:'testnet',networkPassphrase:Networks.TESTNET,rpcUrl:'https://soroban-testnet.stellar.org',horizonUrl:'https://horizon-testnet.stellar.org',assetCode:'DEMOUSD',issuer,sacId:new Asset('DEMOUSD',issuer).contractId(Networks.TESTNET),environmentId,identities,transactions:{},setupComplete:false};
    save(config);
  }
  if(config.assetCode!=='DEMOUSD')throw new Error('Active asset is USDC. Do not issue a replacement token; use Circle Faucet and the recorded USDC deployment.');
  if(config.networkPassphrase!==Networks.TESTNET || !StrKey.isValidEd25519PublicKey(config.issuer)) throw new Error('Invalid demo configuration');
  const asset=new Asset('DEMOUSD',config.issuer);
  if(config.sacId!==asset.contractId(Networks.TESTNET)) throw new Error('Asset/SAC identity mismatch');
  await verifyRecordedReceipts(config.transactions,confirmedReceipt);
  const footprint=new Contract(config.sacId).getFootprint();
  const initial=await rpcServer.getLedgerEntries(footprint);
  if(config.setupComplete && initial.entries.length===0) throw new Error('Demo network state is gone; use --new-environment explicitly after checking for a testnet reset');
  for(const identity of Object.values(config.identities)) {
    existingIdentity(identity.name,identity.address);
    await ensureAccount(identity.address);
  }
  for(const label of ['distributor','an','linh','minh','vy','merchant']) {
    const identity=config.identities[label]!;
    if(await balance(identity.address,asset)===null) {
      const key=`${config.environmentId}-trust-${label}`;
      config.transactions[key]=await submitOnce(key,identity.name,identity.address,[Operation.changeTrust({asset,limit:'1000000'})]);save(config);
    }
  }
  const distributor=config.identities.distributor!;
  const issueKey=`${config.environmentId}-issue`;
  if(!config.transactions[issueKey]) {
    config.transactions[issueKey]=await submitOnce(issueKey,config.identities.issuer!.name,config.issuer,[Operation.payment({destination:distributor.address,asset,amount:'10000'})]);save(config);
  }
  for(const label of ['an','linh','minh','vy','merchant']) {
    const identity=config.identities[label]!;
    const key=`${config.environmentId}-seed-${label}`;
    if(!config.transactions[key]) {
      config.transactions[key]=await submitOnce(key,distributor.name,distributor.address,[Operation.payment({destination:identity.address,asset,amount:label==='merchant'?'100':'1000'})]);save(config);
    }
  }
  if((await rpcServer.getLedgerEntries(footprint)).entries.length===0) {
    cli(['contract','asset','deploy','--network','testnet','--asset',`DEMOUSD:${config.issuer}`,'--source-account',distributor.name]);
  }
  const deployed=await rpcServer.getLedgerEntries(footprint);
  const entry=deployed.entries[0]?.val;
  const value=entry?.type==='contractData'?entry.contractData.val:undefined;
  const executable=value?.type==='scvContractInstance'?value.instance.executable.type:undefined;
  if(executable!=='contractExecutableStellarAsset') throw new Error('SAC executable was not verified');
  for(const label of ['distributor','an','linh','minh','vy','merchant']) if(await balance(config.identities[label]!.address,asset)===null) throw new Error(`Missing trustline after setup: ${label}`);
  const metadata:Record<string,unknown>={};
  for(const method of ['symbol','decimals']) {
    const account=await rpcServer.getAccount(distributor.address);
    const tx=new TransactionBuilder(account,{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(config.sacId).call(method)).setTimeout(180).build();
    const result=await rpcServer.simulateTransaction(tx);
    if(!rpc.Api.isSimulationSuccess(result) || !result.result) throw new Error(`Cannot read SAC ${method}`);
    metadata[method]=scValToNative(result.result.retval);
  }
  if(metadata.symbol!=='DEMOUSD' || metadata.decimals!==7) throw new Error('SAC metadata mismatch');
  config.setupComplete=true;save(config);
  console.log(JSON.stringify({network:config.network,assetCode:config.assetCode,issuer:config.issuer,sacId:config.sacId,wallets:Object.fromEntries(Object.entries(config.identities).filter(([label])=>!['issuer','distributor'].includes(label)).map(([label,value])=>[label,value.address]))},null,2));
}
function save(config:DemoConfig) {writeJsonAtomic(PUBLIC_CONFIG_PATH,config);}
void withOperatorLock(keyDirectory,main).catch(error=>{console.error(error instanceof Error?error.message:'Setup failed');process.exitCode=1;});
