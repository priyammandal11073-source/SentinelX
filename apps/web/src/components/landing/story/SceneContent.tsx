import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ChevronDown } from '../../icons';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useRouter } from '../../../context/RouterContext';
import { BrandLogo } from '../../common/BrandLogo';
import { GlassPanel } from './GlassPanel';
import { SceneConfig } from './storyboard';

export interface SceneContentProps {
  scene: SceneConfig;
  isReduced: boolean;
  isHero?: boolean;
  isClosing?: boolean;
  onScrollToSection?: (id: string) => void;
}

const ENTER_EASE = [0.23, 1, 0.32, 1] as const;

/**
 * SceneContent — Editorial narrative block aligned to the negative space opposite
 * each scene's primary photographic subject.
 */
export const SceneContent: React.FC<SceneContentProps> = ({
  scene,
  isReduced,
  isHero = false,
  isClosing = false,
  onScrollToSection,
}) => {
  const { theme } = useTheme();
  const { isAuthenticated } = useAuth();
  const { navigate } = useRouter();
  const isDark = theme === 'dark';

  const resolveRoute = (target: string) => {
    if (target.startsWith('#')) {
      const id = target.slice(1);
      if (onScrollToSection) {
        onScrollToSection(id);
      } else {
        navigate(target);
      }
      return;
    }
    if (target === '/dashboard' && !isAuthenticated) {
      navigate('/login');
      return;
    }
    navigate(target);
  };

  const alignClass =
    scene.contentSide === 'right'
      ? 'lg:ml-auto lg:items-start'
      : scene.contentSide === 'center'
      ? 'mx-auto items-center text-center'
      : 'lg:mr-auto lg:items-start';

  const revealInitial = isReduced ? { opacity: 0 } : { opacity: 0, y: 18 };
  const revealTarget = isReduced ? { opacity: 1 } : { opacity: 1, y: 0 };

  const heroEnter = (delay: number) =>
    isHero
      ? {
          initial: isReduced ? { opacity: 0 } : { opacity: 0, y: 16 },
          animate: isReduced ? { opacity: 1 } : { opacity: 1, y: 0 },
          transition: {
            duration: isReduced ? 0.16 : 0.58,
            delay: isReduced ? 0 : delay,
            ease: ENTER_EASE,
          },
        }
      : {};

  return (
    <motion.div
      initial={isHero ? false : revealInitial}
      whileInView={isHero ? undefined : revealTarget}
      viewport={{ once: false, amount: 0.25 }}
      transition={{ duration: isReduced ? 0.18 : 0.58, ease: ENTER_EASE }}
      className={`flex flex-col max-w-xl ${alignClass}`}
    >
      {/* Hero (mobile only, since desktop navbar anchors the mark) / Closing Brand Lockup */}
      {(isHero || isClosing) && (
        <div
          className={`mb-6 inline-flex items-center gap-3 ${
            isHero ? 'lg:hidden' : ''
          }`}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--sx-landing-border)] bg-[var(--sx-landing-burgundy-dark)]/80 backdrop-blur-md">
            <BrandLogo variant="icon" theme={isDark ? 'dark' : 'light'} size={22} priority={isHero} />
          </span>
          <div className="flex flex-col text-left">
            <span className="text-base font-semibold tracking-tight text-[var(--sx-landing-ivory)] leading-none">
              Sentinel<span className="text-[var(--sx-landing-rose-ink)]">X</span>
            </span>
            <span className="mt-1 text-[11px] font-mono tracking-[0.02em] text-[var(--sx-landing-taupe)]">
              {isHero ? 'Local SOC & SIEM' : 'Guardian active'}
            </span>
          </div>
        </div>
      )}

      {/* Editorial Scene Eyebrow */}
      {!isHero && (
        <div className="mb-4 inline-flex items-center gap-3">
          <span
            className="h-[1px] w-7 bg-[var(--sx-landing-rose)]"
            aria-hidden="true"
          />
          <span className="text-xs font-mono tracking-[0.02em] text-[var(--sx-landing-ivory-soft)]/85">
            {scene.eyebrow}
          </span>
        </div>
      )}

      {/* Primary Headline */}
      {isHero ? (
        <motion.h1
          {...heroEnter(0)}
          className="text-4xl sm:text-5xl lg:text-[4rem] font-semibold tracking-[-0.03em] leading-[1.03] text-[var(--sx-landing-ivory)] [text-wrap:balance] max-w-[14ch]"
        >
          {scene.headline}
        </motion.h1>
      ) : (
        <h2 className="text-3xl sm:text-4xl lg:text-[3rem] font-semibold tracking-[-0.025em] leading-[1.06] text-[var(--sx-landing-ivory)] [text-wrap:balance]">
          {scene.headline}
        </h2>
      )}

      {/* Editorial Body Copy */}
      {isHero ? (
        <motion.p
          {...heroEnter(0.08)}
          className="mt-5 text-[15px] sm:text-base leading-[1.7] text-[var(--sx-landing-ivory-soft)]/88 max-w-[52ch]"
        >
          {scene.body}
        </motion.p>
      ) : (
        <p className="mt-5 text-[15px] sm:text-base leading-[1.7] text-[var(--sx-landing-ivory-soft)]/88 max-w-[54ch]">
          {scene.body}
        </p>
      )}

      {/* Restrained Glass Capability Notes (Scenes 02–05) */}
      {scene.highlights && scene.highlights.length > 0 && (
        <GlassPanel
          variant={scene.id === 'threat-landscape' ? 'burgundy' : 'subtle'}
          padded={false}
          className="mt-7 w-full overflow-hidden p-1.5 space-y-1"
        >
          {scene.highlights.map((item, idx) => (
            <div
              key={item.label}
              className="flex items-start gap-4 rounded-xl px-4 py-3 transition-colors duration-200 hover:bg-[var(--sx-landing-surface-hover)]"
            >
              <span className="mt-0.5 text-[11px] font-mono tabular-nums text-[var(--sx-landing-rose-ink)] shrink-0">
                0{idx + 1}
              </span>
              <div className="min-w-0">
                <h3 className="text-[13px] font-medium text-[var(--sx-landing-ivory)] leading-snug">
                  {item.label}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--sx-landing-ivory-soft)]/78">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </GlassPanel>
      )}

      {/* Action Buttons (Scene 01 & Scene 07) */}
      {(scene.primaryCta || scene.secondaryCta) && (
        <motion.div
          {...heroEnter(0.15)}
          className="mt-8 flex flex-wrap items-center gap-3"
        >
          {scene.primaryCta && (
            <button
              type="button"
              onClick={() => resolveRoute(scene.primaryCta!.to)}
              className="inline-flex items-center justify-center gap-2 px-6 h-11 rounded-xl bg-[var(--sx-landing-burgundy)] hover:bg-[var(--sx-landing-burgundy-hover)] hover:-translate-y-[1px] text-[#FFF0DC] text-sm font-medium border-0 shadow-[0_14px_32px_-14px_rgba(11,9,10,0.45)] transition-[background-color,transform] duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)] active:translate-y-0 active:scale-[0.98]"
            >
              <span>{scene.primaryCta.label}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}

          {scene.secondaryCta && (
            <button
              type="button"
              onClick={() => resolveRoute(scene.secondaryCta!.to)}
              className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-[var(--sx-landing-surface)] hover:bg-[var(--sx-landing-surface-hover)] hover:-translate-y-[1px] text-[var(--sx-landing-ivory)] text-sm font-medium border-0 backdrop-blur-xl transition-[background-color,transform] duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ring)] active:translate-y-0 active:scale-[0.98]"
            >
              <span>{scene.secondaryCta.label}</span>
              {scene.secondaryCta.to.startsWith('#') && (
                <ChevronDown
                  className="h-4 w-4 text-[var(--sx-landing-taupe)]"
                  strokeWidth={1.75}
                />
              )}
            </button>
          )}
        </motion.div>
      )}

      {/* Subtle Scroll Cue on Hero */}
      {isHero && (
        <motion.button
          {...heroEnter(0.24)}
          type="button"
          onClick={() => onScrollToSection?.('endpoints')}
          className="mt-10 hidden sm:inline-flex items-center gap-2.5 text-xs font-mono tracking-[0.02em] text-[var(--sx-landing-taupe)] hover:text-[var(--sx-landing-ivory)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sx-landing-ivory)] rounded-sm"
        >
          <span className="h-[1px] w-8 bg-[var(--sx-landing-rose)]" />
          <span>Scroll to begin</span>
        </motion.button>
      )}
    </motion.div>
  );
};
