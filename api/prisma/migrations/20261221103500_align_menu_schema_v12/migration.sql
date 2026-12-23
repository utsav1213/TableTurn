-- Align menu schema with Design Document v1.2, BRD LV/DEL/BRD/2026-144, and Annexure A:
-- 1. Many-to-many DishBase join (R5, D-001, D-003)
-- 2. Per-kitchen base sold-out OutletBaseStatus (R21, D-004)
-- 3. Per-kitchen brand stop-for-the-day OutletBrand (R2)
-- 4. Standardized Packaging catalogue per brand (R4, R17)
-- 5. ThaliRule table for client-specified thali bases (D-003)
-- 6. Tenant-scoped unique keys (R3, A.2) + BasePreparation.normalizedName
-- 7. ON DELETE RESTRICT everywhere (BRD §11.6: nothing is deleted)
-- 8. Existing rupee prices converted to integer paise (* 100)
-- 9. PostgreSQL triggers enforcing veg/non-veg invariant (R6, D-002)

-- CreateTable: OutletBrand
CREATE TABLE "OutletBrand" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "stoppedForDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OutletBrand_pkey" PRIMARY KEY ("id")
);

-- CreateTable: Packaging
CREATE TABLE "Packaging" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Packaging_pkey" PRIMARY KEY ("id")
);

-- CreateTable: OutletBaseStatus
CREATE TABLE "OutletBaseStatus" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "basePrepId" TEXT NOT NULL,
    "soldOut" BOOLEAN NOT NULL DEFAULT false,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changedBy" TEXT,

    CONSTRAINT "OutletBaseStatus_pkey" PRIMARY KEY ("id")
);

-- CreateTable: DishBase
CREATE TABLE "DishBase" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "basePrepId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DishBase_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ThaliRule
CREATE TABLE "ThaliRule" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "thaliName" TEXT NOT NULL,
    "normalizedThaliName" TEXT NOT NULL,
    "basePrepId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ThaliRule_pkey" PRIMARY KEY ("id")
);

-- Add new columns (nullable during backfill)
ALTER TABLE "BasePreparation"
    ADD COLUMN "normalizedName" TEXT,
    ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "MenuItem"
    ADD COLUMN "packagingId" TEXT,
    ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "MenuItemOutlet"
    ADD COLUMN "organizationId" TEXT;

-- Backfill BasePreparation.normalizedName
UPDATE "BasePreparation"
SET "normalizedName" = lower(regexp_replace(trim("name"), '\s+', ' ', 'g'));

ALTER TABLE "BasePreparation"
    ALTER COLUMN "normalizedName" SET NOT NULL;

-- Backfill DishBase from existing MenuItem.basePrepId
INSERT INTO "DishBase" ("id", "organizationId", "menuItemId", "basePrepId", "createdAt")
SELECT
    gen_random_uuid()::text,
    m."organizationId",
    m."id",
    m."basePrepId",
    CURRENT_TIMESTAMP
FROM "MenuItem" m
WHERE m."basePrepId" IS NOT NULL;

