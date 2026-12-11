# Library Management System

A full-stack library management application for patrons and librarians. The system supports a searchable book catalog, patron accounts, reading lists, borrow-request and loan tracking, study-space bookings, and a FIFO waitlist for unavailable high-demand books.

## Technology

- **API:** NestJS, TypeScript, Prisma ORM, PostgreSQL
- **Web client:** React 19, Vite, React Router
- **Authentication:** JWT bearer tokens and bcrypt password hashing
- **Validation:** class-validator and NestJS ValidationPipe
- **Testing:** Vitest, Supertest, GitHub Actions
- **Database hosting:** PostgreSQL-compatible; the current configuration is designed for Supabase pooler URLs
- **Frontend deployment:** Vercel-compatible static SPA configuration in `client/vercel.json`

## Features

### Public catalog
- Browse books and genres.
- Search by book title or author.
- Filter by genre and navigate server-paginated results.
- View book details and copy availability.

### Patron workflows
- Register and sign in.
- Maintain a browser-persisted reading list.
- Submit borrow requests and track their approval and loan lifecycle.
- View loan history.
- Book available study spaces and cancel personal bookings.
- Join a FIFO waitlist when a book has no available copies.
- View waitlist position, see when a returned copy is ready, and leave an active queue.

### Librarian workflows
- Create, update and delete books and genres.
- Review, approve, reject, issue and return borrow requests.
- Review and cancel study-space bookings.
- Create study spaces.
- Review active high-demand book waitlists.

### Borrowing and waitlist rules
- A patron may have at most **two active loans**.
- The loan period is **20 days** from issue.
- Fines are calculated by the API when a book is returned.
- Borrowing, inventory changes and waitlist transitions are handled in database transactions.
- When a copy is returned, the oldest waiting patron is moved to **READY**.
- Only the first READY patron can submit the next borrow request while a queue exists.
- A submitted waitlist request becomes **CLAIMED** until a librarian issues the book. Rejected or cancelled requests return to READY; issuing the book marks the entry FULFILLED.
- The READY state is shown in the patron's waitlist dashboard. This release does not send email, SMS or push notifications.

## Architecture

```text
library-management-system/
├── api/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── auth/
│   │   ├── books/
│   │   ├── borrow-requests/
│   │   ├── bookings/
│   │   ├── genres/
│   │   ├── loans/
│   │   ├── waitlist/
│   │   └── prisma/
│   └── test/
├── client/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── pages/
│       └── services/
├── .github/workflows/
├── CONTRIBUTIONS.md
├── DEPLOYMENT.md
└── README.md
```

The main persisted entities are User, Genre, Book, Loan, BorrowRequest, Space, Booking and WaitlistEntry. Prisma schema and migrations are the source of truth for the database structure.

## Requirements

- Node.js 22 or a compatible current LTS release.
- npm.
- PostgreSQL 16 or a compatible managed PostgreSQL service.
- A separate API and client environment configuration.

## Run locally

### 1. Configure the API

From the repository root:

```bash
cd api
npm ci
cp .env.example .env
```

Set the values in `api/.env`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Application database connection. Use the PostgreSQL transaction-pooler URL where required by the provider. |
| `DIRECT_URL` | Direct/session-pooler connection used by Prisma migrations. |
| `JWT_SECRET` | Long, random secret used to sign access tokens. |
| `CORS_ORIGINS` | Comma-separated browser origins allowed to call the API. Required in production. |
| `LIBRARIAN_NAME` | Optional seed-time librarian name. |
| `LIBRARIAN_EMAIL` | Optional seed-time librarian email. |
| `LIBRARIAN_PASSWORD` | Optional seed-time librarian password; use a strong secret. |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET` | Optional NestJS Observe credentials. |

Never commit `.env` files or expose their values. The three librarian seed variables must be supplied together. The seed script hashes the configured password and creates or updates the librarian account.

Generate the Prisma client, apply committed migrations and seed the database:

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

Start the API:

```bash
npm run start:dev
```

The API listens on port 3000 by default. Set `PORT` when the hosting environment provides a different port.

### 2. Configure the web client

In a second terminal, from the repository root:

```bash
cd client
npm ci
cp .env.example .env
```

Set `VITE_API_URL` to the API base URL. For local development:

```dotenv
VITE_API_URL=http://localhost:3000
```

Start Vite:

```bash
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

