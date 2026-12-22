import { Module } from '@nestjs/common';
import { SessionsService } from './sessions.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Module({
  providers: [SessionsService, PrismaService],
  exports: [SessionsService],
})
export class SessionsModule {}
