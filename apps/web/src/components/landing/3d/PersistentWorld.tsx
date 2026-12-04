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
import { LightingSystem } from './LightingSystem';
import { NetworkEnvironment } from './NetworkEnvironment';
import { MonitoringEnvironment } from './MonitoringEnvironment';
import { DetectionEnvironment } from './DetectionEnvironment';
import { InvestigationEnvironment } from './InvestigationEnvironment';
import { ResponseEnvironment } from './ResponseEnvironment';
import { GuardianEnvironment } from './GuardianEnvironment';
import { MonitorFilter, worldInteraction } from './WorldInteraction';

interface InteractiveMeta {
  id: string;
  title: string;
  detail: string;
  kind: 'world-pulse' | 'monitor-filter' | 'detect-signal' | 'inv-node' | 'resp-stage' | 'guardian-pulse';
  filter?: MonitorFilter;
  signalIdx?: number;
  nodeIdx?: number | null;
  stageIdx?: number;
}

/**
 * PersistentWorld — Single Continuous, Interactive Three.js World for SentinelX Landing Page
 */
export const PersistentWorld: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();
  const isReduced = useReducedMotionPreference();
  const { scrollYProgress } = useScroll();
  const [hasWebGL, setHasWebGL] = useState<boolean>(true);

  const isDark = theme === 'dark';
  const isDarkRef = useRef<boolean>(isDark);
  const isReducedRef = useRef<boolean>(isReduced);
  const activeColorsRef = useRef<ThemeColors>(
    isDark ? DARK_THEME_COLORS : LIGHT_THEME_COLORS
  );

  isDarkRef.current = isDark;
  isReducedRef.current = isReduced;

  const controllerRef = useRef<ScrollProgressController>(new ScrollProgressController());

  const runtimeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    isMobile: boolean;
    cameraRig: CameraRig;
    sceneEnv: SceneEnvironment;
    lighting: LightingSystem;
    networkEnv: NetworkEnvironment;
    monitoringEnv: MonitoringEnvironment;
    detectionEnv: DetectionEnvironment;
    investigationEnv: InvestigationEnvironment;
    responseEnv: ResponseEnvironment;
    guardianEnv: GuardianEnvironment;
  } | null>(null);

  useEffect(() => {
    const controller = controllerRef.current;
    const cleanup = controller.attachMotionValue(scrollYProgress);
    return () => cleanup();
  }, [scrollYProgress]);

  useEffect(() => {
    const newColors = isDark ? DARK_THEME_COLORS : LIGHT_THEME_COLORS;
    activeColorsRef.current = newColors;

    const rt = runtimeRef.current;
    if (!rt) return;

    rt.sceneEnv.setColors(newColors, isDark);
    rt.lighting.setColors(newColors, isDark);
    rt.networkEnv.setColors(newColors, isDark);
    rt.monitoringEnv.setColors(newColors, isDark);
    rt.detectionEnv.setColors(newColors, isDark);
    rt.investigationEnv.setColors(newColors, isDark);
    rt.responseEnv.setColors(newColors, isDark);
    rt.guardianEnv.setColors(newColors, isDark);

    rt.renderer.toneMappingExposure = isDark ? 1.24 : 0.98;

    if (rt.scene.fog instanceof THREE.FogExp2) {
      rt.scene.fog.color.setHex(newColors.fog);
      rt.scene.fog.density = isDark
        ? rt.isMobile ? 0.0095 : 0.011
        : rt.isMobile ? 0.010 : 0.0115;
    }
  }, [isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isMobile && (window.devicePixelRatio || 1) <= 2,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true,
      });
      const gl = renderer.getContext();
      if (!gl || gl.isContextLost()) {
        setHasWebGL(false);
        return;
      }
    } catch (err) {
      console.warn('[PersistentWorld] WebGL unavailable; using fallback:', err);
      setHasWebGL(false);
      return;
    }

    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2.0);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    const initialDark = isDarkRef.current;
    const initialColors = initialDark ? DARK_THEME_COLORS : LIGHT_THEME_COLORS;
    activeColorsRef.current = initialColors;

    renderer.toneMappingExposure = initialDark ? 1.24 : 0.98;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(
      initialColors.fog,
      initialDark
        ? isMobile ? 0.0095 : 0.011
        : isMobile ? 0.010 : 0.0115
    );

    const camera = new THREE.PerspectiveCamera(
      isMobile ? 60 : 46,
      window.innerWidth / Math.max(window.innerHeight, 1),
      0.2,
      195
    );

    const cameraRig = new CameraRig(camera, isMobile);
    const scrollController = controllerRef.current;

    const sceneEnv = new SceneEnvironment(initialColors, isMobile, initialDark);
    const lighting = new LightingSystem(initialColors, initialDark);
    const networkEnv = new NetworkEnvironment(initialColors, isMobile, initialDark);
    const monitoringEnv = new MonitoringEnvironment(initialColors, isMobile, initialDark);
    const detectionEnv = new DetectionEnvironment(initialColors, isMobile, initialDark);
    const investigationEnv = new InvestigationEnvironment(initialColors, isMobile, initialDark);
    const responseEnv = new ResponseEnvironment(initialColors, isMobile, initialDark);
    const guardianEnv = new GuardianEnvironment(initialColors, initialDark);

    scene.add(
      sceneEnv.group,
      lighting.group,
      networkEnv.group,
      monitoringEnv.group,
      detectionEnv.group,
      investigationEnv.group,
      responseEnv.group,
      guardianEnv.group
    );

    runtimeRef.current = {
      renderer,
      scene,
      isMobile,
      cameraRig,
      sceneEnv,
      lighting,
      networkEnv,
      monitoringEnv,
      detectionEnv,
      investigationEnv,
      responseEnv,
      guardianEnv,
    };

    const interactiveObjects: THREE.Object3D[] = [
      ...networkEnv.interactiveTargets,
      ...monitoringEnv.interactiveTargets,
      ...detectionEnv.interactiveTargets,
      ...investigationEnv.interactiveTargets,
      ...responseEnv.interactiveTargets,
      ...guardianEnv.interactiveTargets,
    ];

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let lastRaycastMs = 0;
    let elapsedTotal = 0;

    const runRaycast = (clientX: number, clientY: number): InteractiveMeta | null => {
      pointerNdc.set(
        (clientX / window.innerWidth) * 2 - 1,
        -(clientY / Math.max(window.innerHeight, 1)) * 2 + 1
      );
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveObjects, false);
      for (let i = 0; i < hits.length; i++) {
        if (hits[i].distance > 42) continue;
        const meta = hits[i].object.userData?.sxInteract as InteractiveMeta | undefined;
        if (meta) return meta;
      }
      return null;
    };

    const isInteractiveDomElement = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      return Boolean(target.closest('button, a, header, aside, input, select, textarea'));
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isReducedRef.current) return;
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      cameraRig.setMouse(x, y);
      guardianEnv.setPointer(x, y);
      lighting.setCursorWorldTarget(camera.position, cameraRig.currentTarget, x, y);

      if (isInteractiveDomElement(e.target)) {
        worldInteraction.setHovered(null);
        document.body.style.cursor = '';
        return;
      }

      const now = performance.now();
      if (now - lastRaycastMs < 45) return;
      lastRaycastMs = now;

      const hit = runRaycast(e.clientX, e.clientY);
      if (hit) {
        document.body.style.cursor = 'pointer';
        worldInteraction.setHovered({
          id: hit.id,
          title: hit.title,
          detail: hit.detail,
          x: e.clientX,
          y: e.clientY,
        });
      } else {
        document.body.style.cursor = '';
        worldInteraction.setHovered(null);
      }
    };

    const handleClick = (e: MouseEvent) => {
      if (isInteractiveDomElement(e.target)) return;
      const hit = runRaycast(e.clientX, e.clientY);
      if (!hit) return;

      if (hit.kind === 'world-pulse') {
        networkEnv.triggerPulse();
      } else if (hit.kind === 'monitor-filter' && hit.filter) {
        worldInteraction.setMonitorFilter(hit.filter);
      } else if (hit.kind === 'detect-signal' && hit.signalIdx !== undefined) {
        worldInteraction.setDetectionSignal(hit.signalIdx);
      } else if (hit.kind === 'inv-node') {
        worldInteraction.setInvestigationNode(hit.nodeIdx ?? null);
      } else if (hit.kind === 'resp-stage' && hit.stageIdx !== undefined) {
        worldInteraction.setResponseStage(hit.stageIdx);
      } else if (hit.kind === 'guardian-pulse') {
        worldInteraction.triggerGuardianPulse(elapsedTotal);
      }
    };

    const handleResize = () => {
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, 1);
      const mobileNow = w < 768;
      const nextRatio = Math.min(window.devicePixelRatio || 1, mobileNow ? 1.5 : 2.0);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      cameraRig.setResponsive(mobileNow);
      renderer.setPixelRatio(nextRatio);
      renderer.setSize(w, h, false);
    };

    let rafId: number | null = null;
    let isDisposed = false;
    const clock = new THREE.Clock();

    const stepFrame = (delta: number) => {
      const reduced = isReducedRef.current;
      const clampedDelta = reduced ? 0 : Math.min(delta, 0.05);
      elapsedTotal += clampedDelta;

      const currentColors = activeColorsRef.current;
      const scrollProgress = scrollController.update(clampedDelta, reduced);

      cameraRig.update(scrollProgress, clampedDelta, reduced);
      lighting.update(elapsedTotal, scrollProgress, camera.position, currentColors, reduced);
      sceneEnv.update(elapsedTotal, camera.position, reduced);
      networkEnv.update(elapsedTotal, clampedDelta, reduced);
      monitoringEnv.update(elapsedTotal, clampedDelta, reduced);
      detectionEnv.update(elapsedTotal, clampedDelta, scrollProgress, reduced);
      investigationEnv.update(elapsedTotal, clampedDelta, camera.position, reduced);
      responseEnv.update(elapsedTotal, clampedDelta, scrollProgress, reduced);
      guardianEnv.update(elapsedTotal, clampedDelta, reduced);

      renderer.render(scene, camera);
    };

    const tick = () => {
      if (isDisposed || document.hidden) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(tick);
      stepFrame(clock.getDelta());
    };

    const syncVisibility = () => {
      if (isDisposed) return;
      if (document.hidden) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (rafId === null) {
        clock.getDelta();
        rafId = requestAnimationFrame(tick);
      }
    };

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      setHasWebGL(false);
    };

    const handleContextRestored = () => {
      setHasWebGL(true);
      syncVisibility();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('click', handleClick);
    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', syncVisibility);
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    stepFrame(0.016);
    syncVisibility();

    return () => {
      isDisposed = true;
      document.body.style.cursor = '';
      worldInteraction.reset();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', syncVisibility);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      runtimeRef.current = null;
      sceneEnv.dispose();
      lighting.dispose();
      networkEnv.dispose();
      monitoringEnv.dispose();
      detectionEnv.dispose();
      investigationEnv.dispose();
      responseEnv.dispose();
      guardianEnv.dispose();
      scene.clear();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
      aria-hidden="true"
      style={{
        background: isDark
          ? 'radial-gradient(ellipse 88% 62% at 50% 34%, rgba(255, 54, 78, 0.16) 0%, rgba(56, 189, 248, 0.08) 40%, rgba(12, 16, 28, 0.94) 74%, #070a12 100%)'
          : 'radial-gradient(ellipse 85% 65% at 50% 38%, rgba(215, 37, 23, 0.045) 0%, rgba(244, 246, 250, 0.96) 54%, #e5e9f2 100%)',
      }}
    >
      {hasWebGL ? (
        <canvas ref={canvasRef} className="w-full h-full block" />
      ) : (
        <div
          className="w-full h-full opacity-25"
          style={{
            backgroundImage: isDark
              ? 'linear-gradient(rgba(255, 54, 78, 0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 54, 78, 0.16) 1px, transparent 1px)'
              : 'linear-gradient(rgba(215, 37, 23, 0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(215, 37, 23, 0.10) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      )}
    </div>
  );
};

export default PersistentWorld;
