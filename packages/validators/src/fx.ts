import {SUPPORTED_FIAT_CURRENCIES,type FiatCurrency,type FxPolicy,type MoneyConversion} from '@tourpay/shared-types';
import {parseAtomicAmount} from './money';
const LOCAL_MAX=9_223_372_036_854_775_807n;
function metadata(currency:FiatCurrency){
  if(!Object.hasOwn(SUPPORTED_FIAT_CURRENCIES,currency))throw Error('Unsupported currency');
  return SUPPORTED_FIAT_CURRENCIES[currency];
}
function integer(input:string,positive=false):bigint{
  if(typeof input!=='string'||input.length>20||!/^(0|[1-9][0-9]*)$/.test(input))throw Error('Use a canonical minor-unit integer');
  const value=BigInt(input);if(value>LOCAL_MAX||(positive&&value===0n))throw Error('Local amount outside supported range');return value;
}
export function parseLocalMoney(text:string,currency:FiatCurrency):string{
  const {minorDecimals:d}=metadata(currency);
  if(typeof text!=='string'||text.length>20||!(d===0?/^(0|[1-9][0-9]*)$/:/^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$/).test(text))throw Error('Invalid decimal amount');
  const [whole='0',fraction='']=text.split('.');return integer((BigInt(whole)*10n**BigInt(d)+BigInt(fraction.padEnd(d,'0')||'0')).toString()).toString();
}
export function formatLocalMoney(minor:string,currency:FiatCurrency):string{
  const d=metadata(currency).minorDecimals,m=integer(minor),scale=10n**BigInt(d);
  return d===0?m.toString():`${m/scale}.${(m%scale).toString().padStart(d,'0')}`;
}
function rate(currency:FiatCurrency,policy:FxPolicy){
  const decimals=metadata(currency).minorDecimals;
  if(!policy||typeof policy.id!=='string'||!policy.id||typeof policy.revision!=='string'||!policy.revision)throw Error('Invalid rate policy');
  for(const c of Object.keys(SUPPORTED_FIAT_CURRENCIES) as FiatCurrency[]){const r=policy.rates?.[c];if(!r)throw Error('Missing rate');integer(r.numerator,true);integer(r.denominator,true);}
  const r=policy.rates[currency];return {m:10n**BigInt(decimals),n:integer(r.numerator,true),d:integer(r.denominator,true)};
}
function localToUsdc(currency:FiatCurrency,localMinor:string,policy:FxPolicy,up:boolean):MoneyConversion{
  const local=integer(localMinor,true),{m,n,d}=rate(currency,policy),numerator=local*d*100n,denominator=m*n;
  const cents=up?(numerator+denominator-1n)/denominator:numerator/denominator;
  if(cents===0n)throw Error('Amount below minimum USDC cent');
  return {currency,localMinor,usdcAtomic:parseAtomicAmount((cents*100_000n).toString()),rounding:up?'UP_USDC_CENT':'DOWN_USDC_CENT'};
}
export const quoteSpend=(currency:FiatCurrency,localMinor:string,policy:FxPolicy)=>localToUsdc(currency,localMinor,policy,true);
export const quoteDeposit=(currency:FiatCurrency,localMinor:string,policy:FxPolicy)=>localToUsdc(currency,localMinor,policy,false);
export function quoteWithdrawal(currency:FiatCurrency,usdcAtomic:string,policy:FxPolicy):MoneyConversion{
  const atomic=BigInt(parseAtomicAmount(usdcAtomic)),{m,n,d}=rate(currency,policy);
  if(atomic<=0n)throw Error('Positive USDC required');
  const local=integer((atomic*m*n/(10_000_000n*d)).toString(),true);
  return {currency,localMinor:local.toString(),usdcAtomic,rounding:'DOWN_LOCAL_MINOR'};
}
