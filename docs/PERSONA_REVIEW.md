# QuoteIO persona review and improvement plan

**Date:** 26 December 2026  
**Code reviewed:** `main` at `e3253b3`  
**App reviewed:** local QuoteIO workbench with the Cell 12 seed project  
**Reviewers:** automation controls engineer, electrical engineer, TPM / sourcing coordinator

This document compiles three end-user reviews of QuoteIO. Each reviewer walked the running app in character, then checked the same behavior in source. Findings below were re-checked against `main` and the live Cell 12 workspace before they were scheduled.

QuoteIO already holds a governed catalog, sectioned BOM, conceptual IO list, configuration compare, layout tags, and per-vendor RFQ downloads. The friction is that those pieces do not yet finish the jobs the three roles actually own: IO sizing and mapping, a buildable electrical BOM, and a sendable multi-vendor quote cycle.

---

## 1. Review method

| Persona | Role in the quote process | Account used | Workflows walked |
| --- | --- | --- | --- |
| Automation controls engineer | PLC/IO architecture, channel mapping, Beckhoff vs Siemens compare | `engineer@quoteio.local` | Library, Cell 12 BOM/IO/Compare, add catalog part, assign IO, export, greenfield project |
| Electrical engineer | Panel completeness, ratings, spares, UOM, custom electrical parts | `engineer@quoteio.local` | Library search for panel hardware, Electrical Panel BOM, custom PSU, spare/UOM fields, layout tag, BOM export |
| TPM / sourcing | Issue RFQs, control outbound lines, track due dates, compare quotes | Engineer, viewer, and admin | Compare, New RFQ, vendor downloads, configuration-switch RFQ, viewer limits, vendor contacts, audit log |

The reviewers did not change application source. They did create demo records on the local database (custom PSU, TwinSAFE module, extra RFQs, one greenfield project) so the workflows could be exercised.

---

## 2. What already works

These capabilities are real and should be kept:

- Approved-catalog discipline. Engineers add only `APPROVED` parts. Deprecated `EL1004` stays off new BOM lines.
- Section tree, independent configurations, BOM views by section and manufacturer, and CSV/Excel BOM and IO exports with the documented columns.
- Unassigned IO is allowed and exported as `DeviceAssigned=No`.
- Custom BOM lines are allowed and flagged in the UI and exports.
- Compare shows BOM quantity diffs, IO counts by type, and catalog price / max lead time.
- RFQ creation is one vendor per package, with line include/exclude, optional IO, quote-by date, incoterms, and scope. BOM fields are snapshotted at issue time.
- Layout upload, 3D tags on top-level sections, and marker CSV export.
- Viewer cannot edit. Engineer cannot open Admin. RFQ downloads write an audit event.

Those strengths make QuoteIO a usable design workbook. They do not yet replace Excel for IO sizing, panel BOM completeness, or quote tracking.

---

## 3. Cross-persona findings

The three reviews overlap on a smaller set of product gaps.

1. **Issued packages can be wrong.** Switching configuration in New RFQ can create a Siemens package with every line `Included = No`. Vendor files still include excluded rows, internal list prices, lead times, and `CatalogId`. IO on a downloaded RFQ is live, so a later engineering edit changes the package.
2. **The BOM is a controls hardware list.** Spare qty, location note, and panel/mount ref exist on `BomLine` and are copied on duplicate, but the UI, actions, and exports ignore them. UOM is invisible on the BOM. The seed catalog has no breakers, PSUs, terminals, cable, or glands.
3. **IO cannot be sized or validated.** Catalog parts have no channel counts. Channel is free text. A DI can be mapped to a DO channel that is already occupied. Qty > 1 modules collapse into one device tag.
4. **Compare is not a stack decision.** BOM compare keys by manufacturer + MPN, so Beckhoff `EL1008` vs Siemens `6ES7131-…` shows as removed/added rather than `DI01` vs `DI01`. IO compare is counts only. Siemens seed IO is unassigned and missing `Conv1_Run`.
5. **The quote process stops at download.** The RFQ list shows vendor, configuration, and date. There is no RFQ number, status, due date, vendor email, response, or quote compare. Deleting a configuration cascades and deletes its RFQs.

