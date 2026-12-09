import { describe, expect, it } from 'vitest';
import { validateEnv } from './env';
const base = {DATABASE_URL:'postgresql://tourpay:local@localhost:55432/tourpay', FE_ORIGIN:'http://localhost:3000'};
describe('environment validation', () => {
  it('allows empty contract IDs before milestone 2', () => expect(validateEnv(base).contractId).toBeUndefined());
  it('rejects a missing database URL', () => expect(()=>validateEnv({FE_ORIGIN:base.FE_ORIGIN})).toThrow());
  it('rejects invalid port or database protocol', () => {expect(()=>validateEnv({...base,PORT:'abc'})).toThrow();expect(()=>validateEnv({...base,DATABASE_URL:'https://db'})).toThrow();});
  it('rejects a wildcard or path in the FE origin', () => {expect(()=>validateEnv({...base,FE_ORIGIN:'*'})).toThrow();expect(()=>validateEnv({...base,FE_ORIGIN:'http://localhost:3000/private'})).toThrow();});
  it('rejects mainnet and malformed IDs', () => {expect(()=>validateEnv({...base,STELLAR_NETWORK_PASSPHRASE:'Public Global Stellar Network ; September 2015'})).toThrow();expect(()=>validateEnv({...base,TOURPAY_CONTRACT_ID:'fake'})).toThrow();});
  it('rejects a contract ID with invalid checksum',()=>expect(()=>validateEnv({...base,DEMOUSD_SAC_ID:'C'+'A'.repeat(55)})).toThrow());
  it('leaves simulated ramps off unless explicitly configured with a public reserve',()=>{expect(validateEnv(base).simulation).toBeUndefined();expect(validateEnv({...base,SIMULATED_RAMPS_ENABLED:'false'}).simulation?.enabled).toBe(false);for(const value of ['true','yes'])expect(()=>validateEnv({...base,SIMULATED_RAMPS_ENABLED:value})).toThrow();});

});
