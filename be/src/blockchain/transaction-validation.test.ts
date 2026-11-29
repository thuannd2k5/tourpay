import { describe, expect, it } from 'vitest';
import { Account, Asset, Keypair, Networks, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { validateAction, verifySignedEnvelope } from './transaction-validation';
const actor=Keypair.random();
const recipient=Keypair.random().publicKey();
const make=(destination=recipient)=>new TransactionBuilder(new Account(actor.publicKey(),'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(Operation.payment({destination,asset:Asset.native(),amount:'1'})).setTimeout(180).build();
describe('transaction content and signature boundary',()=>{
  it('accepts a signed body without changing the intent',()=>{const tx=make(),unsigned=tx.toXDR();tx.sign(actor);expect(Buffer.from(verifySignedEnvelope(unsigned,tx.toXDR(),actor.publicKey()).hash()).toString('hex')).toBe(Buffer.from(tx.hash()).toString('hex'));});
  it('rejects a changed recipient even with a valid source signature',()=>{const original=make(),changed=make(Keypair.random().publicKey());changed.sign(actor);expect(()=>verifySignedEnvelope(original.toXDR(),changed.toXDR(),actor.publicKey())).toThrow();});
  it('rejects another signer and missing signatures',()=>{const tx=make(),unsigned=tx.toXDR();expect(()=>verifySignedEnvelope(unsigned,unsigned,actor.publicKey())).toThrow();tx.sign(Keypair.random());expect(()=>verifySignedEnvelope(unsigned,tx.toXDR(),actor.publicKey())).toThrow();});
  it('rejects signatures for another network',()=>{const original=make();const other=TransactionBuilder.fromXDR(original.toXDR(),Networks.PUBLIC);other.sign(actor);expect(()=>verifySignedEnvelope(original.toXDR(),other.toXDR(),actor.publicKey())).toThrow();});
  it('accepts a whole-cent test transfer action',()=>expect(validateAction(actor.publicKey(),{action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'10000000'}})).toEqual({action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'10000000'}}));
  it('pins every financial field in request action input and rejects client-selected token, expiry or invalid allocations',()=>{
    const base={tripId:'aabbccdd-1234-1234-1234-aabbccddeeff',fundId:'12',contractId:new Asset('DEMOUSD',actor.publicKey()).contractId(Networks.TESTNET),requestId:'9'},request={recipient,amountAtomic:'10000000',allocations:[{memberAddress:actor.publicKey(),amountAtomic:'10000000'}],memo:'Khách sạn'};
    for(const action of ['CREATE_REQUEST','REVISE_REQUEST','APPROVE_REQUEST','REJECT_REQUEST','CANCEL_REQUEST','EXPIRE_REQUEST','EXECUTE_REQUEST']){
      const input={...base,...(action!=='CREATE_REQUEST'?{expectedVersion:1}:{}),...(['CREATE_REQUEST','REVISE_REQUEST'].includes(action)?{request}:{}),...(action==='REJECT_REQUEST'?{reason:'Không đồng ý'}:{})};expect(validateAction(actor.publicKey(),{action,input})).toEqual({action,input});
      for(const change of [{requestId:'0'},{requestId:'01'},{expiresAt:123},{token:recipient},...(action!=='CREATE_REQUEST'?[{expectedVersion:0},{expectedVersion:1.1}]:[])])expect(()=>validateAction(actor.publicKey(),{action,input:{...input,...change}})).toThrow();
    }
    for(const change of [{amountAtomic:'0'},{allocations:[{memberAddress:actor.publicKey(),amountAtomic:'20000000'}]},{kind:'QR'},{expiresAt:123}])expect(()=>validateAction(actor.publicKey(),{action:'CREATE_REQUEST',input:{...base,request:{...request,...change}}})).toThrow();
  });
  it('accepts canonical fund operations and rejects ambiguous ids or extra financial fields',()=>{
    const base={tripId:'aabbccdd-1234-1234-1234-aabbccddeeff',fundId:'18446744073709551615',contractId:new Asset('DEMOUSD',actor.publicKey()).contractId(Networks.TESTNET)};
    for(const action of ['CREATE_FUND','INVITE_MEMBER','ACCEPT_INVITE','ACTIVATE_FUND','CONTRIBUTE']){
      const input={...base,...(action==='INVITE_MEMBER'?{member:recipient}:{}),...(action==='CONTRIBUTE'?{amountAtomic:'1000000000'}:{})};
      expect(validateAction(actor.publicKey(),{action,input})).toEqual({action,input});
      for(const change of [{fundId:'01'},{fundId:'0'},{fundId:'18446744073709551616'},{token:recipient},{contractId:recipient},{tripId:'invalid'},...(action==='CONTRIBUTE'?[{amountAtomic:'0'},{amountAtomic:'10000001'}]:[])])expect(()=>validateAction(actor.publicKey(),{action,input:{...input,...change}})).toThrow();
    }
  });
  it.each([
    {action:'WITHDRAW',input:{}},
    {action:'DEMO_TRANSFER',input:{recipient:'invalid',amountAtomic:'10000000'}},
    {action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'0'}},
    {action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'1e7'}},
    {action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'10000001'}},
    {action:'ADD_TRUSTLINE',input:{issuer:'attacker'}},
  ])('rejects unsupported or malformed input %j',input=>expect(()=>validateAction(actor.publicKey(),input)).toThrow());
});
