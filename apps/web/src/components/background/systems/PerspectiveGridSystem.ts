import * as THREE from 'three';
import { EnvironmentPalette, EnvironmentSubsystem } from '../types';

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

  uniform float uScrollZ;
  uniform float uTime;
  uniform vec3 uColorMinor;
  uniform vec3 uColorMajor;
  uniform vec3 uColorFog;
  uniform float uOpacity;
  uniform float uIntensity;

  float gridLine(vec2 coord, float scale, float lineWidth) {
    vec2 scaled = coord / scale;
    vec2 derivative = fwidth(scaled);
    vec2 grid = abs(fract(scaled - 0.5) - 0.5) / max(derivative, vec2(0.0001));
    float line = min(grid.x, grid.y);
    return 1.0 - min(line / lineWidth, 1.0);
  }

  void main() {
    // Seamless infinite scrolling coordinate without UV jump or precision reset
    vec2 scrolledCoord = vec2(vWorldPos.x, vWorldPos.z - uScrollZ);

    float minorGrid = gridLine(scrolledCoord, 3.0, 1.15);
    float majorGrid = gridLine(scrolledCoord, 15.0, 1.45);

    // Subtle traveling crimson telemetry scanline pulse moving into depth
    float pulseCoord = mod(scrolledCoord.y * 0.045 + uTime * 0.32, 6.28318);
    float scanPulse = smoothstep(0.90, 1.0, cos(pulseCoord)) * 0.72;

    vec3 lineColor = mix(uColorMinor, uColorMajor, max(majorGrid, scanPulse * 0.75));
    float combinedLine = max(minorGrid * 0.58, majorGrid * 0.96);
    combinedLine += majorGrid * scanPulse * 0.45;

    // Smooth radial and horizon fade to vanish seamlessly into atmospheric fog
    float dist = length(vWorldPos.xz);
    float distFade = 1.0 - smoothstep(42.0, 148.0, dist);
    float nearFade = smoothstep(1.5, 8.0, dist);

    float alpha = clamp(combinedLine * distFade * nearFade * uOpacity * uIntensity, 0.0, 0.96);
    if (alpha < 0.004) discard;

    vec3 finalColor = mix(lineColor, uColorFog, smoothstep(68.0, 148.0, dist) * 0.60);
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

/**
 * PerspectiveGridSystem
 * Analytical anti-aliased infinite scrolling 3D cyber floor & subtle inverted ceiling grid.
 * Uses modular shader-space Z wrapping so scrolling continues seamlessly forever without resets.
 */
export class PerspectiveGridSystem implements EnvironmentSubsystem {
  public readonly group: THREE.Group;

  private readonly floorGeo: THREE.PlaneGeometry;
  private readonly floorMat: THREE.ShaderMaterial;
  private readonly ceilingMat: THREE.ShaderMaterial;
  private scrollOffset = 0;

  constructor(palette: EnvironmentPalette, _isDark: boolean, intensity = 1.0) {
    this.group = new THREE.Group();
    this.group.name = 'PerspectiveGridSystem';

    this.floorGeo = new THREE.PlaneGeometry(360, 360, 1, 1);
    this.floorGeo.rotateX(-Math.PI / 2);

    this.floorMat = new THREE.ShaderMaterial({
      vertexShader: GRID_VERTEX_SHADER,
      fragmentShader: GRID_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uScrollZ: { value: 0 },
        uTime: { value: 0 },
        uColorMinor: { value: new THREE.Color(palette.gridMinor) },
        uColorMajor: { value: new THREE.Color(palette.gridMajor) },
        uColorFog: { value: new THREE.Color(palette.fog) },
        uOpacity: { value: palette.gridOpacity },
        uIntensity: { value: intensity },
      },
    });

    const floorMesh = new THREE.Mesh(this.floorGeo, this.floorMat);
    floorMesh.position.set(0, -6.2, -58);
    floorMesh.frustumCulled = false;
    this.group.add(floorMesh);

    // Subtle upper mirrored architectural ceiling grid at reduced opacity
    this.ceilingMat = this.floorMat.clone();
    this.ceilingMat.uniforms = {
      uScrollZ: { value: 0 },
      uTime: { value: 0 },
      uColorMinor: { value: new THREE.Color(palette.gridMinor) },
      uColorMajor: { value: new THREE.Color(palette.redDeep) },
      uColorFog: { value: new THREE.Color(palette.fog) },
      uOpacity: { value: palette.gridOpacity * 0.48 },
      uIntensity: { value: intensity },
    };

    const ceilingMesh = new THREE.Mesh(this.floorGeo, this.ceilingMat);
    ceilingMesh.position.set(0, 14.5, -58);
    ceilingMesh.rotation.z = Math.PI;
    ceilingMesh.frustumCulled = false;
    this.group.add(ceilingMesh);
  }

  public update(delta: number, elapsed: number, isReducedMotion: boolean): void {
    if (!isReducedMotion) {
      // Wrap offset at an exact multiple of 15.0 (major grid period) to prevent precision drift
      this.scrollOffset = (this.scrollOffset + delta * 5.2) % 150.0;
      this.floorMat.uniforms.uScrollZ.value = this.scrollOffset;
      this.floorMat.uniforms.uTime.value = elapsed;
      this.ceilingMat.uniforms.uScrollZ.value = this.scrollOffset * 0.85;
      this.ceilingMat.uniforms.uTime.value = elapsed;
    }
  }

  public setTheme(palette: EnvironmentPalette, _isDark: boolean): void {
    this.floorMat.blending = THREE.NormalBlending;
    this.floorMat.uniforms.uColorMinor.value.setHex(palette.gridMinor);
    this.floorMat.uniforms.uColorMajor.value.setHex(palette.gridMajor);
    this.floorMat.uniforms.uColorFog.value.setHex(palette.fog);
    this.floorMat.uniforms.uOpacity.value = palette.gridOpacity;
    this.floorMat.needsUpdate = true;

    this.ceilingMat.blending = THREE.NormalBlending;
    this.ceilingMat.uniforms.uColorMinor.value.setHex(palette.gridMinor);
    this.ceilingMat.uniforms.uColorMajor.value.setHex(palette.redDeep);
    this.ceilingMat.uniforms.uColorFog.value.setHex(palette.fog);
    this.ceilingMat.uniforms.uOpacity.value = palette.gridOpacity * 0.36;
    this.ceilingMat.needsUpdate = true;
  }

  public dispose(): void {
    this.floorGeo.dispose();
    this.floorMat.dispose();
    this.ceilingMat.dispose();
  }
}
