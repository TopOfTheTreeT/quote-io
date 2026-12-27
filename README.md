# QuoteIO

QuoteIO is a workbench for automation controls and manufacturing engineers. It keeps a governed hardware library, project section trees, configuration BOMs, IO maps, configuration comparison, and vendor RFQ packages in one place.

This repository implements **Milestone 1** (auth, library, projects, sections, BOM, IO, CSV/Excel export) and the immediate follow-on **Milestone 2** slice (multiple configurations, compare, RFQ). 3D layout import and section location tags are Milestone 2b and are not in this build.

## Stack

- Next.js App Router, React, TypeScript
- Prisma ORM
- Local SQLite by default (this environment has no Docker/Postgres)
- Optional Postgres via `docker-compose.yml` for team hosting
- Local email/password auth with Admin / Engineer / Viewer roles
- Server-side CSV and Excel exports (`exceljs`)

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

Seed project: **Cell 12 — Pick from Infeed, Place to Rack**, with Beckhoff and Siemens configurations.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the app |
| `npm test` | Export column contract tests (§8) |
| `npm run db:seed` | Reload demo users, library, and Cell 12 |
| `npm run build` | Production build |

## Postgres (optional)

Docker is not required for local use. When Docker is available:

```bash
docker compose up -d
```

Then switch `prisma/schema.prisma` datasource provider to `postgresql`, set `DATABASE_URL` to the compose URL, install `@prisma/adapter-pg` and `pg`, and update `src/lib/db.ts` to use the Postgres adapter.

## Export contracts

BOM, IO, and RFQ downloads use the column lists in INITIAL_PROMPT §8. Unassigned IO is exported with `DeviceAssigned=No`. Custom BOM lines are flagged with `CustomLineFlag=Yes`.

## Out of scope in this build

- 3D layout upload, STEP conversion, and section location tags (Milestone 2b)
- SSO, catalog CSV import, quote response tracking
- Electrical CAD, PLC programming, mechanical CAD authoring
