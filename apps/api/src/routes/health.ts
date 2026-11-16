import { Router, Request, Response } from 'express';
import { getDatabaseHealth } from '../config/database.js';
import { env } from '../config/env.js';

export const healthRouter = Router();

const handleHealthCheck = (_req: Request, res: Response) => {
  const dbHealth = getDatabaseHealth();
  const uptimeSeconds = Math.floor(process.uptime());

  // Determine overall service status
  const isHealthy = dbHealth.status === 'connected';

  res.status(isHealthy ? 200 : 503).json({
    success: true,
    data: {
      status: isHealthy ? 'HEALTHY' : 'DEGRADED',
      service: 'sentinelx-api',
      version: '1.0.0',
      environment: env.NODE_ENV,
      node_version: process.version,
      timestamp: new Date().toISOString(),
      uptime_seconds: uptimeSeconds,
      components: {
        database: {
          status: dbHealth.status.toUpperCase(),
        },
      },
    },
  });
};

// Liveness probe (checks process is running)
const handleLivenessCheck = (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    status: 'ALIVE',
    service: 'sentinelx-api',
    timestamp: new Date().toISOString(),
  });
};

// Readiness probe (checks database dependency is ready)
const handleReadinessCheck = (_req: Request, res: Response) => {
  const dbHealth = getDatabaseHealth();
  const isReady = dbHealth.status === 'connected';

  if (!isReady) {
    return res.status(503).json({
      success: false,
      status: 'NOT_READY',
      reason: 'Database not connected',
      timestamp: new Date().toISOString(),
    });
  }

  return res.status(200).json({
    success: true,
    status: 'READY',
    service: 'sentinelx-api',
    timestamp: new Date().toISOString(),
  });
};

healthRouter.get('/', handleHealthCheck);
healthRouter.get('/health', handleHealthCheck);
healthRouter.get('/live', handleLivenessCheck);
healthRouter.get('/ready', handleReadinessCheck);
