# QuoteIO

QuoteIO is a workbench for automation controls and manufacturing engineers. It keeps a governed hardware library, project section trees, configuration BOMs, IO maps, configuration comparison, vendor RFQ packages, and optional 3D cell layout tags in one place.

This repository implements Milestone 1 (auth, library, projects, sections, BOM, IO, CSV/Excel export), Milestone 2 (multiple configurations, compare, RFQ), Milestone 2b (STEP layout upload, GLB viewing, section location tags), and Milestone 3 (seed layout, validation, duplicate project/configuration, catalog CSV import, deprecation defaults, audit log).

## Stack

- Next.js App Router, React, TypeScript
- Prisma ORM
- Local SQLite by default (this environment has no Docker/Postgres)
- Optional Postgres via `docker-compose.yml` for team hosting
- Local email/password auth with Admin / Engineer / Viewer roles
- Server-side CSV and Excel exports (`exceljs`)
- STEP → GLB conversion with `occt-import-js` (OpenCascade WASM), stored in millimeters
- In-browser layout viewing with Three.js

Schema notes: [`docs/SCHEMA.md`](docs/SCHEMA.md)

## Quick start

```bash
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo accounts

Password for all seeded users: `QuoteIO-Demo-2026`

| Email | Role |
| --- | --- |
| admin@quoteio.local | Admin |
| engineer@quoteio.local | Engineer |
| viewer@quoteio.local | Viewer |

Seed project: **Cell 12 — Pick from Infeed, Place to Rack**, with Beckhoff and Siemens configurations and a simplified demo layout with section tags.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the app |
| `npm test` | Export column contract tests (§8) |
| `npm run db:seed` | Reload demo users, library, Cell 12, and demo layout |
| `npm run build` | Production build |

## Layout conversion

Upload a `.stp` / `.step` file on the project Layout tab. QuoteIO stores the original STEP, converts it to GLB with `occt-import-js`, and serves the GLB to the Three.js viewer. Conversion requests millimeters. Default upload limit is 150 MB (`LAYOUT_UPLOAD_MAX_MB`).

Conversion spike on this workstation: the bundled `testdata/cube.stp` sample converts successfully. Assemblies with very large triangle counts may need coarser tessellation; the current pipeline uses the importer defaults. Failed conversions keep the original STEP and surface the error on the Layout tab, with Retry conversion for editors.

Replacing a layout creates a new revision and copies existing markers in model coordinates. Confirm scale and origin after re-upload.

Uploaded files live under `uploads/layouts/` and are gitignored.

## Postgres (optional)

Docker is not required for local use. When Docker is available:

```bash
docker compose up -d
```

Then switch `prisma/schema.prisma` datasource provider to `postgresql`, set `DATABASE_URL` to the compose URL, install `@prisma/adapter-pg` and `pg`, and update `src/lib/db.ts` to use the Postgres adapter.

## Export contracts

BOM, IO, RFQ, compare, and section-marker downloads use the column lists in INITIAL_PROMPT §8. Unassigned IO is exported with `DeviceAssigned=No`. Custom BOM lines are flagged with `CustomLineFlag=Yes`. RFQ packages snapshot BOM and attached IO at issue time. Vendor RFQ files include only eligible included lines and omit `CatalogId`, `UnitPrice`, `ExtendedPrice`, and `LeadTimeDays`. Internal RFQ downloads keep those fields and write `IncludedOnRFQ` as `Yes` or `No`. RFQ CSV downloads with an IO attachment are packaged as a ZIP of BOM and IO files. Empty packages cannot be downloaded.

## Out of scope in this build

- SSO, quote response tracking, nested-section layout tags
- Electrical CAD, PLC programming, mechanical CAD authoring
- Drag-to-reposition markers and layout snapshot images

## License

This project is licensed under the [MIT License](LICENSE).
