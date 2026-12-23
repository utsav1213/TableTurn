# Guest ordering pilot — integration notes

Draft PR #3 targets the guest flow in PR #4, feature/menu-loading, per docs/API_CONTRACT.md v0.1.
The branches both change web/src/App.tsx and web/vite.config.ts. Preserve the staff menu sample screen separately when combining them. Do not expose staff-only data on the guest page.

## Local setup

Use Node 24. In web run npm ci, then npm run dev. With no outlet configured, select Try sample menu. The sample flow cannot submit orders.
To exercise the API with the local first-slice seed from PR #4, set these in web/.env.local and restart Vite:

```dotenv
VITE_PILOT_OUTLET_ID=hsr-outlet-id
VITE_PILOT_BRAND_CODE=BO
VITE_API_BASE_URL=/api/v1
```

Vite proxies /api/v1 to localhost:4000. Use a separate checkout for the PR #4 backend with a test database and its seed:slice fixture. Do not use production data or put secrets in VITE variables.

## Guest API

1. GET /api/v1/outlets/{outletId}/menu?brand=BO returns 200 with success, count and data[]. Each row needs id, sku, name, brand (id, name, code), price in whole paise and isVeg. Additional fields are ignored. No dishes is a valid result.
2. POST /api/v1/orders uses the IDs returned by the menu. Example request with synthetic IDs:

```json
{"outletId":"hsr-outlet-id","brandId":"brand-bo","source":"WEBSITE","lines":[{"dishId":"dish-111","quantity":2}]}
```

The server calculates prices, total and promised time. The client sends 1–50 distinct lines, quantity 1–100, from a single brand. It disables duplicate submissions and reloads the menu on 409 DISH_NOT_AVAILABLE. After an ambiguous network failure, check with the kitchen before retrying. Example 201 response showing fields consumed by the UI:

```json
{"success":true,"data":{"id":"order-1","orderNumber":101,"status":"PLACED","total":33800,"promisedAt":"2026-12-23T14:45:00Z","handoverCode":"0427","orderToken":"example-only"}}
```

3. GET /api/v1/orders/{id} uses X-Order-Token from the creation response. Refresh returns 200 with the same guest fields except orderToken. The receipt shows server total in rupees and promised time in IST. Token stays in memory only and is lost on reload or closing the receipt. No automatic retries of POST.

## Verification

From web run npm run build, npm run lint and node --test tests/*.test.mjs.
Local checks passed with the repository lockfile and 19 unit tests. A separate local DOM harness using mocked HTTP responses covered checkout and refresh, unavailable dishes, connection failure and double-click prevention.
Live integration, staff login, Curry delivery timing and portal acceptance checks remain open. This pilot covers WEBSITE only. Confirm the portal's other order sources with the mentor before expanding scope.
