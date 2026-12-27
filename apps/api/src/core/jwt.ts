import * as jwt from 'jsonwebtoken';
import type { JwtPayload, UserRole } from '@fin-bridge/types';
import { env } from '../config/env';
import { UnauthorizedError } from './errors';

export interface SignPayload {
  sub: string;
  email: string;
  role: UserRole;
  tenantId: string | null;
  companyId: string | null;
}

export function signAccessToken(payload: SignPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
  } as jwt.SignOptions);
}

export function signRefreshToken(payload: { sub: string; jti: string }): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_TTL,
  } as jwt.SignOptions);
}

export function verifyAccessToken(token: string): JwtPayload {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
  } catch {
    throw new UnauthorizedError('Invalid or expired access token');
  }
}

export function verifyRefreshToken(token: string): { sub: string; jti: string; exp: number } {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string; jti: string; exp: number };
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token');
  }
}

export function ttlToSeconds(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl);
  if (!match) return 900;
  const n = Number(match[1]);
  const u = match[2];
  return n * (u === 's' ? 1 : u === 'm' ? 60 : u === 'h' ? 3600 : 86400);
}
