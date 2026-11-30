import * as THREE from 'three';
import { EnvironmentPalette, EnvironmentSubsystem } from '../types';

interface NetworkNode {
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseY: number;
  speedZ: number;
  driftPhase: number;
  scale: number;
  isRedHot: boolean;
}

/**
 * NetworkMeshSystem
 * Subtle glowing red and slate cyber nodes connected by dynamic proximity lines.
 * Pre-allocates all typed buffers once so zero allocations happen inside the frame loop.
 */
export class NetworkMeshSystem implements EnvironmentSubsystem {
  public readonly group: THREE.Group;

  private readonly nodes: NetworkNode[] = [];
  private readonly nodeGeo: THREE.OctahedronGeometry;
  private readonly nodeMat: THREE.MeshBasicMaterial;
  private readonly nodeMesh: THREE.InstancedMesh;

  private readonly lineGeo: THREE.BufferGeometry;
  private readonly lineMat: THREE.LineBasicMaterial;
  private readonly linePositions: Float32Array;
  private readonly lineColors: Float32Array;
  private readonly linePosAttr: THREE.BufferAttribute;
  private readonly lineColorAttr: THREE.BufferAttribute;
  private readonly maxSegments: number;

  private readonly dummy = new THREE.Object3D();
  private readonly hotColor = new THREE.Color();
  private readonly coolColor = new THREE.Color();
  private readonly tempColorA = new THREE.Color();
  private readonly tempColorB = new THREE.Color();

  private readonly zMin = -115;
  private readonly zMax = 6;
  private readonly maxConnectDistanceSq = 28 * 28;