-- Backfill Packaging from existing MenuItem.packaging strings
WITH normalized_pkg AS (
    SELECT DISTINCT
        m."organizationId",
        m."brandId",
        CASE
            WHEN lower(trim(m."packaging")) IN ('bowl 750ml', 'bwl750', 'bwl-750') THEN 'BWL-750'
            WHEN lower(trim(m."packaging")) IN ('3 comp tray', 'dd-3cp') THEN 'DD-3CP'
            WHEN lower(trim(m."packaging")) IN ('box', 'ws-box') THEN 'WS-BOX'
            WHEN lower(trim(m."packaging")) IN ('foil+bag', 'ws-foil') THEN 'WS-FOIL'
            ELSE upper(regexp_replace(trim(m."packaging"), '\s+', '-', 'g'))
        END AS code,
        CASE
            WHEN lower(trim(m."packaging")) IN ('bowl 750ml', 'bwl750', 'bwl-750') THEN '750ml Bowl'
            WHEN lower(trim(m."packaging")) IN ('3 comp tray', 'dd-3cp') THEN '3-Compartment Tray'
            WHEN lower(trim(m."packaging")) IN ('box', 'ws-box') THEN 'WrapStreet Box'
            WHEN lower(trim(m."packaging")) IN ('foil+bag', 'ws-foil') THEN 'WrapStreet Foil & Bag'
            ELSE trim(m."packaging")
        END AS name
    FROM "MenuItem" m
    WHERE m."packaging" IS NOT NULL AND trim(m."packaging") <> ''
)
INSERT INTO "Packaging" ("id", "organizationId", "brandId", "code", "name", "isActive", "createdAt", "updatedAt")
SELECT
    gen_random_uuid()::text,
    "organizationId",
    "brandId",
    code,
    name,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM normalized_pkg;

-- Link MenuItem.packagingId to backfilled Packaging rows
UPDATE "MenuItem" m
SET "packagingId" = p."id"
FROM "Packaging" p
WHERE m."packaging" IS NOT NULL
  AND trim(m."packaging") <> ''
  AND p."organizationId" = m."organizationId"
  AND p."brandId" = m."brandId"
  AND p."code" = CASE
      WHEN lower(trim(m."packaging")) IN ('bowl 750ml', 'bwl750', 'bwl-750') THEN 'BWL-750'
      WHEN lower(trim(m."packaging")) IN ('3 comp tray', 'dd-3cp') THEN 'DD-3CP'
      WHEN lower(trim(m."packaging")) IN ('box', 'ws-box') THEN 'WS-BOX'
      WHEN lower(trim(m."packaging")) IN ('foil+bag', 'ws-foil') THEN 'WS-FOIL'
      ELSE upper(regexp_replace(trim(m."packaging"), '\s+', '-', 'g'))
  END;

-- Convert previously stored rupee integers to paise (* 100)
UPDATE "MenuItem"
SET
    "priceOwnSite" = "priceOwnSite" * 100,
    "priceApps" = CASE WHEN "priceApps" IS NOT NULL THEN "priceApps" * 100 ELSE NULL END;

UPDATE "MenuItemOutlet" mio
SET
    "organizationId" = m."organizationId",
    "price" = CASE WHEN mio."price" IS NOT NULL THEN mio."price" * 100 ELSE NULL END
FROM "MenuItem" m
WHERE mio."menuItemId" = m."id";

ALTER TABLE "MenuItemOutlet"
    ALTER COLUMN "organizationId" SET NOT NULL;

-- Drop old foreign keys (to recreate with ON DELETE RESTRICT)
ALTER TABLE "Outlet" DROP CONSTRAINT "Outlet_organizationId_fkey";
ALTER TABLE "Brand" DROP CONSTRAINT "Brand_organizationId_fkey";
ALTER TABLE "Station" DROP CONSTRAINT "Station_organizationId_fkey";
ALTER TABLE "BasePreparation" DROP CONSTRAINT "BasePreparation_organizationId_fkey";
ALTER TABLE "BasePreparation" DROP CONSTRAINT "BasePreparation_stationId_fkey";
ALTER TABLE "MenuItem" DROP CONSTRAINT "MenuItem_organizationId_fkey";
ALTER TABLE "MenuItem" DROP CONSTRAINT "MenuItem_brandId_fkey";
ALTER TABLE "MenuItem" DROP CONSTRAINT "MenuItem_basePrepId_fkey";
ALTER TABLE "MenuItemOutlet" DROP CONSTRAINT "MenuItemOutlet_menuItemId_fkey";
ALTER TABLE "MenuItemOutlet" DROP CONSTRAINT "MenuItemOutlet_outletId_fkey";

