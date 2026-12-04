import * as THREE from 'three';
import {
  ThemeColors,
  HardwareMaterialBundle,
  applyHardwareTheme,
  createCurvedConduit,
  createServerRackMesh,
  createWorkstationMesh,
  createWireframeMaterial,
  disposeObject3D,
} from './ThreeDObject';
import { worldInteraction } from './WorldInteraction';

const SIGNAL_META = [
  { title: 'Unusual login attempt', detail: 'Event 4625 · Failed logon burst' },
  { title: 'Unknown process', detail: 'Event 4688 · Suspicious execution' },
  { title: 'Unexpected network link', detail: 'IOC Match · Outbound anomaly' },
  { title: 'Suspicious file activity', detail: 'Event 4663 · Sensitive path write' },
];

/**
 * DetectionEnvironment — Scene C: Threat Detection (centered around 6.5, 1.1, -52)
 */
export class DetectionEnvironment {
  public readonly group: THREE.Group;
  public readonly interactiveTargets: THREE.Object3D[] = [];

  private scannerGroup: THREE.Group;
  private nucleusMat: THREE.MeshStandardMaterial;
  private cageMat: THREE.MeshBasicMaterial;
  private scannerRingMats: THREE.MeshBasicMaterial[] = [];
  private neutralConduitMats: THREE.LineBasicMaterial[] = [];
  private threatConduitMats: THREE.LineBasicMaterial[] = [];
  private alertRipples: THREE.Mesh[] = [];
  private signalNodes: THREE.Group[] = [];
  private threatPackets: THREE.InstancedMesh;
  private neutralPackets: THREE.InstancedMesh;
  private hardware: HardwareMaterialBundle = {
    chassisMats: [],
    edgeMats: [],
    screenMats: [],
    ledMats: [],
    threatChassisMats: [],
    threatEdgeMats: [],
  };
  private dummy = new THREE.Object3D();

  private threatCurves: THREE.CatmullRomCurve3[] = [];
  private neutralCurves: THREE.CatmullRomCurve3[] = [];
  private threatOffsets: number[] = [];
  private neutralOffsets: number[] = [];

  private compromisedPos = new THREE.Vector3(8.2, -0.4, -53.5);
  private scannerPos = new THREE.Vector3(4.2, 1.5, -49.5);
  private isDark = true;

