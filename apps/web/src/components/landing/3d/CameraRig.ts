import * as THREE from 'three';

export interface CameraWaypoint {
  progress: number;
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov?: number;
}

/**
 * CameraRig — Persistent 6-Scene Cinematic Camera Rig
 *
 * Drives a continuous 3D camera journey across the 6 SentinelX storytelling checkpoints:
 * 1. [0.00–0.16] Network arrival (distant overview -> approach)
 * 2. [0.16–0.32] Threat investigation (track red signal from WIN-SRV-DC01 to Detection Core)
 * 3. [0.32–0.48] Detection Core traversal (penetrate outer rings, inner nucleus fly-through)
 * 4. [0.48–0.66] Capabilities journey (orbit security sectors, core in background)
 * 5. [0.66–0.83] Architecture & product reveal (pipeline highway to floating 3D dashboard)
 * 6. [0.83–1.00] Local environment & final reveal (air-gap fortress, wide network pullback)
 */
export class CameraRig {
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

    const farZ = isMobile ? 48 : 42;
    const midZ = isMobile ? 32 : 26;

    // Continuous 6-Checkpoint Camera Journey (0.00 to 1.00)
    // Calibrated spatial framing ensuring 3D centerpiece never collides with editorial typography
    this.waypoints = [
      // Checkpoint 1: 0.00–0.16 Network arrival & Cinematic Hero Core
      {
        progress: 0.00,
        position: new THREE.Vector3(0, 0.1, isMobile ? 22.0 : 18.0),
        target: new THREE.Vector3(0, 0.95, 0),
        fov: isMobile ? 62 : 44,
      },
      {
        progress: 0.16,
        position: new THREE.Vector3(-4.0, 2.6, midZ),
        target: new THREE.Vector3(0, -0.2, 0),
        fov: isMobile ? 64 : 46,
      },

      // Checkpoint 2: 0.16–0.32 Threat investigation (Framing WIN-SRV-DC01 and threat vector)
      {
        progress: 0.24,
        position: new THREE.Vector3(-11.5, 2.6, 16.0),
        target: new THREE.Vector3(-12.5, -0.6, -8.0), // Host WIN-SRV-DC01 (clean lower corridor)
        fov: isMobile ? 62 : 46,
      },
      {
        progress: 0.32,
        position: new THREE.Vector3(-5.8, 1.8, 10.5),
        target: new THREE.Vector3(-1.8, 0.4, -1.0), // Following red packet towards core
        fov: isMobile ? 63 : 48,
      },

      // Checkpoint 3: 0.32–0.48 Detection Core traversal (Framed in left-center to avoid right-column text)
      {
        progress: 0.40,
        position: new THREE.Vector3(-1.4, 0.6, 4.8),
        target: new THREE.Vector3(0.6, 0.1, 0), // Shifted target prevents right-column headline overlap
        fov: isMobile ? 70 : 54,
      },
      {
        progress: 0.48,
        position: new THREE.Vector3(3.8, 2.0, 9.5),
        target: new THREE.Vector3(0, 0.4, 0), // Emerging from core
        fov: isMobile ? 66 : 50,
      },

      // Checkpoint 4: 0.48–0.66 Capabilities journey
      {
        progress: 0.56,
        position: new THREE.Vector3(12.5, 4.6, 21.0),
        target: new THREE.Vector3(1.5, 0.5, 0.0),
        fov: isMobile ? 65 : 48,
      },
      {
        progress: 0.66,
        position: new THREE.Vector3(5.5, 3.6, 18.0),
        target: new THREE.Vector3(0, 0, 0),
        fov: isMobile ? 64 : 48,
      },

      // Checkpoint 5: 0.66–0.83 Architecture and product reveal
      {
        progress: 0.74,
        position: new THREE.Vector3(0, 2.4, isMobile ? 19.0 : 16.5),
        target: new THREE.Vector3(0, 1.0, 0),
        fov: isMobile ? 65 : 48,
      },
      {
        progress: 0.83,
        position: new THREE.Vector3(0, 1.2, isMobile ? 18.0 : 15.0),
        target: new THREE.Vector3(0, 1.2, 1.5), // Floating dashboard readable showcase (framed below header typography)
        fov: isMobile ? 64 : 48,
      },

      // Checkpoint 6: 0.83–1.00 Local environment and final reveal
      {
        progress: 0.92,
        position: new THREE.Vector3(10.5, 4.0, 22.0),
        target: new THREE.Vector3(3.0, 1.0, -2.0), // Air-gap fortress dome
        fov: isMobile ? 65 : 48,
      },
      {
        progress: 1.00,
        position: new THREE.Vector3(0, 5.0, farZ),
        target: new THREE.Vector3(0, 0, 0), // Complete network pullback & logo/CTA
        fov: isMobile ? 65 : 48,
      },
    ];

    this.currentPosition.copy(this.waypoints[0].position);
    this.currentTarget.copy(this.waypoints[0].target);
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentTarget);
  }

  public setMouse(x: number, y: number) {
    this.targetMouseOffset.set(x, y);
  }

  public update(scrollProgress: number, isReduced: boolean) {
    const p = Math.max(0, Math.min(1, scrollProgress));

    // Find bounding keyframe waypoints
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
    // Cubic Hermite smoothstep: 3t^2 - 2t^3
    const t = rawT * rawT * (3 - 2 * rawT);

    const targetPos = new THREE.Vector3().lerpVectors(startWp.position, endWp.position, t);
    const targetLook = new THREE.Vector3().lerpVectors(startWp.target, endWp.target, t);

    // Subtle interactive mouse parallax (disabled in reduced-motion mode)
    if (!isReduced) {
      this.mouseOffset.lerp(this.targetMouseOffset, 0.05);
      targetPos.x += this.mouseOffset.x * 1.2;
      targetPos.y += this.mouseOffset.y * 0.8;
    }

    // Smoothly damp current camera coordinates towards target
    const lerpSpeed = isReduced ? 0.35 : 0.085;
    this.currentPosition.lerp(targetPos, lerpSpeed);
    this.currentTarget.lerp(targetLook, lerpSpeed);

    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentTarget);

    // Responsive FOV transition
    if (startWp.fov && endWp.fov) {
      const targetFov = THREE.MathUtils.lerp(startWp.fov, endWp.fov, t);
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
    }
  }
}
