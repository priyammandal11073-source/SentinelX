import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../../lib/gsap';
import { HERO_SCENE_MEDIA, STORYTELLING_SCENES } from './data/sceneConfig';

export type ScrimAlign = 'hero' | 'overview' | 'left' | 'right' | 'cta';

interface WorldStage {
  key: string;
  sectionId: string;
  videoSrc: string;
  posterSrc: string;
  alt: string;
  align: ScrimAlign;
  focalX: number;
  focalY: number;
  driftX: number;
  driftY: number;
}

interface ContinuousWorldBackdropProps {
  isDark: boolean;
}

const SCENE_DRIFTS: Array<[number, number]> = [
  [0.0, -0.014],   // 00 Hero
  [0.0, 0.012],    // 01 Platform Overview
  [0.01, -0.008],  // 02 Dashboard
  [-0.014, 0.004], // 03 Alerts
  [0.01, -0.006],  // 04 Incidents
  [-0.014, 0.003], // 05 Events
  [0.011, 0.009],  // 06 Endpoints
  [0.0, -0.012],   // 07 Log Sources
  [-0.01, -0.005], // 08 Threat Intel
  [0.009, 0.01],   // 09 Detection Rules
  [-0.012, 0.004], // 10 MITRE ATT&CK
  [0.013, -0.004], // 11 Playbooks
  [-0.008, 0.01],  // 12 Reports
  [0.01, -0.008],  // 13 Admin
  [-0.009, 0.007], // 14 UI Audit
  [0.007, -0.006], // 15 Settings
  [0.0, 0.009],    // 16 Final CTA (Skyline return)
];

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uMix;
  uniform float uTime;
  uniform float uViewportAspect;
  uniform float uMediaAspect;
  uniform float uIsDark;
  uniform float uReducedMotion;

  uniform vec2 uFocalA;
  uniform vec2 uFocalB;
  uniform vec2 uPanA;
  uniform vec2 uPanB;
  uniform float uZoomA;
  uniform float uZoomB;

  // Directional scrim weights: (hero, overview, left, right) + cta
  uniform vec4 uScrimWeights1;
  uniform float uScrimWeightCta;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Lightweight 2-octave noise (only evaluated during active scene morphs)
  float fbm2(vec2 p) {
    float v = 0.62 * vnoise(p);
    p = mat2(0.80, 0.60, -0.60, 0.80) * p * 2.02 + vec2(13.1, 7.4);
    v += 0.38 * vnoise(p);
    return v;
  }

  vec2 coverUv(vec2 uv, float viewAspect, float mediaAspect, vec2 focal) {
    vec2 scale = vec2(1.0);
    if (viewAspect > mediaAspect) {
      scale.y = mediaAspect / viewAspect;
    } else {
      scale.x = viewAspect / mediaAspect;
    }
    return (uv - focal) * scale + focal;
  }

  vec2 cameraUv(vec2 uv, float zoom, vec2 pan) {
    return (uv - 0.5) / zoom + 0.5 + pan;
  }

  // Optical grading calibrated to the strict SentinelX 6-color palette
  // Dark canvas: #0B090A (0.0431, 0.0353, 0.0392)
  // Light canvas: #FFF0DC (1.0000, 0.9412, 0.8627)
  vec3 gradeColor(vec3 col, float isDark) {
    vec3 darkCol = col * 0.92;
    darkCol = (darkCol - 0.5) * 1.06 + 0.5;
    float lumD = dot(darkCol, vec3(0.2126, 0.7152, 0.0722));
    darkCol = mix(vec3(lumD), darkCol, 1.10);

    // Crystal-clear sunlit daylight grade: warmer and brighter than Dark Mode
    // with zero milky cream wash or shadow flattening.
    vec3 lightCol = col * 1.14;
    lightCol = (lightCol - 0.5) * 1.07 + 0.5;
    float lumL = dot(lightCol, vec3(0.2126, 0.7152, 0.0722));
    lightCol = mix(vec3(lumL), lightCol, 1.10);

    vec3 darkCanvas = vec3(0.0431, 0.0353, 0.0392);
    vec3 finalDark = mix(darkCanvas, clamp(darkCol, 0.0, 1.0), 0.95);
    vec3 finalLight = clamp(lightCol, 0.0, 1.0);

    return mix(finalLight, finalDark, isDark);
  }

  void main() {
    float t = clamp(uMix, 0.0, 1.0);
    vec3 blended;

    // Fast path at rest: 1 single texture fetch, zero noise ALU
    if (t < 0.0005) {
      vec2 uvA = cameraUv(coverUv(vUv, uViewportAspect, uMediaAspect, uFocalA), uZoomA, uPanA);
      blended = texture2D(uTexA, clamp(uvA, 0.001, 0.999)).rgb;
    } else if (t > 0.9995) {
      vec2 uvB = cameraUv(coverUv(vUv, uViewportAspect, uMediaAspect, uFocalB), uZoomB, uPanB);
      blended = texture2D(uTexB, clamp(uvB, 0.001, 0.999)).rgb;
    } else {
      float bell = sin(3.14159265 * t);
      vec2 noiseCoord = vec2(vUv.x * uViewportAspect, vUv.y) * 1.55;
      float n1 = fbm2(noiseCoord + vec2(0.0, uTime * 0.02));
      vec2 flow = vec2(n1 - 0.5, (0.5 - n1) * 0.65 - 0.18);

      float warpStrength = mix(0.028, 0.0, uReducedMotion);
      vec2 uvA = cameraUv(coverUv(vUv, uViewportAspect, uMediaAspect, uFocalA), uZoomA, uPanA)
        + flow * (t * warpStrength);
      vec2 uvB = cameraUv(coverUv(vUv, uViewportAspect, uMediaAspect, uFocalB), uZoomB, uPanB)
        - flow * ((1.0 - t) * warpStrength);

      vec3 colA = texture2D(uTexA, clamp(uvA, 0.001, 0.999)).rgb;
      vec3 colB = texture2D(uTexB, clamp(uvB, 0.001, 0.999)).rgb;

      float spatialField = (n1 - 0.5) * 0.40 + (0.5 - vUv.y) * 0.20;
      float organicMask = smoothstep(-0.28, 0.28, (t - 0.5) * 1.52 + spatialField);
      float morphMask = mix(t, organicMask, mix(0.75, 0.25, uReducedMotion));

      blended = mix(colA, colB, morphMask);

      // Subtle Dark Burgundy (#2B090E) mist veil at mid-morph in Dark Mode only
      vec3 mistColor = vec3(0.1686, 0.0353, 0.0549);
      blended = mix(blended, mistColor, bell * 0.06 * uIsDark);
    }

    vec3 graded = gradeColor(blended, uIsDark);

    // Smoothly morphing directional readability scrims
    // Dark Mode: Obsidian (#0B090A) behind Warm Ivory (#FFF0DC) text.
    // Light Mode: Tightly localized Warm Ivory (#FFF0DC) lift strictly behind dark (#0B090A) text columns,
    // keeping top/bottom/opposite artwork edges clear with zero full-screen haze.
    vec3 darkScrimCol = vec3(0.0431, 0.0353, 0.0392);
    vec3 lightScrimCol = vec3(1.0, 0.9412, 0.8627);
    vec3 scrimCol = mix(lightScrimCol, darkScrimCol, uIsDark);

    // Wide, balanced directional readability scrims shared across Light Mode (#FFF0DC) and Dark Mode (#0B090A)
    float sHero = 0.95 * smoothstep(0.90, 0.46, vUv.x) * smoothstep(0.96, 0.56, vUv.y);
    float sOverview = 0.94 * smoothstep(0.28, 0.68, vUv.y);
    float sLeft = mix(0.94, 0.0, smoothstep(0.46, 0.70, vUv.x));
    float sRight = mix(0.94, 0.0, smoothstep(0.46, 0.70, 1.0 - vUv.x));
    float dCta = length((vUv - vec2(0.5, 0.58)) * vec2(1.0, 0.92));
    float sCta = mix(0.95, 0.0, smoothstep(0.40, 0.80, dCta));

    float scrimAlpha =
      sHero * uScrimWeights1.x +
      sOverview * uScrimWeights1.y +
      sLeft * uScrimWeights1.z +
      sRight * uScrimWeights1.w +
      sCta * uScrimWeightCta;

    vec3 finalRgb = mix(graded, scrimCol, clamp(scrimAlpha, 0.0, 0.96));
    gl_FragColor = vec4(finalRgb, 1.0);
  }
