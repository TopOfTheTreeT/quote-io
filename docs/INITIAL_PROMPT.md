# INITIAL_PROMPT — QuoteIO

Use this document as the authoritative starting brief for implementing **QuoteIO** — an automation hardware BOM, IO map, configuration compare, and vendor RFQ workbench. Repository path: `quote-io/`.

---

## 1. Executive summary

Build a web application that helps **automation controls engineers** and **manufacturing engineers** during the **design and purchasing phase** of a new automated robot cell (or broader automation line). The tool accelerates **hardware selection**, **BOM and IO map creation**, **configuration comparison** (e.g., Beckhoff vs. Siemens), and **RFQ package generation** for **approved vendors**.

**Primary deliverables from the app:**

1. Electrical / controls **BOM** (exportable)
2. **IO list / IO map** (exportable, linked to devices and cell sections where applicable)
3. **RFQ packages** (structured exports + optional cover letter / scope text), **one export per vendor**

**North-star outcome:** An engineer can stand up a project, model the cell by **sections**, optionally anchor those sections on an imported **3D cell layout**, attach **approved library hardware**, define **logical IO**, fork **configurations**, compare BOMs (and price/lead time when data exists), and export vendor-ready RFQs in one session.

---

## 2. Problem statement

During early machine design, engineers iterate on PLC families, robot OEMs, fieldbus topology, and panel content using spreadsheets, email threads, and fragmented PDF catalogs. That makes it hard to:

- Keep a single source of truth for BOM and IO
- Compare alternatives apples-to-apples
- Ensure only **company-approved** parts appear on RFQs
- Package consistent quote requests for integrators and distributors

This app is **not** a full electrical CAD, mechanical CAD authoring tool, or PLC programming environment in v1. It is a **structured design workbook** with a governed parts library, optional **3D layout context** for section placement, and export-oriented outputs.

---

## 3. Target users and personas

| Persona | Goals | Typical actions |
|--------|--------|------------------|
| **Controls engineer** | IO map, PLC/IO sizing, field devices, panel BOM | Add devices, map IO, compare PLC stacks, export IO + BOM |
| **Manufacturing / ME** | Cell layout, conveyors, guarding, mechanical interfaces | Import/upload layout CAD, place section labels on 3D model, define sections, attach mech-related devices, review BOM by area |
| **Purchasing / sourcing** (secondary) | RFQ issuance, quote comparison | Export RFQs, record vendor quotes against configurations |
| **Hardware librarian / lead engineer** (admin) | Maintain approved catalog | CRUD components, vendors, categories, approval status |

**Deployment (v1):** Single organization per deployment; shared **approved component library** and **vendor list**; **English UI**; optional catalog list prices in **USD** (manual entry). **Local auth** (email/password) for first deployment; SSO Post-MVP. Multi-tenant SaaS Post-MVP.

---

## 4. Product principles

1. **Library-first:** BOM lines should prefer catalog components; **custom line items** are allowed for engineers and admins, always visually distinct from catalog lines.
2. **Section-centric organization:** Hardware and IO are organized under user-defined **project sections** (tree), mirroring how engineers think about the cell.
3. **Configuration comparison:** Multiple **configurations** per project represent alternative stacks; diff-friendly views are first-class.
4. **Traceability:** IO points, devices, and BOM lines maintain stable IDs and revision-friendly exports.
5. **Export over polish:** RFQ and engineering exports (Excel/CSV/PDF) matter as much as in-app UX for v1.
6. **Spatial context when available:** The section tree remains the source of truth; the 3D layout provides **physical anchors** (labels) that help teammates and vendors understand where hardware and IO apply in the cell.

---

## 5. Refined domain model (conceptual)

### 5.1 Organization-scoped assets

- **Vendor** — approved supplier (integrator, distributor, OEM channel).
- **Component category** — hierarchical taxonomy (e.g., PLC → CPU; Robot → 6-axis; Sensor → Inductive).
- **Component (catalog item)** — approved part with attributes:
  - Manufacturer, MPN, description, category
  - Default unit of measure; optional **list price** and **typical lead time** (manual entry only in MVP—no vendor API or automated price feeds)
  - **IO template** (optional): default digital/analog/safety IO counts or explicit channel definitions the part “provides” or “requires”
  - **Vendor SKUs / cross-refs** (optional)
  - Approval status, notes, datasheet URL
- **Component bundle** (optional v1.1) — curated kit (e.g., “Beckhoff coupler + 4 DI modules”).

### 5.2 Project