---

## 4. Controls engineer findings

**Job:** size the rack, map tags to devices and channels, compare PLC families, hand a programming-ready IO list to the next person.

### Works for this role

Configurations keep independent BOM and IO. Duplicate configuration remaps IO onto the copied BOM lines. Unassigned and duplicate-tag badges exist on the unfiltered IO list. IO types cover DI/DO/AI/AO, safety, EtherNet/IP, PROFINET, and robot signals.

### Friction

| ID | Severity | Finding | Evidence | Suggested fix |
| --- | --- | --- | --- | --- |
| C1 | Blocker | No IO capacity, channel list, or spare-count model | `Component` has no channel counts. Adding EL2008 does not offer template IO. `DI01` is qty 2 of EL1008 with one tag, so `DI01.3` is ambiguous. | Store provided/required IO counts or explicit channels. Expand qty > 1 into tagged instances. Show used/spare by type. Offer template IO when adding IO hardware. |
| C2 | Blocker | Channel mapping accepts type mismatch and double-booked channels | `saveIoPointAction` requires only a non-empty tag. Device dropdown lists every BOM line, including `NEST` and `PSU01`. | Warn or reject type mismatch and occupied channels. Limit the device list to IO-capable instances. Keep unassigned allowed. |
| C3 | High | Beckhoff vs Siemens compare is not apples-to-apples | Compare keys catalog lines by `manufacturer:MPN`. Live compare shows Beckhoff CPUs/IO as removed and Siemens analogs as added. IO compare is counts only. Compare export has no IO, tags, capacity, or price. | Compare by device tag/function (`PLC01`, `DI01`), IO tag diff, used vs provided channels, and assigned vs unassigned counts. Put IO and capacity on the compare export. |
| C4 | High | Safety IO and fieldbus are weakly modeled | Safety library category contains only Pilz `PNOZ s4`. Beckhoff `EL1904` is under IO / Digital input. Cell 12 IO has zero `SAFETY_DI` / `SAFETY_DO`. No EtherCAT IO type. Analog search returns 0 parts. | Put safety IO in the Safety taxonomy. Seed safety points. Add protocol on PLC/coupler/devices and an EtherCAT device type. Add analog modules if AI/AO stay in the model. |
| C5 | High | IO grid is too thin for programming handoff | Grid columns are Section, IO tag, Type, Dir, Device, Channel. Description, data type, and notes are modal-only. `debounceMs` is unused in the form. | Show description and data type on the grid. Surface debounce. Add a combined BOM+IO workbook joined by stable IDs. |
| C6 | Medium | Duplicate-tag highlight is view-local | `tagCounts` is built from the filtered IO query. Section filter can hide a collision. No duplicates-only filter. Tags are not unique. | Count duplicates across the whole configuration. Add a duplicates filter. Warn on save. |
| C7 | Medium | IO filters do not compose in the UI | Unassigned, type, device, and section chips each rewrite the query string. Device chips include non-IO hardware. Backend can combine filters; the UI cannot. | Persistent multi-filter for section + type + unassigned + device. Limit device chips to IO-capable lines. |
| C8 | Medium | Adding hardware is slow and disconnected from IO | Add-catalog List mode is an unfiltered dropdown. Default part is the first catalog item. Default section is Conveyance unless a section filter is active. No post-add channel prompt. | Searchable picker with manufacturer filter, default section from the current tree selection, and post-add IO/channel suggestion. |
| C9 | Medium | New projects stall until sections exist | `createProjectAction` creates `Config A` only. BOM/IO add dialogs require a section. No empty-state guidance and no section template. | Empty-state CTA, optional standard cell section template, and disable Add until a section exists. |
| C10 | Medium | Seed Siemens config is an incomplete alternate | Config B has 7 BOM lines vs Beckhoff 11 after review edits; seed Siemens was missing sensors, nest, mapped IO, and `Conv1_Run`. | Seed Siemens with analogous sensors, nest, mapped IO, and `Conv1_Run`. |
| C11 | Low | Overview and section counts mix all configurations | Overview “BOM lines (all configs)” and section BOM/IO counts aggregate every configuration. | Per-configuration stats, defaulting to the selected configuration. |
| C12 | Low | Library has no part detail or add-to-project path | Cards and table are browse-only. Datasheet URLs are empty in seed. | Read-only part detail with IO/protocol attributes and “Add to current configuration”. |

