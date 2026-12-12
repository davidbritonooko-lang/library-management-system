# API

NestJS API for the Library Management System. The repository-level [README](../README.md) contains the full-stack setup; this file focuses on API-specific behavior.

## Stack and setup

- NestJS 12 and TypeScript
- Prisma ORM 7
- PostgreSQL
- JWT bearer authentication
- bcrypt password hashing
- Vitest and Supertest

From this directory:

```bash
npm ci
cp .env.example .env
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```

Configure `DATABASE_URL`, `DIRECT_URL` and `JWT_SECRET` in `.env`. Configure `CORS_ORIGINS` as a comma-separated allowlist in production. The application defaults to `http://localhost:5173` outside production and refuses to start in production when the allowlist is missing.

Optional librarian seeding requires all of `LIBRARIAN_NAME`, `LIBRARIAN_EMAIL` and `LIBRARIAN_PASSWORD`. The seed hashes the password using bcrypt. Never commit `.env` or expose its values.

## Authentication and roles

- `POST /auth/register` accepts name, email and password. It always creates a PATRON account.
- `POST /auth/login` accepts email and password.
- Both return an access token and user information. Send the token as `Authorization: Bearer <token>`.
- Tokens expire after one hour.
- Librarian privileges are provisioned through trusted administrative setup, not public registration.
- Authorization and ownership are enforced by API guards and service logic, not only by the React interface.

## Endpoint reference

### Service status

| Method | Route | Access |
| --- | --- | --- |
| GET | / | Public |
| GET | /health | Public |

The root route identifies the API and links to its health endpoint. `/health` executes a lightweight PostgreSQL query and returns HTTP 200 when the database is reachable, or HTTP 503 when the database cannot be reached.

### Catalog and genres

| Method | Route | Access |
| --- | --- | --- |
| GET | `/books` | Public |
| GET | `/books/:id` | Public |
| POST | `/books` | Librarian |
| PATCH | `/books/:id` | Librarian |
| DELETE | `/books/:id` | Librarian |
| GET | `/genres` | Public |
| GET | `/genres/:id` | Public |
| POST | `/genres` | Librarian |
| PATCH | `/genres/:id` | Librarian |
| DELETE | `/genres/:id` | Librarian |

The book list supports `search`, `genreId`, `page` and `limit`. Search matches title and author. Pagination defaults to page 1 and 10 records, with a maximum page size of 100. The response contains `data` and `meta`.

Book creation initializes available copies from total copies. Updates preserve the number of currently borrowed copies and reject totals that would make available inventory negative. A genre cannot be deleted while books reference it.

### Borrow requests and loans

| Method | Route | Access |
| --- | --- | --- |
| POST | `/borrow-requests` | Authenticated |
| GET | `/borrow-requests/me` | Authenticated |
| PATCH | `/borrow-requests/:id/cancel` | Request owner |
| GET | `/admin/borrow-requests` | Librarian |
| PATCH | `/admin/borrow-requests/:id` | Librarian |
| GET | `/borrow/me` | Authenticated |

The patron creates a borrow request; a librarian approves or rejects it, then issues the approved request. A maximum of two active loans per patron is enforced at issue. The loan period is 20 days. Returning a book updates the loan, restores one available copy, calculates the fine on the server and advances the next eligible waitlist entry in the same transaction.

Supported request statuses are REQUESTED, APPROVED, REJECTED, BORROWED, RETURNED, OVERDUE and CANCELLED. Only valid lifecycle transitions are accepted.

### Study spaces and bookings

| Method | Route | Access |
| --- | --- | --- |
| GET | `/spaces` | Authenticated |
| POST | `/spaces` | Librarian |
| POST | `/bookings` | Authenticated |
| GET | `/bookings/me` | Authenticated |
| PATCH | `/bookings/:id/cancel` | Booking owner |
| GET | `/admin/bookings` | Librarian |
| PATCH | `/admin/bookings/:id/cancel` | Librarian |

The API validates date and time windows and rejects overlapping confirmed bookings. Conflict checks and creation run in a serializable transaction. A patron can cancel only their own booking.

### High-demand book waitlist

| Method | Route | Access |
| --- | --- | --- |
| POST | `/waitlist` | Authenticated |
| GET | `/waitlist/me` | Authenticated |
| DELETE | `/waitlist/:id` | Entry owner |
| GET | `/admin/waitlist` | Librarian |

Join with `{ "bookId": "<book-uuid>" }` only when no copies are available. The database enforces one active WAITING, READY or CLAIMED entry per patron and book. Queue order is FIFO by creation time and ID.

When a book is returned, the next WAITING entry becomes READY. Only that patron may submit the borrow request while a queue is active. The entry becomes CLAIMED while the request is pending, returns to READY if the request is rejected or cancelled, and becomes FULFILLED when the book is issued. Patrons see the READY state in `GET /waitlist/me`; this release does not send external notifications.

## Database

Prisma schema: `prisma/schema.prisma`.

Persisted models:
- User, Genre, Book
- Loan, BorrowRequest
- Space, Booking
- WaitlistEntry

Migrations are committed under `prisma/migrations`. Apply them with `npx prisma migrate deploy`; do not use `migrate dev` against production. The seed script upserts four genres and sixteen sample books and can optionally provision a librarian account.

## Verification

```bash
npm run lint
npm test
npm run test:e2e
npm run build
```

The API CI workflow validates Prisma, applies all migrations to a clean PostgreSQL database, runs lint and tests, then builds the application.

## Observability

The API is instrumented with NestJS Observe. Configure `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` through the deployment environment if using that service. Do not use placeholder credentials in production.
