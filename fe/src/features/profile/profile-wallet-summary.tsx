'use client';
import type {ReactNode} from 'react';
import {useQuery} from '@tanstack/react-query';
import {readBalances} from '../../services/api-client';
export function formatWalletBalance(raw:string):string{
 if(typeof raw!=='string'||!/^(0|[1-9][0-9]{0,18})(\.[0-9]{1,7})?$/.test(raw))throw Error('Số dư không hợp lệ');
 const [whole,fraction='']=raw.split('.'),significant=fraction.replace(/0+$/,'');
 return BigInt(whole!).toLocaleString('vi-VN')+(significant?','+significant:'');
}
export async function readVerifiedWalletBalances(address:string){const data=await readBalances(address);if(data.address!==address)throw Error('Số dư không khớp ví đang xem');formatWalletBalance(data.assetBalance??data.demoUsdBalance);formatWalletBalance(data.xlmBalance);return data;}
export function ProfileWalletSummary({address,children}:{address:string;children?:ReactNode}){
 const query=useQuery({queryKey:['wallet',address,'balances'],queryFn:()=>readVerifiedWalletBalances(address),retry:false});
 const data=query.data;
 return <section className="wallet-information-card trip-stack profile-balances"><div className="section-heading"><h2>Số dư ví cá nhân</h2><button type="button" className="text-link" disabled={query.isFetching} onClick={()=>void query.refetch()}>Làm mới</button></div>{query.error?<p className="tp-error" role="alert">Không đọc được số dư. Hãy thử làm mới; không sử dụng số cũ để xác nhận giao dịch.</p>:!data?<p role="status">Đang đọc số dư ví…</p>:<><div className="profile-balance-grid"><div className="wallet-hero"><p>{data.assetCode??'USDC'} · Stellar Testnet</p><strong className="profile-balance-number">{formatWalletBalance(data.assetBalance??data.demoUsdBalance)}</strong><span>{data.assetCode??'USDC'}</span><p>Được xác nhận trên Stellar</p></div><div className="wallet-information-card"><p>XLM · Phí mạng</p><strong className="profile-xlm">{formatWalletBalance(data.xlmBalance)}</strong><span> XLM</span><p className="support-text">Dùng trả phí cho các lượt ký giao dịch.</p></div></div><p className="support-text">Cập nhật lúc {new Date(query.dataUpdatedAt).toLocaleTimeString('vi-VN')}</p>{!data.trustline&&<p className="support-text">Ví chưa cho phép nhận {data.assetCode??'USDC'}. </p>}</>}<p className="support-text">Tiền đang ở quỹ chuyến đi được xem riêng theo từng chuyến.</p>{children}</section>;
}
