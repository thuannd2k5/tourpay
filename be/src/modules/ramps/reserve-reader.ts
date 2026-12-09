import {Inject,Injectable} from '@nestjs/common';
import {Keypair,Networks,rpc,xdr} from '@stellar/stellar-sdk';
import {APP_CONFIG} from '../../config/config.module';import type {AppConfig} from '../../config/env';
import {USDC_ASSET} from './classic-payment-proof';
export interface ReserveObservation {ledger:string;spendableAtomic:string;authorized:boolean;observedAt:Date}
export interface ReserveReaderPort {observe():Promise<ReserveObservation>;receiveCapacity?(address:string):Promise<string>}
@Injectable()
export class ReserveReader implements ReserveReaderPort {
 readonly server:rpc.Server;
 constructor(@Inject(APP_CONFIG) readonly config:AppConfig){this.server=new rpc.Server(config.rpcUrl,{allowHttp:config.rpcUrl.startsWith('http:'),timeout:10000});}
 private async trustline(address:string){if((await this.server.getNetwork()).passphrase!==Networks.TESTNET)throw Error('Testnet reserve unavailable');const key=xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({accountId:Keypair.fromPublicKey(address).xdrPublicKey(),asset:USDC_ASSET.toTrustLineXDRObject()}));const result=await this.server.getLedgerEntries(key),entry=result.entries[0];if(entry&&entry.key.toXDR('base64')!==key.toXDR('base64'))throw Error('Unexpected trustline key');return {ledger:String(result.latestLedger),trustline:entry?.val.type==='trustline'?entry.val.trustLine:null};}
 async observe():Promise<ReserveObservation>{const address=this.config.simulation?.reserveAddress;if(!address)throw Error('No reserve configured');const {ledger,trustline:t}=await this.trustline(address);if(!t)return {ledger,spendableAtomic:'0',authorized:false,observedAt:new Date()};const liabilities=t.ext.type==='v1'?t.ext.v1.liabilities.selling:0n;return {ledger,spendableAtomic:(t.balance-liabilities).toString(),authorized:(t.flags&1)===1,observedAt:new Date()};}
 async receiveCapacity(address:string){const {trustline:t}=await this.trustline(address);if(!t||(t.flags&1)!==1)return '0';return (t.limit-t.balance-(t.ext.type==='v1'?t.ext.v1.liabilities.buying:0n)).toString();}
}