-- Drop old global/case-sensitive unique indexes and obsolete index
DROP INDEX "Brand_code_key";
DROP INDEX "BasePreparation_organizationId_name_key";
DROP INDEX "MenuItem_sku_key";
DROP INDEX "MenuItem_basePrepId_idx";

-- Drop legacy single-base and free-text packaging columns
ALTER TABLE "MenuItem"
    DROP COLUMN "basePrepId",
    DROP COLUMN "packaging";

-- CreateIndex: OutletBrand
CREATE INDEX "OutletBrand_organizationId_idx" ON "OutletBrand"("organizationId");
CREATE INDEX "OutletBrand_outletId_stoppedForDate_idx" ON "OutletBrand"("outletId", "stoppedForDate");
CREATE UNIQUE INDEX "OutletBrand_outletId_brandId_key" ON "OutletBrand"("outletId", "brandId");

-- CreateIndex: Packaging
CREATE INDEX "Packaging_organizationId_idx" ON "Packaging"("organizationId");
CREATE INDEX "Packaging_brandId_idx" ON "Packaging"("brandId");
CREATE UNIQUE INDEX "Packaging_organizationId_brandId_code_key" ON "Packaging"("organizationId", "brandId", "code");

-- CreateIndex: Brand (tenant-scoped)
CREATE UNIQUE INDEX "Brand_organizationId_code_key" ON "Brand"("organizationId", "code");

-- CreateIndex: BasePreparation (tenant-scoped normalizedName)
CREATE UNIQUE INDEX "BasePreparation_organizationId_normalizedName_key" ON "BasePreparation"("organizationId", "normalizedName");

-- CreateIndex: OutletBaseStatus
CREATE INDEX "OutletBaseStatus_organizationId_idx" ON "OutletBaseStatus"("organizationId");
CREATE INDEX "OutletBaseStatus_outletId_soldOut_idx" ON "OutletBaseStatus"("outletId", "soldOut");
CREATE INDEX "OutletBaseStatus_basePrepId_idx" ON "OutletBaseStatus"("basePrepId");
CREATE UNIQUE INDEX "OutletBaseStatus_outletId_basePrepId_key" ON "OutletBaseStatus"("outletId", "basePrepId");

-- CreateIndex: MenuItem (tenant + brand + sku)
CREATE INDEX "MenuItem_organizationId_brandId_sku_idx" ON "MenuItem"("organizationId", "brandId", "sku");
CREATE INDEX "MenuItem_packagingId_idx" ON "MenuItem"("packagingId");
CREATE UNIQUE INDEX "MenuItem_organizationId_brandId_sku_key" ON "MenuItem"("organizationId", "brandId", "sku");

-- CreateIndex: DishBase
CREATE INDEX "DishBase_organizationId_idx" ON "DishBase"("organizationId");
CREATE INDEX "DishBase_basePrepId_idx" ON "DishBase"("basePrepId");
CREATE UNIQUE INDEX "DishBase_menuItemId_basePrepId_key" ON "DishBase"("menuItemId", "basePrepId");

-- CreateIndex: ThaliRule
CREATE INDEX "ThaliRule_organizationId_idx" ON "ThaliRule"("organizationId");
CREATE UNIQUE INDEX "ThaliRule_organizationId_normalizedThaliName_basePrepId_key" ON "ThaliRule"("organizationId", "normalizedThaliName", "basePrepId");

-- CreateIndex: MenuItemOutlet
CREATE INDEX "MenuItemOutlet_organizationId_idx" ON "MenuItemOutlet"("organizationId");

