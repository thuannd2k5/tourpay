import {createHash} from 'node:crypto';
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {Asset,Contract,Networks,TransactionBuilder,nativeToScVal,rpc,scValToNative,StrKey,xdr} from '@stellar/stellar-sdk';
import {serializeOrderQr} from '@tourpay/validators';
import type {RequestAction} from '@tourpay/shared-types';
import {requestCall} from '../../be/src/blockchain/request-call';
import {readConfigForAsset} from './demo-config';
import {balance,ensureNetwork,existingIdentity,keyDirectory,rpcServer,submitOnce} from './operator';
import {withOperatorLock,writeJsonAtomic} from './operator-state';
function receiptPdf(){
 const stream='BT /F1 18 Tf 35 220 Td (TourPay - DEMO RECEIPT) Tj 0 -35 Td /F1 13 Tf (Travel expense paid in advance: 40 DEMOUSD) Tj 0 -25 Td (Stellar TESTNET - no real payment) Tj 0 -25 Td (Synthetic evidence for reimbursement tests) Tj ET';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 450 270] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream'];
 let body='%PDF-1.4\n';const offsets=[0];for(const [i,obj] of objects.entries()){offsets.push(Buffer.byteLength(body));body+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}const start=Buffer.byteLength(body);body+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';return Buffer.from(body);
}
async function main(){
 await ensureNetwork();const d=JSON.parse(readFileSync(process.argv[2]??'infrastructure/stellar/fund-deployments/m6-qr-v1.json','utf8')) as {network:string;contractId:string;contractVersion:number;sacId:string;wasmHash:string;revision:string};const demo=readConfigForAsset(d.sacId);
 if(d.network!=='testnet'||d.contractVersion!==5||d.sacId!==demo.sacId)throw Error('Untrusted reimbursement deployment');
 const contract=new Contract(d.contractId),entry=(await rpcServer.getLedgerEntries(contract.getFootprint())).entries[0]?.val;
 if(entry?.type!=='contractData'||entry.contractData.val.type!=='scvContractInstance'||entry.contractData.val.instance.executable.type!=='contractExecutableWasm'||Buffer.from(entry.contractData.val.instance.executable.wasmHash.value).toString('hex')!==d.wasmHash)throw Error('Unverified executable');
 const people=['an','linh','minh','vy'].map(name=>demo.identities[name]!),owner=people[0]!,claimant=people[2]!,merchant=demo.identities.merchant!;
 for(const person of [...people,merchant])existingIdentity(person.name,person.address);
 const prefix=demo.environmentId+'-m6-'+d.contractId.slice(0,16),fundId=createHash('sha256').update(prefix).digest().readBigUInt64BE()||1n,fund=nativeToScVal(fundId,{type:'u64'}),addr=(s:string)=>nativeToScVal(s,{type:'address'}),receipts:Record<string,string>={};
 const read=async(method:string,args:ReturnType<typeof nativeToScVal>[]=[]):Promise<{value:unknown;ledger:number}>=>{const tx=new TransactionBuilder(await rpcServer.getAccount(owner.address),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(contract.call(method,...args)).setTimeout(180).build(),s=await rpcServer.simulateTransaction(tx);if(!rpc.Api.isSimulationSuccess(s)||!s.result)throw Error('Cannot read reimbursement state');return {value:scValToNative(s.result.retval),ledger:s.latestLedger};};
 if((await read('asset')).value!==demo.sacId||(await read('version')).value!==5)throw Error('Contract configuration mismatch');
 const call=async(label:string,p:typeof owner,method:string,args:ReturnType<typeof nativeToScVal>[]=[])=>(receipts[label]=await submitOnce(prefix+'-'+label,p.name,p.address,[contract.call(method,addr(p.address),fund,...args)],true,{cpuInstructions:100000}));
 await call('create',owner,'create_fund');for(const [i,p] of people.entries())if(i){await call('invite-'+i,owner,'invite_member',[addr(p.address)]);await call('accept-'+i,p,'accept_invite');}
 await call('activate',owner,'activate_fund');for(const [i,p] of people.entries())await call('contribute-'+i,p,'contribute',[nativeToScVal(1000000000n,{type:'i128'})]);
 const base={tripId:'00000000-0000-4000-8000-000000000005',contractId:d.contractId,fundId:fundId.toString()},send=async(label:string,p:typeof owner,action:RequestAction)=>(receipts[label]=await submitOnce(prefix+'-'+label,p.name,p.address,[requestCall(p.address,action)],true,{cpuInstructions:100000}));
 await send('direct-create',owner,{action:'CREATE_REQUEST',input:{...base,requestId:'1',request:{recipient:merchant.address,amountAtomic:'1200000000',memo:'Hotel before reimbursement',allocations:people.map(p=>({memberAddress:p.address,amountAtomic:'300000000'}))}}});
 for(const [i,p] of [people[1]!,people[2]!].entries())await send('direct-approve-'+i,p,{action:'APPROVE_REQUEST',input:{...base,requestId:'1',expectedVersion:1}});
 await send('direct-pay',people[3]!,{action:'EXECUTE_REQUEST',input:{...base,requestId:'1',expectedVersion:1}});
 const fixture=resolve('infrastructure/stellar/fixtures/m5-advance-receipt.pdf');mkdirSync(resolve('infrastructure/stellar/fixtures'),{recursive:true});const pdf=receiptPdf();if(existsSync(fixture)&&!readFileSync(fixture).equals(pdf))throw Error('Receipt fixture changed; retain prior proof');if(!existsSync(fixture))writeFileSync(fixture,pdf);
 const proofHash=createHash('sha256').update(pdf).digest('hex'),input={...base,requestId:'2'};
 await send('advance-create',claimant,{action:'CREATE_REIMBURSEMENT_REQUEST',input:{...input,expenseId:'99',proofHash,request:{recipient:claimant.address,amountAtomic:'400000000',memo:'Taxi advanced by Minh',allocations:people.map(p=>({memberAddress:p.address,amountAtomic:'100000000'}))}}});
 for(const [i,p] of [people[0]!,people[1]!].entries())await send('advance-approve-'+i,p,{action:'APPROVE_REQUEST',input:{...input,expectedVersion:1}});
 const asset=new Asset(demo.assetCode,demo.issuer),baseline=resolve(keyDirectory,'tourpay-journal',prefix+'-claimant-before.json');
 if(!existsSync(baseline)){if(existsSync(resolve(keyDirectory,'tourpay-journal',prefix+'-advance-pay.json')))throw Error('Payment journal without baseline');writeJsonAtomic(baseline,{balance:await balance(claimant.address,asset)});}
 const before=(JSON.parse(readFileSync(baseline,'utf8')) as {balance:string}).balance;
 await send('advance-pay',people[3]!,{action:'EXECUTE_REQUEST',input:{...input,expectedVersion:1}});
 const result=await read('expense_context',[fund]),[snapshot,expenses,,requests]=result.value as [{balance:bigint;reserved:bigint;outstanding:bigint;expenses:Record<string,bigint>;contributions:Record<string,bigint>},Array<{id:bigint;booked:boolean;paid_at:bigint|null}>,bigint,Array<{id:bigint;expense_id:bigint;state:string[]}>];
 if(expenses[0]?.id!==99n||!expenses[0].booked||expenses[0].paid_at===null||requests.find(r=>r.id===2n)?.expense_id!==99n||requests.find(r=>r.id===2n)?.state[0]!=='Paid')throw Error('Reimbursement not booked and paid');
 const checkpoint=resolve(keyDirectory,'tourpay-journal',prefix+'-before-qr.json');
 if(!existsSync(checkpoint)){
  if(snapshot.balance!==2400000000n||snapshot.reserved!==0n||snapshot.outstanding!==0n||people.some(p=>snapshot.expenses[p.address]!==400000000n||snapshot.contributions[p.address]!==1000000000n))throw Error('Expected cash400->280->240 and allocated costs160 only once');
  writeJsonAtomic(checkpoint,JSON.parse(JSON.stringify({snapshot,ledger:result.ledger},(_k,v)=>typeof v==='bigint'?v.toString():v)));
 }
 const reimbursementCheckpoint=JSON.parse(readFileSync(checkpoint,'utf8')) as {snapshot:unknown;ledger:number};
 const after=await balance(claimant.address,asset);// Verify the recorded transaction, independent of later wallet activity.
 const paid=await rpcServer.getTransaction(receipts['advance-pay']!);let meta=paid.status===rpc.Api.GetTransactionStatus.SUCCESS?paid.resultMetaXdr:undefined;
 if(!meta){const response=await fetch('https://horizon-testnet.stellar.org/transactions/'+receipts['advance-pay']);if(!response.ok)throw Error('Cannot verify recorded reimbursement receipt');const historical=await response.json() as {successful:boolean;result_meta_xdr?:string};if(!historical.successful||!historical.result_meta_xdr)throw Error('Missing historical transaction metadata');meta=xdr.TransactionMeta.fromXDR(historical.result_meta_xdr,'base64');}
 if(meta.type!=='v4')throw Error('Unexpected reimbursement metadata version');
 const transfers=meta.v4.operations.flatMap(o=>o.events).filter(e=>e.contractId&&StrKey.encodeContract(e.contractId.value)===demo.sacId).map(e=>({topics:e.body.v0.topics.map(scValToNative),amount:scValToNative(e.body.v0.data)})).filter(e=>e.topics[0]==='transfer'&&e.topics[1]===d.contractId&&e.topics[2]===claimant.address);
 if(transfers.length!==1||transfers[0]!.amount!==400000000n)throw Error('Recorded receipt did not transfer exactly40 to the claimant');
 const settlement={txHash:receipts['advance-pay'],ledger:paid.status===rpc.Api.GetTransactionStatus.SUCCESS?paid.ledger:null,from:d.contractId,to:claimant.address,amountAtomic:'400000000',sacId:demo.sacId};

 // A second funded group is prepared before the short-lived order is registered.
 const secondId=fundId^0x1000000000000000n,second=nativeToScVal(secondId,{type:'u64'});
 const callSecond=async(label:string,p:typeof owner,method:string,args:ReturnType<typeof nativeToScVal>[]=[]) => (receipts[label]=await submitOnce(prefix+'-'+label,p.name,p.address,[contract.call(method,addr(p.address),second,...args)],true,{cpuInstructions:100000}));
 await callSecond('second-create',owner,'create_fund');for(const [i,p] of people.entries())if(i){await callSecond('second-invite-'+i,owner,'invite_member',[addr(p.address)]);await callSecond('second-accept-'+i,p,'accept_invite');}await callSecond('second-activate',owner,'activate_fund');await callSecond('second-contribute',owner,'contribute',[nativeToScVal(1000000000n,{type:'i128'})]);
 const orderId='BKK-001',orderRef={merchantAddress:merchant.address,orderId};receipts['order-create']=await submitOnce(prefix+'-order-create',merchant.name,merchant.address,[contract.call('create_order',addr(merchant.address),nativeToScVal(orderId),nativeToScVal(400000000n,{type:'i128'}),addr(merchant.address))],true,{cpuInstructions:100000});
 const qrInput={recipient:merchant.address,amountAtomic:'400000000',memo:'Bangkok Cafe QR',allocations:people.map(p=>({memberAddress:p.address,amountAtomic:'100000000'}))};
 await send('qr-create',owner,{action:'CREATE_QR_REQUEST',input:{...base,requestId:'3',orderRef,request:qrInput}});
 await send('qr-second-create',owner,{action:'CREATE_QR_REQUEST',input:{...base,fundId:secondId.toString(),requestId:'30',orderRef,request:qrInput}});
 for(const [i,p] of [people[1]!,people[2]!].entries()){await send('qr-approve-'+i,p,{action:'APPROVE_REQUEST',input:{...base,requestId:'3',expectedVersion:1}});await send('qr-second-approve-'+i,p,{action:'APPROVE_REQUEST',input:{...base,fundId:secondId.toString(),requestId:'30',expectedVersion:1}});}
 await send('qr-pay',people[3]!,{action:'EXECUTE_REQUEST',input:{...base,requestId:'3',expectedVersion:1}});

 const losingRequest=(await read('get_request',[second,nativeToScVal(30n,{type:'u64'})])).value as {state:string[]};const alreadyCancelled=losingRequest.state[0]==='Cancelled';
 const duplicateOp=alreadyCancelled?requestCall(owner.address,{action:'CREATE_QR_REQUEST',input:{...base,fundId:secondId.toString(),requestId:'31',orderRef,request:qrInput}}):contract.call('execute_request',addr(owner.address),second,nativeToScVal(30n,{type:'u64'}),nativeToScVal(1,{type:'u32'}));
 const duplicate=new TransactionBuilder(await rpcServer.getAccount(owner.address),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(duplicateOp).setTimeout(180).build(),blocked=await rpcServer.simulateTransaction(duplicate);
 if(!rpc.Api.isSimulationError(blocked)||!blocked.error.replaceAll(' ','').includes('Error(Contract,#29)'))throw Error('Expected global order-paid rejection for losing fund');
 const beforeCancel=(await read('get_fund',[second])).value as {balance:bigint;reserved:bigint};if(beforeCancel.balance!==1000000000n||beforeCancel.reserved!==(alreadyCancelled?0n:400000000n))throw Error('Losing fund was debited');
 await send('qr-second-cancel',owner,{action:'CANCEL_REQUEST',input:{...base,fundId:secondId.toString(),requestId:'30',expectedVersion:1}});
 const final=await read('request_context',[fund,nativeToScVal(0,{type:'u32'}),nativeToScVal(20,{type:'u32'})]),[finalFund,finalRequests]=final.value as [typeof snapshot,Array<{id:bigint;state:string[]}>];
 const orderContext=(await read('order_context',[addr(merchant.address),nativeToScVal(orderId)])).value as [{paid_at:bigint;paid_fund:bigint;paid_request:bigint},bigint],loser=(await read('get_fund',[second])).value as {balance:bigint;reserved:bigint};
 if(finalFund.balance!==2000000000n||finalFund.reserved!==0n||finalFund.outstanding!==0n||people.some(p=>finalFund.expenses[p.address]!==500000000n)||orderContext[0].paid_fund!==fundId||orderContext[0].paid_request!==3n||loser.balance!==1000000000n||loser.reserved!==0n)throw Error('QR accounting mismatch');
 const qrPaid=await rpcServer.getTransaction(receipts['qr-pay']!);if(qrPaid.status!==rpc.Api.GetTransactionStatus.SUCCESS||qrPaid.resultMetaXdr.type!=='v4')throw Error('Missing QR settlement receipt');const qrTransfers=qrPaid.resultMetaXdr.v4.operations.flatMap(o=>o.events).filter(e=>e.contractId&&StrKey.encodeContract(e.contractId.value)===demo.sacId).map(e=>({topic:e.body.v0.topics.map(scValToNative),amount:scValToNative(e.body.v0.data)})).filter(e=>e.topic[0]==='transfer'&&e.topic[1]===d.contractId&&e.topic[2]===merchant.address);if(qrTransfers.length!==1||qrTransfers[0]!.amount!==400000000n)throw Error('Merchant did not receive exactly40 in recorded QR receipt');
 const reconciliation=(await read('reconciliation')).value as [bigint,bigint,bigint];if(reconciliation[2]<0n||reconciliation[0]-reconciliation[1]!==reconciliation[2])throw Error('SAC deficit');
 const value={network:'testnet',revision:d.revision,contractId:d.contractId,fundId:fundId.toString(),requestId:'3',orderId,merchantAddress:merchant.address,qr:serializeOrderQr({v:1,network:'testnet',contractId:d.contractId,...orderRef}),snapshot:finalFund,request:finalRequests.find(r=>r.id===3n),order:orderContext[0],ledger:final.ledger,receiptFixture:'infrastructure/stellar/fixtures/m5-advance-receipt.pdf',proofHash,claimantWallet:{baseline:before,observedAtVerification:after},reimbursement:{expenseId:'99',requestId:'2',snapshot:reimbursementCheckpoint.snapshot,ledger:reimbursementCheckpoint.ledger,settlement},secondFundId:secondId.toString(),secondFund:loser,duplicateCheckMethod:alreadyCancelled?'create_qr_request (replay)':'execute_request',duplicateRejection:blocked.error,reconciliation,receipts};
 writeJsonAtomic(resolve('infrastructure/stellar/qr-proof.json'),JSON.parse(JSON.stringify(value,(_k,v)=>typeof v==='bigint'?v.toString():v)));console.log('PASS: testnet cash400->280->240->200, merchant received40 once, second fund blocked/100 retained/reserve released.');
}
void withOperatorLock(keyDirectory,main).catch(e=>{console.error(e instanceof Error?e.message:'QR proof failed');process.exitCode=1;});
