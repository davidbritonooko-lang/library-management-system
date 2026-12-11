import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AdminWaitlistController, WaitlistController } from './waitlist.controller.js';
import { WaitlistService } from './waitlist.service.js';

@Module({
  imports: [AuthModule],
  controllers: [WaitlistController, AdminWaitlistController],
  providers: [WaitlistService],
  exports: [WaitlistService],
})
export class WaitlistModule {}
