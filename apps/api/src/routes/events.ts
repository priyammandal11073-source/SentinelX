import { Router } from 'express';
import { ingestEventsHandler, queryEventsHandler } from '../controllers/ingestionController.js';
import { executeHuntHandler } from '../controllers/huntingController.js';
import { authenticateAgent } from '../middleware/agentAuth.js';
import { agentRateLimiter } from '../middleware/rateLimiter.js';
import { authenticate, authorizePermission } from '../middleware/auth.js';

const router = Router();

// High-throughput agent batch telemetry ingestion endpoint
router.post('/ingest', authenticateAgent, agentRateLimiter(100, 60000, 5), ingestEventsHandler);

// Analyst security event exploration & threat hunting
router.get('/', authenticate, authorizePermission('events', 'READ'), queryEventsHandler);
router.post('/hunt', authenticate, authorizePermission('events', 'READ'), executeHuntHandler);

export { router as eventRouter };

