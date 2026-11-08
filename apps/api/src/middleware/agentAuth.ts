import { Request, Response, NextFunction } from 'express';
import { Agent } from '../models/Agent.js';
import { Endpoint } from '../models/Endpoint.js';
import { hashToken } from '../utils/token.js';
import { ApiError } from '../utils/errors.js';
import '../types/agent.js';

/**
 * Authenticates endpoint agents using dedicated custom headers:
 * - X-SentinelX-Agent-ID: Unique agent identifier ('agt_*')
 * - X-SentinelX-Agent-Key: Plaintext agent API key ('agk_live_*')
 *
 * Verifies credentials against SHA-256 hash in database.
 * Rejects revoked or inactive agents.
 */
export async function authenticateAgent(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawAgentId =
      (req.headers['x-sentinelx-agent-id'] as string) ||
      (req.headers['X-SentinelX-Agent-ID'] as string);
    const rawApiKey =
      (req.headers['x-sentinelx-agent-key'] as string) ||
      (req.headers['X-SentinelX-Agent-Key'] as string);

    if (!rawAgentId || !rawApiKey) {
      throw ApiError.unauthorized(
        'Missing required agent authentication headers (X-SentinelX-Agent-ID, X-SentinelX-Agent-Key)',
        'AGENT_UNAUTHENTICATED'
      );
    }

    const agentId = rawAgentId.trim();
    const apiKey = rawApiKey.trim();

    if (!agentId.startsWith('agt_')) {
      throw ApiError.unauthorized('Invalid agent identifier format', 'AGENT_UNAUTHENTICATED');
    }

    // Look up agent by agent_id
    const agent = await Agent.findOne({ agent_id: agentId });
    if (!agent) {
      throw ApiError.unauthorized('Invalid agent credentials', 'AGENT_UNAUTHENTICATED');
    }

    // Check revocation status before running cryptographic verification
    if (agent.status === 'REVOKED') {
      throw ApiError.unauthorized(
        'Agent access has been permanently revoked by an administrator',
        'AGENT_REVOKED'
      );
    }

    // Cryptographic SHA-256 verification of the API key
    const computedHash = hashToken(apiKey);
    if (agent.auth.api_key_hash !== computedHash) {
      throw ApiError.unauthorized('Invalid agent credentials', 'AGENT_UNAUTHENTICATED');
    }

    // Retrieve associated endpoint
    const endpoint = await Endpoint.findById(agent.endpoint_id);
    if (!endpoint) {
      throw ApiError.unauthorized(
        'Associated endpoint record could not be found',
        'AGENT_UNAUTHENTICATED'
      );
    }

    // Attach verified agent and endpoint to request context
    req.agent = agent;
    req.endpoint = endpoint;

    next();
  } catch (error) {
    next(error);
  }
}

