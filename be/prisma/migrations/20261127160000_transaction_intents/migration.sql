-- AlterTable
ALTER TABLE "TransactionIntent" ADD COLUMN     "broadcastAt" TIMESTAMP(3),
ADD COLUMN     "capabilityHash" VARCHAR(64),
ADD COLUMN     "clientRequestId" UUID,
ADD COLUMN     "confirmedLedger" BIGINT,
ADD COLUMN     "errorCode" TEXT,
ADD COLUMN     "payloadHash" VARCHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "TransactionIntent_clientRequestId_key" ON "TransactionIntent"("clientRequestId");

CREATE UNIQUE INDEX "TransactionIntent_one_active_per_wallet" ON "TransactionIntent" ("userId", "network") WHERE "capabilityHash" IS NOT NULL AND "status" IN ('PREPARED', 'SUBMITTED', 'PENDING', 'UNKNOWN');
