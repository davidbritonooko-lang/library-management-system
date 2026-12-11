import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, WaitlistStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { promoteAvailableWaitlistEntries } from './promote-available-waitlist-entries.js';

function hasPrismaCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

@Injectable()
export class WaitlistService {
  constructor(private readonly prisma: PrismaService) {}

  async join(userId: string, bookId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const book = await tx.book.findUnique({
          where: { id: bookId },
          select: { id: true, availableCopies: true },
        });
        if (!book) throw new NotFoundException('Book was not found');
        if (book.availableCopies > 0) {
          throw new ConflictException('This book is available. Submit a borrow request instead.');
        }

        const existing = await tx.waitlistEntry.findFirst({
          where: {
            userId,
            bookId,
            status: { in: [WaitlistStatus.WAITING, WaitlistStatus.READY, WaitlistStatus.CLAIMED] },
          },
          select: { id: true },
        });
        if (existing) throw new ConflictException('You are already on this book waitlist');

        return tx.waitlistEntry.create({
          data: { userId, bookId },
          include: { book: true },
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (hasPrismaCode(error, 'P2002')) {
        throw new ConflictException('You are already on this book waitlist');
      }
      if (hasPrismaCode(error, 'P2034')) {
        throw new ConflictException('The waitlist changed concurrently; refresh and try again');
      }
      throw error;
    }
  }

  async findMine(userId: string) {
    const entries = await this.prisma.waitlistEntry.findMany({
      where: { userId },
      include: { book: true },
      orderBy: { createdAt: 'desc' },
    });
    const bookIds = [...new Set(entries.map((entry) => entry.bookId))];
    if (bookIds.length === 0) return [];

    const activeQueue = await this.prisma.waitlistEntry.findMany({
      where: {
        bookId: { in: bookIds },
        status: { in: [WaitlistStatus.WAITING, WaitlistStatus.READY, WaitlistStatus.CLAIMED] },
      },
      select: { id: true, bookId: true },
      orderBy: [{ bookId: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
    const positions = new Map<string, number>();
    let currentBookId = '';
    let currentPosition = 0;
    for (const entry of activeQueue) {
      if (entry.bookId !== currentBookId) {
        currentBookId = entry.bookId;
        currentPosition = 0;
      }
      currentPosition += 1;
      positions.set(entry.id, currentPosition);
    }

    return entries.map((entry) => ({
      ...entry,
      position: positions.get(entry.id) ?? null,
    }));
  }

  findAll() {
    return this.prisma.waitlistEntry.findMany({
      where: { status: { in: [WaitlistStatus.WAITING, WaitlistStatus.READY, WaitlistStatus.CLAIMED] } },
      include: {
        book: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ bookId: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  async cancelMine(userId: string, id: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const entry = await tx.waitlistEntry.findUnique({
          where: { id },
          select: { userId: true, bookId: true, status: true },
        });
        if (!entry || entry.userId !== userId) {
          throw new NotFoundException('Waitlist entry was not found');
        }
        if (entry.status !== WaitlistStatus.WAITING && entry.status !== WaitlistStatus.READY) {
          throw new ConflictException('This waitlist entry can no longer be cancelled');
        }

        await tx.waitlistEntry.update({
          where: { id },
          data: { status: WaitlistStatus.CANCELLED },
        });

        if (entry.status === WaitlistStatus.READY) {
          const book = await tx.book.findUnique({
            where: { id: entry.bookId },
            select: { availableCopies: true },
          });
          if (book) {
            await promoteAvailableWaitlistEntries(
              tx,
              entry.bookId,
              book.availableCopies,
            );
          }
        }

        return tx.waitlistEntry.findUnique({ where: { id }, include: { book: true } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (hasPrismaCode(error, 'P2034')) {
        throw new ConflictException('The waitlist changed concurrently; refresh and try again');
      }
      throw error;
    }
  }
}
