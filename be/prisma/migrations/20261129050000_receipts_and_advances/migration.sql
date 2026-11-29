-- AlterTable
ALTER TABLE "PaymentProjection" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'DIRECT';

-- CreateTable
CREATE TABLE "ReceiptUpload" (
    "id" UUID NOT NULL,
    "tripId" UUID NOT NULL,
    "uploaderId" UUID NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" VARCHAR(64) NOT NULL,
    "objectKey" TEXT NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "sessionBinding" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceiptUpload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdvanceMetadata" (
    "id" UUID NOT NULL,
    "tripId" UUID NOT NULL,
    "creatorId" UUID NOT NULL,
    "contractId" VARCHAR(56) NOT NULL,
    "fundId" DECIMAL(20,0) NOT NULL,
    "expenseId" DECIMAL(20,0) NOT NULL,
    "uploadId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdvanceMetadata_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReceiptUpload_objectKey_key" ON "ReceiptUpload"("objectKey");

-- CreateIndex
CREATE INDEX "ReceiptUpload_uploaderId_idx" ON "ReceiptUpload"("uploaderId");

-- CreateIndex
CREATE UNIQUE INDEX "ReceiptUpload_tripId_sha256_key" ON "ReceiptUpload"("tripId", "sha256");

-- CreateIndex
CREATE UNIQUE INDEX "AdvanceMetadata_uploadId_key" ON "AdvanceMetadata"("uploadId");

-- CreateIndex
CREATE INDEX "AdvanceMetadata_contractId_fundId_idx" ON "AdvanceMetadata"("contractId", "fundId");

-- CreateIndex
CREATE UNIQUE INDEX "AdvanceMetadata_tripId_expenseId_key" ON "AdvanceMetadata"("tripId", "expenseId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentProjection_network_contractId_fundId_kind_expenseId_key" ON "PaymentProjection"("network", "contractId", "fundId", "kind", "expenseId");

-- AddForeignKey
ALTER TABLE "ReceiptUpload" ADD CONSTRAINT "ReceiptUpload_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceiptUpload" ADD CONSTRAINT "ReceiptUpload_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvanceMetadata" ADD CONSTRAINT "AdvanceMetadata_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvanceMetadata" ADD CONSTRAINT "AdvanceMetadata_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdvanceMetadata" ADD CONSTRAINT "AdvanceMetadata_uploadId_fkey" FOREIGN KEY ("uploadId") REFERENCES "ReceiptUpload"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
