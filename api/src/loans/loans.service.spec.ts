import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoansService } from './loans.service.js';

describe('LoansService', () => {
  const tx = {
    user: { findUnique: vi.fn() },
    loan: {
      count: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    book: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
  };
  const prisma = {
    loan: { findMany: vi.fn() },
    $transaction: vi.fn(),
  };
  let service: LoansService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    );
    tx.user.findUnique.mockResolvedValue({ id: 'user-1' });
    tx.loan.count.mockResolvedValue(0);
    tx.book.findUnique.mockResolvedValue({ id: 'book-1' });
    tx.book.updateMany.mockResolvedValue({ count: 1 });
    tx.loan.create.mockResolvedValue({ id: 'loan-1' });
    service = new LoansService(prisma as unknown as PrismaService);
  });

  it('creates a loan, reserves one copy and sets the due date 20 days ahead', async () => {
    const before = Date.now();
    await expect(service.borrow('user-1', 'book-1')).resolves.toEqual({
      id: 'loan-1',
    });

    expect(tx.book.updateMany).toHaveBeenCalledWith({
      where: { id: 'book-1', availableCopies: { gt: 0 } },
      data: { availableCopies: { decrement: 1 } },
    });
    const createArgs = tx.loan.create.mock.calls[0][0] as {
      data: { dueAt: Date };
    };
    expect(createArgs.data.dueAt.getTime()).toBeGreaterThanOrEqual(
      before + 20 * 24 * 60 * 60 * 1000,
    );
    expect(createArgs.data.dueAt.getTime()).toBeLessThanOrEqual(
      Date.now() + 20 * 24 * 60 * 60 * 1000,
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  });

  it('rejects a third active loan before changing inventory', async () => {
    tx.loan.count.mockResolvedValue(2);

    await expect(service.borrow('user-1', 'book-1')).rejects.toMatchObject({
      status: 400,
    });

    expect(tx.book.updateMany).not.toHaveBeenCalled();
    expect(tx.loan.create).not.toHaveBeenCalled();
  });

  it('rejects borrowing when the book has no available copies', async () => {
    tx.book.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.borrow('user-1', 'book-1')).rejects.toMatchObject({
      status: 409,
    });

    expect(tx.loan.create).not.toHaveBeenCalled();
  });

  it('returns a loan and restores one available copy', async () => {
    tx.loan.findUnique
      .mockResolvedValueOnce({
        id: 'loan-1',
        userId: 'user-1',
        bookId: 'book-1',
        returnedAt: null,
      })
      .mockResolvedValueOnce({ id: 'loan-1', returnedAt: new Date() });
    tx.loan.updateMany.mockResolvedValue({ count: 1 });
    tx.book.update.mockResolvedValue({ id: 'book-1' });

    await expect(service.returnLoan('user-1', 'loan-1')).resolves.toEqual({
      id: 'loan-1',
      returnedAt: expect.any(Date),
    });
    expect(tx.book.update).toHaveBeenCalledWith({
      where: { id: 'book-1' },
      data: { availableCopies: { increment: 1 } },
    });
  });

  it('does not allow a user to return another member\'s loan', async () => {
    tx.loan.findUnique.mockResolvedValue({
      id: 'loan-1',
      userId: 'another-user',
      bookId: 'book-1',
      returnedAt: null,
    });

    await expect(service.returnLoan('user-1', 'loan-1')).rejects.toMatchObject({
      status: 404,
    });
    expect(tx.loan.updateMany).not.toHaveBeenCalled();
    expect(tx.book.update).not.toHaveBeenCalled();
  });
});
