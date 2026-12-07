import {existsSync,readFileSync} from 'node:fs';
import {Asset,Contract,Networks,Operation,TransactionBuilder,rpc,scValToNative} from '@stellar/stellar-sdk';
import {TESTNET_USDC} from '../../packages/shared-types/src/assets';
import {validateAssetConfig} from '../../be/src/blockchain/asset-config';
import {LEGACY_CONFIG_PATH,USDC_CONFIG_PATH,PUBLIC_CONFIG_PATH,readDemoConfig,type DemoConfig} from './demo-config';
import {balance,ensureNetwork,existingIdentity,keyDirectory,rpcServer,submitOnce} from './operator';
import {withOperatorLock,writeJsonAtomic} from './operator-state';

async function main(){
 await ensureNetwork();
 const current=readDemoConfig();validateAssetConfig(current);
 const legacy=current.assetCode==='DEMOUSD'?current:existsSync(LEGACY_CONFIG_PATH)?readDemoConfig(LEGACY_CONFIG_PATH):null;
 if(!legacy||legacy.assetCode!=='DEMOUSD'||!legacy.setupComplete)throw Error('A verified legacy environment is required; it will not be replaced');
 validateAssetConfig(legacy);
 if(existsSync(LEGACY_CONFIG_PATH)){
  const saved=readDemoConfig(LEGACY_CONFIG_PATH);
  if(saved.environmentId!==legacy.environmentId||saved.sacId!==legacy.sacId||JSON.stringify(saved.identities)!==JSON.stringify(legacy.identities))throw Error('Legacy archive conflicts with the current environment');
 }else writeJsonAtomic(LEGACY_CONFIG_PATH,legacy);
 const distributor=legacy.identities.distributor!;existingIdentity(distributor.name,distributor.address);
 const entry=(await rpcServer.getLedgerEntries(new Contract(TESTNET_USDC.sacId).getFootprint())).entries[0]?.val;
 if(entry?.type!=='contractData'||entry.contractData.val.type!=='scvContractInstance'||entry.contractData.val.instance.executable.type!=='contractExecutableStellarAsset')throw Error('Circle USDC SAC is not deployed or could not be verified');
 const metadata:Record<string,unknown>={};
 for(const method of ['symbol','decimals']){
  const tx=new TransactionBuilder(await rpcServer.getAccount(distributor.address),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(TESTNET_USDC.sacId).call(method)).setTimeout(180).build(),result=await rpcServer.simulateTransaction(tx);
  if(!rpc.Api.isSimulationSuccess(result)||!result.result)throw Error('Cannot verify USDC metadata');
  metadata[method]=scValToNative(result.result.retval);
 }
 if(metadata.symbol!=='USDC'||metadata.decimals!==7)throw Error('Unexpected USDC metadata');
 const identities={...legacy.identities};delete identities.issuer;
 let candidate:DemoConfig={network:'testnet',networkPassphrase:Networks.TESTNET,rpcUrl:'https://soroban-testnet.stellar.org',horizonUrl:'https://horizon-testnet.stellar.org',...TESTNET_USDC,environmentId:legacy.environmentId+'-usdc',identities,transactions:{},setupComplete:true};
 validateAssetConfig(candidate);
 if(existsSync(USDC_CONFIG_PATH)){
  const saved=JSON.parse(readFileSync(USDC_CONFIG_PATH,'utf8')) as DemoConfig;
  if(saved.environmentId!==candidate.environmentId||saved.sacId!==candidate.sacId||JSON.stringify(saved.identities)!==JSON.stringify(candidate.identities))throw Error('USDC candidate conflicts with recorded environment');
  candidate=saved;
 }else writeJsonAtomic(USDC_CONFIG_PATH,candidate);
 // These are existing project-owned CLI accounts, never external/user wallets.
 const asset=new Asset(TESTNET_USDC.assetCode,TESTNET_USDC.issuer);
 for(const label of ['distributor','merchant']){
  const person=candidate.identities[label]!;existingIdentity(person.name,person.address);
  if(await balance(person.address,asset)===null){
   const key=candidate.environmentId+'-trust-'+label;
   candidate.transactions[key]=await submitOnce(key,person.name,person.address,[Operation.changeTrust({asset,limit:'1000000'})]);
   writeJsonAtomic(USDC_CONFIG_PATH,candidate);
  }
 }
 if(current.assetCode==='USDC'&&current.environmentId===candidate.environmentId)writeJsonAtomic(PUBLIC_CONFIG_PATH,candidate);
 console.log(JSON.stringify({network:'testnet',...TESTNET_USDC,metadata,legacyArchived:true,activeAssetUnchanged:true,operatorTrustlinesReady:true,next:'npm run demo:deploy:funds -- --revision m7-settlements-usdc-v1 --asset USDC --activate'}));
}
void withOperatorLock(keyDirectory,main).catch(error=>{console.error(error instanceof Error?error.message:'USDC configuration failed');process.exitCode=1;});
