import * as THREE from 'three';
import {
  ThemeColors,
  createCurvedConduit,
  createWireframeMaterial,
  disposeObject3D,
} from './ThreeDObject';
import { worldInteraction } from './WorldInteraction';

interface EvidenceNodeSpec {
  title: string;
  detail: string;
  offset: THREE.Vector3;
  isCritical?: boolean;
}

interface HolographicCardHandle {
  spec: EvidenceNodeSpec;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  anchorMat: THREE.MeshBasicMaterial;
}

/**
 * InvestigationEnvironment — Scene D: Investigation and Analysis (centered around -4.0, 1.7, -80)
 */
export class InvestigationEnvironment {
  public readonly group: THREE.Group;
  public readonly interactiveTargets: THREE.Object3D[] = [];

  private centerPos = new THREE.Vector3(-4.0, 1.7, -80);
  private eventCore: THREE.Group;
  private coreMat: THREE.MeshStandardMaterial;
  private coreCageMat: THREE.MeshBasicMaterial;
  private forensicRing: THREE.Mesh;
  private satellitePanels: THREE.Group[] = [];
  private cardHandles: HolographicCardHandle[] = [];
  private primaryConduitMats: { mat: THREE.LineBasicMaterial; isCritical: boolean }[] = [];
  private crossConduitMats: THREE.LineBasicMaterial[] = [];
  private linkPulses: THREE.InstancedMesh;
  private linkCurves: THREE.CatmullRomCurve3[] = [];
  private pulseOffsets: number[] = [];
  private dummy = new THREE.Object3D();
  private isDark = true;

