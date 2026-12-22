import {
  Globe,
  Network,
  Hash,
  FileCode,
  AlertCircle,
  ShieldAlert,
  ShieldCheck,
  Ban,
  Radio,
  FileText,
} from '../icons';
import {
  IndicatorType,
  IndicatorSeverity,
  IndicatorStatus,
  IndicatorClassification,
} from '../../types/threatIntel';

export function getTypeIcon(type: IndicatorType, className: string = 'h-3.5 w-3.5') {
  switch (type) {
    case 'ipv4':
    case 'ipv6':
      return <Network className={className} />;
    case 'domain':
      return <Globe className={className} />;
    case 'url':
      return <Radio className={className} />;
    case 'md5':
    case 'sha1':
    case 'sha256':
      return <Hash className={className} />;
    case 'filename':
      return <FileCode className={className} />;
    default:
      return <FileText className={className} />;
  }
}

export function getSeverityBadge(severity: IndicatorSeverity) {
  switch (severity) {
    case 'critical':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-[#790B13] text-[#FFF0DC] border-0 dark:bg-[rgba(121,11,19,0.48)] dark:text-[#FFF0DC]">
          <ShieldAlert className="h-3 w-3" />
          Critical
        </span>
      );
    case 'high':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-[rgba(121,11,19,0.12)] text-[#790B13] border-0 dark:bg-[rgba(74,17,26,0.45)] dark:text-[#FFF0DC]">
          <AlertCircle className="h-3 w-3" />
          High
        </span>
      );
    case 'medium':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider bg-[rgba(74,17,26,0.10)] text-[#4A111A] border-0 dark:bg-[#FFF0DC]/[0.12] dark:text-[#FFF0DC]">
          Medium
        </span>
      );
    case 'low':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider bg-[#171416]/[0.06] text-[#171416] border-0 dark:bg-[#FFF0DC]/[0.07] dark:text-[#FFF0DC]/[0.85]">
          Low
        </span>
      );
    case 'info':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider bg-[rgba(74,17,26,0.04)] text-[rgba(74,17,26,0.80)] border-0 dark:bg-[#FFF0DC]/[0.04] dark:text-[#FFF0DC]/[0.72]">
          Info
        </span>
      );
  }
}

export function getStatusBadge(status: IndicatorStatus) {
  switch (status) {
    case 'active':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#171416]/[0.07] text-[#171416] border-0 dark:bg-[#FFF0DC]/[0.10] dark:text-[#FFF0DC]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#790B13] dark:bg-[#FFF0DC]" />
          Active
        </span>
      );
    case 'expired':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#171416]/[0.04] text-[rgba(74,17,26,0.75)] border-0 dark:bg-[#FFF0DC]/[0.05] dark:text-[#FFF0DC]/[0.68]">
          Expired
        </span>
      );
    case 'revoked':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[rgba(121,11,19,0.10)] text-[#790B13] border-0 dark:bg-[rgba(74,17,26,0.38)] dark:text-[#FFF0DC]">
          <Ban className="h-3 w-3" />
          Revoked
        </span>
      );
    case 'false_positive':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[rgba(74,17,26,0.07)] text-[#4A111A] border-0 dark:bg-[#FFF0DC]/[0.07] dark:text-[#FFF0DC]/[0.80]">
          <ShieldCheck className="h-3 w-3" />
          False Positive
        </span>
      );
  }
}

export function getClassificationColor(classification: IndicatorClassification): string {
  switch (classification) {
    case 'malware':
    case 'ransomware':
      return 'text-[#790B13] bg-[rgba(121,11,19,0.10)] dark:text-[#FFF0DC] dark:bg-[rgba(121,11,19,0.32)]';
    case 'c2':
    case 'phishing':
    case 'scanner':
    case 'suspicious':
      return 'text-[#171416] bg-[rgba(74,17,26,0.06)] dark:text-[#FFF0DC]/[0.90] dark:bg-[#FFF0DC]/[0.08]';
    case 'other':
    default:
      return 'text-[rgba(74,17,26,0.80)] bg-[rgba(74,17,26,0.03)] dark:text-[#FFF0DC]/[0.70] dark:bg-[#FFF0DC]/[0.04]';
  }
}
