import * as THREE from 'three';
import { ThemeColors, createWireframeMaterial } from './ThreeDObject';

/**
 * DetectionCore — Central 3D Sovereign Security Engine
 *
 * Persists at coordinates (0, 0, 0) throughout the entire landing experience.
 *
 * Features:
 * - Glowing central nucleus with pulsating energetic wireframe shell.
 * - Layered concentric gyroscope rings that rotate and dynamically dilate.
 * - Expanding outer faceted armor shields for Scene 3 fly-through traversal (0.32–0.48).
 * - Radial scanner sweep radar and outward egress detection beams.
 */
export class DetectionCore {
  public group: THREE.Group;
  public nucleus: THREE.Mesh;
  public innerRadiance: THREE.Mesh;
  public outerShell: THREE.Mesh;
  public shellWire: THREE.Mesh;
  public shellSegments: THREE.Group;
  public gyroRingX: THREE.Mesh;
  public gyroRingY: THREE.Mesh;
  public gyroRingZ: THREE.Mesh;
  public radarScanner: THREE.Group;
  public energyBeams: THREE.LineSegments;
  public egressBeams: THREE.LineSegments;

  private nucleusMaterial: THREE.MeshPhysicalMaterial;
  private innerRadianceMaterial: THREE.MeshBasicMaterial;
  private shellMaterial: THREE.MeshPhysicalMaterial;
  private ringMaterial: THREE.MeshBasicMaterial;
  private egressMaterial: THREE.LineBasicMaterial;
  private threatLevel = 0; // 0.0 = calm state, 1.0 = alert crimson

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'DetectionCore';
    this.group.position.set(0, 0, 0);

