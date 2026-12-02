import type { SessionView } from '@tourpay/shared-types';
import type { WalletAdapter } from './wallet-adapter';
export interface AuthApi {
  challenge(address:string):Promise<{challengeId:string;message:string;expiresAt:string}>;
  verify(input:{challengeId:string;address:string;signature:string}):Promise<SessionView>;
  current():Promise<SessionView|null>;
  logout():Promise<void>;
}
export class AuthFlow {
  private revision=0;
  private tail:Promise<void>=Promise.resolve();
  constructor(readonly api:AuthApi,private readonly storage?:Pick<Storage,'getItem'|'setItem'|'removeItem'>) {}
  private readonly logoutKey='tourpay:auth:logout-pending';
  invalidate(){this.revision++;}
  private queue<T>(work:()=>Promise<T>):Promise<T> {
    const result=this.tail.then(work);this.tail=result.then(()=>{},()=>{});return result;
  }
  login(address:string,adapter:WalletAdapter):Promise<SessionView> {
    const revision=++this.revision,guard=adapter.contextGuard(address);
    const current=async()=>{if(revision!==this.revision)throw new Error('Wallet authentication changed');await guard();};
    return this.queue(async()=>{
      let verified=false;
      try {
        await current();const challenge=await this.api.challenge(address);await current();
        if(new Date(challenge.expiresAt).getTime()<=Date.now())throw new Error('Login challenge expired');
        const signature=await adapter.signMessage(challenge.message);await current();
        verified=true;const session=await this.api.verify({challengeId:challenge.challengeId,address,signature});
        await current();
        if(session.address!==address||!Number.isFinite(new Date(session.expiresAt).getTime())||new Date(session.expiresAt).getTime()<=Date.now())throw new Error('Wallet authentication changed');
        this.storage?.removeItem(this.logoutKey);return session;
      } catch(error) {if(verified)await this.api.logout().catch(()=>{});throw error;}
    });
  }
  restore(address?:string):Promise<SessionView|null> {
    const revision=this.revision;
    return this.queue(async()=>{
      if(revision!==this.revision)return null;
      if(this.storage?.getItem(this.logoutKey)){try{await this.api.logout();this.storage.removeItem(this.logoutKey);}catch{/* Keep the local sign-out decision until the server can revoke its cookie. */}return null;}
      const session=await this.api.current();
      if(revision!==this.revision)return null;
      if(session&&address&&session.address!==address){await this.api.logout();return null;}
      return session;
    });
  }
  logout():Promise<void> {this.revision++;this.storage?.setItem(this.logoutKey,'1');return this.queue(async()=>{await this.api.logout();this.storage?.removeItem(this.logoutKey);});}
}
