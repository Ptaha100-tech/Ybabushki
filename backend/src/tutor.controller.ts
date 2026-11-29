import { Body, Controller, Delete, Get, Post, UseGuards } from '@nestjs/common';
import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthGuard, AuthUser, CurrentUser } from './auth/guards';
import { TutorCtx, TutorService } from './tutor.service';

class ChatDto {
  @IsString() @MaxLength(700) message: string;
  @IsOptional() @IsIn(['boy', 'glasses', 'pink']) hero?: string;
  @IsOptional() @IsObject() ctx?: TutorCtx;
}

class StartDto {
  @IsOptional() @IsIn(['boy', 'glasses', 'pink']) hero?: string;
}

/** Чат с ИИ-репетитором. */
@Controller('tutor')
@UseGuards(AuthGuard)
export class TutorController {
  constructor(private tutor: TutorService) {}

  @Get('status') status(@CurrentUser() u: AuthUser) { return this.tutor.status(u.id, u.role); }
  @Get('history') history(@CurrentUser() u: AuthUser) { return this.tutor.history(u.id); }
  @Delete('history') clear(@CurrentUser() u: AuthUser) { return this.tutor.clear(u.id); }
  @Post('start') start(@CurrentUser() u: AuthUser, @Body() d: StartDto) { return this.tutor.start(u.id, u.role, d.hero); }
  @Post('chat') chat(@CurrentUser() u: AuthUser, @Body() d: ChatDto) { return this.tutor.chat(u.id, u.role, d); }
}
