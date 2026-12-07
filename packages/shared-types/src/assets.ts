export type AssetCode='USDC'|'DEMOUSD';
export const TESTNET_USDC={assetCode:'USDC' as const,issuer:'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',sacId:'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA'};
export const LEGACY_DEMO_SAC='CCQLO5SXR2P6M7TJD36P6RRHQB7DRATE7UL2LKKFIJM3K45NOVFQD2E5';
/** A display label only; on-chain asset validation is performed by the backend. */
export function tokenLabel(token:string):string {
 if(token===TESTNET_USDC.sacId||token==='USDC')return 'USDC';
 if(token===LEGACY_DEMO_SAC||token==='DEMOUSD')return 'DEMOUSD';
 // The backend accepts only Circle USDC or the configured legacy DEMOUSD asset.
 return 'DEMOUSD';
}
