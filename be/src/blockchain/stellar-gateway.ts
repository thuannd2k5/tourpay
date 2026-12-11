import {withResourceFeeHeadroom} from './resource-fee-budget';
import { Inject, Injectable, BadRequestException, ConflictException } from '@nestjs/common';
import {assertSubmissionTime,resultCode} from './submission-safety';
import { Asset, Contract, Networks, Operation, rpc, Transaction, TransactionBuilder, nativeToScVal, scValToNative, StrKey } from '@stellar/stellar-sdk';
import type {VerifiedFxBinding} from '../modules/fx/fx-binding.service';
import type { ChainAction, WalletBalanceView } from '@tourpay/shared-types';
import { APP_CONFIG } from '../config/config.module';
import type { AppConfig } from '../config/env';
import { DemoConfigService } from './demo-config.service';
import {isSettlementAction} from '@tourpay/shared-types';
import {settlementCall} from './settlement-call';
import {requestCall} from './request-call';
import type {RequestAction} from '@tourpay/shared-types';
import {prepareWithdrawal} from '../modules/ramps/withdrawal-builder';
import {readLegacyAsset} from './asset-config';
export interface ChainResult {eventSnapshot?:string[]; status:'SUCCESS'|'FAILED'|'NOT_FOUND'; errorCode?:string; ledger?:string; oldestLedgerCloseTime?:number; latestLedgerCloseTime?:number }
export interface GatewayPort { prepare(actor:string,action:ChainAction,context?:{fxBinding:VerifiedFxBinding}):Promise<Transaction>; preflight?(tx:Transaction):Promise<void>; broadcast(tx:Transaction):Promise<void>; result(hash:string):Promise<ChainResult> }

