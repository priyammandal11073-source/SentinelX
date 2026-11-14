import * as THREE from 'three';
import { ThemeColors, createCurvedLine } from './ThreeDObject';

export interface DistantClusterHub {
  id: string;
  name: string;
  position: THREE.Vector3;
  color: number;
}

/**
 * NetworkEnvironment — Macro Cybernetic Infrastructure & Distant Constellations
 *
 * Implements the wide-scale sovereign network architecture:
 * - Distant perimeter cluster hubs and regional gateways.
 * - Multi-layer fiber/laser conduits interconnecting network sectors.
 * - Dynamic pulse signals propagating across the global mesh.
 * - Volumetric depth markers establishing persistent spatial scale.
 */
export class NetworkEnvironment {
  public group: THREE.Group;
  public clusterHubs: THREE.Group;
  public backboneConduits: THREE.Group;
  public perimeterRings: THREE.Group;
  public pulseSignals: THREE.InstancedMesh;

  private hubMaterials: THREE.MeshStandardMaterial[] = [];
  private ringMaterial: THREE.MeshBasicMaterial;
  private conduitMaterial: THREE.LineBasicMaterial;
  private dummy = new THREE.Object3D();

  private pulseData: {
    curve: THREE.CatmullRomCurve3;
    progress: number;
    speed: number;
    scale: number;
  }[] = [];

