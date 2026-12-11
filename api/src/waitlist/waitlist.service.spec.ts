import { ConflictException, NotFoundException } from '@nestjs/common';
import { WaitlistStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { WaitlistService } from './waitlist.service.js';

describe('WaitlistService', () => {
  const tx = {
    book: { findUnique: vi.fn() },
    waitlistEntry: {
      findFirst: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
  const prisma = {
    waitlistEntry: { findMany: vi.fn() },
    $transaction: vi.fn(),
  };
  let service: WaitlistService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new WaitlistService(prisma as unknown as PrismaService);
    tx.book.findUnique.mockResolvedValue({ id: 'book-1', availableCopies: 0 });
    tx.waitlistEntry.findFirst.mockResolvedValue(null);
    tx.waitlistEntry.count.mockResolvedValue(0);
    tx.waitlistEntry.create.mockResolvedValue({ id: 'entry-1' });
    tx.waitlistEntry.findUnique.mockResolvedValue({ id: 'entry-1' });
    tx.waitlistEntry.update.mockResolvedValue({ id: 'entry-1' });
    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    );
  });

  it('adds a patron to the waitlist when no copies are available', async () => {
    await expect(service.join('user-1', 'book-1')).resolves.toEqual({ id: 'entry-1' });
    expect(tx.waitlistEntry.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', bookId: 'book-1' },
      include: { book: true },
    });
  });

  it('rejects joining when the book is available', async () => {
    tx.book.findUnique.mockResolvedValue({ id: 'book-1', availableCopies: 1 });

    await expect(service.join('user-1', 'book-1')).rejects.toBeInstanceOf(ConflictException);
    expect(tx.waitlistEntry.create).not.toHaveBeenCalled();
  });

  it('rejects a duplicate active waitlist entry', async () => {
    tx.waitlistEntry.findFirst.mockResolvedValue({ id: 'existing-entry' });

    await expect(service.join('user-1', 'book-1')).rejects.toBeInstanceOf(ConflictException);
    expect(tx.waitlistEntry.create).not.toHaveBeenCalled();
  });

  it('returns a FIFO position independently for each book', async () => {
    prisma.waitlistEntry.findMany
      .mockResolvedValueOnce([
        { id: 'mine-a', bookId: 'book-a', status: WaitlistStatus.WAITING, book: {} },
        { id: 'mine-b', bookId: 'book-b', status: WaitlistStatus.WAITING, book: {} },
      ])
      .mockResolvedValueOnce([
        { id: 'ahead-a', bookId: 'book-a' },
        { id: 'mine-a', bookId: 'book-a' },
        { id: 'mine-b', bookId: 'book-b' },
      ]);

    const entries = await service.findMine('user-1');

    expect(entries.map((entry) => entry.position)).toEqual([2, 1]);
  });

  it('advances the next patron when the current ready patron cancels', async () => {
    tx.book.findUnique.mockResolvedValue({ availableCopies: 1 });
    tx.waitlistEntry.findUnique
      .mockResolvedValueOnce({
        userId: 'user-1',
        bookId: 'book-1',
        status: WaitlistStatus.READY,
      })
      .mockResolvedValueOnce({ id: 'entry-1' });
    tx.waitlistEntry.findFirst.mockResolvedValue({ id: 'next-entry' });

    await service.cancelMine('user-1', 'entry-1');

    expect(tx.waitlistEntry.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'entry-1' },
      data: { status: WaitlistStatus.CANCELLED },
    });
    expect(tx.waitlistEntry.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'next-entry' },
      data: { status: WaitlistStatus.READY, notifiedAt: expect.any(Date) },
    });
  });

  it('does not expose another patron’s waitlist entry', async () => {
    tx.waitlistEntry.findUnique.mockResolvedValue({
      userId: 'someone-else',
      bookId: 'book-1',
      status: WaitlistStatus.WAITING,
    });

    await expect(service.cancelMine('user-1', 'entry-1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
