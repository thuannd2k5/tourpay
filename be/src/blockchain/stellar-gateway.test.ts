import 'reflect-metadata';
import {describe,it,expect,vi} from 'vitest';
import {Account,Contract,Keypair,Networks,SorobanDataBuilder,TransactionBuilder,xdr,nativeToScVal,StrKey} from '@stellar/stellar-sdk';
import {StellarGateway} from './stellar-gateway';
const actor=Keypair.random().publicKey();
const config={host:'127.0.0.1',port:3001,databaseUrl:'postgresql://localhost/test',feOrigin:'http://localhost:3000',networkPassphrase:Networks.TESTNET,rpcUrl:'https://soroban-testnet.stellar.org'};
const contract='CB4FRAPOQGMPP7VNJZ2QWHYRFPB5HPAGITQSTREDI7FMOWYGNUO3I4LZ';
function preflightFixture(){
  const data=new SorobanDataBuilder().setResources(10000,1000,1000).setResourceFee('10000');
  const tx=new TransactionBuilder(new Account(actor,'1'),{fee:'10100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(contract).call('test')).setSorobanData(data.build()).setTimeout(180).build();
  const gateway=new StellarGateway(config,{get:()=>({ready:true,assetCode:'DEMOUSD',networkPassphrase:Networks.TESTNET,issuer:actor,sacId:contract,merchantAddress:actor})});
  const simulation={id:'test',latestLedger:1,events:[],_parsed:true,transactionData:data,minResourceFee:'1000',result:{auth:[],retval:nativeToScVal(null)}};
  Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),simulateTransaction:async()=>simulation}});
  return {gateway,tx,simulation};
}
describe('signed envelope preflight',()=>{
  it('asks RPC to calculate an instruction allowance and its fee before signing',async()=>{
    const {gateway,simulation}=preflightFixture(),simulateTransaction=vi.fn(async()=>simulation);
    Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction}});
    await gateway.prepare(actor,{action:'APPROVE_REQUEST',input:{tripId:'trip',fundId:'1',contractId:contract,requestId:'1',expectedVersion:1}});
    expect(simulateTransaction).toHaveBeenCalledWith(expect.anything(),{cpuInstructions:100000});
  });
  it('accepts a sufficient budget without modifying the signed transaction',async()=>{
    const {gateway,tx}=preflightFixture(),before=tx.toXDR();await gateway.preflight(tx);expect(tx.toXDR()).toBe(before);
  });
  it('blocks a newly larger resource budget before broadcast',async()=>{
    const {gateway,tx,simulation}=preflightFixture();simulation.transactionData.setResources(10000,1000,1001);
    await expect(gateway.preflight(tx)).rejects.toThrow(/stale/i);
  });
  it('blocks a newly required footprint entry',async()=>{
    const {gateway,tx,simulation}=preflightFixture();simulation.transactionData.setReadWrite([new Contract(contract).getFootprint()]);
    await expect(gateway.preflight(tx)).rejects.toThrow(/stale/i);
  });
  it('blocks a fee increase and a failed re-simulation',async()=>{
    const {gateway,tx,simulation}=preflightFixture();simulation.minResourceFee='10001';await expect(gateway.preflight(tx)).rejects.toThrow(/stale/i);
    Object.assign(gateway,{server:{simulateTransaction:async()=>({error:'state changed'})}});await expect(gateway.preflight(tx)).rejects.toThrow(/stale/i);
  });
  it('keeps a specific RPC rejection for reconciliation without treating it as chain proof',async()=>{
    const {gateway,tx}=preflightFixture();
    Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),sendTransaction:async()=>({status:'ERROR',errorResult:new xdr.TransactionResult({feeCharged:0n,result:xdr.TransactionResultResult.txTooLate(),ext:xdr.TransactionResultExt.v0()})})}});
    await expect(gateway.broadcast(tx)).rejects.toMatchObject({code:'RPC_TX_TOO_LATE'});
  });
  it('extracts resource failure from an actual failed operation result',async()=>{
    const {gateway}=preflightFixture();
    const resultXdr=new xdr.TransactionResult({feeCharged:100n,result:xdr.TransactionResultResult.txFailed([xdr.OperationResult.opInner(xdr.OperationResultTr.invokeHostFunction(xdr.InvokeHostFunctionResult.invokeHostFunctionResourceLimitExceeded()))]),ext:xdr.TransactionResultExt.v0()});
    Object.assign(gateway,{server:{getTransaction:async()=>({status:'FAILED',ledger:12,resultXdr})}});
    expect(await gateway.result('hash')).toMatchObject({status:'FAILED',errorCode:'RESOURCE_LIMIT_EXCEEDED'});
  });
});
describe('fund preparation failures',()=>{
  it('reports a definite failed simulation as an editable rejection, before a signature or intent exists',async()=>{
    const gateway=new StellarGateway(config,{get:()=>({ready:true,assetCode:'DEMOUSD',networkPassphrase:Networks.TESTNET,issuer:actor,sacId:'C',merchantAddress:actor})});
    Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction:async()=>({error:'insufficient balance',latestLedger:1})}});
    await expect(gateway.prepare(actor,{action:'CONTRIBUTE',input:{tripId:'x',fundId:'12',contractId:'CCN3EIPJZRNO5ZURV24DECXRPEQJRBIQ2ZSZLIRY42VRZUIC4FZ7QEMQ',amountAtomic:'1000000000'}})).rejects.toMatchObject({status:400});
  });
});

describe('QR recipient setup failures',()=>{
 function missingLine(source:string){return new xdr.DiagnosticEvent({inSuccessfulContractCall:false,event:new xdr.ContractEvent({ext:xdr.ExtensionPoint.v0(),contractId:new xdr.ContractId(StrKey.decodeContract(source)),type:xdr.ContractEventType.diagnostic,body:xdr.ContractEventBody.v0(new xdr.ContractEventV0({topics:[],data:nativeToScVal([nativeToScVal('trustline entry is missing for account'),nativeToScVal(actor,{type:'address'})])}))})});}
 const action={action:'EXECUTE_REQUEST' as const,input:{tripId:'trip',contractId:contract,fundId:'1',requestId:'1',expectedVersion:1}};
 it('identifies the missing recipient trustline from the configured SAC before asking for a signature',async()=>{
  const {gateway}=preflightFixture();Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction:async()=>({_parsed:true,error:'HostError: Error(Contract, #13)',latestLedger:1,events:[missingLine(contract)]})}});
  await expect(gateway.prepare(actor,action)).rejects.toThrow(/chưa cho phép nhận DEMOUSD/);
 });
 it('does not mistake the same contract error number or another contract diagnostic for missing DEMOUSD permission',async()=>{
  const {gateway}=preflightFixture();Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction:async()=>({_parsed:true,error:'HostError: Error(Contract, #13)',latestLedger:1,events:[missingLine('CC5WVLCY5EQJJPOZZK76NDNGQWU5I7OTI54HBXD7MZUZ7GJD7XKJK6QU')]})}});
  await expect(gateway.prepare(actor,action)).rejects.toThrow(/Không mô phỏng được yêu cầu chi/);
 });
});

it('captures RPC contract event XDR alongside confirmed success',async()=>{const {gateway}=preflightFixture();Object.assign(gateway,{server:{getTransaction:async()=>({status:'SUCCESS',ledger:100,events:{contractEventsXdr:[[{toXDR:()=> 'verified-xdr'}]]}})}});expect((await gateway.result('a'.repeat(64))).eventSnapshot).toEqual(['verified-xdr']);});
