import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { useTheme } from '../../context/ThemeContext';
import { useReducedMotionPreference } from '../../lib/motion';

export interface SocAmbientBackdropProps {
  scrollProgress?: number; // 0.0 to 1.0 from dashboard scroll controller
  scrollY?: number; // pixel scroll offset
  coreX?: number;
  coreY?: number;
  coreZ?: number;
  coreScale?: number;
}

export const SocAmbientBackdrop: React.FC<SocAmbientBackdropProps> = ({
  scrollProgress = 0,
  scrollY = 0,
  coreX,
  coreY,
  coreZ = -5,
  coreScale = 1.0,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const isReduced = useReducedMotionPreference();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasWebGL, setHasWebGL] = useState<boolean>(true);

  // Store mutable scroll coordinates for high-performance 60fps render loop
  const scrollRef = useRef<{ progress: number; y: number }>({ progress: scrollProgress, y: scrollY });
  useEffect(() => {
    scrollRef.current = { progress: scrollProgress, y: scrollY };
  }, [scrollProgress, scrollY]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animId: number;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      console.warn('[SocAmbientBackdrop] WebGL context lost; switching to SVG fallback');
      setHasWebGL(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);

    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      const gl = renderer.getContext();
      if (!gl || gl.isContextLost()) {
        console.warn('[SocAmbientBackdrop] WebGL context is lost on creation; switching to SVG fallback');
        setHasWebGL(false);
        return;
      }
    } catch (e) {
      console.warn('[SocAmbientBackdrop] WebGL initialization failed; switching to SVG fallback:', e);
      setHasWebGL(false);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || (window.innerHeight - 56);
    const isMobile = width < 768;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2.0);

    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 75);

    // ==========================================
    // 1. Color Palette Configuration
    // ==========================================
    const colors = {
      primary: new THREE.Color(isDark ? 0xf04444 : 0xe52d20),
      accent: new THREE.Color(isDark ? 0xff762e : 0xe52d20),
      neutral: new THREE.Color(isDark ? 0xffffff : 0x20232b),
      charcoal: new THREE.Color(0x20232b),
      grid: new THREE.Color(isDark ? 0x292e3a : 0xe4e2dc),
    };

    // ==========================================
    // 2. Detection Core Wireframe Sphere Group
    // ==========================================
    const coreGroup = new THREE.Group();
    coreGroup.name = 'SocDetectionCore';

    // Positioned in upper-center-right behind the header & Active Incidents / Endpoints KPI cards
    const baseCoreX = coreX !== undefined ? coreX : (isMobile ? 0 : 23);
    const baseCoreY = coreY !== undefined ? coreY : (isMobile ? 12 : 10);
    const baseCoreZ = coreZ !== undefined ? coreZ : -5;
    coreGroup.position.set(baseCoreX, baseCoreY, baseCoreZ);
    coreGroup.scale.setScalar(coreScale);
    scene.add(coreGroup);

    // 2A. Inner Radiant Nucleus
    const nucleusGeo = new THREE.IcosahedronGeometry(4.4, 1);
    const nucleusMat = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: isDark ? 0.45 : 0.28,
      wireframe: true,
    });
    const nucleus = new THREE.Mesh(nucleusGeo, nucleusMat);
    coreGroup.add(nucleus);

    // Inner Glowing Core Solid Bulb
    const bulbGeo = new THREE.SphereGeometry(2.4, 16, 16);
    const bulbMat = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: isDark ? 0.85 : 0.35,
    });
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    coreGroup.add(bulb);

    // 2B. Outer Geodesic Sphere with Wireframe Arcs
    const sphereGeo = new THREE.IcosahedronGeometry(11.8, 2);
    const sphereMat = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: isDark ? 0.45 : 0.30,
      wireframe: true,
    });
    const sphere = new THREE.Mesh(sphereGeo, sphereMat);
    coreGroup.add(sphere);

    // 2C. Glowing Vertex Node Points on Geodesic Intersections
    const pointsMat = new THREE.PointsMaterial({
      color: isDark ? colors.primary : colors.primary,
      size: isDark ? 1.2 : 0.85,
      transparent: true,
      opacity: isDark ? 0.90 : 0.65,
    });
    const vertexPoints = new THREE.Points(sphereGeo, pointsMat);
    coreGroup.add(vertexPoints);

    // 2D. Concentric Orbital / Gyroscope Latitude & Longitude Rings
    const ringMatPrimary = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: isDark ? 0.55 : 0.32,
    });
    const ringMatAccent = new THREE.MeshBasicMaterial({
      color: isDark ? colors.accent : colors.charcoal,
      transparent: true,
      opacity: isDark ? 0.45 : 0.18,
    });

    // Equatorial Ring
    const ring1Geo = new THREE.TorusGeometry(13.8, 0.09, 8, 80);
    const ring1 = new THREE.Mesh(ring1Geo, ringMatPrimary);
    ring1.rotation.x = Math.PI / 2;
    coreGroup.add(ring1);

    // Tilted Polar Ring A
    const ring2Geo = new THREE.TorusGeometry(14.6, 0.08, 8, 80);
    const ring2 = new THREE.Mesh(ring2Geo, ringMatAccent);
    ring2.rotation.x = Math.PI / 3;
    ring2.rotation.y = Math.PI / 6;
    coreGroup.add(ring2);

    // Tilted Polar Ring B
    const ring3Geo = new THREE.TorusGeometry(13.0, 0.07, 8, 80);
    const ring3 = new THREE.Mesh(ring3Geo, ringMatPrimary);
    ring3.rotation.x = -Math.PI / 4;
    ring3.rotation.z = Math.PI / 5;
    coreGroup.add(ring3);

    // ==========================================
    // 3. Constellation Network & Telemetry Filaments
    // ==========================================
    const networkGroup = new THREE.Group();
    networkGroup.name = 'SocConstellationNetwork';
    scene.add(networkGroup);

    const nodeCount = 38;
    const nodePositions: THREE.Vector3[] = [];

    for (let i = 0; i < nodeCount; i++) {
      const pos = new THREE.Vector3(
        (Math.random() - 0.45) * 85,
        (Math.random() - 0.45) * 55,
        (Math.random() - 0.5) * 30 - 15
      );
      nodePositions.push(pos);
    }

    // Network Points Geometry
    const netPointsGeo = new THREE.BufferGeometry().setFromPoints(nodePositions);
    const netPointsMat = new THREE.PointsMaterial({
      color: colors.primary,
      size: isDark ? 1.0 : 0.75,
      transparent: true,
      opacity: isDark ? 0.80 : 0.60,
    });
    const netPointsMesh = new THREE.Points(netPointsGeo, netPointsMat);
    networkGroup.add(netPointsMesh);

    // Interconnecting Network Filaments (Lines)
    const lineIndices: number[] = [];
    for (let i = 0; i < nodeCount; i++) {
      for (let j = i + 1; j < nodeCount; j++) {
        const dist = nodePositions[i].distanceTo(nodePositions[j]);
        if (dist < 26) {
          lineIndices.push(i, j);
        }
      }
    }

    const netLinesGeo = new THREE.BufferGeometry().setFromPoints(nodePositions);
    netLinesGeo.setIndex(lineIndices);
    const netLinesMat = new THREE.LineBasicMaterial({
      color: isDark ? colors.primary : colors.primary,
      transparent: true,
      opacity: isDark ? 0.28 : 0.16,
    });
    const netLinesMesh = new THREE.LineSegments(netLinesGeo, netLinesMat);
    networkGroup.add(netLinesMesh);

    // ==========================================
    // 4. Drifting Telemetry Particles
    // ==========================================
    const particleCount = 60;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePositions[i] = (Math.random() - 0.5) * 90;
      particlePositions[i + 1] = (Math.random() - 0.5) * 60;
      particlePositions[i + 2] = (Math.random() - 0.5) * 35;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: isDark ? 0xffffff : colors.primary,
      size: isDark ? 0.7 : 0.5,
      transparent: true,
      opacity: isDark ? 0.35 : 0.20,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // ==========================================
    // 5. Continuous 60fps Render & Scroll Loop
    // ==========================================
    let clock = new THREE.Clock();
    let idleRotY = 0;

    const render = () => {
      animId = requestAnimationFrame(render);
      const delta = clock.getDelta();
      const p = isReduced ? 0 : scrollRef.current.progress;
      const sY = isReduced ? 0 : scrollRef.current.y;

      if (!isReduced) {
        // Idle continuous axial drift
        idleRotY += delta * 0.18;

        // Scroll-driven Detection Core rotation
        coreGroup.rotation.y = idleRotY + sY * 0.0025 + p * Math.PI * 0.8;
        coreGroup.rotation.z = -0.15 + (sY * 0.12 * Math.PI) / 180;
        coreGroup.rotation.x = 0.22 + (sY * 0.08 * Math.PI) / 180;

        // Multi-Layer Parallax:
        // Layer 2: Wireframe Detection Core Sphere (y = -scrollY * 0.35 in world scale, scale = 1 + scrollYProgress * 0.18)
        coreGroup.position.y = baseCoreY - sY * 0.028;
        const scaleFactor = coreScale * (1 + p * 0.18);
        coreGroup.scale.setScalar(scaleFactor);

        // Individual orbital ring counter-rotations
        ring1.rotation.z += delta * 0.15;
        ring2.rotation.z -= delta * 0.12;
        ring3.rotation.x += delta * 0.10;

        // Pulsing nucleus breathe
        const pulse = 1 + Math.sin(clock.getElapsedTime() * 2.5) * 0.06;
        nucleus.scale.setScalar(pulse);

        // Layer 3: Foreground constellation nodes & telemetry lines (y = -scrollY * 0.55 in world scale)
        networkGroup.position.y = -sY * 0.045;
        particles.position.y = -sY * 0.065;

        // Drifting telemetry particles
        const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 1; i < arr.length; i += 3) {
          arr[i] -= delta * 0.8;
          if (arr[i] < -35) arr[i] = 35;
        }
        posAttr.needsUpdate = true;
      }

      renderer?.render(scene, camera);
    };

    render();

    // Resize Handler
    const handleResize = () => {
      if (!container || !renderer) return;
      const newW = container.clientWidth || window.innerWidth;
      const newH = container.clientHeight || (window.innerHeight - 56);
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
      const mobile = newW < 768;
      coreGroup.position.x = coreX !== undefined ? coreX : (mobile ? 0 : 23);
      coreGroup.position.y = coreY !== undefined ? coreY : (mobile ? 12 : 10);
      coreGroup.position.z = baseCoreZ;
    };

    window.addEventListener('resize', handleResize);

    // Cleanup on unmount
    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);

      // Dispose Three.js objects
      nucleusGeo.dispose();
      nucleusMat.dispose();
      bulbGeo.dispose();
      bulbMat.dispose();
      sphereGeo.dispose();
      sphereMat.dispose();
      pointsMat.dispose();
      ring1Geo.dispose();
      ring2Geo.dispose();
      ring3Geo.dispose();
      ringMatPrimary.dispose();
      ringMatAccent.dispose();
      netPointsGeo.dispose();
      netPointsMat.dispose();
      netLinesGeo.dispose();
      netLinesMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();

      renderer?.dispose();
    };
  }, [isDark, isReduced, theme]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none select-none sticky top-0 h-[calc(100vh-3.5rem)] w-full -mb-[calc(100vh-3.5rem)] overflow-hidden z-0"
    >
      {/* Layer 1: Atmospheric Radial Bloom with Parallax y = -scrollY * 0.15 */}
      <div
        className="absolute top-0 right-0 w-[650px] sm:w-[850px] h-[550px] sm:h-[650px] rounded-full pointer-events-none transition-opacity duration-300"
        style={{
          transform: `translate3d(0, ${-scrollY * 0.15}px, 0)`,
          background: isDark
            ? 'radial-gradient(circle at 70% 30%, rgba(121, 11, 19, 0.22) 0%, rgba(121, 11, 19, 0.08) 35%, rgba(11, 9, 10, 0) 70%)'
            : 'radial-gradient(circle at 70% 30%, rgba(121, 11, 19, 0.10) 0%, rgba(255, 240, 220, 0.04) 35%, rgba(255, 240, 220, 0) 70%)',
        }}
      />

      {/* Layer 2 & 3: Real-time GPU WebGL 3D Canvas OR High-Fidelity SVG Fallback */}
      {hasWebGL ? (
        <canvas
          ref={canvasRef}
          key={`soc-webgl-canvas-${theme}`}
          className="w-full h-full block relative z-0 pointer-events-none"
          style={{ background: 'transparent' }}
        />
      ) : (
        <div
          className="w-full h-full relative z-0 pointer-events-none overflow-hidden"
          style={{ transform: `translate3d(0, ${-scrollY * 0.28}px, 0)` }}
        >
          {/* Upper-Right Responsive Detection Core SVG Hologram */}
          <svg
            className="absolute -top-10 -right-10 sm:right-6 sm:top-2 w-[340px] sm:w-[480px] h-[340px] sm:h-[480px] opacity-75 dark:opacity-90 pointer-events-none"
            viewBox="0 0 500 500"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <radialGradient id="soc-nucleus-radial" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={isDark ? '#790B13' : '#790B13'} stopOpacity="0.8" />
                <stop offset="60%" stopColor={isDark ? '#790B13' : '#790B13'} stopOpacity="0.3" />
                <stop offset="100%" stopColor={isDark ? '#790B13' : '#790B13'} stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Radiant Central Nucleus */}
            <circle cx="250" cy="250" r="48" fill="url(#soc-nucleus-radial)" className="animate-pulse" />

            {/* Outer Geodesic Wireframe Ring Circles */}
            <circle
              cx="250"
              cy="250"
              r="140"
              stroke={isDark ? '#790B13' : '#790B13'}
              strokeWidth="1.2"
              strokeDasharray="4 6"
              strokeOpacity={isDark ? '0.45' : '0.35'}
            />
            <circle
              cx="250"
              cy="250"
              r="170"
              stroke={isDark ? '#790B13' : '#171416'}
              strokeWidth="0.9"
              strokeOpacity={isDark ? '0.35' : '0.20'}
            />

            {/* Concentric Tilted Orbital Rings */}
            <ellipse
              cx="250"
              cy="250"
              rx="185"
              ry="65"
              stroke={isDark ? '#790B13' : '#790B13'}
              strokeWidth="1.4"
              strokeOpacity={isDark ? '0.55' : '0.38'}
              transform="rotate(-25 250 250)"
            />
            <ellipse
              cx="250"
              cy="250"
              rx="160"
              ry="55"
              stroke={isDark ? '#790B13' : '#790B13'}
              strokeWidth="1.0"
              strokeOpacity={isDark ? '0.40' : '0.25'}
              transform="rotate(40 250 250)"
            />

            {/* Geodesic Lattice Cross-Links */}
            <path
              d="M 150 170 L 250 110 L 350 170 L 350 330 L 250 390 L 150 330 Z"
              stroke={isDark ? '#790B13' : '#790B13'}
              strokeWidth="1.1"
              strokeOpacity={isDark ? '0.40' : '0.25'}
            />
            <path
              d="M 150 170 L 350 170 M 150 330 L 350 330 M 250 110 L 250 390"
              stroke={isDark ? '#790B13' : '#790B13'}
              strokeWidth="0.8"
              strokeDasharray="2 4"
              strokeOpacity={isDark ? '0.30' : '0.18'}
            />

            {/* Vertex Nodes */}
            {[
              [250, 110],
              [350, 170],
              [350, 330],
              [250, 390],
              [150, 330],
              [150, 170],
              [250, 250],
            ].map(([cx, cy], i) => (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r="3.5"
                fill={isDark ? '#790B13' : '#790B13'}
                fillOpacity={isDark ? '0.85' : '0.70'}
              />
            ))}
          </svg>
        </div>
      )}
    </div>
  );
};
