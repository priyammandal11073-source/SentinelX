import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  ThemeColors,
  createWireframeMaterial,
  disposeObject3D,
} from './ThreeDObject';
import { worldInteraction } from './WorldInteraction';

/**
 * GuardianEnvironment — Scene F: SentinelX Guardian Fox Identity (centered at 0, 1.4, -138)
 */
export class GuardianEnvironment {
  public readonly group: THREE.Group;
  public readonly interactiveTargets: THREE.Object3D[] = [];

  private sanctuaryCenter = new THREE.Vector3(0, 1.38, -138);
  private foxPivot: THREE.Group;
  private orbitalRings: THREE.Group;
  private plinthMat: THREE.MeshStandardMaterial;
  private plinthRimMat: THREE.MeshBasicMaterial;
  private innerShieldMat: THREE.MeshBasicMaterial;
  private outerShieldMat: THREE.MeshBasicMaterial;
  private cageMat: THREE.MeshBasicMaterial;
  private pulseWaveRing: THREE.Mesh;
  private pulseWaveMat: THREE.MeshBasicMaterial;
  private fallbackPlane: THREE.Mesh | null = null;
  private targetPointer = new THREE.Vector2(0, 0);
  private currentPointer = new THREE.Vector2(0, 0);
  private isDisposed = false;

