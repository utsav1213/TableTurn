# Decision log

Source: Ms. Ananya Rao's replies on the design document, all received on 19 December 2026.

| ID | Date | Decision | Type | Status |
|---|---|---|---|---|
| D-001 | 19 December 2026 | A base preparation belongs to one station and can be used by dishes of several brands (for example dal at the Curry station). BasePrep has a stationId and no brand. Dishes link to bases through DishBase. | Rule, confirmed by client | In data model v1.1 (sections 3.2, 3.3) |
| D-002 | 19 December 2026 | The veg check applies to all bases of a dish. A dish is veg only if every base is veg. | Rule, confirmed by client | In model rules, menu load and target T7 |
| D-003 | 19 December 2026 | Thali rules given by the client for Veg Mini, Veg Deluxe and Chicken thalis are built into the menu load. "Thali assembly" is replaced by the rule's bases and is never stored as a base. A thali outside the three rules is held. | Rule, given by client | Section 4.4 |
| D-004 | 19 December 2026 | Sold out is per kitchen. A base out at HSR does not stop it at Whitefield. Not company-wide. Supersedes BRD open point 2. | Rule, confirmed by client | OutletBaseStatus, section 3.6 |
| D-005 | 19 December 2026 | Late rider: re-heat after 15 minutes, shift lead decides after 30 minutes. Supersedes BRD open point 3. | **Assumption** until the loading trial is agreed. Client confirmed on 19 December 2026 that it remains an assumption. | Times kept as settings. Section 2 step 7, risk 10 |
| D-006 | 19 December 2026 | Where two app prices are given, the higher price is used. Supersedes BRD open point 4. | **Assumption** until the loading trial is agreed. Client confirmed on 19 December 2026 that it remains an assumption. | Section 4.3 (PRICE_APPS). Lower price shown in the row report |
| D-007 | 19 December 2026 | Design document v1.1 approved in writing for the first slice only (login, HSR Layout, Bowlful, one website order reaching the Curry station). Build only the first slice until the client approves the next step. Client could not open the file and approved from the summary. | Approval | Reply saved in the Documents folder |
| D-008 | 19 December 2026 | Administrators and the Head Chef may use both kitchens with one login. Other roles stay tied to one kitchen. This is a change to BRD requirement R1. | Rule, confirmed by client | User.allOutlets (section 3.1). Built in the first slice |
| D-009 | 19 December 2026 | The bases of each thali (Veg Mini, Veg Deluxe, Chicken) are sent to the client with the trial-run report, before any menu is loaded. | Commitment to client | Open until the trial-run report is sent |
| D-010 | 19 December 2026 | The client accepts the design document as a PDF. | Agreed | Closed |

Review D-005 and D-006 when the loading trial is agreed. Change their type to "Rule", or replace them with the client's final answer.


## Updates — 20–21 December 2026

| ID | Date | Decision | Type | Status |
|---|---|---|---|---|
| D-011 | 20 Dec 2026 | Design v1.2 summary approved for the first slice only; file accessibility remained unverified by client. The thali-base report must precede any live menu load. D-005 and D-006 remain assumptions. | Written approval | First-slice gate remains active |
| D-012 | 21 Dec 2026 | Combo offers are excluded from launch; brand pages stay limited to name, colour and logo. Assess combos as a separate later-release change request, including effort and risk. | Written scope decision | Deferred; estimate pending |
| D-013 | 21 Dec 2026 | The proposed fourth-brand nutrition/variant change is deferred from the January launch. Protect first-slice and January acceptance checks. | Written scope decision | Deferred; no implementation authorised |
| D-014 | 21 Dec 2026 | No work beyond the first slice starts without written client approval. | Approval gate | Active |
| D-015 | 21 Dec 2026 | Calories and protein may only be sourced from verified kitchen-supplied figures; do not invent values. | Data quality rule | Required for any later release |

Source: written client approvals and scope decisions in the LogicVeda project Client tab, 20–21 December 2026. The deferred requests are not acceptance criteria for the current release. See also the historical clarification register in `DECISION_LOG.md`; these dated decisions supersede conflicting older entries.
