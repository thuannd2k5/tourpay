import {Inject,Injectable,ServiceUnavailableException} from '@nestjs/common';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {Contract,Networks,TransactionBuilder,nativeToScVal,rpc,scValToNative} from '@stellar/stellar-sdk';
import type {FundDetail} from '@tourpay/shared-types';
import {APP_CONFIG} from '../config/config.module';
import type {AppConfig} from '../config/env';
import {DemoConfigService} from './demo-config.service';
import {decodeFund} from './fund-decoder';
import {readLegacyAsset} from './asset-config';
import {TESTNET_USDC} from '@tourpay/shared-types';
import {deploymentRegistry,type FundDeployment} from './deployment-registry';
@Injectable()
export class FundReader {
  readonly server:rpc.Server;
  constructor(@Inject(APP_CONFIG) readonly config:AppConfig,@Inject(DemoConfigService) readonly demo:DemoConfigService){this.server=new rpc.Server(config.rpcUrl,{allowHttp:config.rpcUrl.startsWith('http:'),timeout:10000});}
  deployments():FundDeployment[] {
    try{
      const root=resolve(__dirname,'../../../infrastructure/stellar'),history=resolve(root,'fund-deployments');
      const current=JSON.parse(readFileSync(resolve(root,'fund-deployment.json'),'utf8'));
      return deploymentRegistry(current,existsSync(history)?readdirSync(history).filter(n=>/^[a-z0-9-]+\.json$/.test(n)).map(n=>JSON.parse(readFileSync(resolve(history,n),'utf8'))):[],this.demo.get().sacId??'',this.config.contractId,readLegacyAsset()?.sacId);
    }catch{throw new ServiceUnavailableException('Chưa xác minh được cấu hình contract quỹ Testnet');}
  }
  deployment(id?:string):FundDeployment {const entries=this.deployments(),d=id?entries.find(d=>d.contractId===id):entries[0];if(!d)throw new ServiceUnavailableException('Contract chưa được đăng ký');return d;}
  async query(owner:string,method:'reconciliation'|'asset'|'find_fund'|'get_request'|'list_requests'|'request_context'|'get_expense'|'expense_context'|'order_context'|'order_fx_hash'|'settlement_context',args:ReturnType<typeof nativeToScVal>[]=[],contractId?:string){
    const d=this.deployment(contractId),account=await this.server.getAccount(owner);
    const tx=new TransactionBuilder(account,{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(d.contractId).call(method,...args)).setTimeout(180).build(),r=await this.server.simulateTransaction(tx);
    if(!rpc.Api.isSimulationSuccess(r)||!r.result)throw new ServiceUnavailableException('Chưa đọc được dữ liệu từ Stellar');
    return {value:scValToNative(r.result.retval) as unknown,ledger:r.latestLedger};
  }
  async verify(contractId:string,actor:string){const d=this.deployment(contractId);if((await this.server.getNetwork()).passphrase!==Networks.TESTNET)throw new Error('Wrong network');const entry=(await this.server.getLedgerEntries(new Contract(contractId).getFootprint())).entries[0]?.val;if(entry?.type!=='contractData'||entry.contractData.val.type!=='scvContractInstance'||entry.contractData.val.instance.executable.type!=='contractExecutableWasm'||Buffer.from(entry.contractData.val.instance.executable.wasmHash.value).toString('hex')!==d.wasmHash||(await this.query(actor,'asset',[],d.contractId)).value!==d.sacId)throw Error('Unverified order contract');}
  async read(id:string,owner:string,contractId?:string):Promise<FundDetail|null> {
    try{
      const d=this.deployment(contractId);
      if((await this.server.getNetwork()).passphrase!==Networks.TESTNET)throw new Error('Wrong network');
      const contract=new Contract(d.contractId),entry=(await this.server.getLedgerEntries(contract.getFootprint())).entries[0]?.val;
      if(entry?.type!=='contractData'||entry.contractData.val.type!=='scvContractInstance'||entry.contractData.val.instance.executable.type!=='contractExecutableWasm'||Buffer.from(entry.contractData.val.instance.executable.wasmHash.value).toString('hex')!==d.wasmHash)throw new Error('Unverified executable');
      if((await this.query(owner,'asset',[],d.contractId)).value!==d.sacId)throw new Error('Wrong fund asset');
      const result=await this.query(owner,'find_fund',[nativeToScVal(BigInt(id),{type:'u64'})],d.contractId);
      return result.value===null?null:decodeFund(result.value,id,owner,result.ledger,d.contractVersion,d.sacId===TESTNET_USDC.sacId?'USDC':'DEMOUSD');
    }catch{throw new ServiceUnavailableException('Chưa đọc được quỹ từ Stellar. Không có giao dịch mới nào được tạo.');}
  }
}
