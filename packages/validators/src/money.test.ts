import { describe, expect, it } from 'vitest';
import { parseMoney, formatMoney, parseAtomicAmount } from './money';

describe('money precision and validation', () => {
  it.each([['10.01','100100000'], ['0','0'], ['10.1','101000000'], ['900719925.49','9007199254900000']])('parses %s without floating point loss', (input, expected) => expect(parseMoney(input)).toBe(expected));
  it.each(['', '1.001', '1e3', '-1', 'NaN', 'Infinity', '01', ' 1', '1.', '.1', '922337203685.48'])('rejects invalid money %s', input => expect(() => parseMoney(input)).toThrow());
  it('formats amounts bigger than JS safe integer exactly', () => expect(formatMoney(parseMoney('900719925.49'))).toBe('900719925.49'));
  it('accepts the largest whole cent within SAC account range', () => expect(parseMoney('922337203685.47')).toBe('9223372036854700000'));
  it.each(['-1','01','1e7','1','100001','9223372036854800000'])('rejects malformed or sub-cent atomic amounts %s', input => expect(() => parseAtomicAmount(input)).toThrow());
});
