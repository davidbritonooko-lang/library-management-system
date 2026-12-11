import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class LoansService {
  constructor(private readonly prisma: PrismaService) {}

  findForUser(userId: string) {
    return this.prisma.loan.findMany({
      where: { userId },
      include: { book: { include: { genre: true } } },
      orderBy: { borrowedAt: 'desc' },
    });
  }
}