- **Project metadata:** name, customer/site (optional), description, target dates, revision label, tags, free-form notes.
- **Section tree:** user-created nodes (e.g., Conveyance, Robot, Storage Rack, Cell Guarding, Electrical Panel). Unlimited nesting.
- **Configuration:** named variant within a project (e.g., “Config A — Beckhoff”, “Config B — Siemens”). Exactly one may be marked **baseline** for comparisons.
- **Project member roles** (if auth exists): Owner, Editor, Viewer.
- **Layout model (optional):** one active **3D layout** per project representing the cell geometry (see §5.6). Layout is **project-scoped**, not per configuration—physical placement does not change when comparing Beckhoff vs. Siemens stacks.

### 5.3 Hardware placement (per configuration)

- **BOM line / device instance:** reference to catalog component (or custom line), quantity, section assignment, optional:
  - Tag / device name (e.g., `CONV1_VFD`, `RB01`)
  - Location note, spare qty, mount/panel reference
  - Links to **IO points** this instance owns or terminates

### 5.4 IO model (per configuration)

- **IO point** — logical signal, not necessarily a physical channel yet:
  - Type: DI, DO, AI, AO, Safety DI/DO, Ethernet/IP device, Profinet device, Robot signal, Other
  - Name / tag (e.g., `Gripper_Closed`, `PartPresent_PickLoc`)
  - Direction, optional datatype (BOOL, INT, REAL), debounce / notes
  - Section assignment (same tree as hardware)
  - Optional link to **device instance** and **channel** (e.g., “Terminal X on IO module Y”) — may be nullable in early design
- **IO map view:** filter by section, type, device, unassigned signals.

**Refinement — relationship between BOM and IO:**

- Adding certain catalog components may **suggest** IO points from templates (user accepts/edits).
- IO points can exist **without** a device (early conceptual IO list) and be **allocated** later; unassigned IO **must** appear in exports and RFQs when included, with explicit **device-not-assigned** status (§8.2)—never block RFQ export for unassigned IO.
- BOM export and IO export must be joinable via shared tags / device instance IDs.

### 5.5 RFQ

- **RFQ package** — **one vendor per RFQ**; snapshot of a configuration after user **line-item selection**:
  - Default: all BOM lines in configuration; user may **exclude categories** (component taxonomy) and/or **toggle off individual rows**
  - Line items derived from BOM (with catalog MPN, qty, notes)
  - Optional IO attachment (summary or full list); unassigned IO **included** with clear **device-not-assigned** indication
  - Cover scope text, requested quote-by date, incoterms placeholder; export header text **QuoteIO** (organization logo on exports Post-MVP)
- **Quote record** (optional v1 / recommended v1.1): vendor response metadata (total price, lead time, validity date, attachment).

### 5.6 3D layout & section location tags

**Purpose:** Tie the logical **section tree** to **physical locations** on a cell layout so users can see where “Conveyance”, “Robot”, “Storage Rack”, etc. sit in space—without editing CAD inside the app.

- **Layout asset**
  - Uploaded file stored per project with metadata: filename, upload date, uploader, optional revision label, notes.
  - **Viewer format:** Browser renders **glTF / GLB** (converted on upload from common exchange formats).
  - **Supported uploads (layout MVP):** **STEP only** (`.stp`/`.step`). STL, OBJ, IGES, and native CAD integrations are Post-MVP.
  - **Units:** Read unit/scale metadata from the conversion pipeline when available; display and stored coordinates in **millimeters** when known. Warn if scale or origin changes may invalidate existing markers after re-upload.
  - Replacing the layout creates a new **layout revision**; existing section markers are retained in model coordinates when possible.

- **Section location tag (marker)**
  - A user-placed **label anchor** bound to exactly one **section** node in the project tree.
  - Stored as **3D position** (and optional **surface normal** for label offset) in the layout’s coordinate system—typically from raycast “click on model” placement.
  - **Display:** Always-visible or hover-visible **label** showing the section **display name** (optional shorter label override Post-MVP); color/icon may follow section or org palette.
  - **MVP:** markers may attach only to **top-level sections** (direct children of the project section root)—e.g. Conveyance, Robot—not to nested subsections. Post-MVP: nested section tags, multiple layout views.
  - A section may have **zero, one, or many** markers; markers are **never required**.
  - Markers are **project-scoped** (shared across configurations).

