import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_ACTIVE_LOANS = 2;
const LOAN_DURATION_DAYS = 20;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function hasPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code
  );
}

@Injectable()
export class LoansService {
  constructor(private readonly prisma: PrismaService) {}

  async borrow(userId: string, bookId: string) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const user = await tx.user.findUnique({
            where: { id: userId },
            select: { id: true },
          });
          if (!user) throw new NotFoundException('Account was not found');

          const activeLoans = await tx.loan.count({
            where: { userId, returnedAt: null },
          });
          if (activeLoans >= MAX_ACTIVE_LOANS) {
            throw new BadRequestException(
              'You can have a maximum of 2 active loans at a time',
            );
          }

          const book = await tx.book.findUnique({
            where: { id: bookId },
            select: { id: true },
          });
          if (!book) throw new NotFoundException('Book was not found');

          const inventoryUpdate = await tx.book.updateMany({
            where: { id: bookId, availableCopies: { gt: 0 } },
            data: { availableCopies: { decrement: 1 } },
          });
          if (inventoryUpdate.count !== 1) {
            throw new ConflictException(
              'This book is currently unavailable for borrowing',
            );
          }

          const dueAt = new Date(Date.now() + LOAN_DURATION_DAYS * MILLISECONDS_PER_DAY);
          return tx.loan.create({
            data: { userId, bookId, dueAt },
            include: { book: { include: { genre: true } } },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (hasPrismaCode(error, 'P2034')) {
        throw new ConflictException(
          'The borrowing request conflicted with another update. Please try again.',
        );
      }
      throw error;
    }
  }

  findForUser(userId: string) {
    return this.prisma.loan.findMany({
      where: { userId },
      include: { book: { include: { genre: true } } },
      orderBy: { borrowedAt: 'desc' },
    });
  }

  async returnLoan(userId: string, loanId: string) {
    return this.prisma.$transaction(async (tx) => {
      const loan = await tx.loan.findUnique({
        where: { id: loanId },
        select: { id: true, userId: true, bookId: true, returnedAt: true },
      });

      if (!loan || loan.userId !== userId) {
        throw new NotFoundException('Loan was not found');
      }
      if (loan.returnedAt) {
        throw new ConflictException('This book has already been returned');
      }

      const returnedAt = new Date();
      const update = await tx.loan.updateMany({
        where: { id: loanId, userId, returnedAt: null },
        data: { returnedAt },
      });
      if (update.count !== 1) {
        throw new ConflictException('This loan has already been returned');
      }

      await tx.book.update({
        where: { id: loan.bookId },
        data: { availableCopies: { increment: 1 } },
      });

      return tx.loan.findUnique({
        where: { id: loanId },
        include: { book: { include: { genre: true } } },
      });
    });
  }
}