`;

function cosineEase(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
}

/**
 * Single full-viewport WebGL GLSL organic morph canvas behind the entire landing page.
 *
 * Performance architecture:
 * - Capped DPR (<= 1.25) to cut GPU fragment load 60-75% on HiDPI displays.
 * - Off-main-thread async image decoding (`img.decode()`) + `renderer.initTexture()`
 *   with `generateMipmaps = false` to eliminate scroll-time texture upload hitches.
 * - Debounced idle video handoff so 4K MP4 decoding never contends with active scrolling.
 * - Dirty-frame rendering: skips redundant WebGL draws when scroll, theme, and video are idle.
 * - Zero per-frame heap allocations or DOM layout reads inside the ticker loop.
 */
export const ContinuousWorldBackdrop: React.FC<ContinuousWorldBackdropProps> = React.memo(({ isDark }) => {
  const stages = useMemo<WorldStage[]>(() => {
    return [
      {
        key: 'stage-hero',
        sectionId: 'hero',
        videoSrc: HERO_SCENE_MEDIA.videoSrc,
        posterSrc: HERO_SCENE_MEDIA.posterSrc,
        alt: HERO_SCENE_MEDIA.alt,
        align: 'hero',
        focalX: 0.56,
        focalY: 0.58,
        driftX: SCENE_DRIFTS[0][0],
        driftY: SCENE_DRIFTS[0][1],
      },
      {
        key: 'stage-overview',
        sectionId: 'platform-intro',
        videoSrc: '/scenes/scene-00-platform-overview.mp4',
        posterSrc: '/scenes/scene-00-platform-overview.webp',
        alt: 'Flat 2D vector cutaway of the multi-level SentinelX Security Operations headquarters atrium',
        align: 'overview',
        focalX: 0.5,
        focalY: 0.5,
        driftX: SCENE_DRIFTS[1][0],
        driftY: SCENE_DRIFTS[1][1],
      },
      ...STORYTELLING_SCENES.map((scene, idx) => {
        const drift = SCENE_DRIFTS[idx + 2] ?? [0, 0];
        return {
          key: `stage-${scene.id}`,
          sectionId: scene.id,
          videoSrc: scene.videoSrc,
          posterSrc: scene.posterSrc,
          alt: scene.illustrationAlt,
          align: scene.align as ScrimAlign,
          focalX: 0.5,
          focalY: 0.5,
          driftX: drift[0],
          driftY: drift[1],
        };
      }),
      {
        key: 'stage-final-cta',
        sectionId: 'final-cta',
        videoSrc: HERO_SCENE_MEDIA.videoSrc,
        posterSrc: HERO_SCENE_MEDIA.posterSrc,
        alt: 'SentinelX unified cybersecurity operations skyline finale',
        align: 'cta',
        focalX: 0.5,
        focalY: 0.5,
        driftX: SCENE_DRIFTS[16][0],
        driftY: SCENE_DRIFTS[16][1],
      },
    ];
  }, []);

  const mountRef = useRef<HTMLDivElement>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
        depth: false,
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const getRestDpr = () => Math.min(window.devicePixelRatio || 1, 1.25);
    const getScrollDpr = () => Math.min(window.devicePixelRatio || 1, 1.0);
    let currentDpr = getRestDpr();
    let dprRestoreTimer: number | null = null;
    let cachedWidth = window.innerWidth;
    let cachedHeight = Math.max(1, window.innerHeight);
    let cachedIsCompact = cachedWidth < 768;

    const setCanvasDpr = (nextDpr: number) => {
      if (Math.abs(nextDpr - currentDpr) < 0.01) return;
      currentDpr = nextDpr;
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(cachedWidth, cachedHeight, false);
      needsRender = true;
    };

    renderer.setPixelRatio(currentDpr);
    renderer.setSize(cachedWidth, cachedHeight, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => {
      if (disposed) return;
      setWebglFailed(false);
      needsRender = true;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const fallbackTex = new THREE.DataTexture(new Uint8Array([11, 9, 10, 255]), 1, 1);
    fallbackTex.needsUpdate = true;

    const uniforms = {
      uTexA: { value: fallbackTex as THREE.Texture },
      uTexB: { value: fallbackTex as THREE.Texture },
      uMix: { value: 0.0 },
      uTime: { value: 0.0 },
      uViewportAspect: { value: cachedWidth / cachedHeight },
      uMediaAspect: { value: 16 / 9 },
      uIsDark: { value: isDarkRef.current ? 1.0 : 0.0 },
      uReducedMotion: { value: prefersReducedMotion() ? 1.0 : 0.0 },
      uFocalA: { value: new THREE.Vector2(stages[0].focalX, stages[0].focalY) },
      uFocalB: { value: new THREE.Vector2(stages[1].focalX, stages[1].focalY) },
      uPanA: { value: new THREE.Vector2(0, 0) },
      uPanB: { value: new THREE.Vector2(0, 0) },
      uZoomA: { value: 1.02 },
      uZoomB: { value: 1.02 },
      uScrimWeights1: { value: new THREE.Vector4(1, 0, 0, 0) },
      uScrimWeightCta: { value: 0.0 },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthWrite: false,
      depthTest: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    scene.add(quad);

    const posterTextures = new Map<number, THREE.Texture>();
    const loadingIndices = new Set<number>();
    let needsRender = true;

    // Async off-main-thread WebP decode + eager GPU upload without mipmap overhead
    const ensurePosterLoaded = (idx: number) => {
      if (idx < 0 || idx >= stages.length) return;
      if (posterTextures.has(idx) || loadingIndices.has(idx)) return;
      loadingIndices.add(idx);

      const img = new Image();
      img.decoding = 'async';
      img.crossOrigin = 'anonymous';
      img.src = stages[idx].posterSrc;

      const finalizeTexture = () => {
        if (disposed) return;
        loadingIndices.delete(idx);
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.NoColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        renderer.initTexture(tex);
        posterTextures.set(idx, tex);
        needsRender = true;
        if (idx === 0) {
          setCanvasReady(true);
        }
      };

      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(finalizeTexture)
          .catch(() => {
            loadingIndices.delete(idx);
          });
      } else {
        img.onload = finalizeTexture;
        img.onerror = () => {
          loadingIndices.delete(idx);
        };
      }
    };

    const evictFarPosters = (centerIdx: number) => {
      for (const [idx, tex] of posterTextures.entries()) {
        if (Math.abs(idx - centerIdx) > 8 && idx !== 0) {
          tex.dispose();
          posterTextures.delete(idx);
        }
      }
    };

    const activeVideo = document.createElement('video');
    activeVideo.loop = true;
    activeVideo.muted = true;
    activeVideo.playsInline = true;
    activeVideo.preload = 'metadata';
    activeVideo.crossOrigin = 'anonymous';

    const videoTex = new THREE.VideoTexture(activeVideo);
    videoTex.colorSpace = THREE.NoColorSpace;
    videoTex.minFilter = THREE.LinearFilter;
    videoTex.magFilter = THREE.LinearFilter;
    videoTex.generateMipmaps = false;

    let activeVideoIdx = -1;
    let pendingVideoIdx = -1;
    let activeVideoReady = false;
    let lastVideoTime = -1;
    let videoSwitchTimer: number | null = null;

    const onVideoCanPlay = () => {
      if (disposed) return;
      activeVideoReady = true;
      needsRender = true;
      if (!prefersReducedMotion() && !document.hidden) {
        const p = activeVideo.play();
        if (p !== undefined) p.catch(() => {});
      }
    };
    activeVideo.addEventListener('canplay', onVideoCanPlay);

    const commitVideoSwitch = (idx: number) => {
      if (disposed || prefersReducedMotion()) return;
      if (idx === activeVideoIdx || idx < 0 || idx >= stages.length) return;
      activeVideoIdx = idx;
      activeVideoReady = false;
      lastVideoTime = -1;
      activeVideo.pause();
      activeVideo.src = stages[idx].videoSrc;
      activeVideo.load();
    };

    const scheduleVideoSwitch = (idx: number) => {
      if (prefersReducedMotion() || idx === activeVideoIdx || idx === pendingVideoIdx) return;
      pendingVideoIdx = idx;
      if (videoSwitchTimer !== null) {
        window.clearTimeout(videoSwitchTimer);
      }
      // Wait for scroll momentum to settle before starting 4K MP4 decode
      videoSwitchTimer = window.setTimeout(() => {
        videoSwitchTimer = null;
        commitVideoSwitch(idx);
      }, 220);
    };

    ensurePosterLoaded(0);
    ensurePosterLoaded(1);
    ensurePosterLoaded(2);
    ensurePosterLoaded(3);
    commitVideoSwitch(0);

    let sectionCenters: number[] = [];
    let idlePreloadHandle: number | null = null;
    const cancelIdlePreload = () => {
      if (idlePreloadHandle === null) return;
      if (typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idlePreloadHandle);
      } else {
        window.clearTimeout(idlePreloadHandle);
      }
      idlePreloadHandle = null;
    };

    const scheduleIdlePreload = (centerIdx: number) => {
      cancelIdlePreload();
      const run = () => {
        idlePreloadHandle = null;
        if (disposed) return;
        for (let offset = -2; offset <= 4; offset++) {
          if (offset === 0 || offset === 1) continue;
          ensurePosterLoaded(centerIdx + offset);
        }
        evictFarPosters(centerIdx);
      };
      if (typeof window.requestIdleCallback === 'function') {
        idlePreloadHandle = window.requestIdleCallback(run, { timeout: 600 });
      } else {
        idlePreloadHandle = window.setTimeout(run, 140);
      }
    };

    const measureSections = () => {
      const currentScroll = window.scrollY;
      sectionCenters = stages.map((stage) => {
        const el = document.getElementById(stage.sectionId);
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        return currentScroll + rect.top + rect.height * 0.5;
      });
      needsRender = true;
    };

    measureSections();

    const computeTargetWorldPos = (): number => {
      if (sectionCenters.length !== stages.length) return 0;
      const scrollTop = window.scrollY;
      const viewY = scrollTop + cachedHeight * 0.5;
      const lastIdx = stages.length - 1;

      if (viewY <= sectionCenters[0]) return 0;
      if (viewY >= sectionCenters[lastIdx]) return lastIdx;

      for (let i = 0; i < lastIdx; i++) {
        if (viewY >= sectionCenters[i] && viewY <= sectionCenters[i + 1]) {
          const span = Math.max(1, sectionCenters[i + 1] - sectionCenters[i]);
          return i + (viewY - sectionCenters[i]) / span;
        }
      }
      return 0;
    };

    let smoothWorldPos = computeTargetWorldPos();
    let lastRenderedPos = -999;
    let smoothIsDark = isDarkRef.current ? 1.0 : 0.0;
    let lastRenderedDark = -1;
    let lastPreloadCenter = 0;

    // Pre-allocated scrim weights object (zero per-frame allocations)
    const scrimWeights: Record<ScrimAlign, number> = {
      hero: 1,
      overview: 0,
      left: 0,
      right: 0,
      cta: 0,
    };

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      uniforms.uReducedMotion.value = e.matches ? 1.0 : 0.0;
      needsRender = true;
      if (e.matches) {
        activeVideo.pause();
      } else if (activeVideoReady && !document.hidden) {
        activeVideo.play().catch(() => {});
      }
    };
    mq?.addEventListener('change', onReducedMotionChange);

    const onVisibilityChange = () => {
      if (document.hidden) {
        activeVideo.pause();
      } else {
        needsRender = true;
        if (!prefersReducedMotion() && activeVideoReady) {
          activeVideo.play().catch(() => {});
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const onResize = () => {
      cachedWidth = window.innerWidth;
      cachedHeight = Math.max(1, window.innerHeight);
      cachedIsCompact = cachedWidth < 768;
      currentDpr = getRestDpr();
      renderer.setPixelRatio(currentDpr);
      renderer.setSize(cachedWidth, cachedHeight, false);
      uniforms.uViewportAspect.value = cachedWidth / cachedHeight;
      measureSections();
    };
    window.addEventListener('resize', onResize, { passive: true });

    const refreshListener = () => measureSections();
    ScrollTrigger.addEventListener('refresh', refreshListener);

    const settleTimer = window.setTimeout(() => {
      measureSections();
      smoothWorldPos = computeTargetWorldPos();
      needsRender = true;
    }, 240);

    gsap.ticker.lagSmoothing(500, 33);

    const tick = (time: number, deltaTimeMs: number) => {
      if (document.hidden || disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, deltaTimeMs / 1000));
      const targetPos = computeTargetWorldPos();
      const reduced = uniforms.uReducedMotion.value > 0.5;

      // Smoothly damp WebGL world morph over native hardware-compositor scrolling
      const damp = reduced ? 1.0 : 1.0 - Math.exp(-13.0 * dt);
      const posDelta = targetPos - smoothWorldPos;

      if (Math.abs(posDelta) < 0.00015) {
        smoothWorldPos = targetPos;
      } else {
        smoothWorldPos += posDelta * damp;
      }

      const targetDark = isDarkRef.current ? 1.0 : 0.0;
      const darkDelta = targetDark - smoothIsDark;
      if (Math.abs(darkDelta) < 0.0005) {
        smoothIsDark = targetDark;
      } else {
        smoothIsDark += darkDelta * (1.0 - Math.exp(-9.0 * dt));
      }

      const posChanged = Math.abs(smoothWorldPos - lastRenderedPos) > 0.0001;
      const darkChanged = Math.abs(smoothIsDark - lastRenderedDark) > 0.0004;

      // Dynamically drop WebGL DPR to 1.0 during active scroll and restore 1.25 at rest
      if (posChanged) {
        if (dprRestoreTimer !== null) {
          window.clearTimeout(dprRestoreTimer);
          dprRestoreTimer = null;
        }
        setCanvasDpr(getScrollDpr());
        if (!activeVideo.paused) {
          activeVideo.pause();
        }
        if (videoSwitchTimer !== null) {
          window.clearTimeout(videoSwitchTimer);
          videoSwitchTimer = null;
          pendingVideoIdx = -1;
        }
      } else if (dprRestoreTimer === null && currentDpr < getRestDpr() - 0.01) {
        dprRestoreTimer = window.setTimeout(() => {
          dprRestoreTimer = null;
          if (!disposed) setCanvasDpr(getRestDpr());
        }, 240);
      }

      const lastIdx = stages.length - 1;
      const clampedPos = Math.max(0, Math.min(lastIdx, smoothWorldPos));
      const baseIdx = Math.min(lastIdx, Math.floor(clampedPos));
      const nextIdx = Math.min(lastIdx, baseIdx + 1);
      const rawT = clampedPos - baseIdx;
      const normalized = (rawT - 0.06) / 0.88;
      const t = baseIdx < lastIdx ? cosineEase(normalized) : 0.0;

      if (baseIdx !== lastPreloadCenter) {
        lastPreloadCenter = baseIdx;
        ensurePosterLoaded(baseIdx);
        ensurePosterLoaded(nextIdx);
        scheduleIdlePreload(baseIdx);
      }

      const isSettled = !posChanged && (t < 0.05 || t > 0.95);
      const dominantIdx = t < 0.5 ? baseIdx : nextIdx;

      if (!reduced && isSettled) {
        if (activeVideoIdx === dominantIdx && activeVideoReady && activeVideo.paused && !document.hidden) {
          activeVideo.play().catch(() => {});
        } else {
          scheduleVideoSwitch(dominantIdx);
        }
      }

      const useLiveVideoForA =
        !reduced &&
        !posChanged &&
        activeVideoIdx === baseIdx &&
        activeVideoReady &&
        activeVideo.readyState >= 2 &&
        t < 0.08;

      const useLiveVideoForB =
        !reduced &&
        !posChanged &&
        activeVideoIdx === nextIdx &&
        activeVideoReady &&
        activeVideo.readyState >= 2 &&
        t > 0.92;

      const videoActive = useLiveVideoForA || useLiveVideoForB;
      let videoFrameAdvanced = false;
      if (videoActive && activeVideo.currentTime !== lastVideoTime) {
        lastVideoTime = activeVideo.currentTime;
        videoTex.needsUpdate = true;
        videoFrameAdvanced = true;
      }

      // Skip GPU render completely when idle (saves GPU & prevents UI contention)
      if (!needsRender && !posChanged && !darkChanged && !videoFrameAdvanced) {
        return;
      }

      needsRender = false;
      lastRenderedPos = smoothWorldPos;
      lastRenderedDark = smoothIsDark;

      uniforms.uIsDark.value = smoothIsDark;
      uniforms.uTime.value = time;

      const texA = useLiveVideoForA
        ? videoTex
        : posterTextures.get(baseIdx) ?? fallbackTex;
      const texB = useLiveVideoForB
        ? videoTex
        : posterTextures.get(nextIdx) ?? texA;

      uniforms.uTexA.value = texA;
      uniforms.uTexB.value = texB;
      uniforms.uMix.value = t;

      const stageA = stages[baseIdx];
      const stageB = stages[nextIdx];
      uniforms.uFocalA.value.set(stageA.focalX, stageA.focalY);
      uniforms.uFocalB.value.set(stageB.focalX, stageB.focalY);

      if (reduced) {
        uniforms.uZoomA.value = 1.0;
        uniforms.uZoomB.value = 1.0;
        uniforms.uPanA.value.set(0, 0);
        uniforms.uPanB.value.set(0, 0);
      } else {
        const zoomSpan = cachedIsCompact ? 0.028 : 0.048;
        const driftScale = cachedIsCompact ? 0.5 : 1.0;

        uniforms.uZoomA.value = 1.02 + t * zoomSpan;
        uniforms.uZoomB.value = 1.02 + (1.0 - t) * zoomSpan;
        uniforms.uPanA.value.set(stageA.driftX * t * driftScale, stageA.driftY * t * driftScale);
        uniforms.uPanB.value.set(
          -stageB.driftX * (1.0 - t) * driftScale,
          -stageB.driftY * (1.0 - t) * driftScale
        );
      }

      scrimWeights.hero = 0;
      scrimWeights.overview = 0;
      scrimWeights.left = 0;
      scrimWeights.right = 0;
      scrimWeights.cta = 0;

      if (stageA.align === stageB.align || baseIdx === nextIdx) {
        scrimWeights[stageA.align] = 1;
      } else {
        scrimWeights[stageA.align] = 1 - t;
        scrimWeights[stageB.align] = t;
      }
      uniforms.uScrimWeights1.value.set(
        scrimWeights.hero,
        scrimWeights.overview,
        scrimWeights.left,
        scrimWeights.right
      );
      uniforms.uScrimWeightCta.value = scrimWeights.cta;

      renderer.render(scene, camera);
    };

    gsap.ticker.add(tick);

    return () => {
      disposed = true;
      window.clearTimeout(settleTimer);
      cancelIdlePreload();
      if (dprRestoreTimer !== null) {
        window.clearTimeout(dprRestoreTimer);
      }
      if (videoSwitchTimer !== null) {
        window.clearTimeout(videoSwitchTimer);
      }
      gsap.ticker.remove(tick);
      ScrollTrigger.removeEventListener('refresh', refreshListener);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mq?.removeEventListener('change', onReducedMotionChange);
      activeVideo.removeEventListener('canplay', onVideoCanPlay);
      activeVideo.pause();
      activeVideo.removeAttribute('src');
      activeVideo.load();
      videoTex.dispose();
      fallbackTex.dispose();
      for (const tex of posterTextures.values()) {
        tex.dispose();
      }
      posterTextures.clear();
      quad.geometry.dispose();
      material.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [stages]);

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-0 h-[100dvh] w-full overflow-hidden select-none ${
        isDark ? 'bg-[#0B090A]' : 'bg-[#FFF0DC]'
      }`}
      aria-hidden="true"
    >
      {(!canvasReady || webglFailed) && (
        <img
          src={HERO_SCENE_MEDIA.posterSrc}
          alt={HERO_SCENE_MEDIA.alt}
          {...({ fetchpriority: 'high' } as React.ImgHTMLAttributes<HTMLImageElement>)}
          className={`absolute inset-0 h-full w-full object-cover ${HERO_SCENE_MEDIA.objectPosition} ${
            isDark ? 'opacity-90' : 'opacity-70'
          }`}
        />
      )}

      {/* Single Full-Viewport WebGL GLSL Organic Morph Canvas */}
      <div
        ref={mountRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${
          canvasReady && !webglFailed ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
});
ContinuousWorldBackdrop.displayName = 'ContinuousWorldBackdrop';