  constructor(colors: ThemeColors, isMobile = false, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'DetectionEnvironment';
    this.isDark = isDark;

    // 1. Neutral background endpoints continuing normal activity
    const normalHosts = [
      new THREE.Vector3(1.2, -0.6, -47.0),
      new THREE.Vector3(11.6, -0.5, -46.5),
      new THREE.Vector3(10.8, -0.6, -58.5),
    ];

    normalHosts.forEach((pos) => {
      const { group: ws, chassisMat, screenMat, edgeMat } = createWorkstationMesh(colors, isDark);
      this.hardware.chassisMats.push(chassisMat);
      this.hardware.screenMats.push(screenMat);
      this.hardware.edgeMats.push(edgeMat);
      ws.position.copy(pos);
      ws.lookAt(this.scannerPos.x, pos.y, this.scannerPos.z);
      this.group.add(ws);

      const { line, curve } = createCurvedConduit(
        pos.clone().add(new THREE.Vector3(0, 0.75, 0)),
        this.scannerPos,
        isDark ? 0x93c5fd : colors.secondary,
        isDark ? 0.28 : 0.34,
        1.2,
        28
      );
      this.neutralConduitMats.push(line.material as THREE.LineBasicMaterial);
      this.group.add(line);
      this.neutralCurves.push(curve);
    });

    // 2. Compromised / Anomalous Endpoint Tower emitting Red Threat Signal
    const { group: threatRack, chassisMat, edgeMat, ledMat } = createServerRackMesh(
      colors,
      2.7,
      isDark,
      true
    );
    this.hardware.threatChassisMats.push(chassisMat);
    this.hardware.threatEdgeMats.push(edgeMat);
    this.hardware.ledMats.push(ledMat);
    threatRack.position.copy(this.compromisedPos);
    threatRack.lookAt(this.scannerPos.x, this.compromisedPos.y, this.scannerPos.z);
    if (threatRack.children[0]) {
      threatRack.children[0].userData.sxInteract = {
        id: 'detect-host',
        title: 'WIN-SRV-DC01',
        detail: 'Anomalous host generating alerts',
        kind: 'detect-signal',
        signalIdx: 0,
      };
      this.interactiveTargets.push(threatRack.children[0]);
    }
    this.group.add(threatRack);

    for (let r = 0; r < 3; r++) {
      const rippleGeo = new THREE.RingGeometry(1.1, 1.28, 36);
      const rippleMat = new THREE.MeshBasicMaterial({
        color: colors.threat,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const ripple = new THREE.Mesh(rippleGeo, rippleMat);
      ripple.position.set(this.compromisedPos.x, -0.32, this.compromisedPos.z);
      ripple.rotation.x = Math.PI / 2;
      this.alertRipples.push(ripple);
      this.group.add(ripple);
    }

    // 3. SentinelX Detection Scanner Ring intercepting the suspicious signal
    this.scannerGroup = new THREE.Group();
    this.scannerGroup.position.copy(this.scannerPos);

    this.nucleusMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x1e2538 : 0xc6cddb,
      emissive: colors.threat,
      emissiveIntensity: isDark ? 0.65 : 0.4,
      metalness: isDark ? 0.85 : 0.4,
      roughness: isDark ? 0.2 : 0.35,
    });
    const nucleus = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), this.nucleusMat);
    this.scannerGroup.add(nucleus);

    this.cageMat = createWireframeMaterial(colors.threat, 0.72);
    const innerCage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0), this.cageMat);
    this.scannerGroup.add(innerCage);

    [1.65, 2.2].forEach((radius, idx) => {
      const rMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? colors.threat : isDark ? 0x93c5fd : colors.secondary,
        transparent: true,
        opacity: idx === 0 ? 0.9 : isDark ? 0.56 : 0.62,
      });
      this.scannerRingMats.push(rMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.036, 10, 48), rMat);
      ring.rotation.x = idx === 0 ? Math.PI / 3 : -Math.PI / 4;
      this.scannerGroup.add(ring);
    });
    this.group.add(this.scannerGroup);

    const hostTop = this.compromisedPos.clone().add(new THREE.Vector3(0, 2.1, 0));
    const { line: mainThreatLine, curve: mainThreatCurve } = createCurvedConduit(
      hostTop,
      this.scannerPos,
      colors.threat,
      0.85,
      1.6,
      40
    );
    this.threatConduitMats.push(mainThreatLine.material as THREE.LineBasicMaterial);
    this.group.add(mainThreatLine);
    this.threatCurves.push(mainThreatCurve);

    // 4. Four Suspicious Activity Signal Beacons (clickable & hoverable)
    const beaconOffsets = [
      new THREE.Vector3(5.6, 2.8, -56.5),
      new THREE.Vector3(10.8, 2.6, -55.0),
      new THREE.Vector3(10.2, 1.9, -49.5),
      new THREE.Vector3(6.4, 3.2, -51.0),
    ];

    const beaconGeo = new THREE.OctahedronGeometry(0.32, 0);
    const beaconRingGeo = new THREE.TorusGeometry(0.5, 0.024, 8, 24);

    beaconOffsets.forEach((bPos, idx) => {
      const beaconGroup = new THREE.Group();
      beaconGroup.position.copy(bPos);

      const core = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: colors.threat }));
      core.userData.sxInteract = {
        id: `detect-signal-${idx}`,
        title: SIGNAL_META[idx].title,
        detail: SIGNAL_META[idx].detail,
        kind: 'detect-signal',
        signalIdx: idx,
      };
      this.interactiveTargets.push(core);
      beaconGroup.add(core);

      const bRing = new THREE.Mesh(
        beaconRingGeo,
        new THREE.MeshBasicMaterial({
          color: colors.threat,
          transparent: true,
          opacity: 0.78,
        })
      );
      bRing.rotation.x = Math.PI / 2;
      beaconGroup.add(bRing);

      this.signalNodes.push(beaconGroup);
      this.group.add(beaconGroup);

      const { line, curve } = createCurvedConduit(
        hostTop,
        bPos,
        colors.threat,
        isDark ? 0.56 : 0.62,
        0.7,
        24
      );
      this.threatConduitMats.push(line.material as THREE.LineBasicMaterial);
      this.group.add(line);
      this.threatCurves.push(curve);
    });

    // 5. Instanced Threat & Neutral Packets
    const threatCount = isMobile ? 16 : 32;
    for (let i = 0; i < threatCount; i++) {
      this.threatOffsets.push(Math.random());
    }
    this.threatPackets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshBasicMaterial({ color: colors.threat }),
      threatCount
    );
    this.threatPackets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.threatPackets);

    const neutralCount = isMobile ? 12 : 24;
    for (let i = 0; i < neutralCount; i++) {
      this.neutralOffsets.push(Math.random());
    }
    this.neutralPackets = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.085, 8, 8),
      new THREE.MeshBasicMaterial({
        color: isDark ? 0xe0f2fe : 0x1e293b,
        transparent: true,
        opacity: isDark ? 0.88 : 0.88,
      }),
      neutralCount
    );
    this.neutralPackets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.neutralPackets);
  }

  public update(elapsed: number, delta: number, scrollProgress: number, isReduced: boolean): void {
    const activeIntensity = Math.max(0.25, 1 - Math.abs(scrollProgress - 0.43) / 0.22);
    const selectedSignal = worldInteraction.getState().detectionSignalIdx;

    if (!isReduced) {
      this.scannerGroup.rotation.y = elapsed * (selectedSignal !== null ? 1.1 : 0.55);
      if (this.scannerGroup.children[2]) {
        this.scannerGroup.children[2].rotation.z = elapsed * 1.1;
      }
      if (this.scannerGroup.children[3]) {
        this.scannerGroup.children[3].rotation.y = -elapsed * 0.8;
      }

      const maxRippleAlpha = this.isDark ? 0.78 : 0.82;
      this.alertRipples.forEach((ripple, idx) => {
        const phase = (elapsed * 0.55 + idx * 0.33) % 1;
        const scale = 1.0 + phase * (selectedSignal !== null ? 3.0 : 2.4);
        ripple.scale.set(scale, scale, 1);
        (ripple.material as THREE.MeshBasicMaterial).opacity =
          (1 - phase) * maxRippleAlpha * activeIntensity;
      });

      this.signalNodes.forEach((node, idx) => {
        const isSelected = selectedSignal === idx;
        const targetScale = selectedSignal === null ? 1 : isSelected ? 1.45 : 0.78;
        node.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
        node.rotation.y = elapsed * (isSelected ? 2.4 : 0.9) + idx;
        node.position.y += Math.sin(elapsed * 2.4 + idx * 1.3) * 0.0025;
      });
    }

    for (let i = 0; i < this.threatOffsets.length; i++) {
      if (!isReduced) {
        this.threatOffsets[i] = (this.threatOffsets[i] + delta * 0.34) % 1;
      }
      const curve = this.threatCurves[i % this.threatCurves.length];
      const pos = curve.getPointAt(this.threatOffsets[i]);
      this.dummy.position.copy(pos);
      this.dummy.scale.setScalar(0.92 + activeIntensity * 0.38);
      this.dummy.updateMatrix();
      this.threatPackets.setMatrixAt(i, this.dummy.matrix);
    }
    this.threatPackets.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.neutralOffsets.length; i++) {
      if (!isReduced) {
        this.neutralOffsets[i] = (this.neutralOffsets[i] + delta * 0.18) % 1;
      }
      const curve = this.neutralCurves[i % this.neutralCurves.length];
      const pos = curve.getPointAt(this.neutralOffsets[i]);
      this.dummy.position.copy(pos);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.neutralPackets.setMatrixAt(i, this.dummy.matrix);
    }
    this.neutralPackets.instanceMatrix.needsUpdate = true;
  }

  public setColors(colors: ThemeColors, isDark = true): void {
    this.isDark = isDark;
    applyHardwareTheme(this.hardware, colors, isDark);

    this.nucleusMat.color.setHex(isDark ? 0x1e2538 : 0xc6cddb);
    this.nucleusMat.emissive.setHex(colors.threat);
    this.nucleusMat.emissiveIntensity = isDark ? 0.65 : 0.4;
    this.cageMat.color.setHex(colors.threat);

    this.scannerRingMats.forEach((mat, idx) => {
      mat.color.setHex(idx === 0 ? colors.threat : isDark ? 0x93c5fd : colors.secondary);
      mat.opacity = idx === 0 ? 0.9 : isDark ? 0.56 : 0.62;
    });

    this.neutralConduitMats.forEach((mat) => {
      mat.color.setHex(isDark ? 0x93c5fd : colors.secondary);
      mat.opacity = isDark ? 0.28 : 0.34;
    });
    this.threatConduitMats.forEach((mat, idx) => {
      mat.color.setHex(colors.threat);
      mat.opacity = idx === 0 ? 0.85 : isDark ? 0.56 : 0.62;
    });

    this.alertRipples.forEach((r) => {
      (r.material as THREE.MeshBasicMaterial).color.setHex(colors.threat);
    });

    (this.threatPackets.material as THREE.MeshBasicMaterial).color.setHex(colors.threat);
    const nMat = this.neutralPackets.material as THREE.MeshBasicMaterial;
    nMat.color.setHex(isDark ? 0xe0f2fe : 0x1e293b);
    nMat.opacity = 0.88;
  }

  public dispose(): void {
    disposeObject3D(this.group);
  }
}