- **Interaction contracts**
  - Select section in tree → highlight all markers for that section in 3D; optionally zoom/focus camera.
  - Click marker in 3D → select section in tree and apply section filter in BOM/IO views when those panels are open.
  - “Add location tag” mode: user picks a section, then clicks the model to drop a marker; drag to reposition (optional Post-MVP: snap to face).

- **Exports**
  - RFQ / BOM / IO exports unchanged; optional **layout snapshot** image with markers in Post-MVP.
  - MVP export of marker list: `SectionPath`, `MarkerLabel`, `X`, `Y`, `Z`, `NormalX`, `NormalY`, `NormalZ`, `LayoutRevision` (CSV).

**Explicitly out of scope for layout:** editing solid models, assemblies, constraints, PMIs, clash detection, or automatic section detection from CAD structure.

---

## 6. Core user workflows

### WF-1: Create project and structure cell

1. User creates project and enters metadata.
2. User creates section tree (templates optional later: “Standard pick-and-place cell”).
3. User creates one or more configurations.

**Acceptance:** Section tree supports reorder, rename, nest, delete (with confirmation if items attached).

### WF-2: Add hardware from approved library

1. User selects configuration and section.
2. User searches/browses catalog by category, manufacturer, or keyword.
3. User adds component with qty and optional tag.
4. System offers IO template suggestions if defined.

**Acceptance:** BOM rolls up by section and entire configuration; custom lines clearly marked.

### WF-3: Define IO map

1. User adds IO points to section (or imports from template).
2. User links IO to device instances when known.
3. User views validation: unlinked IO, duplicate tags, type mismatches (soft warnings).

**Acceptance:** IO list export columns documented in §8.

### WF-4: Compare configurations

1. User opens comparison view for 2+ configurations in same project.
2. Sees:
   - BOM diff (added/removed/changed qty)
   - IO count diff by type
   - Price/lead-time rollup **when** catalog or quote data exists

**Acceptance:** Comparison is deterministic and exportable (summary table).

### WF-5: Generate RFQ package

1. User selects **one configuration** and **one vendor** (separate RFQ per vendor if multiple vendors needed).
2. User reviews BOM lines: exclude by **component category** and/or **deselect individual rows** (unchecked lines omitted from RFQ).
3. User optionally attaches IO list (full or summary); unassigned IO rows remain allowed and are labeled as not linked to a device.
4. System generates RFQ document set (BOM + optional IO + scope/terms template).
5. User downloads Excel/CSV (ZIP if multiple files).

**Acceptance:** RFQ uses only **approved** catalog items unless user has override permission; export identifies **QuoteIO** and reflects line-item inclusion choices.

### WF-6: Maintain library (admin)

1. Admin CRUDs vendors and components.
2. Admin sets approval status (draft / approved / deprecated).
3. Deprecated parts remain on old projects but cannot be added to new BOM lines (configurable).

### WF-7: Import 3D layout and place section location tags

1. User opens the project **Layout** workspace (optional step; project can exist without a layout).
2. User uploads a cell layout file (e.g., exported STEP from mechanical CAD).
3. System converts/processes for web viewing and shows orbit/pan/zoom **3D viewer**.
4. User creates or confirms the **section tree** (WF-1); section names drive marker labels.
5. User enters **tag placement mode**, selects a section (e.g., “Conveyance”), and clicks a point on the model; system places a **section location tag** with that section’s name at the hit location.
6. User repeats for Robot, Storage Rack, Cell Guarding, Electrical Panel, etc.
7. User reopens Layout later to reposition or add markers on **top-level sections only** (MVP).

**Acceptance:**

- Without a layout, all other workflows (BOM, IO, RFQ) function normally; **markers are never required**.
- With a layout, every marker visibly identifies its section; tree ↔ 3D selection stays in sync; nested sections exist in BOM/IO but **cannot** receive layout tags until Post-MVP.
- Layout file size limits and conversion failures surface clear errors (see NFR-7).

---

## 7. Functional requirements

Requirements are labeled **FR-#** with priority **MVP** or **Post-MVP**.

### 7.1 Authentication & authorization

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-1 | MVP | **Local auth:** email/password sign-up/sign-in (hashed passwords, secure session or JWT). SSO Post-MVP. |
| FR-2 | MVP | Roles: Admin (library + all projects), Engineer (create/edit projects), Viewer (read-only). |
| FR-3 | Post-MVP | Audit log for library changes and RFQ exports. |

