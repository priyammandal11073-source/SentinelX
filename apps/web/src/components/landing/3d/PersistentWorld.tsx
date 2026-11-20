import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useScroll } from 'motion/react';
import { useTheme } from '../../../context/ThemeContext';
import { useReducedMotionPreference } from '../../../lib/motion';
import {
  DARK_THEME_COLORS,
  LIGHT_THEME_COLORS,
  ThemeColors,
} from './ThreeDObject';
import { CameraRig } from './CameraRig';
import { ScrollProgressController } from './ScrollProgressController';
import { SceneEnvironment } from './SceneEnvironment';
import { NetworkEnvironment } from './NetworkEnvironment';
import { EndpointNodeSystem } from './EndpointNodeSystem';
import { DataParticleSystem } from './DataParticleSystem';
import { DetectionCore } from './DetectionCore';
import { ThreatSignal } from './ThreatSignal';
import { ArchitecturePipeline } from './ArchitecturePipeline';
import { FloatingDashboard } from './FloatingDashboard';
import { LightingSystem } from './LightingSystem';
import { SovereignFortress } from './SovereignFortress';
import { CapabilitiesTheater } from './SceneArtifacts';

/**
 * PersistentWorld — Master Single-Canvas 3D World for SentinelX Landing Page
 *
 * Core Architectural Guarantees:
 * 1. Exactly ONE Canvas mounted throughout the entire landing page.
 * 2. Shared continuous 3D coordinate space where all security systems co-exist.
 * 3. 6 Storytelling Checkpoints smoothly traversed by one continuous camera timeline.
 * 4. Zero React state updates per frame (uses ScrollProgressController and MotionValues).
 * 5. Instant bidirectional reversal on reverse scrolling.
 * 6. High-performance instanced meshes, clamped DPR, and tab-hidden suspension.
 */
