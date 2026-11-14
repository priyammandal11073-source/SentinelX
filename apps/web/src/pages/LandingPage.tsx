import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { LandingBackground } from '../components/landing/LandingBackground';
import { PersistentWorld } from '../components/landing/3d/PersistentWorld';
import { HeroSection } from '../components/landing/HeroSection';
import { ThreatInvestigationSection } from '../components/landing/ThreatInvestigationSection';
import { DetectionCoreSection } from '../components/landing/DetectionCoreSection';
import { CapabilitiesSection } from '../components/landing/CapabilitiesSection';
import { ProductShowcaseSection } from '../components/landing/ProductShowcaseSection';
import { ArchitectureFlowSection } from '../components/landing/ArchitectureFlowSection';
import { OfflineFirstSection } from '../components/landing/OfflineFirstSection';
import { CtaSection } from '../components/landing/CtaSection';
import { LandingFooter } from '../components/landing/LandingFooter';
import { ScrollProgressIndicator } from '../components/landing/motion/ScrollProgressIndicator';
import { useReducedMotionPreference } from '../lib/motion';

/**
 * LandingPage — SentinelX Public Landing Experience
 * Driven by ONE persistent 3D world (PersistentWorld) and 6 continuous storytelling checkpoints.
 */
export const LandingPage: React.FC = () => {
  const isReducedMotion = useReducedMotionPreference();

  useEffect(() => {
    document.title = 'SentinelX — Offline-First Security Operations & Threat Intelligence Platform';
  }, []);

  const sectionVariants = {
    hidden: isReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
    },
  };

  return (
    <div className="min-h-screen bg-background text-foreground antialiased flex flex-col relative overflow-x-hidden">
      {/* Scroll-Driven Multi-Layer Parallax Background Canvas */}
      <LandingBackground />

      {/* Persistent Single-Canvas 3D World (Remains mounted throughout all 6 scenes) */}
      <PersistentWorld />

      {/* Sticky Liquid-Glass Navbar */}
      <LandingNavbar />

      {/* Cinematic Right-Edge Story Progression HUD (6 Synced Checkpoints) */}
      <ScrollProgressIndicator />

      {/* Main Content Sections with Accessible Scroll In-View Triggers */}
      <main className="flex-1 flex flex-col relative z-10">
        {/* Scene 01: Network Arrival (0.00–0.16) */}
        <HeroSection />

        {/* Scene 02: Threat Investigation (0.16–0.32) */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <ThreatInvestigationSection />
        </motion.div>

        {/* Scene 03: Detection Core Traversal (0.32–0.48) */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <DetectionCoreSection />
        </motion.div>

        {/* Scene 04: Capabilities Journey (0.48–0.66) */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <CapabilitiesSection />
        </motion.div>

        {/* Scene 05: Architecture & Product Reveal (0.66–0.83) */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <ArchitectureFlowSection />
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <ProductShowcaseSection />
        </motion.div>

        {/* Scene 06: Local Environment & Final Reveal (0.83–1.00) */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <OfflineFirstSection />
        </motion.div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          variants={sectionVariants}
        >
          <CtaSection />
        </motion.div>
      </main>

      {/* Technical Footer */}
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
