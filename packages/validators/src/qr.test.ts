import {describe,it,expect} from 'vitest';
import {Asset,Keypair,Networks} from '@stellar/stellar-sdk';
import {parseOrderQr,serializeOrderQr} from './qr';
const merchant=Keypair.random().publicKey(),contract=new Asset('DEMOUSD',merchant).contractId(Networks.TESTNET),ref={v:1 as const,network:'testnet' as const,contractId:contract,merchantAddress:merchant,orderId:'BKK-001'};
describe('authoritative QR references',()=>{
 it('round trips only the immutable order reference, without money fields',()=>{expect(parseOrderQr(serializeOrderQr(ref),contract)).toEqual(ref);});
 it.each([{...ref,network:'public'},{...ref,v:2},{...ref,amount:'1'},{...ref,recipient:merchant},{...ref,orderId:'../BKK'},{...ref,orderId:'_BAD'},{...ref,merchantAddress:'G'+'A'.repeat(55)}])('rejects unsafe or extended QR %#',value=>{expect(()=>parseOrderQr(JSON.stringify(value),contract)).toThrow();});
 it('rejects malformed, oversized and untrusted contract references',()=>{for(const raw of ['https://evil.example','{}','x'.repeat(513)])expect(()=>parseOrderQr(raw,contract)).toThrow();expect(()=>parseOrderQr(JSON.stringify(ref),new Asset('OTHER',merchant).contractId(Networks.TESTNET))).toThrow();});
});
