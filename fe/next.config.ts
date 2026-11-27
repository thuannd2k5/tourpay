import type { NextConfig } from 'next';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';
loadEnv({path:resolve(__dirname, '../.env'),quiet:true});
const config: NextConfig = { transpilePackages: ['@tourpay/shared-types', '@tourpay/validators'] };
export default config;