**Controls engineer top 5:** IO capacity model; mapping validation; functional compare; programming-ready IO list; safety and fieldbus completeness.

---

## 5. Electrical engineer findings

**Job:** make the hardware list electrically complete, keep quantities/spares/panel locations right, and make sure a vendor quote matches what will be built.

### Works for this role

Sectioned BOM makes it obvious that Electrical Panel currently holds PLC/IO hardware. Custom lines can capture a one-off PSU and are flagged. Catalog cards show price and lead time. Layout has an Electrical Panel tag.

### Friction

| ID | Severity | Finding | Evidence | Suggested fix |
| --- | --- | --- | --- | --- |
| E1 | Blocker | Catalog has no panel power-distribution hardware | Live library search for `power supply` returns 0 parts. Category tree is PLC / IO / Drive / Safety / Sensor / Robot. | Add electrical categories and seed representative approved MPNs with ratings. Until then, flag RFQs with no protection/PSU content. |
| E2 | Blocker | Cell 12 Electrical Panel BOM is not a buildable panel | Seed panel is CPU, coupler, DI, DO. No enclosure, disconnect, branch protection, 24 V supply, terminals, or wire. Review added custom `PSU01` because the catalog had no PSU. | Seed a realistic panel BOM and add a completeness check for protection, 24 V supply, and terminals. |
| E3 | High | Spare qty, location note, and panel ref are unused | Schema fields exist and duplicate copies them. Live BOM rows are all null. Add/edit forms and BOM/RFQ exports omit them. | Put spare qty, location, panel ref, and UOM on add/edit, tables, and exports. Roll spare into quoted quantity or export it as its own column. |
| E4 | High | UOM cannot be seen or set on BOM lines | All seed parts are `ea`. Custom-line form has no UOM field, so custom lines store `ea`. Export includes `UOM`, so the file looks complete. | Show UOM on BOM, default from catalog, allow override on custom lines, support length UOMs. |
| E5 | High | No electrical ratings on catalog parts or BOM lines | Component fields stop at manufacturer, MPN, description, price, lead time, datasheet URL. Ratings live only in free-text descriptions. | Add structured rating fields for electrical categories. Show them on library cards, BOM, and RFQ exports. |
| E6 | High | Datasheets and part detail are not usable for selection | Seeded `datasheetUrl` is null. Table view has no datasheet, UOM, or internal PN. Cards are not links to a part page. CPU images are generic placeholders. | Require datasheet URL or file for approved electrical parts. Add a read-only part detail page. |
| E7 | High | Custom electrical lines cannot be corrected after create | Edit custom line allows only section, tag, quantity, notes. Custom lines have no price, so compare totals ignore `PSU01`. | Allow edit of custom manufacturer/MPN/description/UOM. Optional manual unit price. Include custom-line cost in rollups when entered. |
| E8 | Medium | Library search misses how EEs look up parts | Search is MPN / description / manufacturer contains. `24 V` and `24VDC` hit different subsets. Add-catalog List mode has no search. | Normalize search, include category and notes, add keyword search to the List picker. |
| E9 | Medium | Safety hardware is hard to find | Safety category shows only Pilz PNOZ. TwinSAFE `EL1904` is categorized as digital input. | Put safety IO in the Safety taxonomy. Warn when safety devices exist without matching safety IO. |
| E10 | Medium | Add-part default section is the first section | With no section filter, add catalog and add custom default to Conveyance. | Default to the currently filtered section. |
| E11 | Medium | RFQ category exclude does not follow the tree | Exclude matches exact `categoryId`. Checking parent `PLC` does not drop child CPU. Custom lines have no category. | Exclude a category and its descendants. Give custom lines an optional category. Show qty, manufacturer, UOM, and spare on the picker. |
| E12 | Medium | BOM does not roll up quantity by MPN | Identical modules on separate tags stay separate. No spare column, so installed vs purchase qty cannot be distinguished. | MPN roll-up view: installed qty, spare qty, purchase qty, UOM. |
| E13 | Low | Layout tags locate the panel in the cell, not devices in the panel | Marker CSV includes Electrical Panel. Tags are top-level only. | Keep section tags. Panel ref / location note on BOM lines matters more for electrical work. |
| E14 | Medium | Engineer cannot request catalog additions | `/admin` redirects Engineer to Projects. Missing PSU can only be a custom line. | Engineer “request catalog add” with manufacturer, MPN, ratings, datasheet. Admin approves into the library. |
| E15 | Low | Vendor SKUs and internal PNs are invisible | `ComponentVendorSku` is seeded and unused in UI/export. | Show vendor SKU on library detail and RFQ export when the RFQ vendor has a cross-ref. |

