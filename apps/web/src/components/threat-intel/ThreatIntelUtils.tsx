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
} from 'lucide-react';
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
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-red-500/15 text-red-500 border border-[var(--line)]">
          <ShieldAlert className="h-3 w-3" />
          Critical
        </span>
      );
    case 'high':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-orange-500/15 text-orange-500 border border-orange-500/30">
          <AlertCircle className="h-3 w-3" />
          High
        </span>
      );
    case 'medium':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-500 border border-amber-500/30">
          Medium
        </span>
      );
    case 'low':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-blue-500/15 text-blue-500 border border-blue-500/30">
          Low
        </span>
      );
    case 'info':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-slate-500/15 text-slate-400 border border-slate-500/30">
          Info
        </span>
      );
  }
}

export function getStatusBadge(status: IndicatorStatus) {
  switch (status) {
    case 'active':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Active
        </span>
      );
    case 'expired':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-muted text-muted-foreground border border-border">
          Expired
        </span>
      );
    case 'revoked':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-red-500/10 text-red-400 border border-[var(--line)]">
          <Ban className="h-3 w-3" />
          Revoked
        </span>
      );
    case 'false_positive':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
          <ShieldCheck className="h-3 w-3" />
          False Positive
        </span>
      );
  }
}

export function getClassificationColor(classification: IndicatorClassification): string {
  switch (classification) {
    case 'malware':
      return 'text-red-400 bg-red-500/10 border-[var(--line)]';
    case 'c2':
      return 'text-purple-400 bg-purple-500/10 border-purple-500/20';
    case 'phishing':
      return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    case 'ransomware':
      return 'text-rose-400 bg-rose-500/10 border-[var(--line)]';
    case 'scanner':
      return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
    case 'suspicious':
      return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20';
    case 'other':
    default:
      return 'text-muted-foreground bg-muted/40 border-border';
  }
}
