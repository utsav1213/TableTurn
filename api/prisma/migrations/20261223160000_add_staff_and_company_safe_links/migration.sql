-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMINISTRATOR', 'HEAD_CHEF', 'SHIFT_LEAD', 'STATION', 'ORDER_DESK', 'PACKER', 'VIEWER');

-- DropForeignKey
ALTER TABLE "OutletBrand" DROP CONSTRAINT "OutletBrand_outletId_fkey";

-- DropForeignKey
ALTER TABLE "OutletBrand" DROP CONSTRAINT "OutletBrand_brandId_fkey";

-- DropForeignKey
ALTER TABLE "Packaging" DROP CONSTRAINT "Packaging_brandId_fkey";

-- DropForeignKey
ALTER TABLE "BasePreparation" DROP CONSTRAINT "BasePreparation_stationId_fkey";

-- DropForeignKey
ALTER TABLE "OutletBaseStatus" DROP CONSTRAINT "OutletBaseStatus_outletId_fkey";

-- DropForeignKey
ALTER TABLE "OutletBaseStatus" DROP CONSTRAINT "OutletBaseStatus_basePrepId_fkey";

-- DropForeignKey
ALTER TABLE "MenuItem" DROP CONSTRAINT "MenuItem_brandId_fkey";

-- DropForeignKey
ALTER TABLE "MenuItem" DROP CONSTRAINT "MenuItem_packagingId_fkey";

-- DropForeignKey
ALTER TABLE "DishBase" DROP CONSTRAINT "DishBase_menuItemId_fkey";

-- DropForeignKey
ALTER TABLE "DishBase" DROP CONSTRAINT "DishBase_basePrepId_fkey";

-- DropForeignKey
ALTER TABLE "ThaliRule" DROP CONSTRAINT "ThaliRule_basePrepId_fkey";

-- DropForeignKey
ALTER TABLE "MenuItemOutlet" DROP CONSTRAINT "MenuItemOutlet_menuItemId_fkey";

-- DropForeignKey
ALTER TABLE "MenuItemOutlet" DROP CONSTRAINT "MenuItemOutlet_outletId_fkey";

-- DropForeignKey
ALTER TABLE "Order" DROP CONSTRAINT "Order_outletId_fkey";

-- DropForeignKey
ALTER TABLE "Order" DROP CONSTRAINT "Order_brandId_fkey";

-- DropForeignKey
ALTER TABLE "OrderLine" DROP CONSTRAINT "OrderLine_orderId_fkey";

-- DropForeignKey
ALTER TABLE "OrderLine" DROP CONSTRAINT "OrderLine_menuItemId_fkey";

-- DropForeignKey
ALTER TABLE "Ticket" DROP CONSTRAINT "Ticket_outletId_fkey";

-- DropForeignKey
ALTER TABLE "Ticket" DROP CONSTRAINT "Ticket_orderId_fkey";

-- DropForeignKey
ALTER TABLE "Ticket" DROP CONSTRAINT "Ticket_stationId_fkey";

-- DropForeignKey
ALTER TABLE "TicketPart" DROP CONSTRAINT "TicketPart_ticketId_fkey";

-- DropForeignKey
ALTER TABLE "TicketPart" DROP CONSTRAINT "TicketPart_basePrepId_fkey";

-- DropForeignKey
ALTER TABLE "TicketPart" DROP CONSTRAINT "TicketPart_orderLineId_fkey";

-- DropForeignKey
ALTER TABLE "OrderEvent" DROP CONSTRAINT "OrderEvent_orderId_fkey";

-- DropIndex
DROP INDEX "MenuItem_organizationId_brandId_sku_idx";

-- AlterTable
ALTER TABLE "OrderLine" ADD COLUMN "organizationId" TEXT;
UPDATE "OrderLine" c SET "organizationId" = p."organizationId" FROM "Order" p WHERE p."id" = c."orderId";
ALTER TABLE "OrderLine" ALTER COLUMN "organizationId" SET NOT NULL;

-- AlterTable
ALTER TABLE "TicketPart" ADD COLUMN "organizationId" TEXT;
UPDATE "TicketPart" c SET "organizationId" = p."organizationId" FROM "Ticket" p WHERE p."id" = c."ticketId";
ALTER TABLE "TicketPart" ALTER COLUMN "organizationId" SET NOT NULL;

