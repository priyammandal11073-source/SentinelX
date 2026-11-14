import * as THREE from 'three';
import { ThemeColors } from './ThreeDObject';

/**
 * FloatingDashboard — 3D Dimensional SentinelX SOC Console Substrate
 *
 * Drives Checkpoint 5 (0.66–0.85: Architecture and Product Reveal):
 * - Emerges from deep space coordinates (z: -20) along the data pipeline.
 * - Settles smoothly as an architectural backing substrate directly behind the DOM console.
 * - Theme-aware: Titanium obsidian chassis in dark mode; warm ivory and soft white in light mode.
 */
export class FloatingDashboard {
  public group: THREE.Group;
  public frameMesh: THREE.Mesh;
  public screenMesh: THREE.Mesh;
  public borderBezel: THREE.LineSegments;

  private frameMaterial: THREE.MeshStandardMaterial;
  private screenMaterial: THREE.MeshPhysicalMaterial;

  constructor(colors: ThemeColors, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'FloatingDashboard';
    this.group.visible = false;

    // 1. High-precision chassis frame (cradles the DOM console)
    const frameGeo = new THREE.BoxGeometry(16.2, 10.2, 0.35);
    this.frameMaterial = new THREE.MeshStandardMaterial({
      color: isDark ? 0x101016 : 0xf7f6f2,
      metalness: isDark ? 0.95 : 0.08,
      roughness: isDark ? 0.22 : 0.45,
      wireframe: false,
    });
    this.frameMesh = new THREE.Mesh(frameGeo, this.frameMaterial);
    this.group.add(this.frameMesh);

    // 2. Chamfered hairline border bezel
    const edgesGeo = new THREE.EdgesGeometry(frameGeo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: isDark ? colors.primary : 0xe4e2dc,
      transparent: true,
      opacity: isDark ? 0.35 : 0.65,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.borderBezel = new THREE.LineSegments(edgesGeo, edgesMat);
    this.group.add(this.borderBezel);

    // 3. Subtle translucent glass backing substrate
    const screenGeo = new THREE.PlaneGeometry(15.8, 9.8);
    this.screenMaterial = new THREE.MeshPhysicalMaterial({
      color: isDark ? 0x0a0a0f : 0xffffff,
      roughness: isDark ? 0.15 : 0.2,
      metalness: isDark ? 0.8 : 0.05,
      transmission: isDark ? 0.6 : 0.9,
      transparent: true,
      opacity: isDark ? 0.45 : 0.15,
      depthWrite: false,
    });
    this.screenMesh = new THREE.Mesh(screenGeo, this.screenMaterial);
    this.screenMesh.position.z = 0.18;
    this.group.add(this.screenMesh);
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    // Visible during Checkpoint 5: Architecture & Product Reveal (0.66–0.85)
    if (scrollProgress >= 0.66 && scrollProgress <= 0.85) {
      this.group.visible = true;
      const rawT = (scrollProgress - 0.66) / 0.15;
      const t = Math.min(1.0, Math.max(0.0, rawT));

      // Emerges smoothly from z: -20 to a settled substrate position at z: -1.5 behind the DOM console
      const z = THREE.MathUtils.lerp(-20, -1.5, t);
      // Lowers smoothly to align with the console body, completely clearing header typography
      const y = THREE.MathUtils.lerp(-0.4, -2.2, t);
      this.group.position.set(0, y, z);

      // Subtle perspective rotation that settles flat
      if (!isReduced) {
        this.group.rotation.y = THREE.MathUtils.degToRad((1 - t) * 12 + Math.sin(time * 0.3) * 0.6);
        this.group.rotation.x = THREE.MathUtils.degToRad((1 - t) * -5);
      } else {
        this.group.rotation.set(0, 0, 0);
      }
    } else {
      this.group.visible = false;
    }
  }

  public setColors(colors: ThemeColors, isDark: boolean) {
    if (isDark) {
      this.frameMaterial.color.setHex(0x101016);
      this.frameMaterial.metalness = 0.95;
      this.frameMaterial.roughness = 0.22;
      this.screenMaterial.color.setHex(0x0a0a0f);
      this.screenMaterial.opacity = 0.45;
      this.screenMaterial.transmission = 0.6;
      (this.borderBezel.material as THREE.LineBasicMaterial).color.setHex(colors.primary);
      (this.borderBezel.material as THREE.LineBasicMaterial).opacity = 0.35;
      (this.borderBezel.material as THREE.LineBasicMaterial).blending = THREE.AdditiveBlending;
    } else {
      this.frameMaterial.color.setHex(0xf7f6f2);
      this.frameMaterial.metalness = 0.08;
      this.frameMaterial.roughness = 0.45;
      this.screenMaterial.color.setHex(0xffffff);
      this.screenMaterial.opacity = 0.15;
      this.screenMaterial.transmission = 0.9;
      (this.borderBezel.material as THREE.LineBasicMaterial).color.setHex(0xe4e2dc);
      (this.borderBezel.material as THREE.LineBasicMaterial).opacity = 0.65;
      (this.borderBezel.material as THREE.LineBasicMaterial).blending = THREE.NormalBlending;
    }
    (this.borderBezel.material as THREE.LineBasicMaterial).needsUpdate = true;
  }
}
