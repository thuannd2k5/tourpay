import type { AtomicAmount } from '@tourpay/shared-types';

const SCALE = 10_000_000n;
const CENT = 100_000n;
// Classic SAC account balances use i64; round down to a whole cent.
const MAX_AMOUNT = 9_223_372_036_854_700_000n;

export function parseAtomicAmount(input: string): AtomicAmount {
  if (typeof input !== 'string' || input.length > 19 || !/^(0|[1-9]\d*)$/.test(input)) {
    throw new Error('Amount must be a canonical integer string');
  }
  const amount = BigInt(input);
  if (amount > MAX_AMOUNT || amount % CENT !== 0n) throw new Error('Amount is outside the supported whole-cent range');
  return input as AtomicAmount;
}

export function parseMoney(input: string): AtomicAmount {
  if (typeof input !== 'string' || input.length > 16 || !/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(input)) {
    throw new Error('Enter a nonnegative amount with at most two decimal places');
  }
  const [whole = '0', fraction = ''] = input.split('.');
  return parseAtomicAmount((BigInt(whole) * SCALE + BigInt(fraction.padEnd(2, '0')) * CENT).toString());
}

export function formatMoney(input: string): string {
  const amount = BigInt(parseAtomicAmount(input));
  return `${amount / SCALE}.${((amount % SCALE) / CENT).toString().padStart(2, '0')}`;
}
