import * as THREE from 'three';

/**
 * ThreeDObject — Shared 3D design tokens, reusable procedural geometry, and disposal utilities.
 * Calibrated for both luminous midnight-obsidian dark mode and crisp architectural light mode.
 */

export interface ThemeColors {
  background: number;
  fog: number;
  primary: number;      // SentinelX red (#FF334B / #D72517)
  secondary: number;    // Cool silver-slate
  accent: number;       // Verified / calm response emerald (#2BD48D / #159B72)
  threat: number;       // Crimson alert red
  surface: number;      // Chassis base
  gridMinor: number;    // Subtle hairline grid
  gridMajor: number;    // Major grid line
  textLight: number;    // Crisp foreground contrast
}

export const DARK_THEME_COLORS: ThemeColors = {
  background: 0x090c14,
  fog: 0x0b0f19,
  primary: 0xff364e,
  secondary: 0x94a3b8,
  accent: 0x34d399,
  threat: 0xff2b45,
  surface: 0x1b2232,
  gridMinor: 0x232c3f,
  gridMajor: 0x6b2232,
  textLight: 0xf4f7fb,
};

export const LIGHT_THEME_COLORS: ThemeColors = {
  background: 0xf4f6fa,
  fog: 0xebeef5,
  primary: 0xd72517,
  secondary: 0x475569,
  accent: 0x159b72,
  threat: 0xd72517,
  surface: 0xd8dee9,
  gridMinor: 0xc5cddb,
  gridMajor: 0xb08a92,
  textLight: 0x14161c,
};

export interface HardwareMaterialBundle {
  chassisMats: THREE.MeshStandardMaterial[];
  edgeMats: THREE.LineBasicMaterial[];
  screenMats: THREE.MeshBasicMaterial[];
  ledMats: THREE.MeshBasicMaterial[];
  threatChassisMats: THREE.MeshStandardMaterial[];
  threatEdgeMats: THREE.LineBasicMaterial[];
}

export function applyHardwareTheme(bundle: HardwareMaterialBundle, colors: ThemeColors, isDark: boolean): void {
  bundle.chassisMats.forEach((mat) => {
    mat.color.setHex(isDark ? 0x1c2333 : 0xcfd6e3);
    mat.emissive.setHex(isDark ? 0x0c111d : 0x000000);
    mat.emissiveIntensity = isDark ? 0.35 : 0;
    mat.metalness = isDark ? 0.78 : 0.32;
    mat.roughness = isDark ? 0.24 : 0.42;
  });
  bundle.edgeMats.forEach((mat) => {
    mat.color.setHex(isDark ? 0x64748b : 0x475569);
    mat.opacity = isDark ? 0.76 : 0.72;
  });
  bundle.screenMats.forEach((mat) => {
    mat.color.setHex(isDark ? 0x23344d : 0x18202c);
    mat.opacity = isDark ? 0.92 : 0.94;
  });
  bundle.ledMats.forEach((mat) => {
    mat.color.setHex(isDark ? 0xcbd5e1 : 0x334155);
    mat.opacity = isDark ? 0.82 : 0.78;
  });
  bundle.threatChassisMats.forEach((mat) => {
    mat.color.setHex(isDark ? 0x221720 : 0xcbd2e0);
    mat.emissive.setHex(isDark ? 0x3a0c16 : 0x000000);
    mat.emissiveIntensity = isDark ? 0.45 : 0;
    mat.metalness = isDark ? 0.8 : 0.35;
    mat.roughness = isDark ? 0.22 : 0.4;
  });
  bundle.threatEdgeMats.forEach((mat) => {
    mat.color.setHex(colors.threat);
    mat.opacity = isDark ? 0.92 : 0.92;
  });
}

/**
 * Generates a soft radial bokeh glow CanvasTexture for delicate atmospheric particles.
 */
export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
    grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWireframeMaterial(color: number, opacity = 0.4): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity,
    depthWrite: false,
  });
}

/**
 * Generates a smooth Catmull-Rom 3D conduit line and curve between two world coordinates.
 */
export function createCurvedConduit(
  start: THREE.Vector3,
  end: THREE.Vector3,
  color: number,
  opacity = 0.3,
  archHeight = 1.8,
  segments = 36
): { line: THREE.Line; curve: THREE.CatmullRomCurve3 } {
  const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
  mid.y += archHeight;

  const curve = new THREE.CatmullRomCurve3([start.clone(), mid, end.clone()]);
  const points = curve.getPoints(segments);
  const geometry = new THREE.BufferGeometry().setFromPoints(points);

  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });

  const line = new THREE.Line(geometry, material);
  return { line, curve };
}

/**
 * Legacy-compatible helper returning only the curved THREE.Line.
 */
export function createCurvedLine(
  start: THREE.Vector3,
  end: THREE.Vector3,
  color: number,
  opacity = 0.3,
  curviness = 0.3
): THREE.Line {
  const archHeight = start.distanceTo(end) * curviness;
  return createCurvedConduit(start, end, color, opacity, archHeight, 36).line;
}

/**
 * Builds a stylized 3D server rack / blade tower from brushed-titanium/anodized-slate geometry.
 */
