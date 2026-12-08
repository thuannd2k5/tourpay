import {describe,it,expect} from 'vitest';
import {Keypair} from '@stellar/stellar-sdk';
import type {ChainAction,FxScope,FxSnapshot} from '@tourpay/shared-types';
import {bindFxContent,canonicalJson,fxMarker} from './fx-binding';
const owner=Keypair.random().publicKey(),recipient=Keypair.random().publicKey();
const scope:FxScope={kind:'REQUEST',network:'testnet',contractId:'CB4FRAPOQGMPP7VNJZ2QWHYRFPB5HPAGITQSTREDI7FMOWYGNUO3I4LZ',tripId:'00000000-0000-4000-8000-000000000001',fundId:'1',requestId:'8',requestVersion:1};
const snapshot:FxSnapshot={quoteId:'00000000-0000-4000-8000-000000000002',purpose:'SPEND',currency:'THB',localMinor:'10500',usdcAtomic:'30000000',rounding:'UP_USDC_CENT',policy:{id:'p',revision:'DEMO-FX-1',rates:{VND:{numerator:'25000',denominator:'1'},THB:{numerator:'35',denominator:'1'}}}};
const action=():ChainAction=>({action:'CREATE_REQUEST',input:{tripId:scope.tripId,fundId:'1',contractId:scope.contractId,requestId:'8',request:{recipient,amountAtomic:'30000000',memo:'Ăn uống',allocations:[{memberAddress:owner,amountAtomic:'30000000'}]}}});
describe('FX canonical content committed by a Stellar signature',()=>{
 it('sorts object keys while preserving allocation order and all reviewed content',()=>{
  expect(canonicalJson({z:1,a:{d:2,b:3}})).toBe('{"a":{"b":3,"d":2},"z":1}');
  const a=action(),first=bindFxContent(owner,scope,snapshot,a);expect(first.digest).toMatch(/^[a-f0-9]{64}$/);
  if(!('request' in first.boundAction.input))throw Error('request');expect(first.boundAction.input.request.memo).toBe(`Ăn uống\n[FX1:${first.digest}]`);
  expect(fxMarker(first.boundAction.input.request.memo)).toBe(first.digest);
  for(const change of [()=>{if('request'in a.input)a.input.request.recipient=owner;},()=>{if('request'in a.input)a.input.request.allocations=[{memberAddress:recipient,amountAtomic:'30000000'}];},()=>{if('request'in a.input)a.input.request.memo='Khác';}]){
    const original=action();change();expect(bindFxContent(owner,scope,snapshot,a).digest).not.toBe(first.digest);Object.assign(a,original);
  }
  expect(bindFxContent(owner,scope,{...snapshot,policy:{...snapshot.policy,revision:'DEMO-FX-2'}},action()).digest).not.toBe(first.digest);
 });
 it('refuses amount, fund, version and purpose mismatches',()=>{
  expect(()=>bindFxContent(owner,{...scope,fundId:'2'},snapshot,action())).toThrow();
  expect(()=>bindFxContent(owner,{...scope,requestVersion:2},snapshot,action())).toThrow();
  expect(()=>bindFxContent(owner,scope,{...snapshot,usdcAtomic:'10000000'},action())).toThrow();
  expect(()=>bindFxContent(owner,scope,{...snapshot,purpose:'DEPOSIT'},action())).toThrow();
 });
 it('uses UTF-8 bytes for the 209-byte description limit and rejects reserved markers',()=>{
  const a=action();if(!('request'in a.input))throw Error('request');a.input.request.memo='a'.repeat(207)+'á';
  const b=bindFxContent(owner,scope,snapshot,a);if(!('request'in b.boundAction.input))throw Error('request');expect(Buffer.byteLength(b.boundAction.input.request.memo)).toBe(280);
  a.input.request.memo+='a';expect(()=>bindFxContent(owner,scope,snapshot,a)).toThrow();
  a.input.request.memo='[FX1:'+'a'.repeat(64)+']';expect(()=>bindFxContent(owner,scope,snapshot,a)).toThrow();
 });
 it('binds order metadata in a contract hash argument without changing QR or order inputs',()=>{
  const orderScope:FxScope={kind:'ORDER',network:'testnet',contractId:scope.contractId,merchantAddress:owner,orderId:'CAFE-001',version:1};
  const a:ChainAction={action:'CREATE_ORDER',input:{contractId:scope.contractId,orderId:'CAFE-001',recipient:owner,amountAtomic:'30000000'}};
  const b=bindFxContent(owner,orderScope,snapshot,a);expect(b.boundAction).toEqual(a);expect(b.contractFxHash).toBe(b.digest);
 });
});
