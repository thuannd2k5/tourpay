import { config } from 'dotenv';
import { resolve } from 'node:path';
import { StrKey } from '@stellar/stellar-sdk';

export interface AppConfig {
  host: string; port: number; databaseUrl: string; feOrigin: string; feOrigins?:string[];
  networkPassphrase: string; rpcUrl: string; contractId?: string; sacId?: string;
}
const TESTNET = 'Test SDF Network ; September 2015';

function requireUrl(value: string | undefined, key: string, protocols: string[]): URL {
  if (!value) throw new Error(`${key} is required`);
  let url: URL;
  try { url = new URL(value); } catch { throw new Error(`${key} must be a valid URL`); }
  if (!protocols.includes(url.protocol) || !url.hostname) throw new Error(`${key} has an unsupported protocol`);
  return url;
}

export function validateEnv(env: Record<string, string | undefined>): AppConfig {
  const database = requireUrl(env.DATABASE_URL, 'DATABASE_URL', ['postgres:','postgresql:']);
  const origin = requireUrl(env.FE_ORIGIN, 'FE_ORIGIN', ['http:','https:']);
  if (origin.pathname !== '/' || origin.search || origin.hash || origin.username || origin.password) throw new Error('FE_ORIGIN must be an origin without path or credentials');
  const feOrigins=[origin.origin];
  for(const value of (env.FE_ADDITIONAL_ORIGINS??'').split(',').map(s=>s.trim()).filter(Boolean)) {
    const extra=requireUrl(value,'FE_ADDITIONAL_ORIGINS',['http:','https:']);
    if(extra.pathname!=='/'||extra.search||extra.hash||extra.username||extra.password||extra.origin!==value)throw new Error('Additional FE origins must be exact origins');
    if(!feOrigins.includes(extra.origin))feOrigins.push(extra.origin);
  }
  const rawPort = env.PORT ?? '3001';
  if (!/^\d+$/.test(rawPort) || Number(rawPort) < 1 || Number(rawPort) > 65535) throw new Error('PORT must be an integer between 1 and 65535');
  const networkPassphrase = env.STELLAR_NETWORK_PASSPHRASE || TESTNET;
  if (networkPassphrase !== TESTNET) throw new Error('Only Stellar testnet is supported');
  const rpc = requireUrl(env.STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org', 'STELLAR_RPC_URL', ['http:','https:']);
  for (const key of ['TOURPAY_CONTRACT_ID','DEMOUSD_SAC_ID']) {
    if (env[key] && !StrKey.isValidContract(env[key])) throw new Error(`${key} must have a valid Stellar contract address and checksum`);
  }
  return { host:env.HOST || '127.0.0.1', port:Number(rawPort), databaseUrl:database.toString(), feOrigin:origin.origin, feOrigins, networkPassphrase, rpcUrl:rpc.toString(), contractId:env.TOURPAY_CONTRACT_ID || undefined, sacId:env.DEMOUSD_SAC_ID || undefined };
}

export function loadEnv(): AppConfig {
  config({path:resolve(__dirname,'../../../.env'),quiet:true});
  return validateEnv(process.env);
}