## Tests and quality checks

Run API commands from `api/`:

```bash
npm run lint
npm test
npm run test:e2e
npm run build
```

Run client commands from `client/`:

```bash
npm test
npm run build
```

The API CI workflow validates the Prisma schema, applies migrations to a clean PostgreSQL service, runs lint, unit tests, end-to-end tests and a production build. The client CI workflow runs client tests and a production build.

## API route overview

All routes use the API base URL. Protected routes require `Authorization: Bearer <access_token>`.

| Area | Method and route | Access |
| --- | --- | --- |
| Authentication | `POST /auth/register`, `POST /auth/login` | Public |
| Catalog | `GET /books`, `GET /books/:id`, `GET /genres`, `GET /genres/:id` | Public |
| Book administration | `POST /books`, `PATCH /books/:id`, `DELETE /books/:id` | Librarian |
| Genre administration | `POST /genres`, `PATCH /genres/:id`, `DELETE /genres/:id` | Librarian |
| Borrow requests | `POST /borrow-requests`, `GET /borrow-requests/me`, `PATCH /borrow-requests/:id/cancel` | Authenticated patron |
| Borrow administration | `GET /admin/borrow-requests`, `PATCH /admin/borrow-requests/:id` | Librarian |
| Loan history | `GET /borrow/me` | Authenticated user |
| Study spaces | `GET /spaces`, `POST /spaces` | Authenticated; create is librarian-only |
| Bookings | `POST /bookings`, `GET /bookings/me`, `PATCH /bookings/:id/cancel` | Authenticated user |
| Booking administration | `GET /admin/bookings`, `PATCH /admin/bookings/:id/cancel` | Librarian |
| Waitlist | `POST /waitlist`, `GET /waitlist/me`, `DELETE /waitlist/:id` | Authenticated user |
| Waitlist administration | `GET /admin/waitlist` | Librarian |

The client reading list is stored in browser storage and is not synchronized to the API or across devices.

For request DTOs, response details and implementation notes, see [api/README.md](api/README.md).

## Security notes

- New registrations are always PATRON; the request cannot self-assign the LIBRARIAN role.
- The API enforces role and ownership checks server-side.
- Passwords are hashed with bcrypt; JWT signing uses `JWT_SECRET`.
- Production CORS configuration fails closed unless `CORS_ORIGINS` is set.
- Do not place secrets in source control, client-side environment variables, logs or screenshots.
- Apply migrations only to the intended database after confirming the target environment and recovery plan.

## Documentation

- [Deployment and release procedure](DEPLOYMENT.md)
- [Solo contribution and review process](CONTRIBUTIONS.md)
- [API development and endpoint reference](api/README.md)
- [Client development notes](client/README.md)

## Capstone delivery and collaboration disclosure

This repository is being completed as a **solo-developed capstone**. The implementation uses isolated feature branches, focused commits, pull requests and automated CI checks. Self-review is documented, but it is not represented as independent peer review. Course requirements that specifically require a 3–4 learner team, peer evaluation or multiple contributors remain a disclosed collaboration deviation; no teammate work, approvals or reviews are fabricated.

## Demonstration outline (5–7 minutes)

1. Browse the catalog, search and filter by genre.
2. Register or sign in as a patron; demonstrate the reading list.
3. Submit a borrow request and show its status.
4. Demonstrate the waitlist with an unavailable title, then show the READY/CLAIMED lifecycle.
5. Book a study space and show the booking record.
6. Sign in as a librarian; review a borrow request, issue/return a book, and inspect bookings and the waitlist.
7. Briefly show the API architecture, automated checks and deployment configuration.
