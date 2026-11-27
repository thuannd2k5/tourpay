import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
export const PUBLIC_CONFIG_PATH=resolve(process.cwd(),'infrastructure/stellar/demo-public-config.json');
export interface DemoConfig {
  network:'testnet'; networkPassphrase:string; rpcUrl:string; horizonUrl:string;
  assetCode:'DEMOUSD'; issuer:string; sacId:string; environmentId:string;
  identities:Record<string,{name:string;address:string}>;
  transactions:Record<string,string>; setupComplete:boolean;
}
export function readDemoConfig():DemoConfig { return JSON.parse(readFileSync(PUBLIC_CONFIG_PATH,'utf8')) as DemoConfig; }
