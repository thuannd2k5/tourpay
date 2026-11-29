import {describe,it,expect} from 'vitest';
import {Keypair} from '@stellar/stellar-sdk';
import type {FundDetail,RequestView,RequestAction} from '@tourpay/shared-types';
import {authorizeRequestAction} from './request-rules';
const members=Array.from({length:4},()=>Keypair.random().publicKey()),base={tripId:'trip',fundId:'12',contractId:'contract',requestId:'1',expectedVersion:1};
const fund:FundDetail={id:'12',ownerAddress:members[0]!,state:'ACTIVE',memberAddresses:members,invitedAddresses:[],contributions:[],balanceAtomic:'1000000000',reservedAtomic:'0',ledger:'1'};
const request:RequestView={id:'1',fundId:'12',creatorAddress:members[0]!,token:'token',version:1,state:'PENDING',input:{recipient:members[3]!,amountAtomic:'800000000',allocations:[{memberAddress:members[0]!,amountAtomic:'800000000'}],memo:'Khách sạn'},approvalAddresses:[],createdAt:'1000',expiresAt:'87400',paidAt:null,expenseId:null,reason:null};
const action=(a:RequestAction['action'])=>({action:a,input:base}) as RequestAction;
describe('request authorization before preparing a wallet intent',()=>{
  it('allows a member with zero contributions to approve but forbids creator, duplicate and outsider votes',()=>{
    expect(()=>authorizeRequestAction(members[1]!,action('APPROVE_REQUEST'),fund,request,1001n)).not.toThrow();
    for(const actor of [members[0]!,Keypair.random().publicKey()])expect(()=>authorizeRequestAction(actor,action('APPROVE_REQUEST'),fund,request,1001n)).toThrow();
    expect(()=>authorizeRequestAction(members[1]!,action('APPROVE_REQUEST'),fund,{...request,approvalAddresses:[members[1]!]},1001n)).toThrow();
  });
  it('checks last approval against available money, version and on-chain expiry',()=>{
    const r={...request,approvalAddresses:[members[1]!]};expect(()=>authorizeRequestAction(members[2]!,action('APPROVE_REQUEST'),fund,r,1001n)).not.toThrow();
    for(const [f,q,now] of [[{...fund,reservedAtomic:'800000000'},r,1001n],[fund,{...r,version:2},1001n],[fund,r,87400n]] as const)expect(()=>authorizeRequestAction(members[2]!,action('APPROVE_REQUEST'),f,q,now)).toThrow();
  });
  it('lets any member execute approved content but only the creator cancel or revise',()=>{
    const r={...request,state:'APPROVED' as const,approvalAddresses:[members[1]!,members[2]!]};
    expect(()=>authorizeRequestAction(members[3]!,action('EXECUTE_REQUEST'),{...fund,reservedAtomic:'800000000'},r,1001n)).not.toThrow();
    expect(()=>authorizeRequestAction(members[0]!,action('CANCEL_REQUEST'),fund,request,1001n)).not.toThrow();
    expect(()=>authorizeRequestAction(members[1]!,action('CANCEL_REQUEST'),fund,request,1001n)).toThrow();
    expect(()=>authorizeRequestAction(members[1]!,action('EXECUTE_REQUEST'),fund,request,1001n)).toThrow();
    expect(()=>authorizeRequestAction(members[1]!,action('EXPIRE_REQUEST'),fund,request,87400n)).not.toThrow();
    expect(()=>authorizeRequestAction(members[1]!,action('EXPIRE_REQUEST'),fund,request,87399n)).toThrow();
  });
});
