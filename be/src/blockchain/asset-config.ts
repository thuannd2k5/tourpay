import {Asset,Networks,StrKey} from '@stellar/stellar-sdk';
import {TESTNET_USDC,type AssetCode} from '@tourpay/shared-types';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
export interface VerifiedAsset {networkPassphrase:string;assetCode:AssetCode;issuer:string;sacId:string}
export function validateAssetConfig(value:unknown):VerifiedAsset {
 if(!value||typeof value!=='object')throw Error('Invalid Testnet asset configuration');
 const c=value as Partial<VerifiedAsset>;
 if(c.networkPassphrase!==Networks.TESTNET||(c.assetCode!=='USDC'&&c.assetCode!=='DEMOUSD')||typeof c.issuer!=='string'||!StrKey.isValidEd25519PublicKey(c.issuer)||c.sacId!==new Asset(c.assetCode,c.issuer).contractId(Networks.TESTNET)||c.assetCode==='USDC'&&(c.issuer!==TESTNET_USDC.issuer||c.sacId!==TESTNET_USDC.sacId))throw Error('Unverified Testnet asset identity');
 return {networkPassphrase:c.networkPassphrase,assetCode:c.assetCode,issuer:c.issuer,sacId:c.sacId};
}
export function readLegacyAsset():VerifiedAsset|null {
 const path=resolve(__dirname,'../../../infrastructure/stellar/demo-public-config.legacy.json');
 if(!existsSync(path))return null;
 const asset=validateAssetConfig(JSON.parse(readFileSync(path,'utf8')));
 if(asset.assetCode!=='DEMOUSD')throw Error('Invalid legacy asset');
 return asset;
}
export function selectAssetConfig<T extends VerifiedAsset,U extends VerifiedAsset>(sacId:string,active:T,legacy:U|null):T|U {
 validateAssetConfig(active);
 if(legacy){validateAssetConfig(legacy);if(legacy.assetCode!=='DEMOUSD')throw Error('Invalid legacy asset');}
 if(active.sacId===sacId)return active;
 if(legacy?.sacId===sacId)return legacy;
 throw Error('No verified configuration for this deployment asset');
}
