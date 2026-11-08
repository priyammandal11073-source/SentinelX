import { Router } from 'express';
import { ingestEventsHandler, queryEventsHandler } from '../controllers/ingestionController.js';
import { authenticateAgent } from '../middleware/agentAuth.js';
import { agentRateLimiter } from '../middleware/rateLimiter.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// High-throughput agent batch telemetry ingestion endpoint
router.post('/ingest', authenticateAgent, agentRateLimiter(100, 60000, 5), ingestEventsHandler);

// Analyst security event exploration
router.get('/', authenticate, queryEventsHandler);

export { router as eventRouter };

