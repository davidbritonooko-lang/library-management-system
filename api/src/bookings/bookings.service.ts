import {
  ConflictException, Injectable, NotFoundException, BadRequestException,
} from '@nestjs/common';
import { BookingStatus, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSpaceDto } from './dto/create-space.dto.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';

function hasPrismaCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

function asUtcDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function asUtcTime(time: string): Date {
  return new Date(`1970-01-01T${time}:00.000Z`);
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  createSpace(dto: CreateSpaceDto) {
    return this.prisma.space.create({ data: dto });
  }

  findSpaces() {
    return this.prisma.space.findMany({
      where: { isAvailable: true },
      orderBy: { name: 'asc' },
    });
  }

  async createBooking(userId: string, dto: CreateBookingDto) {
    const startTime = asUtcTime(dto.startTime);
    const endTime = asUtcTime(dto.endTime);
    if (endTime <= startTime) {
      throw new BadRequestException('endTime must be later than startTime');
    }
    const date = asUtcDate(dto.date);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    if (date < today || Number.isNaN(date.getTime())) {
      throw new BadRequestException('Bookings must be made for today or a future date');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const space = await tx.space.findUnique({
          where: { id: dto.spaceId },
          select: { id: true, isAvailable: true },
        });
        if (!space || !space.isAvailable) throw new NotFoundException('Available space was not found');

        const conflict = await tx.booking.findFirst({
          where: {
            spaceId: dto.spaceId,
            date,
            status: BookingStatus.CONFIRMED,
            startTime: { lt: endTime },
            endTime: { gt: startTime },
          },
          select: { id: true },
        });
        if (conflict) throw new ConflictException('This space is already booked for that time');

        return tx.booking.create({
          data: { userId, spaceId: dto.spaceId, date, startTime, endTime },
          include: { space: true },
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (hasPrismaCode(error, 'P2034')) {
        throw new ConflictException('This space was booked concurrently; choose another time');
      }
      throw error;
    }
  }

  findMine(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { space: true },
      orderBy: [{ date: 'desc' }, { startTime: 'asc' }],
    });
  }

  findAllBookings() {
    return this.prisma.booking.findMany({
      include: {
        space: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  async cancelMine(userId: string, id: string) {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking || booking.userId !== userId) throw new NotFoundException('Booking was not found');
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new ConflictException('This booking is already cancelled');
    }
    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
    });
  }

  async cancelAsLibrarian(id: string) {
    const booking = await this.prisma.booking.findUnique({ where: { id } });
    if (!booking) throw new NotFoundException('Booking was not found');
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new ConflictException('This booking is already cancelled');
    }
    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
    });
  }
}
