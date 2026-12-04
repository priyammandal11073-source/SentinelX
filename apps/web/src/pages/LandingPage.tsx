import React, { useEffect } from 'react';
import { PersistentWorld } from '../components/landing/3d/PersistentWorld';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { LandingSceneHud } from '../components/landing/LandingSceneHud';
import { ScrollProgressIndicator } from '../components/landing/motion/ScrollProgressIndicator';

/**
 * LandingPage — SentinelX Continuous 3D Security Journey
 *
 * Renders ONE persistent Three.js world (PersistentWorld) traversed by a single
 * scroll-choreographed camera across six interconnected cybersecurity locations:
 * 1. Digital World (#world)
 * 2. Continuous Monitoring (#monitor)
 * 3. Threat Detection (#detect)
 * 4. Investigation & Analysis (#investigate)
 * 5. Incident Response (#respond)
 * 6. SentinelX Guardian Fox Identity (#guardian)
 */
export const LandingPage: React.FC = () => {
  useEffect(() => {
    document.title = 'SentinelX — Your Digital World. Under Protection.';
  }, []);

  return (
    <div className="relative min-h-screen bg-transparent text-foreground antialiased">
      {/* 1. Single Persistent Three.js Canvas & Scene */}
      <PersistentWorld />

      {/* 2. Sticky Glass Navbar */}
      <LandingNavbar />

      {/* 3. Synced Right-Edge Chapter Timeline HUD */}
      <ScrollProgressIndicator />

      {/* 4. Minimal Graphics-First Narrative Overlay */}
      <LandingSceneHud />

      {/* 5. Continuous Native Scroll Track (6 connected spatial chapters) */}
      <main className="relative z-10 pointer-events-none" aria-label="SentinelX 3D Journey">
        <section
          id="scene-world"
          aria-label="Digital World"
          className="h-[115vh] w-full"
        >
          <span id="world" className="sr-only">Digital World</span>
          <span id="overview" className="sr-only">Overview</span>
        </section>

        <section
          id="scene-monitor"
          aria-label="Continuous Monitoring"
          className="h-[115vh] w-full"
        >
          <span id="monitor" className="sr-only">Continuous Monitoring</span>
          <span id="observe" className="sr-only">Observe</span>
        </section>

        <section
          id="scene-detect"
          aria-label="Threat Detection"
          className="h-[115vh] w-full"
        >
          <span id="detect" className="sr-only">Threat Detection</span>
        </section>

        <section
          id="scene-investigate"
          aria-label="Investigation and Analysis"
          className="h-[115vh] w-full"
        >
          <span id="investigate" className="sr-only">Investigation and Analysis</span>
        </section>

        <section
          id="scene-respond"
          aria-label="Incident Response"
          className="h-[115vh] w-full"
        >
          <span id="respond" className="sr-only">Incident Response</span>
        </section>

        <section
          id="scene-guardian"
          aria-label="SentinelX Guardian Fox"
          className="h-[125vh] w-full"
        >
          <span id="guardian" className="sr-only">SentinelX Guardian Fox</span>
          <span id="platform" className="sr-only">Platform</span>
        </section>
      </main>
    </div>
  );
};

export default LandingPage;