**Electrical engineer top 5:** electrically complete panel catalog and seed; spare/location/panel/UOM on the BOM; ratings and datasheets; first-class custom lines; purchase roll-up and findability.

---

## 6. TPM / sourcing findings

**Job:** turn a frozen configuration into vendor-ready RFQ packages, track who was asked, and later compare quotes.

### Works for this role

One RFQ per vendor is the right shape. BOM snapshots freeze at issue. Line checkboxes and category exclude exist. Downloads work: CSV, ZIP of BOM+IO, or Excel. Unassigned IO is allowed on full IO export. Viewer cannot create RFQs.

### Friction

| ID | Severity | Finding | Evidence | Suggested fix |
| --- | --- | --- | --- | --- |
| T1 | Blocker | Changing configuration in New RFQ can issue an empty package | New RFQ loads lines for the page `configId` only. The configuration `<select>` does not reload lines. Live RFQ `cmy5bgowz000vqouhv67vc4cx` is Siemens Industry / Config B with every line Included = No, and download is still offered. An earlier Beckhoff RFQ also has 0 included lines. | Drive the line picker from the selected configuration. Block submit when zero lines would be included. Show “N of M lines will go out”. |
| T2 | Blocker | Vendor package includes excluded lines and internal list prices | Export builds rows from all snapshot lines and writes `IncludedOnRFQ` Yes/No. Included rows also carry `UnitPrice`, `ExtendedPrice`, `LeadTimeDays`, and `CatalogId`. | Vendor file = included lines only. Hide internal price/lead/`CatalogId` unless opted in. Keep excluded rows on an internal archive sheet if audit needs them. |
| T3 | High | IO on the RFQ is live, not frozen | `Rfq` stores `ioMode` only. Export loads current `ioPoint` rows for the configuration. | Snapshot IO (full or summary) onto the RFQ at issue, same as `RfqLine`. |
| T4 | High | No status, due-date tracking, RFQ number, or response capture | Issued RFQ list shows `Vendor · Configuration · YYYY-MM-DD`. Motion RFQ due 2027-01-16 does not appear on the list. Three same-day Beckhoff RFQs are indistinguishable. | RFQ number, status, due date and overdue on the list, then response fields and vendor-quote compare. |
| T5 | High | Vendor contacts exist but are invisible during RFQ | Seed vendors have contact and email. RFQ create and detail show vendor name only. Vendor dropdown defaults to the first alphabetical name. | Show contact/email on create and detail. Do not silently default the vendor. |
| T6 | High | Category exclude does not follow the taxonomy and gives no live preview | Exclude list is flat. Checking PLC left the CPU line checked. Exclusion happens only after create. Issued RFQs cannot be edited. | Hierarchical exclude including descendants. Live-update line checks. Treat custom lines explicitly. |
| T7 | High | Line picker can drift from the live BOM | Create re-reads current BOM lines. Lines added after page load are snapshotted excluded. Motion RFQ includes `SDI01` as Included = No even though the picker had been reviewed earlier. | Reload BOM at submit. Warn if lines were added or removed. |
| T8 | Medium | IO summary is not usable for a vendor | Summary export stuffs counts into `IOTag` (`1 points`, `4 points`) and leaves section and assignment blank. | Summary columns: Type, Count, Assigned, Unassigned, optionally by section. |
| T9 | Medium | RFQ detail is a thin internal slip | Detail table is Included, Section, Tag, MPN, Qty. No manufacturer, description, included/excluded counts, vendor email, or RFQ id. Empty packages still download. | Review screen with counts, manufacturer/description, contacts, and a block on download if nothing is included. |
| T10 | High | Issued RFQs disappear if the configuration is deleted | Delete confirm says BOM, IO, and RFQs will be deleted. `Rfq.configuration` is `onDelete: Cascade`. | Block config delete when RFQs exist, or archive RFQs independently of configuration. |
| T11 | Medium | Audit trail misses RFQ creation and is admin-only | `createRfqAction` does not write an audit log. Engineers cannot open `/admin/audit`. | Log create/issue with vendor, config, and included count. Give engineers a project-level RFQ history. |
| T12 | Medium | Compare drops out of the RFQ path | Compare export columns are PartKey, Change, BaselineQty, Configuration, Quantity. No “create RFQ from this configuration” action. | Carry price/lead into compare export. Add Issue RFQ from Compare. |
| T13 | Medium | No sourcing role; signup grants Engineer | RFQ create uses `requireEditor`. A TPM who should issue RFQs without editing BOM must be an Engineer. Open signup assigns ENGINEER after the first user. `ProjectMember` is unused for access. | Sourcing role: issue/export RFQs, no BOM edit. Disable open signup or default new users to Viewer. |
| T14 | Low | New RFQ modal is cramped for real BOMs | Wide modal stacks configuration, vendor, category checks, every BOM line, IO, date, incoterms, and scope. | Full-page RFQ wizard with section filters and bulk include. |
| T15 | Low | Vendor SKUs are stored and never used | Seed has Motion SKU `SICK-IME12`. No UI or export uses it. | Show vendor SKU on RFQ lines when the selected vendor has one. |

