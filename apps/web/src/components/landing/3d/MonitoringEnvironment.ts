import * as THREE from 'three';
import {
  ThemeColors,
  HardwareMaterialBundle,
  applyHardwareTheme,
  createCurvedConduit,
  createWorkstationMesh,
  createServerRackMesh,
  createWireframeMaterial,
  disposeObject3D,
} from './ThreeDObject';
import { MonitorFilter, worldInteraction } from './WorldInteraction';

interface TelemetryStream {
  curve: THREE.CatmullRomCurve3;
  progress: number;
  speed: number;
  category: 'devices' | 'activity' | 'events';
}

/**
 * MonitoringEnvironment — Scene B: Continuous Monitoring (centered around -5.5, 0.9, -24)
 */
export class MonitoringEnvironment {
  public readonly group: THREE.Group;
  public readonly interactiveTargets: THREE.Object3D[] = [];

  private collectorGroup: THREE.Group;
  private collectorBodyMat: THREE.MeshStandardMaterial;
  private collectorCageMat: THREE.MeshBasicMaterial;
  private collectorRingMats: THREE.MeshBasicMaterial[] = [];
  private padMat: THREE.MeshStandardMaterial;
  private deviceHalos: THREE.Mesh[] = [];
  private haloColors: number[] = [];
  private conduitMats: { mat: THREE.LineBasicMaterial; isEvent: boolean }[] = [];
  private hardware: HardwareMaterialBundle = {
    chassisMats: [],
    edgeMats: [],
    screenMats: [],
    ledMats: [],
    threatChassisMats: [],
    threatEdgeMats: [],
  };
  private streamPackets: THREE.InstancedMesh;
  private streams: TelemetryStream[] = [];
  private dummy = new THREE.Object3D();

  private collectorHub = new THREE.Vector3(-4.2, 1.35, -25.5);

