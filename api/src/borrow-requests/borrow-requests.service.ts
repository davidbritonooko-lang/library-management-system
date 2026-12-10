import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, BorrowStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { calculateFine } from './fine-calculator.js';

const LOAN_DAYS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

function hasPrismaCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, bookId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const book = await tx.book.findUnique({
          where: { id: bookId },
          select: { id: true, title: true, author: true },
        });
        if (!book) throw new NotFoundException('Book was not found');

        const existing = await tx.borrowRequest.findFirst({
          where: {
            userId,
            bookId,
            status: { in: [BorrowStatus.REQUESTED, BorrowStatus.APPROVED, BorrowStatus.BORROWED, BorrowStatus.OVERDUE] },
          },
          select: { id: true },
        });
        if (existing) throw new ConflictException('You already have an active request for this book');

        return tx.borrowRequest.create({
          data: { userId, bookId, bookTitle: book.title, bookAuthor: book.author },
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (hasPrismaCode(error, 'P2034')) {
        throw new ConflictException('A request for this book was submitted concurrently; refresh and try again');
      }
      throw error;
    }
  }

  findMine(userId: string) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      orderBy: { requestDate: 'desc' },
    });
  }

  findAll() {
    return this.prisma.borrowRequest.findMany({
      include: { user: { select: { id: true, name: true, email: true } }, book: true, loan: true },
      orderBy: { requestDate: 'asc' },
    });
  }

  async updateStatus(id: string, status: BorrowStatus) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const request = await tx.borrowRequest.findUnique({ where: { id } });
        if (!request) throw new NotFoundException('Borrow request was not found');

        if (status === BorrowStatus.APPROVED || status === BorrowStatus.REJECTED) {
          if (request.status !== BorrowStatus.REQUESTED) {
            throw new ConflictException('Only requested borrow requests can be approved or rejected');
          }
          return tx.borrowRequest.update({ where: { id }, data: { status } });
        }

        if (status === BorrowStatus.CANCELLED) {
          if (request.status !== BorrowStatus.REQUESTED && request.status !== BorrowStatus.APPROVED) {
            throw new ConflictException('Only requested or approved requests can be cancelled');
          }
          return tx.borrowRequest.update({ where: { id }, data: { status } });
        }

        if (status === BorrowStatus.OVERDUE) {
          if (request.status !== BorrowStatus.BORROWED || !request.dueDate || request.dueDate >= new Date()) {
            throw new ConflictException('Only borrowed requests past their due date can be marked overdue');
          }
          return tx.borrowRequest.update({ where: { id }, data: { status } });
        }

        if (status === BorrowStatus.BORROWED) {
          if (request.status !== BorrowStatus.APPROVED) {
            throw new ConflictException('Only approved requests can be marked borrowed');
          }
          const activeLoans = await tx.loan.count({
            where: { userId: request.userId, returnedAt: null },
          });
          if (activeLoans >= 2) throw new BadRequestException('A patron can have a maximum of 2 active loans');

          const inventory = await tx.book.updateMany({
            where: { id: request.bookId, availableCopies: { gt: 0 } },
            data: { availableCopies: { decrement: 1 } },
          });
          if (inventory.count !== 1) throw new ConflictException('This book is currently unavailable');

          const dueDate = new Date(Date.now() + LOAN_DAYS * DAY_MS);
          await tx.loan.create({
            data: { userId: request.userId, bookId: request.bookId, borrowRequestId: id, dueAt: dueDate },
          });
          return tx.borrowRequest.update({ where: { id }, data: { status, dueDate } });
        }

        if (status === BorrowStatus.RETURNED) {
          if ((request.status !== BorrowStatus.BORROWED && request.status !== BorrowStatus.OVERDUE) || !request.dueDate) {
            throw new ConflictException('Only borrowed or overdue requests can be returned');
          }
          const loan = await tx.loan.findUnique({ where: { borrowRequestId: id } });
          if (!loan || loan.returnedAt) throw new ConflictException('The associated loan is already returned or missing');

          const returnDate = new Date();
          const fineAmount = calculateFine(request.dueDate, returnDate);
          const changed = await tx.loan.updateMany({
            where: { id: loan.id, returnedAt: null },
            data: { returnedAt: returnDate },
          });
          if (changed.count !== 1) throw new ConflictException('The associated loan has already been returned');

          await tx.book.update({
            where: { id: request.bookId },
            data: { availableCopies: { increment: 1 } },
          });
          return tx.borrowRequest.update({
            where: { id },
            data: { status, returnDate, fineAmount },
          });
        }

        throw new BadRequestException('This status transition is not supported');
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (hasPrismaCode(error, 'P2034')) {
        throw new ConflictException('The request conflicted with another update; please retry');
      }
      throw error;
    }
  }

  async cancelMine(userId: string, id: string) {
    const changed = await this.prisma.borrowRequest.updateMany({
      where: {
        id,
        userId,
        status: { in: [BorrowStatus.REQUESTED, BorrowStatus.APPROVED] },
      },
      data: { status: BorrowStatus.CANCELLED },
    });
    if (changed.count !== 1) {
      const request = await this.prisma.borrowRequest.findUnique({
        where: { id },
        select: { userId: true },
      });
      if (!request || request.userId !== userId) {
        throw new NotFoundException('Borrow request was not found');
      }
      throw new ConflictException('This borrow request can no longer be cancelled');
    }
    return this.prisma.borrowRequest.findUnique({ where: { id } });
  }
}
