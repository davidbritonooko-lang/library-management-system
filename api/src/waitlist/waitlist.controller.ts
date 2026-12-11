import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { Role } from '../generated/prisma/client.js';
import { WaitlistService } from './waitlist.service.js';
import { JoinWaitlistDto } from './dto/join-waitlist.dto.js';

type AuthRequest = Request & { user: AuthenticatedUser };

@Controller('waitlist')
@UseGuards(JwtAuthGuard)
export class WaitlistController {
  constructor(private readonly service: WaitlistService) {}

  @Post()
  join(@Req() req: AuthRequest, @Body() dto: JoinWaitlistDto) {
    return this.service.join(req.user.userId, dto.bookId);
  }

  @Get('me')
  findMine(@Req() req: AuthRequest) {
    return this.service.findMine(req.user.userId);
  }

  @Delete(':id')
  cancel(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.cancelMine(req.user.userId, id);
  }
}

@Controller('admin/waitlist')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.LIBRARIAN)
export class AdminWaitlistController {
  constructor(private readonly service: WaitlistService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }
}
