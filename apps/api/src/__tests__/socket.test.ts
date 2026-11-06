import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import { initSocketServer, broadcastNewAlert, broadcastAlertStatus, broadcastDashboardMetrics } from '../services/socketService.js';
import { generateAccessToken } from '../utils/token.js';

let httpServer: http.Server;
let port: number;
let validToken: string;

beforeAll(async () => {
  validToken = generateAccessToken({
    sub: 'user-socket-test-123',
    username: 'socket_tester',
    email: 'tester@sentinelx.local',
    role: 'SECURITY_ANALYST',
  });

  httpServer = http.createServer();
  initSocketServer(httpServer);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, () => {
      const addr = httpServer.address();
      if (addr && typeof addr === 'object') {
        port = addr.port;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    httpServer.close(() => resolve());
  });
});

describe('Real-time Socket.IO Gateway', () => {
  it('should reject connection when no authentication token is provided', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      transports: ['websocket'],
      reconnection: false,
    });

    const errorPromise = new Promise<string>((resolve) => {
      client.on('connect_error', (err) => {
        resolve(err.message);
      });
    });

    const msg = await errorPromise;
    expect(msg).toContain('Authentication token required');
    client.close();
  });

  it('should reject connection when token is invalid or corrupted', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: 'invalid_corrupted_token' },
      transports: ['websocket'],
      reconnection: false,
    });

    const errorPromise = new Promise<string>((resolve) => {
      client.on('connect_error', (err) => {
        resolve(err.message);
      });
    });

    const msg = await errorPromise;
    expect(msg).toContain('invalid or expired token');
    client.close();
  });

  it('should successfully authenticate and connect with a valid JWT access token', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: validToken },
      transports: ['websocket'],
      reconnection: false,
    });

    const connectPromise = new Promise<boolean>((resolve) => {
      client.on('connect', () => {
        resolve(true);
      });
    });

    const connected = await connectPromise;
    expect(connected).toBe(true);
    expect(client.connected).toBe(true);
    client.close();
  });

  it('should receive broadcasted alert:new events in the alerts room', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: validToken },
      transports: ['websocket'],
      reconnection: false,
    });

    await new Promise<void>((resolve) => {
      client.on('connect', () => resolve());
    });

    const alertEventPromise = new Promise<any>((resolve) => {
      client.on('alert:new', (payload) => {
        resolve(payload);
      });
    });

    // Broadcast test alert
    broadcastNewAlert({
      alert_id: 'alt_socket_test_01',
      title: 'Real-time WebSocket Test Alert',
      severity: 'CRITICAL',
    });

    const received = await alertEventPromise;
    expect(received.event).toBe('alert:new');
    expect(received.data.alert_id).toBe('alt_socket_test_01');
    expect(received.data.severity).toBe('CRITICAL');

    client.close();
  });

  it('should receive broadcasted alert:status triage updates', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: validToken },
      transports: ['websocket'],
      reconnection: false,
    });

    await new Promise<void>((resolve) => {
      client.on('connect', () => resolve());
    });

    const statusEventPromise = new Promise<any>((resolve) => {
      client.on('alert:status', (payload) => {
        resolve(payload);
      });
    });

    // Broadcast status update
    broadcastAlertStatus({
      alert_id: 'alt_socket_test_01',
      status: 'ACKNOWLEDGED',
    });

    const received = await statusEventPromise;
    expect(received.event).toBe('alert:status');
    expect(received.data.status).toBe('ACKNOWLEDGED');

    client.close();
  });

  it('should receive broadcasted metrics:update metrics', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: validToken },
      transports: ['websocket'],
      reconnection: false,
    });

    await new Promise<void>((resolve) => {
      client.on('connect', () => resolve());
    });

    const metricsEventPromise = new Promise<any>((resolve) => {
      client.on('metrics:update', (payload) => {
        resolve(payload);
      });
    });

    broadcastDashboardMetrics({
      total_alerts: 42,
      critical_and_high_alerts: 5,
    });

    const received = await metricsEventPromise;
    expect(received.event).toBe('metrics:update');
    expect(received.data.total_alerts).toBe(42);

    client.close();
  });
});

