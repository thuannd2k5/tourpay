CREATE TABLE "FxBinding" (
 "id" UUID PRIMARY KEY,"ownerUserId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "quoteId" UUID NOT NULL UNIQUE REFERENCES "FxQuote"("id") ON DELETE RESTRICT,
 "digest" VARCHAR(64) NOT NULL UNIQUE,"scopeKey" VARCHAR(64) NOT NULL,
 "scope" JSONB NOT NULL,"snapshot" JSONB NOT NULL,"boundAction" JSONB NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL,"acceptedClientRequestId" UUID UNIQUE,"acceptedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK (("acceptedClientRequestId" IS NULL) = ("acceptedAt" IS NULL))
);
CREATE INDEX "FxBinding_scopeKey_idx" ON "FxBinding"("scopeKey");
CREATE FUNCTION "fx_binding_immutable"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (to_jsonb(NEW) - ARRAY['acceptedAt','acceptedClientRequestId']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['acceptedAt','acceptedClientRequestId']) OR (OLD."acceptedClientRequestId" IS NOT NULL AND (NEW."acceptedClientRequestId" IS DISTINCT FROM OLD."acceptedClientRequestId" OR NEW."acceptedAt" IS DISTINCT FROM OLD."acceptedAt")) THEN
 RAISE EXCEPTION 'FX bindings are immutable'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "FxBinding_immutable" BEFORE UPDATE ON "FxBinding" FOR EACH ROW EXECUTE FUNCTION "fx_binding_immutable"();
