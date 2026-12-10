import {
  Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { Role } from '../generated/prisma/client.js';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto.js';
import { BorrowRequestsService } from './borrow-requests.service.js';

type AuthRequest = Request & { user: AuthenticatedUser };

@Controller('borrow-requests')
@UseGuards(JwtAuthGuard)
export class BorrowRequestsController {
  constructor(private readonly service: BorrowRequestsService) {}

  @Post()
  create(@Req() req: AuthRequest, @Body() dto: CreateBorrowRequestDto) {
    return this.service.create(req.user.userId, dto.bookId);
  }

  @Get('me')
  findMine(@Req() req: AuthRequest) {
    return this.service.findMine(req.user.userId);
  }

  @Patch(':id/cancel')
  cancel(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.cancelMine(req.user.userId, id);
  }
}

@Controller('admin/borrow-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.LIBRARIAN)
export class AdminBorrowRequestsController {
  constructor(private readonly service: BorrowRequestsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: import('./dto/update-borrow-request.dto.js').UpdateBorrowRequestDto,
  ) {
    return this.service.updateStatus(id, dto.status);
  }
}
