import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { LoansController } from './loans.controller.js';

describe('LoansController authorization', () => {
  it('requires JWT authentication for every borrowing route', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, LoansController)).toEqual([
      JwtAuthGuard,
    ]);
  });
});
