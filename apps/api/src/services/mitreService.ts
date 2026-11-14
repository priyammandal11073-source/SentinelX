import { DetectionRule } from '../models/DetectionRule.js';
import { Alert } from '../models/Alert.js';

export interface MitreTechniqueDefinition {
  id: string;
  name: string;
  tactic: string;
  tactic_name: string;
  description: string;
}

export interface MitreTacticDefinition {
  id: string;
  name: string;
  description: string;
}

export const MITRE_TACTICS: MitreTacticDefinition[] = [
  { id: 'initial-access', name: 'Initial Access', description: 'Techniques used to gain an initial foothold within a network.' },
  { id: 'execution', name: 'Execution', description: 'Techniques that result in adversary-controlled code running on a local or remote system.' },
  { id: 'persistence', name: 'Persistence', description: 'Techniques used to keep access to systems across restarts and changed credentials.' },
  { id: 'privilege-escalation', name: 'Privilege Escalation', description: 'Techniques used to gain higher-level permissions on a system or network.' },
  { id: 'defense-evasion', name: 'Defense Evasion', description: 'Techniques used to avoid detection throughout their compromise.' },
  { id: 'credential-access', name: 'Credential Access', description: 'Techniques for stealing credentials like account names and passwords.' },
  { id: 'discovery', name: 'Discovery', description: 'Techniques used to observe the system and gain knowledge about the environment.' },
  { id: 'lateral-movement', name: 'Lateral Movement', description: 'Techniques used to extend access to other systems on the network.' },
  { id: 'collection', name: 'Collection', description: 'Techniques used to gather information and sources relevant to adversary objectives.' },
  { id: 'command-and-control', name: 'Command & Control', description: 'Techniques used to communicate with systems under adversary control.' },
  { id: 'exfiltration', name: 'Exfiltration', description: 'Techniques used to steal data from the target network.' },
  { id: 'impact', name: 'Impact', description: 'Techniques used to disrupt availability or compromise integrity of systems.' },
];

export const MITRE_TECHNIQUES: MitreTechniqueDefinition[] = [
  {
    id: 'T1566',
    name: 'Phishing',
    tactic: 'initial-access',
    tactic_name: 'Initial Access',
    description: 'Adversaries may send phishing messages to gain initial access to victim systems.',
  },
  {
    id: 'T1078',
    name: 'Valid Accounts',
    tactic: 'initial-access',
    tactic_name: 'Initial Access',
    description: 'Adversaries may obtain and abuse credentials of existing accounts.',
  },
  {
    id: 'T1059',
    name: 'Command and Scripting Interpreter',
    tactic: 'execution',
    tactic_name: 'Execution',
    description: 'Adversaries may abuse command and script interpreters to execute commands.',
  },
  {
    id: 'T1059.001',
    name: 'PowerShell',
    tactic: 'execution',
    tactic_name: 'Execution',
    description: 'Adversaries may abuse PowerShell commands and scripts for execution.',
  },
  {
    id: 'T1059.003',
    name: 'Windows Command Shell',
    tactic: 'execution',
    tactic_name: 'Execution',
    description: 'Adversaries may abuse cmd.exe to execute commands and batches.',
  },
  {
    id: 'T1053',
    name: 'Scheduled Task/Job',
    tactic: 'persistence',
    tactic_name: 'Persistence',
    description: 'Adversaries may abuse task scheduling functionality to facilitate initial or recurring execution.',
  },
  {
    id: 'T1547',
    name: 'Boot or Logon Autostart Execution',
    tactic: 'persistence',
    tactic_name: 'Persistence',
    description: 'Adversaries may configure system settings to automatically execute a program during boot.',
  },
  {
    id: 'T1068',
    name: 'Exploitation for Privilege Escalation',
    tactic: 'privilege-escalation',
    tactic_name: 'Privilege Escalation',
    description: 'Adversaries may exploit software vulnerabilities in an attempt to elevate privileges.',
  },
  {
    id: 'T1036',
    name: 'Masquerading',
    tactic: 'defense-evasion',
    tactic_name: 'Defense Evasion',
    description: 'Adversaries may attempt to manipulate the name or location of an artifact to appear legitimate.',
  },
  {
    id: 'T1562',
    name: 'Impair Defenses',
    tactic: 'defense-evasion',
    tactic_name: 'Defense Evasion',
    description: 'Adversaries may impair command history logging or disable security tools.',
  },
  {
    id: 'T1003',
    name: 'OS Credential Dumping',
    tactic: 'credential-access',
    tactic_name: 'Credential Access',
    description: 'Adversaries may dump credentials from operating system memory (LSASS, SAM, LSA secrets).',
  },
  {
    id: 'T1003.001',
    name: 'LSASS Memory',
    tactic: 'credential-access',
    tactic_name: 'Credential Access',
    description: 'Adversaries may dump memory of Local Security Authority Subsystem Service (LSASS).',
  },
  {
    id: 'T1110',
    name: 'Brute Force',
    tactic: 'credential-access',
    tactic_name: 'Credential Access',
    description: 'Adversaries may use brute force techniques to attempt access to accounts.',
  },
  {
    id: 'T1082',
    name: 'System Information Discovery',
    tactic: 'discovery',
    tactic_name: 'Discovery',
    description: 'Adversaries may attempt to get detailed information about the operating system and hardware.',
  },
  {
    id: 'T1083',
    name: 'File and Directory Discovery',
    tactic: 'discovery',
    tactic_name: 'Discovery',
    description: 'Adversaries may enumerate files and directories or search in specific locations.',
  },
  {
    id: 'T1021',
    name: 'Remote Services',
    tactic: 'lateral-movement',
    tactic_name: 'Lateral Movement',
    description: 'Adversaries may use valid accounts to log into a service that accepts remote connections (RDP/SMB).',
  },
  {
    id: 'T1005',
    name: 'Data from Local System',
    tactic: 'collection',
    tactic_name: 'Collection',
    description: 'Adversaries may search for and gather sensitive files on local endpoints.',
  },
  {
    id: 'T1071',
    name: 'Application Layer Protocol',
    tactic: 'command-and-control',
    tactic_name: 'Command & Control',
    description: 'Adversaries may communicate using application layer protocols (HTTP, DNS) to blend in.',
  },
  {
    id: 'T1041',
    name: 'Exfiltration Over C2 Channel',
    tactic: 'exfiltration',
    tactic_name: 'Exfiltration',
    description: 'Adversaries may steal data by sending it over an existing command and control channel.',
  },
  {
    id: 'T1486',
    name: 'Data Encrypted for Impact',
    tactic: 'impact',
    tactic_name: 'Impact',
    description: 'Adversaries may encrypt data on target systems to interrupt availability (Ransomware).',
  },
  {
    id: 'T1490',
    name: 'Inhibit System Recovery',
    tactic: 'impact',
    tactic_name: 'Impact',
    description: 'Adversaries may delete or disable operating system features like volume shadow copies.',
  },
];

