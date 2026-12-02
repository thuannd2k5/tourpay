import {Networks,Transaction,TransactionBuilder} from '@stellar/stellar-sdk';
import {assertMaintenanceEnvelope,type MaintenanceIntent,type StorageStatus} from '../../be/src/blockchain/storage-maintenance';
export interface MaintenanceRecord {hash:string;signedXdr:string;success:boolean;beforeTtl:number|null;beforeLedger:number}
export async function resolveMaintenanceCycle(input:{expected:MaintenanceIntent;state:StorageStatus['state'];record?:MaintenanceRecord;beforeTtl:number|null;beforeLedger:number;prepare:()=>Promise<Transaction>;sign:(tx:Transaction)=>Promise<string>|string;save:(record:MaintenanceRecord)=>Promise<void>|void}):Promise<MaintenanceRecord>{
 if(input.record){const tx=TransactionBuilder.fromXDR(input.record.signedXdr,Networks.TESTNET);assertMaintenanceEnvelope(tx,input.expected,input.record.hash,true);return input.record;}
 if(input.expected.mode==='extend'&&input.state==='MISSING_OR_ARCHIVED')throw Error('Storage missing or archived; inspect inventory and restore first');if(input.expected.mode==='restore'&&input.state!=='MISSING_OR_ARCHIVED')throw Error('Entry is live; restoration is not required');
 const planned=await input.prepare();assertMaintenanceEnvelope(planned,input.expected);const signedXdr=await input.sign(planned),hash=Buffer.from(planned.hash()).toString('hex'),signed=TransactionBuilder.fromXDR(signedXdr,Networks.TESTNET);assertMaintenanceEnvelope(signed,input.expected,hash,true);const record={hash,signedXdr,success:false,beforeTtl:input.beforeTtl,beforeLedger:input.beforeLedger};await input.save(record);return record;
}
