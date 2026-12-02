import { describe,expect,it } from 'vitest';
import { AuthFlow,type AuthApi } from './auth-flow';
import type { WalletAdapter } from './wallet-adapter';
import type { SessionView } from '@tourpay/shared-types';
const session:SessionView={userId:'u',address:'wallet-a',displayName:null,expiresAt:new Date(Date.now()+3600000).toISOString()};
function fixture(){
  const calls:string[]=[],state={valid:true,refused:false};
  const api:AuthApi={challenge:async()=>{calls.push('challenge');return{challengeId:'c',message:'login proof',expiresAt:new Date(Date.now()+300000).toISOString()};},verify:async()=>{calls.push('verify');return session;},current:async()=>session,logout:async()=>{calls.push('logout');}};
  const adapter={contextGuard:()=>async()=>{if(!state.valid)throw new Error('Wallet changed');},signMessage:async()=>{calls.push('sign');if(state.refused)throw new Error('User rejected');return 'signature';}} as unknown as WalletAdapter;
  return {api,adapter,calls,state,flow:new AuthFlow(api)};
}
describe('wallet authentication lifecycle',()=>{
  it('signs only the server challenge and accepts the matching wallet session',async()=>{
    const f=fixture();expect(await f.flow.login(session.address,f.adapter)).toEqual(session);expect(f.calls).toEqual(['challenge','sign','verify']);
  });
  it('does not submit a refused proof',async()=>{
    const f=fixture();f.state.refused=true;await expect(f.flow.login(session.address,f.adapter)).rejects.toThrow(/rejected/);expect(f.calls).not.toContain('verify');
  });
  it('does not verify a signature after the wallet changes while signing',async()=>{
    const f=fixture();f.adapter.signMessage=async()=>{f.state.valid=false;return 'stale';};
    await expect(f.flow.login(session.address,f.adapter)).rejects.toThrow(/changed/);expect(f.calls).not.toContain('verify');
  });
  it('revokes a cookie from a verify response arriving after account change',async()=>{
    const f=fixture();f.api.verify=async()=>{f.calls.push('verify');f.state.valid=false;return session;};
    await expect(f.flow.login(session.address,f.adapter)).rejects.toThrow(/changed/);expect(f.calls).toContain('logout');
  });
  it('does not restore another wallet session',async()=>{
    const f=fixture();expect(await f.flow.restore('wallet-b')).toBeNull();expect(f.calls).toEqual(['logout']);
  });
  it('restores a valid cookie for read-only pages before reconnecting a signing wallet',async()=>{
    const f=fixture();expect(await f.flow.restore()).toEqual(session);expect(f.calls).toEqual([]);
  });
  it('serializes logout after an in-flight verify before accepting a new login',async()=>{
    const f=fixture();let resolve!:(s:SessionView)=>void,started!:()=>void;
    const pending=new Promise<void>(r=>{started=r;});
    f.api.verify=()=>{f.calls.push('verify');started();return new Promise(r=>{resolve=r;});};
    const login=f.flow.login(session.address,f.adapter).catch(e=>e);await pending;
    const logout=f.flow.logout();resolve(session);await login;await logout;
    expect(f.calls.at(-1)).toBe('logout');
  });
});

it('persists a failed offline logout across a new flow and never restores its cookie',async()=>{const f=fixture(),store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}} as Storage;const flow=new AuthFlow(f.api,storage);f.api.logout=async()=>{throw Error('Offline');};await flow.logout().catch(()=>{});const restarted=new AuthFlow(f.api,storage);expect(await restarted.restore()).toBeNull();f.api.logout=async()=>{};expect(await restarted.restore()).toBeNull();});
