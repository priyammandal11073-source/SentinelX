import { createServer, Server as HttpServer } from 'http';
import express, { Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase, getDatabaseHealth } from './config/database.js';
import './models/index.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { mongoSanitize } from './middleware/mongoSanitize.js';
import { requireDatabaseReady } from './middleware/dbReadiness.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { agentRouter } from './routes/agents.js';
import { eventRouter } from './routes/events.js';
import { endpointRouter } from './routes/endpoints.js';
import { alertRouter } from './routes/alerts.js';
import { ruleRouter } from './routes/rules.js';
import { dashboardRouter } from './routes/dashboard.js';
import { incidentRouter } from './routes/incidents.js';
import { threatIntelRouter } from './routes/threatIntel.js';
import { huntingRouter } from './routes/hunting.js';
import { mitreRouter } from './routes/mitre.js';
import { playbookRouter } from './routes/playbooks.js';
import { reportRouter } from './routes/reports.js';
import { complianceRouter } from './routes/compliance.js';
import { adminRouter } from './routes/admin.js';
import { logSourceRouter } from './routes/logSources.js';
import { uiAuditRouter } from './routes/uiAudit.js';
import { getActiveRulesInternalHandler } from './controllers/ruleController.js';
import { requireInternalServiceKey } from './middleware/internalAuth.js';
import { initSocketServer, getSocketServer } from './services/socketService.js';
import { startStaleAgentSweeper, stopStaleAgentSweeper } from './services/agentService.js';
import {
  startAuditReconciliationWorker,
  stopAuditReconciliationWorker,
} from './services/uiAuditService.js';
import { getPublicPlatformConfig } from './services/settingsRuntimeService.js';
import { createCorsOriginCallback } from './utils/cors.js';

const app = express();

// Configure Express trust proxy explicitly from TRUST_PROXY env (prevents X-Forwarded-* spoofing)
function parseTrustProxy(raw: string): boolean | number | string {
  const trimmed = (raw || 'false').trim().toLowerCase();
  if (trimmed === 'false' || trimmed === '0' || trimmed === '') return false;
  if (trimmed === 'true') return true;
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  return raw.trim();
}
app.set('trust proxy', parseTrustProxy(env.TRUST_PROXY));

// Disable Express fingerprinting header
app.disable('x-powered-by');

// Security response headers & NoSQL injection mitigation
app.use(securityHeaders);

// Global middleware
app.use(
  cors({
    origin: createCorsOriginCallback(),
    credentials: true,
  })
);
app.use(cookieParser(env.COOKIE_SECRET) as any);
// 2MB payload ceiling for high-throughput batch ingestion
app.use(express.json({ limit: '2mb' }));
// Support Apple Sign-In form_post callbacks (parsed before mongoSanitize)
app.use('/api/v1/auth/oauth/:provider/callback', express.urlencoded({ extended: false, limit: '64kb' }));
app.use(mongoSanitize);
app.use(requestLogger);

// API Routes
app.use('/api/v1/health', healthRouter);

// Enforce database connection readiness on all data-backed routes
app.use('/api/v1', requireDatabaseReady);

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/agents', agentRouter);
app.use('/api/v1/events', eventRouter);
app.use('/api/v1/endpoints', endpointRouter);
app.use('/api/v1/alerts', alertRouter);
app.use('/api/v1/rules', ruleRouter);
app.use('/api/v1/dashboard', dashboardRouter);
app.use('/api/v1/incidents', incidentRouter);
app.use('/api/v1/threat-intel', threatIntelRouter);
app.use('/api/v1/hunting', huntingRouter);
app.use('/api/v1/mitre', mitreRouter);
app.use('/api/v1/playbooks', playbookRouter);
app.use('/api/v1/reports', reportRouter);
app.use('/api/v1/compliance', complianceRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/log-sources', logSourceRouter);
app.use('/api/v1/ui-audit', uiAuditRouter);

// Inter-service endpoints (Section 3 of API_DESIGN.md)
app.get('/internal/rules/active', requireDatabaseReady, requireInternalServiceKey, getActiveRulesInternalHandler);
app.get('/internal/config', requireDatabaseReady, requireInternalServiceKey, async (_req: Request, res: Response, next) => {
  try {
    const config = await getPublicPlatformConfig();
    res.status(200).json({ success: true, data: config });
  } catch (err) {
    next(err);
  }
});

// Catch-all for undefined routes
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
      request_id: (req.headers['x-request-id'] as string) || 'unknown',
      timestamp: new Date().toISOString(),
    },
  });
});

// Centralized error handling
app.use(errorHandler);

// Server instance placeholder
let server: HttpServer | null = null;

export async function startServer(): Promise<HttpServer> {
  await connectDatabase();

  const dbHealth = getDatabaseHealth();
  if (dbHealth.status !== 'connected' || mongoose.connection.readyState !== 1) {
    throw new Error('Database connection failed to initialize. Aborting server startup.');
  }

  const httpServer = createServer(app);
  initSocketServer(httpServer);

  server = httpServer.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[Server] SentinelX API server running on port ${env.PORT} in ${env.NODE_ENV} mode`);
    console.log(`[Server] Health endpoint: http://localhost:${env.PORT}/api/v1/health`);
    console.log(`[Server] Auth endpoint: http://localhost:${env.PORT}/api/v1/auth/login`);
    console.log(`[Server] Ingestion endpoint: http://localhost:${env.PORT}/api/v1/events/ingest`);
    console.log(`[Server] Dashboard endpoint: http://localhost:${env.PORT}/api/v1/dashboard/metrics`);
    console.log(`[Server] Socket.IO server mounted on port ${env.PORT}`);

    startStaleAgentSweeper();
    startAuditReconciliationWorker();
  });

  return server;
}

// Graceful shutdown handler
export async function gracefulShutdown(signal = 'SIGTERM'): Promise<void> {
  console.log(`\n[Server] Received ${signal}. Starting graceful shutdown...`);

  stopStaleAgentSweeper();
  stopAuditReconciliationWorker();

  if (server) {
    const io = getSocketServer();
    if (io) {
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
    }
    await new Promise<void>((resolve) => {
      server!.close(() => {
        console.log('[Server] HTTP and Socket.IO servers closed.');
        resolve();
      });
    });
    server = null;
  }

  try {
    await disconnectDatabase();
    console.log('[Server] Database disconnected cleanly.');
  } catch (err) {
    console.error('[Server] Error disconnecting database:', err);
  }
}

// Start listener only when run directly (not during unit testing)
if (process.env.NODE_ENV !== 'test') {
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM').then(() => process.exit(0)));
  process.on('SIGINT', () => gracefulShutdown('SIGINT').then(() => process.exit(0)));

  startServer().catch((err) => {
    console.error('[Server] Fatal startup error:', err);
    process.exit(1);
  });
}

export { app };
