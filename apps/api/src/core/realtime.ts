import type { Server as HttpServer } from 'http';
import { Server, type Socket } from 'socket.io';
import { env } from '../config/env';
import { verifyAccessToken } from './jwt';
import { logger } from '../config/logger';

export interface RealtimeNotification {
  id: string;
  type: 'UPLOAD' | 'EXTRACT' | 'REVIEW' | 'APPROVE' | 'REJECT' | 'INFO';
  title: string;
  message: string;
  href?: string;
  createdAt: string;
}

let io: Server | null = null;

export function initRealtime(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: env.API_CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    },
    path: '/socket.io',
  });

  io.use((socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ??
        (socket.handshake.headers.authorization?.replace('Bearer ', '') as string);
      if (!token) return next(new Error('unauthorized'));
      const user = verifyAccessToken(token);
      socket.data.user = user;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as {
      sub: string;
      tenantId: string | null;
      companyId: string | null;
      role: string;
    };
    void socket.join(`user:${user.sub}`);
    if (user.tenantId) void socket.join(`tenant:${user.tenantId}`);
    if (user.companyId) void socket.join(`company:${user.companyId}`);
    if (user.role === 'PLATFORM_ADMIN') void socket.join('platform');
  });

  logger.info('Socket.IO realtime ready');
  return io;
}

export function pushNotification(params: {
  tenantId: string;
  companyId?: string;
  notification: RealtimeNotification;
}): void {
  if (!io) return;
  const payload = params.notification;
  io.to(`tenant:${params.tenantId}`).emit('notification', payload);
  if (params.companyId) {
    io.to(`company:${params.companyId}`).emit('notification', payload);
  }
}

export function notifyUser(userId: string, notification: RealtimeNotification): void {
  if (!io) return;
  io.to(`user:${userId}`).emit('notification', notification);
}
