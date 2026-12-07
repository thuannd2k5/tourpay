import {describe,it,expect} from 'vitest';
import {Asset,Networks} from '@stellar/stellar-sdk';
import {validateAssetConfig,selectAssetConfig} from './asset-config';
const issuer='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const usdc={networkPassphrase:Networks.TESTNET,assetCode:'USDC',issuer,sacId:'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA'};
describe('verified Testnet asset identity',()=>{
 it('selects the matching archived environment for a legacy proof, never an unrelated asset',()=>{
  const legacy={networkPassphrase:Networks.TESTNET,assetCode:'DEMOUSD' as const,issuer:'GBARAAIZEJG2CVJUNTQVZBZT7X3RFX2SGPTABY35YWQNRHAXL7TUNZ5M',sacId:'CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5',environmentId:'legacy'},active={...usdc,assetCode:'USDC' as const,environmentId:'active'};
  expect(selectAssetConfig(legacy.sacId,active,legacy).environmentId).toBe('legacy');
  expect(selectAssetConfig(active.sacId,active,legacy).environmentId).toBe('active');
  expect(()=>selectAssetConfig('unregistered',active,legacy)).toThrow();
 });
 it('accepts Circle USDC and the existing demo asset as distinct assets',()=>{
  expect(validateAssetConfig(usdc)).toEqual(usdc);
  const demoIssuer='GBARAAIZEJG2CVJUNTQVZBZT7X3RFX2SGPTABY35YWQNRHAXL7TUNZ5M';
  expect(validateAssetConfig({...usdc,assetCode:'DEMOUSD',issuer:demoIssuer,sacId:'CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5'}).assetCode).toBe('DEMOUSD');
 });
 it('rejects same-code USDC from another issuer, a wrong SAC, mainnet, and unsupported assets',()=>{
  const fakeIssuer='GBARAAIZEJG2CVJUNTQVZBZT7X3RFX2SGPTABY35YWQNRHAXL7TUNZ5M';
  for(const input of [{...usdc,issuer:fakeIssuer,sacId:new Asset('USDC',fakeIssuer).contractId(Networks.TESTNET)},{...usdc,sacId:'CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5'},{...usdc,networkPassphrase:Networks.PUBLIC},{...usdc,assetCode:'USD'}])expect(()=>validateAssetConfig(input)).toThrow();
 });
});