**TPM top 5:** stop bad packages; make downloads vendor-ready; put tracking on the RFQ list; show vendor contacts at issue time; close the loop on quotes.

---

## 7. Prioritized backlog

Items are ordered by whether a persona can finish their job, not by implementation size.

### P0 — Stop sending or trusting bad data

| ID | Work | Personas | Why now |
| --- | --- | --- | --- |
| P0.1 | Sync RFQ line picker to the selected configuration; reload BOM at submit; refuse zero-included RFQs; block download of empty packages | TPM | Live Siemens RFQ has 0 included lines and can still be downloaded |
| P0.2 | Vendor export: included lines only; hide list price, lead time, and CatalogId unless opted in | TPM, EE | Current files cannot be emailed |
| P0.3 | Snapshot IO with the RFQ | TPM, Controls | Re-download after an IO edit changes the vendor package |
| P0.4 | Hierarchical category exclude with live preview | TPM, EE | Parent category checks currently miss child parts |
| P0.5 | IO mapping validation: type match, occupied channel, IO-capable devices only | Controls | A clean-looking map can be electrically wrong |
| P0.6 | Protect issued RFQs from configuration delete | TPM | Quote history currently cascades away |

### P1 — Make the engineering records usable

| ID | Work | Personas | Why next |
| --- | --- | --- | --- |
| P1.1 | Expose spare qty, location, panel ref, and UOM on BOM add/edit, tables, and BOM/RFQ exports | EE, Controls | Schema fields already exist and are unused |
| P1.2 | Custom-line edit of MPN/description/UOM plus optional price | EE, TPM | One-off panel parts cannot be corrected or costed |
| P1.3 | IO grid: description, data type, configuration-wide duplicate detection, composable filters | Controls | Programming handoff currently requires Excel |
| P1.4 | Functional compare by device tag, IO tag diff, and compare export with IO/price | Controls, TPM | Beckhoff vs Siemens currently looks like unrelated MPNs |
| P1.5 | Searchable catalog picker, default section from current filter, new-project section empty state/template | Controls, EE | Greenfield setup and rack building are slower than they need to be |
| P1.6 | RFQ list: number, due date, included-line count, vendor contact | TPM | Coordinators cannot tell packages apart or see overdue quotes |
| P1.7 | Complete Siemens seed and Safety taxonomy; add EtherCAT type | Controls, EE | Demo compare and safety lookup currently mislead |

