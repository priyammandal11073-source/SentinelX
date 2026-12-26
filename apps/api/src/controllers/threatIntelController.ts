import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import {
  ThreatIndicator,
  IThreatIndicator,
  IndicatorType,
  IndicatorClassification,
  IndicatorSeverity,
  IndicatorStatus,
} from '../models/ThreatIndicator.js';
import { ThreatFeed } from '../models/ThreatFeed.js';
import { Alert } from '../models/Alert.js';
import { Incident } from '../models/Incident.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import {
  normalizeIndicator,
  detectIndicatorType,
  lookupSingleIndicator,
  importThreatFeedIndicators,
  getThreatIntelOverview,
  exportIndicators,
  listEnrichmentHistory,
  bulkDeleteIndicators,
  bulkUpdateIndicatorsStatus,
  syncExpiredIndicators,
} from '../services/threatIntelService.js';
import { recordAudit } from '../services/auditService.js';
import { ApiError } from '../utils/errors.js';
import { createSafeRegExp, escapeRegex } from '../utils/regex.js';

const ALLOWED_INDICATOR_SORT_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'firstSeen',
  'lastSeen',
  'expiresAt',
  'value',
  'type',
  'severity',
  'confidence',
  'status',
  'classification',
  'source',
  'hitCount',
]);

/**
 * Lists threat indicators with filtering, search, and pagination.
 */