  constructor(colors: ThemeColors, isMobile = false, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'MonitoringEnvironment';

    // 1. Central SentinelX Collector Hub
    this.collectorGroup = new THREE.Group();
    this.collectorGroup.position.copy(this.collectorHub);

    this.collectorBodyMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x1e273a : 0xc5cddb,
      emissive: isDark ? 0x0f172a : 0x000000,
      emissiveIntensity: isDark ? 0.5 : 0,
      metalness: isDark ? 0.85 : 0.38,
      roughness: isDark ? 0.22 : 0.38,
    });
    const coreBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.15, 2.2, 8),
      this.collectorBodyMat
    );
    coreBody.userData.sxInteract = {
      id: 'mon-collector',
      title: 'Telemetry Collector',
      detail: 'Click to reset stream filter',
      kind: 'monitor-filter',
      filter: 'all' as MonitorFilter,
    };
    this.interactiveTargets.push(coreBody);
    this.collectorGroup.add(coreBody);

    this.collectorCageMat = createWireframeMaterial(colors.primary, isDark ? 0.65 : 0.62);
    const coreCage = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.32, 2.4, 8),
      this.collectorCageMat
    );
    this.collectorGroup.add(coreCage);

    [1.9, 2.65].forEach((r, idx) => {
      const rMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? colors.primary : isDark ? 0x93c5fd : colors.secondary,
        transparent: true,
        opacity: idx === 0 ? 0.78 : isDark ? 0.48 : 0.5,
      });
      this.collectorRingMats.push(rMat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.032, 8, 48), rMat);
      ring.rotation.x = Math.PI / 2 + idx * 0.25;
      this.collectorGroup.add(ring);
    });

    this.group.add(this.collectorGroup);

    // 2. Connected Computer Devices
    const devicePositions = [
      new THREE.Vector3(-12.0, -0.4, -18.5),
      new THREE.Vector3(-13.2, 0.2, -24.5),
      new THREE.Vector3(-11.0, -0.2, -30.5),
      new THREE.Vector3(-5.8, -0.6, -17.0),
      new THREE.Vector3(-0.2, -0.3, -19.5),
      new THREE.Vector3(1.2, 0.1, -27.5),
    ];

    const filterOrder: MonitorFilter[] = ['devices', 'activity', 'events'];
    const filterLabels: Record<string, string> = {
      devices: 'Device Heartbeat Stream',
      activity: 'System Activity Stream',
      events: 'Security Event Channel',
    };

    const padGeo = new THREE.CylinderGeometry(1.1, 1.25, 0.14, 6);
    this.padMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x1b2335 : 0xc4ccd9,
      metalness: isDark ? 0.78 : 0.28,
      roughness: isDark ? 0.28 : 0.45,
    });
    const haloGeo = new THREE.RingGeometry(1.28, 1.4, 24);

    devicePositions.forEach((pos, idx) => {
      const deviceWrap = new THREE.Group();
      deviceWrap.position.copy(pos);

      const pad = new THREE.Mesh(padGeo, this.padMat);
      deviceWrap.add(pad);

      const categoryIdx = idx % 3;
      const filterType = filterOrder[categoryIdx];
      const accentHex = this.resolveHaloColor(categoryIdx, colors, isDark);
      this.haloColors.push(categoryIdx);

      const haloMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isDark ? 0.68 : 0.65,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.09;
      deviceWrap.add(halo);
      this.deviceHalos.push(halo);

      if (idx === 2 || idx === 5) {
        const { group: rack, chassisMat, edgeMat, ledMat } = createServerRackMesh(
          colors,
          1.85,
          isDark,
          false
        );
        this.hardware.chassisMats.push(chassisMat);
        this.hardware.edgeMats.push(edgeMat);
        this.hardware.ledMats.push(ledMat);
        rack.position.y = 0.08;
        rack.lookAt(this.collectorHub.x, 0.08, this.collectorHub.z);
        if (rack.children[0]) {
          rack.children[0].userData.sxInteract = {
            id: `mon-dev-${idx}`,
            title: `Endpoint Node 0${idx + 1}`,
            detail: `Click to focus ${filterLabels[filterType]}`,
            kind: 'monitor-filter',
            filter: filterType,
          };
          this.interactiveTargets.push(rack.children[0]);
        }
        deviceWrap.add(rack);
      } else {
        const { group: ws, chassisMat, screenMat, edgeMat } = createWorkstationMesh(
          colors,
          isDark
        );
        this.hardware.chassisMats.push(chassisMat);
        this.hardware.screenMats.push(screenMat);
        this.hardware.edgeMats.push(edgeMat);
        ws.position.y = 0.08;
        ws.lookAt(this.collectorHub.x, 0.08, this.collectorHub.z);
        if (ws.children[2]) {
          ws.children[2].userData.sxInteract = {
            id: `mon-dev-${idx}`,
            title: `Endpoint Node 0${idx + 1}`,
            detail: `Click to focus ${filterLabels[filterType]}`,
            kind: 'monitor-filter',
            filter: filterType,
          };
          this.interactiveTargets.push(ws.children[2]);
        }
        deviceWrap.add(ws);
      }

      this.group.add(deviceWrap);

      const isEvent = idx % 3 === 2;
      const startPt = pos.clone().add(new THREE.Vector3(0, 0.85, 0));
      const { line, curve } = createCurvedConduit(
        startPt,
        this.collectorHub,
        isEvent ? colors.primary : isDark ? 0x93c5fd : colors.secondary,
        isEvent ? 0.56 : isDark ? 0.36 : 0.38,
        1.6 + (idx % 2) * 0.5,
        36
      );
      this.conduitMats.push({ mat: line.material as THREE.LineBasicMaterial, isEvent });
      this.group.add(line);

      const categories: ('devices' | 'activity' | 'events')[] = ['devices', 'activity', 'events'];
      const packetCount = isMobile ? 3 : 6;
      for (let p = 0; p < packetCount; p++) {
        this.streams.push({
          curve,
          progress: (p / packetCount + idx * 0.11) % 1,
          speed: 0.18 + (p % 3) * 0.045,
          category: categories[(idx + p) % 3],
        });
      }
    });

    // 3. Instanced Activity Packets
    const pktGeo = new THREE.BoxGeometry(0.17, 0.11, 0.28);
    const pktMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
    });
    this.streamPackets = new THREE.InstancedMesh(pktGeo, pktMat, this.streams.length);
    this.streamPackets.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.applyStreamColors(colors, isDark);
    this.group.add(this.streamPackets);
  }

  private resolveHaloColor(categoryIdx: number, colors: ThemeColors, isDark: boolean): number {
    if (categoryIdx === 2) return colors.primary;
    if (categoryIdx === 1) return isDark ? 0x93c5fd : 0x475569;
    return isDark ? 0xf1f5f9 : 0x1e293b;
  }

  private applyStreamColors(colors: ThemeColors, isDark: boolean): void {
    if (!this.streamPackets.instanceColor) return;
    const devColor = new THREE.Color(isDark ? 0x93c5fd : 0x475569);
    const actColor = new THREE.Color(isDark ? 0xf8fafc : 0x161c28);
    const evtColor = new THREE.Color(colors.primary);
    for (let i = 0; i < this.streams.length; i++) {
      const cat = this.streams[i].category;
      this.streamPackets.setColorAt(
        i,
        cat === 'events' ? evtColor : cat === 'activity' ? actColor : devColor
      );
    }
    this.streamPackets.instanceColor.needsUpdate = true;
  }

  public update(elapsed: number, delta: number, isReduced: boolean): void {
    const activeFilter = worldInteraction.getState().monitorFilter;

    if (!isReduced) {
      this.collectorGroup.rotation.y = elapsed * 0.28;
      this.deviceHalos.forEach((halo, idx) => {
        const catOrder: MonitorFilter[] = ['devices', 'activity', 'events'];
        const isMatched = activeFilter === 'all' || activeFilter === catOrder[idx % 3];
        const s = (isMatched ? 1.08 : 0.92) + Math.sin(elapsed * 2.2 + idx * 0.9) * 0.06;
        halo.scale.set(s, s, 1);
      });
    }

    for (let i = 0; i < this.streams.length; i++) {
      const s = this.streams[i];
      const isFocus = activeFilter === 'all' || activeFilter === s.category;
      const speedMult = activeFilter === 'all' ? 1 : isFocus ? 1.65 : 0.45;
      if (!isReduced) {
        s.progress = (s.progress + s.speed * speedMult * delta) % 1;
      }
      const pos = s.curve.getPointAt(s.progress);
      const tangent = s.curve.getTangentAt(s.progress);
      this.dummy.position.copy(pos);
      this.dummy.lookAt(pos.clone().add(tangent));
      const baseScale = s.category === 'events' ? 1.15 : 0.94;
      const scaleMult = activeFilter === 'all' ? 1 : isFocus ? 1.48 : 0.45;
      this.dummy.scale.setScalar(baseScale * scaleMult);
      this.dummy.updateMatrix();
      this.streamPackets.setMatrixAt(i, this.dummy.matrix);
    }
    this.streamPackets.instanceMatrix.needsUpdate = true;
  }

  public setColors(colors: ThemeColors, isDark = true): void {
    applyHardwareTheme(this.hardware, colors, isDark);

    this.collectorBodyMat.color.setHex(isDark ? 0x1e273a : 0xc5cddb);
    this.collectorBodyMat.emissive.setHex(isDark ? 0x0f172a : 0x000000);
    this.collectorBodyMat.emissiveIntensity = isDark ? 0.5 : 0;
    this.collectorBodyMat.metalness = isDark ? 0.85 : 0.38;
    this.collectorBodyMat.roughness = isDark ? 0.22 : 0.38;

    this.collectorCageMat.color.setHex(colors.primary);
    this.collectorCageMat.opacity = isDark ? 0.65 : 0.62;

    this.collectorRingMats.forEach((mat, idx) => {
      mat.color.setHex(idx === 0 ? colors.primary : isDark ? 0x93c5fd : colors.secondary);
      mat.opacity = idx === 0 ? 0.78 : isDark ? 0.48 : 0.5;
    });

    this.padMat.color.setHex(isDark ? 0x1b2335 : 0xc4ccd9);

    this.deviceHalos.forEach((halo, idx) => {
      const mat = halo.material as THREE.MeshBasicMaterial;
      mat.color.setHex(this.resolveHaloColor(this.haloColors[idx], colors, isDark));
      mat.opacity = isDark ? 0.68 : 0.65;
    });

    this.conduitMats.forEach(({ mat, isEvent }) => {
      mat.color.setHex(isEvent ? colors.primary : isDark ? 0x93c5fd : colors.secondary);
      mat.opacity = isEvent ? 0.56 : isDark ? 0.36 : 0.38;
    });

    this.applyStreamColors(colors, isDark);
  }

  public dispose(): void {
    disposeObject3D(this.group);
  }
}
