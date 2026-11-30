import React, { memo, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useTheme } from '../../context/ThemeContext';
import { useReducedMotionPreference } from '../../lib/motion';
import { cn } from '../../lib/utils';
import {
  DARK_ENVIRONMENT_PALETTE,
  EnvironmentPalette,
  EnvironmentSubsystem,
  LIGHT_ENVIRONMENT_PALETTE,
  SentinelXInfiniteEnvironmentProps,
  resolveQualityProfile,
} from './types';
import { PerspectiveGridSystem } from './systems/PerspectiveGridSystem';
import { ParticleFieldSystem } from './systems/ParticleFieldSystem';
import { NetworkMeshSystem } from './systems/NetworkMeshSystem';
import { DataStreamSystem } from './systems/DataStreamSystem';
import { LightingAndAtmosphere } from './systems/LightingAndAtmosphere';

/**
 * SentinelXInfiniteEnvironment
 *
 * Reusable, isolated Three.js global background presenting a dark, cinematic
 * 3D cybersecurity digital environment across all application routes:
 * - Seamless infinite-scrolling analytical GLSL perspective grid (floor + ceiling)
 * - Multi-depth drifting particle field
 * - Subtle glowing red & cool-slate cyber network nodes with proximity links
 * - Continuous flowing telemetry data streams along horizon corridors
 * - Atmospheric exponential fog and restrained red illumination
 *
 * Designed to mount once above routing so transitions never recreate WebGL state.
 */
