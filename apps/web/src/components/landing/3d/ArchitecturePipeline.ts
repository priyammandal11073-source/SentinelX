import * as THREE from 'three';
import { ThemeColors, createWireframeMaterial } from './ThreeDObject';

/**
 * ArchitecturePipeline — 3D 6-Stage Defense Processing Highway
 * Visualizes data flow through Endpoint Hook, Ingestion Gateway, Schema Normalizer,
 * Sigmar AST Engine, Alert FSM, and Air-Gap Containment during Scene 05 (0.66–0.83).
 */
export class ArchitecturePipeline {
  public group: THREE.Group;
  public stations: THREE.Group[] = [];
  public dataConduit: THREE.Line;
  public stageMarkers: THREE.Mesh[] = [];

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'ArchitecturePipeline';
    this.group.position.set(0, -1.5, -6);
    this.group.visible = false;

    const stages = [
      { name: 'Endpoint Hook', color: colors.primary },
      { name: 'Ingestion Bus', color: colors.primary },
      { name: 'ECS Normalizer', color: colors.secondary },
      { name: 'Sigmar AST Engine', color: colors.primary },
      { name: 'Priority Triage', color: colors.accent },
      { name: 'Air-Gap Containment', color: colors.accent },
    ];

    const points: THREE.Vector3[] = [];

    stages.forEach((stage, i) => {
      const stationGroup = new THREE.Group();
      // Lay out along X axis: -16 to +16
      const x = (i - 2.5) * 6.2;
      const y = Math.sin(i * 0.9) * 1.4;
      const z = (i % 2 === 0 ? 1 : -1) * 1.6;
      const pos = new THREE.Vector3(x, y, z);
      stationGroup.position.copy(pos);
      points.push(pos);

      // 1. Station base pedestal
      const cylGeo = new THREE.CylinderGeometry(1.25, 1.45, 0.45, 16);
      const cylMat = new THREE.MeshStandardMaterial({
        color: colors.surface,
        emissive: stage.color,
        emissiveIntensity: 0.25,
        metalness: 0.85,
        roughness: 0.2,
      });
      const cyl = new THREE.Mesh(cylGeo, cylMat);
      stationGroup.add(cyl);

      // 2. Holographic floating octahedron marker
      const markerGeo = new THREE.OctahedronGeometry(0.72, 0);
      const markerMat = createWireframeMaterial(stage.color, 0.85);
      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.y = 1.45;
      stationGroup.add(marker);
      this.stageMarkers.push(marker);

      // 3. Orbital glow ring
      const ringGeo = new THREE.TorusGeometry(1.6, 0.03, 8, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: stage.color,
        transparent: true,
        opacity: 0.45,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      stationGroup.add(ring);

      this.stations.push(stationGroup);
      this.group.add(stationGroup);
    });

    // Connecting spline line
    const curve = new THREE.CatmullRomCurve3(points);
    const curvePoints = curve.getPoints(90);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(curvePoints);
    const lineMat = new THREE.LineBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });
    this.dataConduit = new THREE.Line(lineGeo, lineMat);
    this.group.add(this.dataConduit);
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    // Visible specifically during Architecture Flow ([0.62, 0.74])
    // Fades before Product Showcase begins at 0.75 to prevent visual clutter
    if (scrollProgress >= 0.62 && scrollProgress <= 0.74) {
      this.group.visible = true;
      const t = (scrollProgress - 0.62) / 0.12;

      // Pan pipeline smoothly across camera field of view
      this.group.position.x = (0.5 - t) * 16;

      if (!isReduced) {
        this.stageMarkers.forEach((marker, idx) => {
          marker.rotation.y = time * 0.9 + idx;
          marker.position.y = 1.45 + Math.sin(time * 2.0 + idx) * 0.12;
        });
      }
    } else {
      this.group.visible = false;
    }
  }
}

