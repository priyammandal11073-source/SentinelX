import React from 'react';
import { ArrowUp, Lock, Terminal } from '../../icons';
import { useTheme } from '../../../context/ThemeContext';
import { useReducedMotionPreference } from '../../../lib/motion';
import { useAuth } from '../../../context/AuthContext';
import { useRouter } from '../../../context/RouterContext';
import { BrandLogo } from '../../common/BrandLogo';
import { LANDING_SCENES, SceneId } from './storyboard';

export interface StoryLandingFooterProps {
  onJumpToScene: (id: SceneId) => void;
}

/**
 * StoryLandingFooter — Editorial closing footer aligned to the SentinelX burgundy,
 * warm ivory cream, and midnight charcoal brand tokens.
 */
export const StoryLandingFooter: React.FC<StoryLandingFooterProps> = ({
  onJumpToScene,
}) => {
  const { theme } = useTheme();
  const isReduced = useReducedMotionPreference();
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const isDark = theme === 'dark';

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: isReduced ? 'auto' : 'smooth' });
  };

  const openModule = (route: string) => {
    navigate(isAuthenticated ? route : '/login');
  };

  return (
    <footer className="relative z-20 border-0 bg-[var(--sx-landing-charcoal-deep)]/96 backdrop-blur-2xl shadow-[0_-24px_64px_-20px_rgba(11,9,10,0.28)] pt-16 pb-12 text-left">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 space-y-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border-0 bg-[var(--sx-landing-burgundy-dark)]/85 shadow-[inset_0_1px_0_rgba(255,240,220,0.06)]">
                <BrandLogo variant="icon" theme={isDark ? 'dark' : 'light'} size={20} priority={false} />
              </span>
              <span className="text-base font-semibold tracking-tight text-[var(--sx-landing-ivory)]">
                Sentinel<span className="text-[var(--sx-landing-rose-ink)]">X</span>
              </span>
            </div>

            <p className="text-sm text-[var(--sx-landing-ivory-soft)]/78 leading-relaxed max-w-md">
              Locally oriented Security Operations Center and SIEM platform for endpoint monitoring,
              security event ingestion, threat detection, MITRE ATT&amp;CK mapping, and disciplined
              incident response.
            </p>

            <div className="inline-flex items-center gap-2 text-xs font-mono text-[var(--sx-landing-taupe)]">
              <Lock className="h-3.5 w-3.5 text-[var(--sx-landing-rose-ink)]" />
              <span>Local-first architecture • MongoDB • Python detection engine</span>
            </div>
          </div>

          {/* Story Chapters */}
          <div className="space-y-3">
            <h3 className="text-xs font-mono tracking-[0.02em] text-[var(--sx-landing-taupe)]">
              Story
            </h3>
            <ul className="space-y-2 text-xs text-[var(--sx-landing-ivory-soft)]/80">
              {LANDING_SCENES.map((scene) => (
                <li key={scene.id}>
                  <button
                    type="button"
                    onClick={() => onJumpToScene(scene.id)}
                    className="hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer"
                  >
                    {scene.index} — {scene.navLabel}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Real Application Routes */}
          <div className="space-y-3">
            <h3 className="text-xs font-mono tracking-[0.02em] text-[var(--sx-landing-taupe)]">
              Console
            </h3>
            <ul className="space-y-2 text-xs text-[var(--sx-landing-ivory-soft)]/80">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="inline-flex items-center gap-1.5 hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer"
                >
                  <Terminal className="h-3.5 w-3.5 text-[var(--sx-landing-rose-ink)]" />
                  <span>Analyst sign in</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openModule('/dashboard')}
                  className="hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer"
                >
                  Dashboard
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openModule('/alerts')}
                  className="hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer"
                >
                  Alerts &amp; Incidents
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openModule('/detection-rules')}
                  className="hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer"
                >
                  Detection Rules
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openModule('/mitre-attack')}
                  className="hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer"
                >
                  MITRE ATT&amp;CK
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Strip */}
        <div className="pt-8 border-0 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-[var(--sx-landing-taupe)]">
          <span>© 2026 SentinelX Security Operations Platform</span>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 text-[var(--sx-landing-ivory-soft)]/84 hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
};
