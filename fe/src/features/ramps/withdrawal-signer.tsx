'use client';
import Link from 'next/link';import {useEffect,useState} from 'react';import {useQueryClient} from '@tanstack/react-query';
import type {RampView,WithdrawalAction} from '@tourpay/shared-types';
import {useTransaction} from '../../hooks/use-transaction';import {transactionRoute} from '../../services/transaction-route';
import {useWallet} from '../wallet/wallet-provider';import {useAuth} from '../auth/auth-provider';
import {SignatureWaitControls,SignatureRecoveryNotice,signatureWaitMessage} from '../wallet/signature-wait';
export function WithdrawalSigner({ramp,address}:{ramp:RampView;address:string}){
 const wallet=useWallet();if(wallet.session?.address!==address)return <p>Kết nối lại đúng ví trước khi ký rút. <Link href="/" className="text-link">Về Ví cá nhân</Link></p>;
 return <Signer key={address+ramp.id} ramp={ramp} address={address}/>;
}
function Signer({ramp:r,address}:{ramp:RampView;address:string}){
 const auth=useAuth(),{adapter}=useWallet(),tx=useTransaction(address,adapter,auth.session?.address===address),client=useQueryClient(),[error,setError]=useState('');
 const pending=tx.pendingAction,other=!!pending&&(pending.action!=='RAMP_WITHDRAW'||pending.input.rampId!==r.id),action:WithdrawalAction={action:'RAMP_WITHDRAW',input:{rampId:r.id,reserveAddress:r.reserveAddress??'',amountAtomic:r.quote.usdcAtomic}};
 const status=tx.view?.status,intentId=tx.view?.intentId;
 useEffect(()=>{if(status&&['SUCCESS','FAILED','EXPIRED','CANCELLED'].includes(status)){for(const key of [['ramp',address,r.id],['ramps',address],['simulated-accounts',address],['wallet',address,'balances']])void client.invalidateQueries({queryKey:key});}},[status,intentId,address,r.id,client]);
 async function sign(){setError('');try{await tx.execute(action);await client.invalidateQueries({queryKey:['ramp',address,r.id]});}catch(e){setError(signatureWaitMessage(e)??(e instanceof Error?e.message:'Chưa có kết quả. Kiểm tra cùng yêu cầu.'));}}
 return <div className="trip-stack"><SignatureRecoveryNotice recovery={tx.waitingForSignature?null:tx.walletRecovery} checking={tx.checking} onCheck={()=>void tx.refresh()} onReconnect={()=>adapter.disconnect()}/>{other?<Link className="text-link" href={transactionRoute(pending!)}>Mở giao dịch đang chờ của ví</Link>:<><p className="support-text">Chữ ký chuyển đúng USDC Testnet từ ví cá nhân về ví dự trữ. Tiền mô phỏng chỉ được cộng sau khi xác minh.</p><button className="tp-button primary" disabled={tx.busy||tx.offline||!!tx.walletRecovery||!r.reserveAddress||!!tx.view&&['SUBMITTED','PENDING','UNKNOWN'].includes(tx.view.status)} onClick={()=>void sign()}>{tx.waitingForSignature?'Đang chờ xác nhận trong ví…':pending?'Tiếp tục ký cùng yêu cầu rút':'Ký rút '+Number(r.quote.usdcAtomic)/10000000+' USDC'}</button>{tx.canAbandon&&!tx.waitingForSignature&&!tx.walletRecovery&&<button className="text-link" disabled={tx.busy} onClick={()=>void tx.abandon().catch(e=>setError(e instanceof Error?e.message:'Chưa hủy được lượt ký'))}>Hủy lượt ký rút chưa gửi</button>}</>}<SignatureWaitControls waiting={tx.waitingForSignature} onStop={tx.cancelSignatureWait}/>{(error||tx.error)&&<p className="tp-error" role="alert">{error||signatureWaitMessage(tx.error)||(tx.error instanceof Error?tx.error.message:'Hãy kiểm tra trạng thái trước khi tiếp tục.')}</p>}</div>;
}
