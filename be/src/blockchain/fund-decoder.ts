import type {FundDetail} from '@tourpay/shared-types';
import {StrKey} from '@stellar/stellar-sdk';
export function decodeFund(value:unknown,id:string,owner:string,ledger:number,version=2,assetCode?:import('@tourpay/shared-types').AssetCode):FundDetail {
  const invalid=()=>{throw new Error('Invalid on-chain fund accounting');};
  if(!value||typeof value!=='object')return invalid();
  const f=value as Record<string,unknown>,addresses=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(a=>typeof a==='string'&&(StrKey.isValidEd25519PublicKey(a)||StrKey.isValidContract(a)))&&new Set(v).size===v.length;
  const amount=(v:unknown):v is bigint=>typeof v==='bigint'&&v>=0n&&v<=(1n<<127n)-1n&&v%100000n===0n;
  const state=Array.isArray(f.state)&&f.state.length===1?f.state[0]:null;
  if(f.id!==BigInt(id)||f.owner!==owner||!(version>=6?['Draft','Active','Settling','Closed']:['Draft','Active']).includes(state)||!addresses(f.members)||!addresses(f.invited)||!f.members.includes(owner)||f.members.length+f.invited.length>10||f.invited.some(a=>(f.members as string[]).includes(a))||!amount(f.balance)||!amount(f.reserved)||f.reserved>f.balance||![2,3,4,5,6,7].includes(version)||(version===2&&f.reserved!==0n)||!Number.isSafeInteger(ledger)||ledger<=0)return invalid();
  if(state!=='Draft'&&(f.members.length<3||f.invited.length))return invalid();
  if(!f.contributions||typeof f.contributions!=='object'||Array.isArray(f.contributions))return invalid();
  const map=f.contributions as Record<string,unknown>;
  if(Object.keys(map).length!==f.members.length||Object.keys(map).some(a=>!(f.members as string[]).includes(a)))return invalid();
  let sum=0n;
  const contributions=f.members.map(address=>{const n=map[address];if(!amount(n))return invalid();sum+=n;return {address,amountAtomic:n.toString()};});
  const members=f.members;let spent=0n;
  if(version>=3&&(!f.expenses||typeof f.expenses!=='object'||Array.isArray(f.expenses)))return invalid();
  const paid=(version>=3?f.expenses:{}) as Record<string,unknown>;
  if(version>=3&&(Object.keys(paid).length!==members.length||Object.keys(paid).some(a=>!members.includes(a))))return invalid();
  const expenses=members.map(address=>{const n=version>=3?paid[address]:0n;if(!amount(n))return invalid();spent+=n;return {address,amountAtomic:n.toString()};});
  const outstanding=version>=4?f.outstanding:0n;if(!amount(outstanding))return invalid();
  const deposits=version>=6?f.settlement_deposits:0n,refunds=version>=6?f.settlement_refunds:0n;if(!amount(deposits)||!amount(refunds)||(state==='Active'||state==='Draft')&&(deposits!==0n||refunds!==0n)||(state==='Settling'||state==='Closed')&&(f.reserved!==0n||outstanding!==0n)||state==='Closed'&&f.balance!==0n)return invalid();
  if(sum+outstanding+deposits!==f.balance+spent+refunds||(state==='Draft'&&(sum!==0n||f.reserved!==0n)))return invalid();
  return {...(assetCode?{assetCode}:{}),...(version>=4?{outstandingAtomic:outstanding.toString()}:{}),...(version>=6?{settlementDepositsAtomic:deposits.toString(),settlementRefundsAtomic:refunds.toString()}:{}),id,ownerAddress:owner,state:({Draft:'DRAFT',Active:'ACTIVE',Settling:'SETTLING',Closed:'CLOSED'} as const)[state as 'Draft'|'Active'|'Settling'|'Closed'],memberAddresses:members,invitedAddresses:f.invited,contributions,balanceAtomic:f.balance.toString(),reservedAtomic:f.reserved.toString(),ledger:String(ledger),expenses,spentAtomic:spent.toString(),availableAtomic:(f.balance-f.reserved).toString()};
}
