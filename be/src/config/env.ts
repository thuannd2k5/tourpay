import { config } from 'dotenv';
import { resolve } from 'node:path';
import { StrKey } from '@stellar/stellar-sdk';

export interface AppConfig {
  simulation?:{enabled:boolean;reserveAddress?:string;journalDir:string;databaseIdentity?:string;databaseName?:string;schemaName?:string;databasePort?:string};
  storage?:{endpoint:string;region:string;bucket:string;accessKeyId:string;secretAccessKey:string;ticketSecret:string};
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
  for (const key of ['TOURPAY_CONTRACT_ID','STELLAR_ASSET_SAC_ID','DEMOUSD_SAC_ID']) {
    if (env[key] && !StrKey.isValidContract(env[key])) throw new Error(`${key} must have a valid Stellar contract address and checksum`);
  }
  let storage:AppConfig['storage'];
  if(env.S3_ENDPOINT?.trim()){
    const endpoint=requireUrl(env.S3_ENDPOINT,'S3_ENDPOINT',['http:','https:']);
    if(endpoint.username||endpoint.password||endpoint.search||endpoint.hash||!env.S3_BUCKET||!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(env.S3_BUCKET)||!env.S3_ACCESS_KEY_ID||!env.S3_SECRET_ACCESS_KEY||!env.S3_TICKET_SECRET||env.S3_TICKET_SECRET.length<32)throw new Error('Configure private S3 storage and a ticket secret of at least 32 characters');
    storage={endpoint:endpoint.toString(),region:env.S3_REGION||'us-east-1',bucket:env.S3_BUCKET,accessKeyId:env.S3_ACCESS_KEY_ID,secretAccessKey:env.S3_SECRET_ACCESS_KEY,ticketSecret:env.S3_TICKET_SECRET};
  }
  const enabled=env.SIMULATED_RAMPS_ENABLED;if(enabled!==undefined&&!['true','false'].includes(enabled))throw Error('SIMULATED_RAMPS_ENABLED must be true or false');
  const reserveAddress=env.SIMULATION_RESERVE_ADDRESS;if(reserveAddress&&!StrKey.isValidEd25519PublicKey(reserveAddress)||enabled==='true'&&!reserveAddress)throw Error('Configure a valid Testnet reserve public address');
  const databaseIdentity=env.SIMULATION_DATABASE_ID,databaseName=env.SIMULATION_DATABASE_NAME,schemaName=env.SIMULATION_DATABASE_SCHEMA,databasePort=env.SIMULATION_DATABASE_PORT;
  if(enabled==='true'&&(!databaseIdentity||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(databaseIdentity)||!databaseName||!/^[a-z_][a-z0-9_]{0,62}$/.test(databaseName)||!schemaName||!/^[a-z_][a-z0-9_]{0,62}$/.test(schemaName)||!databasePort||!/^\d{1,5}$/.test(databasePort)))throw Error('Configure explicit simulation database ID, name, schema and port');
  const simulation=enabled!==undefined||reserveAddress?{enabled:enabled==='true',reserveAddress,databaseIdentity,databaseName,schemaName,databasePort,journalDir:resolve(env.SIMULATION_JOURNAL_DIR||resolve(__dirname,'../../../.local/simulation-journal'))}:undefined;
  return { ...(simulation?{simulation}:{}),...(storage?{storage}:{}),host:env.HOST || '127.0.0.1', port:Number(rawPort), databaseUrl:database.toString(), feOrigin:origin.origin, feOrigins, networkPassphrase, rpcUrl:rpc.toString(), contractId:env.TOURPAY_CONTRACT_ID || undefined, sacId:env.STELLAR_ASSET_SAC_ID || env.DEMOUSD_SAC_ID || undefined };
}

export function loadEnv(): AppConfig {
  config({path:resolve(__dirname,'../../../.env'),quiet:true});
  return validateEnv(process.env);
}
