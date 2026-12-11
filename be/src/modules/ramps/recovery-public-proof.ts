interface Transfer {direction:string;txHash:string;ledger:string;usdcAtomic:string}
/** Sanitizer for already verified replay output; this is never evidence for non-ramp contract flows. */
export function publicRecoveryProof(result:{ready:boolean;paused:boolean;verifiedTransfers:Transfer[]}){
 if(result.ready!==true||result.paused!==true)throw Error('Unresolved recovery cannot publish proof');
 const transfers=result.verifiedTransfers.map(t=>{if(!['DEPOSIT','WITHDRAW'].includes(t.direction)||!/^[a-f0-9]{64}$/.test(t.txHash)||!/^\d{1,19}$/.test(t.ledger)||BigInt(t.ledger)<=0n||!/^\d{1,19}$/.test(t.usdcAtomic)||BigInt(t.usdcAtomic)<=0n)throw Error('Invalid verified transfer');return {direction:t.direction,txHash:t.txHash,ledger:t.ledger,usdcAtomic:t.usdcAtomic};});
 return {version:1 as const,network:'testnet' as const,simulation:true as const,scope:'RAMPS_ONLY' as const,asset:{code:'USDC',issuer:'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'},paused:true as const,manualAcceptance:false as const,transfers};
}
