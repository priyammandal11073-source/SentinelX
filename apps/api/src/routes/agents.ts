import { Router } from 'express';
import {
  createTokenHandler,
  registerAgentHandler,
  heartbeatHandler,
  rotateKeyHandler,
  revokeAgentHandler,
  listAgentsHandler,
  getAgentHandler,
} from '../controllers/agentController.js';
import { authenticate, authorizeRoles, authorizePermission } from '../middleware/auth.js';
import { authenticateAgent } from '../middleware/agentAuth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// 1. Enrollment token generation (Admin only)
router.post('/tokens', authenticate, authorizeRoles('ADMIN'), createTokenHandler);

// 2. Agent registration handshake (Public with valid token, rate-limited)
router.post(
  '/register',
  authRateLimiter({ scope: 'agent-register', maxRequests: 20, maxFailures: 10, blockDurationMs: 10 * 60_000 }),
  registerAgentHandler
);

// 3. Agent heartbeat (Authenticated Agent)
router.post('/heartbeat', authenticateAgent, heartbeatHandler);
router.post('/:id/heartbeat', authenticateAgent, heartbeatHandler);

// 4. Agent key rotation (Authenticated Agent)
router.post('/rotate-key', authenticateAgent, rotateKeyHandler);

// 5. Agent revocation (Admin only)
router.post('/:id/revoke', authenticate, authorizeRoles('ADMIN'), revokeAgentHandler);
router.delete('/:id', authenticate, authorizeRoles('ADMIN'), revokeAgentHandler);

// 6. Agent listing and inspection (Authenticated Users with agents:READ permission)
router.get('/', authenticate, authorizePermission('agents', 'READ'), listAgentsHandler);
router.get('/:id', authenticate, authorizePermission('agents', 'READ'), getAgentHandler);

export { router as agentRouter };

