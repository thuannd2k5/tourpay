'use client';
import type {Currency,FiatCurrency} from '@tourpay/shared-types';
export function CurrencyAmountField({currency,amount,currencies,onCurrency,onAmount,readOnly=false}:{currency:Currency;amount:string;currencies:FiatCurrency[];onCurrency:(currency:Currency)=>void;onAmount:(amount:string)=>void;readOnly?:boolean}){
 return <div className="fx-amount-field"><label className="trip-field">Số tiền · {currency}<input aria-label={`Số tiền · ${currency}`} inputMode="decimal" value={amount} readOnly={readOnly} onChange={e=>onAmount(e.target.value)} required/></label>{!readOnly&&currencies.length>0&&<label className="trip-field">Loại tiền<select aria-label="Loại tiền" value={currency} onChange={e=>onCurrency(e.target.value as Currency)}><option value="USDC">USDC</option>{currencies.map(c=><option key={c} value={c}>{c}</option>)}</select></label>}</div>;
}
