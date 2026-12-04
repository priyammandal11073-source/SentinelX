import * as THREE from 'three';
import { ThemeColors, disposeObject3D } from './ThreeDObject';

/**
 * LightingSystem — Luminous Dual-Theme Atmospheric Lighting Rig
 *
 * Includes a cursor-following interactive spotlight, cool ice-slate specular rim light,
 * warm studio key light, and localized illumination for all 6 continuous world zones.
 */
export class LightingSystem {
  public readonly group: THREE.Group;

  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private coolFillLight: THREE.DirectionalLight;

  private cursorLight: THREE.PointLight;
  private targetCursorWorld = new THREE.Vector3(0, 2, 10);

  private monitorLight: THREE.PointLight;
  private threatLight: THREE.PointLight;
  private investigationLight: THREE.PointLight;
  private responseLight: THREE.PointLight;
  private guardianKeyLight: THREE.PointLight;
  private guardianRimLight: THREE.PointLight;
  private isDark = true;

  constructor(colors: ThemeColors, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'LightingSystem';
    this.isDark = isDark;

    // 1. Base global fill (rich midnight-blue ambient in dark mode so geometry never goes pitch black)
    this.ambientLight = new THREE.AmbientLight(
      isDark ? 0x20273b : 0xeef2f7,
      isDark ? 1.85 : 0.92
    );
    this.group.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(
      isDark ? 0xe0ecff : 0xffffff,
      isDark ? 0x161c2c : 0xc5cedb,
      isDark ? 1.05 : 0.62
    );
    this.group.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      isDark ? 0xf8faff : 0xffffff,
      isDark ? 3.1 : 2.15
    );
    this.keyLight.position.set(22, 34, 24);
    this.group.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(
      colors.primary,
      isDark ? 1.95 : 0.85
    );
    this.rimLight.position.set(-24, 8, -32);
    this.group.add(this.rimLight);

    // Subtle cool silver-ice directional fill from opposite side for dimensional separation
    this.coolFillLight = new THREE.DirectionalLight(
      isDark ? 0x93c5fd : 0xe2e8f0,
      isDark ? 1.05 : 0.45
    );
    this.coolFillLight.position.set(-18, 18, 16);
    this.group.add(this.coolFillLight);

    // Interactive cursor-following spotlight illuminating nearby 3D structures
    this.cursorLight = new THREE.PointLight(
      isDark ? 0xe0ecff : 0xffffff,
      isDark ? 3.2 : 1.1,
      36,
      1.35
    );
    this.cursorLight.position.set(0, 3, 12);
    this.group.add(this.cursorLight);

    // 2. Scene-specific localized lights along the world trajectory
    this.monitorLight = new THREE.PointLight(0xdbeafe, isDark ? 2.6 : 1.4, 30, 1.45);
    this.monitorLight.position.set(-5.5, 4.8, -24);
    this.group.add(this.monitorLight);

    this.threatLight = new THREE.PointLight(colors.threat, 1.4, 34, 1.4);
    this.threatLight.position.set(7.5, 4.0, -52);
    this.group.add(this.threatLight);

    this.investigationLight = new THREE.PointLight(0xeef4ff, isDark ? 2.4 : 1.0, 32, 1.4);
    this.investigationLight.position.set(-4.0, 4.8, -80);
    this.group.add(this.investigationLight);

    this.responseLight = new THREE.PointLight(colors.accent, 1.4, 32, 1.4);
    this.responseLight.position.set(3.5, 4.2, -108);
    this.group.add(this.responseLight);

    // 3. Guardian Fox Sanctuary studio lighting (Scene F at z = -138)
    this.guardianKeyLight = new THREE.PointLight(
      isDark ? 0xfff7f7 : 0xffffff,
      isDark ? 3.4 : 1.65,
      26,
      1.3
    );
    this.guardianKeyLight.position.set(3.0, 4.2, -133);
    this.group.add(this.guardianKeyLight);

