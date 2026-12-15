# TableTurn — Decision Log

**Release:** 1.0 | **Updated:** 15 December 2026 (conversation date; latest reply timestamp not supplied)  
**Client contact:** Ananya Rao | **Team contact:** Anton Raouf Serian  
**Baseline:** BRD v1.0, 14 December 2026

Internal project record. Keep in the authorized repository/workspace; do not publish confidential client data. Confirmed means only the explicitly settled portion is approved. Provisional items are a working basis, not final approval.

## Decision register

| ID | Status | Decision / working assumption | Reference / remaining action |
|---|---|---|---|
| Q01 | Settled in part | Veg Mini: dal, sabzi of the day (curry), rice, roti (tawa). Veg Deluxe adds paneer makhani and gulab jamun. Chicken replaces paneer with butter chicken gravy. | BRD §15.1; chef to confirm quantities. |
| Q02 | Confirmed | Sold-out availability is independent per kitchen. | R21–R22; §15.2 |
| Q03 | Confirmed | After 15 minutes late, reheat hot items, do not recook; show re-heat to packer. After 30 minutes shift lead decides. | R20; §15.3 |
| Q04 | Settled in part | Use higher of two app prices; Harish will correct prices later. | §15.4; final prices pending Accounts. |
| Q05 | Confirmed baseline | BRD v1.0 is working baseline. | §§13,16; design sign-off remains separate. |
| Q06 | Confirmed | Management roles may switch kitchens; operational staff remain assigned to one kitchen. | R1–R3; exact permissions to be detailed. |
| Q07 | Settled in part | Brand closure blocks new orders only; existing orders continue. | R2,R8; guest kitchen selection and reopening details provisional. |
| Q08 | Provisional | Assign unique brand-correct SKUs after approval, retaining original references. | R24–R25; confirm mappings. |
| Q09 | Settled in part | Flag missing prices for Accounts; Harish corrects app prices later. Retain equal prices provisionally. | §8; final prices pending. |
| Q10 | Settled provisional rule | Eggs provisionally non-veg until Joseph D'Souza confirms otherwise. Validate dietary marks against approved bases; keep unverified dishes unavailable. | R6, §11.3; ingredient classifications pending. |
| Q11 | Provisional | Standardize packaging aliases; flag missing codes. | R4,R17; catalogue confirmation. |
| Q12 | Provisional | Normalize aliases to seven BRD stations. | R5, §6; confirm outlet station mapping. |
| Q13 | Provisional | Normalize prep times to minutes; use upper bound for ranges. | R7, §11.1 |
| Q14 | Provisional | LIVE=N means inactive; enable Butter Chicken Wrap only in test environment for acceptance. | R8, §12.2 |
| Q15 | Provisional | Store batch size, holding time and owner where available; flag missing values. | §8; units and rules pending. |
| Q16 | Provisional | Validate imports, quarantine unresolved rows, prevent duplicates; account for all 40 dishes and 24 bases. | R24–R25; §12.8 |
| Q17 | Provisional | Require contact and delivery details for guest/phone orders; one brand per order. | R8–R12 |
| Q18 | Provisional | Use App 1 and App 2; unique order numbers per app across kitchens. | R9–R10; correction workflow pending. |
| Q19 | Provisional | Generate four-digit phone codes; validate app codes before accepting orders. | R11,R19; communication details pending. |
| Q20 | Provisional | INR, GST-inclusive website prices, website pricing for phone orders; server totals; flag unresolved tax/fee rules. | R12, §11.2; Annex A.4 |
| Q21 | Provisional | Controlled statuses and audited shift-lead cancellations/promised-time changes. | R14–R15, §6, §11.5–6 |
| Q22 | Provisional | Track ready quantities by base; allocate earliest promised time first, then creation time. | R13–R14 |
| Q23 | Provisional | Amber from five minutes before deadline; red after deadline. Reconnect and reconcile printed slips. | R15–R16 |
| Q24 | Provisional | Prominent brand labels and packaging codes; confirm quantities; audited corrections before sealing. | R17–R18 |
| Q25 | Provisional | Lock after three wrong codes; alert shift lead; authorized unlock resets attempts; measure handover time from readiness. | R19–R20 |
| Q26 | Provisional | Shift leads restore availability; flag existing affected orders; manual app-update checklist. | R21–R22 |
| Q27 | Provisional | IST calendar-day reports; exclude cancelled orders from sales and track separately. | R23, §14; metric definitions pending. |
| Q28 | Provisional | Browser printing, one copy by default, controlled reprints. | §9; printer and paper sizes pending. |
| Q29 | Provisional | Follow supplied label format; mask codes; per-item dietary marks; confirm outlet details. | §9; document formats p.1 |
| Q30 | Provisional | Shift leads authorize outage slips; cooks sign manually; reconcile after recovery. | R16, §9; document formats p.2 |
| Q31 | Provisional | Barcode scanning and manual tapping; proposed Code 128 identifiers. | R18, §10; barcode format pending. |
| Q32 | Provisional | Test Android tablets, mobile guest pages, laptop scanners, 150 orders/hour/kitchen and 40 concurrent staff; daily backups proposed and restore test. | §§10,14; device versions and load targets pending. |
| Q33 | Confirmed location | Record written design approval in Team Workspace. | §13; actual design approval not yet received. |

## Follow-up and approval gates

- Obtain team review and commit this log through a reviewed pull request (Annex A.4).
- Obtain explicit client approval of provisional decisions; do not silently promote them to final.
- Obtain chef and Accounts confirmations; do not publish uncertain menu data. Client agreement on data handling is required before loading (§8).
- Dashboard shows design approval 17 Dec; BRD §13 specifies design document submission 19 Dec. Clarify with mentor; plan to the earlier date.
- Q34–Q36 from the original clarification register are programme-specific and remain separate mentor follow-ups, not client-approved decisions.
- Record subsequent client replies with actual dates, changed decisions and approval status.

## Evidence

- BRD v1.0 (14 December 2026), §§5–16 and Annex A.
- Bowlful document formats, pp. 1–2.
- Original TableTurn client clarification register, Q01–Q36.
- Ananya Rao's initial reply (15 December, dashboard shows 9:39 pm), working-assumptions review and final confirmation supplied in the conversation. Exact timestamps for the latter two replies were not supplied.
