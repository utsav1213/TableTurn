-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('ADMINISTRATOR', 'HEAD_CHEF', 'SHIFT_LEAD', 'STATION', 'ORDER_DESK', 'PACKER', 'VIEWER');

-- CreateTable
CREATE TABLE "Outlet" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Outlet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Station" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "outletId" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Station_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "loginId" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "StaffRole" NOT NULL,
    "outletId" TEXT,
    "allOutlets" BOOLEAN NOT NULL DEFAULT false,
    "stationId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Outlet_companyId_id_key" ON "Outlet"("companyId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Outlet_companyId_name_key" ON "Outlet"("companyId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Station_companyId_outletId_id_key" ON "Station"("companyId", "outletId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Station_companyId_outletId_name_key" ON "Station"("companyId", "outletId", "name");

-- CreateIndex
CREATE INDEX "User_companyId_outletId_idx" ON "User"("companyId", "outletId");

-- CreateIndex
CREATE INDEX "User_companyId_stationId_idx" ON "User"("companyId", "stationId");

-- CreateIndex
CREATE UNIQUE INDEX "User_companyId_loginId_key" ON "User"("companyId", "loginId");

-- AddForeignKey
ALTER TABLE "Outlet" ADD CONSTRAINT "Outlet_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Station" ADD CONSTRAINT "Station_companyId_outletId_fkey" FOREIGN KEY ("companyId", "outletId") REFERENCES "Outlet"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_companyId_outletId_fkey" FOREIGN KEY ("companyId", "outletId") REFERENCES "Outlet"("companyId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_companyId_outletId_stationId_fkey" FOREIGN KEY ("companyId", "outletId", "stationId") REFERENCES "Station"("companyId", "outletId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
