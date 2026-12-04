import type { WcProvider } from './walletconnect-port';
export function mobileWalletOrigin(url:string):string {
  const origin=new URL(url);
  if(origin.protocol!=='https:')throw new Error('Mobile wallet requires HTTPS. Open TourPay using the iPhone test URL.');
  return origin.origin;
}
export async function cancelPairingUri(uri:string|null,close:(topic:string)=>Promise<void>):Promise<void> {
  if(!uri)return;
  const topic=/^wc:([a-f0-9]{64})@2\?/i.exec(uri)?.[1];
  if(!topic)throw new Error('Invalid WalletConnect pairing URI');
  await close(topic);
}
let instance:Promise<WcProvider>|undefined;
export async function createWalletConnectProvider():Promise<WcProvider> {
  const origin=mobileWalletOrigin(window.location.href);
  const projectId=process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
  if(!projectId || !/^[a-f0-9]{32}$/i.test(projectId)) throw new Error('WalletConnect Project ID has not been configured');
  if(!instance) instance=initialize(projectId,origin).catch(error=>{instance=undefined;throw error;});
  return instance;
}
async function initialize(projectId:string,origin:string):Promise<WcProvider> {
  const {SignClient}=await import('@walletconnect/sign-client');
  const client=await SignClient.init({projectId,logger:'silent',customStoragePrefix:'tourpay-testnet',telemetryEnabled:false,metadata:{name:'TourPay',description:'Ví ngân sách du lịch theo nhóm trên Stellar Testnet',url:origin,icons:[]}});
  let activeTopic:string|null=null,pendingUri:string|null=null,generation=0;
  const uriListeners=new Set<(value:unknown)=>void>();
  const close=(uri:string|null)=>cancelPairingUri(uri,async topic=>{
    if(client.core.pairing.getPairings().some(pairing=>pairing.topic===topic)) await client.core.pairing.disconnect({topic});
  });
  const eventNames={session_delete:'session_delete',session_update:'session_update',session_event:'session_event',session_expire:'session_expire',session_request_sent:'session_request_sent'} as const;
  return {
    get session(){return activeTopic && client.session.keys.includes(activeTopic)?client.session.get(activeTopic):undefined;},
    async connect(options) {
      const revision=++generation;
      const {uri,approval}=await client.connect({requiredNamespaces:options.namespaces});
      if(revision!==generation) {await close(uri ?? null);throw new Error('Wallet connection was cancelled');}
      pendingUri=uri ?? null;if(uri)for(const cb of uriListeners)cb(uri);
      try {
        const session=await approval();
        if(revision!==generation) {await client.disconnect({topic:session.topic,reason:{code:6000,message:'TourPay connection cancelled'}});throw new Error('Wallet connection was cancelled');}
        activeTopic=session.topic;return session;
      } finally {if(pendingUri===uri)pendingUri=null;}
    },
    request:(args,chain)=>{
      if(!activeTopic)throw new Error('Connect the mobile wallet again');
      return client.request({topic:activeTopic,chainId:chain,request:args});
    },
    async disconnect() {
      generation++;const uri=pendingUri;pendingUri=null;await close(uri);
      const topic=activeTopic;activeTopic=null;
      if(topic && client.session.keys.includes(topic))await client.disconnect({topic,reason:{code:6000,message:'TourPay user disconnected'}});
    },
    async cancelPairing(){generation++;const uri=pendingUri;pendingUri=null;await close(uri);},
    on(name,cb) {if(name==='display_uri')uriListeners.add(cb);else if(name in eventNames)client.on(eventNames[name as keyof typeof eventNames],cb);},
    removeListener(name,cb) {if(name==='display_uri')uriListeners.delete(cb);else if(name in eventNames)client.off(eventNames[name as keyof typeof eventNames],cb);},
  };
}
