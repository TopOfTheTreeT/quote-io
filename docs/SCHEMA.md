# QuoteIO database schema

Reviewed against INITIAL_PROMPT §5 (domain model) and §7 (functional requirements) before UI work.

## Design choices

- Relational model with foreign keys (NFR-1). SQLite is the local default because this workstation has no Docker/Postgres; `docker-compose.yml` remains the hosted Postgres path. Prisma keeps the schema portable.
- Stable string IDs (`cuid`) for BOM lines, IO points, sections, and configurations so exports stay revision-friendly (§4.4).
- Catalog components are referenced by BOM lines; custom lines store manufacturer/MPN/description on the line and set `isCustom`.
- IO points may exist without a device (`bomLineId` nullable). Exports always emit `DeviceAssigned` as `Yes`/`No`.
- Sections form an unlimited tree via `parentId`. Top-level nodes have `parentId = null` (no synthetic root row).
- Configurations own independent BOM and IO. Exactly one baseline per project is enforced in application logic.
- Layout is project-scoped. `LayoutRevision` stores the original STEP, derived GLB, conversion status, and units. `SectionMarker` stores millimeter coordinates on the active revision. Markers attach only to top-level sections in Milestone 2b.
- RFQ tables are included so Milestone 2 can attach without a remodel.
- `AuditLog` records library changes, RFQ create/export, catalog import, and layout uploads.
- Roles: `User.role` is org-wide (Admin / Engineer / Viewer). `ProjectMember` is optional collaboration metadata for later.

## Entity relationship (logical)

```
User 1──* Project (createdBy)
User 1──* ProjectMember *──1 Project
User 1──* Rfq (requestedBy)
User 1──* LayoutRevision (uploadedBy)
User 1──* SectionMarker (placedBy)
User 1──* AuditLog

Vendor 1──* ComponentVendorSku *──1 Component
Vendor 1──* Rfq

ComponentCategory 1──* ComponentCategory (parent)
ComponentCategory 1──* Component
Component 1──* BomLine

Project 1──* Section
Project 1──* Configuration
Project 1──* Rfq
Project 1──* LayoutRevision
Section 1──* Section (parent)
Section 1──* BomLine
Section 1──* IoPoint
Section 1──* SectionMarker
LayoutRevision 1──* SectionMarker

Configuration 1──* BomLine
Configuration 1──* IoPoint
Configuration 1──* Rfq
BomLine 1──* IoPoint (optional device assignment)

Rfq 1──* RfqLine *──1 BomLine (optional after snapshot)
Rfq 1──* RfqIoPoint
```

## Tables

| Table | Spec | Notes |
| --- | --- | --- |
| User | FR-1, FR-2 | email, passwordHash, role |
| Vendor | FR-10 | approved supplier list |
| ComponentCategory | FR-10 | hierarchical taxonomy |
| Component | FR-11–13 | manufacturer, MPN, UOM, approval, optional price/lead time/datasheet/image/IPN |
| ComponentVendorSku | §5.1 | optional vendor cross-refs |
| Project | FR-20, FR-22 | metadata + draft/active/archived |
| ProjectMember | §5.2 | Owner / Editor / Viewer |
| Section | FR-21 | tree, sortOrder |
| Configuration | FR-30, FR-31 | independent BOM/IO, baseline flag |
| BomLine | FR-40–43 | catalog or custom, qty, tag, section |
| IoPoint | FR-50–52 | type, direction, tag, optional device/channel |
| Rfq / RfqLine / RfqIoPoint | FR-60–62 | one vendor per RFQ; per-line inclusion; BOM and IO snapshot at issue time; configuration delete is blocked while RFQs exist |
| LayoutRevision | FR-90–91 | STEP original + GLB, conversion status, one active revision |
| SectionMarker | FR-93–96 | top-level section tag, XYZ + optional normal, millimeters |
| AuditLog | FR-3 / M3 | library, RFQ export, import, layout events |

## Integrity rules

- Deleting a section that still owns BOM or IO requires an explicit user choice: move children/items to the parent (or another section) or delete the attached items (NFR-1, FR-21).
- Deprecated catalog parts remain on existing BOM lines and cannot be added to new lines (FR / WF-6).
- RFQ export includes only approved catalog items unless the actor is Admin (WF-5). Custom lines stay visually and export-flagged (`CustomLineFlag`).
- Unassigned IO never blocks export or RFQ (FR-52, §8.2).

## Export contracts

BOM, IO, RFQ, compare, and section-marker column lists live in `src/lib/export-columns.ts` and are covered by `src/lib/exports.test.ts`. Vendor RFQ files use `RFQ_VENDOR_EXPORT_COLUMNS`; internal RFQ files keep the full BOM price columns.
