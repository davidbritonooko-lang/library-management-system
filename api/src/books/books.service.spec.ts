import { BooksService } from './books.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FindBooksQueryDto } from './dto/find-books-query.dto.js';

describe('BooksService', () => {
  const tx = {
    genre: { findUnique: vi.fn() },
    book: { findUnique: vi.fn(), update: vi.fn() },
    waitlistEntry: { count: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
  };
  const prisma = {
    genre: { findUnique: vi.fn() },
    book: { findMany: vi.fn(), count: vi.fn(), findUnique: vi.fn(), delete: vi.fn() },
    $transaction: vi.fn((operation: Promise<unknown>[] | ((transaction: typeof tx) => Promise<unknown>)) =>
      typeof operation === 'function' ? operation(tx) : Promise.all(operation)),
  };
  let service: BooksService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BooksService(prisma as unknown as PrismaService);
    tx.waitlistEntry.count.mockResolvedValue(0);
    tx.waitlistEntry.findFirst.mockResolvedValue(null);
    tx.waitlistEntry.update.mockResolvedValue({});
  });

  it('builds genre and case-insensitive title/author filters with pagination', async () => {
    prisma.book.findMany.mockResolvedValue([{ id: 'book-1' }]);
    prisma.book.count.mockResolvedValue(21);

    const query = Object.assign(new FindBooksQueryDto(), {
      genreId: '9c8c7e80-8d9d-4db3-8f08-7e7df7b2a5b9',
      search: 'asimov',
      page: 3,
      limit: 5,
    });

    const result = await service.findAll(query);

    expect(prisma.book.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          genreId: query.genreId,
          OR: [
            { title: { contains: 'asimov', mode: 'insensitive' } },
            { author: { contains: 'asimov', mode: 'insensitive' } },
          ],
        },
        skip: 10,
        take: 5,
      }),
    );
    expect(prisma.book.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ genreId: query.genreId }),
    });
    expect(result.meta).toEqual({
      total: 21,
      page: 3,
      limit: 5,
      totalPages: 5,
    });
  });

  it('returns default pagination when page and limit are omitted', async () => {
    prisma.book.findMany.mockResolvedValue([]);
    prisma.book.count.mockResolvedValue(0);

    const result = await service.findAll(new FindBooksQueryDto());

    expect(prisma.book.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 10 }),
    );
    expect(result.meta).toEqual({
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 0,
    });
  });
  it('promotes FIFO waitlist entries when a librarian increases inventory', async () => {
    tx.book.findUnique.mockResolvedValue({
      id: 'book-1',
      totalCopies: 2,
      availableCopies: 0,
      genreId: 'genre-1',
    });
    tx.book.update.mockResolvedValue({
      id: 'book-1',
      totalCopies: 3,
      availableCopies: 1,
    });
    tx.waitlistEntry.findFirst
      .mockResolvedValueOnce({ id: 'waitlist-first' })
      .mockResolvedValueOnce(null);

    await service.update('book-1', { totalCopies: 3 });

    expect(tx.book.update).toHaveBeenCalledWith({
      where: { id: 'book-1' },
      data: { availableCopies: 1 },
      include: { genre: true },
    });
    expect(tx.waitlistEntry.update).toHaveBeenCalledWith({
      where: { id: 'waitlist-first' },
      data: { status: 'READY', notifiedAt: expect.any(Date) },
    });
  });

  it('rejects inventory reductions below the number of borrowed copies', async () => {
    tx.book.findUnique.mockResolvedValue({
      id: 'book-1',
      totalCopies: 2,
      availableCopies: 0,
      genreId: 'genre-1',
    });

    await expect(service.update('book-1', { totalCopies: 1 })).rejects.toMatchObject({
      status: 400,
    });
    expect(tx.book.update).not.toHaveBeenCalled();
  });

  it('prevents deleting books that have loan history', async () => {
    prisma.book.findUnique.mockResolvedValue({ id: 'book-1' });
    prisma.book.delete.mockRejectedValue({ code: 'P2003' });

    await expect(service.remove('book-1')).rejects.toMatchObject({
      status: 409,
    });
  });
});
