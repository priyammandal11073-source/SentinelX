import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { NAV_ITEMS } from '../components/layout/Sidebar';
import { Shield, ArrowRight } from 'lucide-react';
import { SocAmbientBackdrop } from '../components/dashboard/SocAmbientBackdrop';
import { useReducedMotionPreference } from '../lib/motion';
import { AegisCharacter } from '../components/character';

interface ModulePlaceholderProps {
  moduleId: string;
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({ moduleId }) => {
  const item = NAV_ITEMS.find((n) => n.id === moduleId);
  const Icon = item?.icon || Shield;
  const title = item?.label || 'Module';
  const isReduced = useReducedMotionPreference();

  // Viewport reveal animation variants
  const sectionVariants = {
    hidden: isReduced
      ? { opacity: 1, y: 0, scale: 1 }
      : { opacity: 0, y: 24, scale: 0.985 },
    visible: (customDelay: number = 0) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1], delay: customDelay },
    }),
  };

  // Track parent scroll container (<main> in AppShell) for ambient parallax
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [scrollY, setScrollY] = useState<number>(0);

  useEffect(() => {
    const scrollContainer = document.querySelector('main') || window;
    const handleScroll = () => {
      let progress = 0;
      let yOffset = 0;
      if (scrollContainer instanceof HTMLElement) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
        yOffset = scrollTop;
        const maxScroll = scrollHeight - clientHeight;
        if (maxScroll > 0) {
          progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
        }
      } else {
        yOffset = window.scrollY;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll > 0) {
          progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        }
      }
      setScrollProgress(progress);
      setScrollY(yOffset);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => scrollContainer.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="-m-6 min-h-[calc(100vh-3.5rem)] bg-[#F7F6F2] dark:bg-[#08090D] p-6 text-foreground relative flex flex-col space-y-6 sm:space-y-8 pb-16 transition-colors duration-200">
      {/* Real-time 3D Detection Core Ambient Backdrop */}
      <SocAmbientBackdrop scrollProgress={scrollProgress} scrollY={scrollY} />

      {/* Module Header matching SOC Dashboard visual language */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0}
        className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1"
      >
        <div className="space-y-1.5">
          {/* Eyebrow badge (Rounded Rectangular) */}
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-red-500/20 bg-red-500/10 text-[11px] font-mono font-semibold tracking-wider text-[#E52D20] dark:text-[#F04444] uppercase shadow-xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E52D20] dark:bg-[#F04444] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E52D20] dark:bg-[#F04444]" />
            </span>
            <span>PLATFORM MODULE // {moduleId.toUpperCase().replace(/-/g, ' ')}</span>
          </div>

          {/* Heading */}
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#181A20] dark:text-[#F4F5F8] flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border border-border/80 dark:border-white/10 bg-surface-elevated/70 dark:bg-white/[0.04] text-[#E52D20] dark:text-[#F04444] shadow-xs shrink-0 group-hover:scale-105 transition-transform">
              <Icon className="w-5 h-5" />
            </div>
            <span>
              {title}{' '}
              <span className="text-[#E52D20] dark:text-[#F04444]">
                Workspace.
              </span>
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] font-mono">
            SentinelX Core Security Operations Engine — {moduleId}
          </p>
        </div>
      </motion.div>

      {/* Scaffolding Card matching Dashboard .soc-card aesthetic */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.05 }}
        variants={sectionVariants}
        custom={0.08}
        whileHover={isReduced ? {} : { y: -4 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="soc-card relative z-10 p-8 sm:p-10 text-center max-w-2xl mx-auto my-8 space-y-4 select-none hover:border-[#E52D20]/30 dark:hover:border-[#F04444]/30 transition-colors"
      >
        <div className="relative mx-auto w-32 h-36 flex items-center justify-center">
          <div className="absolute w-28 h-28 rounded-full bg-[#F43F5E]/15 blur-2xl pointer-events-none" aria-hidden="true" />
          <AegisCharacter variant="compact" showRings={true} showTelemetry={false} />
        </div>

        <h2 className="text-lg font-bold text-[#181A20] dark:text-[#F4F5F8]">
          AEGIS Digital Guardian — {title} Standby
        </h2>

        <p className="text-xs sm:text-sm text-[#4A5160] dark:text-[#D4DAE8] font-mono max-w-md mx-auto leading-relaxed">
          The sovereign navigation shell, real-time telemetry bus, and dual-theme styling tokens are fully synchronized. Operational controls will bind to incoming pipeline data.
        </p>

        <div className="pt-2 flex flex-wrap justify-center gap-2">
          <span className="rounded-lg inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono font-medium border border-[#E4E2DC] dark:border-white/10 bg-white/80 dark:bg-zinc-900/80 text-[#4A5160] dark:text-[#D4DAE8] shadow-xs">
            Module: <code className="text-[#181A20] dark:text-[#F4F5F8] font-semibold">{moduleId}</code>
          </span>
          <span className="rounded-lg inline-flex items-center gap-1.5 border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Shell: Active
          </span>
        </div>

        <motion.div
          whileHover={{ scale: 1.02, y: -1 }}
          whileTap={{ scale: 0.98 }}
          className="border-t border-[#E4E2DC] dark:border-white/[0.08] pt-4 text-xs text-[#4A5160] dark:text-[#D4DAE8] font-mono flex items-center justify-center gap-2 group cursor-pointer select-none"
        >
          <span>Architecture specification in</span>
          <code className="font-mono font-bold text-[#181A20] dark:text-[#F4F5F8] bg-black/[0.04] dark:bg-white/[0.06] px-2 py-0.5 rounded-lg border border-[#E4E2DC] dark:border-white/[0.1] transition-colors group-hover:border-[#E52D20]/40 dark:group-hover:border-[#F04444]/40">
            docs/architecture/
          </code>
          <ArrowRight className="h-3 w-3 text-[#E52D20] dark:text-[#F04444] transition-transform duration-150 group-hover:translate-x-1" />
        </motion.div>
      </motion.div>
    </div>
  );
};
