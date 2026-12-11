import { BorrowStatus, WaitlistStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BorrowRequestsService } from './borrow-requests.service.js';

describe('BorrowRequestsService', () => {
  const prisma = {
    book: { findUnique: vi.fn() },
    borrowRequest: { findFirst: vi.fn(), create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  };
  const tx = {
    borrowRequest: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    loan: { count: vi.fn(), create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    book: { findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    waitlistEntry: { findFirst: vi.fn(), count: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  };
  let service: BorrowRequestsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BorrowRequestsService(prisma as unknown as PrismaService);
    tx.book.findUnique.mockResolvedValue({ id: 'book-1', title: 'Snapshot title', author: 'Snapshot author', availableCopies: 2 });
    tx.waitlistEntry.findFirst.mockResolvedValue(null);
    tx.waitlistEntry.count.mockResolvedValue(0);
    tx.book.update.mockResolvedValue({ availableCopies: 1 });
    tx.waitlistEntry.update.mockResolvedValue({ id: 'waitlist-1' });
    tx.waitlistEntry.updateMany.mockResolvedValue({ count: 1 });
    tx.borrowRequest.findFirst.mockResolvedValue(null);
    tx.borrowRequest.create.mockResolvedValue({ id: 'request-1', bookTitle: 'Snapshot title', bookAuthor: 'Snapshot author' });
    tx.borrowRequest.update.mockImplementation(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ id: 'request-1', ...data }));
    tx.loan.count.mockResolvedValue(0);
    tx.loan.create.mockResolvedValue({ id: 'loan-1' });
    tx.loan.findUnique.mockResolvedValue({ id: 'loan-1', returnedAt: null });
    tx.loan.updateMany.mockResolvedValue({ count: 1 });
    tx.book.updateMany.mockResolvedValue({ count: 1 });
    tx.book.update.mockResolvedValue({ id: 'book-1', availableCopies: 1 });
    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    );
  });

  it('stores a title and author snapshot when a patron requests a book', async () => {
    await service.create('user-1', 'book-1');

    expect(tx.borrowRequest.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        bookId: 'book-1',
        bookTitle: 'Snapshot title',
        bookAuthor: 'Snapshot author',
      },
    });
  });

  it('only allows the first ready waitlist patron to request the returned copy', async () => {
    tx.book.findUnique.mockResolvedValue({
      id: 'book-1',
      title: 'Snapshot title',
      author: 'Snapshot author',
      availableCopies: 1,
    });
    tx.waitlistEntry.findFirst.mockResolvedValue({
      id: 'waitlist-1',
      userId: 'user-2',
      status: WaitlistStatus.WAITING,
    });

    await expect(service.create('user-1', 'book-1')).rejects.toMatchObject({ status: 409 });
    expect(tx.borrowRequest.create).not.toHaveBeenCalled();
  });

  it('claims the ready waitlist entry while its borrow request is pending', async () => {
    tx.book.findUnique.mockResolvedValue({
      id: 'book-1',
      title: 'Snapshot title',
      author: 'Snapshot author',
      availableCopies: 1,
    });
    tx.waitlistEntry.findFirst.mockResolvedValue({
      id: 'waitlist-1',
      userId: 'user-1',
      status: WaitlistStatus.READY,
    });

    await service.create('user-1', 'book-1');

    expect(tx.waitlistEntry.update).toHaveBeenCalledWith({
      where: { id: 'waitlist-1' },
      data: { status: WaitlistStatus.CLAIMED },
    });
  });

  it('rejects duplicate active requests for the same book', async () => {
    tx.borrowRequest.findFirst.mockResolvedValue({ id: 'existing-request' });

    await expect(service.create('user-1', 'book-1')).rejects.toMatchObject({ status: 409 });
    expect(tx.borrowRequest.create).not.toHaveBeenCalled();
  });

  it('releases a claimed waitlist entry when its patron cancels the borrow request', async () => {
    tx.borrowRequest.updateMany.mockResolvedValue({ count: 1 });
    tx.borrowRequest.findUnique
      .mockResolvedValueOnce({ bookId: 'book-1' })
      .mockResolvedValueOnce({ id: 'request-1', status: BorrowStatus.CANCELLED });

    await service.cancelMine('user-1', 'request-1');

    expect(tx.waitlistEntry.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        bookId: 'book-1',
        status: WaitlistStatus.CLAIMED,
      },
      data: { status: WaitlistStatus.READY },
    });
  });

  it('rejects invalid librarian status transitions', async () => {
    tx.borrowRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      status: BorrowStatus.RETURNED,
    });

    await expect(service.updateStatus('request-1', BorrowStatus.APPROVED))
      .rejects.toMatchObject({ status: 409 });
    expect(tx.borrowRequest.update).not.toHaveBeenCalled();
  });

  it('issues an approved request as a loan and reserves one copy', async () => {
    tx.borrowRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      userId: 'user-1',
      bookId: 'book-1',
      status: BorrowStatus.APPROVED,
    });

    const result = await service.updateStatus('request-1', BorrowStatus.BORROWED);

    expect(tx.loan.count).toHaveBeenCalledWith({
      where: { userId: 'user-1', returnedAt: null },
    });
    expect(tx.book.updateMany).toHaveBeenCalledWith({
      where: { id: 'book-1', availableCopies: { gt: 0 } },
      data: { availableCopies: { decrement: 1 } },
    });
    expect(tx.waitlistEntry.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        bookId: 'book-1',
        status: WaitlistStatus.CLAIMED,
      },
      data: { status: WaitlistStatus.FULFILLED },
    });
    expect(tx.loan.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        userId: 'user-1',
        bookId: 'book-1',
        borrowRequestId: 'request-1',
      }),
    }));
    expect(result).toMatchObject({ status: BorrowStatus.BORROWED });
  });

  it('calculates the return fine on the server and restores inventory', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-12T00:00:00.000Z'));
    tx.borrowRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      userId: 'user-1',
      bookId: 'book-1',
      status: BorrowStatus.BORROWED,
      dueDate: new Date('2026-01-11T00:00:00.000Z'),
    });
    tx.waitlistEntry.findFirst.mockResolvedValue({ id: 'waitlist-next' });
    try {
      await service.updateStatus('request-1', BorrowStatus.RETURNED);
      expect(tx.loan.updateMany).toHaveBeenCalledWith({
        where: { id: 'loan-1', returnedAt: null },
        data: { returnedAt: new Date('2026-01-12T00:00:00.000Z') },
      });
      expect(tx.book.update).toHaveBeenCalledWith({
        where: { id: 'book-1' },
        data: { availableCopies: { increment: 1 } },
        select: { availableCopies: true },
      });
      expect(tx.waitlistEntry.update).toHaveBeenCalledWith({
        where: { id: 'waitlist-next' },
        data: {
          status: WaitlistStatus.READY,
          notifiedAt: new Date('2026-01-12T00:00:00.000Z'),
        },
      });
      expect(tx.borrowRequest.update).toHaveBeenCalledWith({
        where: { id: 'request-1' },
        data: {
          status: BorrowStatus.RETURNED,
          returnDate: new Date('2026-01-12T00:00:00.000Z'),
          fineAmount: 10,
        },
      });
    } finally {
      vi.useRealTimers();
    }
  });

});