-- AlterTable
ALTER TABLE "OrderEvent" ADD COLUMN "organizationId" TEXT;
UPDATE "OrderEvent" c SET "organizationId" = p."organizationId" FROM "Order" p WHERE p."id" = c."orderId";
ALTER TABLE "OrderEvent" ALTER COLUMN "organizationId" SET NOT NULL;

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "loginId" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "allOutlets" BOOLEAN NOT NULL DEFAULT false,
    "outletId" TEXT,
    "stationId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "loginBlockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefreshSession" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_loginId_key" ON "User"("loginId");

-- CreateIndex
CREATE INDEX "User_organizationId_outletId_idx" ON "User"("organizationId", "outletId");

-- CreateIndex
CREATE UNIQUE INDEX "User_organizationId_id_key" ON "User"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshSession_tokenHash_key" ON "RefreshSession"("tokenHash");

-- CreateIndex
CREATE INDEX "RefreshSession_organizationId_userId_idx" ON "RefreshSession"("organizationId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Outlet_organizationId_id_key" ON "Outlet"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_organizationId_id_key" ON "Brand"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Packaging_organizationId_brandId_id_key" ON "Packaging"("organizationId", "brandId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Station_organizationId_id_key" ON "Station"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "BasePreparation_organizationId_id_key" ON "BasePreparation"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "MenuItem_organizationId_id_key" ON "MenuItem"("organizationId", "id");

-- CreateIndex
CREATE INDEX "Order_outletId_placedAt_idx" ON "Order"("outletId", "placedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Order_organizationId_id_key" ON "Order"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Order_organizationId_outletId_id_key" ON "Order"("organizationId", "outletId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "OrderLine_organizationId_id_key" ON "OrderLine"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_organizationId_id_key" ON "Ticket"("organizationId", "id");

-- These columns held free text from testing. There were no staff records before this
-- migration, so the text cannot be matched to a real person.
UPDATE "OutletBaseStatus" SET "changedBy" = NULL WHERE "changedBy" IS NOT NULL;
UPDATE "Ticket" SET "readyBy" = NULL WHERE "readyBy" IS NOT NULL;
UPDATE "OrderEvent" SET "by" = NULL WHERE "by" IS NOT NULL;

-- AddForeignKey
ALTER TABLE "OutletBrand" ADD CONSTRAINT "OutletBrand_organizationId_outletId_fkey" FOREIGN KEY ("organizationId", "outletId") REFERENCES "Outlet"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutletBrand" ADD CONSTRAINT "OutletBrand_organizationId_brandId_fkey" FOREIGN KEY ("organizationId", "brandId") REFERENCES "Brand"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Packaging" ADD CONSTRAINT "Packaging_organizationId_brandId_fkey" FOREIGN KEY ("organizationId", "brandId") REFERENCES "Brand"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BasePreparation" ADD CONSTRAINT "BasePreparation_organizationId_stationId_fkey" FOREIGN KEY ("organizationId", "stationId") REFERENCES "Station"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutletBaseStatus" ADD CONSTRAINT "OutletBaseStatus_organizationId_changedBy_fkey" FOREIGN KEY ("organizationId", "changedBy") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutletBaseStatus" ADD CONSTRAINT "OutletBaseStatus_organizationId_outletId_fkey" FOREIGN KEY ("organizationId", "outletId") REFERENCES "Outlet"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OutletBaseStatus" ADD CONSTRAINT "OutletBaseStatus_organizationId_basePrepId_fkey" FOREIGN KEY ("organizationId", "basePrepId") REFERENCES "BasePreparation"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_organizationId_brandId_fkey" FOREIGN KEY ("organizationId", "brandId") REFERENCES "Brand"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_organizationId_brandId_packagingId_fkey" FOREIGN KEY ("organizationId", "brandId", "packagingId") REFERENCES "Packaging"("organizationId", "brandId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DishBase" ADD CONSTRAINT "DishBase_organizationId_menuItemId_fkey" FOREIGN KEY ("organizationId", "menuItemId") REFERENCES "MenuItem"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DishBase" ADD CONSTRAINT "DishBase_organizationId_basePrepId_fkey" FOREIGN KEY ("organizationId", "basePrepId") REFERENCES "BasePreparation"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ThaliRule" ADD CONSTRAINT "ThaliRule_organizationId_basePrepId_fkey" FOREIGN KEY ("organizationId", "basePrepId") REFERENCES "BasePreparation"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItemOutlet" ADD CONSTRAINT "MenuItemOutlet_organizationId_menuItemId_fkey" FOREIGN KEY ("organizationId", "menuItemId") REFERENCES "MenuItem"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MenuItemOutlet" ADD CONSTRAINT "MenuItemOutlet_organizationId_outletId_fkey" FOREIGN KEY ("organizationId", "outletId") REFERENCES "Outlet"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_organizationId_outletId_fkey" FOREIGN KEY ("organizationId", "outletId") REFERENCES "Outlet"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_organizationId_brandId_fkey" FOREIGN KEY ("organizationId", "brandId") REFERENCES "Brand"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_organizationId_orderId_fkey" FOREIGN KEY ("organizationId", "orderId") REFERENCES "Order"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_organizationId_menuItemId_fkey" FOREIGN KEY ("organizationId", "menuItemId") REFERENCES "MenuItem"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_organizationId_readyBy_fkey" FOREIGN KEY ("organizationId", "readyBy") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_organizationId_outletId_fkey" FOREIGN KEY ("organizationId", "outletId") REFERENCES "Outlet"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_organizationId_outletId_orderId_fkey" FOREIGN KEY ("organizationId", "outletId", "orderId") REFERENCES "Order"("organizationId", "outletId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_organizationId_stationId_fkey" FOREIGN KEY ("organizationId", "stationId") REFERENCES "Station"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketPart" ADD CONSTRAINT "TicketPart_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketPart" ADD CONSTRAINT "TicketPart_organizationId_ticketId_fkey" FOREIGN KEY ("organizationId", "ticketId") REFERENCES "Ticket"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketPart" ADD CONSTRAINT "TicketPart_organizationId_basePrepId_fkey" FOREIGN KEY ("organizationId", "basePrepId") REFERENCES "BasePreparation"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketPart" ADD CONSTRAINT "TicketPart_organizationId_orderLineId_fkey" FOREIGN KEY ("organizationId", "orderLineId") REFERENCES "OrderLine"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_organizationId_by_fkey" FOREIGN KEY ("organizationId", "by") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_organizationId_orderId_fkey" FOREIGN KEY ("organizationId", "orderId") REFERENCES "Order"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_outletId_fkey" FOREIGN KEY ("organizationId", "outletId") REFERENCES "Outlet"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_stationId_fkey" FOREIGN KEY ("organizationId", "stationId") REFERENCES "Station"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshSession" ADD CONSTRAINT "RefreshSession_organizationId_userId_fkey" FOREIGN KEY ("organizationId", "userId") REFERENCES "User"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules added by hand, because Prisma cannot express them.

-- D-008: only Administrator, Head Chef and Viewer may cover every kitchen. (Whether Accounts
-- actually gets both kitchens is still open, so Viewer is allowed either way.)
ALTER TABLE "User" ADD CONSTRAINT "User_kitchen_check" CHECK (
  "allOutlets" = ("outletId" IS NULL)
  AND ("role" IN ('ADMINISTRATOR', 'HEAD_CHEF', 'VIEWER') OR NOT "allOutlets")
);
ALTER TABLE "User" ADD CONSTRAINT "User_station_check" CHECK (("role" = 'STATION') = ("stationId" IS NOT NULL));
ALTER TABLE "User" ADD CONSTRAINT "User_loginId_check" CHECK ("loginId" <> '' AND "loginId" = lower(btrim("loginId")));

-- R4, R7 and Design §4.3: sensible prices and times, and no sale without packaging
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_prices_check" CHECK ("priceOwnSite" >= 0 AND "priceApps" >= 0);
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_prepTime_check" CHECK ("prepTime" BETWEEN 1 AND 120);
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_live_check" CHECK (NOT "isLive" OR "packagingId" IS NOT NULL);
ALTER TABLE "MenuItemOutlet" ADD CONSTRAINT "MenuItemOutlet_price_check" CHECK ("price" >= 0);

-- R9, R10: app orders always have an app name and number, others never do. One spelling only,
-- so "sw-88213" cannot slip past "SW-88213".
ALTER TABLE "Order" ADD CONSTRAINT "Order_app_check" CHECK (
  ("source" = 'APP' AND "appName" IS NOT NULL AND "appOrderNo" IS NOT NULL)
  OR ("source" <> 'APP' AND "appName" IS NULL AND "appOrderNo" IS NULL)
);
ALTER TABLE "Order" ADD CONSTRAINT "Order_app_spelling_check" CHECK (
  "appName" ~ '^[A-Z0-9_]+$' AND "appOrderNo" <> '' AND "appOrderNo" = upper(btrim("appOrderNo"))
);
ALTER TABLE "Order" ADD CONSTRAINT "Order_total_check" CHECK ("total" >= 0);
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_ready_check" CHECK (("status" = 'READY') = ("readyAt" IS NOT NULL));
ALTER TABLE "TicketPart" ADD CONSTRAINT "TicketPart_quantity_check" CHECK ("quantity" > 0);
