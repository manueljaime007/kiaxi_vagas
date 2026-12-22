import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { verify } from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import { SessionsService } from '../sessions/sessions.service.js';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly sessions: SessionsService,
  ) {}

  async login(
    { email, password }: LoginDto,
    metadata: {
      userAgent?: string;
      ipAddress?: string;
    },
  ) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user?.password_hash || !(await verify(user.password_hash, password))) {
      throw new UnauthorizedException('Credenciais inválidas');
    }

    if (user.status !== 'ACTIVE' || user.deleted_at) {
      const messages = {
        SUSPENDED: 'Conta suspensa',
        INACTIVE: 'Conta inactiva',
        PENDING: 'Conta pendente de validação',
        ACTIVE: 'Conta indisponível',
      };

      throw new ForbiddenException(messages[user.status]);
    }

    const { session, refreshToken } = await this.sessions.create({
      userId: user.id,
      ...metadata,
    });

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      sid: session.id,
    });

    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: { last_login_at: new Date() },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        avatar_file_id: true,
        avatarFile: true,
        email_verified_at: true,
        last_login_at: true,
        created_at: true,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: updatedUser,
    };
  }

  async refresh(token: string) {
    const result = await this.sessions.rotate(token);

    const user = await this.prisma.user.findUnique({
      where: { id: result.userId },
      select: {
        id: true,
        status: true,
        deleted_at: true,
      },
    });

    if (!user || user.status !== 'ACTIVE' || user.deleted_at) {
      await this.sessions.revoke(result.sessionId);
      throw new ForbiddenException('Conta indisponível');
    }

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      sid: result.sessionId,
    });

    return {
      accessToken,
      refreshToken: result.refreshToken,
    };
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await this.sessions.revokeByRefreshToken(refreshToken);
    }
  }

  async getActiveSessions(userId: string, currentSessionId: string) {
    return this.sessions.findActiveByUser(userId, currentSessionId);
  }

  async revokeSession(userId: string, sessionId: string) {
    return this.sessions.revokeForUser(userId, sessionId);
  }
}
