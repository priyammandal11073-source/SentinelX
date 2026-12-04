import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/token.js';
import { env } from '../config/env.js';

let io: SocketIOServer | null = null;

export interface AuthenticatedSocket extends Socket {
  data: {
    user?: {
      id: string;
      username: string;
      email: string;
      role: string;
    };
  };
}

/**
 * Initializes and mounts Socket.IO onto the HTTP server.
 */
export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const allowed = env.CORS_ORIGIN.split(',').map((o) => o.trim());
        const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
        if (allowed.includes(origin) || (env.NODE_ENV === 'development' && isLocalhost)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  // JWT Handshake Authentication Middleware
  io.use((socket: Socket, next) => {
    try {
      const authHeader = socket.handshake.headers.authorization;
      const token =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null);

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = verifyAccessToken(token);
      socket.data.user = {
        id: decoded.sub,
        username: decoded.username,
        email: decoded.email,
        role: decoded.role,
      };

      next();
    } catch (err: any) {
      next(new Error('Authentication failed: invalid or expired token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    // Auto-join primary broadcast rooms + personal security alert room
    socket.join('alerts');
    socket.join('dashboard');
    socket.join('incidents');
    socket.join('endpoints');
    if (socket.data.user?.id) {
      socket.join(`user:${socket.data.user.id}`);
    }

    socket.on('disconnect', (_reason) => {
      // Clean disconnect
    });
  });

  return io;
}

export function getSocketServer(): SocketIOServer | null {
  return io;
}

export function setSocketServer(instance: SocketIOServer | null): void {
  io = instance;
}

/**
 * Broadcasts a synthesized security alert to all active SOC dashboards and alert queues.
 */
export function broadcastNewAlert(alert: any): void {
  if (!io) return;
  io.to('alerts').to('dashboard').emit('alert:new', {
    event: 'alert:new',
    timestamp: new Date().toISOString(),
    data: alert,
  });
}

/**
 * Broadcasts alert triage state changes (acknowledged, investigating, resolved, etc.).
 */
export function broadcastAlertStatus(alert: any): void {
  if (!io) return;
  io.to('alerts').to('dashboard').emit('alert:status', {
    event: 'alert:status',
    timestamp: new Date().toISOString(),
    data: alert,
  });
}

/**
 * Broadcasts aggregated dashboard metrics.
 */
export function broadcastDashboardMetrics(metrics: any): void {
  if (!io) return;
  io.to('dashboard').emit('metrics:update', {
    event: 'metrics:update',
    timestamp: new Date().toISOString(),
    data: metrics,
  });
}

/**
 * Broadcasts endpoint connectivity changes (online, offline, degraded, disabled, revoked).
 */
export function broadcastEndpointStatus(data: any): void {
  if (!io) return;
  io.to('endpoints').to('dashboard').emit('endpoint:status', {
    event: 'endpoint:status',
    timestamp: new Date().toISOString(),
    data,
  });
}

/**
 * Broadcasts real-time endpoint telemetry metrics (CPU, RAM, spool queue depth).
 */
export function broadcastEndpointTelemetry(data: any): void {
  if (!io) return;
  io.to('endpoints').to('dashboard').emit('endpoint:telemetry', {
    event: 'endpoint:telemetry',
    timestamp: new Date().toISOString(),
    data,
  });
}

/**
 * Broadcasts a newly declared security incident.
 */
export function broadcastNewIncident(incident: any): void {
  if (!io) return;
  io.to('incidents').to('dashboard').emit('incident:new', {
    event: 'incident:new',
    timestamp: new Date().toISOString(),
    data: incident,
  });
}

/**
 * Broadcasts incident status state changes (OPEN, INVESTIGATING, CONTAINED, RESOLVED, CLOSED).
 */
export function broadcastIncidentStatus(data: any): void {
  if (!io) return;
  io.to('incidents').to('dashboard').emit('incident:status', {
    event: 'incident:status',
    timestamp: new Date().toISOString(),
    data,
  });
}

/**
 * Broadcasts incident assignment changes.
 */
export function broadcastIncidentAssignment(data: any): void {
  if (!io) return;
  io.to('incidents').to('dashboard').emit('incident:assignment', {
    event: 'incident:assignment',
    timestamp: new Date().toISOString(),
    data,
  });
}

/**
 * Broadcasts general incident updates (e.g. alert association, comments, containment).
 */
export function broadcastIncidentUpdated(incident: any): void {
  if (!io) return;
  io.to('incidents').to('dashboard').emit('incident:updated', {
    event: 'incident:updated',
    timestamp: new Date().toISOString(),
    data: incident,
  });
}

/**
 * Emits a real-time account security notification to the specific authenticated operator.
 */
export function emitUserSecurityNotification(userId: string, notification: any): void {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit('security:notification', {
    event: 'security:notification',
    timestamp: new Date().toISOString(),
    data: notification,
  });
}

