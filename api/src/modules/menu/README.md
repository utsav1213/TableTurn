# Menu Module

Handles brands, packaging codes, canonical cooking stations, shared base preparations, dishes (with M:N `DishBase` links), per-kitchen sold-out status, and per-kitchen brand stop-for-the-day.

## Routes

### Fixed Annexure A.3 routes (mounted in `api/src/app.ts`)
- `GET /api/v1/health` — API + database health check (also available at `/health` for Docker/Render)
- `GET /api/v1/outlets/:outletId/menu` — Public guest / authenticated staff outlet menu (optional `?brand=BO|name|id`)

### Staff menu routes (mounted under `/api/v1/menu`)
Require server-verified auth context (`res.locals.auth.organizationId`). Until `src/modules/auth` is implemented, staff endpoints fail closed with `401 Unauthorized` unless `ALLOW_DEV_TENANT_HEADER=true` is explicitly set (then send `X-Organization-Id`). Query/body `organizationId` is never trusted.

- `GET /items`, `GET /items/:sku` (optional `?brand=`), `POST /items`, `PATCH /items/:menuItemId/live`
- `POST /items/:menuItemId/outlets/:outletId`
- `GET /brands`, `POST /brands`, `POST /outlets/:outletId/brands/:brandId/stop`
- `GET /packaging`, `POST /packaging`
- `GET /stations`, `POST /stations`
- `GET /base-preps`, `POST /base-preps`, `PATCH /base-preps/:basePrepId/veg`
- `POST /outlets/:outletId/base-preps/:basePrepId/sold-out` — returns `appItemsToUpdate` checklist (`R22`)

## Rules Enforced
- **Prices:** integer **paise** (`INR * 100`).
- **Veg check (`R6`, `D-002`):** dish cannot be saved veg if any linked base is non-veg (service + DB triggers). Dishes marked non-veg with all-veg bases must stay `isLive: false` until confirmed.
- **Packaging guard:** dishes without packaging cannot be set `isLive: true`.
- **Station aliases:** normalizes all 17 observed Excel spellings to 7 canonical stations (`CURRY`, `WOK`, `TAWA`, `BIRYANI`, `GRILL`, `FRY`, `COLD`).
- **Prep time:** parses integer, `"12 min"`, `"12m"`, `"15 mins"`, `"H:MM"`, and `"10-12"` (upper bound); enforces `1..120` minutes.
- **Validation & errors:** `zod` validation with proper `400` / `401` / `404` / `409` / `422` HTTP responses.

## Not Yet Implemented (tracked separately)
- `src/modules/auth` (`POST /api/v1/auth/login` and JWT middleware setting `res.locals.auth`)
- `POST /api/v1/imports/menu` (BullMQ bulk Excel import + row report for all 40 dishes / 24 bases + `ThaliRule` application)
- Orders, station tickets, packing, handover, and day reports
