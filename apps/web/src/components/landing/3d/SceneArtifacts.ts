import * as THREE from 'three';
import { ThemeColors, createWireframeMaterial } from './ThreeDObject';

/**
 * PipelineHighway — Scene 05: 3D 6-Stage Defense Pipeline
 */
export class PipelineHighway {
  public group: THREE.Group;
  public stations: THREE.Group[] = [];
  public dataConduit: THREE.Line;

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'PipelineHighway';
    this.group.position.set(0, -2, -10);
    this.group.visible = false;

    const stageNames = [
      'Endpoint Hook',
      'Ingest Gateway',
      'ECS Storage',
      'AST Evaluator',
      'Alert FSM',
      'Auto-Containment'
    ];

    const points: THREE.Vector3[] = [];

    stageNames.forEach((_name, i) => {
      const stationGroup = new THREE.Group();
      // Lay out along X axis: -15 to +15
      const x = (i - 2.5) * 6.5;
      const y = Math.sin(i * 0.8) * 1.5;
      const z = (i % 2 === 0 ? 1 : -1) * 1.5;
      const pos = new THREE.Vector3(x, y, z);
      stationGroup.position.copy(pos);
      points.push(pos);

      // Station pedestal / pedestal cylinder
      const cylGeo = new THREE.CylinderGeometry(1.2, 1.4, 0.4, 16);
      const cylMat = new THREE.MeshStandardMaterial({
        color: colors.surface,
        emissive: colors.primary,
        emissiveIntensity: 0.2,
        metalness: 0.8,
        roughness: 0.2,
      });
      const cyl = new THREE.Mesh(cylGeo, cylMat);
      stationGroup.add(cyl);

      // Floating holographic technical marker
      const markerGeo = new THREE.OctahedronGeometry(0.7, 0);
      const markerMat = createWireframeMaterial(colors.primary, 0.8);
      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.y = 1.4;
      stationGroup.add(marker);

      // Pulse ring around active station
      const ringGeo = new THREE.TorusGeometry(1.5, 0.03, 8, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: colors.primary,
        transparent: true,
        opacity: 0.5,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      stationGroup.add(ring);

      this.stations.push(stationGroup);
      this.group.add(stationGroup);
    });

    // Spline line connecting the 6 stations
    const curve = new THREE.CatmullRomCurve3(points);
    const curvePoints = curve.getPoints(80);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(curvePoints);
    const lineMat = new THREE.LineBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
    });
    this.dataConduit = new THREE.Line(lineGeo, lineMat);
    this.group.add(this.dataConduit);
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    // Visible during Scene 05 ([0.48, 0.68])
    if (scrollProgress >= 0.46 && scrollProgress <= 0.68) {
      this.group.visible = true;
      const t = (scrollProgress - 0.46) / 0.22;
      // Pan pipeline across screen
      this.group.position.x = (0.5 - t) * 18;

      if (!isReduced) {
        this.stations.forEach((s, idx) => {
          const marker = s.children[1];
          if (marker) marker.rotation.y = time * 0.8 + idx;
        });
      }
    } else {
      this.group.visible = false;
    }
  }
}

/**
 * DashboardPortal — Scene 06: Emerging 3D Console Prism
 */
export class DashboardPortal {
  public group: THREE.Group;
  public frameMesh: THREE.Mesh;
  public screenMesh: THREE.Mesh;

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'DashboardPortal';
    this.group.visible = false;

    // Dimensional console window frame (width: 14, height: 8.5, depth: 0.5)
    const frameGeo = new THREE.BoxGeometry(14, 8.5, 0.4);
    const frameMat = new THREE.MeshStandardMaterial({
      color: colors.surface,
      metalness: 0.9,
      roughness: 0.2,
      wireframe: true,
    });
    this.frameMesh = new THREE.Mesh(frameGeo, frameMat);
    this.group.add(this.frameMesh);

    // Glowing screen plane
    const screenGeo = new THREE.PlaneGeometry(13.6, 8.1);
    const screenMat = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
    });
    this.screenMesh = new THREE.Mesh(screenGeo, screenMat);
    this.screenMesh.position.z = 0.21;
    this.group.add(this.screenMesh);
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    // Visible during Scene 06 ([0.64, 0.80])
    if (scrollProgress >= 0.62 && scrollProgress <= 0.80) {
      this.group.visible = true;
      const t = Math.min(1, Math.max(0, (scrollProgress - 0.62) / 0.16));

      // Emerges from z: -25 to z: 2.0 with perspective tilt
      const z = THREE.MathUtils.lerp(-22, 2.0, t);
      this.group.position.set(0, 0, z);

      if (!isReduced) {
        // Rotates from 18deg tilt into flat readable position
        this.group.rotation.y = THREE.MathUtils.degToRad((1 - t) * 16 + Math.sin(time * 0.5) * 1.5);
        this.group.rotation.x = THREE.MathUtils.degToRad((1 - t) * -8);
      }
    } else {
      this.group.visible = false;
    }
  }
}

/**
 * FortressDome — Scene 07: 3D Air-Gapped Sovereign Fortress
 */
