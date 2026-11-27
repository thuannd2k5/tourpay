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
  it.each([
    {action:'WITHDRAW',input:{}},
    {action:'DEMO_TRANSFER',input:{recipient:'invalid',amountAtomic:'10000000'}},
    {action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'0'}},
    {action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'1e7'}},
    {action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'10000001'}},
    {action:'ADD_TRUSTLINE',input:{issuer:'attacker'}},
  ])('rejects unsupported or malformed input %j',input=>expect(()=>validateAction(actor.publicKey(),input)).toThrow());
});
