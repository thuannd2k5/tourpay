import 'reflect-metadata';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {randomBytes} from 'node:crypto';
import {Keypair} from '@stellar/stellar-sdk';
import {testDatabase} from './helpers/test-database';
import {NotificationsService} from '../src/modules/notifications/notifications.service';
import type {TripActor} from '../src/modules/trips/trips.service';

const database=testDatabase(),db=database.db,notifications=new NotificationsService(db);
async function user():Promise<TripActor>{const address=Keypair.random().publicKey();const row=await db.user.create({data:{walletAddress:address}});return {userId:row.id,address};}
async function trip(owner:TripActor,fundId:string,contractId='SCOPE-CONTRACT'){
 return db.trip.create({data:{name:'Notification scope regression',ownerId:owner.userId,contractId,proposedFundId:fundId,fundId}});
}
async function event(t:Pick<Awaited<ReturnType<typeof trip>>,'contractId'|'proposedFundId'>,kind='contribution',extra:Record<string,string>={},network='testnet'){
 return db.chainEvent.create({data:{network,txHash:randomBytes(32).toString('hex'),eventIndex:0,ledger:100n,payload:{contractId:t.contractId!,fundId:t.proposedFundId!.toString(),kind,...extra}}});
}

describe('notification scope against PostgreSQL',()=>{
 beforeAll(()=>database.start(),60000);
 afterAll(()=>database.stop());

 it('returns an empty page and zero unread for an unrelated wallet despite other trip events',async()=>{
  const owner=await user(),outsider=await user(),foreignTrip=await trip(owner,'901'),foreign=await event(foreignTrip);
  await event(foreignTrip,'request_paid');
  const eventsBefore=await db.chainEvent.count();
  expect(eventsBefore).toBeGreaterThanOrEqual(2);
  expect(await notifications.list(outsider,{})).toEqual({enabled:true,items:[],unread:0,nextCursor:null});
  await db.trip.create({data:{name:'Draft without a chain fund',ownerId:outsider.userId}});
  expect(await notifications.list(outsider,{})).toEqual({enabled:true,items:[],unread:0,nextCursor:null});
  // Scope also protects cursor validation and per-user read mutations.
  await expect(notifications.list(outsider,{cursor:foreign.id})).rejects.toThrow('Trang không thuộc thông báo của bạn');
  await expect(notifications.read(outsider,foreign.id)).rejects.toThrow('Không có thông báo này');
  expect(await db.notificationRead.count({where:{userId:outsider.userId}})).toBe(0);
  expect(await db.chainEvent.count()).toBe(eventsBefore);
 });

 it('does not count other trips when the user owns a trip, including matching contract or fund alone',async()=>{
  const owner=await user(),other=await user(),ownTrip=await trip(owner,'902'),foreignFund=await trip(other,'903'),foreignContract={contractId:'OTHER-CONTRACT',proposedFundId:ownTrip.proposedFundId};
  const own=await event(ownTrip);await event(foreignFund);await event(foreignContract);await event(ownTrip,'contribution',{},'public');await event(ownTrip,'unrelated_event_kind');
  const page=await notifications.list(owner,{});
  expect(page.items.map(row=>row.id)).toEqual([own.id]);expect(page.unread).toBe(1);expect(page.nextCursor).toBeNull();
  expect(page.items[0]?.tripId).toBe(ownTrip.id);
 });

 it('keeps owners and accepted members scoped, paginated and read independently; disabled notifications stay empty',async()=>{
  const owner=await user(),member=await user(),other=await user(),ownTrip=await trip(owner,'904'),foreignTrip=await trip(other,'905');
  await db.tripMember.create({data:{tripId:ownTrip.id,userId:member.userId,acceptedAt:new Date()}});
  const first=await event(ownTrip),second=await event(ownTrip,'request_paid'),foreign=await event(foreignTrip);
  expect((await notifications.list(member,{})).items.map(row=>row.id).sort()).toEqual([first.id,second.id].sort());
  expect((await notifications.list(member,{})).unread).toBe(2);
  const page=await notifications.list(owner,{limit:'1'});expect(page.items).toHaveLength(1);expect(page.unread).toBe(2);expect(page.nextCursor).toBe(page.items[0]!.id);
  const next=await notifications.list(owner,{limit:'1',cursor:page.nextCursor!});expect(next.items).toHaveLength(1);expect(next.items[0]!.id).not.toBe(page.items[0]!.id);expect(next.nextCursor).toBeNull();expect(next.unread).toBe(2);
  await notifications.read(owner,first.id);const marked=await notifications.read(owner,first.id);
  expect((await notifications.list(owner,{})).unread).toBe(1);expect((await notifications.list(member,{})).unread).toBe(2);
  expect((await notifications.list(owner,{})).items.find(row=>row.id===first.id)?.readAt).toBe(marked.readAt);
  await expect(notifications.read(member,foreign.id)).rejects.toThrow('Không có thông báo này');
  await expect(notifications.list(member,{cursor:foreign.id})).rejects.toThrow('Trang không thuộc thông báo của bạn');
  await db.user.update({where:{id:owner.userId},data:{notificationsEnabled:false}});
  expect(await notifications.list(owner,{})).toEqual({enabled:false,items:[],unread:0,nextCursor:null});
  // Turning delivery off does not reset or share read markers.
  expect(await db.notificationRead.count({where:{userId:owner.userId}})).toBe(1);
  await db.user.update({where:{id:owner.userId},data:{notificationsEnabled:true}});
  expect((await notifications.list(owner,{})).unread).toBe(1);
  await notifications.read(member,first.id);expect((await notifications.list(member,{})).unread).toBe(1);expect((await notifications.list(owner,{})).unread).toBe(1);
 });

 it('shows an unaccepted invitee only their own invitation on the related trip',async()=>{
  const owner=await user(),invitee=await user(),other=await user(),invitedTrip=await trip(owner,'906'),foreignTrip=await trip(other,'907');
  await db.tripMember.create({data:{tripId:invitedTrip.id,userId:invitee.userId}});
  const ownInvite=await event(invitedTrip,'member_invited',{member:invitee.address}),otherInvite=await event(invitedTrip,'member_invited',{member:other.address}),spend=await event(invitedTrip,'request_paid'),foreign=await event(foreignTrip,'member_invited',{member:invitee.address});
  expect((await notifications.list(invitee,{})).items.map(row=>row.id)).toEqual([ownInvite.id]);expect((await notifications.list(invitee,{})).unread).toBe(1);
  for(const denied of [otherInvite,spend,foreign]){await expect(notifications.read(invitee,denied.id)).rejects.toThrow('Không có thông báo này');await expect(notifications.list(invitee,{cursor:denied.id})).rejects.toThrow('Trang không thuộc thông báo của bạn');}
  await notifications.read(invitee,ownInvite.id);expect((await notifications.list(invitee,{})).unread).toBe(0);
 });

 it('rejects an actor whose wallet does not match the user',async()=>{
  const actor=await user(),owner=await user(),foreign=await event(await trip(owner,'908'));
  const mismatch={...actor,address:owner.address};
  await expect(notifications.list(mismatch,{})).rejects.toThrow('Phiên không hợp lệ');await expect(notifications.read(mismatch,foreign.id)).rejects.toThrow('Phiên không hợp lệ');
 });
});