const SentinelXInfiniteEnvironmentComponent: React.FC<SentinelXInfiniteEnvironmentProps> = ({
  className,
  intensity = 1.0,
  speedMultiplier = 1.0,
  paused = false,
}) => {
  const { theme } = useTheme();
  const [domDark, setDomDark] = useState<boolean>(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : theme === 'dark'
  );
  const isDark = theme === 'dark' && domDark;
  const isReducedMotion = useReducedMotionPreference();

  useEffect(() => {
    setDomDark(theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const root = document.documentElement;
    const observer = new MutationObserver(() => {
      setDomDark(root.classList.contains('dark'));
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasWebGL, setHasWebGL] = useState<boolean>(true);

  const isDarkRef = useRef<boolean>(isDark);
  const isReducedRef = useRef<boolean>(isReducedMotion);
  const speedRef = useRef<number>(speedMultiplier);
  const pausedRef = useRef<boolean>(paused);

  const runtimeRef = useRef<{
    scene: THREE.Scene;
    subsystems: EnvironmentSubsystem[];
    particles: ParticleFieldSystem;
    syncAnimationLoop: () => void;
  } | null>(null);

  isDarkRef.current = isDark;
  isReducedRef.current = isReducedMotion;
  speedRef.current = speedMultiplier;
  pausedRef.current = paused;

  // Single mount-scoped WebGL lifecycle (never remounts across route or theme switches)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const quality = resolveQualityProfile(window.innerWidth);
    const initialDark = isDarkRef.current;
    const palette: EnvironmentPalette = initialDark
      ? DARK_ENVIRONMENT_PALETTE
      : LIGHT_ENVIRONMENT_PALETTE;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: (window.devicePixelRatio || 1) <= 1.5,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true,
      });

      const gl = renderer.getContext();
      if (!gl || gl.isContextLost()) {
        setHasWebGL(false);
        return;
      }
    } catch {
      setHasWebGL(false);
      return;
    }

    const pixelRatio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(palette.fog, palette.fogDensity);

    const camera = new THREE.PerspectiveCamera(
      quality.isMobile ? 62 : 52,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.2,
      200
    );
    camera.position.set(0, 2.4, 14);
    camera.lookAt(0, -1.2, -55);

    // Modular 3D Environment Subsystems
    const clampedIntensity = Math.max(0.1, Math.min(1.5, intensity));
    const gridSystem = new PerspectiveGridSystem(palette, initialDark, clampedIntensity);
    const particleSystem = new ParticleFieldSystem(
      palette,
      quality.particleCount,
      pixelRatio,
      initialDark,
      clampedIntensity
    );
    const networkSystem = new NetworkMeshSystem(
      palette,
      quality.networkNodeCount,
      initialDark,
      clampedIntensity
    );
    const streamSystem = new DataStreamSystem(
      palette,
      quality.dataStreamCount,
      initialDark,
      clampedIntensity
    );
    const lightingSystem = new LightingAndAtmosphere(palette, initialDark, clampedIntensity);

    const subsystems: EnvironmentSubsystem[] = [
      gridSystem,
      particleSystem,
      networkSystem,
      streamSystem,
      lightingSystem,
    ];

    subsystems.forEach((sys) => scene.add(sys.group));

    let rafId: number | null = null;
    let isDisposed = false;
    let elapsedTotal = 0;
    const clock = new THREE.Clock();

    const renderFrame = (delta: number) => {
      const reduced = isReducedRef.current;
      const effectiveDelta = reduced ? 0 : Math.min(delta, 0.05) * speedRef.current;
      elapsedTotal += effectiveDelta;

      if (!reduced) {
        camera.position.x = Math.sin(elapsedTotal * 0.14) * 1.15;
        camera.position.y = 2.4 + Math.cos(elapsedTotal * 0.11) * 0.45;
        camera.lookAt(0, -1.2, -55);
      }

      for (let i = 0; i < subsystems.length; i++) {
        subsystems[i].update(effectiveDelta, elapsedTotal, reduced);
      }

      renderer.render(scene, camera);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = () => {
      if (isDisposed || document.hidden || pausedRef.current || isReducedRef.current) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(tick);
      renderFrame(clock.getDelta());
    };

    const syncAnimationLoop = () => {
      if (isDisposed) return;

      // Render a calm static snapshot immediately when reduced motion or pause state shifts
      if (document.hidden || pausedRef.current) {
        stopLoop();
        return;
      }

      if (isReducedRef.current) {
        stopLoop();
        renderFrame(0);
        return;
      }

      if (rafId === null) {
        clock.getDelta();
        rafId = requestAnimationFrame(tick);
      }
    };

    runtimeRef.current = {
      scene,
      subsystems,
      particles: particleSystem,
      syncAnimationLoop,
    };

    const handleResize = () => {
      if (isDisposed) return;
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, 1);
      const nextProfile = resolveQualityProfile(w);
      const nextPixelRatio = Math.min(window.devicePixelRatio || 1, nextProfile.maxPixelRatio);

      camera.fov = nextProfile.isMobile ? 62 : 52;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      renderer.setPixelRatio(nextPixelRatio);
      renderer.setSize(w, h, false);
      particleSystem.setPixelRatio(nextPixelRatio);

      // Re-paint static frame if paused/reduced so resize stays sharp
      if (isReducedRef.current || pausedRef.current) {
        renderer.render(scene, camera);
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      stopLoop();
      setHasWebGL(false);
    };

    const handleContextRestored = () => {
      setHasWebGL(true);
      syncAnimationLoop();
    };

    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', syncAnimationLoop);
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    // Draw initial frame immediately and start animation if active
    renderFrame(0);
    syncAnimationLoop();

    return () => {
      isDisposed = true;
      stopLoop();
      runtimeRef.current = null;

      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', syncAnimationLoop);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      subsystems.forEach((sys) => sys.dispose());
      scene.clear();
      renderer.dispose();
    };
  }, [intensity]);

  // Smooth, zero-remount theme synchronization
  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;

    const palette = isDark ? DARK_ENVIRONMENT_PALETTE : LIGHT_ENVIRONMENT_PALETTE;
    if (runtime.scene.fog instanceof THREE.FogExp2) {
      runtime.scene.fog.color.setHex(palette.fog);
      runtime.scene.fog.density = palette.fogDensity;
    }
    runtime.subsystems.forEach((sys) => sys.setTheme(palette, isDark));
    runtime.syncAnimationLoop();
  }, [isDark]);

  // Sync reduced-motion and pause transitions dynamically without recreating WebGL context
  useEffect(() => {
    runtimeRef.current?.syncAnimationLoop();
  }, [isReducedMotion, paused]);

  return (
    <div
      aria-hidden="true"
      data-testid="sentinelx-infinite-environment"
      className={cn(
        'fixed inset-0 z-0 pointer-events-none select-none overflow-hidden',
        className
      )}
      style={{
        background: isDark
          ? 'radial-gradient(ellipse 75% 55% at 50% 42%, rgba(168, 22, 26, 0.14) 0%, rgba(12, 9, 13, 0.85) 52%, #050609 100%), linear-gradient(180deg, #050609 0%, #07060b 55%, #0b0508 100%)'
          : 'radial-gradient(ellipse 75% 55% at 50% 42%, rgba(215, 37, 23, 0.05) 0%, rgba(247, 246, 242, 0.96) 62%, #F7F6F2 100%), linear-gradient(180deg, #F7F6F2 0%, #F5F4EF 100%)',
      }}
    >
      {hasWebGL ? (
        <canvas
          ref={canvasRef}
          className="w-full h-full block pointer-events-none select-none"
        />
      ) : (
        /* Graceful GPU-free fallback when WebGL is disabled or lost */
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: isDark
              ? 'linear-gradient(rgba(229, 45, 32, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(229, 45, 32, 0.08) 1px, transparent 1px)'
              : 'linear-gradient(rgba(201, 33, 21, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(201, 33, 21, 0.06) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(ellipse 75% 65% at 50% 48%, black 15%, transparent 85%)',
          }}
        />
      )}
    </div>
  );
};

export const SentinelXInfiniteEnvironment = memo(SentinelXInfiniteEnvironmentComponent);
SentinelXInfiniteEnvironment.displayName = 'SentinelXInfiniteEnvironment';

export default SentinelXInfiniteEnvironment;
