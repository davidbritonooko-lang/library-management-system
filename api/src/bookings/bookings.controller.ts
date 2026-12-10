import {
  Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { Role } from '../generated/prisma/client.js';
import { CreateSpaceDto } from './dto/create-space.dto.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { BookingsService } from './bookings.service.js';

type AuthRequest = Request & { user: AuthenticatedUser };

@Controller()
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly service: BookingsService) {}

  @Get('spaces')
  findSpaces() {
    return this.service.findSpaces();
  }

  @Post('spaces')
  @UseGuards(RolesGuard)
  @Roles(Role.LIBRARIAN)
  createSpace(@Body() dto: CreateSpaceDto) {
    return this.service.createSpace(dto);
  }

  @Post('bookings')
  createBooking(@Req() req: AuthRequest, @Body() dto: CreateBookingDto) {
    return this.service.createBooking(req.user.userId, dto);
  }

  @Get('bookings/me')
  findMine(@Req() req: AuthRequest) {
    return this.service.findMine(req.user.userId);
  }

  @Patch('bookings/:id/cancel')
  cancelMine(@Req() req: AuthRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.cancelMine(req.user.userId, id);
  }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.LIBRARIAN)
export class AdminBookingsController {
  constructor(private readonly service: BookingsService) {}

  @Get('bookings')
  findAll() {
    return this.service.findAllBookings();
  }

  @Patch('bookings/:id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.cancelAsLibrarian(id);
  }
}