@Injectable()
export class StellarGateway implements GatewayPort {
  private readonly server:rpc.Server;
  constructor(@Inject(APP_CONFIG) private readonly config:AppConfig,@Inject(DemoConfigService) private readonly demo:DemoConfigService) {
    this.server=new rpc.Server(config.rpcUrl,{allowHttp:config.rpcUrl.startsWith('http:'),timeout:10000});
  }
  private async network() {
    if((await this.server.getNetwork()).passphrase!==Networks.TESTNET) throw new Error('RPC is not Stellar testnet');
  }
  private simulationFailure(simulation:rpc.Api.SimulateTransactionResponse,fallback:string):never {
    const active=this.demo.get(),legacy=readLegacyAsset(),assets=[active,...legacy?[legacy]:[]];
    for(const diagnostic of simulation.events??[]){
      const e=diagnostic.event,asset=assets.find(a=>e.contractId&&StrKey.encodeContract(e.contractId.value)===a.sacId);if(!asset||e.body.type!=='v0')continue;
      const data=scValToNative(e.body.v0.data);
      if(Array.isArray(data)&&data[0]==='trustline entry is missing for account'&&typeof data[1]==='string'&&StrKey.isValidEd25519PublicKey(data[1]))throw new BadRequestException('Ví nhận '+data[1].slice(0,6)+'…'+data[1].slice(-6)+' chưa cho phép nhận '+asset.assetCode+'. Thêm trustline đúng tài sản trong ví (issuer '+asset.issuer+'); với tài sản hiện tại có thể bấm “Cho phép nhận '+active.assetCode+'” trên trang chủ TourPay. Sau đó thử lại cùng yêu cầu nếu đơn còn hạn. Tiền chưa được chuyển.');
    }
    throw new BadRequestException(fallback);
  }
  private async assembleForSigning(tx:Transaction,simulation:rpc.Api.SimulateTransactionSuccessResponse):Promise<Transaction> {
    const assembled=rpc.assembleTransaction(tx,simulation).build();
    // Recording authorization omits verification work. Budget the assembled
    // authorization in enforce mode before the wallet signs the immutable XDR.
    const enforced=await this.server.simulateTransaction(assembled,{cpuInstructions:100000},'enforce');
    if(!rpc.Api.isSimulationSuccess(enforced)||rpc.Api.isSimulationRestore(enforced))this.simulationFailure(enforced,'Chưa chuẩn bị được giao dịch để ký. Kiểm tra trạng thái và thử lại. Giao dịch chưa được gửi lên Stellar.');
    return withResourceFeeHeadroom(rpc.assembleTransaction(assembled,enforced).build());
  }
  async prepare(actor:string,action:ChainAction,context?:{fxBinding:VerifiedFxBinding}):Promise<Transaction> {
    await this.network();
    if(action.action==='RAMP_WITHDRAW'){
      if(!this.config.simulation?.enabled||action.input.reserveAddress!==this.config.simulation.reserveAddress)throw new BadRequestException('Sai ví dự trữ Testnet');
      return prepareWithdrawal(await this.server.getAccount(actor),action.input);
    }
    const demo=this.demo.get();
    if(!demo.ready || !demo.issuer || !demo.sacId) throw new Error('Demo asset is not configured');
    const account=await this.server.getAccount(actor);
    const builder=new TransactionBuilder(account,{fee:'100',networkPassphrase:Networks.TESTNET});
    if(action.action==='ADD_TRUSTLINE') return builder.addOperation(Operation.changeTrust({asset:new Asset(demo.assetCode,demo.issuer),limit:'1000000'})).setTimeout(180).build();
    if(isSettlementAction(action)){const tx=builder.addOperation(settlementCall(actor,action)).setTimeout(180).build(),simulation=await this.server.simulateTransaction(tx,{cpuInstructions:100000});if(!rpc.Api.isSimulationSuccess(simulation))this.simulationFailure(simulation,'Chưa mô phỏng được quyết toán. Kiểm tra xác nhận, khoản nợ và trạng thái quỹ');return this.assembleForSigning(tx,simulation);}
    if(action.action==='CREATE_ORDER'){
      const input=action.input,tx=builder.addOperation(new Contract(input.contractId).call(context?.fxBinding.contractFxHash?'create_order_fx':'create_order',nativeToScVal(actor,{type:'address'}),nativeToScVal(input.orderId),nativeToScVal(BigInt(input.amountAtomic),{type:'i128'}),nativeToScVal(input.recipient,{type:'address'}),...(context?.fxBinding.contractFxHash?[nativeToScVal(Buffer.from(context.fxBinding.contractFxHash,'hex'))]:[]))).setTimeout(180).build(),simulation=await this.server.simulateTransaction(tx,{cpuInstructions:100000});if(!rpc.Api.isSimulationSuccess(simulation))throw new BadRequestException('Chưa tạo được đơn. Kiểm tra ví Testnet, mã đơn và số tiền');return this.assembleForSigning(tx,simulation);
    }
    if(action.action.endsWith('_REQUEST')){
      const tx=builder.addOperation(requestCall(actor,action as RequestAction)).setTimeout(180).build(),simulation=await this.server.simulateTransaction(tx,{cpuInstructions:100000});
      if(!rpc.Api.isSimulationSuccess(simulation))this.simulationFailure(simulation,'Không mô phỏng được yêu cầu chi. Kiểm tra phiên bản, quyền, hạn dùng và tiền khả dụng');
      return this.assembleForSigning(tx,simulation);
    }
    if(action.action!=='DEMO_TRANSFER'&&'tripId' in action.input&&!action.action.endsWith('_REQUEST')) {
      const methods={CREATE_FUND:'create_fund',INVITE_MEMBER:'invite_member',ACCEPT_INVITE:'accept_invite',ACTIVATE_FUND:'activate_fund',CONTRIBUTE:'contribute'};
      const args=[nativeToScVal(actor,{type:'address'}),nativeToScVal(BigInt(action.input.fundId),{type:'u64'}),...(action.action==='INVITE_MEMBER'?[nativeToScVal(action.input.member,{type:'address'})]:[]),...(action.action==='CONTRIBUTE'?[nativeToScVal(BigInt(action.input.amountAtomic),{type:'i128'})]:[])];
      const tx=builder.addOperation(new Contract(action.input.contractId).call(methods[action.action as keyof typeof methods],...args)).setTimeout(180).build(),simulation=await this.server.simulateTransaction(tx,{cpuInstructions:100000});
      if(!rpc.Api.isSimulationSuccess(simulation))throw new BadRequestException('Không mô phỏng được giao dịch quỹ. Kiểm tra quyền, trạng thái và số dư tài sản của quỹ.');
      return this.assembleForSigning(tx,simulation);
    }
    if(action.action!=='DEMO_TRANSFER')throw new BadRequestException('Unsupported action');
    const entry=(await this.server.getLedgerEntries(new Contract(demo.sacId).getFootprint())).entries[0]?.val;
    if(entry?.type!=='contractData' || entry.contractData.val.type!=='scvContractInstance' || entry.contractData.val.instance.executable.type!=='contractExecutableStellarAsset') throw new Error('SAC executable could not be verified');
    const call=new Contract(demo.sacId).call('transfer',nativeToScVal(actor,{type:'address'}),nativeToScVal(action.input.recipient,{type:'address'}),nativeToScVal(BigInt(action.input.amountAtomic),{type:'i128'}));
    const tx=builder.addOperation(call).setTimeout(180).build();
    const simulation=await this.server.simulateTransaction(tx,{cpuInstructions:100000});
    if(!rpc.Api.isSimulationSuccess(simulation)) throw new BadRequestException('Transfer simulation failed. Check '+demo.assetCode+' balance and recipient trustline.');
    return this.assembleForSigning(tx,simulation);
  }
  async preflight(tx:Transaction):Promise<void>{
    assertSubmissionTime(tx);
    const envelope=tx.toEnvelope();
    if(envelope.type!=='envelopeTypeTx'||envelope.v1.tx.ext.type!=='sorobanData')return;
    const declared=envelope.v1.tx.ext.sorobanData,simulation=await this.server.simulateTransaction(tx);
    if(!rpc.Api.isSimulationSuccess(simulation)||rpc.Api.isSimulationRestore(simulation))throw new ConflictException('Prepared transaction stale. Check its status and wait for expiry before preparing a fresh signature.');
    const required=simulation.transactionData.build(),have=declared.resources,need=required.resources;
    const writable=new Set(have.footprint.readWrite.map(key=>key.toXDR('base64'))),readable=new Set([...have.footprint.readOnly,...have.footprint.readWrite].map(key=>key.toXDR('base64')));
    if(need.instructions>have.instructions||need.diskReadBytes>have.diskReadBytes||need.writeBytes>have.writeBytes||BigInt(simulation.minResourceFee)>declared.resourceFee||need.footprint.readWrite.some(key=>!writable.has(key.toXDR('base64')))||need.footprint.readOnly.some(key=>!readable.has(key.toXDR('base64'))))throw new ConflictException('Prepared transaction stale. Check its status and wait for expiry before preparing a fresh signature.');
    // A signature commits to the original budget and footprint. Never reassemble it here.
    assertSubmissionTime(tx);
  }
  async broadcast(tx:Transaction):Promise<void> {
    await this.network();
    assertSubmissionTime(tx);
    const response=await this.server.sendTransaction(tx);
    if(response.status==='ERROR' || response.status==='TRY_AGAIN_LATER') throw Object.assign(new Error('RPC submission needs reconciliation'),{code:`RPC_${response.status==='ERROR'?resultCode(response.errorResult):'TRY_AGAIN_LATER'}`});
  }
  async result(hash:string):Promise<ChainResult> {
    const result=await this.server.getTransaction(hash);
    return {status:result.status,...(result.status==='SUCCESS'?{eventSnapshot:result.events.contractEventsXdr.flat().map(e=>e.toXDR('base64'))}:{}),...(result.status==='FAILED'?{errorCode:resultCode(result.resultXdr)}:{}),ledger:'ledger' in result?String(result.ledger):undefined,oldestLedgerCloseTime:result.oldestLedgerCloseTime,latestLedgerCloseTime:result.latestLedgerCloseTime};
  }
  async balances(address:string):Promise<WalletBalanceView> {
    const demo=this.demo.get();
    const response=await fetch(`https://horizon-testnet.stellar.org/accounts/${encodeURIComponent(address)}`,{signal:AbortSignal.timeout(10000)});
    if(response.status===404) return {address,funded:false,trustline:false,xlmBalance:'0',assetCode:demo.assetCode,assetBalance:'0',demoUsdBalance:'0'};
    if(!response.ok) throw new Error('Cannot read testnet balances');
    const account=await response.json() as {balances:Array<{asset_type:string;asset_code?:string;asset_issuer?:string;balance:string}>};
    const asset=account.balances.find(row=>row.asset_code===demo.assetCode && row.asset_issuer===demo.issuer);
    return {address,funded:true,trustline:!!asset,xlmBalance:account.balances.find(row=>row.asset_type==='native')?.balance ?? '0',assetCode:demo.assetCode,assetBalance:asset?.balance??'0',demoUsdBalance:asset?.balance ?? '0'};
  }
}
