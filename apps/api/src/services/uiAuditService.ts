import path from 'path';
import fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { ApiError } from '../utils/errors.js';

const execFileAsync = promisify(execFile);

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

export async function approveProposal(id: string, actor: { username: string }): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }

  const projectRoot = getProjectRoot();
  const approver = actor.username || 'admin';

  try {
    const { stdout, stderr } = await execFileAsync(
      'python',
      ['tools/audit_engine/cli.py', '--repair-approve', id, '--approver', approver],
      { cwd: projectRoot }
    );
  } catch (err: any) {
    const msg = err.stderr || err.stdout || err.message;
    throw ApiError.badRequest(`Failed to approve proposal: ${msg}`);
  }

  return getRepairProposalById(id);
}

export async function rejectProposal(id: string, reason: string): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }

  const projectRoot = getProjectRoot();
  const cleanReason = (reason || 'Rejected by administrator').slice(0, 500);

  try {
    await execFileAsync(
      'python',
      ['tools/audit_engine/cli.py', '--repair-reject', id, '--reason', cleanReason],
      { cwd: projectRoot }
    );
  } catch (err: any) {
    const msg = err.stderr || err.stdout || err.message;
    throw ApiError.badRequest(`Failed to reject proposal: ${msg}`);
  }

  return getRepairProposalById(id);
}

export async function applyProposal(id: string): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }

  const projectRoot = getProjectRoot();

  try {
    await execFileAsync(
      'python',
      ['tools/audit_engine/cli.py', '--repair-apply', id],
      { cwd: projectRoot }
    );
  } catch (err: any) {
    const msg = err.stderr || err.stdout || err.message;
    throw ApiError.badRequest(`Failed to apply proposal: ${msg}`);
  }

  return getRepairProposalById(id);
}

export async function rollbackProposal(id: string): Promise<any> {
  if (!id || !SAFE_ID_REGEX.test(id)) {
    throw ApiError.badRequest('Invalid proposal ID format', 'INVALID_PROPOSAL_ID');
  }

  const projectRoot = getProjectRoot();

  try {
    await execFileAsync(
      'python',
      ['tools/audit_engine/cli.py', '--repair-rollback', id],
      { cwd: projectRoot }
    );
  } catch (err: any) {
    const msg = err.stderr || err.stdout || err.message;
    throw ApiError.badRequest(`Failed to rollback proposal: ${msg}`);
  }

  return getRepairProposalById(id);
}

export function getScreenshotPath(filename: string): string {
  if (!filename || !SAFE_FILENAME_REGEX.test(filename)) {
    throw ApiError.badRequest('Invalid screenshot filename format', 'INVALID_SCREENSHOT_NAME');
  }

  const reportsDir = getReportsDir();
  const screenshotsDir = path.join(reportsDir, 'screenshots');
  const targetPath = path.resolve(screenshotsDir, filename);

  // Path traversal prevention: must remain strictly within screenshots directory
  if (!targetPath.startsWith(screenshotsDir)) {
    throw ApiError.forbidden('Access to specified path is forbidden', 'PATH_TRAVERSAL_DETECTED');
  }

  if (!fs.existsSync(targetPath)) {
    throw ApiError.notFound(`Screenshot '${filename}' not found`, 'SCREENSHOT_NOT_FOUND');
  }

  return targetPath;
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
