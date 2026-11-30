import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Plus, AlertTriangle, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { createIndicator } from '../../services/api';
import {
  IndicatorType,
  IndicatorClassification,
  IndicatorSeverity,
  IndicatorStatus,
  CreateIndicatorPayload,
} from '../../types/threatIntel';
import { AnimatedSelect } from '../common';

interface AddIocModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  prefill?: { value: string; type?: IndicatorType };
}

export const AddIocModal: React.FC<AddIocModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  prefill,
}) => {
  const { authFetch } = useAuth();
  const [value, setValue] = useState('');
  const [type, setType] = useState<IndicatorType>('domain');
  const [classification, setClassification] = useState<IndicatorClassification>('malware');
  const [severity, setSeverity] = useState<IndicatorSeverity>('high');
  const [confidence, setConfidence] = useState<number>(85);
  const [status, setStatus] = useState<IndicatorStatus>('active');
  const [source, setSource] = useState('Analyst Investigation');
  const [mitreTechniques, setMitreTechniques] = useState('');
  const [tags, setTags] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [initialNote, setInitialNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Auto-detect type heuristic on value change
  const autoDetectType = (val: string): IndicatorType | null => {
    const s = val.trim();
    if (!s) return null;
    if (/^[a-fA-F0-9]{64}$/.test(s)) return 'sha256';
    if (/^[a-fA-F0-9]{40}$/.test(s)) return 'sha1';
    if (/^[a-fA-F0-9]{32}$/.test(s)) return 'md5';
    if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(s)) return 'ipv4';
    if (s.includes(':') && /^[a-fA-F0-9:]+$/.test(s)) return 'ipv6';
    if (/^https?:\/\//i.test(s)) return 'url';
    if (/\.(exe|dll|sys|bat|cmd|ps1|vbs|sh|elf|bin|scr|js|jar|py)$/i.test(s)) return 'filename';
    if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(s)) return 'domain';
    return null;
  };

  useEffect(() => {
    if (isOpen) {
      if (prefill?.value) {
        setValue(prefill.value);
        const detected = prefill.type || autoDetectType(prefill.value);
        if (detected) setType(detected);
      } else {
        setValue('');
        setType('domain');
      }
      setClassification('malware');
      setSeverity('high');
      setConfidence(85);
      setStatus('active');
      setSource('Analyst Investigation');
      setMitreTechniques('');
      setTags('');
      setExpiresAt('');
      setInitialNote('');
      setError(null);
    }
  }, [isOpen, prefill]);

  const handleValueChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setValue(val);
    const detected = autoDetectType(val);
    if (detected) {
      setType(detected);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) {
      setError('Indicator value is required.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const payload: CreateIndicatorPayload = {
      type,
      value: value.trim(),
      classification,
      severity,
      confidence,
      status,
      source: source.trim() || 'Analyst Investigation',
      mitreTechniques: mitreTechniques
        .split(',')
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean),
      tags: tags
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      initialNote: initialNote.trim() || undefined,
    };

    try {
      await createIndicator(authFetch, payload);
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create indicator');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4 bg-muted/30">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            <h3 className="text-sm font-bold text-foreground">Add New Threat Indicator (IOC)</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted active:scale-[0.94] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label="Close modal"
          >
            <X className="h-4 w-4 shrink-0" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          {error && (
            <div className="p-3 rounded-lg border border-[var(--line)] bg-red-500/10 text-red-400 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Indicator Value & Type */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground">Indicator Value *</label>
            <input
              type="text"
              required
              value={value}
              onChange={handleValueChange}
              placeholder="e.g. 198.51.100.44, evil-phish.net, or SHA-256"
              className="w-full h-9 rounded-lg border border-border bg-background px-3 font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-semibold text-foreground">Observable Type</label>
              <AnimatedSelect
                value={type}
                onChange={(val) => setType(val as IndicatorType)}
                options={[
                  { value: 'ipv4', label: 'IPv4 Address' },
                  { value: 'ipv6', label: 'IPv6 Address' },
                  { value: 'domain', label: 'Domain Name' },
                  { value: 'url', label: 'URL' },
                  { value: 'sha256', label: 'SHA-256 Hash' },
                  { value: 'sha1', label: 'SHA-1 Hash' },
                  { value: 'md5', label: 'MD5 Hash' },
                  { value: 'filename', label: 'Filename' },
                ]}
                size="md"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-foreground">Classification</label>
              <AnimatedSelect
                value={classification}
                onChange={(val) => setClassification(val as IndicatorClassification)}
                options={[
                  { value: 'malware', label: 'Malware' },
                  { value: 'c2', label: 'Command & Control (C2)' },
                  { value: 'phishing', label: 'Phishing' },
                  { value: 'ransomware', label: 'Ransomware' },
                  { value: 'scanner', label: 'Scanner / Exploit' },
                  { value: 'suspicious', label: 'Suspicious' },
                  { value: 'other', label: 'Other' },
                ]}
                size="md"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-semibold text-foreground">Severity</label>
              <AnimatedSelect
                value={severity}
                onChange={(val) => setSeverity(val as IndicatorSeverity)}
                options={[
                  { value: 'critical', label: 'Critical' },
                  { value: 'high', label: 'High' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'low', label: 'Low' },
                  { value: 'info', label: 'Info' },
                ]}
                size="md"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-foreground">Status</label>
              <AnimatedSelect
                value={status}
                onChange={(val) => setStatus(val as IndicatorStatus)}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'expired', label: 'Expired' },
                  { value: 'revoked', label: 'Revoked' },
                  { value: 'false_positive', label: 'False Positive' },
                ]}
                size="md"
              />
            </div>
          </div>

          {/* Confidence Slider */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-foreground">Confidence Score</label>
              <span className="font-mono font-bold text-primary">{confidence}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={confidence}
              onChange={(e) => setConfidence(Number(e.target.value))}
              className="w-full accent-primary"
            />
          </div>

          {/* Source & Expiration */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-semibold text-foreground">Source / Feed Name</label>
              <input
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="e.g. APT Report, CISA..."
                className="w-full h-9 rounded-lg border border-border bg-background px-3 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-foreground">Expiration Date</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full h-9 rounded-lg border border-border bg-background px-2.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* MITRE Techniques & Tags */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-semibold text-foreground">MITRE Techniques</label>
              <input
                type="text"
                value={mitreTechniques}
                onChange={(e) => setMitreTechniques(e.target.value)}
                placeholder="T1071.001, T1059.001"
                className="w-full h-9 rounded-lg border border-border bg-background px-3 font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-foreground">Tags</label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="c2, apt29, beacon"
                className="w-full h-9 rounded-lg border border-border bg-background px-3 font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Initial Analyst Note */}
          <div className="space-y-1.5">
            <label className="font-semibold text-foreground">Initial Analyst Note</label>
            <textarea
              rows={2}
              value={initialNote}
              onChange={(e) => setInitialNote(e.target.value)}
              placeholder="Context, investigation references, or campaign attribution..."
              className="w-full rounded-lg border border-border bg-background p-2.5 font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              type="button"
              onClick={onClose}
              className="group relative overflow-hidden h-9 px-4 rounded-lg border border-border bg-background hover:bg-muted text-foreground inline-flex items-center justify-center whitespace-nowrap select-none leading-none transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="relative z-10">Cancel</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.975 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              type="submit"
              disabled={isSubmitting}
              className="group relative overflow-hidden h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none leading-none transition-colors disabled:opacity-50 shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {isSubmitting ? (
                <>
                  <div className="h-3.5 w-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin relative z-10 shrink-0" />
                  <span className="relative z-10">Saving...</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5 relative z-10 transition-transform duration-200 group-hover:rotate-90 group-hover:scale-110" />
                  <span className="relative z-10">Add Indicator</span>
                </>
              )}
            </motion.button>
          </div>
        </form>
      </div>
    </div>
  );
};