export function createServerRackMesh(
  colors: ThemeColors,
  height = 2.4,
  isDark = true,
  isThreat = false
): {
  group: THREE.Group;
  chassisMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  ledMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const bodyGeo = new THREE.BoxGeometry(0.95, height, 0.95);
  const chassisMat = new THREE.MeshStandardMaterial({
    color: isThreat ? (isDark ? 0x221720 : 0xcbd2e0) : isDark ? 0x1c2333 : 0xcfd6e3,
    emissive: isThreat ? (isDark ? 0x3a0c16 : 0x000000) : isDark ? 0x0c111d : 0x000000,
    emissiveIntensity: isThreat ? (isDark ? 0.45 : 0) : isDark ? 0.35 : 0,
    metalness: isDark ? 0.78 : 0.32,
    roughness: isDark ? 0.24 : 0.42,
  });
  const body = new THREE.Mesh(bodyGeo, chassisMat);
  body.position.y = height / 2;
  group.add(body);

  const edgesGeo = new THREE.EdgesGeometry(bodyGeo);
  const edgeMat = new THREE.LineBasicMaterial({
    color: isThreat ? colors.threat : isDark ? 0x64748b : 0x475569,
    transparent: true,
    opacity: isThreat ? 0.92 : isDark ? 0.76 : 0.72,
  });
  const edges = new THREE.LineSegments(edgesGeo, edgeMat);
  edges.position.y = height / 2;
  group.add(edges);

  const ledGeo = new THREE.PlaneGeometry(0.08, height * 0.7);
  const ledMat = new THREE.MeshBasicMaterial({
    color: isThreat ? colors.threat : isDark ? 0xcbd5e1 : 0x334155,
    transparent: true,
    opacity: isThreat ? 0.96 : isDark ? 0.82 : 0.78,
  });
  const led = new THREE.Mesh(ledGeo, ledMat);
  led.position.set(0.28, height * 0.5, 0.48);
  group.add(led);

  return { group, chassisMat, edgeMat, ledMat };
}

/**
 * Builds a recognizable 3D computer endpoint (angled illuminated screen + brushed chassis).
 */
export function createWorkstationMesh(
  colors: ThemeColors,
  isDark = true,
  accentColor?: number
): {
  group: THREE.Group;
  chassisMat: THREE.MeshStandardMaterial;
  screenMat: THREE.MeshBasicMaterial;
  edgeMat: THREE.LineBasicMaterial;
} {
  const group = new THREE.Group();

  const chassisMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1c2333 : 0xcfd6e3,
    emissive: isDark ? 0x0c111d : 0x000000,
    emissiveIntensity: isDark ? 0.35 : 0,
    metalness: isDark ? 0.78 : 0.32,
    roughness: isDark ? 0.24 : 0.4,
  });

  const baseGeo = new THREE.BoxGeometry(0.95, 0.08, 0.65);
  const base = new THREE.Mesh(baseGeo, chassisMat);
  base.position.y = 0.04;
  group.add(base);

  const standGeo = new THREE.BoxGeometry(0.14, 0.34, 0.1);
  const stand = new THREE.Mesh(standGeo, chassisMat);
  stand.position.set(0, 0.22, -0.14);
  group.add(stand);

  const monitorGeo = new THREE.BoxGeometry(1.32, 0.8, 0.06);
  const monitor = new THREE.Mesh(monitorGeo, chassisMat);
  monitor.position.set(0, 0.64, -0.08);
  monitor.rotation.x = -0.08;
  group.add(monitor);

  const edgeMat = new THREE.LineBasicMaterial({
    color: accentColor ?? (isDark ? 0x64748b : 0x475569),
    transparent: true,
    opacity: isDark ? 0.8 : 0.82,
  });
  const monitorEdges = new THREE.LineSegments(new THREE.EdgesGeometry(monitorGeo), edgeMat);
  monitorEdges.position.copy(monitor.position);
  monitorEdges.rotation.copy(monitor.rotation);
  group.add(monitorEdges);

  const screenGeo = new THREE.PlaneGeometry(1.18, 0.66);
  const screenMat = new THREE.MeshBasicMaterial({
    color: accentColor ?? (isDark ? 0x23344d : 0x18202c),
    transparent: true,
    opacity: accentColor ? (isDark ? 0.76 : 0.82) : (isDark ? 0.92 : 0.94),
  });
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(0, 0.64, -0.045);
  screen.rotation.x = -0.08;
  group.add(screen);

  const barGeo = new THREE.PlaneGeometry(1.02, 0.065);
  const barMat = new THREE.MeshBasicMaterial({
    color: accentColor ?? (isDark ? 0xe2e8f0 : colors.secondary),
    transparent: true,
    opacity: 0.92,
  });
  const bar = new THREE.Mesh(barGeo, barMat);
  bar.position.set(0, 0.84, -0.04);
  bar.rotation.x = -0.08;
  group.add(bar);

  return { group, chassisMat, screenMat, edgeMat };
}

/**
 * Recursively disposes geometries, materials, and textures in a 3D subtree.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const material = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(material)) {
      material.forEach((m) => disposeMaterial(m));
    } else if (material) {
      disposeMaterial(material);
    }
  });
}

function disposeMaterial(mat: THREE.Material): void {
  const anyMat = mat as unknown as Record<string, unknown>;
  for (const key of Object.keys(anyMat)) {
    const val = anyMat[key];
    if (val && typeof val === 'object' && 'isTexture' in val && (val as THREE.Texture).isTexture) {
      (val as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}
