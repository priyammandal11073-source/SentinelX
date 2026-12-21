import React from 'react';
import { Terminal, ArrowUp, Lock } from '../icons';
import { useRouter } from '../../context/RouterContext';
import { BrandLogo } from '../common/BrandLogo';

export const LandingFooter: React.FC = () => {
  const { navigate } = useRouter();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="border-t border-[var(--line)] bg-[var(--card)]/70 backdrop-blur-md pt-16 pb-12 text-left relative z-10 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand Info Column */}
          <div className="sm:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--card)]">
                <BrandLogo variant="icon" size={18} priority={false} className="shrink-0" />
              </div>
              <span className="text-base font-semibold tracking-tight text-foreground">
                Sentinel<span className="text-[var(--red)] font-semibold">X</span>
              </span>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed max-w-sm">
              Offline-first Security Operations and Threat Intelligence platform. Engineered for local-first
              host telemetry collection, deterministic detection, and sovereign forensic investigation.
            </p>

            <div className="inline-flex items-center gap-2 text-[11px] font-mono text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Offline SOC node: active</span>
            </div>
          </div>

          {/* Navigation Links Column */}
          <div className="space-y-3">
            <span className="text-xs font-mono font-medium text-foreground block">
              Platform
            </span>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li>
                <a href="#overview" onClick={(e) => { e.preventDefault(); navigate('#overview'); }} className="hover:text-foreground transition-colors">
                  Platform overview
                </a>
              </li>
              <li>
                <a href="#capabilities" onClick={(e) => { e.preventDefault(); navigate('#capabilities'); }} className="hover:text-foreground transition-colors">
                  Core capabilities
                </a>
              </li>
              <li>
                <a href="#detection" onClick={(e) => { e.preventDefault(); navigate('#detection'); }} className="hover:text-foreground transition-colors">
                  Monitoring &amp; detection
                </a>
              </li>
              <li>
                <a href="#response" onClick={(e) => { e.preventDefault(); navigate('#response'); }} className="hover:text-foreground transition-colors">
                  Incident response
                </a>
              </li>
              <li>
                <a href="#visibility" onClick={(e) => { e.preventDefault(); navigate('#visibility'); }} className="hover:text-foreground transition-colors">
                  Network visibility
                </a>
              </li>
            </ul>
          </div>

          {/* Architecture Stages Column */}
          <div className="space-y-3">
            <span className="text-xs font-mono font-medium text-foreground block">
              Architecture
            </span>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li>
                <a href="#architecture" onClick={(e) => { e.preventDefault(); navigate('#architecture'); }} className="hover:text-foreground transition-colors">
                  Windows endpoint agent
                </a>
              </li>
              <li>
                <a href="#architecture" onClick={(e) => { e.preventDefault(); navigate('#architecture'); }} className="hover:text-foreground transition-colors">
                  Ingestion gateway
                </a>
              </li>
              <li>
                <a href="#architecture" onClick={(e) => { e.preventDefault(); navigate('#architecture'); }} className="hover:text-foreground transition-colors">
                  ECS schema normalizer
                </a>
              </li>
              <li>
                <a href="#architecture" onClick={(e) => { e.preventDefault(); navigate('#architecture'); }} className="hover:text-foreground transition-colors">
                  Python detection engine
                </a>
              </li>
              <li>
                <a href="#architecture" onClick={(e) => { e.preventDefault(); navigate('#architecture'); }} className="hover:text-foreground transition-colors">
                  Alert state machine
                </a>
              </li>
            </ul>
          </div>

          {/* Technical Specs & Access Column */}
          <div className="space-y-3">
            <span className="text-xs font-mono font-medium text-foreground block">
              Specifications
            </span>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li>
                <button onClick={() => navigate('/login')} className="hover:text-foreground transition-colors text-left inline-flex items-center gap-1.5 min-h-[24px] py-1 cursor-pointer leading-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm">
                  <span>Analyst sign in</span>
                  <Terminal className="h-3 w-3 shrink-0 text-primary" />
                </button>
              </li>
              <li className="font-mono text-[11px] text-muted-foreground pt-1">
                Node.js 22 LTS • MongoDB 7
              </li>
              <li className="font-mono text-[11px] text-muted-foreground">
                Python 3.11 detection service
              </li>
              <li className="font-mono text-[11px] text-muted-foreground">
                Vite 6 • React 18 • Tailwind
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-[var(--line)] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-muted-foreground">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Zero telemetry egress. Built for private infrastructure and sovereign SOC environments.</span>
          </div>

          <div className="flex items-center gap-4">
            <span>© 2026 SentinelX project</span>
            <button
              onClick={scrollToTop}
              className="inline-flex items-center gap-1 hover:text-foreground transition-colors min-h-[24px] py-1 cursor-pointer leading-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
              title="Scroll to top"
            >
              <span>Back to top</span>
              <ArrowUp className="h-3 w-3 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
