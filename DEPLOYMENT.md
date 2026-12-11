# Deployment and Release Guide

This document records the existing hosting topology and the controlled release procedure. A production release is complete only after the deployed commit, database migration result and smoke-test evidence are recorded.

## Existing deployment topology

The repository already has two Git-connected Vercel projects and one active Supabase PostgreSQL project:

| Component | Existing project | Framework / runtime | Production domain |
| --- | --- | --- | --- |
| Web client | `library-management-system` | Vite, Node.js 26.x | [library-management-system-da-bri-tech.vercel.app](https://library-management-system-da-bri-tech.vercel.app) |
| API | `library-management-api` | NestJS on Vercel Functions, Node.js 22.x | [library-management-api-da-bri-tech.vercel.app](https://library-management-api-da-bri-tech.vercel.app) |
| Database | `Library Management` | Supabase PostgreSQL 17 | Private database endpoint |

PR #6 was merged to `main` as `589b2ae5714657d17aa2e0874719574534e81298`. The API production deployment is READY on that commit and owns the production API alias. The client deployment was rejected with HTTP 402 because the account exceeded Vercel's free-plan daily deployment limit (more than 100 deployments; retry window reported as 24 hours); the client production domain still serves `c3865e37f7b4958be2a1ce9d333a92bac9eac134`.

### API deployment (Vercel + NestJS)

The existing API project is configured with the NestJS framework preset. Vercel detects `api/src/main.ts` as the NestJS entry point and deploys the application as a single Vercel Function (Lambda/Fluid compute). The existing production deployment is type `LAMBDAS`, region `iad1`, Node.js `22.x`.

Keep the API project's root directory set to `api`. Vercel's NestJS integration recognizes the conventional `src/main.ts` entry point and the existing Nest bootstrap; do not add a second serverless wrapper or a competing `vercel.json` unless a verified platform requirement calls for it.

References:
- [Vercel: NestJS on Vercel](https://vercel.com/docs/frameworks/backend/nestjs)
- [Vercel: NestJS deployment guide](https://vercel.com/kb/guide/ship-a-nestjs-app-on-vercel)

Set these server-side environment variables on the API project:

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Runtime PostgreSQL connection. Use the provider's transaction-pooler URL where appropriate. |
| `JWT_SECRET` | Yes | Strong, random signing secret; never reuse a test secret. |
| `CORS_ORIGINS` | Yes | Comma-separated exact browser origins, including scheme. Production API startup fails closed when missing. |
| `DIRECT_URL` | Yes for migrations | Direct/session-pooler connection used by Prisma migration commands. |
| `OBSERVE_APP_KEY` | Optional | NestJS Observe key. |
| `OBSERVE_APP_SECRET` | Optional | NestJS Observe secret. |

The Vercel API production environment contains `DATABASE_URL`, `JWT_SECRET` and the configured `CORS_ORIGINS=https://library-management-system-da-bri-tech.vercel.app`. `DIRECT_URL` is still absent; it is required for future Prisma CLI migrations but was not needed for the completed migration operation described below. Do not retrieve, print or commit secret values.

### Web client deployment (Vercel + Vite)

Keep the client project's root directory set to `client`.

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |
| Browser environment variable | `VITE_API_URL=https://library-management-api-da-bri-tech.vercel.app` |

The production `VITE_API_URL` is already configured to the API production domain. The committed `client/vercel.json` rewrites application routes to `index.html`, so direct navigation to routes such as `/books/:id`, `/my-requests` and `/admin` resolves through the SPA.

The client Vercel project also contains `DATABASE_URL` and `JWT_SECRET` environment variables. The client application uses `VITE_API_URL`; these server credentials are not needed by browser code and should be removed from the client project after confirming no build integration depends on them. They are not prefixed with `VITE_` and therefore are not automatically exposed to browser code.

Do not put API secrets in client environment variables. Vite exposes variables prefixed with `VITE_` to browser code.

## Database release procedure

The connected Supabase project is ACTIVE_HEALTHY. Read-only SQL inspection confirmed the current catalog and loan data exists (4 genres, 16 books, 3 users, 3 loans, 1 borrow request and 0 bookings). Do not reset or reseed this database as a deployment shortcut.

### Existing production migration-history reconciliation

The production database already contains the borrow-request and booking tables, enum values, foreign keys and indexes. They were recorded in Supabase migration history as `add_borrow_requests_and_bookings`, but the matching repository migration `20261211090000_add_borrow_requests_and_bookings` is absent from Prisma's `_prisma_migrations` history.

Read-only inspection confirmed that the live BorrowRequest, Booking and Space tables, enum values, columns, indexes and foreign keys match `api/prisma/migrations/20261211090000_add_borrow_requests_and_bookings/migration.sql`. The migration file SHA-256 was checked against an existing applied migration to validate the checksum procedure. Because a Prisma CLI execution environment was not available through the connected tools, the equivalent completed-migration record was inserted into `_prisma_migrations` using the exact migration name and file checksum; the existing DDL was not re-run.

The waitlist migration `20261211100000_add_waitlist` was applied to production. It created `WaitlistStatus`, `WaitlistEntry`, both foreign keys, the two lookup indexes, the partial unique active-entry index and `Book_genreId_idx`. Its exact SHA-256 checksum was then recorded in Prisma's `_prisma_migrations` table. Follow-up catalog queries confirmed the table, enum, constraints and indexes exist, and the migration history contains both completed migration records.

**Backup status:** no recoverable database backup was created or verified. The user explicitly instructed that the release proceed without backup verification and accepted the associated recovery risk. This is a recorded exception, not evidence that a backup exists.

The data counts after migration remain: 3 users, 4 genres, 16 books, 3 loans, 1 borrow request, 0 bookings and 0 waitlist entries. No existing application rows were changed by the schema migration.

Do not use `prisma migrate dev` against production. Do not edit or delete an applied migration; add a new forward migration for later schema changes. `DIRECT_URL` remains required before future Prisma CLI migration commands.

### Supabase security advisory

The Supabase security advisor reports a public `SECURITY DEFINER` event-trigger function named `public.rls_auto_enable()` with EXECUTE granted to `anon` and `authenticated`. It is attached to the `ensure_rls` DDL event trigger, uses a fixed `pg_catalog` search path, and enables RLS on newly created public tables. The grants should still be reviewed and narrowed if direct invocation is not required. This database-level item has not been modified.

RLS is enabled on the existing public application tables with no policies. The application accesses PostgreSQL through the server-side Prisma connection; it does not use Supabase's browser Data API for these tables.

## Release sequence

1. Confirm the final PR head commit and all API/client CI checks are green.
2. Confirm the production database backup and migration-history reconciliation prerequisites above, or document an explicitly approved exception.
3. Configure API `DIRECT_URL` and `CORS_ORIGINS`; confirm the client production `VITE_API_URL`.
4. Apply migrations and verify Prisma's migration history and live schema.
5. Merge the reviewed capstone PR to `main`; verify the Vercel production deployments point to the merge commit.
6. Run the smoke tests below and record the exact deployed URLs and commit.

## Release smoke tests

Use non-sensitive test accounts:

1. Open the catalog and verify books and genres load.
2. Search by title/author and filter by genre.
3. Register a patron and sign in.
4. Submit a borrow request for an available book.
5. Verify patron routes cannot access librarian administration.
6. Join a waitlist for an unavailable title; verify duplicate active entries are rejected.
7. Return a book through the librarian workflow and verify the next FIFO waitlist entry becomes READY.
8. Submit the READY patron's request; verify it becomes CLAIMED, then FULFILLED only after issue.
9. Restock a book through the librarian book-update API and verify available waitlist slots are promoted.
10. Book a study space and verify overlapping bookings are rejected.
11. Confirm the API and client use the intended production environment and no secrets appear in browser bundles or logs.

## Rollback and recovery

- For an application-only regression, redeploy the last known-good application build while preserving the database schema.
- Do not automatically roll back database migrations. Prefer a tested forward-fix migration unless the migration has a documented, safe reverse procedure.
- If data integrity is in doubt, stop writes where practical, preserve logs and backups, and follow the provider's verified restore procedure.
- After recovery, repeat the smoke tests and record the incident and corrective commit.

## Deployment record

| Item | Status |
| --- | --- |
| Production API URL | https://library-management-api-da-bri-tech.vercel.app |
| Production client URL | https://library-management-system-da-bri-tech.vercel.app |
| Hosting providers | Vercel (API and client); Supabase PostgreSQL |
| Merged release commit | `589b2ae5714657d17aa2e0874719574534e81298` |
| Production API deployment | READY on `589b2ae5714657d17aa2e0874719574534e81298`; production alias assigned |
| Production client deployment | Blocked by Vercel HTTP 402 daily deployment quota; still serves `c3865e37f7b4958be2a1ce9d333a92bac9eac134` |
| Production database migrations | Borrow-request/booking migration reconciled; waitlist migration applied; Prisma history verified |
| Backup | Not created or verified; user-approved waiver recorded above |
| Production smoke tests for merged commit | Not run; client is still on the previous commit and request-level validation is outstanding |
| API build dependency audit | Build reported 11 vulnerabilities (2 low, 3 moderate, 5 high, 1 critical); package-level triage outstanding |
