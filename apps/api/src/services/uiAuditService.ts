import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { ApiError } from '../utils/errors.js';
import { env } from '../config/env.js';
import { recordAudit } from './auditService.js';

const execFileAsync = promisify(execFile);

export interface AuditActor {
  user_id: string;
  username: string;
  role: string;
  ip_address: string;
  user_agent?: string;
}

const SAFE_PYTHON_BASENAME_REGEX = /^python(\d+(\.\d+)*)?(\.exe)?$/i;
const proposalLocks = new Map<string, Promise<void>>();

async function withProposalLock<T>(proposalId: string, fn: () => Promise<T>): Promise<T> {
  const prev = proposalLocks.get(proposalId) || Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  proposalLocks.set(proposalId, prev.then(() => current));

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (proposalLocks.get(proposalId) === current) {
      proposalLocks.delete(proposalId);
    }
  }
}

function assertValidActor(actor?: Partial<AuditActor>): asserts actor is AuditActor {
  if (!actor || typeof actor.username !== 'string' || !actor.username.trim() || !actor.user_id) {
    throw ApiError.unauthorized('Authenticated operator identity is required', 'AUTH_REQUIRED');
  }
}

/**
 * Resolves a trusted, validated Python executable path.
 * Never accepts user-controlled input. Never falls back to unrestricted PATH lookup in production.
 */
