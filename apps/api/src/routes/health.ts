import { Router, Request, Response } from 'express';
import { getDatabaseHealth } from '../config/database.js';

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

healthRouter.get('/', handleHealthCheck);
healthRouter.get('/health', handleHealthCheck);
