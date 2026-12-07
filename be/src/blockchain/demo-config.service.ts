import { Injectable } from '@nestjs/common';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Networks, StrKey } from '@stellar/stellar-sdk';
import type { DemoNetworkView } from '@tourpay/shared-types';
import {validateAssetConfig} from './asset-config';
@Injectable()
export class DemoConfigService {
  get():DemoNetworkView {
    const path=resolve(__dirname,'../../../infrastructure/stellar/demo-public-config.json');
    const empty:DemoNetworkView={ready:false,networkPassphrase:Networks.TESTNET,assetCode:'USDC',issuer:null,sacId:null,merchantAddress:null};
    if(!existsSync(path)) return empty;
    const value=JSON.parse(readFileSync(path,'utf8')) as {networkPassphrase?:string;assetCode?:string;issuer?:string;sacId?:string;setupComplete?:boolean;identities?:{merchant?:{address?:string}}};
    if(!value.setupComplete) return empty;
    const asset=validateAssetConfig(value),merchant=value.identities?.merchant?.address;
    if(!merchant||!StrKey.isValidEd25519PublicKey(merchant))throw new Error('Invalid Testnet merchant');
    return {...asset,ready:true,merchantAddress:merchant};
  }
}
