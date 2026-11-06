import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import * as agentService from '../services/agentService.js';
import { ApiError } from '../utils/errors.js';

const CreateTokenSchema = z.object({
  description: z.string().max(255).optional(),
  expires_in_hours: z.number().int().min(1).max(720).optional(),
});

const RegisterAgentSchema = z.object({
  enrollment_token: z.string().min(1, 'enrollment_token is required'),
  hostname: z.string().min(1, 'hostname is required'),
  os_family: z.enum(['windows', 'linux', 'darwin']),
  os_details: z.object({
    platform: z.string().min(1),
    release: z.string().min(1),
    build: z.string().optional(),
    arch: z.enum(['x64', 'arm64', 'x86']).default('x64'),
  }),
  network_interfaces: z
    .array(
      z.object({
        interface_name: z.string(),
        mac_address: z.string(),
        ipv4: z.array(z.string()),
        ipv6: z.array(z.string()).optional(),
      })
    )
    .optional(),
  agent_version: z.string().optional(),
});

const HeartbeatSchema = z.object({
  cpu_usage_pct: z.number().min(0).max(100).optional(),
  ram_usage_mb: z.number().min(0).optional(),
  spool_queue_depth: z.number().int().min(0).optional(),
  total_events_sent: z.number().int().min(0).optional(),
  timestamp: z.string().optional(),
});

export async function createTokenHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED');
    }

    const parsed = CreateTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest('Invalid token creation parameters', 'VALIDATION_FAILED', parsed.error.errors);
    }

    const tokenData = await agentService.createEnrollmentToken({
      userId: req.user.id,
      username: req.user.username,
      description: parsed.data.description,
      expiresInHours: parsed.data.expires_in_hours,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: tokenData,
    });
  } catch (error) {
    next(error);
  }
}

export async function registerAgentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = RegisterAgentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest('Invalid registration payload', 'VALIDATION_FAILED', parsed.error.errors);
    }

    const registration = await agentService.registerAgent(parsed.data, {
      ipAddress: req.ip || '127.0.0.1',
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({
      success: true,
      data: registration,
    });
  } catch (error) {
    next(error);
  }
}

export async function heartbeatHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.agent || !req.endpoint) {
      throw ApiError.unauthorized('Agent authentication required', 'AGENT_UNAUTHENTICATED');
    }

    const parsed = HeartbeatSchema.safeParse(req.body);
    if (!parsed.success) {
      throw ApiError.badRequest('Invalid heartbeat payload', 'VALIDATION_FAILED', parsed.error.errors);
    }

    const result = await agentService.recordHeartbeat(req.agent, req.endpoint, parsed.data);

    res.status(200).json({
      success: true,
      data: result,
      status: result.status,
      acknowledged_at: result.acknowledged_at,
    });
  } catch (error) {
    next(error);
  }
}

export async function rotateKeyHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.agent) {
      throw ApiError.unauthorized('Agent authentication required', 'AGENT_UNAUTHENTICATED');
    }

    const result = await agentService.rotateAgentKey(req.agent, {
      ipAddress: req.ip || '127.0.0.1',
      userAgent: req.headers['user-agent'],
      actorUsername: `agent:${req.agent.agent_id}`,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function revokeAgentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required', 'AUTH_REQUIRED');
    }

    const agentId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!agentId) {
      throw ApiError.badRequest('Agent ID parameter required', 'VALIDATION_FAILED');
    }

    const result = await agentService.revokeAgent(agentId, {
      user_id: req.user.id,
      username: req.user.username,
      ipAddress: req.ip || '127.0.0.1',
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function listAgentsHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const agents = await agentService.listAgents();
    res.status(200).json({
      success: true,
      data: agents,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAgentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const agentId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    if (!agentId) {
      throw ApiError.badRequest('Agent ID parameter required', 'VALIDATION_FAILED');
    }
    const agent = await agentService.getAgentById(agentId);
    res.status(200).json({
      success: true,
      data: agent,
    });
  } catch (error) {
    next(error);
  }
}
