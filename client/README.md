# Library Catalog Client

React + Vite frontend for the Library Management System API.

## Setup

From this directory:

```bash
npm install
cp .env.example .env
npm run dev
```

Set `VITE_API_URL` to the base URL of the NestJS API. The default is `http://localhost:3000`.

## Build

```bash
npm run build
npm run preview
```

## API integration

- `GET /books` — paginated catalog; supports `search`, `genreId`, `page`, and `limit`.
- `GET /books/:id` — book detail.
- `GET /genres` — genre filters.

The catalog consumes the API's `{ data, meta }` pagination response. Search matches title and author as implemented by the API. Book covers and descriptions are not part of the current database schema, so the interface uses generated typographic cover artwork and does not fabricate book metadata.

## Account and reading-list features

- POST /auth/register accepts name, email, and password.
- POST /auth/login accepts email and password.
- Both endpoints return access_token and a user object. The client stores the token and attaches it as a bearer token to API requests.
- Reading-list actions are available from catalog cards and book details. Guest lists persist in browser storage and are merged into a user-specific browser list after login.
- User-specific reading lists currently remain in the browser; the API does not expose a server-side reading-list endpoint, so they do not synchronize across devices.
- /borrow/:id submits a BorrowRequest for librarian review; /my-requests displays request status and allows cancellation before issue.
- /spaces/book lists available spaces, creates bookings, displays reservations, and allows cancellation.
- When a book has no available copies, patrons can join its FIFO queue from /borrow/:id and track queue position and READY/CLAIMED/FULFILLED states in /my-waitlist.
- Librarians can use /admin to approve/reject requests, issue books, mark overdue/returned, create spaces, review/cancel bookings, and inspect active waitlists.
- Borrowing is issued only from an approved request. The backend enforces the 2-active-loan limit and 20-day due date; fines are calculated server-side on return.
- Booking conflicts are checked by the API using overlapping time ranges inside a serializable database transaction.

## Client tests

Run npm test and npm run build from the client directory.
