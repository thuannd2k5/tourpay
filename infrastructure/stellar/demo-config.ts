import { readFileSync,existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {selectAssetConfig} from '../../be/src/blockchain/asset-config';
export const PUBLIC_CONFIG_PATH=resolve(process.cwd(),'infrastructure/stellar/demo-public-config.json');
export const USDC_CONFIG_PATH=resolve(process.cwd(),'infrastructure/stellar/usdc-public-config.json');
export const LEGACY_CONFIG_PATH=resolve(process.cwd(),'infrastructure/stellar/demo-public-config.legacy.json');
export interface DemoConfig {
  network:'testnet'; networkPassphrase:string; rpcUrl:string; horizonUrl:string;
  assetCode:'DEMOUSD'|'USDC'; issuer:string; sacId:string; environmentId:string;
  identities:Record<string,{name:string;address:string}>;
  transactions:Record<string,string>; setupComplete:boolean;
}
export function readDemoConfig(path=PUBLIC_CONFIG_PATH):DemoConfig { return JSON.parse(readFileSync(path,'utf8')) as DemoConfig; }
export function readConfigForAsset(sacId:string):DemoConfig {return selectAssetConfig(sacId,readDemoConfig(),existsSync(LEGACY_CONFIG_PATH)?readDemoConfig(LEGACY_CONFIG_PATH):null);}
