import { PrismaService } from '../prisma/prisma.service.js';
import { LoansService } from './loans.service.js';

describe('LoansService', () => {
  const prisma = {
    loan: { findMany: vi.fn() },
  };
  let service: LoansService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new LoansService(prisma as unknown as PrismaService);
  });

  it('returns only the authenticated patron loan history with book details', async () => {
    const loans = [{ id: 'loan-1', userId: 'user-1' }];
    prisma.loan.findMany.mockResolvedValue(loans);

    await expect(service.findForUser('user-1')).resolves.toEqual(loans);
    expect(prisma.loan.findMany).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      include: { book: { include: { genre: true } } },
      orderBy: { borrowedAt: 'desc' },
    });
  });
});