### P2 — Catalog and process completeness

| ID | Work | Personas | Why later |
| --- | --- | --- | --- |
| P2.1 | Electrical categories and seed parts: disconnect, protection, PSU, terminals, cable, glands, enclosure | EE | Panel RFQs currently omit build hardware |
| P2.2 | IO templates / channel counts, used vs spare rollup, qty > 1 device instances | Controls | Rack sizing still happens in Excel |
| P2.3 | Structured ratings and required datasheets; part detail page | EE, Controls | MPN + short description is not enough to select hardware |
| P2.4 | MPN purchase roll-up (installed + spare) | EE, TPM | Purchase qty is easy to misread |
| P2.5 | Engineer catalog-add request | EE | Electrical one-offs stay custom forever |
| P2.6 | Sourcing role; close open Engineer signup | TPM | Quote issuance and BOM edit are the same permission |
| P2.7 | Combined BOM+IO workbook; bulk IO CSV import | Controls | FR-72 / FR-54 remain the spreadsheet escape hatches |
| P2.8 | Vendor SKU on RFQ lines | TPM, EE | Distributor crosswalk is still manual |

### P3 — Close the quote loop and deepen layout

| ID | Work | Personas | Notes |
| --- | --- | --- | --- |
| P3.1 | RFQ status, sent date, response capture, vendor quote compare | TPM | FR-64; currently Post-MVP |
| P3.2 | Email draft / send log | TPM | FR-65 |
| P3.3 | Full-page RFQ wizard and multi-vendor issue | TPM | Needed once BOMs grow past the modal |
| P3.4 | Panel completeness checks | EE | After electrical catalog exists |
| P3.5 | Nested section layout tags, marker drag, layout snapshot for RFQ appendix | All | Already listed as later in the product brief |
| P3.6 | SSO, project membership enforcement, PDF cover sheet | TPM | Hosted-team follow-ons |

---

## 8. Proposed schedule

Assumes one engineer on QuoteIO, starting Monday 28 December 2026. Dates are planning targets, not commitments. Each slice should leave `main` usable.

### Next 2 weeks — 28 Dec 2026 to 8 Jan 2027  
**Theme: make RFQ packages sendable and IO maps trustworthy**

| Window | Deliverable | Backlog |
| --- | --- | --- |
| 28–31 Dec | RFQ create/export hardening: configuration-synced picker, BOM reload at submit, refuse empty packages, included-only vendor files, internal vs vendor export profile | P0.1, P0.2, P0.4 |
| 2–6 Jan | Freeze IO on the RFQ; protect RFQs from configuration delete; log RFQ create | P0.3, P0.6, T11 |
| 7–8 Jan | IO mapping warnings and IO-capable device picker | P0.5 |

**Exit criteria:** a coordinator can switch Beckhoff → Siemens in New RFQ and issue a Siemens package with Siemens lines; the downloaded vendor file contains only included lines and no internal prices; re-downloading an RFQ after an IO edit returns the original IO; a DI cannot be saved onto an occupied DO channel without a warning.

### Following 3 weeks — 11 Jan to 29 Jan 2027  
**Theme: make BOM, IO, and compare usable without Excel**