  constructor(colors: ThemeColors, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'NetworkEnvironment';

    this.clusterHubs = new THREE.Group();
    this.backboneConduits = new THREE.Group();
    this.perimeterRings = new THREE.Group();

    this.group.add(this.clusterHubs);
    this.group.add(this.backboneConduits);
    this.group.add(this.perimeterRings);

    // 1. Regional Perimeter Cluster Hubs (Distant strategic nodes)
    const clusterDefs: DistantClusterHub[] = [
      { id: 'HUB-NORTH-DC', name: 'North DC Cluster', position: new THREE.Vector3(-35, 18, -45), color: colors.primary },
      { id: 'HUB-SOUTH-VAULT', name: 'Air-Gap Vault Site', position: new THREE.Vector3(38, -14, -50), color: colors.accent },
      { id: 'HUB-WEST-CLOUD', name: 'WAN Border Ingress', position: new THREE.Vector3(-48, -10, -35), color: colors.secondary },
      { id: 'HUB-EAST-HQ', name: 'Global Command Post', position: new THREE.Vector3(42, 22, -40), color: colors.primary },
      { id: 'HUB-DEEP-ORBIT', name: 'Sovereign Telemetry Relay', position: new THREE.Vector3(0, 36, -65), color: colors.primary },
      { id: 'HUB-SUB-CORE', name: 'Low-Latency Mesh Tap', position: new THREE.Vector3(0, -28, -55), color: colors.secondary },
    ];

    const hubGeo = new THREE.OctahedronGeometry(2.4, 0);

    clusterDefs.forEach((def) => {
      const mat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: isDark ? 0.6 : 0.2,
        metalness: isDark ? 0.9 : 0.25,
        roughness: isDark ? 0.15 : 0.4,
        wireframe: true,
      });
      this.hubMaterials.push(mat);

      const hubMesh = new THREE.Mesh(hubGeo, mat);
      hubMesh.position.copy(def.position);

      // Orbital targeting circle around hub
      const haloGeo = new THREE.RingGeometry(3.6, 3.8, 32);
      const haloMat = new THREE.MeshBasicMaterial({
        color: def.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isDark ? 0.4 : 0.15,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI / 2;
      hubMesh.add(halo);

      this.clusterHubs.add(hubMesh);

      // Connect hub to center with arched backbone spline
      const hubCurve = new THREE.CatmullRomCurve3([
        def.position,
        new THREE.Vector3(def.position.x * 0.5, def.position.y * 0.5 + 4, def.position.z * 0.5),
        new THREE.Vector3(0, 0, 0),
      ]);

      const points = hubCurve.getPoints(40);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const lineMat = new THREE.LineBasicMaterial({
        color: isDark ? def.color : 0xe4e2dc,
        transparent: true,
        opacity: isDark ? 0.22 : 0.12,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const backbone = new THREE.Line(lineGeo, lineMat);
      this.backboneConduits.add(backbone);

      // Register for traveling pulse signals
      for (let p = 0; p < 8; p++) {
        this.pulseData.push({
          curve: hubCurve,
          progress: (p / 8) + Math.random() * 0.1,
          speed: 0.003 + Math.random() * 0.005,
          scale: 0.7 + Math.random() * 0.5,
        });
      }
    });

    // Cross-connect perimeter hubs to create a geometric outer sphere
    this.conduitMaterial = new THREE.LineBasicMaterial({
      color: isDark ? colors.primary : 0x858b96,
      transparent: true,
      opacity: isDark ? 0.15 : 0.09,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    for (let i = 0; i < clusterDefs.length; i++) {
      const nextIdx = (i + 1) % clusterDefs.length;
      const crossLine = createCurvedLine(
        clusterDefs[i].position,
        clusterDefs[nextIdx].position,
        colors.secondary,
        0.18,
        0.15
      );
      this.backboneConduits.add(crossLine);
    }

    // 2. Multi-tier Concentric Perimeter Coordinate Rings
    this.ringMaterial = new THREE.MeshBasicMaterial({
      color: isDark ? colors.primary : 0xe4e2dc,
      transparent: true,
      opacity: isDark ? 0.18 : 0.08,
      wireframe: true,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    [45, 65, 85].forEach((radius, idx) => {
      const ringGeo = new THREE.TorusGeometry(radius, 0.05, 8, 96);
      const ringMesh = new THREE.Mesh(ringGeo, this.ringMaterial);
      ringMesh.rotation.x = Math.PI / 2 + (idx * 0.1);
      ringMesh.rotation.y = idx * 0.15;
      ringMesh.position.y = -4 + idx * 2;
      this.perimeterRings.add(ringMesh);
    });

    // 3. Instanced Backbone Pulse Signals
    const pulseGeo = new THREE.SphereGeometry(0.25, 8, 8);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: isDark ? 0.9 : 0.35,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.pulseSignals = new THREE.InstancedMesh(pulseGeo, pulseMat, this.pulseData.length);
    this.pulseSignals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.pulseSignals);
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    if (!isReduced) {
      // Slow rotation of macro network infrastructure
      this.clusterHubs.rotation.y = time * 0.015;
      this.perimeterRings.rotation.y = -time * 0.008;
      this.perimeterRings.rotation.z = Math.sin(time * 0.01) * 0.04;

      // Pulse rotation of individual cluster hubs
      this.clusterHubs.children.forEach((hub, idx) => {
        hub.rotation.x = time * 0.2 + idx;
        hub.rotation.y = time * 0.25 + idx;
      });
    }

    // Animate instanced pulses along backbone curves
    for (let i = 0; i < this.pulseData.length; i++) {
      const p = this.pulseData[i];
      if (!isReduced) {
        p.progress += p.speed;
        if (p.progress >= 1.0) p.progress = 0;
      }

      const pos = p.curve.getPoint(p.progress);
      this.dummy.position.copy(pos);
      const s = isReduced ? 0.3 : p.scale;
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.pulseSignals.setMatrixAt(i, this.dummy.matrix);
    }
    this.pulseSignals.instanceMatrix.needsUpdate = true;

    // Adjust visibility/intensity as camera moves through network
    const networkClarity = Math.max(0.15, 1.0 - scrollProgress * 0.4);
    this.ringMaterial.opacity = 0.18 * networkClarity;
  }

  public setColors(colors: ThemeColors, isDark = true) {
    this.hubMaterials.forEach((mat) => {
      mat.color.setHex(colors.primary);
      mat.emissive.setHex(colors.primary);
      mat.emissiveIntensity = isDark ? 0.6 : 0.2;
      mat.metalness = isDark ? 0.9 : 0.25;
      mat.roughness = isDark ? 0.15 : 0.4;
    });
    this.ringMaterial.color.setHex(isDark ? colors.primary : 0xe4e2dc);
    this.ringMaterial.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.ringMaterial.needsUpdate = true;

    this.conduitMaterial.color.setHex(isDark ? colors.primary : 0x858b96);
    this.conduitMaterial.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.conduitMaterial.needsUpdate = true;

    const pulseMat = this.pulseSignals.material as THREE.MeshBasicMaterial;
    pulseMat.color.setHex(colors.primary);
    pulseMat.opacity = isDark ? 0.9 : 0.35;
    pulseMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    pulseMat.needsUpdate = true;
  }
}
