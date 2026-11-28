import type { NextConfig } from 'next';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
loadEnv({path:resolve(__dirname, '../.env'),quiet:true});
const internalApiOrigin=(process.env.TOURPAY_API_INTERNAL_URL ?? 'http://127.0.0.1:3001').replace(/\/$/,'');
const config: NextConfig = {
  transpilePackages: ['@tourpay/shared-types', '@tourpay/validators'],
  crossOrigin:'use-credentials',
  env:{NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID:process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? ''},
  async rewrites(){return [{source:'/api/backend/:path*',destination:`${internalApiOrigin}/:path*`}];},
};
export default config;
