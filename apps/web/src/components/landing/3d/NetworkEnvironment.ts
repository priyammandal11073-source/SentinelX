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

interface PacketTrack {
  curve: THREE.CatmullRomCurve3;
  progress: number;
  speed: number;
  scale: number;
}

/**
 * NetworkEnvironment — Scene A: The Digital World (centered around z: 0..14)
 */
export class NetworkEnvironment {
  public readonly group: THREE.Group;
  public readonly interactiveTargets: THREE.Object3D[] = [];

  private nexusRings: THREE.Group;
  private relayNodes: THREE.Group;
  private ringMat: THREE.MeshBasicMaterial;
  private latticeMat: THREE.MeshBasicMaterial;
  private relayMat: THREE.MeshStandardMaterial;
  private highlightConduitMats: THREE.LineBasicMaterial[] = [];
  private secondaryConduitMats: THREE.LineBasicMaterial[] = [];
  private hardware: HardwareMaterialBundle = {
    chassisMats: [],
    edgeMats: [],
    screenMats: [],
    ledMats: [],
    threatChassisMats: [],
    threatEdgeMats: [],
  };
  private packetMesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private packetTracks: PacketTrack[] = [];
  private burstBoost = 0;

  constructor(colors: ThemeColors, isMobile = false, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'NetworkEnvironment';

    // 1. Central SentinelX Horizon Rings framing the entrance
    this.nexusRings = new THREE.Group();
    this.nexusRings.position.set(0, 0.6, 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: isDark ? 0.52 : 0.42,
      depthWrite: false,
    });

    [5.2, 8.8, 13.4].forEach((radius, i) => {
      const geo = new THREE.TorusGeometry(radius, 0.028, 8, 84);
      const mesh = new THREE.Mesh(geo, this.ringMat);
      mesh.rotation.x = Math.PI / 2 + (i - 1) * 0.12;
      mesh.rotation.y = i * 0.2;
      this.nexusRings.add(mesh);
    });

