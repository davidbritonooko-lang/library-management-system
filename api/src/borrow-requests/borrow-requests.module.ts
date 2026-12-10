import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { BorrowRequestsController, AdminBorrowRequestsController } from './borrow-requests.controller.js';
import { BorrowRequestsService } from './borrow-requests.service.js';

@Module({
  imports: [AuthModule],
  controllers: [BorrowRequestsController, AdminBorrowRequestsController],
  providers: [BorrowRequestsService],
  exports: [BorrowRequestsService],
})
export class BorrowRequestsModule {}
