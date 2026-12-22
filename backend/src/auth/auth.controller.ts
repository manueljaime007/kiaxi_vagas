import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { UserResource } from './resources/user.resource.js';
import { Throttle } from '@nestjs/throttler';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private readonly cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };

  private setAuthCookies(
    reply: FastifyReply,
    accessToken: string,
    refreshToken: string,
  ) {
    reply.setCookie('access_token', accessToken, {
      ...this.cookieOptions,
      maxAge: 15 * 60,
    });

    reply.setCookie('refresh_token', refreshToken, {
      ...this.cookieOptions,
      maxAge: 7 * 24 * 60 * 60,
    });
  }

  private clearAuthCookies(reply: FastifyReply) {
    reply.clearCookie('access_token', this.cookieOptions);
    reply.clearCookie('refresh_token', this.cookieOptions);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() dto: LoginDto,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.auth.login(dto, {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    });

    this.setAuthCookies(reply, result.accessToken, result.refreshToken);

    return {
      user: UserResource.from(result.user),
    };
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async refresh(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const token = request.cookies?.refresh_token;

    if (!token) {
      this.clearAuthCookies(reply);
      return { message: 'Refresh token não encontrado' };
    }

    const result = await this.auth.refresh(token);

    this.setAuthCookies(reply, result.accessToken, result.refreshToken);

    return { message: 'Sessão renovada' };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    await this.auth.logout(request.cookies?.refresh_token);

    this.clearAuthCookies(reply);

    return { message: 'Sessão terminada' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(
    @Req()
    request: FastifyRequest & {
      user: {
        id: string;
        name: string;
        email: string;
        status: string;
        email_verified_at: Date | null;
        last_login_at: Date | null;
        created_at: Date;
        sessionId: string;
      };
    },
  ) {
    return {
      user: UserResource.from(request.user),
    };
  }
}
