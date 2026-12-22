import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

interface CreateSessionInput {
  userId: string;
  userAgent?: string;
  ipAddress?: string;
  rememberMe?: boolean;
}

@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  private generateToken() {
    return randomBytes(64).toString('hex');
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private isTransactionConflict(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2034'
    );
  }

  async create(input: CreateSessionInput) {
    const token = this.generateToken();
    const tokenHash = this.hashToken(token);

    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + (input.rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000,
    );

    const session = await this.prisma.session.create({
      data: {
        user_id: input.userId,
        user_agent: input.userAgent,
        ip_address: input.ipAddress,
        expires_at: expiresAt,
        refreshTokens: {
          create: {
            token_hash: tokenHash,
            expires_at: expiresAt,
          },
        },
      },
      select: {
        id: true,
        expires_at: true,
      },
    });

    return {
      session,
      refreshToken: token,
    };
  }

  async rotate(token: string) {
    const tokenHash = this.hashToken(token);

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const now = new Date();

        const result = await this.prisma.$transaction(
          async (tx) => {
            const current = await tx.refreshToken.findUnique({
              where: { token_hash: tokenHash },
              include: { session: true },
            });

            if (!current) {
              return { status: 'INVALID' as const };
            }

            if (current.used_at) {
              await tx.session.update({
                where: { id: current.session_id },
                data: { revoked_at: now },
              });

              await tx.refreshToken.updateMany({
                where: {
                  session_id: current.session_id,
                  revoked_at: null,
                },
                data: { revoked_at: now },
              });

              return { status: 'REUSED' as const };
            }

            if (
              current.revoked_at ||
              current.session.revoked_at ||
              current.expires_at <= now ||
              current.session.expires_at <= now
            ) {
              return { status: 'INVALID' as const };
            }

            const nextToken = this.generateToken();
            const nextHash = this.hashToken(nextToken);

            const next = await tx.refreshToken.create({
              data: {
                session_id: current.session_id,
                token_hash: nextHash,
                expires_at: current.session.expires_at,
              },
            });

            const updated = await tx.refreshToken.updateMany({
              where: {
                id: current.id,
                used_at: null,
                revoked_at: null,
              },
              data: {
                used_at: now,
                replaced_by_id: next.id,
              },
            });

            if (updated.count !== 1) {
              throw new UnauthorizedException('Refresh token inválido.');
            }

            await tx.session.update({
              where: { id: current.session_id },
              data: { last_used_at: now },
            });

            return {
              status: 'SUCCESS' as const,
              refreshToken: nextToken,
              userId: current.session.user_id,
              sessionId: current.session_id,
            };
          },
          {
            isolationLevel: 'Serializable',
          },
        );

        if (result.status === 'SUCCESS') {
          return result;
        }

        throw new UnauthorizedException(
          result.status === 'REUSED'
            ? 'Sessão revogada por reutilização de token.'
            : 'Refresh token inválido ou expirado.',
        );
      } catch (error) {
        const isConflict =
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'P2034';

        if (isConflict && attempt < 2) {
          continue;
        }

        if (isConflict) {
          throw new UnauthorizedException(
            'Não foi possível renovar a sessão. Tenta novamente.',
          );
        }

        throw error;
      }
    }

    throw new UnauthorizedException('Não foi possível renovar a sessão.');
  }

  async revoke(sessionId: string) {
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.session.updateMany({
        where: {
          id: sessionId,
          revoked_at: null,
        },
        data: { revoked_at: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: {
          session_id: sessionId,
          revoked_at: null,
        },
        data: { revoked_at: now },
      }),
    ]);
  }

  async revokeAll(userId: string) {
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.session.updateMany({
        where: {
          user_id: userId,
          revoked_at: null,
        },
        data: { revoked_at: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: {
          session: { user_id: userId },
          revoked_at: null,
        },
        data: { revoked_at: now },
      }),
    ]);
  }

  async revokeByRefreshToken(token: string) {
    const tokenHash = this.hashToken(token);

    const stored = await this.prisma.refreshToken.findUnique({
      where: { token_hash: tokenHash },
      select: { session_id: true },
    });

    if (stored) {
      await this.revoke(stored.session_id);
    }
  }

  async findActiveByUser(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.session.findMany({
      where: {
        user_id: userId,
        revoked_at: null,
        expires_at: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
        user_agent: true,
        ip_address: true,
        created_at: true,
        last_used_at: true,
        expires_at: true,
      },
      orderBy: {
        last_used_at: 'desc',
      },
    });

    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revokeForUser(userId: string, sessionId: string) {
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.session.updateMany({
        where: {
          id: sessionId,
          user_id: userId,
          revoked_at: null,
        },
        data: {
          revoked_at: now,
        },
      });

      if (result.count === 0) {
        return false;
      }

      await tx.refreshToken.updateMany({
        where: {
          session_id: sessionId,
          revoked_at: null,
        },
        data: {
          revoked_at: now,
        },
      });

      return true;
    });
  }
}
