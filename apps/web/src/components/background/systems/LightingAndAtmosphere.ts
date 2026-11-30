import * as THREE from 'three';
import { EnvironmentPalette, EnvironmentSubsystem } from '../types';

/**
 * LightingAndAtmosphere
 * Restrained atmospheric lighting: deep nocturnal ambient fill paired with controlled red horizon illumination.
 */
export class LightingAndAtmosphere implements EnvironmentSubsystem {
  public readonly group: THREE.Group;

  private readonly ambientLight: THREE.AmbientLight;
  private readonly redHorizonLight: THREE.PointLight;
  private readonly coolFillLight: THREE.DirectionalLight;

  constructor(palette: EnvironmentPalette, isDark: boolean, intensity = 1.0) {
    this.group = new THREE.Group();
    this.group.name = 'LightingAndAtmosphere';

    this.ambientLight = new THREE.AmbientLight(
      isDark ? 0x161922 : 0xffffff,
      isDark ? 0.65 * intensity : 0.9
    );
    this.group.add(this.ambientLight);

    this.redHorizonLight = new THREE.PointLight(
      palette.redPrimary,
      isDark ? 3.2 * intensity : 1.1 * intensity,
      140,
      1.6
    );
    this.redHorizonLight.position.set(0, 4, -48);
    this.group.add(this.redHorizonLight);

    this.coolFillLight = new THREE.DirectionalLight(
      isDark ? 0x64748b : 0xf8fafc,
      isDark ? 0.55 * intensity : 0.75
    );
    this.coolFillLight.position.set(-18, 22, 16);
    this.group.add(this.coolFillLight);
  }

  public update(_delta: number, elapsed: number, isReducedMotion: boolean): void {
    if (isReducedMotion) return;
    // Very slow atmospheric breathing on horizon red core light
    this.redHorizonLight.position.x = Math.sin(elapsed * 0.22) * 8;
    this.redHorizonLight.position.y = 4 + Math.cos(elapsed * 0.18) * 2.2;
  }

  public setTheme(palette: EnvironmentPalette, isDark: boolean): void {
    this.ambientLight.color.setHex(isDark ? 0x161922 : 0xffffff);
    this.ambientLight.intensity = isDark ? 0.65 : 0.9;

    this.redHorizonLight.color.setHex(palette.redPrimary);
    this.redHorizonLight.intensity = isDark ? 3.2 : 1.1;

    this.coolFillLight.color.setHex(isDark ? 0x64748b : 0xf8fafc);
    this.coolFillLight.intensity = isDark ? 0.55 : 0.75;
  }

  public dispose(): void {
    this.ambientLight.dispose();
    this.redHorizonLight.dispose();
    this.coolFillLight.dispose();
  }
}