### 7.2 Component library

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-10 | MVP | CRUD for vendors and component categories (admin). |
| FR-11 | MVP | CRUD for components with manufacturer, MPN, description, category, UOM, approval status. |
| FR-12 | MVP | Search and filter catalog (manufacturer, category, keyword, approval status). |
| FR-13 | MVP | Optional fields: list price, typical lead time, datasheet URL, internal part number—all **manually entered** in MVP. |
| FR-14 | Post-MVP | Component IO templates and bundles. |
| FR-15 | Post-MVP | Import catalog via CSV with validation report. |
| FR-16 | Post-MVP | Attach files (datasheets) to components. |

### 7.3 Projects & sections

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-20 | MVP | CRUD projects with metadata (§5.2). |
| FR-21 | MVP | Section tree: create, rename, nest, reorder, delete with safeguards. |
| FR-22 | MVP | List/dashboard of projects with status (draft/active/archived). |
| FR-23 | Post-MVP | Duplicate project or duplicate configuration. |
| FR-24 | Post-MVP | Project templates with pre-built section trees. |

### 7.4 Configurations

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-30 | MVP | Multiple configurations per project; each has independent BOM and IO. |
| FR-31 | MVP | Mark one configuration as baseline for compare UI. |
| FR-32 | MVP | Configuration compare view (BOM + IO summary diff). |
| FR-33 | Post-MVP | Clone configuration within project. |

### 7.5 BOM / device instances

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-40 | MVP | Add catalog component to configuration with qty and section. |
| FR-41 | MVP | Optional per-instance tag and notes. |
| FR-42 | MVP | Custom BOM line (non-catalog) with description, MPN text, qty — **Engineer** and **Admin**; clearly flagged in UI and exports. |
| FR-43 | MVP | BOM views: by section (tree roll-up), flat list, by manufacturer. |
| FR-44 | Post-MVP | Spare quantity rules and panel DIN-rail grouping. |

### 7.6 IO list

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-50 | MVP | CRUD IO points with type, direction, name/tag, section. |
| FR-51 | MVP | Optional association to device instance (nullable). |
| FR-52 | MVP | Filters and sort; highlight **unassigned device** IO and duplicate tags; unassigned IO **allowed** in exports/RFQ with explicit status (see §8.2). |
| FR-53 | Post-MVP | Apply IO naming convention validator (regex per org settings). |
| FR-54 | Post-MVP | Bulk import IO from CSV. |

### 7.7 RFQ generation

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-60 | MVP | Create **one RFQ per vendor** from a configuration; repeat flow for additional vendors as needed. |
| FR-61 | MVP | RFQ line-item picker: include/exclude by **component category** and **per-row checkbox**; export only selected lines. |
| FR-62 | MVP | Optional include IO list (full or summary); unassigned IO included when selected, with **DeviceAssigned** / equivalent indicator. |
| FR-63 | MVP | Download as Excel and/or CSV; PDF optional Post-MVP. |
| FR-64 | Post-MVP | Store quote responses and compare across vendors. |
| FR-65 | Post-MVP | Email draft to vendor (integration). |

### 7.8 Exports (engineering)

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-70 | MVP | Export BOM (Excel/CSV) per configuration. |
| FR-71 | MVP | Export IO list (Excel/CSV) per configuration. |
| FR-72 | Post-MVP | Combined “BOM + IO” workbook with multiple sheets and cross-links. |
| FR-73 | Post-MVP | Export comparison report between configurations. |

### 7.9 UX & navigation

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-80 | MVP | App shell: Projects, Library (read for engineers), Admin (library edit). |
| FR-80a | MVP | Project workspace tabs: Overview, Sections, Configurations, BOM (per config), IO (per config), Compare, RFQs. **Layout** tab appears when layout feature is enabled (Post-MVP). |
| FR-81 | MVP | Responsive layout usable on laptop (desktop-first). |
| FR-82 | Post-MVP | Keyboard-friendly tables and quick-add for IO/BOM. |

### 7.10 3D layout & section location tags

