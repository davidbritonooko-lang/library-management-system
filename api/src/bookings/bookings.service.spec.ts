import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { BookingsService } from './bookings.service.js';

describe('BookingsService', () => {
  const tx = {
    space: { findUnique: vi.fn() },
    booking: { findFirst: vi.fn(), create: vi.fn() },
  };
  const prisma = { $transaction: vi.fn() };
  let service: BookingsService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    );
    tx.space.findUnique.mockResolvedValue({ id: 'space-1', isAvailable: true });
    tx.booking.findFirst.mockResolvedValue(null);
    tx.booking.create.mockResolvedValue({ id: 'booking-1' });
    service = new BookingsService(prisma as unknown as PrismaService);
  });

  it('creates a booking when no confirmed booking overlaps', async () => {
    await expect(service.createBooking('user-1', {
      spaceId: 'space-1',
      date: '2099-01-10',
      startTime: '10:00',
      endTime: '11:00',
    })).resolves.toEqual({ id: 'booking-1' });

    expect(tx.booking.findFirst).toHaveBeenCalledWith({
      where: {
        spaceId: 'space-1',
        date: new Date('2099-01-10T00:00:00.000Z'),
        status: 'CONFIRMED',
        startTime: { lt: new Date('1970-01-01T11:00:00.000Z') },
        endTime: { gt: new Date('1970-01-01T10:00:00.000Z') },
      },
      select: { id: true },
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  });

  it('rejects overlapping confirmed bookings', async () => {
    tx.booking.findFirst.mockResolvedValue({ id: 'existing-booking' });

    await expect(service.createBooking('user-1', {
      spaceId: 'space-1',
      date: '2099-01-10',
      startTime: '10:30',
      endTime: '11:30',
    })).rejects.toMatchObject({ status: 409 });

    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it('rejects invalid time windows', async () => {
    await expect(service.createBooking('user-1', {
      spaceId: 'space-1',
      date: '2099-01-10',
      startTime: '12:00',
      endTime: '11:00',
    })).rejects.toMatchObject({ status: 400 });

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
