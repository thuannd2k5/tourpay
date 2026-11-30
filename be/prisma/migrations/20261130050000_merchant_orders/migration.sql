-- CreateTable
CREATE TABLE "OrderProjection" (
    "id" UUID NOT NULL,
    "network" TEXT NOT NULL,
    "contractId" VARCHAR(56) NOT NULL,
    "merchantAddress" VARCHAR(56) NOT NULL,
    "orderId" VARCHAR(32) NOT NULL,
    "token" VARCHAR(56) NOT NULL,
    "amountAtomic" DECIMAL(39,0) NOT NULL,
    "createdAt" BIGINT NOT NULL,
    "expiresAt" BIGINT NOT NULL,
    "paidAt" BIGINT,
    "paidFundId" DECIMAL(20,0),
    "paidRequestId" DECIMAL(20,0),
    "createdTxHash" VARCHAR(64) NOT NULL,
    "paidTxHash" VARCHAR(64),
    "ledger" BIGINT NOT NULL,

    CONSTRAINT "OrderProjection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrderProjection_network_merchantAddress_createdAt_idx" ON "OrderProjection"("network", "merchantAddress", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OrderProjection_network_contractId_merchantAddress_orderId_key" ON "OrderProjection"("network", "contractId", "merchantAddress", "orderId");
