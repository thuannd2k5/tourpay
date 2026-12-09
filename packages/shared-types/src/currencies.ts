export const SUPPORTED_FIAT_CURRENCIES = {
  VND:{code:'VND',name:'Việt Nam đồng',minorDecimals:0,locale:'vi-VN',enabled:true},
  THB:{code:'THB',name:'Baht Thái Lan',minorDecimals:2,locale:'th-TH',enabled:true},
} as const;
export type FiatCurrency=keyof typeof SUPPORTED_FIAT_CURRENCIES;
export type Currency='USDC'|FiatCurrency;