| Window | Deliverable | Backlog |
| --- | --- | --- |
| 11–15 Jan | Spare qty, location, panel ref, UOM on BOM and exports; custom-line edit and optional price | P1.1, P1.2 |
| 18–22 Jan | IO grid completeness, configuration-wide duplicates, composable filters | P1.3 |
| 25–29 Jan | Functional compare, IO/price on compare export, searchable add-part picker, new-project section guidance, Siemens/Safety seed cleanup | P1.4, P1.5, P1.7 |

**Exit criteria:** an electrical engineer can record spare qty and UOM on a cable or module; a controls engineer can review description/data type on the IO grid and compare `DI01` across configurations; a new project tells the user to create sections before adding BOM lines.

### February 2027  
**Theme: catalog coverage and quote tracking**

| Window | Deliverable | Backlog |
| --- | --- | --- |
| 1–12 Feb | Electrical catalog categories and Cell 12 panel seed; ratings and datasheet fields; part detail | P2.1, P2.3 |
| 15–19 Feb | IO templates, channel counts, used/spare rollup, qty > 1 instances | P2.2 |
| 22–26 Feb | RFQ number/status/due date/contact on the list; sourcing role; catalog-add request; vendor SKU | P1.6, P2.5, P2.6, P2.8 |

**Exit criteria:** Cell 12 Electrical Panel can be quoted with protection, PSU, and terminals from the approved catalog; a controls engineer can see spare DI/DO; a TPM can see due dates and vendor email without opening Admin.

### March 2027 and later  
**Theme: close the quote loop**

| Window | Deliverable | Backlog |
| --- | --- | --- |
| March | Quote response capture and vendor compare; email draft; full-page RFQ wizard | P3.1, P3.2, P3.3 |
| April | Panel completeness checks; combined BOM+IO workbook; bulk IO import; MPN purchase roll-up | P2.4, P2.7, P3.4 |
| Later | Nested layout tags, layout snapshot on RFQ, SSO, membership enforcement, PDF cover sheet | P3.5, P3.6 |

**Exit criteria:** a multi-vendor Cell 12 cycle can be issued, tracked, and awarded inside QuoteIO. Electrical CAD, PLC programming, and live vendor price feeds stay out of scope.

---

## 9. Suggested sequencing notes

- Do P0 before catalog expansion. A larger electrical catalog on top of empty-package RFQs and leaky vendor files would make quoting worse.
- P1.1 is cheap relative to its value: the spare/location/panel fields already exist in the schema.
- Seed and taxonomy cleanup (P1.7) should land with compare work, otherwise Beckhoff vs Siemens demos will keep looking incomplete.
- Quote response tracking is the TPM’s end state, but it should wait until issued packages are trustworthy.
- Keep electrical CAD, schematic drawing, and PLC tag export out of this plan. The persona gaps above are workbook and RFQ gaps, not CAD gaps.

---

## 10. Source map for the highest-severity items

| Finding | Primary source |
| --- | --- |
| RFQ picker ignores configuration dropdown | `src/app/(app)/projects/[id]/rfq/page.tsx`, `src/app/actions/rfq.ts` |
| Vendor export includes excluded lines and prices | `src/app/api/projects/[id]/rfq/[rfqId]/export/route.ts`, `src/lib/exports.ts` |
| IO export is live | `src/app/api/projects/[id]/rfq/[rfqId]/export/route.ts` |
| Category exclude is exact-match | `src/app/actions/rfq.ts` |
| IO save has no mapping validation | `src/app/actions/bom-io.ts` |
| Spare/location/panel unused | `prisma/schema.prisma`, `src/app/(app)/projects/[id]/bom/page.tsx`, `src/app/actions/bom-io.ts` |
| Compare keyed by manufacturer + MPN | `src/app/(app)/projects/[id]/compare/page.tsx` |
| Configuration delete cascades RFQs | `prisma/schema.prisma`, `src/app/(app)/projects/[id]/configurations/page.tsx` |
| Catalog has no panel commodities | `prisma/seed.ts`, `/library` |
| Vendor SKUs unused | `prisma/schema.prisma` (`ComponentVendorSku`) |
