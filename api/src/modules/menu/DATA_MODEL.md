# Menu Module Data Model

Matches `api/prisma/schema.prisma` and Design Document v1.2 (see `docs/decision-log.md`).

- **Money:** integer **paise** (`INR * 100`, e.g., `26900` = ₹269).
- **Deletion:** `onDelete: Restrict` on every foreign key (BRD §11.6: nothing is deleted; use `isActive`).
- **Multi-tenancy:** every table except `Organization` carries `organizationId`. Unique keys are tenant-scoped.

## Core Models

| Model | Purpose | Key Unique Constraint |
|---|---|---|
| `Organization` | Tenant / food company | `id` |
| `Outlet` | Kitchen location (e.g., HSR Layout, Whitefield) | `id` |
| `Brand` | Brand with SKU prefix `code` (`BO`, `WR`, `DE`) and hex `color` | `(organizationId, code)` |
| `OutletBrand` | Per-kitchen brand stop-for-the-day (`stoppedForDate`, IST date) | `(outletId, brandId)` |
| `Packaging` | Standardized packaging code per brand (`BWL-750`, `WS-FOIL`, `DD-3CP`) | `(organizationId, brandId, code)` |
| `Station` | Canonical station per org (`CURRY`, `WOK`, `TAWA`, `BIRYANI`, `GRILL`, `FRY`, `COLD`) — see `T-001` | `(organizationId, normalizedName)` |
| `BasePreparation` | Shared base at one station, no brand (`R5`, `D-001`), with `normalizedName` | `(organizationId, normalizedName)` |
| `OutletBaseStatus` | Per-kitchen sold-out status for a base (`R21`, `D-004`) | `(outletId, basePrepId)` |
| `MenuItem` | Dish belonging to one brand, optional `packagingId`, `priceOwnSite`/`priceApps` in paise | `(organizationId, brandId, sku)` |
| `DishBase` | Many-to-many join between `MenuItem` and `BasePreparation` (`D-001`, `D-003`) | `(menuItemId, basePrepId)` |
| `ThaliRule` | Client-specified real bases for thalis (`D-003`) | `(organizationId, normalizedThaliName, basePrepId)` |
| `MenuItemOutlet` | Outlet assignment, dish availability, and optional paise price override | `(menuItemId, outletId)` |

## Note on `Station` Scoping (`T-001`)

Design Document v1.2 §3.1 listed `outletId` on `Station`, while §3.3 specified one company-wide `BasePrep` with a single `stationId`. To keep `BasePreparation.stationId` consistent without duplicating bases per kitchen, `Station` is scoped per organization (`(organizationId, normalizedName)`). Kitchen-specific station views/screens can reference `(outletId, stationId)` when orders/tickets are implemented.

## Database-Level Invariants (PostgreSQL Triggers)

- `trg_enforce_menu_item_veg`: rejects setting `MenuItem.isVeg = true` if any linked `BasePreparation` is non-veg (`R6`, `D-002`).
- `trg_enforce_dish_base_veg`: rejects attaching a non-veg `BasePreparation` to a veg `MenuItem`.
- `trg_cascade_nonveg_base_to_dishes`: when a `BasePreparation` flips from veg to non-veg, automatically marks every linked `MenuItem` as non-veg.

## Availability Rule (`GET /api/v1/outlets/:outletId/menu`)

A dish appears at an outlet if and only if:
1. Outlet exists and `isActive = true`.
2. `MenuItem.isActive = true` and `MenuItem.isLive = true`.
3. `MenuItemOutlet` exists for `(menuItemId, outletId)` with `isAvailable = true`.
4. `Brand.isActive = true` and `OutletBrand.stoppedForDate` is not today (IST).
5. Dish has at least one `DishBase` row and none of its bases has `OutletBaseStatus.soldOut = true` at this outlet.
