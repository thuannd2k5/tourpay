import {Inject,Injectable,ServiceUnavailableException} from '@nestjs/common';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Contract,Networks,StrKey,TransactionBuilder,nativeToScVal,rpc,scValToNative} from '@stellar/stellar-sdk';
import type {FundDetail} from '@tourpay/shared-types';
import {APP_CONFIG} from '../config/config.module';
import type {AppConfig} from '../config/env';
import {DemoConfigService} from './demo-config.service';
import {decodeFund} from './fund-decoder';
export interface FundDeployment {contractId:string;sacId:string;wasmHash:string;deployLedger:number}
@Injectable()
export class FundReader {
  readonly server:rpc.Server;
  constructor(@Inject(APP_CONFIG) readonly config:AppConfig,@Inject(DemoConfigService) readonly demo:DemoConfigService){this.server=new rpc.Server(config.rpcUrl,{allowHttp:config.rpcUrl.startsWith('http:'),timeout:10000});}
  deployment():FundDeployment {
    try{
      const d=JSON.parse(readFileSync(resolve(__dirname,'../../../infrastructure/stellar/fund-deployment.json'),'utf8')) as FundDeployment&{network:string;contractVersion:number};
      if(d.network!=='testnet'||d.contractVersion!==2||!StrKey.isValidContract(d.contractId)||d.sacId!==this.demo.get().sacId||!/^[a-f0-9]{64}$/.test(d.wasmHash)||!Number.isSafeInteger(d.deployLedger)||d.deployLedger<=0||(this.config.contractId&&d.contractId!==this.config.contractId))throw new Error('Invalid fund deployment');
      return d;
    }catch{throw new ServiceUnavailableException('Chưa xác minh được cấu hình contract quỹ Testnet');}
  }
  async read(id:string,owner:string):Promise<FundDetail|null> {
    try{
      const d=this.deployment();
      if((await this.server.getNetwork()).passphrase!==Networks.TESTNET)throw new Error('Wrong network');
      const contract=new Contract(d.contractId),entry=(await this.server.getLedgerEntries(contract.getFootprint())).entries[0]?.val;
      if(entry?.type!=='contractData'||entry.contractData.val.type!=='scvContractInstance'||entry.contractData.val.instance.executable.type!=='contractExecutableWasm'||Buffer.from(entry.contractData.val.instance.executable.wasmHash.value).toString('hex')!==d.wasmHash)throw new Error('Unverified executable');
      const account=await this.server.getAccount(owner);
      const query=async(method:string,args:ReturnType<typeof nativeToScVal>[]=[])=>{
        const tx=new TransactionBuilder(account,{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(contract.call(method,...args)).setTimeout(180).build(),r=await this.server.simulateTransaction(tx);
        if(!rpc.Api.isSimulationSuccess(r)||!r.result)throw new Error('Fund read unavailable');
        return {value:scValToNative(r.result.retval),ledger:r.latestLedger};
      };
      if((await query('asset')).value!==d.sacId)throw new Error('Wrong fund asset');
      const result=await query('find_fund',[nativeToScVal(BigInt(id),{type:'u64'})]);
      return result.value===null?null:decodeFund(result.value,id,owner,result.ledger);
    }catch{throw new ServiceUnavailableException('Chưa đọc được quỹ từ Stellar. Không có giao dịch mới nào được tạo.');}
  }
}
