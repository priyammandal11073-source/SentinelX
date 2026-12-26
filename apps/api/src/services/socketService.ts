import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/token.js';
import { createCorsOriginCallback } from '../utils/cors.js';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { IRole, ActionType } from '../models/Role.js';

let io: SocketIOServer | null = null;

export interface AuthenticatedSocket extends Socket {
  data: {
    user?: {
      id: string;
      username: string;
      email: string;
      role: string;
      sid?: string;
      permissions: Array<{ module: string; actions: ActionType[] }>;
    };
    user_id?: string;
    session_id?: string;
  };
}

function hasSocketPermission(
  permissions: Array<{ module: string; actions: ActionType[] }>,
  moduleName: string,
  action: ActionType = 'READ'
): boolean {
  return permissions.some(
    (p) => (p.module === '*' || p.module === moduleName) && p.actions.includes(action)
  );
}

/**
 * Initializes and mounts Socket.IO onto the HTTP server.
 */
export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: createCorsOriginCallback(() => 'Origin not allowed by CORS'),
      credentials: true,
      methods: ['GET', 'POST'],
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  // JWT + Revocation + RBAC Handshake Authentication Middleware
  io.use(async (socket: Socket, next) => {
    try {
      const authHeader = socket.handshake.headers.authorization;
      const token =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null);

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.sub).populate<{ role_id: IRole }>('role_id');

      if (!user || user.status !== 'ACTIVE') {
        return next(new Error('Authentication failed: account inactive or not found'));
      }

      const role = user.role_id as IRole | null;
      if (!role) {
        return next(new Error('Authentication failed: role unassigned'));
      }

      // Reject tokens issued prior to a password change
      if (user.security?.password_changed_at) {
        const passwordChangedAtSec = Math.floor(user.security.password_changed_at.getTime() / 1000);
        if (decoded.iat < passwordChangedAtSec) {
          return next(new Error('Authentication failed: token revoked by password change'));
        }
      }

      // Verify bound session family (sid) has not been revoked
      if (decoded.sid) {
        const activeSession = await RefreshToken.exists({
          family_id: decoded.sid,
          user_id: user._id,
          is_revoked: false,
          expires_at: { $gt: new Date() },
        });
        if (!activeSession) {
          return next(new Error('Authentication failed: session revoked or expired'));
        }
      }

      socket.data.user = {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: role.name,
        sid: decoded.sid,
        permissions: role.permissions || [],
      };
      socket.data.user_id = user._id.toString();
      socket.data.session_id = decoded.sid;

      next();
    } catch (_err: any) {
      next(new Error('Authentication failed: invalid or expired token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const perms = socket.data.user?.permissions || [];
    const role = socket.data.user?.role;
    const isAdmin = role === 'ADMIN';

    // Join broadcast rooms strictly according to RBAC permissions
    if (isAdmin || hasSocketPermission(perms, 'alerts', 'READ')) {
      socket.join('alerts');
    }
    if (isAdmin || hasSocketPermission(perms, 'dashboard', 'READ')) {
      socket.join('dashboard');
    }
    if (isAdmin || hasSocketPermission(perms, 'incidents', 'READ')) {
      socket.join('incidents');
    }
    if (isAdmin || hasSocketPermission(perms, 'endpoints', 'READ')) {
      socket.join('endpoints');
    }
    if (isAdmin || hasSocketPermission(perms, 'iocs', 'READ')) {
      socket.join('iocs');
    }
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
 * Immediately disconnects live Socket.IO connections belonging to a user
 * (optionally scoped to a specific session_id or excluding a preserved session_id).
 */
export function disconnectUserSockets(
  userId: string,
  sessionId?: string,
  excludeSessionId?: string
): number {
  if (!io || !userId) return 0;
  let disconnected = 0;
  for (const socket of io.sockets.sockets.values()) {
    const sockUserId = socket.data?.user_id || socket.data?.user?.id;
    if (sockUserId !== userId) continue;

    const sockSessionId = socket.data?.session_id || socket.data?.user?.sid;
    if (sessionId && sockSessionId !== sessionId) continue;
    if (excludeSessionId && sockSessionId === excludeSessionId) continue;

    socket.disconnect(true);
    disconnected++;
  }
  return disconnected;
}

/**
 * Broadcasts a synthesized security alert to all active SOC dashboards and alert queues.
 */
export function broadcastNewAlert(alert: any): void {
  if (!io) return;
  io.to('alerts').emit('alert:new', {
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
  io.to('alerts').emit('alert:status', {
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
  io.to('endpoints').emit('endpoint:status', {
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
  io.to('endpoints').emit('endpoint:telemetry', {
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
  io.to('incidents').emit('incident:new', {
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
  io.to('incidents').emit('incident:status', {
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
  io.to('incidents').emit('incident:assignment', {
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
  io.to('incidents').emit('incident:updated', {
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

/**
 * Broadcasts an analyst notification (e.g. from response playbooks) to authorized alert listeners.
 */
export function broadcastAnalystNotification(notification: any): void {
  if (!io) return;
  io.to('alerts').emit('analyst:notification', {
    event: 'analyst:notification',
    timestamp: new Date().toISOString(),
    data: notification,
  });
}