export function resolveTrustedPythonExecutable(projectRoot = getProjectRoot()): string {
  const configured = env.AUDIT_PYTHON_EXECUTABLE?.trim();
  if (configured) {
    const resolved = path.resolve(configured);
    const baseName = path.basename(resolved);
    if (!SAFE_PYTHON_BASENAME_REGEX.test(baseName)) {
      throw ApiError.internal('Configured UI audit Python executable is invalid', 'INVALID_PYTHON_CONFIG');
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      throw ApiError.internal('Configured UI audit Python executable was not found', 'INVALID_PYTHON_CONFIG');
    }
    return resolved;
  }

  // Prefer dedicated project-root virtual environment executable (never unrelated service venvs)
  const candidates = [
    path.join(projectRoot, '.venv', 'Scripts', 'python.exe'),
    path.join(projectRoot, '.venv', 'bin', 'python3'),
    path.join(projectRoot, '.venv', 'bin', 'python'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  throw ApiError.internal(
    'No trusted Python executable is configured for UI audit execution. Set AUDIT_PYTHON_EXECUTABLE explicitly.',
    'INVALID_PYTHON_CONFIG'
  );
}

function getTrustedCliScriptPath(projectRoot: string): string {
  const cliPath = path.resolve(projectRoot, 'tools', 'audit_engine', 'cli.py');
  const relative = path.relative(projectRoot, cliPath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw ApiError.internal('Invalid UI audit CLI script boundary', 'INVALID_CLI_PATH');
  }
  if (!fs.existsSync(cliPath) || !fs.statSync(cliPath).isFile()) {
    throw ApiError.internal('UI audit CLI script is unavailable', 'INVALID_CLI_PATH');
  }
  return cliPath;
}

function isPathInsideDirectory(baseDir: string, candidatePath: string): boolean {
  const relative = path.relative(baseDir, candidatePath);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

async function runCliCommand(args: string[], projectRoot: string): Promise<void> {
  const pythonBin = resolveTrustedPythonExecutable(projectRoot);
  const cliScript = getTrustedCliScriptPath(projectRoot);

  await execFileAsync(pythonBin, [cliScript, ...args], {
    cwd: projectRoot,
    timeout: 60_000,
    windowsHide: true,
    maxBuffer: 1024 * 1024,
  });
}

export type RepairOperationStatus =
  | 'STARTED'
  | 'SUCCEEDED_AUDIT_PENDING'
  | 'FAILED_AUDIT_PENDING'
  | 'COMPLETED_AUDITED';

export interface RepairOperationRecord {
  operation_id: string;
  proposal_id: string;
  action: string;
  actor: AuditActor;
  execution_outcome: 'SUCCESS' | 'FAILURE' | null;
  status: RepairOperationStatus;
  metadata?: Record<string, unknown>;
  error_message?: string | null;
  audit_log_id?: string | null;
  created_at: string;
  updated_at: string;
}

const OPERATIONS_JOURNAL_FILE = '.ui-audit-operations.json';
const OPERATIONS_LOCK_FILE = '.ui-audit-ops.lock';

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err: any) {
    if (err?.code === 'EPERM') return true;
    return false;
  }
}

function atomicWriteJson(filepath: string, data: unknown): void {
  const dir = path.dirname(path.resolve(filepath));
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(filepath)}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`
  );
  const content = JSON.stringify(data, null, 2);
  let fd: number | undefined;
  try {
    fd = fs.openSync(tmpPath, 'w', 0o600);
    fs.writeSync(fd, content, 0, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;
    fs.renameSync(tmpPath, filepath);
  } catch (err) {
    if (fd !== undefined) {
      try { fs.closeSync(fd); } catch {}
    }
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
    throw err;
  }
}

export async function withCrossProcessFileLock<T>(
  lockPath: string,
  fn: () => Promise<T> | T,
  options: { timeoutMs?: number; staleMs?: number } = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const staleMs = options.staleMs ?? 120_000;
  const owner = `${process.pid}-${crypto.randomBytes(8).toString('hex')}`;
  fs.mkdirSync(path.dirname(path.resolve(lockPath)), { recursive: true });

  const deadline = Date.now() + timeoutMs;
  let acquired = false;

  while (!acquired) {
    try {
      const fd = fs.openSync(lockPath, 'wx', 0o600);
      try {
        fs.writeSync(
          fd,
          JSON.stringify({ pid: process.pid, owner, created_at_ms: Date.now() }),
          0,
          'utf8'
        );
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      acquired = true;
    } catch (err: any) {
      if (err?.code !== 'EEXIST') throw err;

      // Check stale lock recovery via atomic tombstone rename
      try {
        const meta = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
        const ageMs = Date.now() - (meta.created_at_ms || 0);
        const deadPid = typeof meta.pid === 'number' && !isPidAlive(meta.pid);
        if (ageMs >= staleMs || deadPid) {
          const tombstone = `${lockPath}.stale.${crypto.randomBytes(6).toString('hex')}`;
          fs.renameSync(lockPath, tombstone);
          try { fs.unlinkSync(tombstone); } catch {}
        }
      } catch {
        // Ignore transient read/rename races with another waiter
      }

      if (Date.now() >= deadline) {
        throw ApiError.internal('Timed out waiting for cross-process lock', 'LOCK_TIMEOUT');
      }
      await new Promise((r) => setTimeout(r, 25 + Math.floor(Math.random() * 50)));
    }
  }

  try {
    return await fn();
  } finally {
    try {
      const meta = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
      if (meta.owner === owner) {
        fs.unlinkSync(lockPath);
      }
    } catch {
      // Lock already removed or unreadable
    }
  }
}

function getJournalPaths(reportsDir = getReportsDir()) {
  return {
    journalPath: path.join(reportsDir, OPERATIONS_JOURNAL_FILE),
    lockPath: path.join(reportsDir, OPERATIONS_LOCK_FILE),
  };
}

function readJournalUnsafe(journalPath: string): Record<string, RepairOperationRecord> {
  if (!fs.existsSync(journalPath)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function upsertOperationRecord(
  record: RepairOperationRecord,
  reportsDir = getReportsDir()
): Promise<void> {
  const { journalPath, lockPath } = getJournalPaths(reportsDir);
  await withCrossProcessFileLock(lockPath, () => {
    const journal = readJournalUnsafe(journalPath);
    journal[record.operation_id] = record;
    atomicWriteJson(journalPath, journal);
  });
}

async function getOperationRecord(
  operationId: string,
  reportsDir = getReportsDir()
): Promise<RepairOperationRecord | null> {
  const { journalPath } = getJournalPaths(reportsDir);
  const journal = readJournalUnsafe(journalPath);
  return journal[operationId] || null;
}

async function tryPersistAuditForOperation(
  record: RepairOperationRecord,
  reportsDir = getReportsDir()
): Promise<boolean> {
  const status = record.execution_outcome === 'SUCCESS' ? 'SUCCESS' : 'FAILURE';
  const saved = await recordAudit({
    actor: {
      user_id: record.actor.user_id,
      username: record.actor.username,
      role: record.actor.role,
      ip_address: record.actor.ip_address,
      user_agent: record.actor.user_agent,
    },
    action: record.action,
    target_resource: {
      collection_name: 'ui_audit_proposals',
      resource_id: record.proposal_id,
    },
    status,
    metadata: {
      ...(record.metadata || {}),
      operation_id: record.operation_id,
      ...(record.error_message ? { error: record.error_message } : {}),
    },
  });

  if (!saved) {
    return false;
  }

  record.audit_log_id = saved._id.toString();
  record.status = 'COMPLETED_AUDITED';
  record.updated_at = new Date().toISOString();
  await upsertOperationRecord(record, reportsDir);
  return true;
}

/**
 * Reconciles any repair operations whose execution completed (success or failure)
 * but whose mandatory MongoDB AuditLog write previously failed.
 * Protected across processes by .ui-audit-ops.lock. NEVER re-executes the repair CLI.
 */
export async function reconcilePendingAuditOperations(
  reportsDir = getReportsDir()
): Promise<{ checked: number; reconciled: number; still_pending: number }> {
  const { journalPath, lockPath } = getJournalPaths(reportsDir);
  if (!fs.existsSync(journalPath)) {
    return { checked: 0, reconciled: 0, still_pending: 0 };
  }

  return withCrossProcessFileLock(
    lockPath,
    async () => {
      const journal = readJournalUnsafe(journalPath);
      const pending = Object.values(journal).filter(
        (r) => r.status === 'SUCCEEDED_AUDIT_PENDING' || r.status === 'FAILED_AUDIT_PENDING'
      );

      let reconciled = 0;
      let stillPending = 0;
      for (const record of pending) {
        const status = record.execution_outcome === 'SUCCESS' ? 'SUCCESS' : 'FAILURE';
        const saved = await recordAudit({
          actor: {
            user_id: record.actor.user_id,
            username: record.actor.username,
            role: record.actor.role,
            ip_address: record.actor.ip_address,
            user_agent: record.actor.user_agent,
          },
          action: record.action,
          target_resource: {
            collection_name: 'ui_audit_proposals',
            resource_id: record.proposal_id,
          },
          status,
          metadata: {
            ...(record.metadata || {}),
            operation_id: record.operation_id,
            ...(record.error_message ? { error: record.error_message } : {}),
          },
        });

        if (saved) {
          record.audit_log_id = saved._id.toString();
          record.status = 'COMPLETED_AUDITED';
          record.updated_at = new Date().toISOString();
          journal[record.operation_id] = record;
          atomicWriteJson(journalPath, journal);
          reconciled++;
        } else {
          stillPending++;
        }
      }

      return { checked: pending.length, reconciled, still_pending: stillPending };
    },
    { timeoutMs: 5_000 }
  );
}

let reconciliationTimer: NodeJS.Timeout | null = null;
let reconciliationInFlight = false;
let consecutiveReconciliationFailures = 0;
let nextReconciliationAllowedAt = 0;

export function getAuditReconciliationWorkerState() {
  return {
    running: reconciliationTimer !== null,
    in_flight: reconciliationInFlight,
    consecutive_failures: consecutiveReconciliationFailures,
  };
}

/**
 * Starts the automatic startup + periodic UI-audit reconciliation worker.
 * - Prevents overlapping ticks within the process.
 * - Coordinates across multiple API processes via .ui-audit-ops.lock.
 * - Applies bounded exponential backoff on MongoDB/lock failures.
 * - Cleans up cleanly via stopAuditReconciliationWorker().
 */
export function startAuditReconciliationWorker(
  intervalMs = 60_000,
  options?: { reportsDir?: string; runImmediately?: boolean; maxBackoffMs?: number }
): void {
  if (reconciliationTimer) return;
  const maxBackoffMs = options?.maxBackoffMs ?? 300_000;

  const runTick = async () => {
    if (reconciliationInFlight) return;
    if (Date.now() < nextReconciliationAllowedAt) return;

    reconciliationInFlight = true;
    try {
      const result = await reconcilePendingAuditOperations(options?.reportsDir);
      consecutiveReconciliationFailures = 0;
      nextReconciliationAllowedAt = 0;
      if (result.checked > 0) {
        console.log(
          `[AuditRecovery] Checked=${result.checked} Reconciled=${result.reconciled} Pending=${result.still_pending}`
        );
      }
      if (result.still_pending > 0) {
        consecutiveReconciliationFailures += 1;
        const backoff = Math.min(maxBackoffMs, intervalMs * 2 ** (consecutiveReconciliationFailures - 1));
        nextReconciliationAllowedAt = Date.now() + backoff;
      }
    } catch (err: any) {
      consecutiveReconciliationFailures += 1;
      const backoff = Math.min(maxBackoffMs, intervalMs * 2 ** (consecutiveReconciliationFailures - 1));
      nextReconciliationAllowedAt = Date.now() + backoff;
      console.warn(`[AuditRecovery] Reconciliation tick failed; backing off ${backoff}ms`);
    } finally {
      reconciliationInFlight = false;
    }
  };

  if (options?.runImmediately !== false) {
    void runTick();
  }

  reconciliationTimer = setInterval(() => {
    void runTick();
  }, intervalMs);
  if (reconciliationTimer.unref) {
    reconciliationTimer.unref();
  }
}

export function stopAuditReconciliationWorker(): void {
  if (reconciliationTimer) {
    clearInterval(reconciliationTimer);
    reconciliationTimer = null;
  }
  consecutiveReconciliationFailures = 0;
  nextReconciliationAllowedAt = 0;
}

export async function executeTrackedRepairOperation(params: {
  id: string;
  action: string;
  actor: AuditActor;
  cliArgs: string[];
  operationId?: string;
  metadata?: Record<string, unknown>;
  reportsDir?: string;
  executorFn?: () => Promise<void>;
}): Promise<{ replayed: boolean; executionOutcome: 'SUCCESS' | 'FAILURE'; operationId: string }> {
  const reportsDir = params.reportsDir || getReportsDir();
  const operationId =
    params.operationId && SAFE_ID_REGEX.test(params.operationId)
      ? params.operationId
      : `op_${crypto.randomUUID()}`;

  // 1. Check durable operation journal BEFORE executing anything
  const existing = await getOperationRecord(operationId, reportsDir);
  if (existing) {
    if (existing.status === 'COMPLETED_AUDITED') {
      return {
        replayed: true,
        executionOutcome: existing.execution_outcome || 'SUCCESS',
        operationId,
      };
    }
    if (existing.status === 'SUCCEEDED_AUDIT_PENDING' || existing.status === 'FAILED_AUDIT_PENDING') {
      // Retry ONLY the missing AuditLog write — NEVER re-run the repair!
      const reconciled = await tryPersistAuditForOperation(existing, reportsDir);
      if (!reconciled) {
        throw new ApiError(
          503,
          'AUDIT_RECONCILIATION_PENDING',
          `Operation '${operationId}' completed (${existing.execution_outcome}) but audit log reconciliation is still pending`
        );
      }
      return {
        replayed: true,
        executionOutcome: existing.execution_outcome || 'SUCCESS',
        operationId,
      };
    }
    if (existing.status === 'STARTED') {
      throw new ApiError(
        409,
        'OPERATION_IN_PROGRESS',
        `Operation '${operationId}' is already in progress or terminated with uncertain outcome`
      );
    }
  }

  // 2. Durably record STARTED before spawning CLI
  const now = new Date().toISOString();
  const record: RepairOperationRecord = {
    operation_id: operationId,
    proposal_id: params.id,
    action: params.action,
    actor: params.actor,
    execution_outcome: null,
    status: 'STARTED',
    metadata: params.metadata,
    error_message: null,
    audit_log_id: null,
    created_at: now,
    updated_at: now,
  };
  await upsertOperationRecord(record, reportsDir);

  // 3. Execute CLI (which holds cross-process .repair-proposals.lock) or injected test executor
  try {
    if (params.executorFn) {
      await params.executorFn();
    } else {
      await runCliCommand(params.cliArgs, getProjectRoot());
    }
    record.execution_outcome = 'SUCCESS';
    record.status = 'SUCCEEDED_AUDIT_PENDING';
    record.updated_at = new Date().toISOString();
    await upsertOperationRecord(record, reportsDir);
  } catch (err: any) {
    const msg = (err.stderr || err.stdout || err.message || 'Unknown error').toString().slice(0, 500);
    record.execution_outcome = 'FAILURE';
    record.status = 'FAILED_AUDIT_PENDING';
    record.error_message = msg;
    record.updated_at = new Date().toISOString();
    await upsertOperationRecord(record, reportsDir);

    // Attempt to persist FAILURE audit record (leave pending for reconciliation if DB fails)
    await tryPersistAuditForOperation(record, reportsDir);
    throw ApiError.badRequest(`Failed to execute repair operation: ${msg}`);
  }

  // 4. Persist mandatory SUCCESS AuditLog (never silently discard failure)
  const audited = await tryPersistAuditForOperation(record, reportsDir);
  if (!audited) {
    throw new ApiError(
      503,
      'AUDIT_RECONCILIATION_PENDING',
      `Operation '${operationId}' succeeded on disk but mandatory audit log persistence failed; retry with same operation_id to reconcile without re-running repair`
    );
  }

  return { replayed: false, executionOutcome: 'SUCCESS', operationId };
}

async function recordMandatoryAudit(params: {
  actor: AuditActor;
  action: string;
  resourceId: string;
  status: 'SUCCESS' | 'FAILURE';
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const saved = await recordAudit({
    actor: {
      user_id: params.actor.user_id,
      username: params.actor.username,
      role: params.actor.role,
      ip_address: params.actor.ip_address,
      user_agent: params.actor.user_agent,
    },
    action: params.action,
    target_resource: {
      collection_name: 'ui_audit_proposals',
      resource_id: params.resourceId,
    },
    status: params.status,
    metadata: params.metadata,
  });

  if (!saved && params.status === 'SUCCESS') {
    throw ApiError.internal(
      'Operation succeeded but mandatory security audit log could not be persisted',
      'AUDIT_LOG_FAILED'
    );
  }
}

export function getReportsDir(): string {
  const baseDir = typeof __dirname !== 'undefined' ? __dirname : process.cwd();
  const candidates = [
    path.resolve(process.cwd(), 'reports', 'ui-audit'),
    path.resolve(process.cwd(), '..', 'reports', 'ui-audit'),
    path.resolve(process.cwd(), '..', '..', 'reports', 'ui-audit'),
    path.resolve(baseDir, '..', '..', '..', 'reports', 'ui-audit'),
    path.resolve(baseDir, '..', '..', '..', '..', 'reports', 'ui-audit'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return c;
    }
  }
  return path.resolve(process.cwd(), 'reports', 'ui-audit');
}

export function getProjectRoot(): string {
  const reportsDir = getReportsDir();
  return path.resolve(reportsDir, '..', '..');
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9_\-\.]+\.(png|jpg|jpeg|webp)$/i;

export interface AuditOverviewResponse {
  available: boolean;
  metadata: Record<string, any> | null;
  summary: Record<string, any> | null;
  routes_tested: any[];
  proposals_summary: {
    total: number;
    state_counts: Record<string, number>;
  };
  last_audit_timestamp: string | null;
}

export interface IssueFilterParams {
  search?: string;
  severity?: string;
  category?: string;
  classification?: string;
  route?: string;
  component?: string;
  page?: number;
  limit?: number;
}

export interface ProposalFilterParams {
  state?: string;
  search?: string;
  route?: string;
  page?: number;
  limit?: number;
}

export async function getAuditOverview(): Promise<AuditOverviewResponse> {
  const reportsDir = getReportsDir();
  const latestPath = path.join(reportsDir, 'latest.json');
  const proposalsPath = path.join(reportsDir, 'repair-proposals.json');

  let auditData: any = null;
  if (fs.existsSync(latestPath)) {
    try {
      const raw = await fs.promises.readFile(latestPath, 'utf-8');
      auditData = JSON.parse(raw);
    } catch {
      auditData = null;
    }
  }

  let proposalsSummary = { total: 0, state_counts: {} };
  if (fs.existsSync(proposalsPath)) {
    try {
      const rawProp = await fs.promises.readFile(proposalsPath, 'utf-8');
      const propData = JSON.parse(rawProp);
      proposalsSummary = {
        total: propData.total_proposals || 0,
        state_counts: propData.state_counts || {},
      };
    } catch {
      // ignore parsing failure
    }
  }

  if (!auditData) {
    return {
      available: false,
      metadata: null,
      summary: null,
      routes_tested: [],
      proposals_summary: proposalsSummary,
      last_audit_timestamp: null,
    };
  }

  return {
    available: true,
    metadata: auditData.metadata || null,
    summary: auditData.summary || null,
    routes_tested: auditData.routes_tested || [],
    proposals_summary: proposalsSummary,
    last_audit_timestamp: auditData.summary?.timestamp || auditData.metadata?.executed_at || null,
  };
}

export async function getAuditIssues(params: IssueFilterParams = {}): Promise<{
  issues: any[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const reportsDir = getReportsDir();
  const latestPath = path.join(reportsDir, 'latest.json');

  if (!fs.existsSync(latestPath)) {
    return { issues: [], total: 0, page: 1, limit: params.limit || 20, total_pages: 0 };
  }

  const raw = await fs.promises.readFile(latestPath, 'utf-8');
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    throw ApiError.badRequest('Latest audit report JSON is malformed');
  }

  let issues: any[] = data.issues || [];

  // Filter by search query
  if (params.search) {
    const q = params.search.toLowerCase();
    issues = issues.filter(
      (i) =>
        i.title?.toLowerCase().includes(q) ||
        i.description?.toLowerCase().includes(q) ||
        i.selector?.toLowerCase().includes(q) ||
        i.component?.toLowerCase().includes(q) ||
        i.route?.toLowerCase().includes(q) ||
        i.wcag_criterion?.toLowerCase().includes(q)
    );
  }

  // Filter by severity
  if (params.severity && params.severity !== 'ALL') {
    issues = issues.filter((i) => i.severity?.toUpperCase() === params.severity?.toUpperCase());
  }

  // Filter by category
  if (params.category && params.category !== 'ALL') {
    issues = issues.filter((i) => i.category?.toUpperCase() === params.category?.toUpperCase());
  }

  // Filter by classification
  if (params.classification && params.classification !== 'ALL') {
    issues = issues.filter((i) => i.classification?.toUpperCase() === params.classification?.toUpperCase());
  }

  // Filter by route
  if (params.route && params.route !== 'ALL') {
    issues = issues.filter(
      (i) => i.route === params.route || (i.affected_routes && i.affected_routes.includes(params.route))
    );
  }

  // Filter by component
  if (params.component && params.component !== 'ALL') {
    issues = issues.filter((i) => i.component === params.component);
  }

  const total = issues.length;
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(params.limit) || 20));
  const total_pages = Math.ceil(total / limit) || 1;
  const startIndex = (page - 1) * limit;
  const paginatedIssues = issues.slice(startIndex, startIndex + limit);

  return {
    issues: paginatedIssues,
    total,
    page,
    limit,
    total_pages,
  };
}

export async function getRepairProposals(params: ProposalFilterParams = {}): Promise<{
  proposals: any[];
  total: number;
  state_counts: Record<string, number>;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const reportsDir = getReportsDir();
  const proposalsPath = path.join(reportsDir, 'repair-proposals.json');

  if (!fs.existsSync(proposalsPath)) {
    return { proposals: [], total: 0, state_counts: {}, page: 1, limit: params.limit || 20, total_pages: 0 };
  }

  const raw = await fs.promises.readFile(proposalsPath, 'utf-8');
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    throw ApiError.badRequest('Repair proposals JSON is malformed');
  }

  let proposals: any[] = data.proposals || [];
  const state_counts: Record<string, number> = data.state_counts || {};

  // Filter by state
  if (params.state && params.state !== 'ALL') {
    proposals = proposals.filter((p) => p.state?.toUpperCase() === params.state?.toUpperCase());
  }

  // Filter by search
  if (params.search) {
    const q = params.search.toLowerCase();
    proposals = proposals.filter(
      (p) =>
        p.proposal_id?.toLowerCase().includes(q) ||
        p.title?.toLowerCase().includes(q) ||
        p.problem_statement?.toLowerCase().includes(q) ||
        p.root_cause?.toLowerCase().includes(q) ||
        p.target_files?.some((f: string) => f.toLowerCase().includes(q))
    );
  }

  // Filter by route
  if (params.route && params.route !== 'ALL') {
    proposals = proposals.filter(
      (p) => p.affected_routes && p.affected_routes.includes(params.route)
    );
  }

  const total = proposals.length;
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(params.limit) || 20));
  const total_pages = Math.ceil(total / limit) || 1;
  const startIndex = (page - 1) * limit;
  const paginated = proposals.slice(startIndex, startIndex + limit);

  return {
    proposals: paginated,
    total,
    state_counts,
    page,
    limit,
    total_pages,
  };
}

export async function getRepairProposalById(id: string): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }

  const reportsDir = getReportsDir();
  const proposalsPath = path.join(reportsDir, 'repair-proposals.json');

  if (!fs.existsSync(proposalsPath)) {
    throw ApiError.notFound(`Proposal '${id}' not found`, 'PROPOSAL_NOT_FOUND');
  }

  const raw = await fs.promises.readFile(proposalsPath, 'utf-8');
  const data = JSON.parse(raw);
  const proposal = (data.proposals || []).find((p: any) => p.proposal_id === id);

  if (!proposal) {
    throw ApiError.notFound(`Proposal '${id}' not found`, 'PROPOSAL_NOT_FOUND');
  }

  return proposal;
}

export async function approveProposal(
  id: string,
  actor: AuditActor,
  operationId?: string
): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }
  assertValidActor(actor);

  return withProposalLock(id, async () => {
    const approver = actor.username.trim();
    await executeTrackedRepairOperation({
      id,
      action: 'UI_AUDIT_PROPOSAL_APPROVED',
      actor,
      cliArgs: ['--repair-approve', id, '--approver', approver],
      operationId,
      metadata: { approved_by: approver },
    });
    return getRepairProposalById(id);
  });
}

export async function rejectProposal(
  id: string,
  reason: string,
  actor: AuditActor,
  operationId?: string
): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }
  assertValidActor(actor);

  return withProposalLock(id, async () => {
    const cleanReason = (typeof reason === 'string' && reason.trim()
      ? reason.trim()
      : 'Rejected by authorized operator'
    ).slice(0, 500);
    await executeTrackedRepairOperation({
      id,
      action: 'UI_AUDIT_PROPOSAL_REJECTED',
      actor,
      cliArgs: ['--repair-reject', id, '--reason', cleanReason],
      operationId,
      metadata: { reason: cleanReason },
    });
    return getRepairProposalById(id);
  });
}

export async function applyProposal(
  id: string,
  actor: AuditActor,
  operationId?: string
): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }
  assertValidActor(actor);

  return withProposalLock(id, async () => {
    await executeTrackedRepairOperation({
      id,
      action: 'UI_AUDIT_PROPOSAL_APPLIED',
      actor,
      cliArgs: ['--repair-apply', id],
      operationId,
      metadata: { applied_by: actor.username },
    });
    return getRepairProposalById(id);
  });
}

export async function rollbackProposal(
  id: string,
  actor: AuditActor,
  operationId?: string
): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }
  assertValidActor(actor);

  return withProposalLock(id, async () => {
    await executeTrackedRepairOperation({
      id,
      action: 'UI_AUDIT_PROPOSAL_ROLLED_BACK',
      actor,
      cliArgs: ['--repair-rollback', id],
      operationId,
      metadata: { rolled_back_by: actor.username },
    });
    return getRepairProposalById(id);
  });
}

export function getScreenshotPath(filename: string): string {
  if (!filename || typeof filename !== 'string') {
    throw ApiError.badRequest('Invalid screenshot filename format', 'INVALID_SCREENSHOT_NAME');
  }

  // Reject null bytes, URL-encoded traversal sequences, path separators, or parent references
  if (
    filename.includes('\0') ||
    filename.includes('/') ||
    filename.includes('\\') ||
    filename.includes('..') ||
    /%2e|%2f|%5c/i.test(filename) ||
    path.isAbsolute(filename) ||
    !SAFE_FILENAME_REGEX.test(filename)
  ) {
    throw ApiError.badRequest('Invalid screenshot filename format', 'INVALID_SCREENSHOT_NAME');
  }

  const reportsDir = getReportsDir();
  const screenshotsDir = path.resolve(reportsDir, 'screenshots');
  const targetPath = path.resolve(screenshotsDir, filename);

  // Boundary-safe containment check (immune to prefix collisions like screenshots_evil)
  if (!isPathInsideDirectory(screenshotsDir, targetPath)) {
    throw ApiError.forbidden('Access to specified path is forbidden', 'PATH_TRAVERSAL_DETECTED');
  }

  if (!fs.existsSync(targetPath)) {
    throw ApiError.notFound('Requested screenshot was not found', 'SCREENSHOT_NOT_FOUND');
  }

  // Symlink escape protection: compare resolved canonical real paths
  const realScreenshotsDir = fs.realpathSync(screenshotsDir);
  const realTargetPath = fs.realpathSync(targetPath);
  if (!isPathInsideDirectory(realScreenshotsDir, realTargetPath)) {
    throw ApiError.forbidden('Access to specified path is forbidden', 'PATH_TRAVERSAL_DETECTED');
  }

  return realTargetPath;
}

export async function getAuditHistory(): Promise<any[]> {
  const reportsDir = getReportsDir();
  if (!fs.existsSync(reportsDir)) {
    return [];
  }

  const files = await fs.promises.readdir(reportsDir);
  const reportFiles = files.filter(
    (f) => f.startsWith('audit-report-') && f.endsWith('.json')
  );

  const history: any[] = [];
  for (const file of reportFiles) {
    try {
      const fullPath = path.join(reportsDir, file);
      const raw = await fs.promises.readFile(fullPath, 'utf-8');
      const data = JSON.parse(raw);
      history.push({
        file_name: file,
        timestamp: data.summary?.timestamp || data.metadata?.executed_at || '',
        duration_ms: data.summary?.duration_ms || 0,
        total_checks: data.summary?.total_checks || 0,
        total_passed: data.summary?.total_passed || 0,
        total_failed: data.summary?.total_failed || 0,
        total_issues: data.summary?.total_issues || 0,
        deduplicated_issues: data.summary?.deduplicated_issues || 0,
        severity_breakdown: data.summary?.severity_breakdown || {},
      });
    } catch {
      // skip unparseable historical file
    }
  }

  // Sort by timestamp descending
  history.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
  return history;
}
