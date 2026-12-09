-- AlterTable
ALTER TABLE "FxQuote" ADD COLUMN     "consumedRampId" UUID;

-- CreateTable
CREATE TABLE "ReserveState" (
    "id" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "generation" INTEGER NOT NULL DEFAULT 0,
    "observedLedger" BIGINT NOT NULL DEFAULT 0,
    "spendableAtomic" DECIMAL(39,0) NOT NULL DEFAULT 0,
    "observedAt" TIMESTAMP(3),
    "outgoingLedger" BIGINT NOT NULL DEFAULT 0,
    "workerAt" TIMESTAMP(3),

    CONSTRAINT "ReserveState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RampOperation" (
    "id" UUID NOT NULL,
    "ownerUserId" UUID NOT NULL,
    "clientRequestId" UUID NOT NULL,
    "payloadHash" VARCHAR(64) NOT NULL,
    "quoteId" UUID NOT NULL,
    "snapshot" JSONB NOT NULL,
    "reserveAddress" TEXT NOT NULL,
    "direction" TEXT NOT NULL DEFAULT 'DEPOSIT',
    "channel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AWAITING_OPERATOR',
    "version" INTEGER NOT NULL DEFAULT 0,
    "fiatHoldId" UUID NOT NULL,
    "errorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RampOperation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReserveReservation" (
    "rampId" UUID NOT NULL,
    "amountAtomic" DECIMAL(39,0) NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "ReserveReservation_pkey" PRIMARY KEY ("rampId")
);

-- CreateTable
CREATE TABLE "RampTransferAttempt" (
    "id" UUID NOT NULL,
    "rampId" UUID NOT NULL,
    "source" TEXT NOT NULL,
    "txHash" VARCHAR(64) NOT NULL,
    "expected" JSONB NOT NULL,
    "unsignedXdr" TEXT NOT NULL,
    "signedXdr" TEXT,
    "state" TEXT NOT NULL DEFAULT 'PREPARED',
    "proofDigest" TEXT,
    "ledger" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RampTransferAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RampOperation_quoteId_key" ON "RampOperation"("quoteId");

-- CreateIndex
CREATE UNIQUE INDEX "RampOperation_fiatHoldId_key" ON "RampOperation"("fiatHoldId");

-- CreateIndex
CREATE INDEX "RampOperation_ownerUserId_createdAt_idx" ON "RampOperation"("ownerUserId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RampOperation_ownerUserId_clientRequestId_key" ON "RampOperation"("ownerUserId", "clientRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "RampTransferAttempt_rampId_key" ON "RampTransferAttempt"("rampId");

-- CreateIndex
CREATE UNIQUE INDEX "RampTransferAttempt_txHash_key" ON "RampTransferAttempt"("txHash");

-- CreateIndex
CREATE UNIQUE INDEX "FxQuote_consumedRampId_key" ON "FxQuote"("consumedRampId");

-- AddForeignKey
ALTER TABLE "ReserveReservation" ADD CONSTRAINT "ReserveReservation_rampId_fkey" FOREIGN KEY ("rampId") REFERENCES "RampOperation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RampTransferAttempt" ADD CONSTRAINT "RampTransferAttempt_rampId_fkey" FOREIGN KEY ("rampId") REFERENCES "RampOperation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "RampOperation" ADD CONSTRAINT ramp_owner FOREIGN KEY ("ownerUserId") REFERENCES "User"(id) ON DELETE RESTRICT, ADD CONSTRAINT ramp_quote FOREIGN KEY ("quoteId") REFERENCES "FxQuote"(id) ON DELETE RESTRICT, ADD CONSTRAINT ramp_hold FOREIGN KEY ("fiatHoldId") REFERENCES "FiatHold"(id) ON DELETE RESTRICT, ADD CONSTRAINT ramp_deposit_only CHECK (direction='DEPOSIT' AND channel IN ('BANK','MONEYGRAM') AND status IN ('AWAITING_OPERATOR','PROCESSING','USDC_PENDING','USDC_UNKNOWN','COMPLETED','FAILED','CANCELLED'));
ALTER TABLE "ReserveReservation" ADD CONSTRAINT reserve_amount CHECK ("amountAtomic">0 AND "amountAtomic"<=50000000 AND MOD("amountAtomic",100000)=0 AND state IN ('ACTIVE','RELEASED','SPENT'));
CREATE UNIQUE INDEX reserve_one_source_attempt ON "RampTransferAttempt"(source) WHERE state IN ('PREPARED','SEALED','PENDING','UNKNOWN');
CREATE OR REPLACE FUNCTION "fx_quote_immutable"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF (to_jsonb(NEW) - 'consumedBindingKey' - 'consumedRampId') IS DISTINCT FROM (to_jsonb(OLD) - 'consumedBindingKey' - 'consumedRampId') OR (OLD."consumedBindingKey" IS NOT NULL AND NEW."consumedBindingKey" IS DISTINCT FROM OLD."consumedBindingKey") OR (OLD."consumedRampId" IS NOT NULL AND NEW."consumedRampId" IS DISTINCT FROM OLD."consumedRampId") OR (NEW."consumedBindingKey" IS NOT NULL AND NEW."consumedRampId" IS NOT NULL) THEN RAISE EXCEPTION 'FX quote snapshots are immutable'; END IF; RETURN NEW; END $$;
ALTER TABLE "FxQuote" ADD CONSTRAINT quote_one_consumption CHECK ("consumedBindingKey" IS NULL OR "consumedRampId" IS NULL);
