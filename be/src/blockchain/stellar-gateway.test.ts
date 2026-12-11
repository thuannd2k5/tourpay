import 'reflect-metadata';
import {describe,it,expect,vi} from 'vitest';
import {Asset,Account,Contract,Keypair,Networks,SorobanDataBuilder,TransactionBuilder,xdr,nativeToScVal,scValToNative,StrKey} from '@stellar/stellar-sdk';
import {StellarGateway} from './stellar-gateway';
const actor=Keypair.random().publicKey();
const config={host:'127.0.0.1',port:3001,databaseUrl:'postgresql://localhost/test',feOrigin:'http://localhost:3000',networkPassphrase:Networks.TESTNET,rpcUrl:'https://soroban-testnet.stellar.org'};
const contract='CB4FRAPOQGMPP7VNJZ2QWHYRFPB5HPAGITQSTREDI7FMOWYGNUO3I4LZ';
describe('Circle USDC wallet operations',()=>{
 it('commits an FX order digest as a contract argument with no transaction memo',async()=>{
  const {gateway,simulation}=preflightFixture();const digest='a'.repeat(64);
  Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction:async()=>simulation}});
  const action={action:'CREATE_ORDER' as const,input:{contractId:contract,orderId:'BKK-001',recipient:actor,amountAtomic:'30000000'}};
  const tx=await gateway.prepare(actor,action,{fxBinding:{scope:{kind:'ORDER'},contractFxHash:digest} as never});
  expect(tx.memo.type).toBe('none');const op=tx.operations[0]!;if(op.type!=='invokeHostFunction'||op.func.type!=='hostFunctionTypeInvokeContract')throw Error('contract call');
  const call=op.func.invokeContract;expect(call.functionName.toString()).toBe('create_order_fx');expect(call.args).toHaveLength(5);expect(Buffer.from(scValToNative(call.args[4]!) as Uint8Array).toString('hex')).toBe(digest);
 });
 const issuer='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',sacId='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
 const gateway=()=>new StellarGateway(config,{get:()=>({ready:true,assetCode:'USDC',networkPassphrase:Networks.TESTNET,issuer,sacId,merchantAddress:actor})});
 it('builds permission for the Circle asset, not a DEMOUSD asset under the Circle issuer',async()=>{
  const g=gateway();Object.assign(g,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1')}});
  const tx=await g.prepare(actor,{action:'ADD_TRUSTLINE',input:{}}),op=tx.operations[0]!;
  expect(op.type).toBe('changeTrust');if(op.type==='changeTrust'&&op.line instanceof Asset){expect(op.line.code).toBe('USDC');expect(op.line.issuer).toBe(issuer);}
 });
 it('reads only Circle USDC when the account also holds DEMOUSD and another USDC',async()=>{
  const fetcher=vi.spyOn(globalThis,'fetch').mockResolvedValue(new Response(JSON.stringify({balances:[{asset_type:'native',balance:'9999.0000000'},{asset_type:'credit_alphanum4',asset_code:'USDC',asset_issuer:actor,balance:'500.0000000'},{asset_type:'credit_alphanum12',asset_code:'DEMOUSD',asset_issuer:issuer,balance:'1000.0000000'},{asset_type:'credit_alphanum4',asset_code:'USDC',asset_issuer:issuer,balance:'20.0000000'}]})));
  try{expect(await gateway().balances(actor)).toMatchObject({trustline:true,assetCode:'USDC',assetBalance:'20.0000000'});}finally{fetcher.mockRestore();}
 });
});
function preflightFixture(){
  const data=new SorobanDataBuilder().setResources(10000,1000,1000).setResourceFee('10000');
  const tx=new TransactionBuilder(new Account(actor,'1'),{fee:'10100',networkPassphrase:Networks.TESTNET}).addOperation(new Contract(contract).call('test')).setSorobanData(data.build()).setTimeout(180).build();
  const gateway=new StellarGateway(config,{get:()=>({ready:true,assetCode:'DEMOUSD',networkPassphrase:Networks.TESTNET,issuer:actor,sacId:contract,merchantAddress:actor})});
  const simulation={id:'test',latestLedger:1,events:[],_parsed:true,transactionData:data,minResourceFee:'1000',result:{auth:[],retval:nativeToScVal(null)}};
  Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),simulateTransaction:async()=>simulation}});
  return {gateway,tx,simulation};
}
describe('signed envelope preflight',()=>{
  it('budgets the assembled authorization before asking for a signature, so an unchanged payment passes preflight',async()=>{
    const {gateway,simulation}=preflightFixture();
    const simulateTransaction=vi.fn(async(tx:import('@stellar/stellar-sdk').Transaction)=>{
      const op=tx.operations[0]!;if(op.type!=='invokeHostFunction'||op.func.type!=='hostFunctionTypeInvokeContract')throw Error('Expected contract call');
      const enforced=(op.auth?.length??0)>0;
      const auth=new xdr.SorobanAuthorizationEntry({credentials:xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),rootInvocation:new xdr.SorobanAuthorizedInvocation({function:xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(op.func.invokeContract),subInvocations:[]})});
      return {...simulation,transactionData:new SorobanDataBuilder().setResources(enforced?2756073:2750905,116,3420).setResourceFee(enforced?'36489':'36488'),minResourceFee:enforced?'36489':'36488',result:{auth:[auth],retval:nativeToScVal(null)}};
    });
    Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction}});
    const prepared=await gateway.prepare(actor,{action:'EXECUTE_REQUEST',input:{tripId:'trip',fundId:'1',contractId:contract,requestId:'1',expectedVersion:1}}),before=prepared.toXDR();
    await expect(gateway.preflight(prepared)).resolves.toBeUndefined();
    expect(prepared.toXDR()).toBe(before);
    const envelope=prepared.toEnvelope();if(envelope.type!=='envelopeTypeTx'||envelope.v1.tx.ext.type!=='sorobanData')throw Error('Expected Soroban transaction');
    expect(envelope.v1.tx.ext.sorobanData.resources.instructions).toBe(2756073);
  });
  it('asks RPC to calculate an instruction allowance and its fee before signing',async()=>{
    const {gateway,simulation}=preflightFixture(),simulateTransaction=vi.fn(async()=>simulation);
    Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction}});
    await gateway.prepare(actor,{action:'APPROVE_REQUEST',input:{tripId:'trip',fundId:'1',contractId:contract,requestId:'1',expectedVersion:1}});
    expect(simulateTransaction).toHaveBeenCalledWith(expect.anything(),{cpuInstructions:100000});
  });
  it('does not return an envelope when authorization enforcement fails during preparation',async()=>{
    const {gateway,simulation}=preflightFixture();
    const simulateTransaction=vi.fn().mockResolvedValueOnce(simulation).mockResolvedValueOnce({_parsed:true,latestLedger:1,error:'authorization changed'});
    Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction}});
    await expect(gateway.prepare(actor,{action:'EXECUTE_REQUEST',input:{tripId:'trip',fundId:'1',contractId:contract,requestId:'1',expectedVersion:1}})).rejects.toMatchObject({status:400});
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

