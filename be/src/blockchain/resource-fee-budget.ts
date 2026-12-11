import {BadRequestException} from '@nestjs/common';
import {SorobanDataBuilder,TransactionBuilder,type Transaction} from '@stellar/stellar-sdk';
// Allow small rent/fee changes while a human approves the immutable envelope.
// This is an unsigned preparation policy, not permission to relax signed preflight.
const MIN_HEADROOM=100000n,MAX_HEADROOM=10000000n,MAX_TOTAL_FEE=4294967295n;
export function withResourceFeeHeadroom(tx:Transaction):Transaction {
 const envelope=tx.toEnvelope();if(envelope.type!=='envelopeTypeTx'||envelope.v1.tx.ext.type!=='sorobanData')return tx;
 if(tx.signatures.length)throw Error('Resource fee allowance must be set before wallet signing');
 const data=envelope.v1.tx.ext.sorobanData,fee=data.resourceFee,onePercent=(fee+99n)/100n,desired=onePercent<MIN_HEADROOM?MIN_HEADROOM:onePercent>MAX_HEADROOM?MAX_HEADROOM:onePercent;
 if(BigInt(tx.fee)+desired>MAX_TOTAL_FEE)throw new BadRequestException('Phí tài nguyên Stellar quá cao để chuẩn bị giao dịch an toàn. Hãy thử lại sau.');
 return TransactionBuilder.cloneFrom(tx).setSorobanData(new SorobanDataBuilder(data).setResourceFee(fee+desired).build()).build();
}
