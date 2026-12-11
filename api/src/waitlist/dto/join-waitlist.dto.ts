import { IsUUID } from 'class-validator';

export class JoinWaitlistDto {
  @IsUUID()
  bookId!: string;
}
