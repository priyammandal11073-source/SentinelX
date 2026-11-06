import express, { Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';

const app = express();

// Global middleware
app.use(cors({
  origin: env.CORS_ORIGIN,
  credentials: true,
}));
app.use(express.json());
app.use(requestLogger);

// API Routes
app.use('/api/v1/health', healthRouter);

// Catch-all for undefined routes
app.use((req: Request, res: Response) => {
  res.status(404).json({
    status: 'error',
    message: `Route ${req.method} ${req.originalUrl} not found`,
    timestamp: new Date().toISOString(),
  });
});

// Centralized error handling
app.use(errorHandler);

// Server instance placeholder
let server: ReturnType<typeof app.listen> | null = null;

async function startServer(): Promise<void> {
  // Connect to MongoDB (non-fatal for health endpoint checks in local scaffolding if offline)
  try {
    await connectDatabase();
  } catch (err) {
    console.warn('[Server] Initial MongoDB connection failed. Continuing startup...');
  }

  server = app.listen(env.PORT, () => {
    console.log(`[Server] SentinelX API server running on port ${env.PORT} in ${env.NODE_ENV} mode`);
    console.log(`[Server] Health endpoint available at http://localhost:${env.PORT}/api/v1/health`);
  });
}

// Graceful shutdown handler
async function gracefulShutdown(signal: string): Promise<void> {
  console.log(`\n[Server] Received ${signal}. Starting graceful shutdown...`);

  if (server) {
    server.close(() => {
      console.log('[Server] HTTP server closed.');
    });
  }

  try {
    await disconnectDatabase();
    console.log('[Server] Database disconnected cleanly.');
  } catch (err) {
    console.error('[Server] Error disconnecting database:', err);
  }

  process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});

export { app };
