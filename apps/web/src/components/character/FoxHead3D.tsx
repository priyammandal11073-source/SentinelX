import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Loader2 } from 'lucide-react';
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
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // References for animation and mouse tracking
  const targetRotation = useRef({ x: 0, y: 0 });
  const currentRotation = useRef({ x: 0, y: 0 });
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

      // Subtle, realistic head tilt bounds
      targetRotation.current = {
        x: THREE.MathUtils.clamp(-y * 0.28, -0.25, 0.25),
        y: THREE.MathUtils.clamp(x * 0.42, -0.45, 0.45),
      };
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

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 400;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, 0, 2.9);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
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
    const modelUrl = '/assets/fox_head_small.glb';

    let modelObject: THREE.Object3D | null = null;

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
        setLoading(false);
      },
      undefined,
      (err) => {
        console.error('Failed to load 3D Fox Head model:', err);
        if (!isDisposed) {
          setLoadError('Failed to load 3D guardian model');
          setLoading(false);
        }
      }
    );

    // 5. Resize Observer for seamless responsive scaling
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries[0] || isDisposed) return;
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

      renderer.render(scene, camera);
    };

    animate();

    // 7. Proper Cleanup on Unmount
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

      renderer.dispose();
      scene.clear();
    };
  }, [theme, isReduced]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}
      aria-label="SentinelX 3D Cyber Fox Guardian"
    >
      {/* Loading Spinner / Cyber Skeleton Wireframe */}
      {loading && !loadError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-10 pointer-events-none">
          <Loader2 className="h-6 w-6 animate-spin text-[#F43F5E]" />
          <span className="text-[10px] font-mono tracking-widest text-slate-500 dark:text-[#A6AFBF] uppercase">
            Initializing 3D Neural Guardian...
          </span>
        </div>
      )}

      {/* Real-time 3D Three.js WebGL Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full block select-none pointer-events-auto cursor-grab active:cursor-grabbing transition-opacity duration-500"
        style={{ opacity: loading ? 0 : 1 }}
      />
    </div>
  );
};
