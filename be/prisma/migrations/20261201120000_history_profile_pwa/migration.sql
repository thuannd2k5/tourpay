ALTER TABLE "User" ADD COLUMN "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "onboardingComplete" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TransactionIntent" ADD COLUMN "eventsIndexedAt" TIMESTAMP(3), ADD COLUMN "eventsRecoveryAt" TIMESTAMP(3);
ALTER TABLE "SyncCursor" ADD COLUMN "verifiedThroughLedger" BIGINT, ADD COLUMN "gapStartLedger" BIGINT, ADD COLUMN "gapEndLedger" BIGINT;
CREATE TABLE "NotificationRead" ("userId" UUID NOT NULL, "eventId" UUID NOT NULL, "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "NotificationRead_pkey" PRIMARY KEY ("userId","eventId"));
ALTER TABLE "NotificationRead" ADD CONSTRAINT "NotificationRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "NotificationRead" ADD CONSTRAINT "NotificationRead_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "ChainEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
