import * as THREE from 'three';
import { ThemeColors, createWireframeMaterial } from './ThreeDObject';

/**
 * ThreatSignal — 3D Intrusion Signal & Conduit Tracking System
 *
 * Drives Checkpoint 2 (0.16–0.32: Threat Investigation):
 * - Tracks suspicious red telemetry packet traveling from host WIN-SRV-DC01 (-14, 2.5, -6)
 *   into the central Detection Core (0, 0, 0).
 * - High-energy crimson sphere with pulsating emissive aura.
 * - Rotating target reticle and alert visualization marker in the foreground.
 */
export class ThreatSignal {
  public group: THREE.Group;
  public conduitLine: THREE.Line;
  public threatPacket: THREE.Mesh;
  public threatCurve: THREE.CatmullRomCurve3;
  public hostTargetReticle: THREE.Group;
  public alertMarker: THREE.Group;

  private hostPosition = new THREE.Vector3(-12.5, -0.6, -8.0);
  private corePosition = new THREE.Vector3(0, 0, 0);
  private packetMaterial: THREE.MeshStandardMaterial;
  private lineMaterial: THREE.LineBasicMaterial;
  private reticleMaterial: THREE.MeshBasicMaterial;

  constructor(colors: ThemeColors) {
    this.group = new THREE.Group();
    this.group.name = 'ThreatSignal';

    // 1. Catmull-Rom curve from WIN-SRV-DC01 to Detection Core
    const midPoint = new THREE.Vector3()
      .addVectors(this.hostPosition, this.corePosition)
      .multiplyScalar(0.5);
    midPoint.y += 2.4; // subtle elevated curve arch
    midPoint.z += 1.2;

    this.threatCurve = new THREE.CatmullRomCurve3([
      this.hostPosition,
      midPoint,
      this.corePosition,
    ]);

    // 2. High-visibility conduit line (refined hairline)
    const points = this.threatCurve.getPoints(60);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
    this.lineMaterial = new THREE.LineBasicMaterial({
      color: colors.threat,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
    });
    this.conduitLine = new THREE.Line(lineGeo, this.lineMaterial);
    this.group.add(this.conduitLine);

    // 3. Traveling Threat Packet (High-energy crimson sphere, calibrated size)
    const packetGeo = new THREE.SphereGeometry(0.24, 16, 16);
    this.packetMaterial = new THREE.MeshStandardMaterial({
      color: colors.threat,
      emissive: colors.threat,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.9,
    });
    this.threatPacket = new THREE.Mesh(packetGeo, this.packetMaterial);
    this.threatPacket.visible = false;
    this.group.add(this.threatPacket);

    // 4. Host Target Reticle around WIN-SRV-DC01
    this.hostTargetReticle = new THREE.Group();
    this.hostTargetReticle.position.copy(this.hostPosition);

    this.reticleMaterial = new THREE.MeshBasicMaterial({
      color: colors.threat,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });

    const reticleGeo = new THREE.TorusGeometry(0.8, 0.018, 8, 32);
    const reticleMesh = new THREE.Mesh(reticleGeo, this.reticleMaterial);
    reticleMesh.rotation.x = Math.PI / 2;
    this.hostTargetReticle.add(reticleMesh);

    const cornerGeo = new THREE.OctahedronGeometry(0.32, 0);
    const cornerMesh = new THREE.Mesh(cornerGeo, this.reticleMaterial);
    cornerMesh.position.y = 0.6;
    this.hostTargetReticle.add(cornerMesh);

    this.group.add(this.hostTargetReticle);

    // 5. Alert Trigger HUD Marker near the conduit threshold
    this.alertMarker = new THREE.Group();
    this.alertMarker.position.copy(midPoint);
    this.alertMarker.position.y += 1.4;

    const alertGeo = new THREE.BoxGeometry(2.2, 1.0, 0.1);
    const alertMat = createWireframeMaterial(colors.threat, 0.65);
    const alertPlane = new THREE.Mesh(alertGeo, alertMat);
    this.alertMarker.add(alertPlane);

    // Inner alert diamond
    const alertDiamondGeo = new THREE.OctahedronGeometry(0.35, 0);
    const alertDiamondMat = new THREE.MeshBasicMaterial({
      color: colors.threat,
      wireframe: true,
    });
    const alertDiamond = new THREE.Mesh(alertDiamondGeo, alertDiamondMat);
    this.alertMarker.add(alertDiamond);

    this.alertMarker.visible = false;
    this.group.add(this.alertMarker);
  }

  public update(time: number, scrollProgress: number, isReduced: boolean) {
    // Active during Checkpoint 2: Threat Investigation (0.16–0.32)
    if (scrollProgress >= 0.14 && scrollProgress <= 0.34) {
      this.threatPacket.visible = true;
      this.alertMarker.visible = true;

      // Conduit line intensifies
      this.lineMaterial.opacity = 0.85;

      // Progress along curve from 0.0 to 1.0
      const rawT = (scrollProgress - 0.16) / 0.16;
      const t = Math.min(1.0, Math.max(0.0, rawT));
      const currentPos = this.threatCurve.getPoint(t);
      this.threatPacket.position.copy(currentPos);

      if (!isReduced) {
        // Threat packet pulses dynamically
        const pulse = 1.0 + Math.sin(time * 9.0) * 0.25;
        this.threatPacket.scale.set(pulse, pulse, pulse);

        // Host reticle spins with alert urgency
        this.hostTargetReticle.rotation.y = time * 2.5;
        this.hostTargetReticle.rotation.z = Math.sin(time * 3.0) * 0.15;

        // Alert marker billboard float and subtle breathing
        this.alertMarker.position.y = this.threatCurve.getPoint(0.5).y + 1.4 + Math.sin(time * 2.5) * 0.15;
      }
    } else {
      this.threatPacket.visible = false;
      this.alertMarker.visible = false;
      this.lineMaterial.opacity = 0.25;
    }
  }

  public setColors(colors: ThemeColors) {
    this.lineMaterial.color.setHex(colors.threat);
    this.packetMaterial.color.setHex(colors.threat);
    this.packetMaterial.emissive.setHex(colors.threat);
    this.reticleMaterial.color.setHex(colors.threat);
  }
}
