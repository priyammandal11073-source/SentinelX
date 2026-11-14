import * as THREE from 'three';

/**
 * ThreeDObject — Reusable 3D material, shader and geometry utilities
 * Calibrated for SentinelX's cyber-physical dark/light aesthetic.
 */

export interface ThemeColors {
  background: number;
  fog: number;
  primary: number;
  secondary: number;
  accent: number;
  threat: number;
  surface: number;
  grid: number;
}

export const DARK_THEME_COLORS: ThemeColors = {
  background: 0x050507, // Pure cinematic black/charcoal void
  fog: 0x050507,        // Atmospheric darkness
  primary: 0xff3322,    // Cinematic Vermilion Red (Kage-inspired)
  secondary: 0x71717a,  // Brushed titanium / metallic zinc
  accent: 0xff4d3d,     // Laser vermilion highlight
  threat: 0xff2211,     // High-intensity crimson threat
  surface: 0x0c0c10,    // Deep charcoal metallic
  grid: 0x16161f,       // Subtle dark metallic hairline grid
};

export const LIGHT_THEME_COLORS: ThemeColors = {
  background: 0xf7f6f2, // Refined warm ivory/off-white background
  fog: 0xf7f6f2,        // Soft warm ivory atmospheric fog
  primary: 0xe52d20,    // Refined threat red / SentinelX vermilion
  secondary: 0x626978,  // Secondary neutral text/slate
  accent: 0x159b72,     // Calibrated success emerald
  threat: 0xe52d20,     // Controlled threat red
  surface: 0xffffff,    // Crisp surface white
  grid: 0xe4e2dc,       // Soft warm border hairline grid
};

/**
 * Creates a wireframe glowing material for cybernetic structures
 */
export function createWireframeMaterial(color: number, opacity = 0.45): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Creates a translucent glowing shell material
 */
export function createGlowMaterial(color: number, opacity = 0.25): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.35,
    roughness: 0.15,
    metalness: 0.85,
    transmission: 0.6,
    thickness: 1.2,
    transparent: true,
    opacity,
    depthWrite: false,
  });
}

/**
 * Generates smooth CatmullRom 3D bezier curves between network nodes
 */
export function createCurvedLine(
  start: THREE.Vector3,
  end: THREE.Vector3,
  color: number,
  opacity = 0.3,
  curviness = 0.3
): THREE.Line {
  const mid = new THREE.Vector3()
    .addVectors(start, end)
    .multiplyScalar(0.5);
  // Add vertical or perpendicular curve arch
  mid.y += (start.distanceTo(end) * curviness);
  mid.z += (Math.random() - 0.5) * 2;

  const curve = new THREE.CatmullRomCurve3([start, mid, end]);
  const points = curve.getPoints(36);
  const geometry = new THREE.BufferGeometry().setFromPoints(points);

  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
  });

  const line = new THREE.Line(geometry, material);
  return line;
}

