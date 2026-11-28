import { Injectable } from '@nestjs/common';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { Asset, Networks, StrKey } from '@stellar/stellar-sdk';
import type { DemoNetworkView } from '@tourpay/shared-types';
@Injectable()
export class DemoConfigService {
  get():DemoNetworkView {
    const path=resolve(__dirname,'../../../infrastructure/stellar/demo-public-config.json');
    const empty:DemoNetworkView={ready:false,networkPassphrase:Networks.TESTNET,assetCode:'DEMOUSD',issuer:null,sacId:null,merchantAddress:null};
    if(!existsSync(path)) return empty;
    const value=JSON.parse(readFileSync(path,'utf8')) as {networkPassphrase?:string;assetCode?:string;issuer?:string;sacId?:string;setupComplete?:boolean;identities?:{merchant?:{address?:string}}};
    if(!value.setupComplete) return empty;
    const issuer=value.issuer,merchant=value.identities?.merchant?.address;
    if(value.networkPassphrase!==Networks.TESTNET || value.assetCode!=='DEMOUSD' || !issuer || !StrKey.isValidEd25519PublicKey(issuer) || !merchant || !StrKey.isValidEd25519PublicKey(merchant) || value.sacId!==new Asset('DEMOUSD',issuer).contractId(Networks.TESTNET)) throw new Error('Invalid testnet demo configuration');
    return {...empty,ready:true,issuer,sacId:value.sacId,merchantAddress:merchant};
  }
}