    // 1. Core Nucleus (Deep Obsidian Titanium with Specular Bevels & Controlled Internal Glow)
    const nucleusGeo = new THREE.IcosahedronGeometry(1.55, 2);
    this.nucleusMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x121218,
      emissive: colors.primary,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.94,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      reflectivity: 0.92,
    });
    this.nucleus = new THREE.Mesh(nucleusGeo, this.nucleusMaterial);
    this.group.add(this.nucleus);

    // Subtle Inner Luminous Power Core
    const innerGeo = new THREE.IcosahedronGeometry(1.22, 2);
    this.innerRadianceMaterial = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    });
    this.innerRadiance = new THREE.Mesh(innerGeo, this.innerRadianceMaterial);
    this.nucleus.add(this.innerRadiance);

    // Fine inner wireframe crystalline lattice over nucleus
    const wireGeo = new THREE.IcosahedronGeometry(1.64, 1);
    const wireMat = createWireframeMaterial(colors.primary, 0.42);
    const innerWire = new THREE.Mesh(wireGeo, wireMat);
    this.nucleus.add(innerWire);

    // 2. High-Grade Faceted Exo-Armor Shell (Translucent Dark Metallic Plates + Hairline Bevels)
    this.shellSegments = new THREE.Group();
    this.shellMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x0a0a0f,
      emissive: colors.primary,
      emissiveIntensity: 0.12,
      metalness: 0.88,
      roughness: 0.18,
      transmission: 0.65,
      thickness: 1.2,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });

    const shellGeo = new THREE.DodecahedronGeometry(3.3, 0);
    this.outerShell = new THREE.Mesh(shellGeo, this.shellMaterial);
    this.shellSegments.add(this.outerShell);

    // Chamfered hairline outer wireframe cage
    this.shellWire = new THREE.Mesh(
      new THREE.DodecahedronGeometry(3.32, 0),
      createWireframeMaterial(colors.primary, 0.35)
    );
    this.shellSegments.add(this.shellWire);
    this.group.add(this.shellSegments);

    // 3. Concentric Machined Kinetic Gyroscope Processing Rings (Solid Gunmetal with Precision Laser Tracks)
    const metalRingMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a22,
      metalness: 0.95,
      roughness: 0.16,
    });

    this.ringMaterial = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
    });

    // Ring 1: Inner Gimbal Track
    const ring1Geo = new THREE.TorusGeometry(2.35, 0.045, 12, 64);
    this.gyroRingX = new THREE.Mesh(ring1Geo, metalRingMat);
    const ring1Track = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.012, 8, 64), this.ringMaterial);
    this.gyroRingX.add(ring1Track);

    // Add mechanical bearing pivot pins (4 orthogonal pins)
    const pinGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.18, 8);
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const pin = new THREE.Mesh(pinGeo, metalRingMat);
      pin.position.set(Math.cos(angle) * 2.35, Math.sin(angle) * 2.35, 0);
      pin.rotation.z = angle + Math.PI / 2;
      this.gyroRingX.add(pin);
    }
    this.gyroRingX.rotation.x = Math.PI / 4;
    this.group.add(this.gyroRingX);

    // Ring 2: Middle Gimbal Track
    const ring2Geo = new THREE.TorusGeometry(2.95, 0.05, 12, 64);
    this.gyroRingY = new THREE.Mesh(ring2Geo, metalRingMat);
    const ring2Track = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.015, 8, 64), this.ringMaterial);
    this.gyroRingY.add(ring2Track);

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const pin = new THREE.Mesh(pinGeo, metalRingMat);
      pin.position.set(Math.cos(angle) * 2.95, 0, Math.sin(angle) * 2.95);
      pin.rotation.y = angle;
      this.gyroRingY.add(pin);
    }
    this.gyroRingY.rotation.y = Math.PI / 3;
    this.group.add(this.gyroRingY);

    // Ring 3: Outer Horizon Ring
    const ring3Geo = new THREE.TorusGeometry(3.6, 0.055, 12, 64);
    this.gyroRingZ = new THREE.Mesh(ring3Geo, metalRingMat);
    const ring3Track = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.016, 8, 64), this.ringMaterial);
    this.gyroRingZ.add(ring3Track);
    this.gyroRingZ.rotation.z = Math.PI / 6;
    this.group.add(this.gyroRingZ);

    // 4. Volumetric Radar Scanner Sweep
    this.radarScanner = new THREE.Group();
    const sweepPoints = [];
    const count = 32;
    for (let i = 0; i <= count; i++) {
      const angle = (i / count) * (Math.PI / 3);
      const r = 5.2;
      sweepPoints.push(0, 0, 0);
      sweepPoints.push(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    }
    const sweepGeo = new THREE.BufferGeometry();
    sweepGeo.setAttribute('position', new THREE.Float32BufferAttribute(sweepPoints, 3));
    const sweepMat = new THREE.LineBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
    });
    const sweepMesh = new THREE.LineSegments(sweepGeo, sweepMat);
    this.radarScanner.add(sweepMesh);
    this.group.add(this.radarScanner);

    // 5. Radial Evaluation Beams
    const beamPoints = [];
    for (let i = 0; i < 16; i++) {
      const theta = (i / 16) * Math.PI * 2;
      const phi = Math.sin(i * 1.5) * 0.8;
      const x1 = Math.cos(theta) * 1.8;
      const y1 = phi * 1.8;
      const z1 = Math.sin(theta) * 1.8;
      const x2 = Math.cos(theta) * 6.5;
      const y2 = phi * 6.5;
      const z2 = Math.sin(theta) * 6.5;
      beamPoints.push(x1, y1, z1, x2, y2, z2);
    }
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(beamPoints, 3));
    const beamMat = new THREE.LineBasicMaterial({
      color: colors.secondary,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
    });
    this.energyBeams = new THREE.LineSegments(beamGeo, beamMat);
    this.group.add(this.energyBeams);

    // 6. Egress Detection Beams (Active during Core Traversal 0.32–0.48)
    const egressPoints = [];
    for (let i = 0; i < 24; i++) {
      const theta = (i / 24) * Math.PI * 2;
      const x = Math.cos(theta) * 2.2;
      const z = Math.sin(theta) * 2.2;
      egressPoints.push(x, 0, z);
      egressPoints.push(x * 3.8, (i % 2 === 0 ? 3.5 : -3.5), z * 3.8);
    }
    const egressGeo = new THREE.BufferGeometry();
    egressGeo.setAttribute('position', new THREE.Float32BufferAttribute(egressPoints, 3));
    this.egressMaterial = new THREE.LineBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    this.egressBeams = new THREE.LineSegments(egressGeo, this.egressMaterial);
    this.group.add(this.egressBeams);
  }

  public update(time: number, scrollProgress: number, colors: ThemeColors, isReduced: boolean) {
    // 1. Dynamic threat level interpolation based on Checkpoint 2 ([0.16, 0.32])
    if (scrollProgress >= 0.16 && scrollProgress <= 0.32) {
      const t = Math.sin(((scrollProgress - 0.16) / 0.16) * Math.PI);
      this.threatLevel = THREE.MathUtils.lerp(this.threatLevel, t, 0.12);
    } else {
      this.threatLevel = THREE.MathUtils.lerp(this.threatLevel, 0, 0.08);
    }

    // Checkpoint 5: Product Showcase (0.72–0.86)
    // Settle smoothly downward to cradle behind the console body, completely clearing header typography and tabs
    if (scrollProgress >= 0.72 && scrollProgress <= 0.86) {
      const showcaseT = Math.sin(((scrollProgress - 0.72) / 0.14) * Math.PI);
      this.group.position.y = -showcaseT * 1.6;
    } else {
      this.group.position.y = 0;
    }

    // 2. Color blending: Electric Sapphire -> Crimson Threat -> Normal
    const baseColor = new THREE.Color(colors.primary);
    const threatColor = new THREE.Color(colors.threat);
    const targetColor = baseColor.clone().lerp(threatColor, this.threatLevel);

    // Keep nucleus body dark metallic titanium with radiant vermilion emissive glow
    this.nucleusMaterial.color.setHex(0x121218);
    this.nucleusMaterial.emissive.copy(targetColor);

    // Controlled illumination: softens gracefully during Product Showcase (0.74–0.86)
    // so the core provides dignified depth without casting a bright spotlight through the dashboard glass
    let activeEmissiveIntensity = 0.28 + (this.threatLevel > 0.05 ? this.threatLevel * 0.65 : 0);
    if (scrollProgress >= 0.74 && scrollProgress <= 0.86) {
      const dimT = Math.sin(((scrollProgress - 0.74) / 0.12) * Math.PI);
      activeEmissiveIntensity *= Math.max(0.2, 1.0 - dimT * 0.8);
      this.innerRadianceMaterial.opacity = Math.max(0.1, 0.45 * (1.0 - dimT * 0.75));
    } else {
      this.innerRadianceMaterial.opacity = 0.45;
    }
    this.nucleusMaterial.emissiveIntensity = activeEmissiveIntensity;

    this.innerRadianceMaterial.color.copy(targetColor);
    this.ringMaterial.color.copy(targetColor);
    this.shellMaterial.emissive.copy(targetColor);

    if (!isReduced) {
      // 3. Nucleus respiration & energetic oscillation
      const pulseSpeed = 1.8 + this.threatLevel * 4.0;
      const pulse = 1.0 + Math.sin(time * pulseSpeed) * 0.04;
      this.nucleus.scale.set(pulse, pulse, pulse);
      this.innerRadiance.scale.setScalar(0.96 + Math.sin(time * 2.4) * 0.05);

      // 4. Gyro ring rotation speeds (Smooth, physically coherent gyroscopic rotation)
      const rotSpeed = 0.5 + this.threatLevel * 1.2;
      this.gyroRingX.rotation.x += 0.007 * rotSpeed;
      this.gyroRingX.rotation.y += 0.005 * rotSpeed;

      this.gyroRingY.rotation.y -= 0.010 * rotSpeed;
      this.gyroRingY.rotation.z += 0.006 * rotSpeed;

      this.gyroRingZ.rotation.z += 0.012 * rotSpeed;
      this.gyroRingZ.rotation.x -= 0.004 * rotSpeed;

      // 5. Radar scanner rotation
      this.radarScanner.rotation.y = time * 1.1;

      // 6. Energy beams subtle expansion
      this.energyBeams.rotation.y = -time * 0.25;
    }

    // 7. Checkpoint 3 Detection Core Traversal (0.32–0.48):
    // Outer armor plates expand outward so the camera can travel inside!
    if (scrollProgress >= 0.30 && scrollProgress <= 0.50) {
      const openT = Math.sin(((scrollProgress - 0.30) / 0.20) * Math.PI);
      const expansion = 1.0 + openT * 2.2;
      this.shellSegments.scale.set(expansion, expansion, expansion);
      this.shellMaterial.opacity = Math.max(0.25, 0.68 - openT * 0.45);
      (this.shellWire.material as THREE.MeshBasicMaterial).opacity = Math.max(0.15, 0.35 - openT * 0.2);

      // Egress detection signals illuminate
      this.egressMaterial.opacity = openT * 0.65;
      if (!isReduced) {
        this.egressBeams.rotation.y = time * 0.8;
      }
    } else {
      this.shellSegments.scale.set(1.0, 1.0, 1.0);
      this.shellMaterial.opacity = 0.68;
      (this.shellWire.material as THREE.MeshBasicMaterial).opacity = 0.35;
      this.egressMaterial.opacity = 0.0;
    }

    // Base core rotation
    this.group.rotation.y = time * 0.12;
  }

  public setColors(colors: ThemeColors, isDark = true) {
    this.nucleusMaterial.color.setHex(isDark ? 0x121218 : 0x20232b);
    this.nucleusMaterial.emissive.setHex(colors.primary);
    this.innerRadianceMaterial.color.setHex(colors.primary);
    this.shellMaterial.emissive.setHex(colors.primary);
    this.ringMaterial.color.setHex(colors.primary);
    this.egressMaterial.color.setHex(colors.primary);

    if (!isDark) {
      this.shellMaterial.opacity = 0.38;
      (this.shellWire.material as THREE.MeshBasicMaterial).opacity = 0.22;
      this.ringMaterial.blending = THREE.NormalBlending;
      this.ringMaterial.opacity = 0.45;
    } else {
      this.shellMaterial.opacity = 0.68;
      (this.shellWire.material as THREE.MeshBasicMaterial).opacity = 0.35;
      this.ringMaterial.blending = THREE.AdditiveBlending;
      this.ringMaterial.opacity = 0.75;
    }
  }
}
