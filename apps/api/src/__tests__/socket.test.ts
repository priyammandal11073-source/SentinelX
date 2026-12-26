import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as Client, Socket as ClientSocket } from 'socket.io-client';
import {
  initSocketServer,
  broadcastNewAlert,
  broadcastAlertStatus,
  broadcastDashboardMetrics,
  broadcastNewIncident,
  broadcastEndpointStatus,
  disconnectUserSockets,
  getSocketServer,
} from '../services/socketService.js';
import { generateAccessToken } from '../utils/token.js';
import { runSeed } from '../scripts/seed.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { RefreshToken } from '../models/RefreshToken.js';

let mongoServer: MongoMemoryServer;
let httpServer: http.Server;
let port: number;
let validToken: string;
let revokedSessionToken: string;
let suspendedUserToken: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await runSeed();

  const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
  const activeUser = await User.create({
    username: 'socket_tester',
    email: 'tester@sentinelx.local',
    role_id: analystRole!._id,
    status: 'ACTIVE',
    profile: { first_name: 'Socket', last_name: 'Tester' },
  });

  const activeFamilyId = crypto.randomUUID();
  await RefreshToken.create({
    token_hash: crypto.randomBytes(32).toString('hex'),
    user_id: activeUser._id,
    family_id: activeFamilyId,
    is_revoked: false,
    expires_at: new Date(Date.now() + 60 * 60 * 1000),
  });

  const revokedFamilyId = crypto.randomUUID();
  await RefreshToken.create({
    token_hash: crypto.randomBytes(32).toString('hex'),
    user_id: activeUser._id,
    family_id: revokedFamilyId,
    is_revoked: true,
    expires_at: new Date(Date.now() + 60 * 60 * 1000),
  });

  const suspendedUser = await User.create({
    username: 'socket_suspended',
    email: 'suspended@sentinelx.local',
    role_id: analystRole!._id,
    status: 'SUSPENDED',
    profile: { first_name: 'Suspended', last_name: 'User' },
  });

  validToken = generateAccessToken({
    sub: activeUser._id.toString(),
    username: activeUser.username,
    email: activeUser.email,
    role: 'SECURITY_ANALYST',
    sid: activeFamilyId,
  });

  revokedSessionToken = generateAccessToken({
    sub: activeUser._id.toString(),
    username: activeUser.username,
    email: activeUser.email,
    role: 'SECURITY_ANALYST',
    sid: revokedFamilyId,
  });

  suspendedUserToken = generateAccessToken({
    sub: suspendedUser._id.toString(),
    username: suspendedUser.username,
    email: suspendedUser.email,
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
  if (httpServer) {
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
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

  it('should reject connection when bound session family has been revoked (API-09)', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: revokedSessionToken },
      transports: ['websocket'],
      reconnection: false,
    });

    const errorPromise = new Promise<string>((resolve) => {
      client.on('connect_error', (err) => {
        resolve(err.message);
      });
    });

    const msg = await errorPromise;
    expect(msg).toContain('session revoked or expired');
    client.close();
  });

  it('should reject connection when user account is SUSPENDED (API-09)', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: suspendedUserToken },
      transports: ['websocket'],
      reconnection: false,
    });

    const errorPromise = new Promise<string>((resolve) => {
      client.on('connect_error', (err) => {
        resolve(err.message);
      });
    });

    const msg = await errorPromise;
    expect(msg).toContain('account inactive or not found');
    client.close();
  });

  it('should successfully authenticate and connect with a valid JWT access token', async () => {
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: validToken },
      transports: ['websocket'],
      reconnection: false,
    });

    const connectPromise = new Promise<boolean>((resolve, reject) => {
      client.on('connect', () => resolve(true));
      client.on('connect_error', (err) => reject(err));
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

    await new Promise<void>((resolve, reject) => {
      client.on('connect', () => resolve());
      client.on('connect_error', (err) => reject(err));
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

    await new Promise<void>((resolve, reject) => {
      client.on('connect', () => resolve());
      client.on('connect_error', (err) => reject(err));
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

    await new Promise<void>((resolve, reject) => {
      client.on('connect', () => resolve());
      client.on('connect_error', (err) => reject(err));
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

  it('isolates module rooms so dashboard-only users do not receive alert/incident/endpoint/ioc broadcasts (H-S2)', async () => {
    const dashboardOnlyRole = await Role.create({
      name: 'DASHBOARD_ONLY_TEST',
      display_name: 'Dashboard Only Test',
      description: 'Only has dashboard:READ',
      is_system_role: false,
      permissions: [{ module: 'dashboard', actions: ['READ'] }],
    });
    const dashboardOnlyUser = await User.create({
      username: 'dashboard_only_socket_user',
      email: 'dashonly@sentinelx.local',
      role_id: dashboardOnlyRole._id,
      status: 'ACTIVE',
      profile: { first_name: 'Dash', last_name: 'Only' },
    });
    const dashToken = generateAccessToken({
      sub: dashboardOnlyUser._id.toString(),
      username: dashboardOnlyUser.username,
      email: dashboardOnlyUser.email,
      role: 'DASHBOARD_ONLY_TEST',
    });

    const dashClient: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: dashToken },
      transports: ['websocket'],
      reconnection: false,
    });
    const analystClient: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: validToken },
      transports: ['websocket'],
      reconnection: false,
    });

    await Promise.all([
      new Promise<void>((resolve, reject) => {
        dashClient.on('connect', () => resolve());
        dashClient.on('connect_error', reject);
      }),
      new Promise<void>((resolve, reject) => {
        analystClient.on('connect', () => resolve());
        analystClient.on('connect_error', reject);
      }),
    ]);

    const leakedEvents: string[] = [];
    dashClient.on('alert:new', () => leakedEvents.push('alert:new'));
    dashClient.on('incident:new', () => leakedEvents.push('incident:new'));
    dashClient.on('endpoint:status', () => leakedEvents.push('endpoint:status'));
    dashClient.on('threat-intel:match', () => leakedEvents.push('threat-intel:match'));

    const analystIocMatch = new Promise<any>((resolve) => {
      analystClient.on('threat-intel:match', (payload) => resolve(payload));
    });

    broadcastNewAlert({ alert_id: 'alt_isolated_1', severity: 'HIGH' });
    broadcastNewIncident({ incident_id: 'inc_isolated_1', severity: 'HIGH' });
    broadcastEndpointStatus({ endpoint_id: 'ep_isolated_1', status: 'OFFLINE' });
    getSocketServer()?.to('iocs').emit('threat-intel:match', { indicatorId: 'ioc_1' });

    const receivedIoc = await analystIocMatch;
    expect(receivedIoc.indicatorId).toBe('ioc_1');

    // Allow event loop flush to confirm dashboard-only user received none of the module events
    await new Promise((r) => setTimeout(r, 150));
    expect(leakedEvents).toEqual([]);

    dashClient.close();
    analystClient.close();
  });

  it('immediately disconnects live sockets for a revoked session/user via disconnectUserSockets (H-S2)', async () => {
    const activeUser = await User.findOne({ username: 'socket_tester' });
    const client: ClientSocket = Client(`http://localhost:${port}`, {
      auth: { token: validToken },
      transports: ['websocket'],
      reconnection: false,
    });

    await new Promise<void>((resolve, reject) => {
      client.on('connect', () => resolve());
      client.on('connect_error', reject);
    });

    const disconnectedPromise = new Promise<string>((resolve) => {
      client.on('disconnect', (reason) => resolve(reason));
    });

    const count = disconnectUserSockets(activeUser!._id.toString());
    expect(count).toBeGreaterThanOrEqual(1);

    const reason = await disconnectedPromise;
    expect(reason).toBeTruthy();
    expect(client.connected).toBe(false);
    client.close();
  });
});
