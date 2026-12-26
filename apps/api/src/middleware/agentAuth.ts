import { Request, Response, NextFunction } from 'express';
import { Agent } from '../models/Agent.js';
import { Endpoint } from '../models/Endpoint.js';
import { hashToken } from '../utils/token.js';
import { timingSafeEqualStrings } from '../utils/crypto.js';
import { ApiError } from '../utils/errors.js';
import { getSettingBoolean } from '../services/settingsRuntimeService.js';
import '../types/agent.js';

function isLoopbackIp(ip?: string): boolean {
  if (!ip) return false;
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

/**
 * Authenticates endpoint agents using dedicated custom headers:
 * - X-SentinelX-Agent-ID: Unique agent identifier ('agt_*')
 * - X-SentinelX-Agent-Key: Plaintext agent API key ('agk_live_*')
 *
 * Verifies credentials against SHA-256 hash in database.
 * Enforces strict TLS when agent_require_tls setting is enabled for remote hosts.
 * Rejects revoked or inactive agents.
 */
export async function authenticateAgent(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const requireTls = await getSettingBoolean('agent_require_tls', false);
    // Rely on Express's trust-proxy-aware req.secure (never raw spoofable X-Forwarded-Proto)
    const isHttps = Boolean(req.secure);
    if (requireTls && !isHttps && !isLoopbackIp(req.ip)) {
      throw ApiError.forbidden(
        'Strict TLS transport is enforced by system policy. Connect over HTTPS.',
        'TLS_REQUIRED'
      );
    }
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

    // Cryptographic SHA-256 verification of the API key (constant-time) BEFORE checking revocation
    // to prevent unauthenticated enumeration of revoked agent IDs
    const computedHash = hashToken(apiKey);
    if (!timingSafeEqualStrings(agent.auth.api_key_hash, computedHash)) {
      throw ApiError.unauthorized('Invalid agent credentials', 'AGENT_UNAUTHENTICATED');
    }

    // Check revocation status only after API key verification succeeds
    if (agent.status === 'REVOKED') {
      throw ApiError.unauthorized(
        'Agent access has been permanently revoked by an administrator',
        'AGENT_REVOKED'
      );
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

