import * as THREE from 'three';
import { ThemeColors, createCurvedLine } from './ThreeDObject';

export interface EndpointNodeDef {
  id: string;
  name: string;
  role: string;
  position: THREE.Vector3;
  status: 'healthy' | 'warning' | 'threat';
  isThreatTarget?: boolean;
}

/**
 * EndpointNodeSystem — Persistent 3D Endpoint Fleet & Network Topography
 * Distributes 24 host nodes through 3D coordinate space with Catmull-Rom conduits,
 * targeting reticles, and status beacons anchored to the central Detection Core.
 */
export class EndpointNodeSystem {
  public group: THREE.Group;
  public nodeMeshes: THREE.Group;
  public connectionLines: THREE.Group;
  public nodes: EndpointNodeDef[] = [];

  private normalNodeMat: THREE.MeshStandardMaterial;
  private threatMat: THREE.MeshStandardMaterial;
  private warningMat: THREE.MeshStandardMaterial;
  private threatEndpointMesh: THREE.Mesh | null = null;

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'EndpointNodeSystem';

    this.nodeMeshes = new THREE.Group();
    this.connectionLines = new THREE.Group();
    this.group.add(this.connectionLines);
    this.group.add(this.nodeMeshes);

    // 1. Host Definitions (24 distinct security endpoints across sovereign network)
    const hostDefs: Omit<EndpointNodeDef, 'position'>[] = [
      { id: 'WIN-SRV-DC01', name: 'WIN-SRV-DC01', role: 'Domain Controller', status: 'threat', isThreatTarget: true },
      { id: 'SECENG-WS01', name: 'SECENG-WS01', role: 'SecOps Workstation', status: 'healthy' },
      { id: 'FIN-WORKSTN', name: 'FIN-WORKSTN', role: 'Financial Systems', status: 'warning' },
      { id: 'SEC-OPS-02', name: 'SEC-OPS-02', role: 'Forensic Lab Node', status: 'healthy' },
      { id: 'KUBE-CP-01', name: 'KUBE-CP-01', role: 'Cluster Control Plane', status: 'healthy' },
      { id: 'KUBE-WRK-01', name: 'KUBE-WRK-01', role: 'Worker Pod Node', status: 'healthy' },
      { id: 'DB-PRIMARY', name: 'DB-PRIMARY', role: 'Telemetry Store', status: 'healthy' },
      { id: 'DB-REPLICA-01', name: 'DB-REPLICA-01', role: 'Forensic Replica', status: 'healthy' },
      { id: 'APP-GW-01', name: 'APP-GW-01', role: 'Local Ingest Bus', status: 'healthy' },
      { id: 'BACKUP-NAS', name: 'BACKUP-NAS', role: 'Air-Gap Spool', status: 'healthy' },
      { id: 'DEV-SRV-04', name: 'DEV-SRV-04', role: 'Build Daemon', status: 'warning' },
      { id: 'EDGE-SENSOR-01', name: 'EDGE-SENSOR-01', role: 'Zero-Egress Probe', status: 'healthy' },
      { id: 'CORP-EXCH-01', name: 'CORP-EXCH-01', role: 'Mail Transport', status: 'healthy' },
      { id: 'AUTH-KDC-01', name: 'AUTH-KDC-01', role: 'Kerberos KDC', status: 'healthy' },
      { id: 'SOC-ANALYST-1', name: 'SOC-ANALYST-1', role: 'Tier 3 Triage', status: 'healthy' },
      { id: 'SOC-ANALYST-2', name: 'SOC-ANALYST-2', role: 'Threat Hunter', status: 'healthy' },
      { id: 'VAULT-HSM-01', name: 'VAULT-HSM-01', role: 'Root Key Store', status: 'healthy' },
      { id: 'LOG-INGEST-01', name: 'LOG-INGEST-01', role: 'Sysmon Parser', status: 'healthy' },
      { id: 'LOG-INGEST-02', name: 'LOG-INGEST-02', role: 'ETW Kernel Hook', status: 'healthy' },
      { id: 'CONTAINMENT-01', name: 'CONTAINMENT-01', role: 'Firewall Daemon', status: 'healthy' },
      { id: 'IR-SANDBOX-01', name: 'IR-SANDBOX-01', role: 'Dynamic Analysis', status: 'warning' },
      { id: 'AIRGAP-GATE-01', name: 'AIRGAP-GATE-01', role: 'Perimeter Barrier', status: 'healthy' },
      { id: 'TIME-SYNC-NTP', name: 'TIME-SYNC-NTP', role: 'Atomic Stratum 1', status: 'healthy' },
      { id: 'DNS-RESOLVER-01', name: 'DNS-RESOLVER-01', role: 'Local DNS Sinkhole', status: 'healthy' },
    ];