-- AddForeignKey (all ON DELETE RESTRICT)
ALTER TABLE "Outlet" ADD CONSTRAINT "Outlet_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Brand" ADD CONSTRAINT "Brand_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletBrand" ADD CONSTRAINT "OutletBrand_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletBrand" ADD CONSTRAINT "OutletBrand_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletBrand" ADD CONSTRAINT "OutletBrand_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Packaging" ADD CONSTRAINT "Packaging_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Packaging" ADD CONSTRAINT "Packaging_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Station" ADD CONSTRAINT "Station_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BasePreparation" ADD CONSTRAINT "BasePreparation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BasePreparation" ADD CONSTRAINT "BasePreparation_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "Station"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletBaseStatus" ADD CONSTRAINT "OutletBaseStatus_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletBaseStatus" ADD CONSTRAINT "OutletBaseStatus_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OutletBaseStatus" ADD CONSTRAINT "OutletBaseStatus_basePrepId_fkey" FOREIGN KEY ("basePrepId") REFERENCES "BasePreparation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_packagingId_fkey" FOREIGN KEY ("packagingId") REFERENCES "Packaging"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DishBase" ADD CONSTRAINT "DishBase_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DishBase" ADD CONSTRAINT "DishBase_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DishBase" ADD CONSTRAINT "DishBase_basePrepId_fkey" FOREIGN KEY ("basePrepId") REFERENCES "BasePreparation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ThaliRule" ADD CONSTRAINT "ThaliRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ThaliRule" ADD CONSTRAINT "ThaliRule_basePrepId_fkey" FOREIGN KEY ("basePrepId") REFERENCES "BasePreparation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MenuItemOutlet" ADD CONSTRAINT "MenuItemOutlet_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MenuItemOutlet" ADD CONSTRAINT "MenuItemOutlet_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MenuItemOutlet" ADD CONSTRAINT "MenuItemOutlet_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Triggers enforcing R6 / D-002: a dish can be veg ONLY if every linked base is veg
CREATE OR REPLACE FUNCTION enforce_menu_item_veg() RETURNS TRIGGER AS $$
BEGIN
    IF NEW."isVeg" = true AND EXISTS (
        SELECT 1
        FROM "DishBase" db
        JOIN "BasePreparation" bp ON bp."id" = db."basePrepId"
        WHERE db."menuItemId" = NEW."id"
          AND bp."isVeg" = false
    ) THEN
        RAISE EXCEPTION 'VEG_RULE_VIOLATION: dish % cannot be marked veg because it uses a non-veg base preparation', NEW."id";
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_enforce_menu_item_veg
AFTER INSERT OR UPDATE OF "isVeg" ON "MenuItem"
FOR EACH ROW
EXECUTE FUNCTION enforce_menu_item_veg();

CREATE OR REPLACE FUNCTION enforce_dish_base_veg() RETURNS TRIGGER AS $$
DECLARE
    dish_is_veg BOOLEAN;
    base_is_veg BOOLEAN;
BEGIN
    SELECT "isVeg" INTO dish_is_veg FROM "MenuItem" WHERE "id" = NEW."menuItemId";
    SELECT "isVeg" INTO base_is_veg FROM "BasePreparation" WHERE "id" = NEW."basePrepId";

    IF dish_is_veg = true AND base_is_veg = false THEN
        RAISE EXCEPTION 'VEG_RULE_VIOLATION: cannot attach non-veg base % to veg dish %', NEW."basePrepId", NEW."menuItemId";
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_enforce_dish_base_veg
AFTER INSERT OR UPDATE ON "DishBase"
FOR EACH ROW
EXECUTE FUNCTION enforce_dish_base_veg();

CREATE OR REPLACE FUNCTION cascade_nonveg_base_to_dishes() RETURNS TRIGGER AS $$
BEGIN
    UPDATE "MenuItem"
    SET "isVeg" = false, "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" IN (
        SELECT "menuItemId" FROM "DishBase" WHERE "basePrepId" = NEW."id"
    )
      AND "isVeg" = true;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_cascade_nonveg_base_to_dishes
AFTER UPDATE OF "isVeg" ON "BasePreparation"
FOR EACH ROW
WHEN (OLD."isVeg" = true AND NEW."isVeg" = false)
EXECUTE FUNCTION cascade_nonveg_base_to_dishes();
