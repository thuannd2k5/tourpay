import {RampTransitionCoordinator} from '../modules/ramps/ramp-transition-coordinator';
import {SettlementsService} from '../modules/settlements/settlements.service';
import {FxBindingService} from '../modules/fx/fx-binding.service';
import {hasFxMarker} from '../modules/fx/fx-binding';
import {isSettlementAction} from '@tourpay/shared-types';
import {OrdersService} from '../modules/merchants/orders.service';
import { Inject, Injectable, BadRequestException, ConflictException, ForbiddenException, NotFoundException, Optional } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Networks } from '@stellar/stellar-sdk';
import type { PrepareIntentInput, PreparedTransaction, TransactionView } from '@tourpay/shared-types';
import {SUBMISSION_MARGIN_MS} from '@tourpay/shared-types';
import { IntentRepository, type IntentRecord } from './intent-repository';
import { StellarGateway, type GatewayPort } from './stellar-gateway';
import { validateAction, verifySignedEnvelope } from './transaction-validation';
import {FundsService} from '../modules/funds/funds.service';
import {RequestsService} from '../modules/requests/requests.service';
import {assertSubmissionTime,submissionErrorCode} from './submission-safety';
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
const uuid=(value:unknown):value is string=>typeof value==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
@Injectable()
export class TransactionIntentsService {
  constructor(@Inject(IntentRepository) private readonly repository:IntentRepository,@Inject(StellarGateway) private readonly gateway:GatewayPort,@Optional() @Inject(FundsService) private readonly funds?:FundsService,@Optional() @Inject(RequestsService) private readonly requests?:RequestsService,@Optional() @Inject(OrdersService) private readonly orders?:OrdersService,@Optional() @Inject(SettlementsService) private readonly settlements?:SettlementsService,@Optional() @Inject(FxBindingService) private readonly fx?:FxBindingService,@Optional() @Inject(RampTransitionCoordinator) private readonly ramps?:RampTransitionCoordinator) {}
  private token(token:unknown):string {if(typeof token!=='string' || !/^[0-9a-f]{64}$/.test(token)) throw new BadRequestException('A 32-byte intent access token is required');return token;}
  private authorize(row:IntentRecord,token:string) {
    const expected=row.capabilityHash;
    if(!expected || !timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(digest(this.token(token)),'hex'))) throw new ForbiddenException('Invalid intent access token');
  }
  private view(row:IntentRecord):TransactionView {return {intentId:row.id,txHash:row.status==='CANCELLED'?null:row.txHash,status:row.status,errorCode:row.errorCode};}
  private prepared(row:IntentRecord):PreparedTransaction {
    if(!row.unsignedXdr) throw new ConflictException('Intent has no prepared transaction');
    return {intentId:row.id,unsignedXdr:row.unsignedXdr,networkPassphrase:Networks.TESTNET,expiresAt:row.expiresAt.toISOString()};
  }
  async prepare(input:PrepareIntentInput,token:string,sessionActor:string):Promise<PreparedTransaction> {
    this.token(token);
    if(!input || typeof input.actor!=='string' || !uuid(input.clientRequestId)) throw new BadRequestException('Invalid prepare input');
    if(input.actor!==sessionActor)throw new ForbiddenException('Transaction actor must match the signed-in wallet');
    let action;
    try {action=validateAction(input.actor,input.action);} catch {throw new BadRequestException('Invalid or unsupported testnet action');}
    if(action.action==='RAMP_WITHDRAW'&&input.clientRequestId!==input.clientRequestId.toLowerCase())throw new BadRequestException('Mã yêu cầu rút phải là UUID chữ thường');
    if(input.fxBindingId!==undefined&&!uuid(input.fxBindingId))throw new BadRequestException('Invalid FX binding ID');
    if(!input.fxBindingId&&'request'in action.input&&hasFxMarker(action.input.request.memo))throw new BadRequestException('FX marker requires an authorized binding');
    const payloadHash=digest(JSON.stringify({actor:input.actor,action,...(input.fxBindingId?{fxBindingId:input.fxBindingId}:{})}));
    const existing=await this.repository.findByClientId(input.clientRequestId);
    if(existing) {
      this.authorize(existing,token);
      if(existing.payloadHash!==payloadHash) throw new ConflictException('Idempotency key cannot be reused with different content');
      return this.prepared(existing);
    }
    await this.repository.expirePrepared(input.actor);
    if(await this.repository.findActive(input.actor)) throw new ConflictException('This wallet has an unfinished transaction. Reconcile it before preparing another.');
    if(action.action==='RAMP_WITHDRAW'){if(!this.ramps)throw new ForbiddenException('Rút mô phỏng chưa sẵn sàng');await this.ramps.authorizeWithdrawal(input.actor,action,'PREPARE');}
    if(action.action==='CREATE_ORDER'){if(!this.orders)throw new ForbiddenException('Merchant actions unavailable');await this.orders.authorize(input.actor,action);}
    if(isSettlementAction(action)){if(!this.settlements)throw new ForbiddenException('Settlement actions unavailable');await this.settlements.authorize(input.actor,action);}
    if('tripId' in action.input&&!isSettlementAction(action)){if(!this.funds)throw new ForbiddenException('Fund actions unavailable');await this.funds.authorize(input.actor,action as import('@tourpay/shared-types').TripChainAction);}
    if(action.action.endsWith('_REQUEST')){if(!this.requests)throw new ForbiddenException('Request actions unavailable');await this.requests.authorize(input.actor,action as import('@tourpay/shared-types').RequestAction);}
    if(input.fxBindingId&&!this.fx)throw new ForbiddenException('FX unavailable');
    const binding=input.fxBindingId?await this.fx!.authorizeBinding(input.actor,action,input.fxBindingId,input.clientRequestId):undefined;
    const tx=await this.gateway.prepare(input.actor,action,binding?{fxBinding:binding}:undefined);
    const data={actor:input.actor,clientRequestId:input.clientRequestId,capabilityHash:digest(token),payloadHash,unsignedXdr:tx.toXDR(),txHash:Buffer.from(tx.hash()).toString('hex'),expiresAt:new Date(Number(tx.timeBounds?.maxTime ?? 0)*1000),action:action.action,...(input.fxBindingId?{fxBindingId:input.fxBindingId}:{}),...(!('tripId' in action.input)?{actionInput:{...action.input} as import('../generated/prisma/client').Prisma.InputJsonObject}:{}),...('tripId' in action.input?{tripId:action.input.tripId,actionInput:{...action.input} as import('../generated/prisma/client').Prisma.InputJsonObject}: {})};
    try {return this.prepared(await (action.action==='RAMP_WITHDRAW'?this.ramps!.prepareIntent(data):this.repository.create(data)));}
    catch(error) {if(error && typeof error==='object' && 'code' in error && error.code==='P2002') throw new ConflictException('A concurrent transaction is already prepared for this wallet');throw error;}
  }
  private async get(id:string,token:string,sessionActor:string):Promise<IntentRecord> {
    this.token(token);
    if(!uuid(id)) throw new BadRequestException('Invalid intent ID');
    const row=await this.repository.findById(id);
    if(!row) throw new NotFoundException('Intent not found');
    if(row.user.walletAddress!==sessionActor)throw new ForbiddenException('Intent belongs to another wallet');
    this.authorize(row,token);return row;
  }
  async abandon(id:string,token:string,sessionActor:string):Promise<TransactionView>{
    const row=await this.get(id,token,sessionActor);
    if(row.action==='RAMP_WITHDRAW'){if(!this.ramps||!row.actionInput)throw new ConflictException('Thiếu yêu cầu rút');await this.ramps.requestCancel(sessionActor,String((row.actionInput as import('../generated/prisma/client').Prisma.JsonObject).rampId));return this.view((await this.repository.findById(id))!);}
    if(row.status==='CANCELLED')return this.view(row);
    if(row.status==='PREPARED'&&await this.repository.abandonPrepared(id))return this.view((await this.repository.findById(id))!);
    const current=(await this.repository.findById(id))!;
    if(current.status==='CANCELLED')return this.view(current);
    throw new ConflictException('Chỉ bỏ được lượt ký chưa gửi. Giao dịch đã gửi hoặc chưa rõ kết quả phải được kiểm tra trạng thái.');
  }
  private async authorizeSubmission(row:IntentRecord){
    const actor=row.user.walletAddress;
    if(row.action==='RAMP_WITHDRAW'){if(!this.ramps||!row.actionInput)throw new ConflictException('Thiếu yêu cầu rút');await this.ramps.authorizeWithdrawal(actor,validateAction(actor,{action:row.action,input:row.actionInput}) as import('@tourpay/shared-types').WithdrawalAction,'SUBMIT');}
    if(row.fxBindingId){if(!this.fx||!row.actionInput||!row.clientRequestId)throw new ConflictException('FX snapshot unavailable');await this.fx.authorizeBinding(actor,validateAction(actor,{action:row.action,input:row.actionInput}),row.fxBindingId,row.clientRequestId);}
    if(['APPROVE_REQUEST','EXECUTE_REQUEST'].includes(row.action)){if(!this.requests||!row.actionInput)throw new ConflictException('Request snapshot unavailable');await this.requests.authorize(actor,validateAction(actor,{action:row.action,input:row.actionInput}) as import('@tourpay/shared-types').RequestAction);}
  }
  async submit(id:string,signedXdr:string,token:string,sessionActor:string):Promise<TransactionView> {
    const row=await this.get(id,token,sessionActor);
    if(!row.unsignedXdr || typeof signedXdr!=='string') throw new BadRequestException('Missing signed transaction');
    let tx;
    try {tx=verifySignedEnvelope(row.unsignedXdr,signedXdr,row.user.walletAddress);} catch {throw new BadRequestException('Signature or transaction content does not match the intent');}
    if(row.status!=='PREPARED') return this.reconcileRow(row);
    if(row.expiresAt.getTime()<=Date.now()) {await this.repository.expirePrepared(row.user.walletAddress);return this.view((await this.repository.findById(id))!);}
    assertSubmissionTime(tx,row.expiresAt.getTime());
    await this.authorizeSubmission(row);
    await this.gateway.preflight?.(tx);
    assertSubmissionTime(tx,row.expiresAt.getTime());
    const claimed=row.action==='RAMP_WITHDRAW'?await this.ramps!.claimSubmission(id,tx.toXDR()):await this.repository.markBroadcast(id,tx.toXDR());
    if(!claimed) return this.reconcileRow((await this.repository.findById(id))!);
    if(row.action==='RAMP_WITHDRAW'){let uncertain=false;try{await this.gateway.broadcast(tx);}catch{uncertain=true;}await this.ramps!.noteBroadcast(id,uncertain);return this.reconcileRow((await this.repository.findById(id))!);}
    try {await this.gateway.broadcast(tx);await this.repository.update(id,{status:'PENDING',errorCode:null});}
    catch(error) {await this.repository.update(id,{status:'UNKNOWN',errorCode:submissionErrorCode(error)});}
    return this.reconcileRow((await this.repository.findById(id))!);
  }
  async reconcile(id:string,token:string,sessionActor:string):Promise<TransactionView> {return this.reconcileRow(await this.get(id,token,sessionActor));}
  async reconcileRow(row:IntentRecord):Promise<TransactionView> {
    if(row.action==='RAMP_WITHDRAW'){if(!this.ramps)throw new ConflictException('Rút mô phỏng chưa sẵn sàng');return this.view(await this.ramps.reconcileIntent(row.id));}
    if(['SUCCESS','FAILED','EXPIRED','CANCELLED'].includes(row.status)) return this.view(row);
    if(!row.broadcastAt) {
      await this.repository.expirePrepared(row.user.walletAddress);
      return this.view((await this.repository.findById(row.id))!);
    }
    if(!row.txHash) return this.view(row);
    try {
      const result=await this.gateway.result(row.txHash);
      if(result.status==='SUCCESS' || result.status==='FAILED') {
        const updated=await this.repository.update(row.id,{status:result.status,errorCode:result.status==='FAILED'?(result.errorCode??'CHAIN_TRANSACTION_FAILED'):null,...(result.ledger?{confirmedLedger:BigInt(result.ledger)}:{}),...(result.status==='SUCCESS'&&result.eventSnapshot?{verifiedEventsXdr:result.eventSnapshot}:{})});
        return this.view(updated!);
      }
      const earliest=Math.floor(row.createdAt.getTime()/1000)-60,expiry=Math.ceil(row.expiresAt.getTime()/1000)+30;
      if(result.status==='NOT_FOUND' && result.oldestLedgerCloseTime!==undefined && result.latestLedgerCloseTime!==undefined && result.oldestLedgerCloseTime<=earliest && result.latestLedgerCloseTime>=expiry) {
        return this.view((await this.repository.update(row.id,{status:'EXPIRED',errorCode:'PROVEN_NOT_INCLUDED'}))!);
      }
      if(row.signedXdr && row.expiresAt.getTime()-Date.now()>SUBMISSION_MARGIN_MS) {
        await this.authorizeSubmission(row);
        if(!await this.repository.claimRetry(row.id))return this.view((await this.repository.findById(row.id))!);
        const tx=verifySignedEnvelope(row.unsignedXdr!,row.signedXdr,row.user.walletAddress);
        try {await this.gateway.broadcast(tx);await this.repository.update(row.id,{status:'PENDING',errorCode:null});}
        catch(error) {await this.repository.update(row.id,{status:'UNKNOWN',errorCode:submissionErrorCode(error)});}
      }
    } catch { /* A timeout or missing history never proves a payment failed. */ }
    const current=(await this.repository.findById(row.id))!;
    if(['SUCCESS','FAILED','EXPIRED','CANCELLED'].includes(current.status)) return this.view(current);
    return this.view((await this.repository.update(row.id,{status:current.status==='SUBMITTED'?'PENDING':current.status as 'PENDING'|'UNKNOWN'}))!);
  }
}