describe('fund creation resource fee drift',()=>{
 it('includes bounded fee headroom before wallet signing so rent drift alone does not block the unchanged fund',async()=>{
  const {gateway,simulation}=preflightFixture();let preflight=false;const initial='753595259',later='753623824';
  const simulateTransaction=vi.fn(async()=>({...simulation,minResourceFee:preflight?later:initial,transactionData:new SorobanDataBuilder().setResources(1067102,0,848).setResourceFee(preflight?later:initial)}));
  Object.assign(gateway,{server:{getNetwork:async()=>({passphrase:Networks.TESTNET}),getAccount:async()=>new Account(actor,'1'),simulateTransaction}});
  const tx=await gateway.prepare(actor,{action:'CREATE_FUND',input:{tripId:'trip',fundId:'123',contractId:contract}}),unsigned=tx.toXDR();preflight=true;
  await expect(gateway.preflight(tx)).resolves.toBeUndefined();expect(tx.toXDR()).toBe(unsigned);const envelope=tx.toEnvelope();if(envelope.type!=='envelopeTypeTx'||envelope.v1.tx.ext.type!=='sorobanData')throw Error('Soroban envelope');expect(envelope.v1.tx.ext.sorobanData.resourceFee).toBe(761131212n);expect(BigInt(tx.fee)).toBe(761131312n);expect(tx.sequence).toBe('2');expect(tx.signatures).toHaveLength(0);
 });
});
