import 'reflect-metadata';
import { afterAll,beforeAll,describe,expect,it } from 'vitest';
import { Keypair,hash,Networks } from '@stellar/stellar-sdk';
import { Account,Asset,Operation,TransactionBuilder } from '@stellar/stellar-sdk';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { randomBytes,randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { APP_CONFIG } from '../src/config/config.module';
import { StellarGateway } from '../src/blockchain/stellar-gateway';
import { AuthService } from '../src/modules/auth/auth.service';
import { validateEnv } from '../src/config/env';
import { testDatabase } from './helpers/test-database';
const database=testDatabase(),origin='http://localhost:3000';
const auth=new AuthService(database.db,validateEnv({DATABASE_URL:database.url,FE_ORIGIN:origin}));
const sign=(key:Keypair,message:string)=>Buffer.from(key.sign(hash(Buffer.from('Stellar Signed Message:\n'+message)))).toString('base64');
let app:INestApplication,baseUrl:string;
const recipient=Keypair.random().publicKey();
const request=(path:string,options:RequestInit={})=>fetch(baseUrl+'/v1'+path,{...options,headers:{Origin:origin,'X-TourPay-Origin':origin,'Content-Type':'application/json',...options.headers}});
async function login(key:Keypair) {
  const challenge=await request('/auth/challenge',{method:'POST',body:JSON.stringify({address:key.publicKey()})});
  expect(challenge.status).toBe(200);
  const c=await challenge.json() as {challengeId:string;message:string};
  const response=await request('/auth/verify',{method:'POST',body:JSON.stringify({challengeId:c.challengeId,address:key.publicKey(),signature:sign(key,c.message)})});
  expect(response.status).toBe(200);
  return {cookie:response.headers.get('set-cookie')!.split(';')[0]!,setCookie:response.headers.get('set-cookie')!};
}
describe('wallet login with PostgreSQL and SEP-53 signatures',()=>{
  beforeAll(async()=>{
    await database.start();
    const module=await Test.createTestingModule({imports:[AppModule]}).overrideProvider(PrismaService).useValue(database.db).overrideProvider(APP_CONFIG).useValue(auth.config).overrideProvider(StellarGateway).useValue({
      prepare:async(actor:string)=>new TransactionBuilder(new Account(actor,'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(Operation.payment({destination:recipient,asset:Asset.native(),amount:'1'})).setTimeout(180).build(),
      result:async()=>({status:'NOT_FOUND'}),broadcast:async()=>{},
    }).compile();
    app=module.createNestApplication({logger:false});await app.listen(0,'127.0.0.1');baseUrl=await app.getUrl();
  },60000);afterAll(async()=>{await app?.close();await database.stop();});
  it('issues a five-minute challenge bound to origin, network and address',async()=>{
    const address=Keypair.random().publicKey();
    const c=await auth.challenge(address,origin);
    expect(c.message).toContain(origin);expect(c.message).toContain(address);expect(c.message).toContain(Networks.TESTNET);
    expect(new Date(c.expiresAt).getTime()-Date.now()).toBeGreaterThan(290000);
    expect(new Date(c.expiresAt).getTime()-Date.now()).toBeLessThanOrEqual(300000);
  });
  it('accepts a signature once, stores only a session hash and supports logout',async()=>{
    const key=Keypair.random(),c=await auth.challenge(key.publicKey(),origin);
    const input={challengeId:c.challengeId,address:key.publicKey(),signature:sign(key,c.message)};
    const result=await auth.verify(input,origin);
    expect((await auth.current(result.token,origin)).address).toBe(key.publicKey());
    const row=await database.db.session.findFirstOrThrow({where:{userId:result.session.userId}});
    expect(row.tokenHash).not.toBe(result.token);
    await expect(auth.verify(input,origin)).rejects.toThrow();
    await auth.logout(result.token);await expect(auth.current(result.token,origin)).rejects.toThrow();
  });
  it('rejects invalid signature without consuming the legitimate challenge',async()=>{
    const key=Keypair.random(),c=await auth.challenge(key.publicKey(),origin);
    await expect(auth.verify({challengeId:c.challengeId,address:key.publicKey(),signature:sign(Keypair.random(),c.message)},origin)).rejects.toThrow();
    expect((await auth.verify({challengeId:c.challengeId,address:key.publicKey(),signature:sign(key,c.message)},origin)).session.address).toBe(key.publicKey());
  });
  it('rejects expired, different address, different origin and changed-network challenges',async()=>{
    const key=Keypair.random();
    const expired=await auth.challenge(key.publicKey(),origin);
    await database.db.walletChallenge.update({where:{id:expired.challengeId},data:{expiresAt:new Date(0)}});
    await expect(auth.verify({challengeId:expired.challengeId,address:key.publicKey(),signature:sign(key,expired.message)},origin)).rejects.toThrow();
    const c=await auth.challenge(key.publicKey(),origin),input={challengeId:c.challengeId,address:key.publicKey(),signature:sign(key,c.message)};
    await expect(auth.verify({...input,address:Keypair.random().publicKey()},origin)).rejects.toThrow();
    await expect(auth.verify(input,'https://evil.example')).rejects.toThrow();
    await database.db.walletChallenge.update({where:{id:c.challengeId},data:{network:Networks.PUBLIC}});
    await expect(auth.verify(input,origin)).rejects.toThrow();
  });
  it('atomically rejects concurrent reuse of one nonce and keeps sessions isolated',async()=>{
    const key=Keypair.random(),c=await auth.challenge(key.publicKey(),origin);
    const input={challengeId:c.challengeId,address:key.publicKey(),signature:sign(key,c.message)};
    const results=await Promise.allSettled([auth.verify(input,origin),auth.verify(input,origin)]);
    expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
    expect(await database.db.session.count({where:{user:{walletAddress:key.publicKey()}}})).toBe(1);
    const accepted=results.find(r=>r.status==='fulfilled');
    if(accepted?.status!=='fulfilled')throw new Error('No successful login');
    await expect(auth.current(accepted.value.token,'https://evil.example')).rejects.toThrow();
    await database.db.session.updateMany({where:{userId:accepted.value.session.userId},data:{expiresAt:new Date(0)}});
    await expect(auth.current(accepted.value.token,origin)).rejects.toThrow();
  });
  it('sets an HttpOnly cookie and denies mutations without an authenticated wallet',async()=>{
    const result=await login(Keypair.random());expect(result.setCookie).toContain('HttpOnly');expect(result.setCookie).toContain('SameSite=Lax');
    expect((await request('/auth/session',{headers:{Cookie:result.cookie}})).status).toBe(200);
    expect((await request('/transaction-intents',{method:'POST',body:'{}'})).status).toBe(401);
  });
  it('binds prepare and private intent reads to the session owner, even with another intent capability',async()=>{
    const a=Keypair.random(),b=Keypair.random(),sa=await login(a),sb=await login(b),token=randomBytes(32).toString('hex');
    const body={actor:a.publicKey(),clientRequestId:randomUUID(),action:{action:'DEMO_TRANSFER',input:{recipient,amountAtomic:'10000000'}}};
    const prepared=await request('/transaction-intents',{method:'POST',headers:{Cookie:sa.cookie,'X-Intent-Token':token},body:JSON.stringify(body)});
    expect(prepared.status).toBe(201);const intent=await prepared.json() as {intentId:string};
    expect((await request('/transactions/'+intent.intentId,{headers:{Cookie:sb.cookie,'X-Intent-Token':token}})).status).toBe(403);
    expect((await request('/transaction-intents',{method:'POST',headers:{Cookie:sb.cookie,'X-Intent-Token':randomBytes(32).toString('hex')},body:JSON.stringify({...body,clientRequestId:randomUUID()})})).status).toBe(403);
    expect((await request('/transaction-intents/'+intent.intentId+'/submit',{method:'POST',headers:{Cookie:sb.cookie,'X-Intent-Token':token},body:JSON.stringify({signedXdr:'invalid'})})).status).toBe(403);
  });
  it('rejects hostile/missing mutation origins and revokes the session on logout',async()=>{
    const s=await login(Keypair.random());
    const hostile=await request('/auth/logout',{method:'POST',headers:{Cookie:s.cookie,Origin:'https://evil.example'}});expect(hostile.status).toBe(403);
    const missing=await fetch(baseUrl+'/v1/auth/logout',{method:'POST',headers:{Cookie:s.cookie,'X-TourPay-Origin':origin}});expect(missing.status).toBe(403);
    expect((await request('/auth/logout',{method:'POST',headers:{Cookie:s.cookie}})).status).toBe(200);
    expect((await request('/auth/session',{headers:{Cookie:s.cookie}})).status).toBe(401);
  });
  it('protects trip endpoints from unauthenticated and unrelated sessions',async()=>{
    const a=await login(Keypair.random()),b=await login(Keypair.random());
    const response=await request('/trips',{method:'POST',headers:{Cookie:a.cookie},body:JSON.stringify({name:'Private HTTP trip'})});
    expect(response.status).toBe(201);const trip=await response.json() as {id:string};
    expect((await request('/trips/'+trip.id)).status).toBe(401);
    expect((await request('/trips/'+trip.id,{headers:{Cookie:b.cookie}})).status).toBe(404);
    expect((await request('/trips/'+trip.id,{method:'PATCH',headers:{Cookie:b.cookie},body:JSON.stringify({name:'Changed by B'})})).status).toBe(404);
  });
  it('protects FX quotes with the session, application origin and expected wallet',async()=>{
    const key=Keypair.random(),{cookie}=await login(key),body=JSON.stringify({clientRequestId:randomUUID(),purpose:'SPEND',currency:'THB',localMinor:'10500'});
    expect((await request('/fx/quotes',{method:'POST',body})).status).toBe(401);
    expect((await request('/fx/quotes',{method:'POST',body,headers:{Cookie:cookie}})).status).toBe(409);
    expect((await request('/fx/quotes',{method:'POST',body,headers:{Cookie:cookie,'X-TourPay-Wallet':recipient}})).status).toBe(409);
    const headers={Cookie:cookie,'X-TourPay-Wallet':key.publicKey()};
    expect((await request('/fx/quotes',{method:'POST',body,headers:{...headers,Origin:'https://foreign.invalid','X-TourPay-Origin':'https://foreign.invalid'}})).status).toBe(403);
    const noOrigin=await fetch(baseUrl+'/v1/fx/quotes',{method:'POST',body,headers:{...headers,'Content-Type':'application/json'}});expect(noOrigin.status).toBe(403);
    const first=await request('/fx/quotes',{method:'POST',body,headers});expect(first.status).toBe(201);const quote=await first.json();expect(quote.usdcAtomic).toBe('30000000');
    expect((await (await request('/fx/quotes',{method:'POST',body,headers})).json()).id).toBe(quote.id);
    expect((await request('/fx/bindings',{method:'POST',body:'{}',headers:{Cookie:cookie}})).status).toBe(409);
    const policy=await request('/fx/policy',{headers});expect(policy.status).toBe(200);expect((await policy.json()).supportedCurrencies.map((c:{code:string})=>c.code)).toEqual(['VND','THB']);
  });
  it('protects ramp/account routes and exposes no operator mutation endpoint',async()=>{
    const key=Keypair.random(),{cookie}=await login(key),headers={Cookie:cookie,'X-TourPay-Wallet':key.publicKey()};
    for(const path of ['/ramps','/ramps/config','/simulated-money/accounts']){
      expect((await request(path)).status).toBe(401);
      expect((await request(path,{headers:{Cookie:cookie}})).status).toBe(409);
      expect((await request(path,{headers:{...headers,'X-TourPay-Wallet':recipient}})).status).toBe(409);
    }
    expect((await request('/ramps/config',{headers})).status).toBe(200);
    expect((await request('/simulated-money/accounts',{headers})).status).toBe(503);
    const hostile=await request('/ramps',{method:'POST',body:'{}',headers:{...headers,Origin:'https://evil.example','X-TourPay-Origin':'https://evil.example'}});expect(hostile.status).toBe(403);
    expect((await request('/simulated-money/grant',{method:'POST',body:'{}',headers})).status).toBe(404);
  });

});
