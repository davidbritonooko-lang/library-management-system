import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateLoanDto } from './dto/create-loan.dto.js';
import { LoansService } from './loans.service.js';

type AuthenticatedRequest = Request & { user: AuthenticatedUser };

@Controller('borrow')
@UseGuards(JwtAuthGuard)
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Post()
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateLoanDto,
  ) {
    return this.loansService.borrow(request.user.userId, dto.bookId);
  }

  @Get('me')
  findMine(@Req() request: AuthenticatedRequest) {
    return this.loansService.findForUser(request.user.userId);
  }

  @Patch(':id/return')
  returnLoan(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.loansService.returnLoan(request.user.userId, id);
  }
}
