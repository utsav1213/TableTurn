-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH_ON_DELIVERY', 'UPI_ON_DELIVERY', 'PAID_IN_APP');

-- CreateEnum
CREATE TYPE "CancelReason" AS ENUM ('GUEST', 'APP', 'ITEM_SOLD_OUT', 'KITCHEN_DELAY', 'OTHER');

-- CreateEnum
CREATE TYPE "ImportMode" AS ENUM ('TRIAL', 'REAL');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('QUEUED', 'RUNNING', 'DONE', 'FAILED');

-- CreateEnum
CREATE TYPE "ImportSheet" AS ENUM ('ALL_BRANDS', 'BASE_PREPS');

-- CreateEnum
CREATE TYPE "ImportOutcome" AS ENUM ('LOADED', 'LOADED_WITH_FIXES', 'LOADED_OFF_SALE', 'HELD', 'NOT_IN_FILE');

-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN     "reheatAfterMinutes" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "shiftLeadAlertAfterMinutes" INTEGER NOT NULL DEFAULT 30;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cancelNote" TEXT,
ADD COLUMN     "cancelReason" "CancelReason",
ADD COLUMN     "paymentMethod" "PaymentMethod";

-- CreateTable
CREATE TABLE "PackedItem" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderLineId" TEXT NOT NULL,
    "unitNumber" INTEGER NOT NULL,
    "scannedBy" TEXT NOT NULL,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PackedItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Handover" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "readyAt" TIMESTAMP(3) NOT NULL,
    "reheatPromptedAt" TIMESTAMP(3),
    "shiftLeadAlertedAt" TIMESTAMP(3),
    "handedOverAt" TIMESTAMP(3),
    "wrongAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMP(3),

    CONSTRAINT "Handover_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HandoverAttempt" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "handoverId" TEXT NOT NULL,
    "matched" BOOLEAN NOT NULL,
    "enteredBy" TEXT NOT NULL,
    "enteredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HandoverAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportRun" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "mode" "ImportMode" NOT NULL,
    "status" "ImportStatus" NOT NULL DEFAULT 'QUEUED',
    "fileName" TEXT NOT NULL,
    "fileSha256" TEXT NOT NULL,
    "counts" JSONB,
    "error" TEXT,
    "startedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "ImportRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportRow" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "sheet" "ImportSheet" NOT NULL,
    "rowNumber" INTEGER,
    "key" TEXT NOT NULL,
    "outcome" "ImportOutcome" NOT NULL,
    "unchanged" BOOLEAN NOT NULL DEFAULT false,
    "original" JSONB,
    "fixesApplied" TEXT[],
    "reason" TEXT,
    "decisionNeededFrom" TEXT,

    CONSTRAINT "ImportRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "recordType" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "details" JSONB,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PackedItem_orderLineId_unitNumber_key" ON "PackedItem"("orderLineId", "unitNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Handover_organizationId_orderId_key" ON "Handover"("organizationId", "orderId");

-- CreateIndex
CREATE UNIQUE INDEX "Handover_organizationId_id_key" ON "Handover"("organizationId", "id");

-- CreateIndex
CREATE INDEX "HandoverAttempt_handoverId_enteredAt_idx" ON "HandoverAttempt"("handoverId", "enteredAt");

-- CreateIndex
CREATE INDEX "ImportRun_organizationId_createdAt_idx" ON "ImportRun"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ImportRun_organizationId_id_key" ON "ImportRun"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ImportRow_runId_sheet_rowNumber_key" ON "ImportRow"("runId", "sheet", "rowNumber");

-- CreateIndex
CREATE INDEX "AuditLog_organizationId_at_idx" ON "AuditLog"("organizationId", "at");

-- CreateIndex
CREATE INDEX "AuditLog_organizationId_recordType_recordId_idx" ON "AuditLog"("organizationId", "recordType", "recordId");

-- AddForeignKey
ALTER TABLE "PackedItem" ADD CONSTRAINT "PackedItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackedItem" ADD CONSTRAINT "PackedItem_organizationId_orderLineId_fkey" FOREIGN KEY ("organizationId", "orderLineId") REFERENCES "OrderLine"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackedItem" ADD CONSTRAINT "PackedItem_organizationId_scannedBy_fkey" FOREIGN KEY ("organizationId", "scannedBy") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handover" ADD CONSTRAINT "Handover_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handover" ADD CONSTRAINT "Handover_organizationId_orderId_fkey" FOREIGN KEY ("organizationId", "orderId") REFERENCES "Order"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HandoverAttempt" ADD CONSTRAINT "HandoverAttempt_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HandoverAttempt" ADD CONSTRAINT "HandoverAttempt_organizationId_handoverId_fkey" FOREIGN KEY ("organizationId", "handoverId") REFERENCES "Handover"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HandoverAttempt" ADD CONSTRAINT "HandoverAttempt_organizationId_enteredBy_fkey" FOREIGN KEY ("organizationId", "enteredBy") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRun" ADD CONSTRAINT "ImportRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRun" ADD CONSTRAINT "ImportRun_organizationId_startedBy_fkey" FOREIGN KEY ("organizationId", "startedBy") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRow" ADD CONSTRAINT "ImportRow_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRow" ADD CONSTRAINT "ImportRow_organizationId_runId_fkey" FOREIGN KEY ("organizationId", "runId") REFERENCES "ImportRun"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_userId_fkey" FOREIGN KEY ("organizationId", "userId") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules added by hand, because Prisma cannot express them.

-- BRD §11.5: a cancelled order always has a reason, and OTHER has a note
ALTER TABLE "Order" ADD CONSTRAINT "Order_cancel_check" CHECK (
  ("status" = 'CANCELLED') = ("cancelReason" IS NOT NULL)
  AND ("cancelReason" IS DISTINCT FROM 'OTHER' OR btrim(coalesce("cancelNote", '')) <> '')
);
ALTER TABLE "Outlet" ADD CONSTRAINT "Outlet_late_rider_check" CHECK (
  "reheatAfterMinutes" > 0 AND "shiftLeadAlertAfterMinutes" > "reheatAfterMinutes"
);
ALTER TABLE "PackedItem" ADD CONSTRAINT "PackedItem_unitNumber_check" CHECK ("unitNumber" > 0);

-- R19: three wrong codes always mean locked, and a locked order is never handed over
ALTER TABLE "Handover" ADD CONSTRAINT "Handover_lock_check" CHECK (
  "wrongAttempts" BETWEEN 0 AND 3
  AND ("wrongAttempts" = 3) = ("lockedAt" IS NOT NULL)
  AND ("lockedAt" IS NULL OR "handedOverAt" IS NULL)
);

-- Design §4.6: one active import per company
CREATE UNIQUE INDEX "ImportRun_one_active_key" ON "ImportRun"("organizationId") WHERE "status" IN ('QUEUED', 'RUNNING');
ALTER TABLE "ImportRow" ADD CONSTRAINT "ImportRow_rowNumber_check" CHECK (("outcome" = 'NOT_IN_FILE') = ("rowNumber" IS NULL));
