CREATE TYPE "WaitlistStatus" AS ENUM ('WAITING', 'READY', 'CLAIMED', 'FULFILLED', 'CANCELLED');

CREATE TABLE "WaitlistEntry" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "bookId" TEXT NOT NULL,
  "status" "WaitlistStatus" NOT NULL DEFAULT 'WAITING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notifiedAt" TIMESTAMP(3),
  CONSTRAINT "WaitlistEntry_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WaitlistEntry_bookId_status_createdAt_idx"
  ON "WaitlistEntry"("bookId", "status", "createdAt");
CREATE INDEX "WaitlistEntry_userId_status_idx"
  ON "WaitlistEntry"("userId", "status");

CREATE UNIQUE INDEX "WaitlistEntry_one_active_per_user_book_key"
  ON "WaitlistEntry"("userId", "bookId")
  WHERE "status" IN ('WAITING', 'READY', 'CLAIMED');

ALTER TABLE "WaitlistEntry"
  ADD CONSTRAINT "WaitlistEntry_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WaitlistEntry"
  ADD CONSTRAINT "WaitlistEntry_bookId_fkey"
  FOREIGN KEY ("bookId") REFERENCES "Book"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "Book_genreId_idx" ON "Book"("genreId");