    // Seed coordinates with controlled spatial depth behind the camera (z: -24 to +1.5, radius: 10 to 26)
    // Ensures nodes never clip directly into the camera lens in Scene 1 (Hero)
    this.nodes = hostDefs.map((def, i) => {
      let pos: THREE.Vector3;
      if (def.isThreatTarget) {
        // Positioned cleanly in the lower corridor so it doesn't overlap text headlines
        pos = new THREE.Vector3(-12.5, -0.6, -8.0);
      } else {
        const angle = (i / hostDefs.length) * Math.PI * 2;
        const radius = 12 + (i % 4) * 4.2;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle * 2.5) * 3.2 + (i % 2 === 0 ? 0.4 : -1.8);
        const z = -6 - (i % 5) * 3.5 + Math.sin(angle) * 2.5;
        pos = new THREE.Vector3(x, y, z);
      }
      return { ...def, position: pos };
    });

    // 2. Node Materials (Quiet Dark Titanium with pinpoint status accents)
    this.normalNodeMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a22,
      emissive: 0x22222e,
      emissiveIntensity: 0.18,
      metalness: 0.95,
      roughness: 0.25,
    });

    this.threatMat = new THREE.MeshStandardMaterial({
      color: colors.threat,
      emissive: colors.threat,
      emissiveIntensity: 0.75,
      metalness: 0.9,
      roughness: 0.18,
    });

    this.warningMat = new THREE.MeshStandardMaterial({
      color: 0x221e1a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      metalness: 0.9,
      roughness: 0.25,
    });

    // 3. Construct 3D Meshes and Conduits
    const center = new THREE.Vector3(0, 0, 0);

    this.nodes.forEach((node) => {
      const nodeGroup = new THREE.Group();
      nodeGroup.position.copy(node.position);

      const mat = node.status === 'threat'
        ? this.threatMat
        : node.status === 'warning'
          ? this.warningMat
          : this.normalNodeMat;

      // Refined technical dimensions (avoid large bloated spheres)
      const sphereGeo = new THREE.SphereGeometry(node.isThreatTarget ? 0.22 : 0.14, 16, 16);
      const mesh = new THREE.Mesh(sphereGeo, mat);
      nodeGroup.add(mesh);

      if (node.isThreatTarget) {
        this.threatEndpointMesh = mesh;
      }

      // Orbital targeting wireframe ring (hairline reticle)
      const ringGeo = new THREE.RingGeometry(node.isThreatTarget ? 0.36 : 0.22, node.isThreatTarget ? 0.42 : 0.26, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: node.status === 'threat' ? colors.threat : 0x484858,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: node.status === 'threat' ? 0.65 : 0.18,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      nodeGroup.add(ring);

      this.nodeMeshes.add(nodeGroup);

      // Curved conduit to central Detection Core (quiet hairline fiber conduits)
      const line = createCurvedLine(
        node.position,
        center,
        node.status === 'threat' ? colors.threat : 0x2a2a38,
        node.status === 'threat' ? 0.45 : 0.08,
        node.status === 'threat' ? 0.25 : 0.12
      );
      this.connectionLines.add(line);
    });

    // Cross-link nearby peer nodes
    for (let i = 0; i < this.nodes.length; i += 2) {
      const nextIndex = (i + 1) % this.nodes.length;
      const crossLine = createCurvedLine(
        this.nodes[i].position,
        this.nodes[nextIndex].position,
        colors.secondary,
        0.16,
        0.15
      );
      this.connectionLines.add(crossLine);
    }
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    if (!isReduced) {
      // Slow persistent constellation rotation
      this.group.rotation.y = time * 0.025;

      // Pulse threat endpoint during Scene 02 ([0.14, 0.32])
      if (this.threatEndpointMesh && scrollProgress >= 0.14 && scrollProgress <= 0.34) {
        const pulse = 1.0 + Math.sin(time * 8.0) * 0.32;
        this.threatEndpointMesh.scale.set(pulse, pulse, pulse);
      } else if (this.threatEndpointMesh) {
        this.threatEndpointMesh.scale.set(1.0, 1.0, 1.0);
      }

      // Gentle node ring breathing
      this.nodeMeshes.children.forEach((n, idx) => {
        n.rotation.z = time * 0.2 + idx * 0.5;
      });
    }
  }

  public setColors(colors: ThemeColors) {
    this.normalNodeMat.color.setHex(colors.primary);
    this.normalNodeMat.emissive.setHex(colors.primary);
    this.threatMat.color.setHex(colors.threat);
    this.threatMat.emissive.setHex(colors.threat);
  }
}