  constructor(colors: ThemeColors, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'GuardianEnvironment';

    // 1. Sanctuary Dais & Protective Perimeter Rings
    const daisGroup = new THREE.Group();
    daisGroup.position.set(0, -1.65, -138);

    this.plinthMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x182032 : 0xc9d1df,
      emissive: isDark ? 0x0b1220 : 0x000000,
      emissiveIntensity: isDark ? 0.35 : 0,
      metalness: isDark ? 0.85 : 0.34,
      roughness: isDark ? 0.25 : 0.4,
    });
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.4, 0.35, 36),
      this.plinthMat
    );
    daisGroup.add(plinth);

    this.plinthRimMat = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: isDark ? 0.72 : 0.72,
    });
    const plinthRim = new THREE.Mesh(
      new THREE.TorusGeometry(4.0, 0.032, 8, 72),
      this.plinthRimMat
    );
    plinthRim.rotation.x = Math.PI / 2;
    plinthRim.position.y = 0.2;
    daisGroup.add(plinthRim);
    this.group.add(daisGroup);

    // Interactive expanding protective pulse wave ring
    this.pulseWaveMat = new THREE.MeshBasicMaterial({
      color: colors.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.pulseWaveRing = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 2.7, 48),
      this.pulseWaveMat
    );
    this.pulseWaveRing.position.copy(this.sanctuaryCenter);
    this.group.add(this.pulseWaveRing);

    // 2. Orbital Protective Shield Rings framing the Guardian Fox
    this.orbitalRings = new THREE.Group();
    this.orbitalRings.position.copy(this.sanctuaryCenter);

    this.innerShieldMat = new THREE.MeshBasicMaterial({
      color: colors.primary,
      transparent: true,
      opacity: isDark ? 0.62 : 0.56,
    });
    const innerShieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.028, 8, 72),
      this.innerShieldMat
    );
    this.orbitalRings.add(innerShieldRing);

    this.outerShieldMat = new THREE.MeshBasicMaterial({
      color: isDark ? 0x93c5fd : colors.secondary,
      transparent: true,
      opacity: isDark ? 0.4 : 0.4,
    });
    const outerShieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.35, 0.02, 8, 72),
      this.outerShieldMat
    );
    outerShieldRing.rotation.x = 0.22;
    this.orbitalRings.add(outerShieldRing);

    this.cageMat = createWireframeMaterial(
      isDark ? 0x93c5fd : colors.secondary,
      isDark ? 0.18 : 0.2
    );
    const sanctuaryCage = new THREE.Mesh(new THREE.IcosahedronGeometry(4.4, 1), this.cageMat);
    this.orbitalRings.add(sanctuaryCage);
    this.group.add(this.orbitalRings);

    // 3. Guardian Fox Pivot (centered at sanctuaryCenter)
    this.foxPivot = new THREE.Group();
    this.foxPivot.position.copy(this.sanctuaryCenter);
    this.group.add(this.foxPivot);

    // Invisible interactive hit sphere over the Guardian Fox so clicking works reliably
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.userData.sxInteract = {
      id: 'guardian-fox',
      title: 'SentinelX Guardian',
      detail: 'Click to pulse protective perimeter',
      kind: 'guardian-pulse',
    };
    this.interactiveTargets.push(hitSphere);
    this.foxPivot.add(hitSphere);

    const textureLoader = new THREE.TextureLoader();
    const fallbackUrl = `${import.meta.env.BASE_URL || '/'}assets/fox_guardian_3d.png`.replace(/\/+/g, '/');
    textureLoader.load(
      fallbackUrl,
      (tex) => {
        if (this.isDisposed || this.foxPivot.children.some((c) => c.name === 'fox_glb_root')) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(2.8, 2.8),
          new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: 0.94,
          })
        );
        this.fallbackPlane = plane;
        this.foxPivot.add(plane);
      },
      undefined,
      () => {
        // Ignore silent fallback error
      }
    );

    const loader = new GLTFLoader();
    const modelUrl = `${import.meta.env.BASE_URL || '/'}assets/fox_head_small.glb`.replace(/\/+/g, '/');
    loader.load(
      modelUrl,
      (gltf) => {
        if (this.isDisposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const model = gltf.scene;
        model.name = 'fox_glb_root';

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const center = new THREE.Vector3();
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const targetScale = 2.65 / maxDim;
        model.scale.setScalar(targetScale);
        model.position.set(
          -center.x * targetScale,
          -center.y * targetScale + 0.05,
          -center.z * targetScale
        );

        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            if (mesh.material) {
              const mat = mesh.material as THREE.MeshStandardMaterial;
              mat.roughness = Math.min(1.0, (mat.roughness || 0.6) * 1.05);
              mat.metalness = Math.max(0.05, (mat.metalness || 0.1) * 0.85);
              mat.needsUpdate = true;
            }
          }
        });

        if (this.fallbackPlane) {
          this.foxPivot.remove(this.fallbackPlane);
          disposeObject3D(this.fallbackPlane);
          this.fallbackPlane = null;
        }

        this.foxPivot.add(model);
      },
      undefined,
      (err) => {
        console.warn('[GuardianEnvironment] Using Guardian Fox 2D fallback:', err);
      }
    );
  }

  public setPointer(x: number, y: number): void {
    this.targetPointer.set(x, y);
  }

  public update(elapsed: number, delta: number, isReduced: boolean): void {
    const pulseAge = elapsed - worldInteraction.getState().guardianPulseAt;
    if (pulseAge >= 0 && pulseAge < 1.3 && !isReduced) {
      const t = pulseAge / 1.3;
      const s = 1 + t * 1.9;
      this.pulseWaveRing.scale.set(s, s, 1);
      this.pulseWaveMat.opacity = (1 - t) * 0.85;
    } else {
      this.pulseWaveMat.opacity = 0;
    }

    if (isReduced) {
      this.foxPivot.rotation.set(0, 0, 0);
      this.foxPivot.position.copy(this.sanctuaryCenter);
      return;
    }

    const alpha = 1 - Math.exp(-5.0 * Math.min(delta, 0.05));
    this.currentPointer.lerp(this.targetPointer, alpha);

    const breathY = Math.sin(elapsed * 1.4) * 0.045;
    const idleYaw = Math.sin(elapsed * 0.7) * 0.03;

    this.foxPivot.position.set(
      this.sanctuaryCenter.x,
      this.sanctuaryCenter.y + breathY,
      this.sanctuaryCenter.z
    );
    this.foxPivot.rotation.y = THREE.MathUtils.clamp(this.currentPointer.x * 0.34, -0.38, 0.38) + idleYaw;
    this.foxPivot.rotation.x = THREE.MathUtils.clamp(-this.currentPointer.y * 0.18, -0.2, 0.2);

    this.orbitalRings.rotation.y = elapsed * 0.08;
    if (this.orbitalRings.children[0]) {
      this.orbitalRings.children[0].rotation.z = elapsed * 0.25;
    }
    if (this.orbitalRings.children[1]) {
      this.orbitalRings.children[1].rotation.z = -elapsed * 0.16;
    }
  }

  public setColors(colors: ThemeColors, isDark = true): void {
    this.plinthMat.color.setHex(isDark ? 0x182032 : 0xc9d1df);
    this.plinthMat.emissive.setHex(isDark ? 0x0b1220 : 0x000000);
    this.plinthMat.emissiveIntensity = isDark ? 0.35 : 0;
    this.plinthMat.metalness = isDark ? 0.85 : 0.34;
    this.plinthMat.roughness = isDark ? 0.25 : 0.4;

    this.plinthRimMat.color.setHex(colors.primary);
    this.plinthRimMat.opacity = 0.72;

    this.innerShieldMat.color.setHex(colors.primary);
    this.innerShieldMat.opacity = isDark ? 0.62 : 0.56;

    this.outerShieldMat.color.setHex(isDark ? 0x93c5fd : colors.secondary);
    this.outerShieldMat.opacity = 0.4;

    this.cageMat.color.setHex(isDark ? 0x93c5fd : colors.secondary);
    this.cageMat.opacity = isDark ? 0.18 : 0.2;

    this.pulseWaveMat.color.setHex(colors.accent);
  }

  public dispose(): void {
    this.isDisposed = true;
    disposeObject3D(this.group);
  }
}
