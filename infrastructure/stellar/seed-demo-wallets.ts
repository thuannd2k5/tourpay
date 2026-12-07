import { createHash } from 'node:crypto';
import { Asset, Operation, StrKey } from '@stellar/stellar-sdk';
import { PUBLIC_CONFIG_PATH, readDemoConfig } from './demo-config';
import { balance, confirmedReceipt, ensureAccount, ensureNetwork, existingIdentity, importLegacyJournals, keyDirectory, submitOnce } from './operator';
import { verifyRecordedReceipts, withOperatorLock, writeJsonAtomic } from './operator-state';

async function main() {
  importLegacyJournals();
  const flag=process.argv.indexOf('--wallet');
  const address=flag>=0?process.argv[flag+1]:process.argv[2];
  if(!address || !StrKey.isValidEd25519PublicKey(address)) throw new Error('Usage: npm run demo:seed -- --wallet G_PUBLIC_ADDRESS');
  await ensureNetwork();
  const config=readDemoConfig();
  if(config.assetCode==='USDC')throw new Error('USDC belongs to Circle: sign the USDC trustline, then request Stellar Testnet USDC at https://faucet.circle.com/ (currently 20 per address/network every 2 hours). TourPay cannot mint Circle USDC.');
  if(!config.setupComplete) throw new Error('Run demo:setup first');
  existingIdentity(config.identities.distributor!.name,config.identities.distributor!.address);
  await verifyRecordedReceipts(config.transactions,confirmedReceipt);
  await ensureAccount(address);
  const asset=new Asset('DEMOUSD',config.issuer);
  if(await balance(address,asset)===null) throw new Error('Connect your wallet to TourPay and sign the DEMOUSD trustline first');
  const key=`${config.environmentId}-external-${createHash('sha256').update(address).digest('hex').slice(0,24)}`;
  if(!config.transactions[key]) {
    const distributor=config.identities.distributor!;
    config.transactions[key]=await submitOnce(key,distributor.name,distributor.address,[Operation.payment({destination:address,asset,amount:'1000'})]);
    writeJsonAtomic(PUBLIC_CONFIG_PATH,config);
  }
  console.log(JSON.stringify({address,transactionHash:config.transactions[key],demoUsdBalance:await balance(address,asset)}));
}
void withOperatorLock(keyDirectory,main).catch(error=>{console.error(error instanceof Error?error.message:'Seeding failed');process.exitCode=1;});