/**
 * Computes live MITRE coverage by cross-referencing active Detection Rules and triggered Alerts.
 */
export async function getMitreCoverageOverview() {
  const [activeRules, triggeredAlerts] = await Promise.all([
    DetectionRule.find({ status: { $in: ['ENABLED', 'TESTING'] } }).lean(),
    Alert.find({}).select('rule_id mitre_mappings severity created_at').lean(),
  ]);

  // Index active rules by technique ID
  const ruleMap: Record<string, any[]> = {};
  for (const rule of activeRules) {
    for (const tech of rule.mitre_techniques || []) {
      const techId = tech.technique_id.toUpperCase();
      if (!ruleMap[techId]) ruleMap[techId] = [];
      ruleMap[techId].push({
        rule_id: rule.rule_id,
        name: rule.name,
        severity: rule.severity,
        status: rule.status,
      });
    }
  }

  // Index alerts by technique ID
  const alertCountMap: Record<string, number> = {};
  for (const al of triggeredAlerts) {
    for (const mapping of al.mitre_mappings || []) {
      const techId = (typeof mapping === 'string' ? mapping : (mapping as any).technique_id || '').toUpperCase();
      if (techId) {
        alertCountMap[techId] = (alertCountMap[techId] || 0) + 1;
      }
    }
  }

  // Build matrix overview
  const enrichedTechniques = MITRE_TECHNIQUES.map((tech) => {
    const techIdUpper = tech.id.toUpperCase();
    const matchingRules = ruleMap[techIdUpper] || [];
    const alertCount = alertCountMap[techIdUpper] || 0;

    let coverageStatus: 'COVERED' | 'ALERTS_ACTIVE' | 'UNCOVERED' = 'UNCOVERED';
    if (alertCount > 0) coverageStatus = 'ALERTS_ACTIVE';
    else if (matchingRules.length > 0) coverageStatus = 'COVERED';

    return {
      ...tech,
      coverage_status: coverageStatus,
      detection_rules: matchingRules,
      alerts_count: alertCount,
    };
  });

  const totalTechniques = MITRE_TECHNIQUES.length;
  const coveredTechniques = enrichedTechniques.filter((t) => t.detection_rules.length > 0).length;
  const activeAlertTechniques = enrichedTechniques.filter((t) => t.alerts_count > 0).length;
  const coveragePercent = Math.round((coveredTechniques / totalTechniques) * 100);

  return {
    coverage_percent: coveragePercent,
    total_techniques: totalTechniques,
    covered_techniques: coveredTechniques,
    active_alert_techniques: activeAlertTechniques,
    tactics: MITRE_TACTICS,
    techniques: enrichedTechniques,
  };
}
