import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  AlertTriangle,
  ArrowRight,
  PlusCircle,
  X,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { lookupIndicator } from '../../services/api';
import { IThreatIndicator, IndicatorType } from '../../types/threatIntel';
import {
  getTypeIcon,
  getSeverityBadge,
  getClassificationColor,
} from './ThreatIntelUtils';
import { useReducedMotionPreference } from '../../lib/motion';

interface QuickLookupCardProps {
  onSelectIndicator: (indicator: IThreatIndicator) => void;
  onOpenAddModal: (prefill?: { value: string; type?: IndicatorType }) => void;
}

export const QuickLookupCard: React.FC<QuickLookupCardProps> = ({
  onSelectIndicator,
  onOpenAddModal,
}) => {
  const { authFetch } = useAuth();
  const isReduced = useReducedMotionPreference();
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [result, setResult] = useState<IThreatIndicator | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = query.trim();
    if (!val) return;

    setIsSearching(true);
    setError(null);
    try {
      const data = await lookupIndicator(authFetch, val);
      setResult(data.matched ? data.indicator : null);
      setHasSearched(true);
    } catch (err: any) {
      setError(err.message || 'Lookup failed');
      setResult(null);
    } finally {
      setIsSearching(false);
    }
  };

  const handleClear = () => {
    setQuery('');
    setHasSearched(false);
    setResult(null);
    setError(null);
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="soc-card relative overflow-hidden group select-none p-5 sm:p-6 transition-all duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
        <div>
          <h3 className="text-sm font-bold tracking-tight text-foreground flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-primary/10 text-primary border border-[var(--line)]">
              <Search className="h-3.5 w-3.5" />
            </span>
            Instant IOC Reputation & Observable Lookup
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            Query the offline-first indicator database for any IPv4/IPv6, domain, URL, or MD5/SHA-256 hash.
          </p>
        </div>
      </div>

      <form onSubmit={handleLookup} className="relative flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (hasSearched) setHasSearched(false);
            }}
            placeholder="e.g. 198.51.100.44, evil-phish.net, mimikatz.exe, or SHA-256 hash..."
            className="w-full h-10 rounded-xl border border-border/80 bg-background/80 px-3.5 pr-9 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground/30 focus:border-foreground/50 transition-all shadow-inner"
          />
          {query && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileHover={isReduced ? {} : { scale: 1.02 }}
            whileTap={isReduced ? {} : { scale: 0.98 }}
            type="submit"
            disabled={isSearching || !query.trim()}
            className="h-10 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm shrink-0 cursor-pointer"
          >
            {isSearching ? (
              <>
                <div className="h-3.5 w-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                <span>Checking...</span>
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" />
                <span>Lookup Observable</span>
              </>
            )}
          </motion.button>
        </div>
      </form>

      {/* Error state */}
      {error && (
        <div className="mt-3 p-3 rounded-xl border border-[var(--line)] bg-red-500/10 text-xs text-red-400 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search Result Banner with Spring Animation */}
      <AnimatePresence mode="wait">
        {hasSearched && (
          <motion.div
            key={result ? 'match' : 'no-match'}
            initial={isReduced ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={isReduced ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="mt-4"
          >
            {result ? (
              <div className="rounded-xl border border-[var(--line)] bg-red-500/10 dark:bg-red-950/20 p-4 shadow-sm">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-red-500/20 text-red-500 shrink-0 mt-0.5 shadow-xs">
                      <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-red-500">
                          Threat Intel Match Detected
                        </span>
                        {getSeverityBadge(result.severity)}
                        <span
                          className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded border ${getClassificationColor(
                            result.classification
                          )}`}
                        >
                          {result.classification}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 font-mono text-xs sm:text-sm font-bold text-foreground break-all">
                        {getTypeIcon(result.type, 'h-4 w-4 text-muted-foreground')}
                        <span>{result.value}</span>
                        <button
                          onClick={() => handleCopy(result.value)}
                          className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                          title="Copy indicator"
                        >
                          {copied ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-1 font-mono">
                        <span>
                          Source: <strong className="text-foreground">{result.source}</strong>
                        </span>
                        <span>
                          Confidence:{' '}
                          <strong className="text-foreground">{result.confidence}%</strong>
                        </span>
                        <span>
                          Matches:{' '}
                          <strong className="text-foreground">{result.matchCount}</strong>
                        </span>
                        {result.lastMatchedAt && (
                          <span>
                            Last Matched:{' '}
                            <strong className="text-foreground">
                              {new Date(result.lastMatchedAt).toLocaleString()}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    <motion.button
                      whileHover={isReduced ? {} : { scale: 1.03 }}
                      whileTap={isReduced ? {} : { scale: 0.97 }}
                      onClick={() => onSelectIndicator(result)}
                      className="h-8 px-3.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-medium text-xs flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
                    >
                      <span>View IOC Dossier</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </motion.button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-950/20 p-4 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-500 shrink-0 shadow-xs">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        No Local Threat Intel Match Found
                      </h4>
                      <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                        Observable <span className="text-foreground font-semibold">"{query}"</span> is not currently flagged in your local threat indicator repository.
                      </p>
                    </div>
                  </div>

                  <motion.button
                    whileHover={isReduced ? {} : { scale: 1.03 }}
                    whileTap={isReduced ? {} : { scale: 0.97 }}
                    onClick={() => onOpenAddModal({ value: query })}
                    className="h-8 px-3.5 rounded-lg border border-emerald-500/30 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>Add to IOC Database</span>
                  </motion.button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
