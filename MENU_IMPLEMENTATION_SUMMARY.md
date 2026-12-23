# Menu Loading Backend Implementation Summary

## Status: Schema & Menu API Fixed (Auth & BullMQ Import Pending)

### What Is Implemented
1. **Prisma Schema (`api/prisma/schema.prisma`) & Migration (`20261221103500_align_menu_schema_v12`)**
   - Multi-tenant keys on `Brand`, `Station`, `BasePreparation` (`normalizedName`), `Packaging`, and `MenuItem` (`(organizationId, brandId, sku)`).
   - Many-to-many `DishBase` join table (`R5`, `D-001`, `D-003`).
   - Per-kitchen `OutletBaseStatus` (`R21`, `D-004`) and `OutletBrand.stoppedForDate` (`R2`).
   - `Packaging` catalogue per brand and `ThaliRule` table.
   - `onDelete: Restrict` across every foreign key (BRD §11.6).
   - Existing rupee prices converted to integer **paise** (`× 100`).
   - PostgreSQL triggers enforcing `R6` / `D-002` (dish cannot be veg with any non-veg base; flipping a base to non-veg cascades to linked dishes).

2. **Menu Module (`api/src/modules/menu/`)**
   - `menu.normalizers.ts`: maps all 17 Excel station spellings to 7 canonical stations, parses prep time (`1..120`, `H:MM`, ranges), strict veg parsing, packaging aliases, SKU normalization, `rupeesToPaise`, and IST date helpers.
   - `menu.validation.ts`: `zod` v4 schemas for all mutating endpoints.
   - `menu.errors.ts`: clean HTTP error mapping (`400`, `401`, `404`, `409`, `422`).
   - `menu.service.ts`: strict `organizationId` scoping on every query, M:N base prep checks, `R6` veg rule enforcement, packaging/veg off-sale guards, per-kitchen sold-out returning `appItemsToUpdate` (`R22`), brand stop-for-day, and `?brand=` filtering.
   - `menu.controller.ts` & `api/src/app.ts`:
     - `GET /api/v1/health` (plus `/health` for Docker/Render)
     - `GET /api/v1/outlets/:outletId/menu` (Annexure A.3, public guest view)
     - `/api/v1/menu/*` (fails closed with `401` without auth context; optional `ALLOW_DEV_TENANT_HEADER=true` for local dev only)

3. **Idempotent Seed (`api/src/scripts/seed-menu.ts`)**
   - Uses `menu.normalizers.ts`, integer paise (`26900`, `28200`, `20900`, `21900`, `17900`, `18800`), `Packaging`, and `DishBase`.
   - Keeps `DE132` (`Rajma Chawal Dabba`) off sale (`isLive: false`) with its veg/packaging conflict logged.

4. **Tests (`api/test/`)**
   - `menu-normalizers.test.ts` (unit tests for Excel edge cases)
   - `tenant-isolation.test.ts` (integration tests for multi-tenancy, DB veg triggers, per-kitchen sold-out, brand stop-for-day, duplicate SKU scoping, HTTP status codes)

### Still Pending (Not Claimed Complete)
- `src/modules/auth` (`POST /api/v1/auth/login` + signed-token middleware setting `res.locals.auth`)
- `POST /api/v1/imports/menu` (BullMQ bulk Excel loader + row report + `ThaliRule` expansion)
- Orders, kitchen tickets, packing, handover, and day report modules
- Client confirmation of provisional brand colours, packaging aliases, `Kadai masala` / `Thai green curry` veg flags, and full 40-dish trial-run report (`D-009`)

### Run Locally
```bash
cd api
npx prisma migrate deploy --config prisma7.config.ts
npm run seed:menu
npm run typecheck && npm test && npm run build
ALLOW_DEV_TENANT_HEADER=true npm run dev   # http://localhost:4000
```
