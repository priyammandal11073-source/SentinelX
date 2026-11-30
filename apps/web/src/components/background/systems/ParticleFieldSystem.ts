import * as THREE from 'three';
import { EnvironmentPalette, EnvironmentSubsystem } from '../types';

const PARTICLE_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aKind;

  varying float vAlpha;
  varying float vKind;

  uniform float uPixelRatio;

  void main() {
    vKind = aKind;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float depth = -mvPosition.z;

    // Fade gently at both camera near-clip and deep horizon fog
    float nearFade = smoothstep(3.0, 14.0, depth);
    float farFade = 1.0 - smoothstep(68.0, 138.0, depth);
    vAlpha = nearFade * farFade;

    gl_PointSize = clamp((aScale * 175.0 * uPixelRatio) / max(depth, 1.0), 1.6, 18.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  precision mediump float;

  varying float vAlpha;
  varying float vKind;

  uniform vec3 uColorPrimary;
  uniform vec3 uColorSlate;
  uniform float uOpacity;
  uniform float uIntensity;

  void main() {
    vec2 center = gl_PointCoord - vec2(0.5);
    float dist = length(center);
    if (dist > 0.5) discard;

    // Soft glowing circular falloff
    float glow = smoothstep(0.5, 0.05, dist);
    glow = glow * glow;

    vec3 color = mix(uColorSlate, uColorPrimary, vKind);
    float alpha = glow * vAlpha * uOpacity * uIntensity;
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(color, alpha);
  }
`;

/**
 * ParticleFieldSystem
 * Single-draw-call multi-depth floating particle field with continuous Z wrap-around.
 */
export class ParticleFieldSystem implements EnvironmentSubsystem {
  public readonly group: THREE.Group;

  private readonly count: number;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly positions: Float32Array;
  private readonly speeds: Float32Array;
  private readonly phases: Float32Array;
  private readonly baseY: Float32Array;
  private readonly posAttr: THREE.BufferAttribute;

  private readonly zMin = -132;
  private readonly zMax = 10;

  constructor(
    palette: EnvironmentPalette,
    count: number,
    pixelRatio: number,
    _isDark: boolean,
    intensity = 1.0
  ) {
    this.group = new THREE.Group();
    this.group.name = 'ParticleFieldSystem';
    this.count = count;

    this.positions = new Float32Array(count * 3);
    this.speeds = new Float32Array(count);
    this.phases = new Float32Array(count);
    this.baseY = new Float32Array(count);

    const scales = new Float32Array(count);
    const kinds = new Float32Array(count);

    const zSpan = this.zMax - this.zMin;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      // Spread wider as particles exist across foreground, midground, and deep perimeter
      const layerSpread = i % 3 === 0 ? 55 : i % 3 === 1 ? 85 : 120;
      const x = (Math.random() - 0.5) * layerSpread;
      const y = (Math.random() - 0.5) * 34 + 2.5;
      const z = this.zMin + Math.random() * zSpan;

      this.positions[i3] = x;
      this.positions[i3 + 1] = y;
      this.positions[i3 + 2] = z;

      this.baseY[i] = y;
      this.speeds[i] = 2.2 + Math.random() * 5.8;
      this.phases[i] = Math.random() * Math.PI * 2;
      scales[i] = 0.65 + Math.random() * 1.35;
      // ~32% glowing red sentinel particles, ~68% restrained slate depth motes
      kinds[i] = Math.random() < 0.32 ? 1.0 : 0.15;
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    this.geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uColorPrimary: { value: new THREE.Color(palette.redPrimary) },
        uColorSlate: { value: new THREE.Color(palette.slateAccent) },
        uOpacity: { value: palette.particleOpacity },
        uIntensity: { value: intensity },
      },
    });

    const points = new THREE.Points(this.geometry, this.material);
    points.frustumCulled = false;
    this.group.add(points);
  }

  public update(delta: number, elapsed: number, isReducedMotion: boolean): void {
    if (isReducedMotion) return;

    const zSpan = this.zMax - this.zMin;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      let z = this.positions[i3 + 2] + this.speeds[i] * delta;
      if (z > this.zMax) {
        z -= zSpan;
      }
      this.positions[i3 + 2] = z;
      this.positions[i3 + 1] =
        this.baseY[i] + Math.sin(elapsed * 0.45 + this.phases[i]) * 0.65;
    }
    this.posAttr.needsUpdate = true;
  }

  public setPixelRatio(pixelRatio: number): void {
    this.material.uniforms.uPixelRatio.value = pixelRatio;
  }

  public setTheme(palette: EnvironmentPalette, _isDark: boolean): void {
    this.material.blending = THREE.NormalBlending;
    this.material.uniforms.uColorPrimary.value.setHex(palette.redPrimary);
    this.material.uniforms.uColorSlate.value.setHex(palette.slateAccent);
    this.material.uniforms.uOpacity.value = palette.particleOpacity;
    this.material.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
