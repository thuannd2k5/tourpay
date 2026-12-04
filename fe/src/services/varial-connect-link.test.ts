import {describe,expect,it} from 'vitest';
import {isMobileWalletBrowser,varialPairingLink} from './varial-connect-link';
const now=1_800_000_000_000;
const uri=`wc:${'a'.repeat(64)}@2?relay-protocol=irn&symKey=${'b'.repeat(64)}&expiryTimestamp=${now/1000+300}`;
describe('Varial mobile pairing link',()=>{
  it('uses the registered native path and preserves the original URI with one decode',()=>{
    const link=varialPairingLink(uri,now)!;
    expect(link.startsWith('freighterwallet://wc-redirect?uri=')).toBe(true);
    expect(new URL(link).searchParams.get('uri')).toBe(uri);
  });
  it('does not launch expired or malformed proposals',()=>{
    for(const value of ['https://example.com','wc:invalid@2?relay-protocol=irn',uri.replace('@2','@1'),uri.replace('relay-protocol=irn','relay-protocol=other'),uri.replace('b'.repeat(64),'bad'),uri.replace(String(now/1000+300),String(now/1000)),uri.replace(String(now/1000+300),'not-a-time')])expect(varialPairingLink(value,now)).toBeNull();
  });
  it('supports valid WalletConnect URIs with no optional expiry field',()=>{
    const original=uri.split('&expiryTimestamp=')[0]!;
    expect(new URL(varialPairingLink(original,now)!).searchParams.get('uri')).toBe(original);
  });
  it('detects iPhone, iPadOS and Android without treating desktop or SSR as mobile',()=>{
    expect(isMobileWalletBrowser({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X)',platform:'iPhone',maxTouchPoints:5})).toBe(true);
    expect(isMobileWalletBrowser({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',platform:'MacIntel',maxTouchPoints:5})).toBe(true);
    expect(isMobileWalletBrowser({userAgent:'Mozilla/5.0 (Linux; Android 15)',platform:'Linux armv8',maxTouchPoints:5})).toBe(true);
    expect(isMobileWalletBrowser({userAgent:'Mozilla/5.0 (Windows NT 10.0)',platform:'Win32',maxTouchPoints:0})).toBe(false);
    expect(isMobileWalletBrowser({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',platform:'MacIntel',maxTouchPoints:0})).toBe(false);
    expect(isMobileWalletBrowser()).toBe(false);
  });
});
