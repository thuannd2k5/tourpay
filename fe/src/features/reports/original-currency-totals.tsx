import type {ReportView,FiatCurrency} from '@tourpay/shared-types';
import {localLabel} from '../fx/fx-review';
export function OriginalCurrencyTotals({report}:{report:Pick<ReportView,'originalTotalsByCurrency'|'originals'>}){
 if(!report.originalTotalsByCurrency)return null;
 const entries=Object.entries(report.originalTotalsByCurrency) as Array<[FiatCurrency,string]>;
 return <section className="wallet-information-card trip-stack" aria-label="Tổng tiền gốc"><h2>Tiền gốc đã ghi nhận</h2><p>Chỉ gồm chi phí có thông tin quy đổi đã xác minh, theo tỷ giá đã chốt của từng khoản. VND và THB được theo dõi riêng; thanh toán và quyết toán bằng USDC.</p>{entries.length?<dl className="settlement-numbers">{entries.map(([currency,minor])=><div key={currency}><dt>{currency}</dt><dd>{localLabel(minor,currency)}</dd></div>)}</dl>:<p>Chưa có khoản chi đa tiền tệ đã xác minh.</p>}{report.originals&&!report.originals.complete&&<p className="tp-error" role="alert">Thông tin tiền gốc chưa đầy đủ. {report.originals.unverifiedCount>0?`${report.originals.unverifiedCount} khoản chưa xác minh được tỷ giá. `:''}Tổng USDC được đối chiếu riêng từ Stellar; không dùng tỷ giá hiện tại để điền lịch sử bị thiếu.</p>}</section>;
}
