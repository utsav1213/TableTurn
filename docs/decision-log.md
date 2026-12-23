# Decision Log — TableTurn (Bowlful Kitchens)

**Project:** TableTurn, Release 1.0  
**Client:** Bowlful Kitchens Pvt. Ltd., Bengaluru (`LV/DEL/BRD/2026-144`, v1.0, 14 Dec 2026)  
**Client contact:** Ananya Rao (Kitchen Operations Head), via Team Workspace  
**Last updated:** 21 December 2026

> Single authoritative decision log per Annexure A.4.  
> Consolidates the earlier 15 Dec 2026 clarification register (`Q01–Q33`, formerly in `DECISION_LOG.md`) and the 19 Dec 2026 design-reply decisions (`D-001–D-010`).

---

## Active Decisions (D-001 to D-015)

Source: Ms. Ananya Rao's replies on the design document (19 Dec 2026) and written client approvals and scope decisions in the LogicVeda project Client tab (20–21 Dec 2026).

| ID | Date | Decision | Type | Status |
|---|---|---|---|---|
| D-001 | 19 Dec 2026 | A base preparation belongs to one station and can be used by dishes of several brands (e.g., dal or butter chicken gravy at the Curry station). `BasePreparation` has `stationId` and no brand. Dishes link to bases through `DishBase` (many-to-many). | Rule, confirmed by client | Implemented in schema & Design Doc v1.2 (§§3.2–3.3) |
| D-002 | 19 Dec 2026 | The veg check applies to all bases of a dish. A dish is veg only if every linked base is veg. | Rule, confirmed by client | Implemented in schema (DB trigger), menu service & tests |
| D-003 | 19 Dec 2026 | Thali rules given by the client for Veg Mini, Veg Deluxe, and Chicken thalis are stored in `ThaliRule` and applied during menu loading. `"Thali assembly"` is never stored as a final base for live orders. Any thali outside the three rules is held. | Rule, given by client | Schema ready (`ThaliRule`); loader job pending (`POST /api/v1/imports/menu`) |
| D-004 | 19 Dec 2026 | Sold out is per kitchen. A base out at HSR does not stop it at Whitefield. Never company-wide. Supersedes BRD open point #2. | Rule, confirmed by client | Implemented (`OutletBaseStatus`) |
| D-005 | 19 Dec 2026 | Late rider: re-heat after 15 minutes, shift lead decides after 30 minutes. Supersedes BRD open point #3 (and earlier `Q03` "Confirmed" label). | **Assumption** until the loading trial is agreed | Keep thresholds configurable (not hard-coded) |
| D-006 | 19 Dec 2026 | Where two app prices are given, the higher price is used. Supersedes BRD open point #4 (and earlier `Q04`). **Note:** `BOWLFUL_BRANDS_MENU_09DEC.xlsx` actually has 0 rows with two app prices, 5 blank, and 5 equal to own-site price — flag in trial-run report. | **Assumption** until the loading trial is agreed | Pending Accounts confirmation in trial-run report |
| D-007 | 19 Dec 2026 | Design document v1.1 approved in writing for the **first slice only** (login, HSR Layout, Bowlful, one website order reaching the Curry station). Do not load full client menu or build past the agreed slice without written approval. | Approval | Active gate (see D-011) |
| D-008 | 19 Dec 2026 | Administrators and the Head Chef may use both kitchens with one login. Other roles stay tied to one kitchen. Supersedes BRD `R1` and narrows earlier `Q06`. Accounts (`Viewer`) scope remains open (Design Doc v1.2 §7 #1). | Rule, confirmed by client | Pending `auth` module implementation |
| D-009 | 19 Dec 2026 | The bases of each thali (Veg Mini, Veg Deluxe, Chicken) must be sent to the client with the trial-run report before any full menu is loaded. | Commitment to client | Open until trial-run report is sent |
| D-010 | 19 Dec 2026 | The client accepts the design document as a PDF. | Agreed | Closed |
| D-011 | 20 Dec 2026 | Design v1.2 summary approved for the first slice only; file accessibility remained unverified by client. The thali-base report must precede any live menu load. D-005 and D-006 remain assumptions. | Written approval | First-slice gate remains active |
| D-012 | 21 Dec 2026 | Combo offers are excluded from launch; brand pages stay limited to name, colour and logo. Assess combos as a separate later-release change request, including effort and risk. | Written scope decision | Deferred; estimate pending |
| D-013 | 21 Dec 2026 | The proposed fourth-brand nutrition/variant change is deferred from the January launch. Protect first-slice and January acceptance checks. | Written scope decision | Deferred; no implementation authorised |
| D-014 | 21 Dec 2026 | No work beyond the first slice starts without written client approval. | Approval gate | Active |
| D-015 | 21 Dec 2026 | Calories and protein may only be sourced from verified kitchen-supplied figures; do not invent values. | Data quality rule | Required for any later release |

> Review **D-005** and **D-006** when the loading trial is agreed. Change their type to "Rule", or replace them with the client's final answer.

---

## Technical Architecture Decisions

| ID | Date | Decision | Rationale |
|---|---|---|---|
| T-001 | 21 Dec 2026 | `Station` is scoped per organization (`@@unique([organizationId, normalizedName])`) rather than per outlet. | Resolves an internal inconsistency between Design Doc v1.2 §3.1 (listed `outletId` on `Station`) and §3.3 (company-wide `BasePrep` with a single `stationId`). Per-outlet kitchen displays can reference `(outletId, stationId)` once orders/tickets are built. |
| T-002 | 21 Dec 2026 | All prices stored as integer **paise** (₹269 → `26900`). | Matches Design Doc v1.2 §3 and prevents floating-point rounding errors. |
| T-003 | 21 Dec 2026 | All foreign keys use `onDelete: Restrict` (no `onDelete: Cascade`). | Enforces BRD §11.6 ("Nothing is deleted") alongside soft-disable flags (`isActive`). |
| T-004 | 21 Dec 2026 | Unique keys are tenant-scoped: `Brand(organizationId, code)`, `Station(organizationId, normalizedName)`, `BasePreparation(organizationId, normalizedName)`, `MenuItem(organizationId, brandId, sku)`, `Packaging(organizationId, brandId, code)`. | Enables multi-tenancy (`R3`, `A.2`) so separate food companies can reuse brand codes and SKUs without collisions. |

---

## Earlier Clarification Register Summary (15 Dec 2026 — Historical)

Consolidated from the former `DECISION_LOG.md` (`Q01–Q33`). Where a later `D-xxx` decision conflicts, **`D-xxx` governs**. Items below remain **provisional** unless confirmed in writing by the client:

- **Q01 (Thali composition, partial):** Veg Mini: dal, sabzi of the day (curry), rice, roti (tawa). Veg Deluxe adds paneer makhani and gulab jamun. Chicken replaces paneer with butter chicken gravy. Chef to confirm exact quantities (`D-009`).
- **Q02 → superseded by D-004** (confirmed: per-kitchen sold-out).
- **Q03 → superseded by D-005** (reclassified from Confirmed to **Assumption** per 19 Dec reply).
- **Q04 → superseded by D-006** (reclassified to **Assumption** per 19 Dec reply; Accounts to confirm missing/flat prices).
- **Q05:** BRD v1.0 is working baseline.
- **Q06 → superseded by D-008** (Admin + Head Chef confirmed for both kitchens; Accounts/Viewer still open).
- **Q07 (partial):** Brand closure (`OutletBrand.stoppedForDate`) blocks new orders only; existing orders continue.
- **Q08–Q16 (provisional menu loading rules):** Brand-correct unique SKUs after approval; flag blank/equal app prices; eggs provisionally non-veg pending JD confirmation; standardize packaging aliases (`BWL750`/`bowl 750ml` → `BWL-750`, `3 comp tray` → `DD-3CP`, `box` → `WS-BOX`, `foil+bag` → `WS-FOIL`); normalize 17 station spellings to 7 canonical stations (`CURRY`, `WOK`, `TAWA`, `BIRYANI`, `GRILL`, `FRY`, `COLD`); normalize prep times to minutes (upper bound for ranges, `1–120`); `LIVE=N` means inactive (`Butter Chicken Wrap` enabled only in test for Acceptance #2); preserve nullable batch size/holding time/owner; quarantine unresolved rows and account for all 40 dishes and 24 bases.
- **Q17–Q20 (provisional orders/pricing):** One brand per order; App 1 / App 2 unique order numbers per app; 4-digit codes for website/phone and app code for app orders; INR, GST-inclusive website pricing (reused for phone), server-side totals.
- **Q21–Q26 (provisional kitchen/packing/handover):** One-way status transitions with audited shift-lead overrides; ready quantities tracked by base (earliest promised time first); amber at −5 min, red after deadline; lock after 3 wrong codes with shift-lead unlock; manual app-update checklist when a base sells out.
- **Q27–Q32 (provisional reporting/printing/NFR):** IST calendar-day reports excluding cancelled orders from sales; browser printing matching `Bowlful_document_formats.pdf` (masked code, per-item veg/non-veg, GSTIN/FSSAI/address/Packed by); outage station slips; Code 128 barcode proposal; test on Android tablets, slow 4G mobile, laptop scanner, 150 orders/hr/kitchen, 40 staff, backup restore demo.
- **Q33 → superseded by D-007 & D-011** (written design approval location: Team Workspace).
