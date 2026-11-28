import { describe, expect, it } from 'vitest';
import { splitEven, validateAllocations } from './allocations';
import { parseMoney } from './money';

describe('expense allocation', () => {
  it('rejects sparse member selections instead of losing the missing share', () => {
    const members = new Array<string>(2);
    members[1] = 'A';
    expect(() => splitEven(parseMoney('10'), members)).toThrow();
  });
  it('distributes remaining cents in the frozen member order', () => expect(splitEven(parseMoney('10'), ['A','B','C'])).toEqual([
    {memberAddress:'A', amountAtomic:'33400000'}, {memberAddress:'B', amountAtomic:'33300000'}, {memberAddress:'C', amountAtomic:'33300000'}
  ]));
  it('preserves a small amount without dropping its remaining cent', () => expect(splitEven(parseMoney('0.01'), ['B','A'])).toEqual([{memberAddress:'B',amountAtomic:'100000'},{memberAddress:'A',amountAtomic:'0'}]));
  it('validates custom allocations', () => expect(() => validateAllocations(parseMoney('40'), [{memberAddress:'A',amountAtomic:parseMoney('15')},{memberAddress:'B',amountAtomic:parseMoney('25')}], ['A','B','C'])).not.toThrow());
  it('rejects a sum different from the expense', () => expect(() => validateAllocations(parseMoney('40'), [{memberAddress:'A',amountAtomic:parseMoney('39')}], ['A'])).toThrow());
  it('rejects duplicate allocation recipients', () => expect(() => validateAllocations(parseMoney('40'), [{memberAddress:'A',amountAtomic:parseMoney('20')},{memberAddress:'A',amountAtomic:parseMoney('20')}], ['A'])).toThrow());
  it('rejects someone outside the fund', () => expect(() => validateAllocations(parseMoney('40'), [{memberAddress:'X',amountAtomic:parseMoney('40')}], ['A'])).toThrow());
  it.each([[],['A','A'],[''],Array.from({length:11}, (_,i)=>String(i))].map(members=>[members]))('rejects invalid participant lists %j', members => expect(() => splitEven(parseMoney('10'), members)).toThrow());
  it('preserves large custom allocation values without number conversion', () => expect(splitEven(parseMoney('900719925.49'), ['A','B'])).toEqual([{memberAddress:'A',amountAtomic:'4503599627500000'},{memberAddress:'B',amountAtomic:'4503599627400000'}]));
});
