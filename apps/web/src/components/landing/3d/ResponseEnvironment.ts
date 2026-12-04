import * as THREE from 'three';
import {
  ThemeColors,
  createWireframeMaterial,
  disposeObject3D,
} from './ThreeDObject';
import { worldInteraction } from './WorldInteraction';

const STAGE_META = [
  { title: '01 · Detected', detail: 'Suspicious activity flagged' },
  { title: '02 · Investigated', detail: 'Context & lineage correlated' },
  { title: '03 · Classified', detail: 'Severity & case assigned' },
  { title: '04 · Response Initiated', detail: 'Analyst playbook & containment' },
];

interface ResponseStage {
  meshGroup: THREE.Group;
  pedestalMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshStandardMaterial;
  cageMat: THREE.MeshBasicMaterial;
}

/**
 * ResponseEnvironment — Scene E: Incident Response (centered around 3.2, 1.2, -108)
 */
export class ResponseEnvironment {
  public readonly group: THREE.Group;
  public readonly interactiveTargets: THREE.Object3D[] = [];

  private stages: ResponseStage[] = [];
  private splineCurve: THREE.CatmullRomCurve3;
  private splineLineMat: THREE.LineBasicMaterial;
  private pulseMesh: THREE.InstancedMesh;
  private pulseOffsets: number[] = [];
  private dummy = new THREE.Object3D();

  constructor(colors: ThemeColors, isMobile = false, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'ResponseEnvironment';

    const stageCoords = [
      new THREE.Vector3(-0.6, 0.5, -99.5),
      new THREE.Vector3(2.0, 1.0, -105.0),
      new THREE.Vector3(4.4, 1.4, -110.5),
      new THREE.Vector3(6.2, 1.7, -116.0),
    ];

    const stageColors = this.resolveStageColors(colors, isDark);

    stageCoords.forEach((pos, idx) => {
      const stageGroup = new THREE.Group();
      stageGroup.position.copy(pos);

      const pedestalMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x1b2335 : 0xc5cddb,
        metalness: isDark ? 0.8 : 0.35,
        roughness: isDark ? 0.25 : 0.4,
      });
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.25, 0.28, 6),
        pedestalMat
      );
      stageGroup.add(pedestal);

      const activeColor = stageColors[idx];
      const coreMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x242c3f : 0x334155,
        emissive: activeColor,
        emissiveIntensity: 0.45,
        metalness: isDark ? 0.85 : 0.4,
        roughness: isDark ? 0.2 : 0.35,
      });
      const coreGeo =
        idx === 3
          ? new THREE.OctahedronGeometry(0.65, 1)
          : new THREE.OctahedronGeometry(0.55, 0);
      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.y = 1.25;
      core.userData.sxInteract = {
        id: `resp-stage-${idx}`,
        title: STAGE_META[idx].title,
        detail: STAGE_META[idx].detail,
        kind: 'resp-stage',
        stageIdx: idx,
      };
      this.interactiveTargets.push(core);
      stageGroup.add(core);

      const cageMat = createWireframeMaterial(activeColor, isDark ? 0.42 : 0.44);
      const cage = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), cageMat);
      cage.position.y = 1.25;
      stageGroup.add(cage);

      const ringMat = new THREE.MeshBasicMaterial({
        color: activeColor,
        transparent: true,
        opacity: 0.68,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.032, 8, 36), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.22;
      stageGroup.add(ring);

      this.stages.push({
        meshGroup: stageGroup,
        pedestalMat,
        ringMat,
        coreMat,
        cageMat,
      });
      this.group.add(stageGroup);
    });

    const raisedPts = stageCoords.map((p) => p.clone().add(new THREE.Vector3(0, 1.25, 0)));
    this.splineCurve = new THREE.CatmullRomCurve3(raisedPts);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(this.splineCurve.getPoints(72));
    this.splineLineMat = new THREE.LineBasicMaterial({
      color: colors.accent,
      transparent: true,
      opacity: isDark ? 0.68 : 0.72,
    });
    this.group.add(new THREE.Line(lineGeo, this.splineLineMat));

    const count = isMobile ? 12 : 20;
    for (let i = 0; i < count; i++) {
      this.pulseOffsets.push(i / count);
    }
    this.pulseMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.095, 8, 8),
      new THREE.MeshBasicMaterial({ color: colors.accent }),
      count
    );
    this.pulseMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.pulseMesh);
  }

  private resolveStageColors(colors: ThemeColors, isDark: boolean): number[] {
    return [
      colors.threat,
      isDark ? 0xfbbf24 : 0xd97706,
      isDark ? 0xe0f2fe : 0x1e293b,
      colors.accent,
    ];
  }

  public update(elapsed: number, delta: number, scrollProgress: number, isReduced: boolean): void {
    const override = worldInteraction.getState().responseStageOverride;
    const seqT =
      override !== null
        ? (override + 1) / 4
        : THREE.MathUtils.clamp((scrollProgress - 0.68) / 0.16, 0, 1);

    this.stages.forEach((st, idx) => {
      const threshold = idx / 4;
      const isLit = seqT >= threshold;
      const isExactOverride = override === idx;
      const targetEmissive = isExactOverride ? 1.25 : isLit ? 0.95 : 0.25;
      st.coreMat.emissiveIntensity = THREE.MathUtils.lerp(
        st.coreMat.emissiveIntensity,
        targetEmissive,
        0.1
      );
      st.ringMat.opacity = isLit ? 0.95 : 0.36;

      if (!isReduced) {
        const core = st.meshGroup.children[1];
        const cage = st.meshGroup.children[2];
        if (core) {
          core.rotation.y = elapsed * (isExactOverride ? 1.6 : 0.6 + idx * 0.15);
          core.position.y = 1.25 + Math.sin(elapsed * 2.0 + idx) * 0.08;
        }
        if (cage) {
          cage.rotation.y = -elapsed * 0.4 + idx;
        }
      }
    });

    for (let i = 0; i < this.pulseOffsets.length; i++) {
      if (!isReduced) {
        this.pulseOffsets[i] = (this.pulseOffsets[i] + delta * 0.26) % 1;
      }
      const pos = this.splineCurve.getPointAt(this.pulseOffsets[i]);
      this.dummy.position.copy(pos);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.pulseMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.pulseMesh.instanceMatrix.needsUpdate = true;
  }

  public setColors(colors: ThemeColors, isDark = true): void {
    const stageColors = this.resolveStageColors(colors, isDark);
    this.stages.forEach((st, idx) => {
      const c = stageColors[idx];
      st.pedestalMat.color.setHex(isDark ? 0x1b2335 : 0xc5cddb);
      st.coreMat.color.setHex(isDark ? 0x242c3f : 0x334155);
      st.coreMat.emissive.setHex(c);
      st.cageMat.color.setHex(c);
      st.cageMat.opacity = isDark ? 0.42 : 0.44;
      st.ringMat.color.setHex(c);
    });

    this.splineLineMat.color.setHex(colors.accent);
    this.splineLineMat.opacity = isDark ? 0.68 : 0.72;
    (this.pulseMesh.material as THREE.MeshBasicMaterial).color.setHex(colors.accent);
  }

  public dispose(): void {
    disposeObject3D(this.group);
  }
}
