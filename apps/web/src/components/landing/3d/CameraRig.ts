import * as THREE from 'three';

interface FovKeyframe {
  progress: number;
  fov: number;
}

/**
 * CameraRig — Continuous Catmull-Rom Spline Camera Choreography
 *
 * Guides a single PerspectiveCamera through all 6 connected locations inside the
 * SentinelX 3D world along centripetal splines, preventing hard cuts or velocity jerks.
 *
 * World path:
 * - Scene A [0.00–0.16] Digital World:        (0, 0, 6)
 * - Scene B [0.16–0.34] Endpoint Monitoring:  (-5.5, 1.0, -24)
 * - Scene C [0.34–0.52] Threat Detection:     (6.5, 1.2, -52)
 * - Scene D [0.52–0.70] Investigation Web:    (-4.0, 1.8, -80)
 * - Scene E [0.70–0.85] Incident Response:    (3.5, 1.2, -108)
 * - Scene F [0.85–1.00] Guardian Fox:         (0, 1.4, -138)
 */
export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly currentPosition = new THREE.Vector3();
  public readonly currentTarget = new THREE.Vector3();

  private positionCurve: THREE.CatmullRomCurve3;
  private targetCurve: THREE.CatmullRomCurve3;
  private curveMap: { progress: number; u: number }[];
  private fovKeyframes: FovKeyframe[];
  private isMobile: boolean;

  private mouseOffset = new THREE.Vector2(0, 0);
  private targetMouseOffset = new THREE.Vector2(0, 0);
  private tempPos = new THREE.Vector3();
  private tempTarget = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, isMobile = false) {
    this.camera = camera;
    this.isMobile = isMobile;

    const zPull = isMobile ? 4.5 : 0;

    // 1. Continuous smooth spatial path through the 6 locations
    const positionPoints = [
      // Scene A: Enter the digital world (wide overview -> glide inward)
      new THREE.Vector3(0, 5.2, 34 + zPull),
      new THREE.Vector3(-1.8, 3.6, 17 + zPull * 0.5),
      // Scene B: Sweep toward connected endpoints
      new THREE.Vector3(-13.5, 3.8, -9 + zPull * 0.6),
      new THREE.Vector3(-3.5, 2.8, -21 + zPull * 0.3),
      // Scene C: Approach suspicious activity & red alert signals
      new THREE.Vector3(12.2, 3.1, -36 + zPull * 0.5),
      new THREE.Vector3(3.0, 2.5, -51 + zPull * 0.2),
      // Scene D: Orbit closer around the expanded investigation web
      new THREE.Vector3(-11.2, 3.0, -64 + zPull * 0.5),
      new THREE.Vector3(-1.5, 2.6, -79 + zPull * 0.2),
      // Scene E: Glide along the 4-stage incident-response sequence
      new THREE.Vector3(-4.2, 3.3, -92 + zPull * 0.4),
      new THREE.Vector3(1.2, 2.4, -111 + zPull * 0.2),
      // Scene F: Arrive at Guardian Fox sanctuary
      new THREE.Vector3(0, 1.85, -124 + zPull * 0.4),
      new THREE.Vector3(0, 1.68, isMobile ? -128.2 : -130.4),
    ];

    const targetPoints = [
      // Scene A: Network core & servers
      new THREE.Vector3(0, 0.4, 4),
      new THREE.Vector3(-2.5, 0.8, -8),
      // Scene B: Endpoint cluster & collector
      new THREE.Vector3(-5.5, 0.9, -24),
      new THREE.Vector3(1.5, 1.0, -36),
      // Scene C: Threat host & detection signals
      new THREE.Vector3(6.5, 1.1, -52),
      new THREE.Vector3(0.5, 1.4, -64),
      // Scene D: Investigation event hub & evidence nodes
      new THREE.Vector3(-4.0, 1.7, -80),
      new THREE.Vector3(0.5, 1.4, -93),
      // Scene E: Incident response sequence spine
      new THREE.Vector3(3.2, 1.2, -108),
      new THREE.Vector3(1.2, 1.3, -122),
      // Scene F: Guardian Fox identity centerpiece
      new THREE.Vector3(0, 1.4, -138),
      new THREE.Vector3(0, 1.32, -138),
    ];

    this.positionCurve = new THREE.CatmullRomCurve3(positionPoints, false, 'centripetal', 0.5);
    this.targetCurve = new THREE.CatmullRomCurve3(targetPoints, false, 'centripetal', 0.5);

    const progressStops = [0.0, 0.10, 0.20, 0.30, 0.39, 0.49, 0.58, 0.67, 0.76, 0.84, 0.91, 1.0];
    this.curveMap = progressStops.map((progress, idx) => ({
      progress,
      u: idx / (positionPoints.length - 1),
    }));

    this.fovKeyframes = [
      { progress: 0.0, fov: isMobile ? 60 : 46 },
      { progress: 0.20, fov: isMobile ? 62 : 48 },
      { progress: 0.39, fov: isMobile ? 60 : 45 },
      { progress: 0.58, fov: isMobile ? 62 : 47 },
      { progress: 0.76, fov: isMobile ? 62 : 48 },
      { progress: 1.0, fov: isMobile ? 56 : 42 },
    ];

    this.currentPosition.copy(this.positionCurve.getPoint(0));
    this.currentTarget.copy(this.targetCurve.getPoint(0));
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentTarget);
  }

  private mapProgressToCurveU(p: number): number {
    for (let i = 0; i < this.curveMap.length - 1; i++) {
      const a = this.curveMap[i];
      const b = this.curveMap[i + 1];
      if (p >= a.progress && p <= b.progress) {
        const localT = (p - a.progress) / (b.progress - a.progress || 1);
        return THREE.MathUtils.lerp(a.u, b.u, localT);
      }
    }
    return 1;
  }

  public setResponsive(isMobile: boolean): void {
    if (this.isMobile === isMobile) return;
    this.isMobile = isMobile;
    this.fovKeyframes = [
      { progress: 0.0, fov: isMobile ? 60 : 46 },
      { progress: 0.20, fov: isMobile ? 62 : 48 },
      { progress: 0.39, fov: isMobile ? 60 : 45 },
      { progress: 0.58, fov: isMobile ? 62 : 47 },
      { progress: 0.76, fov: isMobile ? 62 : 48 },
      { progress: 1.0, fov: isMobile ? 56 : 42 },
    ];
  }

  public setMouse(x: number, y: number): void {
    this.targetMouseOffset.set(x, y);
  }

  public update(scrollProgress: number, delta: number, isReduced: boolean): void {
    const p = Math.max(0, Math.min(1, scrollProgress));
    const u = this.mapProgressToCurveU(p);

    this.positionCurve.getPoint(u, this.tempPos);
    this.targetCurve.getPoint(u, this.tempTarget);

    if (!isReduced) {
      const mouseAlpha = 1 - Math.exp(-5.0 * Math.min(delta, 0.05));
      this.mouseOffset.lerp(this.targetMouseOffset, mouseAlpha);

      // Gentle cursor parallax attenuated slightly at the Guardian Fox finale for crisp framing
      const finaleAttenuation = p > 0.85 ? 0.55 : 1.0;
      this.tempPos.x += this.mouseOffset.x * 0.85 * finaleAttenuation;
      this.tempPos.y += this.mouseOffset.y * 0.45 * finaleAttenuation;
    }

    if (isReduced) {
      this.currentPosition.copy(this.tempPos);
      this.currentTarget.copy(this.tempTarget);
    } else {
      const camAlpha = 1 - Math.exp(-8.5 * Math.min(delta, 0.05));
      this.currentPosition.lerp(this.tempPos, camAlpha);
      this.currentTarget.lerp(this.tempTarget, camAlpha);
    }

    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentTarget);

    // Smooth FOV evaluation
    let targetFov = this.fovKeyframes[0].fov;
    for (let i = 0; i < this.fovKeyframes.length - 1; i++) {
      const a = this.fovKeyframes[i];
      const b = this.fovKeyframes[i + 1];
      if (p >= a.progress && p <= b.progress) {
        const localT = (p - a.progress) / (b.progress - a.progress || 1);
        const smoothT = localT * localT * (3 - 2 * localT);
        targetFov = THREE.MathUtils.lerp(a.fov, b.fov, smoothT);
        break;
      }
    }

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, isReduced ? 1 : 0.12);
      this.camera.updateProjectionMatrix();
    }
  }
}
