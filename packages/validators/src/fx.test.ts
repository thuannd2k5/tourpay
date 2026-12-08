import {describe,expect,it} from 'vitest';
import {parseLocalMoney,formatLocalMoney,quoteSpend,quoteDeposit,quoteWithdrawal} from './fx';
import {splitEven} from './allocations';
const policy={id:'demo',revision:'DEMO-FX-1',rates:{VND:{numerator:'25000',denominator:'1'},THB:{numerator:'35',denominator:'1'}}};
describe('local currency conversions without floating point',()=>{
  it('rounds spending up to the USDC cent and conserves member allocations',()=>{
    expect(quoteSpend('THB','10500',policy).usdcAtomic).toBe('30000000');
    const small=quoteSpend('THB','100',policy);expect(small.usdcAtomic).toBe('300000');expect(small.rounding).toBe('UP_USDC_CENT');
    expect(splitEven(small.usdcAtomic,['a','b','c']).map(a=>a.amountAtomic)).toEqual(['100000','100000','100000']);
  });
  it('rounds deposits down and rejects a zero-cent payout',()=>{
    expect(quoteDeposit('VND','251',policy)).toMatchObject({localMinor:'251',usdcAtomic:'100000',rounding:'DOWN_USDC_CENT'});
    expect(()=>quoteDeposit('VND','249',policy)).toThrow();
  });
  it('rounds withdrawals down to the currency minor unit',()=>{
    expect(quoteWithdrawal('VND','40000000',policy)).toMatchObject({localMinor:'100000',rounding:'DOWN_LOCAL_MINOR'});
    expect(quoteWithdrawal('THB','100000',policy).localMinor).toBe('35');
    const fractional={...policy,rates:{...policy.rates,VND:{numerator:'101',denominator:'2'}}};
    expect(quoteWithdrawal('VND','300000',fractional).localMinor).toBe('1');
    expect(()=>quoteWithdrawal('VND','100000',fractional)).toThrow();
  });
  it('parses decimal text and formats local minor units using currency precision',()=>{
    expect(parseLocalMoney('125000','VND')).toBe('125000');expect(parseLocalMoney('105.5','THB')).toBe('10550');
    expect(formatLocalMoney('10550','THB')).toBe('105.50');expect(formatLocalMoney('125000','VND')).toBe('125000');
  });
  it.each(['-1','1e3','NaN',' 1','1 ','1,000','1.000.000','01','١٢','１','1.001','9'.repeat(21),'9223372036854775808'])('rejects ambiguous or out-of-range input %s',v=>{
    expect(()=>parseLocalMoney(v,'VND')).toThrow();
  });
  it('rejects unsupported currencies, noncanonical minor strings, bad policies and invalid USDC steps',()=>{
    for(const v of ['0','-1','01','1.0','1e3','9223372036854775808'])expect(()=>quoteSpend('VND',v,policy)).toThrow();
    expect(()=>parseLocalMoney('1','EUR' as 'VND')).toThrow();expect(()=>parseLocalMoney('1.001','THB')).toThrow();
    expect(()=>quoteSpend('THB','100',{...policy,rates:{...policy.rates,THB:{numerator:'0',denominator:'1'}}})).toThrow();
    expect(()=>quoteSpend('VND','9223372036854775807',{...policy,rates:{...policy.rates,VND:{numerator:'1',denominator:'100000'}}})).toThrow();
    for(const v of ['0','1','100001','9223372036854800000'])expect(()=>quoteWithdrawal('THB',v,policy)).toThrow();
  });
});
