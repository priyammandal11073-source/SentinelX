import * as THREE from 'three';
import { ThemeColors } from './ThreeDObject';

/**
 * DataParticleSystem — High-velocity instanced event telemetry particles
 *
 * Persists continuously throughout all 6 checkpoints:
 * - 0.00–0.16: Ambient telemetry particles streaming from outer nodes to center.
 * - 0.16–0.32: Crimson threat-infused telemetry packets along threat vector.
 * - 0.32–0.48: High-density nuclear swirling particles inside Detection Core.
 * - 0.48–0.66: Regional orbital streams across the defense capabilities.
 * - 0.66–0.83: Linear pipeline data particles feeding into the 3D console.
 * - 0.83–1.00: Air-gap perimeter boundary particles in calm emerald/sapphire.
 */
export class DataParticleSystem {
  public group: THREE.Group;
  public instancedMesh: THREE.InstancedMesh;
  public count: number;

  private dummy = new THREE.Object3D();
  private particleData: {
    origin: THREE.Vector3;
    target: THREE.Vector3;
    progress: number;
    speed: number;
    scale: number;
    curveOffset: THREE.Vector3;
    isThreatPacket?: boolean;
  }[] = [];

  private material: THREE.MeshBasicMaterial;

  constructor(colors: ThemeColors, isMobile = false, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'DataParticleSystem';

    this.count = isMobile ? 180 : 450;

    const geo = new THREE.SphereGeometry(0.04, 6, 6);
    this.material = new THREE.MeshBasicMaterial({
      color: 0xffffff, // White base color multiplied by instance colors
      transparent: true,
      opacity: isDark ? 0.5 : 0.28,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.instancedMesh = new THREE.InstancedMesh(geo, this.material, this.count);
    this.instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    // Initialize per-instance color buffer
    const normalColor = new THREE.Color(isDark ? 0x71717a : 0x858b96);
    const threatColor = new THREE.Color(colors.threat);
    const primaryColor = new THREE.Color(isDark ? colors.primary : 0x626978);

    for (let i = 0; i < this.count; i++) {
      const isThreatPacket = i % 7 === 0;
      this.instancedMesh.setColorAt(i, isThreatPacket ? threatColor : (i % 3 === 0 ? primaryColor : normalColor));
    }
    if (this.instancedMesh.instanceColor) {
      this.instancedMesh.instanceColor.needsUpdate = true;
    }

    this.group.add(this.instancedMesh);

    // Seed continuous particle paths across the 3D world (bounded behind camera)
    for (let i = 0; i < this.count; i++) {
      const isThreatPacket = i % 7 === 0;
      let origin: THREE.Vector3;
      let target: THREE.Vector3;

      if (isThreatPacket) {
        // Threat packets emanate specifically from WIN-SRV-DC01 host quadrant (-14, 2.5, -6)
        origin = new THREE.Vector3(
          -14 + (Math.random() - 0.5) * 3,
          2.5 + (Math.random() - 0.5) * 2,
          -6 + (Math.random() - 0.5) * 2
        );
        target = new THREE.Vector3(0, 0, 0);
      } else {
        const radius = 10 + Math.random() * 20;
        const angle = Math.random() * Math.PI * 2;
        const y = (Math.random() - 0.5) * 10;
        const z = -6 - Math.random() * 20;
        origin = new THREE.Vector3(Math.cos(angle) * radius, y, z);
        target = new THREE.Vector3(0, 0, 0);
      }

      this.particleData.push({
        origin,
        target,
        progress: Math.random(),
        speed: isThreatPacket ? 0.004 + Math.random() * 0.006 : 0.002 + Math.random() * 0.004,
        scale: isThreatPacket ? 0.9 + Math.random() * 0.4 : 0.5 + Math.random() * 0.5,
        curveOffset: new THREE.Vector3(
          (Math.random() - 0.5) * 3,
          (Math.random() - 0.5) * 3,
          (Math.random() - 0.5) * 3
        ),
        isThreatPacket,
      });
    }
  }

  public update(_time: number, scrollProgress: number, colors: ThemeColors, isReduced: boolean) {
    if (this.instancedMesh.instanceColor) {
      const normalColor = new THREE.Color(0x71717a);
      const threatColor = new THREE.Color(colors.threat);
      const accentColor = new THREE.Color(colors.accent);
      const primaryColor = new THREE.Color(colors.primary);

      const isThreatScene = scrollProgress >= 0.16 && scrollProgress <= 0.32;
      const isFortressScene = scrollProgress >= 0.83 && scrollProgress <= 0.95;

      for (let i = 0; i < this.count; i++) {
        const p = this.particleData[i];
        if (p.isThreatPacket) {
          this.instancedMesh.setColorAt(i, threatColor);
        } else if (isFortressScene) {
          this.instancedMesh.setColorAt(i, accentColor);
        } else if (isThreatScene) {
          this.instancedMesh.setColorAt(i, i % 2 === 0 ? normalColor : primaryColor);
        } else {
          this.instancedMesh.setColorAt(i, i % 3 === 0 ? primaryColor : normalColor);
        }
      }
      this.instancedMesh.instanceColor.needsUpdate = true;
    }

    if (isReduced) {
      this.material.opacity = 0.25;
      return;
    }

    const speedMultiplier = 1.0 + Math.sin(scrollProgress * Math.PI) * 1.2;

    for (let i = 0; i < this.count; i++) {
      const p = this.particleData[i];
      const speed = p.isThreatPacket && (scrollProgress >= 0.16 && scrollProgress <= 0.32)
        ? p.speed * speedMultiplier * 2.2
        : p.speed * speedMultiplier;

      p.progress += speed;
      if (p.progress >= 1.0) {
        p.progress = 0;
      }

      // Bezier curve interpolation from origin to target (center Detection Core)
      const t = p.progress;
      const mid = new THREE.Vector3()
        .addVectors(p.origin, p.target)
        .multiplyScalar(0.5)
        .add(p.curveOffset);

      // Quadratic bezier position
      const oneMinusT = 1 - t;
      const x = oneMinusT * oneMinusT * p.origin.x + 2 * oneMinusT * t * mid.x + t * t * p.target.x;
      const y = oneMinusT * oneMinusT * p.origin.y + 2 * oneMinusT * t * mid.y + t * t * p.target.y;
      const z = oneMinusT * oneMinusT * p.origin.z + 2 * oneMinusT * t * mid.z + t * t * p.target.z;

      this.dummy.position.set(x, y, z);
      let s = p.scale * (1.0 - t * 0.35); // shrink slightly as entering core

      // Checkpoint 5 typography corridor clearance: soften particle scale where heading & tabs sit
      if (scrollProgress >= 0.70 && scrollProgress <= 0.86 && y > 0.2) {
        s *= 0.3;
      }

      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.instancedMesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.instancedMesh.instanceMatrix.needsUpdate = true;
  }

  public setColors(colors: ThemeColors, isDark = true) {
    this.material.opacity = isDark ? 0.5 : 0.28;
    this.material.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.material.needsUpdate = true;

    if (this.instancedMesh.instanceColor) {
      const normalColor = new THREE.Color(isDark ? 0x71717a : 0x858b96);
      const threatColor = new THREE.Color(colors.threat);
      const primaryColor = new THREE.Color(isDark ? colors.primary : 0x626978);
      for (let i = 0; i < this.count; i++) {
        const p = this.particleData[i];
        this.instancedMesh.setColorAt(i, p.isThreatPacket ? threatColor : (i % 3 === 0 ? primaryColor : normalColor));
      }
      this.instancedMesh.instanceColor.needsUpdate = true;
    }
  }
}