export const PersistentWorld: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const isReduced = useReducedMotionPreference();
  const { scrollYProgress } = useScroll();

  const [hasWebGL, setHasWebGL] = useState<boolean>(true);

  // Subsystems and theme colors refs for smooth zero-flash theme transitions (SX-UI-012)
  const subsystemsRef = useRef<{
    sceneEnv: SceneEnvironment;
    networkEnv: NetworkEnvironment;
    lighting: LightingSystem;
    particleSystem: DataParticleSystem;
    floatingDashboard: FloatingDashboard;
    scene: THREE.Scene;
  } | null>(null);

  const activeColorsRef = useRef<ThemeColors>(theme === 'dark' ? DARK_THEME_COLORS : LIGHT_THEME_COLORS);

  // High-performance scroll controller bridge (bypasses React DOM re-renders)
  const controllerRef = useRef<ScrollProgressController>(new ScrollProgressController());

  useEffect(() => {
    const controller = controllerRef.current;
    const cleanup = controller.attachMotionValue(scrollYProgress);
    return () => cleanup();
  }, [scrollYProgress]);

  // Smooth zero-flash theme update listener (updates uniforms and materials without canvas remount)
  useEffect(() => {
    const isDark = theme === 'dark';
    const newColors: ThemeColors = isDark ? DARK_THEME_COLORS : LIGHT_THEME_COLORS;
    activeColorsRef.current = newColors;

    if (subsystemsRef.current) {
      const { sceneEnv, networkEnv, lighting, particleSystem, floatingDashboard, scene } = subsystemsRef.current;
      sceneEnv.setColors(newColors, isDark);
      networkEnv.setColors(newColors, isDark);
      lighting.setColors(newColors, isDark);
      particleSystem.setColors(newColors, isDark);
      floatingDashboard.setColors(newColors, isDark);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(newColors.fog);
      }
    }
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // 1. Initialize Single WebGL Renderer
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch (e) {
      console.warn('[PersistentWorld] WebGL initialization failed; switching to fallback:', e);
      setHasWebGL(false);
      return;
    }

    const isMobile = window.innerWidth < 768;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2.0);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    // 2. Persistent Scene & Camera in Shared World Coordinates
    const isDark = theme === 'dark';
    const activeColors: ThemeColors = isDark ? DARK_THEME_COLORS : LIGHT_THEME_COLORS;
    activeColorsRef.current = activeColors;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(activeColors.fog, 0.015);

    const camera = new THREE.PerspectiveCamera(
      isMobile ? 65 : 48,
      window.innerWidth / window.innerHeight,
      0.1,
      250
    );

    // 3. Subsystem Architecture (All co-exist in one persistent coordinate world)
    const cameraRig = new CameraRig(camera, isMobile);
    const scrollController = controllerRef.current;

    // Scene Environment (Floor grid & deep cyber starfield)
    const sceneEnv = new SceneEnvironment(activeColors, isDark);
    scene.add(sceneEnv.group);

    // Network Environment (Macro perimeter clusters, backbone conduits, orbital coordinate rings)
    const networkEnv = new NetworkEnvironment(activeColors, isDark);
    scene.add(networkEnv.group);

    // Dynamic Lighting System (Radiant core accent, threat point light, key/fill)
    const lighting = new LightingSystem(activeColors, isDark);
    scene.add(lighting.group);

    // Endpoint Fleet (24 security endpoints, targeting reticles, status beacons)
    const endpointNodes = new EndpointNodeSystem(activeColors);
    scene.add(endpointNodes.group);

    // Central Detection Core (Nucleus, gyroscope rings, outer armor, radar sweep, egress beams)
    const detectionCore = new DetectionCore(activeColors);
    scene.add(detectionCore.group);

    // Threat Signal (Crimson traveling telemetry packet, WIN-SRV-DC01 conduit, alert marker)
    const threatSignal = new ThreatSignal(activeColors);
    scene.add(threatSignal.group);

    // Instanced Telemetry Particles (Thousands of kernel events flowing into core)
    const particleSystem = new DataParticleSystem(activeColors, isMobile, isDark);
    scene.add(particleSystem.group);

    // Architecture Defense Highway (6-stage pipeline from Hook to Containment)
    const pipelineHighway = new ArchitecturePipeline(activeColors);
    scene.add(pipelineHighway.group);

    // Dimensional Floating Dashboard (Emerging 3D SOC console that tilts upright)
    const floatingDashboard = new FloatingDashboard(activeColors, isDark);
    scene.add(floatingDashboard.group);

    // Sovereign Air-Gap Fortress Dome (Geodesic perimeter & severed WAN link)
    const fortressDome = new SovereignFortress(activeColors);
    scene.add(fortressDome.group);

    // Capabilities Interactive Instruments (Orbiting fleet, radar cone, triage prism)
    const capabilitiesTheater = new CapabilitiesTheater(activeColors);
    scene.add(capabilitiesTheater.group);

    // Store live subsystem references for theme transitions
    subsystemsRef.current = {
      sceneEnv,
      networkEnv,
      lighting,
      particleSystem,
      floatingDashboard,
      scene,
    };

    // 4. Interactive Cursor Parallax
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = -(e.clientY / window.innerHeight) * 2 + 1;
      cameraRig.setMouse(x, y);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });

    // 5. Responsive Resize Handling
    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    window.addEventListener('resize', handleResize);

    // 6. Continuous 60fps Frame Loop (Driven by Motion Scroll Bridge)
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const elapsedTime = clock.getElapsedTime();
      const currentColors = activeColorsRef.current;

      // Smooth scroll delta damping (0.08 factor)
      const scrollProgress = scrollController.update(0.08, isReduced);

      // Update camera waypoint motion across the 6 checkpoints
      cameraRig.update(scrollProgress, isReduced);

      // Update dynamic lighting (threat red pulse in Scene 2, core flare in Scene 3)
      lighting.update(scrollProgress, currentColors);

      // Update persistent subsystems (each responds to continuous scroll and time)
      sceneEnv.update(elapsedTime, isReduced);
      networkEnv.update(elapsedTime, scrollProgress, isReduced);
      endpointNodes.update(elapsedTime, scrollProgress, isReduced);
      detectionCore.update(elapsedTime, scrollProgress, currentColors, isReduced);
      threatSignal.update(elapsedTime, scrollProgress, isReduced);
      particleSystem.update(elapsedTime, scrollProgress, currentColors, isReduced);
      pipelineHighway.update(elapsedTime, scrollProgress, isReduced);
      floatingDashboard.update(elapsedTime, scrollProgress, isReduced);
      fortressDome.update(elapsedTime, scrollProgress, isReduced);
      capabilitiesTheater.update(elapsedTime, scrollProgress, isReduced);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);

      subsystemsRef.current = null;

      // Clean disposal
      renderer.dispose();
      scene.clear();
    };
  }, [isReduced]);

  if (!hasWebGL) {
    return (
      <div
        className="fixed inset-0 pointer-events-none -z-10 overflow-hidden bg-background flex items-center justify-center"
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_35%,rgba(255,51,34,0.12),transparent_75%)]" />
        <div className="w-80 h-80 rounded-full border border-primary/20 flex items-center justify-center opacity-40">
          <div className="w-56 h-56 rounded-full border border-primary/30 flex items-center justify-center">
            <div className="w-32 h-32 rounded-full border border-primary/40 bg-primary/5 animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
      />
    </div>
  );
};

export default PersistentWorld;
