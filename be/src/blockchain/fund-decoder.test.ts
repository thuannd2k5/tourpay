import {describe,it,expect} from 'vitest';
import {Keypair} from '@stellar/stellar-sdk';
import {decodeFund} from './fund-decoder';
const owner=Keypair.random().publicKey(),member=Keypair.random().publicKey(),third=Keypair.random().publicKey();
const valid=()=>({id:12n,owner,state:['Active'],members:[owner,member,third],invited:[],contributions:{[owner]:10000000n,[member]:20000000n,[third]:0n},balance:30000000n,reserved:0n});
describe('authoritative per-fund accounting',()=>{
  it('reconciles contributed = remaining + paid allocations and reserves only remaining money for v3',()=>{
    const f={...valid(),balance:10000000n,reserved:5000000n,expenses:{[owner]:20000000n,[member]:0n,[third]:0n}};
    expect(decodeFund(f,'12',owner,123,3)).toMatchObject({balanceAtomic:'10000000',reservedAtomic:'5000000',availableAtomic:'5000000',spentAtomic:'20000000'});
    for(const changes of [{reserved:11000000n},{expenses:undefined},{expenses:{[owner]:10000000n,[member]:0n,[third]:0n}}])expect(()=>decodeFund({...f,...changes},'12',owner,123,3)).toThrow();
  });
  it('decodes exact integer contributions without using the entire contract balance',()=>{
    expect(decodeFund(valid(),'12',owner,123)).toMatchObject({id:'12',state:'ACTIVE',balanceAtomic:'30000000',contributions:[{address:owner,amountAtomic:'10000000'},{address:member,amountAtomic:'20000000'},{address:third,amountAtomic:'0'}],ledger:'123'});
  });
  it('rejects another id, another owner, duplicate members or invalid amounts',()=>{
    for(const changes of [{id:13n},{owner:member},{members:[owner,owner]},{balance:-1n},{balance:40000000n},{contributions:{[owner]:30000000n}},{reserved:1n},{state:['Unknown']},{invited:[member]}])expect(()=>decodeFund({...valid(),...changes},'12',owner,123)).toThrow();
  });
  it('accepts a draft owner with invited members who have not contributed',()=>{
    expect(decodeFund({...valid(),state:['Draft'],members:[owner],invited:[member],contributions:{[owner]:0n},balance:0n},'12',owner,123).invitedAddresses).toEqual([member]);
  });
  it('never treats an unavailable or malformed chain response as an empty fund',()=>{
    for(const input of [null,undefined,{},'timeout'])expect(()=>decodeFund(input,'12',owner,123)).toThrow();
  });
});
