import * as THREE from 'three';
import { ThemeColors, createWireframeMaterial } from './ThreeDObject';

/**
 * SovereignFortress — 3D Geodesic Air-Gap Perimeter & Severed WAN Link
 * Highlights zero WAN egress, local sovereignty, and complete perimeter isolation.
 */
export class SovereignFortress {
  public group: THREE.Group;
  public domeMesh: THREE.Mesh;
  public severedSatellite: THREE.Group;
  public severedBeam: THREE.Line;

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'SovereignFortress';
    this.group.visible = false;

    // 1. Geodesic Air-Gap Perimeter Dome (Radius 8.8)
    const domeGeo = new THREE.IcosahedronGeometry(8.8, 2);
    const domeMat = createWireframeMaterial(colors.accent, 0.45);
    this.domeMesh = new THREE.Mesh(domeGeo, domeMat);
    this.group.add(this.domeMesh);

    // 2. Severed External WAN Satellite at (15, 6, -6)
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
    // Visible during Scene 06 ([0.82, 0.96])
    if (scrollProgress >= 0.82 && scrollProgress <= 0.98) {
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

