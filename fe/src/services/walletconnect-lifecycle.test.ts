import { describe, expect, it } from 'vitest';
import { cancelPairingUri, mobileWalletOrigin } from './walletconnect-provider';
describe('WalletConnect protocol cancellation',()=>{
  it('closes only the pairing encoded in the displayed URI',async()=>{
    const own='a'.repeat(64),other='b'.repeat(64),pairings=new Set([own,other]);
    await cancelPairingUri(`wc:${own}@2?relay-protocol=irn&symKey=${'c'.repeat(64)}`,async topic=>{pairings.delete(topic);});
    expect(pairings.has(own)).toBe(false);expect(pairings.has(other)).toBe(true);
  });
  it('does not touch any pairing when no URI was issued',async()=>{
    let called=false;await cancelPairingUri(null,async()=>{called=true;});expect(called).toBe(false);
  });
  it('uses the actual HTTPS page origin for wallet metadata',()=>expect(mobileWalletOrigin('https://tourpay.example/trips')).toBe('https://tourpay.example'));
  it('stops HTTP connections before sending a proposal rejected by Varial',()=>expect(()=>mobileWalletOrigin('http://localhost:3000')).toThrow(/HTTPS/i));
});
