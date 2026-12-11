import { Prisma, WaitlistStatus } from '../generated/prisma/client.js';

export async function promoteAvailableWaitlistEntries(
  tx: Prisma.TransactionClient,
  bookId: string,
  availableCopies: number,
  notifiedAt = new Date(),
): Promise<number> {
  const activeOffers = await tx.waitlistEntry.count({
    where: {
      bookId,
      status: { in: [WaitlistStatus.READY, WaitlistStatus.CLAIMED] },
    },
  });
  let unofferedCopies = Math.max(0, availableCopies - activeOffers);
  let promoted = 0;

  while (unofferedCopies > 0) {
    const next = await tx.waitlistEntry.findFirst({
      where: { bookId, status: WaitlistStatus.WAITING },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    if (!next) break;

    await tx.waitlistEntry.update({
      where: { id: next.id },
      data: { status: WaitlistStatus.READY, notifiedAt },
    });
    unofferedCopies -= 1;
    promoted += 1;
  }

  return promoted;
}
