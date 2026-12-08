CREATE TABLE "FxRatePolicy" (
 "id" UUID PRIMARY KEY, "revision" VARCHAR(80) NOT NULL UNIQUE,
 "rates" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "FxQuote" (
 "id" UUID PRIMARY KEY, "ownerUserId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "clientRequestId" UUID NOT NULL, "payloadHash" VARCHAR(64) NOT NULL,
 "purpose" VARCHAR(16) NOT NULL CHECK ("purpose" IN ('SPEND','DEPOSIT','WITHDRAW')),
 "currency" VARCHAR(3) NOT NULL CHECK ("currency" IN ('VND','THB')),
 "network" TEXT NOT NULL DEFAULT 'testnet' CHECK ("network" = 'testnet'),
 "asset" TEXT NOT NULL DEFAULT 'USDC' CHECK ("asset" = 'USDC'),
 "localMinor" DECIMAL(20,0) NOT NULL CHECK ("localMinor" > 0 AND "localMinor" <= 9223372036854775807),
 "usdcAtomic" DECIMAL(39,0) NOT NULL CHECK ("usdcAtomic" > 0 AND "usdcAtomic" <= 9223372036854700000 AND MOD("usdcAtomic",100000)=0),
 "rounding" VARCHAR(32) NOT NULL CHECK ("rounding" IN ('UP_USDC_CENT','DOWN_USDC_CENT','DOWN_LOCAL_MINOR')),
 "policyId" UUID NOT NULL REFERENCES "FxRatePolicy"("id") ON DELETE RESTRICT,
 "consumedBindingKey" UUID UNIQUE, "expiresAt" TIMESTAMP(3) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("ownerUserId","clientRequestId")
);
CREATE INDEX "FxQuote_ownerUserId_createdAt_idx" ON "FxQuote"("ownerUserId","createdAt");
CREATE FUNCTION "fx_policy_immutable"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'FX rate policies are immutable'; END; $$;
CREATE TRIGGER "FxRatePolicy_immutable" BEFORE UPDATE OR DELETE ON "FxRatePolicy" FOR EACH ROW EXECUTE FUNCTION "fx_policy_immutable"();
CREATE FUNCTION "fx_quote_immutable"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (to_jsonb(NEW) - 'consumedBindingKey') IS DISTINCT FROM (to_jsonb(OLD) - 'consumedBindingKey') OR (OLD."consumedBindingKey" IS NOT NULL AND NEW."consumedBindingKey" IS DISTINCT FROM OLD."consumedBindingKey") THEN
  RAISE EXCEPTION 'FX quote snapshots are immutable';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "FxQuote_immutable" BEFORE UPDATE ON "FxQuote" FOR EACH ROW EXECUTE FUNCTION "fx_quote_immutable"();