export async function listIndicatorsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 25));
    const skip = (page - 1) * limit;

    const query: Record<string, any> = {};

    // Search query (value, normalizedValue, tags, source)
    if (req.query.search) {
      const search = (req.query.search as string).trim();
      const regex = createSafeRegExp(search, 'i');
      query.$or = [{ value: regex }, { normalizedValue: regex }, { tags: regex }, { source: regex }];
    }

    // Type filter
    if (req.query.type) {
      query.type = req.query.type;
    }

    // Severity filter
    if (req.query.severity) {
      if (Array.isArray(req.query.severity)) {
        query.severity = { $in: req.query.severity };
      } else {
        query.severity = req.query.severity;
      }
    }

    // Status filter
    if (req.query.status) {
      query.status = req.query.status;
    }

    // Classification filter
    if (req.query.classification) {
      query.classification = req.query.classification;
    }

    // Source filter
    if (req.query.source) {
      query.source = createSafeRegExp((req.query.source as string).trim(), 'i');
    }

    // Tag filter
    if (req.query.tag) {
      query.tags = req.query.tag;
    }

    const requestedSort = typeof req.query.sort_by === 'string' ? req.query.sort_by.trim() : '';
    const sortField = ALLOWED_INDICATOR_SORT_FIELDS.has(requestedSort) ? requestedSort : 'createdAt';
    const sortOrder = req.query.sort_order === 'asc' ? 1 : -1;

    const [indicators, total] = await Promise.all([
      ThreatIndicator.find(query)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean(),
      ThreatIndicator.countDocuments(query),
    ]);

    res.json({
      success: true,
      data: {
        indicators,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Instant lookup for an observable.
 */
export async function lookupIndicatorHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const value = (req.query.value as string || '').trim();
    if (!value) {
      throw ApiError.badRequest('A value query parameter is required for threat intelligence lookup');
    }

    const result = await lookupSingleIndicator(value);
    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Creates a single threat indicator manually.
 */
export async function createIndicatorHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { value, type, classification, severity, confidence, mitreTechniques, tags, notes, expiresAt } = req.body;

    if (!value || typeof value !== 'string') {
      throw ApiError.badRequest('Indicator value is required');
    }

    const determinedType: IndicatorType = type || detectIndicatorType(value);
    if (!determinedType) {
      throw ApiError.badRequest('Indicator type could not be detected. Please specify a valid type (ipv4, domain, etc.)');
    }

    const normalizedValue = normalizeIndicator(determinedType, value);
    if (!normalizedValue) {
      throw ApiError.badRequest('Indicator normalization produced an empty string');
    }

    // Check for duplicate
    const existing = await ThreatIndicator.findOne({
      type: determinedType,
      normalizedValue,
    });

    if (existing) {
      throw ApiError.badRequest(`Threat indicator '${value}' of type '${determinedType}' already exists (ID: ${existing._id})`);
    }

    const username = (req as any).user?.username || 'analyst';

    const initialNotes = notes
      ? [{ author: username, content: String(notes), createdAt: new Date() }]
      : [];

    const indicator = await ThreatIndicator.create({
      type: determinedType,
      value: value.trim(),
      normalizedValue,
      classification: classification || 'suspicious',
      severity: severity || 'medium',
      confidence: typeof confidence === 'number' ? confidence : 80,
      status: 'active',
      source: 'manual',
      mitreTechniques: Array.isArray(mitreTechniques) ? mitreTechniques : [],
      tags: Array.isArray(tags) ? tags : [],
      notes: initialNotes,
      firstSeen: new Date(),
      lastSeen: new Date(),
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      createdBy: username,
    });

    await recordAudit({
      actor: {
        user_id: (req as any).user?._id,
        username,
        role: (req as any).user?.role,
        ip_address: req.ip || '127.0.0.1',
      },
      action: 'THREAT_INTEL_IOC_CREATED',
      target_resource: {
        collection_name: 'threat_indicators',
        resource_id: indicator._id.toString(),
      },
      status: 'SUCCESS',
      metadata: {
        type: indicator.type,
        value: indicator.value,
        severity: indicator.severity,
      },
    });

    res.status(201).json({
      success: true,
      data: indicator,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Gets details for a threat indicator and searches linked alerts/incidents/events.
 */
export async function getIndicatorDetailsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest('Invalid indicator ID format');
    }

    const indicator = await ThreatIndicator.findById(id).lean();
    if (!indicator) {
      throw ApiError.notFound('Threat indicator not found');
    }

    // Correlate related alerts and incidents
    const escapedIndicator = escapeRegex(indicator.normalizedValue);
    const [relatedAlerts, relatedIncidents, recentEvents] = await Promise.all([
      Alert.find({
        $or: [
          { 'threat_intel_matches.indicatorId': id },
          { 'trigger_summary.source_ip': indicator.value },
          { 'trigger_summary.details': { $regex: escapedIndicator, $options: 'i' } },
        ],
      })
        .limit(10)
        .select('alert_id title severity status created_at')
        .lean(),
      Incident.find({
        $or: [
          { title: { $regex: escapedIndicator, $options: 'i' } },
          { description: { $regex: escapedIndicator, $options: 'i' } },
        ],
      })
        .limit(5)
      .select('incident_id title severity priority status created_at')
      .lean(),
      SecurityEvent.find({
        $or: [
          { 'threat_intel_matches.indicatorId': id },
          { 'network.source_ip': indicator.value },
          { 'network.destination_ip': indicator.value },
          { 'process.hash_sha256': indicator.normalizedValue },
        ],
      })
        .limit(10)
        .select('event_uuid @timestamp host.hostname event.action event.severity')
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        indicator,
        relatedAlerts,
        relatedIncidents,
        recentEvents,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Updates a threat indicator's attributes.
 */
export async function updateIndicatorHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest('Invalid indicator ID format');
    }

    const indicator = await ThreatIndicator.findById(id);
    if (!indicator) {
      throw ApiError.notFound('Threat indicator not found');
    }

    const { severity, confidence, status, classification, expiresAt, tags, mitreTechniques } = req.body;

    if (severity) indicator.severity = severity;
    if (typeof confidence === 'number') indicator.confidence = confidence;
    if (status) indicator.status = status;
    if (classification) indicator.classification = classification;
    if (expiresAt !== undefined) indicator.expiresAt = expiresAt ? new Date(expiresAt) : undefined;
    if (Array.isArray(tags)) indicator.tags = tags;
    if (Array.isArray(mitreTechniques)) indicator.mitreTechniques = mitreTechniques;

    indicator.updatedBy = (req as any).user?.username || 'analyst';
    await indicator.save();

    await recordAudit({
      actor: {
        user_id: (req as any).user?._id,
        username: (req as any).user?.username || 'analyst',
        role: (req as any).user?.role,
        ip_address: req.ip || '127.0.0.1',
      },
      action: 'THREAT_INTEL_IOC_UPDATED',
      target_resource: {
        collection_name: 'threat_indicators',
        resource_id: indicator._id.toString(),
      },
      status: 'SUCCESS',
      metadata: {
        severity: indicator.severity,
        status: indicator.status,
        confidence: indicator.confidence,
      },
    });

    res.json({
      success: true,
      data: indicator,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Appends an analyst note to a threat indicator.
 */
export async function addIndicatorNoteHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest('Invalid indicator ID format');
    }

    const { content } = req.body;
    if (!content || !content.trim()) {
      throw ApiError.badRequest('Note content cannot be empty');
    }

    const username = (req as any).user?.username || 'analyst';
    const note = {
      author: username,
      content: content.trim(),
      createdAt: new Date(),
    };

    const updated = await ThreatIndicator.findByIdAndUpdate(
      id,
      { $push: { notes: note }, $set: { updatedBy: username } },
      { new: true }
    );

    if (!updated) {
      throw ApiError.notFound('Threat indicator not found');
    }

    res.json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Deletes a threat indicator (admin/senior analyst).
 */
export async function deleteIndicatorHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      throw ApiError.badRequest('Invalid indicator ID format');
    }

    const deleted = await ThreatIndicator.findByIdAndDelete(id);
    if (!deleted) {
      throw ApiError.notFound('Threat indicator not found');
    }

    await recordAudit({
      actor: {
        user_id: (req as any).user?._id,
        username: (req as any).user?.username || 'analyst',
        role: (req as any).user?.role,
        ip_address: req.ip || '127.0.0.1',
      },
      action: 'THREAT_INTEL_IOC_DELETED',
      target_resource: {
        collection_name: 'threat_indicators',
        resource_id: String(id),
      },
      status: 'SUCCESS',
      metadata: {
        type: deleted.type,
        value: deleted.value,
      },
    });

    res.json({
      success: true,
      message: `Indicator '${deleted.value}' deleted successfully`,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Lists threat feeds.
 */
export async function listFeedsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const feeds = await ThreatFeed.find().sort({ updatedAt: -1 }).lean();
    res.json({
      success: true,
      data: feeds,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Imports indicators from raw CSV, JSON, or STIX 2.1 payload.
 */
export async function importFeedHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { feedName, description, format, sourceType, content } = req.body;

    if (!feedName || !feedName.trim()) {
      throw ApiError.badRequest('Feed name is required');
    }
    if (!format || !['csv', 'json', 'stix'].includes(format)) {
      throw ApiError.badRequest("Invalid format: must be 'csv', 'json', or 'stix'");
    }
    if (!content) {
      throw ApiError.badRequest('Feed content is required');
    }

    const username = (req as any).user?.username || 'analyst';

    const result = await importThreatFeedIndicators({
      feedName: feedName.trim(),
      description: description ? description.trim() : undefined,
      format,
      sourceType: sourceType || 'local_paste',
      content: typeof content === 'object' ? JSON.stringify(content) : String(content),
      importedBy: username,
    });

    await recordAudit({
      actor: {
        user_id: (req as any).user?._id,
        username,
        role: (req as any).user?.role,
        ip_address: req.ip || '127.0.0.1',
      },
      action: 'THREAT_FEED_IMPORTED',
      target_resource: {
        collection_name: 'threat_feeds',
        resource_id: result.feed._id.toString(),
      },
      status: 'SUCCESS',
      metadata: {
        feedName,
        format,
        stats: result.stats,
      },
    });

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Returns summary overview metrics for the Threat Intel workspace.
 */
export async function getOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const overview = await getThreatIntelOverview();
    res.json({
      success: true,
      data: overview,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Exports threat indicators in CSV or JSON format matching filter query.
 */
export async function exportIndicatorsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const format = (req.query.format as string) === 'csv' ? 'csv' : 'json';
    const query: Record<string, any> = {};

    if (req.query.search) {
      const search = (req.query.search as string).trim();
      const regex = createSafeRegExp(search, 'i');
      query.$or = [{ value: regex }, { normalizedValue: regex }, { tags: regex }, { source: regex }];
    }
    if (req.query.type) query.type = req.query.type;
    if (req.query.severity) {
      if (Array.isArray(req.query.severity)) {
        query.severity = { $in: req.query.severity };
      } else {
        query.severity = req.query.severity;
      }
    }
    if (req.query.status) query.status = req.query.status;
    if (req.query.classification) query.classification = req.query.classification;
    if (req.query.tag) query.tags = req.query.tag;

    const exported = await exportIndicators(query, format);

    await recordAudit({
      actor: {
        user_id: (req as any).user?._id,
        username: (req as any).user?.username || 'analyst',
        role: (req as any).user?.role,
        ip_address: req.ip || '127.0.0.1',
      },
      action: 'THREAT_INTEL_IOC_EXPORTED',
      target_resource: {
        collection_name: 'threat_indicators',
        resource_id: 'BULK_EXPORT',
      },
      status: 'SUCCESS',
      metadata: { format },
    });

    res.setHeader('Content-Type', exported.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
    res.status(200).send(exported.data);
  } catch (err) {
    next(err);
  }
}

/**
 * Bulk deletes threat indicators by array of IDs.
 */
export async function bulkDeleteIndicatorsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      throw ApiError.badRequest('An array of indicator IDs is required for bulk deletion');
    }

    const deletedCount = await bulkDeleteIndicators(ids);

    await recordAudit({
      actor: {
        user_id: (req as any).user?._id,
        username: (req as any).user?.username || 'analyst',
        role: (req as any).user?.role,
        ip_address: req.ip || '127.0.0.1',
      },
      action: 'THREAT_INTEL_IOC_BULK_DELETED',
      target_resource: {
        collection_name: 'threat_indicators',
        resource_id: 'BULK_DELETE',
      },
      status: 'SUCCESS',
      metadata: { deletedCount, requestedCount: ids.length },
    });

    res.json({
      success: true,
      message: `Successfully deleted ${deletedCount} threat indicator(s)`,
      data: { deletedCount },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Bulk updates threat indicator status (e.g. active, expired, revoked, false_positive).
 */
export async function bulkUpdateStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { ids, status } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      throw ApiError.badRequest('An array of indicator IDs is required');
    }
    const validStatuses: IndicatorStatus[] = ['active', 'expired', 'revoked', 'false_positive'];
    if (!status || !validStatuses.includes(status)) {
      throw ApiError.badRequest(`Invalid status: must be one of [${validStatuses.join(', ')}]`);
    }

    const username = (req as any).user?.username || 'analyst';
    const modifiedCount = await bulkUpdateIndicatorsStatus(ids, status, username);

    await recordAudit({
      actor: {
        user_id: (req as any).user?._id,
        username,
        role: (req as any).user?.role,
        ip_address: req.ip || '127.0.0.1',
      },
      action: 'THREAT_INTEL_IOC_BULK_UPDATED',
      target_resource: {
        collection_name: 'threat_indicators',
        resource_id: 'BULK_STATUS_UPDATE',
      },
      status: 'SUCCESS',
      metadata: { newStatus: status, modifiedCount },
    });

    res.json({
      success: true,
      message: `Successfully updated ${modifiedCount} threat indicator(s) to '${status}'`,
      data: { modifiedCount, status },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Retrieves paginated telemetry enrichment match logs.
 */
export async function listEnrichmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 25;
    const target_type = req.query.target_type as 'event' | 'alert' | undefined;
    const indicator_type = req.query.indicator_type as IndicatorType | undefined;
    const severity = req.query.severity as IndicatorSeverity | undefined;
    const search = req.query.search as string | undefined;

    const result = await listEnrichmentHistory({
      page,
      limit,
      target_type,
      indicator_type,
      severity,
      search,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
