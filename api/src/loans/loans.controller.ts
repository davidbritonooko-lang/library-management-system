import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { LoansService } from './loans.service.js';

type AuthenticatedRequest = Request & { user: AuthenticatedUser };

@Controller('borrow')
@UseGuards(JwtAuthGuard)
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Get('me')
  findMine(@Req() request: AuthenticatedRequest) {
    return this.loansService.findForUser(request.user.userId);
  }
}
