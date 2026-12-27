import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { AppDataSource, RefreshToken, User, UserStatus } from '@fin-bridge/db';
import type { AuthUser, LoginRequest, LoginResponse } from '@fin-bridge/types';
import { ConflictError, UnauthorizedError } from '../../core/errors';
import {
  signAccessToken,
  signRefreshToken,
  ttlToSeconds,
  verifyRefreshToken,
} from '../../core/jwt';
import { env } from '../../config/env';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function toAuthUser(u: User): AuthUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    tenantId: u.tenantId ?? null,
    companyId: u.companyId ?? null,
    avatarUrl: u.avatarUrl ?? null,
  };
}

export const authService = {
  async login(input: LoginRequest, meta: { ip?: string; ua?: string }): Promise<LoginResponse> {
    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { email: input.email.toLowerCase().trim() } });

    if (!user) throw new UnauthorizedError('Invalid credentials');
    if (user.status !== UserStatus.ACTIVE) throw new UnauthorizedError('Account not active');

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) throw new UnauthorizedError('Invalid credentials');

    user.lastLoginAt = new Date();
    await userRepo.save(user);

    return this.issueTokens(user, meta);
  },

  async issueTokens(user: User, meta: { ip?: string; ua?: string }): Promise<LoginResponse> {
    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId ?? null,
      companyId: user.companyId ?? null,
    });

    const jti = crypto.randomUUID();
    const refreshToken = signRefreshToken({ sub: user.id, jti });

    const tokenRepo = AppDataSource.getRepository(RefreshToken);
    await tokenRepo.save(
      tokenRepo.create({
        userId: user.id,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + ttlToSeconds(env.JWT_REFRESH_TTL) * 1000),
        ipAddress: meta.ip,
        userAgent: meta.ua,
      }),
    );

    return {
      user: toAuthUser(user),
      accessToken,
      refreshToken,
      expiresIn: ttlToSeconds(env.JWT_ACCESS_TTL),
    };
  },

  async refresh(refreshToken: string, meta: { ip?: string; ua?: string }): Promise<LoginResponse> {
    const payload = verifyRefreshToken(refreshToken);
    const tokenHash = hashToken(refreshToken);

    const tokenRepo = AppDataSource.getRepository(RefreshToken);
    const existing = await tokenRepo.findOne({ where: { tokenHash } });
    if (!existing || existing.revoked) throw new UnauthorizedError('Refresh token invalid');
    if (existing.expiresAt < new Date()) throw new UnauthorizedError('Refresh token expired');

    existing.revoked = true;
    await tokenRepo.save(existing);

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: payload.sub } });
    if (!user || user.status !== UserStatus.ACTIVE) throw new UnauthorizedError();

    return this.issueTokens(user, meta);
  },

  async logout(refreshToken: string): Promise<void> {
    const tokenRepo = AppDataSource.getRepository(RefreshToken);
    const tokenHash = hashToken(refreshToken);
    await tokenRepo.update({ tokenHash }, { revoked: true });
  },

  async getMe(userId: string): Promise<AuthUser> {
    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedError();
    return toAuthUser(user);
  },

  async register(input: {
    email: string;
    password: string;
    name: string;
    role: User['role'];
    tenantId?: string | null;
    companyId?: string | null;
  }): Promise<AuthUser> {
    const userRepo = AppDataSource.getRepository(User);
    const existing = await userRepo.findOne({
      where: { email: input.email.toLowerCase().trim() },
    });
    if (existing) throw new ConflictError('Email already in use');

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await userRepo.save(
      userRepo.create({
        email: input.email.toLowerCase().trim(),
        passwordHash,
        name: input.name,
        role: input.role,
        status: UserStatus.ACTIVE,
        tenantId: input.tenantId ?? null,
        companyId: input.companyId ?? null,
      }),
    );
    return toAuthUser(user);
  },
};
