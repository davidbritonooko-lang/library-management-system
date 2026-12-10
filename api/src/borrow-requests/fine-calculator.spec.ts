import { calculateFine } from './fine-calculator.js';

describe('calculateFine', () => {
  const due = new Date('2026-01-10T00:00:00.000Z');

  it('returns zero when returned on time', () => {
    expect(calculateFine(due, new Date('2026-01-10T00:00:00.000Z'))).toBe(0);
  });

  it('charges the daily rate for one day late', () => {
    expect(calculateFine(due, new Date('2026-01-11T00:00:00.000Z'))).toBe(10);
  });

  it('charges the daily rate for each day late', () => {
    expect(calculateFine(due, new Date('2026-01-13T00:00:00.000Z'))).toBe(30);
  });

  it('returns zero when returned before the due date', () => {
    expect(calculateFine(due, new Date('2026-01-09T00:00:00.000Z'))).toBe(0);
  });

  it('rounds a partial late day up to one chargeable day', () => {
    expect(calculateFine(due, new Date('2026-01-10T00:01:00.000Z'))).toBe(10);
  });
});
