-- CreateTable
CREATE TABLE "SimulationAccess" (
    "userId" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SimulationAccess_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "FiatAccount" (
    "id" UUID NOT NULL,
    "ownerUserId" UUID,
    "systemCode" VARCHAR(16),
    "currency" VARCHAR(3) NOT NULL,
    "bookedMinor" DECIMAL(20,0) NOT NULL DEFAULT 0,
    "heldMinor" DECIMAL(20,0) NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "FiatAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FiatHold" (
    "id" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "businessKey" VARCHAR(220) NOT NULL,
    "amountMinor" DECIMAL(20,0) NOT NULL,
    "state" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "version" INTEGER NOT NULL DEFAULT 0,
    "committedBusinessKey" VARCHAR(220),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FiatHold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FiatJournal" (
    "id" UUID NOT NULL,
    "businessKey" VARCHAR(220) NOT NULL,
    "kind" VARCHAR(16) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "payloadHash" VARCHAR(64) NOT NULL,
    "recoveryDigest" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FiatJournal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FiatPosting" (
    "id" UUID NOT NULL,
    "journalId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "amountMinor" DECIMAL(39,0) NOT NULL,

    CONSTRAINT "FiatPosting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FiatAccount_ownerUserId_currency_key" ON "FiatAccount"("ownerUserId", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "FiatAccount_systemCode_currency_key" ON "FiatAccount"("systemCode", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "FiatHold_businessKey_key" ON "FiatHold"("businessKey");

-- CreateIndex
CREATE UNIQUE INDEX "FiatHold_committedBusinessKey_key" ON "FiatHold"("committedBusinessKey");

-- CreateIndex
CREATE UNIQUE INDEX "FiatJournal_businessKey_key" ON "FiatJournal"("businessKey");

-- CreateIndex
CREATE INDEX "FiatPosting_accountId_idx" ON "FiatPosting"("accountId");

-- CreateIndex
CREATE UNIQUE INDEX "FiatPosting_journalId_accountId_key" ON "FiatPosting"("journalId", "accountId");

-- AddForeignKey
ALTER TABLE "SimulationAccess" ADD CONSTRAINT "SimulationAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiatAccount" ADD CONSTRAINT "FiatAccount_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiatHold" ADD CONSTRAINT "FiatHold_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FiatAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiatPosting" ADD CONSTRAINT "FiatPosting_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "FiatJournal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FiatPosting" ADD CONSTRAINT "FiatPosting_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FiatAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "FiatAccount" ADD CONSTRAINT fiat_owner CHECK (("ownerUserId" IS NOT NULL AND "systemCode" IS NULL) OR ("ownerUserId" IS NULL AND "systemCode" IS NOT NULL AND "systemCode" IN ('TREASURY','CLEARING'))), ADD CONSTRAINT fiat_currency CHECK (currency IN ('VND','THB')), ADD CONSTRAINT fiat_bounds CHECK ("bookedMinor" BETWEEN -9223372036854775807 AND 9223372036854775807 AND "heldMinor" BETWEEN 0 AND 9223372036854775807 AND ("ownerUserId" IS NULL OR "bookedMinor">="heldMinor"));
ALTER TABLE "FiatHold" ADD CONSTRAINT hold_bounds CHECK ("amountMinor">0 AND "amountMinor"<=9223372036854775807 AND state IN ('ACTIVE','COMMITTED','RELEASED'));
ALTER TABLE "FiatJournal" ADD CONSTRAINT journal_currency CHECK (currency IN ('VND','THB'));
ALTER TABLE "FiatPosting" ADD CONSTRAINT posting_nonzero CHECK ("amountMinor"<>0);
CREATE FUNCTION fiat_immutable() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Fiat journal and postings are immutable'; END $$;
CREATE TRIGGER fiat_journal_immutable BEFORE UPDATE OR DELETE ON "FiatJournal" FOR EACH ROW EXECUTE FUNCTION fiat_immutable();
CREATE TRIGGER fiat_posting_immutable BEFORE UPDATE OR DELETE ON "FiatPosting" FOR EACH ROW EXECUTE FUNCTION fiat_immutable();
CREATE FUNCTION fiat_apply_posting() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM "FiatAccount" a JOIN "FiatJournal" j ON j.id=NEW."journalId" WHERE a.id=NEW."accountId" AND a.currency=NEW.currency AND j.currency=NEW.currency) THEN RAISE EXCEPTION 'Posting currency mismatch'; END IF;
 UPDATE "FiatAccount" SET "bookedMinor"="bookedMinor"+NEW."amountMinor",version=version+1 WHERE id=NEW."accountId"; RETURN NEW;
END $$;
CREATE TRIGGER fiat_posting_balance AFTER INSERT ON "FiatPosting" FOR EACH ROW EXECUTE FUNCTION fiat_apply_posting();
CREATE FUNCTION fiat_check_balanced() RETURNS trigger LANGUAGE plpgsql SET search_path FROM CURRENT AS $$ DECLARE jid uuid; n bigint; total numeric; BEGIN
 IF TG_TABLE_NAME='FiatJournal' THEN jid:=NEW.id; ELSE jid:=NEW."journalId"; END IF;
 SELECT COUNT(*),COALESCE(SUM("amountMinor"),0) INTO n,total FROM "FiatPosting" WHERE "journalId"=jid;
 IF n<>2 OR total<>0 THEN RAISE EXCEPTION 'Unbalanced fiat journal'; END IF; RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER fiat_balanced_journal AFTER INSERT ON "FiatJournal" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fiat_check_balanced();
CREATE CONSTRAINT TRIGGER fiat_balanced_postings AFTER INSERT ON "FiatPosting" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fiat_check_balanced();
