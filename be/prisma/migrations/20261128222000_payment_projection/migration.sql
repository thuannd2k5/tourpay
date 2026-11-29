CREATE TABLE "PaymentProjection" (
 "id" UUID NOT NULL, "network" TEXT NOT NULL, "contractId" VARCHAR(56) NOT NULL,
 "fundId" DECIMAL(20,0) NOT NULL, "requestId" DECIMAL(20,0) NOT NULL, "expenseId" DECIMAL(20,0) NOT NULL,
 "version" BIGINT NOT NULL, "recipient" VARCHAR(56) NOT NULL, "amountAtomic" DECIMAL(39,0) NOT NULL,
 "allocations" JSONB NOT NULL, "txHash" VARCHAR(64) NOT NULL, "ledger" BIGINT NOT NULL,
 CONSTRAINT "PaymentProjection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PaymentProjection_network_contractId_fundId_requestId_key" ON "PaymentProjection"("network","contractId","fundId","requestId");
CREATE INDEX "PaymentProjection_network_contractId_fundId_idx" ON "PaymentProjection"("network","contractId","fundId");
