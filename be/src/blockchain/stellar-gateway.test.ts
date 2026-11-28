import 'reflect-metadata';
import {describe,it,expect} from 'vitest';
import {Account,Keypair,Networks} from '@stellar/stellar-sdk';
import {StellarGateway} from './stellar-gateway';
const actor=Keypair.random().publicKey();
const config={host:'127.0.0.1',port:3001,databaseUrl:'postgresql://localhost/test',feOrigin:'http://localhost:3000',networkPassphrase:Networks.TESTNET,rpcUrl:'https://soroban-testnet.stellar.org'};
describe('fund preparation failures',()=>{
  it('reports a definite failed simulation as an editable rejection, before a signature or intent exists',async()=>{
    const gateway=new StellarGateway(config,{get:()=>({ready:true,assetCode:'DEMOUSD',networkPassphrase:Networks.TESTNET,issuer:actor,sacId:'C',merchantAddress:actor})});
    Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction:async()=>({error:'insufficient balance',latestLedger:1})}});
    await expect(gateway.prepare(actor,{action:'CONTRIBUTE',input:{tripId:'x',fundId:'12',contractId:'CCN3EIPJZRNO5ZURV24DECXRPEQJRBIQ2ZSZLIRY42VRZUIC4FZ7QEMQ',amountAtomic:'1000000000'}})).rejects.toMatchObject({status:400});
  });
});
