import * as THREE from 'three';

export interface CameraWaypoint {
  progress: number;
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov?: number;
}

/**
 * ScrollCameraController — Cinematic 3D Camera Waypoint System
 * Smoothly interpolates perspective camera and lookAt target along the 8 scenes.
 */
export class ScrollCameraController {
  public camera: THREE.PerspectiveCamera;
  public currentPosition: THREE.Vector3;
  public currentTarget: THREE.Vector3;

  private waypoints: CameraWaypoint[];
  private mouseOffset = new THREE.Vector2(0, 0);
  private targetMouseOffset = new THREE.Vector2(0, 0);

  constructor(camera: THREE.PerspectiveCamera, isMobile = false) {
    this.camera = camera;
    this.currentPosition = new THREE.Vector3();
    this.currentTarget = new THREE.Vector3();

    // 8-Scene Camera Choreography Waypoints
    const baseZ = isMobile ? 44 : 36;
    this.waypoints = [
      // Scene 01: Enter the SentinelX Universe (Overview)
      {
        progress: 0.0,
        position: new THREE.Vector3(0, 3.5, baseZ),
        target: new THREE.Vector3(0, 0, 0),
        fov: isMobile ? 65 : 48,
      },
      // Scene 02: The Threat Emerges (Focuses onto WIN-SRV-DC01 at -14, 2.5, -6)
      {
        progress: 0.18,
        position: new THREE.Vector3(-10, 3.2, 17),
        target: new THREE.Vector3(-13, 2.2, -5),
        fov: isMobile ? 62 : 46,
      },
      // Scene 03: Inside the Detection Core (Camera flies into the core!)
      {
        progress: 0.32,
        position: new THREE.Vector3(0, 0.4, 4.8),
        target: new THREE.Vector3(0, 0, 0),
        fov: isMobile ? 70 : 54,
      },
      // Scene 04: SentinelX Capabilities (Sovereign orbit view)
      {
        progress: 0.46,
        position: new THREE.Vector3(12, 4.8, 22),
        target: new THREE.Vector3(0, 0.5, 0),
        fov: isMobile ? 65 : 48,
      },
      // Scene 05: Architecture Journey (Pipeline highway sweep)
      {
        progress: 0.60,
        position: new THREE.Vector3(0, 6.5, 25),
        target: new THREE.Vector3(0, -1.0, 0),
        fov: isMobile ? 66 : 50,
      },
      // Scene 06: Product Reveal (Massive Console emerges)
      {
        progress: 0.74,
        position: new THREE.Vector3(0, 1.2, 16),
        target: new THREE.Vector3(0, 0, 1.8),
        fov: isMobile ? 65 : 48,
      },
      // Scene 07: Offline-First Fortress (Air-gap dome overview)
      {
        progress: 0.86,
        position: new THREE.Vector3(13, 6.0, 21),
        target: new THREE.Vector3(3.5, 1.5, -2.0),
        fov: isMobile ? 64 : 48,
      },
      // Scene 08: Final Experience (Convergence & Brand reveal)
      {
        progress: 1.0,
        position: new THREE.Vector3(0, 4.5, baseZ),
        target: new THREE.Vector3(0, 0, 0),
        fov: isMobile ? 65 : 48,
      },
    ];

    this.currentPosition.copy(this.waypoints[0].position);
    this.currentTarget.copy(this.waypoints[0].target);
  }

  public setMouse(x: number, y: number) {
    this.targetMouseOffset.set(x, y);
  }

  public update(scrollProgress: number, isReduced: boolean) {
    const p = Math.max(0, Math.min(1, scrollProgress));

    // Find bounding waypoints
    let startIdx = 0;
    for (let i = 0; i < this.waypoints.length - 1; i++) {
      if (p >= this.waypoints[i].progress && p <= this.waypoints[i + 1].progress) {
        startIdx = i;
        break;
      }
    }
    const endIdx = Math.min(startIdx + 1, this.waypoints.length - 1);
    const startWp = this.waypoints[startIdx];
    const endWp = this.waypoints[endIdx];

    const segmentSpan = endWp.progress - startWp.progress || 1;
    const rawT = (p - startWp.progress) / segmentSpan;
    // Smooth cubic hermite easing
    const t = rawT * rawT * (3 - 2 * rawT);

    // Target positions
    const targetPos = new THREE.Vector3().lerpVectors(startWp.position, endWp.position, t);
    const targetLook = new THREE.Vector3().lerpVectors(startWp.target, endWp.target, t);

    // Subtle cursor parallax
    if (!isReduced) {
      this.mouseOffset.lerp(this.targetMouseOffset, 0.05);
      targetPos.x += this.mouseOffset.x * 1.4;
      targetPos.y += this.mouseOffset.y * 0.9;
    }

    // Smoothly damp current camera coordinates towards target
    const lerpSpeed = isReduced ? 0.2 : 0.08;
    this.currentPosition.lerp(targetPos, lerpSpeed);
    this.currentTarget.lerp(targetLook, lerpSpeed);

    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentTarget);

    if (startWp.fov && endWp.fov) {
      const targetFov = THREE.MathUtils.lerp(startWp.fov, endWp.fov, t);
      if (Math.abs(this.camera.fov - targetFov) > 0.1) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
    }
  }
}

