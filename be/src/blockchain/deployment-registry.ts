export interface FundDeployment {contractId:string;sacId:string;wasmHash:string;deployLedger:number;contractVersion:number;revision:string}
import {StrKey} from '@stellar/stellar-sdk';
export function deploymentRegistry(current:unknown,history:unknown[],asset:string,pin?:string):FundDeployment[]{
  const result:FundDeployment[]=[];
  for(const value of [current,...history]){
    if(!value||typeof value!=='object')throw new Error('Invalid deployment');
    const d=value as FundDeployment&{network:string};
    if(d.network!=='testnet'||![2,3,4,5,6].includes(d.contractVersion)||!StrKey.isValidContract(d.contractId)||d.sacId!==asset||!/^[a-f0-9]{64}$/.test(d.wasmHash)||!Number.isSafeInteger(d.deployLedger)||d.deployLedger<=0||typeof d.revision!=='string')throw new Error('Untrusted deployment');
    const prior=result.find(p=>p.contractId===d.contractId);
    if(prior){if(prior.wasmHash!==d.wasmHash||prior.contractVersion!==d.contractVersion||prior.deployLedger!==d.deployLedger)throw new Error('Conflicting deployment');}else result.push(d);
  }
  if(pin&&result[0]?.contractId!==pin)throw new Error('Current deployment pin mismatch');return result;
}
