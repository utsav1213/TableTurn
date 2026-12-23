# Menu Backend — Quick Start Guide

Default API port: **`4000`**. Prices are stored as integer **paise** (`INR * 100`, e.g., `26900` = ₹269).

## 1. Start PostgreSQL & Redis
```bash
docker compose up -d postgres redis
```

## 2. Migrate, Generate Client & Seed
```bash
cd api
npm install
npx prisma migrate deploy --config prisma7.config.ts
npx prisma generate --config prisma7.config.ts
npm run seed:menu
```

This seeds Bowlful Kitchens (`bowlful-org-id`), 2 outlets (`hsr-outlet-id`, `whitefield-outlet-id`), 3 brands, 7 canonical stations, 7 packaging codes, 24 base preparations, and 3 sample dishes (`BO105`, `WR124`, `DE132` — `DE132` stays off sale pending veg/packaging confirmation).

## 3. Run API & Tests
```bash
ALLOW_DEV_TENANT_HEADER=true npm run dev   # dev only; without this flag, staff routes return 401
npm run typecheck
npm test
npm run build
```

## 4. Verify Endpoints
```bash
# Public health check (Annexure A.3)
curl http://localhost:4000/api/v1/health

# Public guest outlet menu (Annexure A.3) — optional ?brand=BO
curl "http://localhost:4000/api/v1/outlets/hsr-outlet-id/menu?brand=BO"

# Staff menu list (requires auth context; dev header shown below)
curl -H "X-Organization-Id: bowlful-org-id" http://localhost:4000/api/v1/menu/items
```

See [src/modules/menu/README.md](./src/modules/menu/README.md), [src/modules/menu/DATA_MODEL.md](./src/modules/menu/DATA_MODEL.md), and [test-menu-api.http](./test-menu-api.http) for full details.
