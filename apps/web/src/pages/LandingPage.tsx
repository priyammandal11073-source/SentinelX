import React, { useEffect, useState } from 'react';
import { PersistentWorld } from '../components/landing/3d/PersistentWorld';
import {
  WorldInteractionState,
  worldInteraction,
} from '../components/landing/3d/WorldInteraction';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { ScrollProgressIndicator } from '../components/landing/motion/ScrollProgressIndicator';
import { HeroSection } from '../components/landing/HeroSection';
import { CapabilitiesSection } from '../components/landing/CapabilitiesSection';
import { MonitoringDetectionSection } from '../components/landing/MonitoringDetectionSection';
import { IncidentResponseSection } from '../components/landing/IncidentResponseSection';
import { NetworkVisibilitySection } from '../components/landing/NetworkVisibilitySection';
import { ArchitectureFlowSection } from '../components/landing/ArchitectureFlowSection';
import { CtaSection } from '../components/landing/CtaSection';
import { LandingFooter } from '../components/landing/LandingFooter';
import { useReducedMotionPreference } from '../lib/motion';

/**
 * LandingPage — SentinelX Complete Cybersecurity Landing Experience
 *
 * Combines ONE persistent Three.js 3D world (PersistentWorld) traversed by a
 * scroll-choreographed camera with eight cohesive, interactive landing sections:
 * 1. Hero (#overview)
 * 2. Platform Capabilities (#capabilities)
 * 3. Security Monitoring & Threat Detection (#detection)
 * 4. Incident Response Workflow (#response)
 * 5. Network Visibility & Analytics (#visibility)
 * 6. Platform Architecture (#architecture)
 * 7. Final CTA (#deploy)
 * 8. Footer
 */
export const LandingPage: React.FC = () => {
  const isReduced = useReducedMotionPreference();
  const [interaction, setInteraction] = useState<WorldInteractionState>(() =>
    worldInteraction.getState()
  );

  useEffect(() => {
    document.title = 'SentinelX — Real-Time Threat Detection & Sovereign SOC';
  }, []);

  useEffect(() => {
    return worldInteraction.subscribe(setInteraction);
  }, []);

  return (
    <div className="relative min-h-screen bg-transparent text-foreground antialiased selection:bg-[var(--red)] selection:text-white">
      {/* Keyboard Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-primary-foreground focus:text-xs focus:font-semibold focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>

      {/* 1. Single Persistent Three.js Canvas & Scene */}
      <PersistentWorld />

      {/* Interactive 3D Node Hover Tooltip */}
      {interaction.hovered && !isReduced && (
        <div
          aria-hidden="true"
          className="fixed z-40 hidden sm:flex flex-col px-3 py-1.5 rounded-xl pointer-events-none border border-[var(--line-strong)] bg-[var(--card)]/90 backdrop-blur-md shadow-[var(--glass-shadow-subtle)]"
          style={{
            left: Math.min(window.innerWidth - 220, interaction.hovered.x + 14),
            top: Math.max(76, interaction.hovered.y - 42),
          }}
        >
          <span className="text-[11px] font-mono font-semibold text-foreground">
            {interaction.hovered.title}
          </span>
          <span className="text-[10px] font-mono text-muted-foreground">
            {interaction.hovered.detail}
          </span>
        </div>
      )}

      {/* 2. Sticky Glass Navbar */}
      <LandingNavbar />

      {/* 3. Right-Edge Chapter Progress HUD */}
      <ScrollProgressIndicator />

      {/* 4. Complete Landing Page Sections */}
      <main id="main-content" className="relative z-10">
        <HeroSection />
        <CapabilitiesSection />
        <MonitoringDetectionSection />
        <IncidentResponseSection />
        <NetworkVisibilitySection />
        <ArchitectureFlowSection />
        <CtaSection />
      </main>

      {/* 5. Footer */}
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