| ID | Priority | Requirement |
|----|----------|-------------|
| FR-90 | Post-MVP | Upload and store one **active** layout model per project; optional layout revision history. |
| FR-91 | Post-MVP | Convert **STEP** uploads to **glTF/GLB** for in-browser viewing (async job with progress/error state). |
| FR-92 | Post-MVP | 3D viewer: orbit, pan, zoom, fit-to-model, standard view presets (iso, top, front). |
| FR-93 | Post-MVP | CRUD **section location tags**: associate marker with **top-level section only** (MVP); position via click-to-place on model surface. |
| FR-94 | Post-MVP | Render marker **labels** using section name at placed position; distinct styling per section. |
| FR-95 | Post-MVP | Bi-directional linking: tree selection highlights markers; marker click selects section in tree. |
| FR-96 | Post-MVP | Multiple markers per section; delete and reposition markers. |
| FR-97 | Post-MVP | Viewer read-only for Viewer role; Editors+ can upload layout and edit markers. |
| FR-98 | Post-MVP | Export section marker table (CSV) per §5.6. |
| FR-99 | Post-MVP | Tags on **nested** sections; **multiple layout views** per project. |
| FR-99a | Later | Drag-to-reposition markers; “focus camera on section”; PNG/PDF snapshot of layout + markers for RFQ appendix. |
| FR-100 | Later | Map BOM device instance or IO point to a marker offset (device-level pins on layout)—only if product owner requests after section tags ship. |

**Note:** Layout is **Post-MVP** relative to Milestone 1 BOM/IO core, but is **in scope** for the product—schedule as **Milestone 2b** (see §15) before or in parallel with RFQ hardening.

---

## 8. Export column specifications (MVP)

Implementers should treat these as contract tests for exports.

### 8.1 BOM export columns

`SectionPath`, `Tag`, `Manufacturer`, `MPN`, `Description`, `Quantity`, `UOM`, `CatalogId`, `CustomLineFlag`, `UnitPrice` (if present), `ExtendedPrice` (calc), `LeadTimeDays` (if present), `Notes`

### 8.2 IO export columns

`SectionPath`, `IOTag`, `Type`, `Direction`, `DataType`, `Description`, `DeviceAssigned` (`Yes`/`No`), `DeviceTag`, `DeviceMPN`, `ChannelRef`, `Notes`

### 8.3 RFQ export

BOM columns plus: `ProductName` (`QuoteIO`), `VendorName`, `ProjectName`, `ConfigurationName`, `RFQDate`, `RequestedBy`, `QuoteByDate`, `ScopeNotes`, `IncludedOnRFQ` (`Yes`/`No` for BOM rows; IO sheet uses `DeviceAssigned`)

### 8.4 Section location tag export (Post-MVP)

`ProjectName`, `LayoutRevision`, `SectionPath`, `SectionId`, `MarkerId`, `Label`, `X`, `Y`, `Z`, `NormalX`, `NormalY`, `NormalZ`, `PlacedBy`, `PlacedAt`

---

## 9. Example seed content (for dev/demo)

Provide seed data for one fictional project:

**Project:** “Cell 12 — Pick from Infeed, Place to Rack”

**Sections:**

- Conveyance
- Robot
- Storage Rack
- Cell Guarding
- Electrical Panel

**Configuration A (Beckhoff):** sample PLC, coupler, DI/DO modules, VFD, safety relay, selected sensors.

**Configuration B (Siemens):** analogous stack with different MPNs and IO counts.

**IO examples:**

- `Close_Gripper` (DO)
- `Gripper_Open` (DI), `Gripper_Closed` (DI)
- `PartPresent_ConvPick` (DI)
- `RackSlot01_PartPresent` (DI)

**Layout (demo):** Optional lightweight GLB of a simplified cell; section tags at conveyance infeed, robot base, rack bay, panel enclosure.

---

## 10. Non-functional requirements

| ID | Requirement |
|----|-------------|
| NFR-1 | **Data integrity:** Foreign keys between project, configuration, section, BOM, IO; no orphan BOM on section delete without user choice (move or delete). |
| NFR-2 | **Performance:** Catalog search < 300 ms p95 for 10k components; project BOM/IO views < 500 ms p95 for 2k lines. |
| NFR-3 | **Availability:** Suitable for team internal hosting; target 99.5% if cloud-hosted. |
| NFR-4 | **Security:** HTTPS, hashed passwords, RBAC, prepared statements / ORM, no secrets in client. |
| NFR-5 | **Backup:** Daily DB backup if hosted; export-only mode still works if library is read-only. |
| NFR-6 | **Accessibility:** WCAG 2.1 AA for primary flows (tables may use exceptions with documented workarounds). |
| NFR-7 | **Layout processing:** Upload max file size configurable (default 150 MB); conversion timeout with retriable job; document supported STEP assembly size/complexity in project README after a conversion spike. |
| NFR-8 | **3D viewer:** Acceptable frame rate on integrated GPU for models up to ~5M triangles (simplify mesh on import if needed). |

---

## 11. Out of scope (v1)