  constructor(colors: ThemeColors, isMobile = false, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'InvestigationEnvironment';
    this.isDark = isDark;

    // 1. Central Expanded Threat Event Nucleus
    this.eventCore = new THREE.Group();
    this.eventCore.position.copy(this.centerPos);

    this.coreMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x1e2538 : 0xc8d0de,
      emissive: colors.threat,
      emissiveIntensity: isDark ? 0.68 : 0.42,
      metalness: isDark ? 0.85 : 0.4,
      roughness: isDark ? 0.2 : 0.35,
    });
    const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), this.coreMat);
    coreMesh.userData.sxInteract = {
      id: 'inv-core',
      title: 'Suspicious Event Nucleus',
      detail: 'Click any evidence node to inspect',
      kind: 'inv-node',
      nodeIdx: null,
    };
    this.interactiveTargets.push(coreMesh);
    this.eventCore.add(coreMesh);

    this.coreCageMat = createWireframeMaterial(colors.threat, 0.72);
    const coreCage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 0), this.coreCageMat);
    this.eventCore.add(coreCage);

    this.forensicRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.3, 0.03, 8, 72),
      new THREE.MeshBasicMaterial({
        color: isDark ? 0x93c5fd : colors.secondary,
        transparent: true,
        opacity: isDark ? 0.48 : 0.52,
      })
    );
    this.forensicRing.rotation.x = Math.PI / 2 - 0.18;
    this.eventCore.add(this.forensicRing);
    this.group.add(this.eventCore);

    // 2. Five Connected Evidence Nodes in 3D Space
    const specs: EvidenceNodeSpec[] = [
      {
        title: 'EVENT',
        detail: '4688 · Process Access',
        offset: new THREE.Vector3(-3.9, 1.35, 2.2),
      },
      {
        title: 'SOURCE DEVICE',
        detail: 'WIN-SRV-DC01',
        offset: new THREE.Vector3(-3.6, -1.05, -2.1),
      },
      {
        title: 'TIMESTAMP',
        detail: '01:42:18.402 UTC',
        offset: new THREE.Vector3(3.8, 1.4, 1.8),
      },
      {
        title: 'SEVERITY',
        detail: 'CRITICAL · T1003',
        offset: new THREE.Vector3(3.7, -0.95, -2.0),
        isCritical: true,
      },
      {
        title: 'DETECTION RULE',
        detail: 'YAML · SEC-RUL-002',
        offset: new THREE.Vector3(0.1, 2.55, -2.6),
      },
    ];

    specs.forEach((spec, idx) => {
      const worldPos = this.centerPos.clone().add(spec.offset);
      const panelGroup = this.createHolographicCard(spec, idx, colors, isDark);
      panelGroup.position.copy(worldPos);
      this.satellitePanels.push(panelGroup);
      this.group.add(panelGroup);

      const { line, curve } = createCurvedConduit(
        this.centerPos,
        worldPos,
        spec.isCritical ? colors.threat : isDark ? 0x93c5fd : colors.secondary,
        spec.isCritical ? 0.78 : isDark ? 0.52 : 0.56,
        0.45,
        28
      );
      this.primaryConduitMats.push({
        mat: line.material as THREE.LineBasicMaterial,
        isCritical: Boolean(spec.isCritical),
      });
      this.group.add(line);
      this.linkCurves.push(curve);

      const nextSpec = specs[(idx + 1) % specs.length];
      const nextWorldPos = this.centerPos.clone().add(nextSpec.offset);
      const { line: crossLine } = createCurvedConduit(
        worldPos,
        nextWorldPos,
        isDark ? 0x93c5fd : colors.secondary,
        isDark ? 0.24 : 0.3,
        0.2,
        20
      );
      this.crossConduitMats.push(crossLine.material as THREE.LineBasicMaterial);
      this.group.add(crossLine);
    });

    // 3. Instanced correlation pulses
    const pulseCount = isMobile ? 15 : 25;
    for (let i = 0; i < pulseCount; i++) {
      this.pulseOffsets.push(Math.random());
    }
    this.linkPulses = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: isDark ? 0xf2f4f8 : colors.primary }),
      pulseCount
    );
    this.linkPulses.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.linkPulses);
  }

  private drawCardCanvas(
    canvas: HTMLCanvasElement,
    spec: EvidenceNodeSpec,
    isDark: boolean
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = isDark ? 'rgba(23, 20, 22, 0.92)' : 'rgba(255, 240, 220, 0.96)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = spec.isCritical
      ? isDark
        ? '#790B13'
        : '#790B13'
      : isDark
        ? 'rgba(255, 240, 220, 0.42)'
        : 'rgba(23, 20, 22, 0.24)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = spec.isCritical
      ? isDark
        ? '#790B13'
        : '#790B13'
      : isDark
        ? '#FFF0DC'
        : '#4A111A';
    ctx.fillRect(18, 28, 6, canvas.height - 56);

    ctx.font = '600 26px "JetBrains Mono", monospace';
    ctx.fillStyle = spec.isCritical
      ? isDark
        ? '#790B13'
        : '#790B13'
      : isDark
        ? '#FFF0DC'
        : '#4A111A';
    ctx.fillText(spec.title, 42, 68);

    ctx.font = '600 34px Inter, system-ui, sans-serif';
    ctx.fillStyle = isDark ? '#FFF0DC' : '#171416';
    ctx.fillText(spec.detail, 42, 134);
  }

  private createHolographicCard(
    spec: EvidenceNodeSpec,
    idx: number,
    colors: ThemeColors,
    isDark: boolean
  ): THREE.Group {
    const cardGroup = new THREE.Group();
    const width = 2.55;
    const height = 0.98;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 196;
    this.drawCardCanvas(canvas, spec, isDark);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;

    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.98,
        side: THREE.DoubleSide,
      })
    );
    plane.userData.sxInteract = {
      id: `inv-node-${idx}`,
      title: spec.title,
      detail: spec.detail,
      kind: 'inv-node',
      nodeIdx: idx,
    };
    this.interactiveTargets.push(plane);
    cardGroup.add(plane);

    const anchorMat = new THREE.MeshBasicMaterial({
      color: spec.isCritical ? colors.threat : isDark ? 0x93c5fd : 0x1e293b,
    });
    const anchor = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), anchorMat);
    anchor.position.set(0, -height * 0.62, 0);
    cardGroup.add(anchor);

    this.cardHandles.push({ spec, canvas, texture, anchorMat });
    return cardGroup;
  }

  public update(
    elapsed: number,
    delta: number,
    cameraPos: THREE.Vector3,
    isReduced: boolean
  ): void {
    const selectedIdx = worldInteraction.getState().investigationNodeIdx;

    if (!isReduced) {
      this.eventCore.rotation.y = elapsed * 0.22;
      this.forensicRing.rotation.z = elapsed * 0.18;
    }

    this.satellitePanels.forEach((panel, idx) => {
      panel.lookAt(cameraPos.x, panel.position.y, cameraPos.z);
      const isSelected = selectedIdx === idx;
      const targetScale = selectedIdx === null ? 1 : isSelected ? 1.16 : 0.9;
      panel.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);

      if (!isReduced) {
        panel.position.y += Math.sin(elapsed * 1.4 + idx * 1.1) * 0.0012;
      }
    });

    this.primaryConduitMats.forEach(({ mat, isCritical }, idx) => {
      const isSelected = selectedIdx === idx;
      mat.opacity =
        selectedIdx === null
          ? isCritical
            ? 0.78
            : this.isDark
              ? 0.52
              : 0.56
          : isSelected
            ? 0.96
            : 0.22;
    });

    for (let i = 0; i < this.pulseOffsets.length; i++) {
      if (!isReduced) {
        this.pulseOffsets[i] = (this.pulseOffsets[i] + delta * 0.28) % 1;
      }
      const curve = this.linkCurves[i % this.linkCurves.length];
      const pos = curve.getPointAt(this.pulseOffsets[i]);
      this.dummy.position.copy(pos);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.linkPulses.setMatrixAt(i, this.dummy.matrix);
    }
    this.linkPulses.instanceMatrix.needsUpdate = true;
  }

  public setColors(colors: ThemeColors, isDark = true): void {
    this.isDark = isDark;
    this.coreMat.color.setHex(isDark ? 0x1e2538 : 0xc8d0de);
    this.coreMat.emissive.setHex(colors.threat);
    this.coreMat.emissiveIntensity = isDark ? 0.68 : 0.42;
    this.coreCageMat.color.setHex(colors.threat);

    const ringMat = this.forensicRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(isDark ? 0x93c5fd : colors.secondary);
    ringMat.opacity = isDark ? 0.48 : 0.52;

    this.cardHandles.forEach((handle) => {
      this.drawCardCanvas(handle.canvas, handle.spec, isDark);
      handle.texture.needsUpdate = true;
      handle.anchorMat.color.setHex(
        handle.spec.isCritical ? colors.threat : isDark ? 0x93c5fd : 0x1e293b
      );
    });

    this.primaryConduitMats.forEach(({ mat, isCritical }) => {
      mat.color.setHex(isCritical ? colors.threat : isDark ? 0x93c5fd : colors.secondary);
    });

    this.crossConduitMats.forEach((mat) => {
      mat.color.setHex(isDark ? 0x93c5fd : colors.secondary);
      mat.opacity = isDark ? 0.24 : 0.3;
    });

    (this.linkPulses.material as THREE.MeshBasicMaterial).color.setHex(
      isDark ? 0xf2f4f8 : colors.primary
    );
  }

  public dispose(): void {
    disposeObject3D(this.group);
  }
}
