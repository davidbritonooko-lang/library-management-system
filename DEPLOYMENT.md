# Deployment and Release Guide

This document describes the production release procedure. A production deployment is not considered complete until the deployed URLs, provider settings, database migration result and smoke-test evidence are recorded here.

## Deployment topology

- **Web client:** Vite-built React SPA. The repository includes `client/vercel.json` for client-side route rewrites and is ready to deploy as a Vercel static project.
- **API:** NestJS Node.js application. Deploy it to a Node.js host that supports a persistent HTTP process. The API is not configured as a Vercel serverless function in this repository.
- **Database:** PostgreSQL. The current environment template is compatible with Supabase transaction/session pooler URLs.

Keep staging and production environments separate. Do not point preview deployments at the production database.

## API deployment

Configure the API service with:

| Setting | Value |
| --- | --- |
| Root / working directory | `api` |
| Runtime | Node.js 22 |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Start command | `npm run start:prod` |
| Health check | `GET /` (basic application response) |
| Port | Use the host-provided `PORT`; default is 3000 |

Set these server-side environment variables:

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Application PostgreSQL connection. Use the provider's transaction-pooler URL when appropriate. |
| `DIRECT_URL` | Yes | Direct/session-pooler connection for Prisma migrations. |
| `JWT_SECRET` | Yes | Strong, random signing secret; never reuse a test secret. |
| `CORS_ORIGINS` | Yes | Comma-separated exact production frontend origins, including scheme. |
| `PORT` | Host-dependent | The platform normally injects this. |
| `LIBRARIAN_NAME` | Optional | Used only when provisioning the initial librarian through the seed. |
| `LIBRARIAN_EMAIL` | Optional | Used only when provisioning the initial librarian through the seed. |
| `LIBRARIAN_PASSWORD` | Optional | Used only when provisioning the initial librarian through the seed. |
| `OBSERVE_APP_KEY` | Optional | NestJS Observe key. |
| `OBSERVE_APP_SECRET` | Optional | NestJS Observe secret. |

Do not put API secrets in Vercel client environment variables. Vite exposes variables prefixed with `VITE_` to browser code.

### Database release procedure

1. Confirm the target database is the intended production database.
2. Confirm a recoverable backup exists and the restore procedure is known.
3. Verify that the release branch's API CI has successfully applied all migrations to a clean PostgreSQL database.
4. Run the migration command from the `api` directory against the production environment:

   ```bash
   npx prisma migrate deploy
   ```

5. Ensure the generated Prisma client is available. The API package runs `prisma generate` during `npm ci` via its postinstall script; it can also be run explicitly:

   ```bash
   npx prisma generate
   ```

6. Deploy the built API and confirm the process starts with production CORS origins configured.

Never use `prisma migrate dev` against production. Never reset the production database as a deployment shortcut. Do not edit or delete an applied migration; add a new forward migration for later schema changes.

### Existing production migration-history reconciliation

Read-only inspection of the connected production database found that the borrow-request and booking tables, enum values, foreign keys and indexes already exist. They were recorded in Supabase migration history as `add_borrow_requests_and_bookings`, but the matching repository migration `20261211090000_add_borrow_requests_and_bookings` is absent from Prisma's `_prisma_migrations` history.

Before running `prisma migrate deploy`, preserve a backup and re-check that the live schema still matches that migration. Then, from `api/` with `DIRECT_URL` pointing to the production migration connection, reconcile Prisma's history without re-running the already-applied DDL:

```bash
npx prisma migrate resolve --applied 20261211090000_add_borrow_requests_and_bookings
npx prisma migrate deploy
```

The first command records the already-present migration as applied; it does not execute the migration SQL. Do not run it if the schema comparison no longer matches. The second command applies the new waitlist migration. Do not use `supabase apply_migration` for the Prisma-managed waitlist migration because that would create a second, separate migration history.

## Web client deployment (Vercel)

Create or configure a Vercel project with:

| Setting | Value |
| --- | --- |
| Root directory | `client` |
| Framework preset | Vite |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |

Set the browser-visible environment variable:

- `VITE_API_URL`: the HTTPS base URL of the deployed API, without a trailing slash.

The committed `client/vercel.json` rewrites application routes to `index.html`, so direct navigation to routes such as `/books/:id`, `/my-requests` and `/admin` resolves through the SPA.

After the client domain is known, add its exact origin to the API's `CORS_ORIGINS` setting and redeploy/restart the API.

### Verified hosting configuration gaps

The existing Vercel production projects are connected to this repository. The client production `VITE_API_URL` points to the API's production domain. The API project's current production environment inventory contains `DATABASE_URL` and `JWT_SECRET`, but does not contain `DIRECT_URL` or `CORS_ORIGINS`. Add the direct/session-pooler migration URL and the exact client production origin before release. Do not retrieve, print or commit secret values.

The client project also contains `DATABASE_URL` and `JWT_SECRET` environment variables. The client application uses `VITE_API_URL`; these server credentials are not needed by browser code and should be removed from the client project after confirming no build integration depends on them. They are not prefixed with `VITE_` and therefore are not automatically exposed to browser code.

The Supabase security advisor also reports a public `SECURITY DEFINER` event-trigger function named `public.rls_auto_enable()` with EXECUTE granted to `anon` and `authenticated`. Its body is scoped to enabling RLS on new public tables and uses a fixed `pg_catalog` search path, but the grants should still be reviewed and narrowed if direct invocation is not required. This database-level item has not been modified.

## Release smoke tests

Run these checks against the deployed environment using non-sensitive test accounts:

1. Open the catalog and verify books and genres load.
2. Search by title/author and filter by genre.
3. Register a patron and sign in.
4. Submit a borrow request for an available book.
5. Verify patron routes cannot access librarian administration.
6. Join a waitlist for an unavailable book; verify duplicate active entries are rejected.
7. Return a book through the librarian workflow and verify the next waitlist entry becomes READY.
8. Submit the READY patron's request; verify it becomes CLAIMED, then FULFILLED only after issue.
9. Book a study space and verify overlapping bookings are rejected.
10. Confirm the API and client use the intended production environment and no secrets appear in browser bundles or logs.

Record the date, release commit, API URL, client URL, database migration result and smoke-test outcome below.

## Rollback and recovery

- For an application-only regression, redeploy the last known-good application build while preserving the database schema.
- Do not automatically roll back database migrations. Prefer a tested forward-fix migration unless the migration has a documented, safe reverse procedure.
- If data integrity is in doubt, stop writes where practical, preserve logs and backups, and follow the provider's verified restore procedure.
- After recovery, repeat the smoke tests and record the incident and corrective commit.

## Deployment record

| Item | Status |
| --- | --- |
| Production API URL | Existing Vercel domain: https://library-management-api-da-bri-tech.vercel.app (latest verified production deployment is on main commit c3865e3) |
| Production client URL | Existing Vercel domain: https://library-management-system-da-bri-tech.vercel.app (latest verified production deployment is on main commit c3865e3) |
| Hosting providers | Vercel (API and client projects); Supabase PostgreSQL project is ACTIVE_HEALTHY |
| Production migration | Existing borrow-request/booking schema is present; Prisma migration history requires reconciliation; waitlist migration not applied |
| Production smoke tests | Not yet run against the capstone branch |
| Release commit | Current production main commit: c3865e37f7b4958be2a1ce9d333a92bac9eac134; capstone branch is not yet released |

Do not replace these values with guesses. Update this table only after the deployment and checks have been confirmed.
