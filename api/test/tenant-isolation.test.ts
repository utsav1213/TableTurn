import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/prisma";

test("prevents cross-company data relationships", async (t) => {
  t.after(async () => {
    await prisma.$disconnect();
  });

  const suffix = randomUUID();
  const companyIds: string[] = [];

  try {
    // Create two separate companies
    const companyA = await prisma.company.create({
      data: { name: `Company A ${suffix}` },
    });
    companyIds.push(companyA.id);

    const companyB = await prisma.company.create({
      data: { name: `Company B ${suffix}` },
    });
    companyIds.push(companyB.id);

    // Create one outlet for each company
    const outletA = await prisma.outlet.create({
      data: { companyId: companyA.id, name: `Outlet A ${suffix}` },
    });

    const outletB = await prisma.outlet.create({
      data: { companyId: companyB.id, name: `Outlet B ${suffix}` },
    });

    // Create valid stations
    const stationA = await prisma.station.create({
      data: {
        companyId: companyA.id,
        outletId: outletA.id,
        name: `Station A ${suffix}`,
      },
    });

    const stationB = await prisma.station.create({
      data: {
        companyId: companyB.id,
        outletId: outletB.id,
        name: `Station B ${suffix}`,
      },
    });

    // Valid staff assignment must succeed
    await prisma.staff.create({
      data: {
        companyId: companyA.id,
        name: "Test Staff",
        loginId: `test-${suffix}`,
        passwordHash: "test-only-hash",
        role: "VIEWER",
        outletId: outletA.id,
        stationId: stationA.id,
      },
    });

    // Company A must not use Company B's outlet
    await assert.rejects(
      prisma.staff.create({
        data: {
          companyId: companyA.id,
          name: "Invalid Staff",
          loginId: `invalid-${suffix}`,
          passwordHash: "test-only-hash",
          role: "VIEWER",
          outletId: outletB.id,
        },
      })
    );

    // Company A must not use Company B's station
    await assert.rejects(
      prisma.staff.create({
        data: {
          companyId: companyA.id,
          name: "Invalid Station Staff",
          loginId: `invalid-station-${suffix}`,
          passwordHash: "test-only-hash",
          role: "VIEWER",
          outletId: outletA.id,
          stationId: stationB.id,
        },
      })
    );
  } finally {
    // Remove only test records
    if (companyIds.length > 0) {
      await prisma.staff.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.station.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.outlet.deleteMany({
        where: { companyId: { in: companyIds } },
      });

      await prisma.company.deleteMany({
        where: { id: { in: companyIds } },
      });
    }
  }
});