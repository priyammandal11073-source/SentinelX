import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { LandingNavbar } from '../components/landing/LandingNavbar';
import { LandingBackground } from '../components/landing/LandingBackground';
import { HeroSection } from '../components/landing/HeroSection';
import { IntroductionSection } from '../components/landing/IntroductionSection';
import { CapabilitiesSection } from '../components/landing/CapabilitiesSection';
import { ProductShowcaseSection } from '../components/landing/ProductShowcaseSection';
import { ArchitectureFlowSection } from '../components/landing/ArchitectureFlowSection';
import { OfflineFirstSection } from '../components/landing/OfflineFirstSection';
import { CtaSection } from '../components/landing/CtaSection';
import { LandingFooter } from '../components/landing/LandingFooter';
import { ScrollProgressIndicator } from '../components/landing/motion/ScrollProgressIndicator';
import { useReducedMotionPreference } from '../lib/motion';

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

      {/* Sticky Liquid-Glass Navbar */}
      <LandingNavbar />

      {/* Cinematic Right-Edge Story Progression HUD */}
      <ScrollProgressIndicator />

      {/* Main Content Sections with Accessible Scroll In-View Triggers */}
      <main className="flex-1 flex flex-col relative z-10">
        {/* Hero Section with Interactive Live Architecture Topology */}
        <HeroSection />

        {/* Section C: Product Introduction & Local-First Imperative */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <IntroductionSection />
        </motion.div>

        {/* Section D: Six Core Platform Capabilities */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <CapabilitiesSection />
        </motion.div>

        {/* Section E: Live Product Showcase Tour */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <ProductShowcaseSection />
        </motion.div>

        {/* Section F: How SentinelX Works (6-Stage Pipeline) */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <ArchitectureFlowSection />
        </motion.div>

        {/* Section G: Offline-First Architecture & Independence Matrix */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-60px' }}
          variants={sectionVariants}
        >
          <OfflineFirstSection />
        </motion.div>

        {/* Section H: High-Impact Final Call to Action */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-40px' }}
          variants={sectionVariants}
        >
          <CtaSection />
        </motion.div>
      </main>

      {/* Section I: Technical Footer */}
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
