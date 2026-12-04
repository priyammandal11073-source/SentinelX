/**
 * SentinelX Centralized Mongoose Models Registry
 *
 * Ensures all schemas and models are registered with Mongoose in deterministic order
 * prior to any querying, cross-schema population, or authentication operations.
 */

import { Role } from './Role.js';
import { User } from './User.js';
import { RefreshToken } from './RefreshToken.js';
import { AuditLog } from './AuditLog.js';
import { Endpoint } from './Endpoint.js';
import { Agent } from './Agent.js';
import { EnrollmentToken } from './EnrollmentToken.js';
import { LogSource } from './LogSource.js';
import { SecurityEvent } from './SecurityEvent.js';
import { SystemSetting } from './SystemSetting.js';
import { DetectionRule } from './DetectionRule.js';
import { Alert } from './Alert.js';
import { Incident } from './Incident.js';
import { ThreatIndicator } from './ThreatIndicator.js';
import { ThreatFeed } from './ThreatFeed.js';
import { ThreatHuntQuery } from './ThreatHuntQuery.js';
import { InvestigationEvidence } from './InvestigationEvidence.js';
import { InvestigationFinding } from './InvestigationFinding.js';
import { ResponsePlaybook } from './ResponsePlaybook.js';
import { PlaybookExecution } from './PlaybookExecution.js';
import { GeneratedReport } from './GeneratedReport.js';
import { ComplianceMapping } from './ComplianceMapping.js';
import { ThreatIntelMatchLog } from './ThreatIntelMatchLog.js';
import { OAuthStateRecord } from './OAuthStateRecord.js';
import { MfaChallenge } from './MfaChallenge.js';
import { PasskeyCredential } from './PasskeyCredential.js';
import { WebAuthnChallenge } from './WebAuthnChallenge.js';
import { LoginActivity } from './LoginActivity.js';
import { SecurityNotification } from './SecurityNotification.js';

// Re-export all models and associated interfaces/types
export * from './Role.js';
export * from './User.js';
export * from './RefreshToken.js';
export * from './AuditLog.js';
export * from './Endpoint.js';
export * from './Agent.js';
export * from './EnrollmentToken.js';
export * from './LogSource.js';
export * from './SecurityEvent.js';
export * from './SystemSetting.js';
export * from './DetectionRule.js';
export * from './Alert.js';
export * from './Incident.js';
export * from './ThreatIndicator.js';
export * from './ThreatFeed.js';
export * from './ThreatHuntQuery.js';
export * from './InvestigationEvidence.js';
export * from './InvestigationFinding.js';
export * from './ResponsePlaybook.js';
export * from './PlaybookExecution.js';
export * from './GeneratedReport.js';
export * from './ComplianceMapping.js';
export * from './ThreatIntelMatchLog.js';
export * from './OAuthStateRecord.js';
export * from './MfaChallenge.js';
export * from './PasskeyCredential.js';
export * from './WebAuthnChallenge.js';
export * from './LoginActivity.js';
export * from './SecurityNotification.js';

/**
 * Explicit registry hook to guarantee all models are initialized and registered.
 */
export function registerAllModels(): void {
  // Evaluates and ensures all model instances are registered in mongoose.models
  const _models = [
    Role,
    User,
    RefreshToken,
    AuditLog,
    Endpoint,
    Agent,
    EnrollmentToken,
    LogSource,
    SecurityEvent,
    SystemSetting,
    DetectionRule,
    Alert,
    Incident,
    ThreatIndicator,
    ThreatFeed,
    ThreatHuntQuery,
    InvestigationEvidence,
    InvestigationFinding,
    ResponsePlaybook,
    PlaybookExecution,
    GeneratedReport,
    ComplianceMapping,
    ThreatIntelMatchLog,
    OAuthStateRecord,
    MfaChallenge,
    PasskeyCredential,
    WebAuthnChallenge,
    LoginActivity,
    SecurityNotification,
  ];
  return;
}
