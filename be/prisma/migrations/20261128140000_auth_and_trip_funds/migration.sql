ALTER TABLE "Session" ADD COLUMN "origin" TEXT NOT NULL DEFAULT '';
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");
ALTER TABLE "Trip" ADD COLUMN "destination" TEXT,
    ADD COLUMN "startDate" TIMESTAMP(3),
    ADD COLUMN "endDate" TIMESTAMP(3),
    ADD COLUMN "proposedFundId" DECIMAL(20,0);
CREATE UNIQUE INDEX "Trip_proposedFundId_key" ON "Trip"("proposedFundId");
ALTER TABLE "TransactionIntent" ADD COLUMN "actionInput" JSONB;
