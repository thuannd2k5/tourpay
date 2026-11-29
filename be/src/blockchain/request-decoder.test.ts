import {describe,it,expect} from 'vitest';
import {Asset,Keypair,Networks} from '@stellar/stellar-sdk';
import {decodeRequest} from './request-decoder';
const members=Array.from({length:3},()=>Keypair.random().publicKey()),token=new Asset('DEMOUSD',members[0]!).contractId(Networks.TESTNET),recipient=Keypair.random().publicKey();
const value=()=>({id:1n,fund_id:12n,creator:members[0],token,version:1,state:['Approved'],input:{recipient,amount:10000000n,allocations:[{member:members[0],amount:10000000n}],memo:'Khách sạn'},approvals:[members[1],members[2]],created_at:1000n,expires_at:87400n,paid_at:null,reason:null,expense_id:null});
describe('request chain decoding',()=>{
  it('decodes versioned approvals with fixed fund, token and exact allocation sum',()=>expect(decodeRequest(value(),'12',token,members)).toMatchObject({id:'1',state:'APPROVED',version:1,approvalAddresses:[members[1],members[2]],input:{amountAtomic:'10000000'}}));
  it('rejects duplicate or self approvals, wrong fund/token, invalid allocation and impossible paid state',()=>{
    for(const changes of [{fund_id:13n},{token:recipient},{version:0},{approvals:[members[1],members[1]]},{approvals:[members[0],members[1]]},{input:{...value().input,amount:20000000n}},{state:['Paid']},{state:['Unknown']},{expires_at:1000n}])expect(()=>decodeRequest({...value(),...changes},'12',token,members)).toThrow();
  });
});
