import * as THREE from 'three';
import { ThemeColors, createSoftGlowTexture, disposeObject3D } from './ThreeDObject';

const GRID_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const GRID_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec3 vWorldPos;

  uniform float uTime;
  uniform vec3 uCameraPos;
  uniform vec3 uColorMinor;
  uniform vec3 uColorMajor;
  uniform vec3 uColorFog;
  uniform float uOpacity;

  float gridLine(vec2 coord, float scale, float lineWidth) {
    vec2 scaled = coord / scale;
    vec2 derivative = fwidth(scaled);
    vec2 grid = abs(fract(scaled - 0.5) - 0.5) / max(derivative, vec2(0.0001));
    float line = min(grid.x, grid.y);
    return 1.0 - min(line / lineWidth, 1.0);
  }

  void main() {
    vec2 coord = vWorldPos.xz;
    float minorGrid = gridLine(coord, 3.0, 1.15);
    float majorGrid = gridLine(coord, 15.0, 1.55);

    // Subtle forward-traveling telemetry pulse along the network corridor
    float pulseWave = cos(coord.y * 0.055 + uTime * 1.4);
    float scanPulse = smoothstep(0.90, 1.0, pulseWave) * 0.75;

    vec3 lineColor = mix(uColorMinor, uColorMajor, max(majorGrid, scanPulse * 0.85));
    float combinedLine = max(minorGrid * 0.52, majorGrid * 0.98) + majorGrid * scanPulse * 0.45;

    float dist = distance(vWorldPos.xz, uCameraPos.xz);
    float distFade = 1.0 - smoothstep(32.0, 124.0, dist);
    float nearFade = smoothstep(2.0, 7.5, dist);

    float alpha = clamp(combinedLine * distFade * nearFade * uOpacity, 0.0, 0.92);
    if (alpha < 0.004) discard;

    vec3 finalColor = mix(lineColor, uColorFog, smoothstep(52.0, 122.0, dist) * 0.58);
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

/**
 * SceneEnvironment — Continuous World Floor Grid, Soft Bokeh Dust & Global Backbone Spine
 */
export class SceneEnvironment {
  public readonly group: THREE.Group;

  private floorMesh: THREE.Mesh;
  private floorMat: THREE.ShaderMaterial;
  private dustPoints: THREE.Points;
  private dustMat: THREE.PointsMaterial;
  private redDustPoints: THREE.Points;
  private redDustMat: THREE.PointsMaterial;
  private spineMats: THREE.LineBasicMaterial[] = [];

  constructor(colors: ThemeColors, isMobile = false, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'SceneEnvironment';

    // 1. Infinite analytical grid floor
    const floorGeo = new THREE.PlaneGeometry(280, 280, 1, 1);
    floorGeo.rotateX(-Math.PI / 2);

    this.floorMat = new THREE.ShaderMaterial({
      vertexShader: GRID_VERTEX_SHADER,
      fragmentShader: GRID_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uCameraPos: { value: new THREE.Vector3(0, 0, 20) },
        uColorMinor: { value: new THREE.Color(colors.gridMinor) },
        uColorMajor: { value: new THREE.Color(colors.gridMajor) },
        uColorFog: { value: new THREE.Color(colors.fog) },
        uOpacity: { value: isDark ? 0.72 : 0.62 },
      },
    });

    this.floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    this.floorMesh.position.set(0, -4.4, -50);
    this.floorMesh.frustumCulled = false;
    this.group.add(this.floorMesh);

    // 2. Soft Bokeh Atmosphere Motes (Ice-white / Slate + Subtle Crimson Accent Motes)
    const glowTex = createSoftGlowTexture();
    const dustCount = isMobile ? 260 : 660;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const idx = i * 3;
      dustPositions[idx] = (Math.random() - 0.5) * 90;
      dustPositions[idx + 1] = -3.5 + Math.random() * 24;
      dustPositions[idx + 2] = 45 - Math.random() * 215;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: isDark ? 0xdbeafe : 0x64748b,
      map: glowTex,
      size: isDark ? 0.42 : 0.28,
      transparent: true,
      opacity: isDark ? 0.62 : 0.36,
      depthWrite: false,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, this.dustMat);
    this.group.add(this.dustPoints);

    const redCount = isMobile ? 60 : 140;
    const redPositions = new Float32Array(redCount * 3);
    for (let i = 0; i < redCount; i++) {
      const idx = i * 3;
      redPositions[idx] = (Math.random() - 0.5) * 70;
      redPositions[idx + 1] = -2.5 + Math.random() * 18;
      redPositions[idx + 2] = 40 - Math.random() * 200;
    }
    const redGeo = new THREE.BufferGeometry();
    redGeo.setAttribute('position', new THREE.BufferAttribute(redPositions, 3));
    this.redDustMat = new THREE.PointsMaterial({
      color: colors.primary,
      map: glowTex,
      size: isDark ? 0.5 : 0.3,
      transparent: true,
      opacity: isDark ? 0.48 : 0.32,
      depthWrite: false,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.redDustPoints = new THREE.Points(redGeo, this.redDustMat);
    this.group.add(this.redDustPoints);

    // 3. Continuous Backbone Conduits connecting all 6 world locations
    const spineWaypoints = [
      new THREE.Vector3(0, -1.8, 18),
      new THREE.Vector3(0, -1.2, 4),
      new THREE.Vector3(-5.5, -1.0, -24),
      new THREE.Vector3(6.5, -1.0, -52),
      new THREE.Vector3(-4.0, -0.8, -80),
      new THREE.Vector3(3.5, -1.0, -108),
      new THREE.Vector3(0, -1.4, -138),
    ];

    [-1.4, 0, 1.4].forEach((xOffset, idx) => {
      const offsetPts = spineWaypoints.map(
        (pt) => new THREE.Vector3(pt.x + xOffset, pt.y + (idx === 1 ? 0.15 : -0.15), pt.z)
      );
      const curve = new THREE.CatmullRomCurve3(offsetPts);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(220));
      const lineMat = new THREE.LineBasicMaterial({
        color: idx === 1 ? colors.primary : isDark ? 0x93c5fd : colors.secondary,
        transparent: true,
        opacity: idx === 1 ? (isDark ? 0.56 : 0.46) : isDark ? 0.34 : 0.28,
        depthWrite: false,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      this.spineMats.push(lineMat);
      this.group.add(line);
    });
  }

  public update(elapsed: number, cameraPos: THREE.Vector3, isReduced: boolean): void {
    this.floorMesh.position.x = Math.round(cameraPos.x / 15) * 15;
    this.floorMesh.position.z = Math.round(cameraPos.z / 15) * 15;
    this.floorMat.uniforms.uCameraPos.value.copy(cameraPos);

    if (!isReduced) {
      this.floorMat.uniforms.uTime.value = elapsed;
      this.dustPoints.rotation.z = Math.sin(elapsed * 0.04) * 0.015;
      this.redDustPoints.rotation.z = -Math.sin(elapsed * 0.03) * 0.012;
    }
  }

  public setColors(colors: ThemeColors, isDark = true): void {
    this.floorMat.uniforms.uColorMinor.value.setHex(colors.gridMinor);
    this.floorMat.uniforms.uColorMajor.value.setHex(colors.gridMajor);
    this.floorMat.uniforms.uColorFog.value.setHex(colors.fog);
    this.floorMat.uniforms.uOpacity.value = isDark ? 0.72 : 0.62;

    this.dustMat.color.setHex(isDark ? 0xdbeafe : 0x64748b);
    this.dustMat.size = isDark ? 0.42 : 0.28;
    this.dustMat.opacity = isDark ? 0.62 : 0.36;
    this.dustMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.dustMat.needsUpdate = true;

    this.redDustMat.color.setHex(colors.primary);
    this.redDustMat.size = isDark ? 0.5 : 0.3;
    this.redDustMat.opacity = isDark ? 0.48 : 0.32;
    this.redDustMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.redDustMat.needsUpdate = true;

    this.spineMats.forEach((mat, idx) => {
      mat.color.setHex(idx === 1 ? colors.primary : isDark ? 0x93c5fd : colors.secondary);
      mat.opacity = idx === 1 ? (isDark ? 0.56 : 0.46) : isDark ? 0.34 : 0.28;
    });
  }

  public dispose(): void {
    disposeObject3D(this.group);
  }
}
