import * as THREE from 'three';
import { ThemeColors } from './ThreeDObject';

/**
 * LightingSystem — Persistent 3D Lighting Rig
 * Manages atmospheric lighting, directional key/fill lights,
 * dynamic threat illumination, and Detection Core radiant glows.
 */
export class LightingSystem {
  public group: THREE.Group;
  public ambientLight: THREE.AmbientLight;
  public keyLight: THREE.DirectionalLight;
  public rimLight: THREE.DirectionalLight;
  public threatPointLight: THREE.PointLight;
  public coreInternalLight: THREE.PointLight;

  constructor(colors: ThemeColors, isDark: boolean) {
    this.group = new THREE.Group();
    this.group.name = 'LightingSystem';

    // 1. Ambient atmospheric fill (deep charcoal in dark mode, soft warm daylight in light mode)
    this.ambientLight = new THREE.AmbientLight(
      isDark ? 0x0e0e14 : 0xf4f1eb,
      isDark ? 1.05 : 1.35
    );
    this.group.add(this.ambientLight);

    // 2. High-Specular Key Light (Crisp cool white specular highlight catching dark metallic bevels)
    this.keyLight = new THREE.DirectionalLight(
      isDark ? 0xf5f7ff : 0xffffff,
      isDark ? 2.8 : 1.8
    );
    this.keyLight.position.set(24, 32, 26);
    this.group.add(this.keyLight);

    // 3. Vermilion Rim / Grazing Light (Edge separation grazing dark titanium silhouettes from behind)
    this.rimLight = new THREE.DirectionalLight(
      colors.primary,
      isDark ? 1.85 : 1.1
    );
    this.rimLight.position.set(-24, -14, -20);
    this.group.add(this.rimLight);

    // 4. Dynamic Threat Point Light (Anchored near WIN-SRV-DC01 host at -14, 2.5, -6)
    this.threatPointLight = new THREE.PointLight(colors.threat, 0, 32, 1.6);
    this.threatPointLight.position.set(-14, 2.5, -6);
    this.group.add(this.threatPointLight);

    // 5. Internal Core Radiant Light (Internal illumination radiating from center 0, 0, 0)
    this.coreInternalLight = new THREE.PointLight(colors.primary, 1.8, 24, 1.8);
    this.coreInternalLight.position.set(0, 0, 0);
    this.group.add(this.coreInternalLight);
  }

  public update(scrollProgress: number, colors: ThemeColors) {
    // Scene 2: Threat Investigation ([0.14, 0.34])
    // Threat point light smoothly flares when the anomaly is detected
    if (scrollProgress >= 0.14 && scrollProgress <= 0.34) {
      const t = Math.sin(((scrollProgress - 0.14) / 0.20) * Math.PI);
      this.threatPointLight.intensity = t * 3.6;
    } else {
      this.threatPointLight.intensity = 0;
    }

    // Scene 3: Detection Core Traversal ([0.30, 0.50])
    // Internal light intensifies as outer armor dilates and camera enters the core
    if (scrollProgress >= 0.30 && scrollProgress <= 0.50) {
      const t = Math.sin(((scrollProgress - 0.30) / 0.20) * Math.PI);
      this.coreInternalLight.intensity = 1.8 + t * 4.2;
    } else {
      this.coreInternalLight.intensity = 1.8;
    }

    // Synchronize colors with active theme
    this.threatPointLight.color.setHex(colors.threat);
    this.coreInternalLight.color.setHex(colors.primary);
  }

  public setColors(colors: ThemeColors, isDark: boolean) {
    this.ambientLight.color.setHex(isDark ? 0x0e0e14 : 0xf4f1eb);
    this.ambientLight.intensity = isDark ? 1.05 : 1.35;
    this.keyLight.color.setHex(isDark ? 0xf5f7ff : 0xffffff);
    this.keyLight.intensity = isDark ? 2.8 : 1.8;
    this.rimLight.color.setHex(colors.primary);
    this.rimLight.intensity = isDark ? 1.85 : 1.1;
  }
}

