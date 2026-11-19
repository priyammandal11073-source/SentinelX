import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useReducedMotionPreference } from '../../lib/motion';

export interface FoxHead3DProps {
  theme?: 'dark' | 'light';
  className?: string;
  enableMouseTracking?: boolean;
}

export const FoxHead3D: React.FC<FoxHead3DProps> = ({
  theme = 'dark',
  className = '',
  enableMouseTracking = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isReduced = useReducedMotionPreference();
  const [is3DReady, setIs3DReady] = useState(false);

  // References for animation and mouse tracking
  const targetRotation = useRef({ x: 0, y: 0 });
  const currentRotation = useRef({ x: 0, y: 0 });
  const mousePos = useRef({ x: 0, y: 0 });
  const [mouseTilt, setMouseTilt] = useState({ x: 0, y: 0 });
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const lightsRef = useRef<{
    ambient: THREE.AmbientLight;
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    accentPoint: THREE.PointLight;
  } | null>(null);

  // Track mouse coordinates across the window for immersive parallax
  useEffect(() => {
    if (!enableMouseTracking || isReduced) return;

    const handlePointerMove = (e: MouseEvent) => {
      const { innerWidth, innerHeight } = window;
      const x = (e.clientX / innerWidth) * 2 - 1;
      const y = -(e.clientY / innerHeight) * 2 + 1;

      mousePos.current = { x, y };

      // Subtle, realistic head tilt bounds
      targetRotation.current = {
        x: THREE.MathUtils.clamp(-y * 0.28, -0.25, 0.25),
        y: THREE.MathUtils.clamp(x * 0.42, -0.45, 0.45),
      };

      // 2.5D tilt for static fallback image
      setMouseTilt({
        x: THREE.MathUtils.clamp(-y * 8, -6, 6),
        y: THREE.MathUtils.clamp(x * 12, -9, 9),
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [enableMouseTracking, isReduced]);

  // Adjust lighting dynamically on theme change
  useEffect(() => {
    if (!lightsRef.current) return;
    const { ambient, key, rim, accentPoint } = lightsRef.current;

    if (theme === 'light') {
      ambient.color.setHex(0xffffff);
      ambient.intensity = 1.9;
      key.color.setHex(0xffffff);
      key.intensity = 2.4;
      rim.color.setHex(0xf43f5e);
      rim.intensity = 2.8;
      accentPoint.color.setHex(0xfb7185);
      accentPoint.intensity = 1.2;
    } else {
      ambient.color.setHex(0x181a24);
      ambient.intensity = 1.4;
      key.color.setHex(0xfff5f5);
      key.intensity = 2.6;
      rim.color.setHex(0xf43f5e);
      rim.intensity = 5.2; // Bold, glowing crimson threat-intelligence rim light
      accentPoint.color.setHex(0xf43f5e);
      accentPoint.intensity = 2.0;
    }
  }, [theme]);

  // Three.js Scene Setup & Model Loading
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let animationFrameId: number;
    let isDisposed = false;
    let modelObject: THREE.Object3D | null = null;
    let renderer: THREE.WebGLRenderer | null = null;

    try {
      // 1. Scene, Camera, Renderer
      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const width = container.clientWidth || 400;
      const height = container.clientHeight || 400;

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
      camera.position.set(0, 0, 2.9);
      camera.lookAt(0, 0, 0);

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      rendererRef.current = renderer;
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.25;

      // 2. Cinematic Dynamic Lighting
      const ambientLight = new THREE.AmbientLight(
        theme === 'light' ? 0xffffff : 0x181a24,
        theme === 'light' ? 1.9 : 1.4
      );
      scene.add(ambientLight);

      // Key Light: Highlights the fox's rich fur details and facial contour
      const keyLight = new THREE.DirectionalLight(
        theme === 'light' ? 0xffffff : 0xfff5f5,
        theme === 'light' ? 2.4 : 2.6
      );
      keyLight.position.set(2.5, 3.2, 3.0);
      scene.add(keyLight);

      // Signature SentinelX Crimson Rim Light: Grazes ears, cheeks, and silhouette
      const rimLight = new THREE.DirectionalLight(
        0xf43f5e,
        theme === 'light' ? 2.8 : 5.2
      );
      rimLight.position.set(-2.8, 2.0, -2.2);
      scene.add(rimLight);

      // Front Warm/Crimson Eye & Muzzle Accent
      const accentPoint = new THREE.PointLight(
        0xf43f5e,
        theme === 'light' ? 1.2 : 2.0,
        6
      );
      accentPoint.position.set(0, -0.2, 1.8);
      scene.add(accentPoint);

      lightsRef.current = {
        ambient: ambientLight,
        key: keyLight,
        rim: rimLight,
        accentPoint,
      };

      // 3. Model Pivot Group
      const pivot = new THREE.Group();
      scene.add(pivot);

      // 4. Load GLTF Model (Realistic 3D Red Fox Head)
      const loader = new GLTFLoader();
      const modelUrl = `${import.meta.env.BASE_URL || '/'}assets/fox_head_small.glb`.replace(/\/+/g, '/');

      loader.load(
        modelUrl,
        (gltf) => {
          if (isDisposed) return;
          const model = gltf.scene;
          modelObject = model;

          // Compute Bounding Box to precisely center and scale the head
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          box.getSize(size);
          const center = new THREE.Vector3();
          box.getCenter(center);

          // Scale to comfortably fit the viewing frustum with balanced breathing room
          const maxDim = Math.max(size.x, size.y, size.z);
          const targetScale = 1.48 / maxDim;
          model.scale.setScalar(targetScale);

          // Center model within the pivot group, elevated slightly for proud posture
          model.position.x = -center.x * targetScale;
          model.position.y = -center.y * targetScale + 0.02;
          model.position.z = -center.z * targetScale;

          // Enhance materials for maximum tactile fur & eye definition
          model.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              if (mesh.material) {
                const mat = mesh.material as THREE.MeshStandardMaterial;
                mat.roughness = Math.min(1.0, (mat.roughness || 0.6) * 1.1);
                mat.metalness = Math.max(0.05, (mat.metalness || 0.1) * 0.8);
                mat.envMapIntensity = 1.3;
                mat.needsUpdate = true;
              }
            }
          });

          // Set initial majestic angle (proud, level gaze facing subtly towards the login form)
          pivot.rotation.y = -0.18;
          pivot.rotation.x = -0.02;
          currentRotation.current = { x: -0.02, y: -0.18 };

          pivot.add(model);
          renderer?.render(scene, camera);
          setIs3DReady(true);
        },
        undefined,
        (err) => {
          console.warn('3D Fox GLTF model not ready, using high-resolution visual fallback:', err);
        }
      );

      // 5. Resize Observer for seamless responsive scaling
      const resizeObserver = new ResizeObserver((entries) => {
        if (!entries[0] || isDisposed || !renderer) return;
        const { width: newW, height: newH } = entries[0].contentRect;
        if (newW > 0 && newH > 0) {
          camera.aspect = newW / newH;
          camera.updateProjectionMatrix();
          renderer.setSize(newW, newH);
        }
      });
      resizeObserver.observe(container);

      // 6. Animation Loop (Smooth mouse tracking & idle breathing)
      let clock = new THREE.Clock();

      const animate = () => {
        if (isDisposed) return;
        animationFrameId = requestAnimationFrame(animate);

        const elapsedTime = clock.getElapsedTime();

        if (!isReduced) {
          // Smoothly interpolate towards target mouse rotation
          currentRotation.current.x +=
            (targetRotation.current.x - currentRotation.current.x) * 0.06;
          currentRotation.current.y +=
            (targetRotation.current.y - currentRotation.current.y) * 0.06;

          // Subtle idle breathing motion
          const breathY = Math.sin(elapsedTime * 1.6) * 0.025;
          const breathX = Math.cos(elapsedTime * 1.2) * 0.015;
          const floatY = Math.sin(elapsedTime * 1.4) * 0.02;

          pivot.rotation.x = currentRotation.current.x + breathX;
          pivot.rotation.y = currentRotation.current.y - 0.18 + breathY;
          pivot.position.y = floatY;
        } else {
          pivot.rotation.y = -0.18;
          pivot.rotation.x = -0.02;
        }

        renderer?.render(scene, camera);
      };

      animate();

      // 7. Cleanup
      return () => {
        isDisposed = true;
        cancelAnimationFrame(animationFrameId);
        resizeObserver.disconnect();

        if (modelObject) {
          modelObject.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.geometry?.dispose();
              if (Array.isArray(mesh.material)) {
                mesh.material.forEach((m) => m.dispose());
              } else if (mesh.material) {
                mesh.material.dispose();
              }
            }
          });
        }

        renderer?.dispose();
        scene.clear();
      };
    } catch (err) {
      console.warn('WebGL context initialization failed; using high-resolution visual fallback:', err);
    }
  }, [theme, isReduced]);

  return (
    <div
      ref={containerRef}
      role="img"
      className={`relative w-full h-full min-h-[380px] flex items-center justify-center overflow-hidden ${className}`}
      aria-label="SentinelX Cyber Fox Guardian"
    >
      {/* 1. ROCK-SOLID HIGH-RESOLUTION CYBER FOX VISUAL (Always rendered, zero blank state) */}
      <motion.div
        animate={
          isReduced
            ? undefined
            : {
                y: [-4, 4, -4],
                rotateX: mouseTilt.x,
                rotateY: mouseTilt.y,
              }
        }
        transition={{
          duration: isReduced ? 0 : 4.5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none p-4"
        style={{
          perspective: 800,
        }}
      >
        <img
          src="/assets/fox_guardian_3d.png"
          alt="SentinelX Cyber Fox Guardian"
          className="max-h-[88%] max-w-[88%] object-contain select-none drop-shadow-[0_20px_40px_rgba(244,63,94,0.35)] filter brightness-105"
          draggable={false}
        />
      </motion.div>

      {/* 2. REAL-TIME INTERACTIVE 3D THREE.JS WEBGL CANVAS */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-10 w-full h-full block select-none pointer-events-auto cursor-grab active:cursor-grabbing transition-opacity duration-700"
        style={{ opacity: is3DReady ? 1 : 0 }}
      />
    </div>
  );
};
