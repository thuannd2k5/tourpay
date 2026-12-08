import {describe,it,expect} from 'vitest';
import {Asset,Keypair,Networks} from '@stellar/stellar-sdk';
import {deploymentRegistry} from './deployment-registry';
const id=()=>new Asset('DEMOUSD',Keypair.random().publicKey()).contractId(Networks.TESTNET),asset=id();
const old={network:'testnet',revision:'m3-funds-v1',contractVersion:2,contractId:id(),sacId:asset,wasmHash:'a'.repeat(64),deployLedger:100};
const current={...old,revision:'m4-spending-v1',contractVersion:3,contractId:id(),wasmHash:'b'.repeat(64),deployLedger:200};
describe('immutable deployment registry',()=>{
  it('registers ABI7 FX contracts alongside unchanged ABI6 deployments',()=>{const v6={...current,contractVersion:6},v7={...current,contractId:id(),contractVersion:7,revision:'m10-fx-usdc-v1'};expect(deploymentRegistry(v7,[v6],asset).map(d=>d.contractVersion)).toEqual([7,6]);});
  it('preserves a registered legacy asset while requiring the active deployment to use Circle USDC',()=>{
    const usdc='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA',next={...current,contractId:id(),sacId:usdc};
    expect(deploymentRegistry(next,[old,current],usdc,undefined,asset).map(d=>[d.contractId,d.sacId])).toEqual([[next.contractId,usdc],[old.contractId,asset],[current.contractId,asset]]);
    expect(()=>deploymentRegistry(current,[next],usdc,undefined,asset)).toThrow();
    expect(()=>deploymentRegistry(next,[{...old,sacId:id()}],usdc,undefined,asset)).toThrow();
  });
  it('uses the new deployment for new funds and preserves the exact old contract record',()=>{expect(deploymentRegistry(current,[old,current],asset).map(d=>d.contractId)).toEqual([current.contractId,old.contractId]);});
  it('fails closed on wrong network/token, unknown version, pin mismatch or conflicting history',()=>{for(const [c,h,p] of [[{...current,network:'mainnet'},[old],undefined],[{...current,sacId:id()},[old],undefined],[{...current,contractVersion:99},[old],undefined],[current,[old],old.contractId],[current,[{...current,wasmHash:'c'.repeat(64)}],undefined]] as Array<[unknown,unknown[],string|undefined]>)expect(()=>deploymentRegistry(c,h,asset,p)).toThrow();});
});