export class FortressDome {
  public group: THREE.Group;
  public domeMesh: THREE.Mesh;
  public severedSatellite: THREE.Group;
  public severedBeam: THREE.Line;

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'FortressDome';
    this.group.visible = false;

    // 1. Geodesic Air-Gap Perimeter Dome (Radius 8.5)
    const domeGeo = new THREE.IcosahedronGeometry(8.5, 2);
    const domeMat = createWireframeMaterial(colors.accent, 0.45);
    this.domeMesh = new THREE.Mesh(domeGeo, domeMat);
    this.group.add(this.domeMesh);

    // 2. Severed External WAN Satellite at (x: 16, y: 8, z: -8)
    this.severedSatellite = new THREE.Group();
    this.severedSatellite.position.set(15, 6, -6);

    const satGeo = new THREE.BoxGeometry(1.6, 1.2, 1.2);
    const satMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      wireframe: true,
    });
    const satMesh = new THREE.Mesh(satGeo, satMat);
    this.severedSatellite.add(satMesh);

    // Solar panels
    const panelGeo = new THREE.BoxGeometry(3.6, 0.1, 1.0);
    const panelMat = new THREE.MeshBasicMaterial({ color: 0x334155, wireframe: true });
    const panel = new THREE.Mesh(panelGeo, panelMat);
    this.severedSatellite.add(panel);
    this.group.add(this.severedSatellite);

    // 3. Severed link beam (dashed red line)
    const beamPoints = [
      new THREE.Vector3(7.0, 3.5, -2.5),
      new THREE.Vector3(14.0, 5.5, -5.5),
    ];
    const beamGeo = new THREE.BufferGeometry().setFromPoints(beamPoints);
    const beamMat = new THREE.LineDashedMaterial({
      color: colors.threat,
      dashSize: 0.6,
      gapSize: 0.4,
      transparent: true,
      opacity: 0.7,
    });
    this.severedBeam = new THREE.Line(beamGeo, beamMat);
    this.severedBeam.computeLineDistances();
    this.group.add(this.severedBeam);
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    // Visible during Scene 07 ([0.76, 0.92])
    if (scrollProgress >= 0.75 && scrollProgress <= 0.92) {
      this.group.visible = true;
      if (!isReduced) {
        this.domeMesh.rotation.y = time * 0.05;
        this.severedSatellite.rotation.y = time * 0.2;
      }
    } else {
      this.group.visible = false;
    }
  }
}

/**
 * CapabilitiesTheater — Scene 04: 3D Capabilities Interactive Instruments
 */
export class CapabilitiesTheater {
  public group: THREE.Group;
  public orbitingFleet: THREE.Group;
  public radarCone: THREE.Mesh;
  public triagePrism: THREE.Mesh;

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'CapabilitiesTheater';
    this.group.visible = false;
    this.group.position.set(0, 0, 0);

    // 1. Orbiting Fleet (Capability 1: Endpoint Monitoring)
    this.orbitingFleet = new THREE.Group();
    const count = 6;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const r = 7.5;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      const node = new THREE.Group();
      node.position.set(x, (i % 2 === 0 ? 1 : -1) * 1.2, z);

      const sphereGeo = new THREE.SphereGeometry(0.35, 12, 12);
      const sphereMat = new THREE.MeshStandardMaterial({
        color: colors.primary,
        emissive: colors.primary,
        emissiveIntensity: 0.6,
      });
      const sphere = new THREE.Mesh(sphereGeo, sphereMat);
      node.add(sphere);

      const ringGeo = new THREE.RingGeometry(0.5, 0.6, 16);
      const ringMat = new THREE.MeshBasicMaterial({ color: colors.primary, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      node.add(ring);

      this.orbitingFleet.add(node);
    }
    this.group.add(this.orbitingFleet);

    // 2. Volumetric Scanning Radar Cone (Capability 3: Threat Detection)
    const coneGeo = new THREE.ConeGeometry(5.0, 8.0, 32, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: colors.secondary,
      transparent: true,
      opacity: 0.15,
      wireframe: true,
      blending: THREE.AdditiveBlending,
    });
    this.radarCone = new THREE.Mesh(coneGeo, coneMat);
    this.radarCone.rotation.x = Math.PI / 2;
    this.group.add(this.radarCone);

    // 3. 3D Triage Prism (Capability 4: Alert Management)
    const prismGeo = new THREE.OctahedronGeometry(2.0, 0);
    const prismMat = createWireframeMaterial(colors.primary, 0.7);
    this.triagePrism = new THREE.Mesh(prismGeo, prismMat);
    this.triagePrism.position.set(0, 3.5, 0);
    this.group.add(this.triagePrism);
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    // Visible during Scene 04 ([0.36, 0.52])
    if (scrollProgress >= 0.36 && scrollProgress <= 0.52) {
      this.group.visible = true;
      if (!isReduced) {
        this.orbitingFleet.rotation.y = time * 0.4;
        this.radarCone.rotation.z = time * 0.8;
        this.triagePrism.rotation.y = time * 0.6;
        this.triagePrism.rotation.x = time * 0.3;
      }
    } else {
      this.group.visible = false;
    }
  }
}
