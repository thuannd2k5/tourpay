'use client';
import {SUPPORTED_FIAT_CURRENCIES,type FxMetadataResult,type FxSnapshot} from '@tourpay/shared-types';
import {formatLocalMoney,formatMoney} from '@tourpay/validators';
export function localLabel(minor:string,currency:FxSnapshot['currency']):string{
 const raw=formatLocalMoney(minor,currency),[whole,fraction]=raw.split('.');
 return `${BigInt(whole!).toLocaleString('vi-VN')}${fraction===undefined?'':','+fraction} ${currency}`;
}
export const requestMemo=(memo:string)=>memo.replace(/\n\[FX1:[a-f0-9]{64}\]$/,'');
export function originalShares(snapshot:FxSnapshot,allocations:Array<{memberAddress:string;amountAtomic:string}>){
 const total=BigInt(snapshot.usdcAtomic),local=BigInt(snapshot.localMinor);
 if(total<=0n||allocations.reduce((n,a)=>n+BigInt(a.amountAtomic),0n)!==total)return [];
 const rows=allocations.map((a,index)=>({...a,index,minor:local*BigInt(a.amountAtomic)/total,remainder:local*BigInt(a.amountAtomic)%total}));
 let left=local-rows.reduce((n,a)=>n+a.minor,0n);
 for(const r of [...rows].sort((a,b)=>a.remainder===b.remainder?a.index-b.index:a.remainder>b.remainder?-1:1)){if(left<=0n)break;r.minor++;left--;}
 return rows.map(r=>({...r,localMinor:r.minor.toString()}));
}
export function FxReview({snapshot,allocations,expiresAt}:{snapshot:FxSnapshot;allocations?:Array<{memberAddress:string;amountAtomic:string}>;expiresAt?:string}){
 const rate=snapshot.policy.rates[snapshot.currency];
 return <section className="fx-review wallet-information-card" aria-label="Thông tin quy đổi"><div className="section-heading"><h3>Tiền gốc và tỷ giá đã chốt</h3><span className="network-badge">Tỷ giá giả định</span></div><strong className="fx-original">{localLabel(snapshot.localMinor,snapshot.currency)}</strong><p>Thanh toán {formatMoney(snapshot.usdcAtomic)} USDC</p><p className="support-text">1 USDC = {rate.numerator}{rate.denominator==='1'?'':'/'+rate.denominator} {snapshot.currency} · {snapshot.policy.revision}</p><p className="support-text">Làm tròn lên bước 0,01 USDC. Phí mạng XLM được tính riêng.</p>{expiresAt&&<p className="support-text">Chấp nhận báo giá trước {new Date(expiresAt).toLocaleTimeString('vi-VN')}. Sau khi chuẩn bị lượt ký, số tiền được giữ nguyên cho lượt đó.</p>}{allocations&&<ul className="fund-contributions">{originalShares(snapshot,allocations).map(a=><li key={a.memberAddress}><span>{a.memberAddress.slice(0,6)}…{a.memberAddress.slice(-4)}</span><strong>{localLabel(a.localMinor,snapshot.currency)}</strong></li>)}</ul>}<p className="support-text">{SUPPORTED_FIAT_CURRENCIES[snapshot.currency].name} dùng để ghi nhận khoản chi. Chuyển tiền và quyết toán vẫn bằng USDC Testnet.</p></section>;
}
export function FxMetadata({metadata,allocations}:{metadata?:FxMetadataResult;allocations?:Array<{memberAddress:string;amountAtomic:string}>}){
 if(!metadata||metadata.status==='NONE')return null;
 return metadata.status==='VERIFIED'?<FxReview snapshot={metadata.snapshot} allocations={allocations}/>:<p className="tp-error" role="alert">Chưa xác minh được thông tin quy đổi. Số USDC trên Stellar được giữ nguyên; chưa thể duyệt hoặc thanh toán. Bạn vẫn có thể hủy/giải phóng theo quyền hiện có.</p>;
}
