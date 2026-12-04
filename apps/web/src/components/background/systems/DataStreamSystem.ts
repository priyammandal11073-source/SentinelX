import * as THREE from 'three';
import { EnvironmentPalette, EnvironmentSubsystem } from '../types';

interface DataStreamPulse {
  x: number;
  y: number;
  z: number;
  speed: number;
  length: number;
  isCrimson: boolean;
}

/**
 * DataStreamSystem
 * Continuous flowing cybersecurity telemetry beams moving seamlessly along Z corridors.
 */
export class DataStreamSystem implements EnvironmentSubsystem {
  public readonly group: THREE.Group;

  private readonly pulses: DataStreamPulse[] = [];
  private readonly streamGeo: THREE.BoxGeometry;
  private readonly streamMat: THREE.MeshBasicMaterial;
  private readonly streamMesh: THREE.InstancedMesh;

  private readonly railsGeo: THREE.BufferGeometry;
  private readonly railsMat: THREE.LineBasicMaterial;

  private readonly dummy = new THREE.Object3D();
  private readonly redColor = new THREE.Color();
  private readonly slateColor = new THREE.Color();

  private readonly zMin = -135;
  private readonly zMax = 12;

  constructor(
    palette: EnvironmentPalette,
    streamCount: number,
    _isDark: boolean,
    intensity = 1.0
  ) {
    this.group = new THREE.Group();
    this.group.name = 'DataStreamSystem';

    this.redColor.setHex(palette.streamCore);
    this.slateColor.setHex(palette.slateAccent);

    const zSpan = this.zMax - this.zMin;
    const laneCount = 16;
    const laneCoords: { x: number; y: number }[] = [];

    for (let l = 0; l < laneCount; l++) {
      const side = l % 2 === 0 ? -1 : 1;
      const corridor = Math.floor(l / 2);
      const x = side * (10 + corridor * 6.5);
      const y = -8.5 + (l % 4) * 5.8;
      laneCoords.push({ x, y });
    }

    for (let i = 0; i < streamCount; i++) {
      const lane = laneCoords[i % laneCoords.length];
      this.pulses.push({
        x: lane.x,
        y: lane.y,
        z: this.zMin + Math.random() * zSpan,
        speed: 11 + Math.random() * 14,
        length: 2.2 + Math.random() * 4.5,
        isCrimson: i % 5 !== 0,
      });
    }

    // 1. Subtle Guide Rail Vectors along Active Corridors
    const railPositions = new Float32Array(laneCoords.length * 6);
    laneCoords.forEach((lane, idx) => {
      const i6 = idx * 6;
      railPositions[i6] = lane.x;
      railPositions[i6 + 1] = lane.y;
      railPositions[i6 + 2] = this.zMin;
      railPositions[i6 + 3] = lane.x;
      railPositions[i6 + 4] = lane.y;
      railPositions[i6 + 5] = this.zMax;
    });

    this.railsGeo = new THREE.BufferGeometry();
    this.railsGeo.setAttribute('position', new THREE.BufferAttribute(railPositions, 3));
    this.railsMat = new THREE.LineBasicMaterial({
      color: palette.gridMinor,
      transparent: true,
      opacity: palette.gridOpacity * 0.24 * intensity,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const rails = new THREE.LineSegments(this.railsGeo, this.railsMat);
    rails.frustumCulled = false;
    this.group.add(rails);

    // 2. Instanced Flowing Data Stream Packets
    this.streamGeo = new THREE.BoxGeometry(0.085, 0.085, 1.0);
    this.streamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: palette.streamOpacity * intensity,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.streamMesh = new THREE.InstancedMesh(this.streamGeo, this.streamMat, streamCount);
    this.streamMesh.frustumCulled = false;

    for (let i = 0; i < streamCount; i++) {
      this.streamMesh.setColorAt(i, this.pulses[i].isCrimson ? this.redColor : this.slateColor);
    }
    if (this.streamMesh.instanceColor) {
      this.streamMesh.instanceColor.needsUpdate = true;
    }

    this.group.add(this.streamMesh);
    this.syncMatrices();
  }

  private syncMatrices(): void {
    for (let i = 0; i < this.pulses.length; i++) {
      const p = this.pulses[i];
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.scale.set(1, 1, p.length);
      this.dummy.updateMatrix();
      this.streamMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.streamMesh.instanceMatrix.needsUpdate = true;
  }

  public update(delta: number, _elapsed: number, isReducedMotion: boolean): void {
    if (isReducedMotion) return;

    const zSpan = this.zMax - this.zMin;
    for (let i = 0; i < this.pulses.length; i++) {
      const p = this.pulses[i];
      p.z += p.speed * delta;
      if (p.z > this.zMax) {
        p.z -= zSpan;
      }
    }
    this.syncMatrices();
  }

  public setTheme(palette: EnvironmentPalette, _isDark: boolean): void {
    this.redColor.setHex(palette.streamCore);
    this.slateColor.setHex(palette.slateAccent);

    this.railsMat.color.setHex(palette.gridMinor);
    this.railsMat.opacity = palette.gridOpacity * 0.24;
    this.railsMat.blending = THREE.NormalBlending;
    this.railsMat.needsUpdate = true;

    this.streamMat.opacity = palette.streamOpacity;
    this.streamMat.blending = THREE.NormalBlending;
    this.streamMat.needsUpdate = true;

    for (let i = 0; i < this.pulses.length; i++) {
      this.streamMesh.setColorAt(i, this.pulses[i].isCrimson ? this.redColor : this.slateColor);
    }
    if (this.streamMesh.instanceColor) {
      this.streamMesh.instanceColor.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.streamGeo.dispose();
    this.streamMat.dispose();
    this.railsGeo.dispose();
    this.railsMat.dispose();
  }
}