    this.guardianRimLight = new THREE.PointLight(
      colors.primary,
      isDark ? 5.2 : 2.6,
      22,
      1.25
    );
    this.guardianRimLight.position.set(-3.2, 2.6, -141.5);
    this.group.add(this.guardianRimLight);
  }

  public setCursorWorldTarget(cameraPos: THREE.Vector3, lookTarget: THREE.Vector3, ndcX: number, ndcY: number): void {
    const dir = new THREE.Vector3().subVectors(lookTarget, cameraPos).normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, dir).normalize();

    this.targetCursorWorld
      .copy(cameraPos)
      .addScaledVector(dir, 14)
      .addScaledVector(right, ndcX * 9.5)
      .addScaledVector(up, ndcY * 5.5);
  }

  public update(elapsed: number, scrollProgress: number, cameraPos: THREE.Vector3, colors: ThemeColors, isReduced: boolean): void {
    this.keyLight.position.set(cameraPos.x + 18, 28, cameraPos.z + 20);
    this.rimLight.position.set(cameraPos.x - 20, 8, cameraPos.z - 28);
    this.coolFillLight.position.set(cameraPos.x - 16, 18, cameraPos.z + 14);

    if (!isReduced) {
      this.cursorLight.position.lerp(this.targetCursorWorld, 0.08);
    }

    const monitorFocus = Math.max(0, 1 - Math.abs(scrollProgress - 0.25) / 0.16);
    this.monitorLight.intensity = (this.isDark ? 1.8 : 0.5) + monitorFocus * (this.isDark ? 2.4 : 1.1);

    const threatFocus = Math.max(0, 1 - Math.abs(scrollProgress - 0.43) / 0.16);
    const pulse = isReduced ? 1 : 0.85 + Math.sin(elapsed * 4.5) * 0.15;
    this.threatLight.intensity = (0.8 + threatFocus * (this.isDark ? 4.4 : 2.9)) * pulse;
    this.threatLight.color.setHex(colors.threat);

    const invFocus = Math.max(0, 1 - Math.abs(scrollProgress - 0.61) / 0.16);
    this.investigationLight.intensity = (this.isDark ? 1.6 : 0.4) + invFocus * (this.isDark ? 2.6 : 1.2);

    const respFocus = Math.max(0, 1 - Math.abs(scrollProgress - 0.78) / 0.15);
    this.responseLight.intensity = (this.isDark ? 1.1 : 0.5) + respFocus * (this.isDark ? 2.6 : 1.5);
    this.responseLight.color.setHex(colors.accent);

    const foxFocus = Math.max(0, (scrollProgress - 0.80) / 0.20);
    this.guardianKeyLight.intensity = (this.isDark ? 2.2 : 0.9) + foxFocus * (this.isDark ? 2.6 : 1.3);
    this.guardianRimLight.intensity = (this.isDark ? 3.0 : 1.4) + foxFocus * (this.isDark ? 4.4 : 2.4);
    this.guardianRimLight.color.setHex(colors.primary);
  }

  public setColors(colors: ThemeColors, isDark: boolean): void {
    this.isDark = isDark;
    this.ambientLight.color.setHex(isDark ? 0x20273b : 0xeef2f7);
    this.ambientLight.intensity = isDark ? 1.85 : 0.92;
    this.hemiLight.color.setHex(isDark ? 0xe0ecff : 0xffffff);
    this.hemiLight.groundColor.setHex(isDark ? 0x161c2c : 0xc5cedb);
    this.hemiLight.intensity = isDark ? 1.05 : 0.62;
    this.keyLight.color.setHex(isDark ? 0xf8faff : 0xffffff);
    this.keyLight.intensity = isDark ? 3.1 : 2.15;
    this.rimLight.color.setHex(colors.primary);
    this.rimLight.intensity = isDark ? 1.95 : 0.85;
    this.coolFillLight.color.setHex(isDark ? 0x93c5fd : 0xe2e8f0);
    this.coolFillLight.intensity = isDark ? 1.05 : 0.45;
    this.cursorLight.color.setHex(isDark ? 0xe0ecff : 0xffffff);
    this.cursorLight.intensity = isDark ? 3.2 : 1.1;
    this.guardianKeyLight.color.setHex(isDark ? 0xfff7f7 : 0xffffff);
    this.threatLight.color.setHex(colors.threat);
    this.responseLight.color.setHex(colors.accent);
    this.guardianRimLight.color.setHex(colors.primary);
  }

  public dispose(): void {
    disposeObject3D(this.group);
  }
}
