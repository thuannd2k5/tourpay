type BrowserDevice={userAgent:string;platform?:string;maxTouchPoints?:number};
export const VARIAL_MOBILE_NATIVE_LINK='freighterwallet://wc-redirect';

export function isMobileWalletBrowser(device?:BrowserDevice):boolean {
  if(!device)return false;
  return /iPhone|iPad|iPod|Android/i.test(device.userAgent)||
    (device.platform==='MacIntel'&&(device.maxTouchPoints??0)>1);
}

/** Varial's registered WalletConnect native link; encode the original pairing exactly once. */
export function varialPairingLink(uri:string,now=Date.now()):string|null {
  const match=/^wc:[a-f0-9]{64}@2\?([^\s#]+)$/i.exec(uri);
  if(!match)return null;
  const params=new URLSearchParams(match[1]);
  if(params.get('relay-protocol')!=='irn'||!/^[a-f0-9]{64}$/i.test(params.get('symKey')??''))return null;
  const expiry=params.get('expiryTimestamp');
  if(expiry!==null&&(!/^\d+$/.test(expiry)||!Number.isSafeInteger(Number(expiry))||Number(expiry)*1000<=now))return null;
  return `${VARIAL_MOBILE_NATIVE_LINK}?uri=${encodeURIComponent(uri)}`;
}
