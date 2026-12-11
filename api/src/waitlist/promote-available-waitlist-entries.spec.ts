import { WaitlistStatus } from '../generated/prisma/client.js';
import { promoteAvailableWaitlistEntries } from './promote-available-waitlist-entries.js';

describe('promoteAvailableWaitlistEntries', () => {
  const tx = {
    waitlistEntry: {
      count: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    tx.waitlistEntry.count.mockResolvedValue(0);
    tx.waitlistEntry.update.mockResolvedValue({});
  });

  it('promotes FIFO entries only for copies not already offered', async () => {
    tx.waitlistEntry.count.mockResolvedValue(1);
    tx.waitlistEntry.findFirst
      .mockResolvedValueOnce({ id: 'first' })
      .mockResolvedValueOnce({ id: 'second' })
      .mockResolvedValueOnce(null);

    const now = new Date('2026-12-11T00:00:00.000Z');
    const promoted = await promoteAvailableWaitlistEntries(
      tx as never,
      'book-1',
      3,
      now,
    );

    expect(promoted).toBe(2);
    expect(tx.waitlistEntry.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'first' },
      data: { status: WaitlistStatus.READY, notifiedAt: now },
    });
    expect(tx.waitlistEntry.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'second' },
      data: { status: WaitlistStatus.READY, notifiedAt: now },
    });
  });

  it('does not promote more patrons than the available inventory permits', async () => {
    tx.waitlistEntry.count.mockResolvedValue(2);

    const promoted = await promoteAvailableWaitlistEntries(
      tx as never,
      'book-1',
      1,
    );

    expect(promoted).toBe(0);
    expect(tx.waitlistEntry.findFirst).not.toHaveBeenCalled();
  });
});
