import React from 'react';
import { ArrowRight, Shield, Terminal } from 'lucide-react';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';

/**
 * CtaSection — Final Call to Action (#deploy)
 */
export const CtaSection: React.FC = () => {
  const { navigate } = useRouter();
  const { isAuthenticated } = useAuth();

  return (
    <section
      id="deploy"
      aria-label="Deploy SentinelX"
      className="relative py-20 sm:py-28 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-2xl border border-[var(--line-strong)] bg-[var(--card)]/95 backdrop-blur-md p-8 sm:p-14 text-center overflow-hidden shadow-[var(--glass-shadow-regular)]">
          {/* Subtle Schematic Background */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <svg className="w-full h-full opacity-[0.07]" viewBox="0 0 800 400" fill="none">
              <path d="M 40 200 L 280 200" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 6" className="text-foreground" />
              <path d="M 760 200 L 520 200" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 6" className="text-foreground" />
              <circle cx="400" cy="200" r="140" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 6" className="text-foreground" />
              <circle cx="400" cy="200" r="72" stroke="#dc2626" strokeWidth="1" strokeDasharray="4 6" />
            </svg>
          </div>

          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono border border-[var(--line)] bg-[var(--card-elevated)] text-muted-foreground">
              <Shield className="h-3.5 w-3.5 text-[var(--red)]" strokeWidth={1.75} />
              <span>Sovereign SOC Deployment</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-foreground leading-[1.1]">
              Your security operations. Under your control.
            </h2>

            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Deploy SentinelX on premises. Monitor endpoints, evaluate deterministic MITRE
              rules, and contain incidents without sending telemetry outside your perimeter.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-lg text-xs font-semibold bg-[var(--red)] hover:bg-[var(--red2)] text-white border border-transparent shadow-[0_8px_24px_-6px_rgba(220,38,38,0.45)] transition-[transform,background-color] duration-150 active:scale-[0.98] w-full sm:w-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{isAuthenticated ? 'Enter SOC Console' : 'Access Dashboard'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              </button>

              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-lg text-xs font-semibold border border-[var(--line-strong)] bg-[var(--card-elevated)] hover:bg-[var(--card-subtle)] text-foreground transition-colors duration-150 active:scale-[0.98] w-full sm:w-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Terminal className="h-3.5 w-3.5 shrink-0 text-[var(--red)]" strokeWidth={1.75} />
                <span>Analyst Login</span>
              </button>
            </div>

            <div className="pt-6 border-t border-[var(--line)] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-mono text-muted-foreground">
              <span>Air-gap validated</span>
              <span>·</span>
              <span>Zero mandatory cloud telemetry</span>
              <span>·</span>
              <span>Sub-5ms deterministic detection</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CtaSection;
