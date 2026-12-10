import { BorrowStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BorrowRequestsService } from './borrow-requests.service.js';

describe('BorrowRequestsService', () => {
  const prisma = {
    book: { findUnique: vi.fn() },
    borrowRequest: { findFirst: vi.fn(), create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  };
  const tx = {
    borrowRequest: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    loan: { count: vi.fn(), create: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
    book: { findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  };
  let service: BorrowRequestsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BorrowRequestsService(prisma as unknown as PrismaService);
    tx.book.findUnique.mockResolvedValue({ id: 'book-1', title: 'Snapshot title', author: 'Snapshot author' });
    tx.borrowRequest.findFirst.mockResolvedValue(null);
    tx.borrowRequest.create.mockResolvedValue({ id: 'request-1', bookTitle: 'Snapshot title', bookAuthor: 'Snapshot author' });
    tx.borrowRequest.update.mockResolvedValue({ id: 'request-1', status: BorrowStatus.RETURNED, fineAmount: 10 });
    tx.loan.count.mockResolvedValue(0);
    tx.loan.create.mockResolvedValue({ id: 'loan-1' });
    tx.loan.findUnique.mockResolvedValue({ id: 'loan-1', returnedAt: null });
    tx.loan.updateMany.mockResolvedValue({ count: 1 });
    tx.book.updateMany.mockResolvedValue({ count: 1 });
    tx.book.update.mockResolvedValue({ id: 'book-1' });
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

  it('rejects duplicate active requests for the same book', async () => {
    tx.borrowRequest.findFirst.mockResolvedValue({ id: 'existing-request' });

    await expect(service.create('user-1', 'book-1')).rejects.toMatchObject({ status: 409 });
    expect(tx.borrowRequest.create).not.toHaveBeenCalled();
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
});
