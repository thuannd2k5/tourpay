ALTER TABLE "TransactionIntent" ADD COLUMN "eventsRecoveryError" TEXT, ADD COLUMN "verifiedEventsXdr" JSONB;
ALTER TABLE "OrderProjection" ALTER COLUMN "createdTxHash" DROP NOT NULL;
UPDATE "OrderProjection" o SET "createdTxHash" = (SELECT e."txHash" FROM "ChainEvent" e WHERE e.network=o.network AND e.payload->>'contractId'=o."contractId" AND e.payload->>'merchantAddress'=o."merchantAddress" AND e.payload->>'orderId'=o."orderId" AND e.payload->>'kind'='order_created' ORDER BY e.ledger ASC LIMIT 1) WHERE o."createdTxHash"=o."paidTxHash";