  constructor(
    palette: EnvironmentPalette,
    nodeCount: number,
    _isDark: boolean,
    intensity = 1.0
  ) {
    this.group = new THREE.Group();
    this.group.name = 'NetworkMeshSystem';

    this.hotColor.setHex(palette.redPrimary);
    this.coolColor.setHex(palette.slateAccent);

    const zSpan = this.zMax - this.zMin;
    for (let i = 0; i < nodeCount; i++) {
      // Keep nodes slightly flanking center so central dashboard content remains calm & legible
      const side = i % 2 === 0 ? 1 : -1;
      const x = side * (8 + Math.random() * 42) + (Math.random() - 0.5) * 8;
      const y = (Math.random() - 0.5) * 24 + 1.5;
      const z = this.zMin + (i / nodeCount) * zSpan + (Math.random() - 0.5) * 4;

      this.nodes.push({
        x,
        y,
        z,
        baseX: x,
        baseY: y,
        speedZ: 2.8 + Math.random() * 1.4,
        driftPhase: Math.random() * Math.PI * 2,
        scale: 0.28 + Math.random() * 0.32,
        isRedHot: i % 3 !== 0,
      });
    }

    // 1. Instanced Node Geometry
    this.nodeGeo = new THREE.OctahedronGeometry(1, 0);
    this.nodeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: Math.min(0.95, 0.85 * intensity),
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.nodeMesh = new THREE.InstancedMesh(this.nodeGeo, this.nodeMat, nodeCount);
    this.nodeMesh.frustumCulled = false;

    for (let i = 0; i < nodeCount; i++) {
      const node = this.nodes[i];
      this.nodeMesh.setColorAt(i, node.isRedHot ? this.hotColor : this.coolColor);
    }
    if (this.nodeMesh.instanceColor) {
      this.nodeMesh.instanceColor.needsUpdate = true;
    }
    this.group.add(this.nodeMesh);

    // 2. Dynamic Connecting Lines (Bounded pre-allocated buffer)
    this.maxSegments = Math.min(nodeCount * 6, (nodeCount * (nodeCount - 1)) / 2);
    this.linePositions = new Float32Array(this.maxSegments * 2 * 3);
    this.lineColors = new Float32Array(this.maxSegments * 2 * 3);

    this.lineGeo = new THREE.BufferGeometry();
    this.linePosAttr = new THREE.BufferAttribute(this.linePositions, 3);
    this.linePosAttr.setUsage(THREE.DynamicDrawUsage);
    this.lineColorAttr = new THREE.BufferAttribute(this.lineColors, 3);
    this.lineColorAttr.setUsage(THREE.DynamicDrawUsage);

    this.lineGeo.setAttribute('position', this.linePosAttr);
    this.lineGeo.setAttribute('color', this.lineColorAttr);

    this.lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: palette.nodeLinkOpacity * intensity,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });

    const lines = new THREE.LineSegments(this.lineGeo, this.lineMat);
    lines.frustumCulled = false;
    this.group.add(lines);

    // Populate initial transforms & lines immediately so frame 0 / reduced-motion renders cleanly
    this.syncGeometry(0, true);
  }

  private syncGeometry(elapsed: number, updateNodes: boolean): void {
    const count = this.nodes.length;

    if (updateNodes) {
      for (let i = 0; i < count; i++) {
        const n = this.nodes[i];
        this.dummy.position.set(n.x, n.y, n.z);
        this.dummy.rotation.set(elapsed * 0.25 + n.driftPhase, elapsed * 0.35, 0);
        this.dummy.scale.setScalar(n.scale);
        this.dummy.updateMatrix();
        this.nodeMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.nodeMesh.instanceMatrix.needsUpdate = true;
    }

    let segIndex = 0;
    for (let i = 0; i < count && segIndex < this.maxSegments; i++) {
      const a = this.nodes[i];
      for (let j = i + 1; j < count && segIndex < this.maxSegments; j++) {
        const b = this.nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dz = a.z - b.z;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < this.maxConnectDistanceSq) {
          const strength = 1.0 - Math.sqrt(distSq) / 28.0;
          const fade = Math.max(0.05, strength * strength);

          const pIdx = segIndex * 6;
          this.linePositions[pIdx] = a.x;
          this.linePositions[pIdx + 1] = a.y;
          this.linePositions[pIdx + 2] = a.z;
          this.linePositions[pIdx + 3] = b.x;
          this.linePositions[pIdx + 4] = b.y;
          this.linePositions[pIdx + 5] = b.z;

          this.tempColorA
            .copy(a.isRedHot ? this.hotColor : this.coolColor)
            .multiplyScalar(fade);
          this.tempColorB
            .copy(b.isRedHot ? this.hotColor : this.coolColor)
            .multiplyScalar(fade);

          this.lineColors[pIdx] = this.tempColorA.r;
          this.lineColors[pIdx + 1] = this.tempColorA.g;
          this.lineColors[pIdx + 2] = this.tempColorA.b;
          this.lineColors[pIdx + 3] = this.tempColorB.r;
          this.lineColors[pIdx + 4] = this.tempColorB.g;
          this.lineColors[pIdx + 5] = this.tempColorB.b;

          segIndex++;
        }
      }
    }

    this.lineGeo.setDrawRange(0, segIndex * 2);
    this.linePosAttr.needsUpdate = true;
    this.lineColorAttr.needsUpdate = true;
  }

  public update(delta: number, elapsed: number, isReducedMotion: boolean): void {
    if (isReducedMotion) return;

    const zSpan = this.zMax - this.zMin;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      n.z += n.speedZ * delta;
      if (n.z > this.zMax) {
        n.z -= zSpan;
      }
      n.x = n.baseX + Math.sin(elapsed * 0.35 + n.driftPhase) * 1.4;
      n.y = n.baseY + Math.cos(elapsed * 0.42 + n.driftPhase) * 1.1;
    }

    this.syncGeometry(elapsed, true);
  }

  public setTheme(palette: EnvironmentPalette, _isDark: boolean): void {
    this.hotColor.setHex(palette.redPrimary);
    this.coolColor.setHex(palette.slateAccent);

    this.nodeMat.blending = THREE.NormalBlending;
    this.nodeMat.needsUpdate = true;

    for (let i = 0; i < this.nodes.length; i++) {
      this.nodeMesh.setColorAt(i, this.nodes[i].isRedHot ? this.hotColor : this.coolColor);
    }
    if (this.nodeMesh.instanceColor) {
      this.nodeMesh.instanceColor.needsUpdate = true;
    }

    this.lineMat.blending = THREE.NormalBlending;
    this.lineMat.opacity = palette.nodeLinkOpacity;
    this.lineMat.needsUpdate = true;

    this.syncGeometry(0, false);
  }

  public dispose(): void {
    this.nodeGeo.dispose();
    this.nodeMat.dispose();
    this.lineGeo.dispose();
    this.lineMat.dispose();
  }
}
