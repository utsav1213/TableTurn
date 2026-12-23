# First-slice frontend handoff — draft

Apply these updated files to the existing frontend feature branch. No backend files are changed.

## Start
From web: install the existing dependencies with npm ci, then npm run dev.
By default the app offers a clearly identified synthetic menu if no pilot outlet is configured.
For integration, set VITE_PILOT_OUTLET_ID and VITE_PILOT_BRAND_CODE to the backend's actual IDs/code.
VITE_API_BASE_URL defaults to /api/v1 (Vite dev proxy to localhost:4000).
Use the deployment's approved API URL or reverse proxy in production.

## Current API contract observed in the menu-loading PR
GET /api/v1/menu/outlets/{outletId}/menu
200: { success: true, data: [{ id, sku, name, brand: { id, name, code }, price, isVeg, ... }], count }
The frontend filters by configured brand code. Returned price is an estimate for selection only.
The menu implementation is not confirmed deployed or merged. Confirm actual outlet ID and brand code with backend.

## Authentication and orders
Login, create-order endpoint, response shape, validation errors, order status, and kitchen routing still require backend confirmation.
Review selection emits only dishId and quantity locally. It does not call an order API or claim that an order was placed.
No credentials or real customer information are included.

## Checks
From repository root: node --test web/tests/*.test.mjs (Node 22+ with TS stripping).
10 tests passed locally. Full npm build/lint and live endpoint integration were not verified because dependencies were unavailable.
Before merging: install dependencies, run npm run build and npm run lint from web, verify with actual pilot IDs, and run end-to-end order tests after order/auth contract confirmation.
