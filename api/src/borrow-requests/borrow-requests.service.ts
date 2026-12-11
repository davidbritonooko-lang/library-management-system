import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, BorrowStatus, WaitlistStatus } from '../generated/prisma/client.js';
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
          select: { id: true, title: true, author: true, availableCopies: true },
        });
        if (!book) throw new NotFoundException('Book was not found');

        const firstWaitlistEntry = await tx.waitlistEntry.findFirst({
          where: {
            bookId,
            status: { in: [WaitlistStatus.WAITING, WaitlistStatus.READY, WaitlistStatus.CLAIMED] },
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: { id: true, userId: true, status: true },
        });
        if (firstWaitlistEntry) {
          if (
            firstWaitlistEntry.userId !== userId ||
            firstWaitlistEntry.status !== WaitlistStatus.READY
          ) {
            throw new ConflictException('This book is being offered to patrons on the waitlist first');
          }
          if (book.availableCopies < 1) {
            throw new ConflictException('The waitlisted copy is no longer available');
          }
        } else if (book.availableCopies < 1) {
          throw new ConflictException('This book is unavailable. Join the waitlist to be notified when it returns.');
        }

        const existing = await tx.borrowRequest.findFirst({
          where: {
            userId,
            bookId,
            status: { in: [BorrowStatus.REQUESTED, BorrowStatus.APPROVED, BorrowStatus.BORROWED, BorrowStatus.OVERDUE] },
          },
          select: { id: true },
        });
        if (existing) throw new ConflictException('You already have an active request for this book');

        const borrowRequest = await tx.borrowRequest.create({
          data: { userId, bookId, bookTitle: book.title, bookAuthor: book.author },
        });
        if (firstWaitlistEntry) {
          await tx.waitlistEntry.update({
            where: { id: firstWaitlistEntry.id },
            data: { status: WaitlistStatus.CLAIMED },
          });
        }
        return borrowRequest;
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
          const updated = await tx.borrowRequest.update({ where: { id }, data: { status } });
          if (status === BorrowStatus.REJECTED) {
            await tx.waitlistEntry.updateMany({
              where: {
                userId: request.userId,
                bookId: request.bookId,
                status: WaitlistStatus.CLAIMED,
              },
              data: { status: WaitlistStatus.READY },
            });
          }
          return updated;
        }

        if (status === BorrowStatus.CANCELLED) {
          if (request.status !== BorrowStatus.REQUESTED && request.status !== BorrowStatus.APPROVED) {
            throw new ConflictException('Only requested or approved requests can be cancelled');
          }
          const updated = await tx.borrowRequest.update({ where: { id }, data: { status } });
          await tx.waitlistEntry.updateMany({
            where: {
              userId: request.userId,
              bookId: request.bookId,
              status: WaitlistStatus.CLAIMED,
            },
            data: { status: WaitlistStatus.READY },
          });
          return updated;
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

          await tx.waitlistEntry.updateMany({
            where: {
              userId: request.userId,
              bookId: request.bookId,
              status: WaitlistStatus.CLAIMED,
            },
            data: { status: WaitlistStatus.FULFILLED },
          });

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
          const nextWaitlistEntry = await tx.waitlistEntry.findFirst({
            where: { bookId: request.bookId, status: WaitlistStatus.WAITING },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            select: { id: true },
          });
          if (nextWaitlistEntry) {
            await tx.waitlistEntry.update({
              where: { id: nextWaitlistEntry.id },
              data: { status: WaitlistStatus.READY, notifiedAt: returnDate },
            });
          }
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
    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.borrowRequest.updateMany({
        where: {
          id,
          userId,
          status: { in: [BorrowStatus.REQUESTED, BorrowStatus.APPROVED] },
        },
        data: { status: BorrowStatus.CANCELLED },
      });
      if (changed.count !== 1) {
        const request = await tx.borrowRequest.findUnique({
          where: { id },
          select: { userId: true },
        });
        if (!request || request.userId !== userId) {
          throw new NotFoundException('Borrow request was not found');
        }
        throw new ConflictException('This borrow request can no longer be cancelled');
      }

      const request = await tx.borrowRequest.findUnique({
        where: { id },
        select: { bookId: true },
      });
      if (request) {
        await tx.waitlistEntry.updateMany({
          where: { userId, bookId: request.bookId, status: WaitlistStatus.CLAIMED },
          data: { status: WaitlistStatus.READY },
        });
      }
      return tx.borrowRequest.findUnique({ where: { id } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
}