    this.latticeMat = createWireframeMaterial(colors.primary, isDark ? 0.58 : 0.44);
    const coreLattice = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), this.latticeMat);
    coreLattice.userData.sxInteract = {
      id: 'world-nexus',
      title: 'SentinelX Network Core',
      detail: 'Click to pulse telemetry sweep',
      kind: 'world-pulse',
    };
    this.interactiveTargets.push(coreLattice);
    this.nexusRings.add(coreLattice);
    this.group.add(this.nexusRings);

    // 2. Server Racks & Endpoint Computers
    const serverCoords = [
      new THREE.Vector3(-8.5, -2.2, 6),
      new THREE.Vector3(8.5, -2.2, 6),
      new THREE.Vector3(-12.0, -2.2, -2),
      new THREE.Vector3(12.0, -2.2, -2),
    ];

    const deviceAnchors: THREE.Vector3[] = [];

    serverCoords.forEach((pos, idx) => {
      const { group: rack, chassisMat, edgeMat, ledMat } = createServerRackMesh(
        colors,
        2.6 + (idx % 2) * 0.6,
        isDark
      );
      this.hardware.chassisMats.push(chassisMat);
      this.hardware.edgeMats.push(edgeMat);
      this.hardware.ledMats.push(ledMat);
      rack.position.copy(pos);
      rack.lookAt(0, pos.y, 4);
      const hitMesh = rack.children[0];
      if (hitMesh) {
        hitMesh.userData.sxInteract = {
          id: `world-srv-${idx}`,
          title: `Core Server 0${idx + 1}`,
          detail: 'Protected host infrastructure',
          kind: 'world-pulse',
        };
        this.interactiveTargets.push(hitMesh);
      }
      this.group.add(rack);
      deviceAnchors.push(pos.clone().add(new THREE.Vector3(0, 1.8, 0)));
    });

    const terminalCoords = [
      new THREE.Vector3(-5.2, -1.6, 12.5),
      new THREE.Vector3(5.2, -1.6, 12.5),
      new THREE.Vector3(-9.5, -1.6, 11.0),
      new THREE.Vector3(9.5, -1.6, 11.0),
    ];

    terminalCoords.forEach((pos, idx) => {
      const { group: ws, chassisMat, screenMat, edgeMat } = createWorkstationMesh(colors, isDark);
      this.hardware.chassisMats.push(chassisMat);
      this.hardware.screenMats.push(screenMat);
      this.hardware.edgeMats.push(edgeMat);
      ws.position.copy(pos);
      ws.lookAt(0, pos.y, 2);
      const hitMesh = ws.children[2];
      if (hitMesh) {
        hitMesh.userData.sxInteract = {
          id: `world-ws-${idx}`,
          title: `Workstation 0${idx + 1}`,
          detail: 'Connected endpoint telemetry',
          kind: 'world-pulse',
        };
        this.interactiveTargets.push(hitMesh);
      }
      this.group.add(ws);
      deviceAnchors.push(pos.clone().add(new THREE.Vector3(0, 0.7, 0)));
    });

    // 3. Elevated Network Relay Nodes
    this.relayNodes = new THREE.Group();
    const relayCoords = [
      new THREE.Vector3(-6.5, 4.2, 2),
      new THREE.Vector3(6.5, 4.4, 2),
      new THREE.Vector3(0, 5.4, -3),
      new THREE.Vector3(-11.0, 2.8, 8),
      new THREE.Vector3(11.0, 2.8, 8),
    ];

    const relayGeo = new THREE.OctahedronGeometry(0.4, 0);
    this.relayMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x64748b : 0x334155,
      emissive: isDark ? 0x93c5fd : colors.secondary,
      emissiveIntensity: isDark ? 0.55 : 0.12,
      metalness: isDark ? 0.85 : 0.45,
      roughness: isDark ? 0.2 : 0.35,
    });

    relayCoords.forEach((pos, idx) => {
      const node = new THREE.Mesh(relayGeo, this.relayMat);
      node.position.copy(pos);
      node.userData.sxInteract = {
        id: `world-relay-${idx}`,
        title: `Relay Gateway 0${idx + 1}`,
        detail: 'Low-latency telemetry relay',
        kind: 'world-pulse',
      };
      this.interactiveTargets.push(node);
      this.relayNodes.add(node);
      deviceAnchors.push(pos.clone());
    });
    this.group.add(this.relayNodes);

    // 4. Interconnected Fiber Conduits & Travelling Data Packets
    const nexusCenter = new THREE.Vector3(0, 0.6, 2);
    deviceAnchors.forEach((anchor, i) => {
      const isHighlight = i % 4 === 0;
      const { line, curve } = createCurvedConduit(
        anchor,
        nexusCenter,
        isHighlight ? colors.primary : isDark ? 0x93c5fd : colors.secondary,
        isHighlight ? (isDark ? 0.52 : 0.48) : isDark ? 0.3 : 0.32,
        1.4 + (i % 3) * 0.4,
        32
      );
      const mat = line.material as THREE.LineBasicMaterial;
      if (isHighlight) this.highlightConduitMats.push(mat);
      else this.secondaryConduitMats.push(mat);
      this.group.add(line);

      const perLine = isMobile ? 2 : 4;
      for (let p = 0; p < perLine; p++) {
        this.packetTracks.push({
          curve,
          progress: (p / perLine + i * 0.13) % 1,
          speed: 0.14 + (i % 3) * 0.04,
          scale: isHighlight ? 1.2 : 0.9,
        });
      }
    });

    for (let i = 0; i < deviceAnchors.length; i += 2) {
      const next = deviceAnchors[(i + 3) % deviceAnchors.length];
      const { line, curve } = createCurvedConduit(
        deviceAnchors[i],
        next,
        isDark ? 0x93c5fd : colors.secondary,
        isDark ? 0.22 : 0.26,
        0.9,
        24
      );
      this.secondaryConduitMats.push(line.material as THREE.LineBasicMaterial);
      this.group.add(line);

      this.packetTracks.push({
        curve,
        progress: (i * 0.19) % 1,
        speed: 0.12,
        scale: 0.8,
      });
    }

    const packetGeo = new THREE.SphereGeometry(0.095, 8, 8);
    const packetMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    this.packetMesh = new THREE.InstancedMesh(packetGeo, packetMat, this.packetTracks.length);
    this.packetMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.applyPacketColors(colors, isDark);
    this.group.add(this.packetMesh);
  }

  public triggerPulse(): void {
    this.burstBoost = 1.0;
  }

  private applyPacketColors(colors: ThemeColors, isDark: boolean): void {
    if (!this.packetMesh.instanceColor) return;
    const redColor = new THREE.Color(colors.primary);
    const neutralColor = new THREE.Color(isDark ? 0xe0f2fe : 0x1e293b);
    for (let i = 0; i < this.packetTracks.length; i++) {
      this.packetMesh.setColorAt(i, i % 5 === 0 ? redColor : neutralColor);
    }
    this.packetMesh.instanceColor.needsUpdate = true;
  }

  public update(elapsed: number, delta: number, isReduced: boolean): void {
    this.burstBoost = Math.max(0, this.burstBoost - delta * 1.4);

    if (!isReduced) {
      this.nexusRings.rotation.y = elapsed * (0.12 + this.burstBoost * 0.35);
      this.nexusRings.children.forEach((child, idx) => {
        if (idx < 3) {
          child.rotation.z = elapsed * (0.06 + idx * 0.03) * (idx % 2 === 0 ? 1 : -1);
        }
      });

      this.relayNodes.children.forEach((node, idx) => {
        node.rotation.y = elapsed * 0.5 + idx;
        node.rotation.x = elapsed * 0.3 + idx * 0.4;
      });
    }

    const speedMult = 1 + this.burstBoost * 2.4;
    const scaleMult = 1 + this.burstBoost * 0.45;
    for (let i = 0; i < this.packetTracks.length; i++) {
      const track = this.packetTracks[i];
      if (!isReduced) {
        track.progress = (track.progress + track.speed * speedMult * delta) % 1;
      }
      const pos = track.curve.getPointAt(track.progress);
      this.dummy.position.copy(pos);
      this.dummy.scale.setScalar(track.scale * scaleMult);
      this.dummy.updateMatrix();
      this.packetMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.packetMesh.instanceMatrix.needsUpdate = true;
  }

  public setColors(colors: ThemeColors, isDark = true): void {
    applyHardwareTheme(this.hardware, colors, isDark);

    this.ringMat.color.setHex(colors.primary);
    this.ringMat.opacity = isDark ? 0.52 : 0.42;

    this.latticeMat.color.setHex(colors.primary);
    this.latticeMat.opacity = isDark ? 0.58 : 0.44;

    this.relayMat.color.setHex(isDark ? 0x64748b : 0x334155);
    this.relayMat.emissive.setHex(isDark ? 0x93c5fd : colors.secondary);
    this.relayMat.emissiveIntensity = isDark ? 0.55 : 0.12;

    this.highlightConduitMats.forEach((mat) => {
      mat.color.setHex(colors.primary);
      mat.opacity = isDark ? 0.52 : 0.48;
    });
    this.secondaryConduitMats.forEach((mat) => {
      mat.color.setHex(isDark ? 0x93c5fd : colors.secondary);
      mat.opacity = isDark ? 0.28 : 0.28;
    });

    this.applyPacketColors(colors, isDark);
  }

  public dispose(): void {
    disposeObject3D(this.group);
  }
}