- **Mechanical CAD authoring** (modeling parts/assemblies in-app); **in scope** is import + view + section **annotation** only (§5.6)
- Electrical schematic drawing, wire numbering, or panel layout CAD
- PLC programming, tag export to Studio 5000 / TIA Portal / TwinCAT
- Automatic parsing of CAD assembly structure into sections (manual tagging only in v1)
- Real-time vendor API pricing and automated price feeds (**manual catalog price/lead time entry only** in MVP)
- Full procurement / PO issuance
- Multi-language UI (English only v1)
- Mobile-native apps

---

## 12. Suggested technical direction (non-binding)

Choose a stack that optimizes for rapid CRUD, relational data, and strong export support. Example:

- **Frontend:** React/Next.js or similar SPA with data tables and tree components
- **Backend:** REST or tRPC API with relational DB (PostgreSQL)
- **Auth:** Local email/password; session or JWT with role middleware
- **Exports:** Server-side Excel generation (e.g., exceljs, openpyxl)
- **3D layout (Post-MVP):** Client viewer (e.g., Three.js or equivalent) over glTF; server-side **STEP → GLB** conversion pipeline (toolchain choice documented in README); store original STEP + derived GLB in object storage

**Implementer should:**

1. Propose schema (ERD) aligning with §5 before coding features.
2. Deliver MVP vertically sliced: Project + Sections + one Configuration + BOM + IO + Excel export.
3. Add Compare and RFQ immediately after MVP slice is stable.
4. Include minimal seed script per §9.

---

## 13. UI wireframe notes (low fidelity)

1. **Projects dashboard** — table/cards, “New project”
2. **Project overview** — metadata edit, configuration list, quick stats (device count, IO counts by type)
3. **Section tree panel** — persistent left nav inside project; selections filter BOM/IO tables
4. **BOM table** — add from catalog drawer, inline qty edit
5. **IO table** — add row, link device dropdown
6. **Compare** — side-by-side or unified diff table with filters
7. **RFQ wizard** — steps: configuration → **single vendor** → line items (category filters + per-row include) → optional IO → download
8. **Layout** — upload panel + 3D canvas; left section tree; toolbar: “Place section tag”, “Fit all”, visibility toggles for labels/markers

---

## 14. Success metrics (product)

- Time to produce first BOM + IO export < 30 minutes for a greenfield user (with training doc)
- ≥ 90% of BOM lines sourced from approved catalog on pilot projects
- Engineers run ≥ 2 configurations on ≥ 50% of projects during pilot

---

## 15. Implementation milestones

### Milestone 1 — Foundation (MVP core)

- Auth + roles
- Library read + admin CRUD
- Project + section tree
- Single configuration BOM + IO CRUD
- BOM + IO CSV/Excel export

### Milestone 2 — Comparison & RFQ

- Multiple configurations + compare view
- RFQ package generation

### Milestone 2b — 3D layout & section tags

- Layout upload + conversion pipeline + viewer
- Section location tag CRUD and tree ↔ 3D linking
- Marker CSV export

### Milestone 3 — Hardening

- Seed data, validation rules, duplicate project/config, import catalog CSV
- Polish: dashboard stats, deprecation rules, audit log (if scoped)

---

## 16. Agent execution instructions

When picking up this project in `quote-io/`:

1. **Read this entire file** before schema or feature work.
2. **Scaffold the repository** with README, license placeholder, `.env.example`, and docker-compose for Postgres if applicable.
3. **Design the database schema** and review it against §5 and §7 before UI work.
4. **Build Milestone 1** end-to-end with tests for export column contracts (§8).
5. **Use realistic automation terminology** in UI labels (e.g., “MPN”, “IO point”, “Configuration”, not generic ecommerce terms).
6. **Do not** expand into mechanical CAD **authoring**, electrical CAD, or PLC scope (§11). **Do** implement layout **import + section location tags** per §5.6 and §7.10 when building Milestone 2b.

---

## 17. Glossary

| Term | Meaning |
|------|---------|
| **BOM** | Bill of materials — hardware list for the controls/electrical scope |
| **Configuration** | A variant hardware/IO stack for the same project |
| **IO point** | Logical input/output signal used in controls design |
| **Section** | User-defined area of the machine/cell (tree node) |
| **Layout model** | Imported 3D cell geometry for spatial reference (project-scoped) |
| **Section location tag** | User-placed label/marker on the layout tying a 3D point to a section |
| **Catalog component** | Approved library part with manufacturer MPN |
| **RFQ** | Request for quotation package sent to vendors |

---

*QuoteIO — project kickoff specification.*