ALTER TABLE "Trip" ADD COLUMN "fundSyncedLedger" BIGINT, ADD COLUMN "chainCheckedAt" TIMESTAMP(3);
ALTER TABLE "SyncCursor" ADD COLUMN "eventCursor" TEXT;
