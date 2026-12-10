const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export function calculateFine(
  dueDate: Date,
  returnDate: Date,
  ratePerDay = 10,
): number {
  if (
    Number.isNaN(dueDate.getTime()) ||
    Number.isNaN(returnDate.getTime()) ||
    !Number.isFinite(ratePerDay) ||
    ratePerDay < 0
  ) {
    throw new RangeError('Fine calculation requires valid dates and a non-negative rate');
  }

  const daysLate = Math.max(
    0,
    Math.ceil((returnDate.getTime() - dueDate.getTime()) / MILLISECONDS_PER_DAY),
  );
  return daysLate * ratePerDay;
}
