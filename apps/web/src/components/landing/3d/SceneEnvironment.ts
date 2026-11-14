import * as THREE from 'three';
import { ThemeColors } from './ThreeDObject';

/**
 * SceneEnvironment — 3D Cybernetic World Environment
 * Manages spatial grid floor, deep starfield constellations, and volumetric fog.
 */
export class SceneEnvironment {
  public group: THREE.Group;
  public gridFloor: THREE.GridHelper;
  public starfield: THREE.Points;

  private starMat: THREE.PointsMaterial;

  constructor(colors: ThemeColors, isDark = true) {
    this.group = new THREE.Group();
    this.group.name = 'SceneEnvironment';

    // 1. Technical Coordinate Grid Floor (y: -12)
    this.gridFloor = new THREE.GridHelper(140, 42, colors.primary, colors.grid);
    this.gridFloor.position.y = -12;
    (this.gridFloor.material as THREE.Material).transparent = true;
    (this.gridFloor.material as THREE.Material).opacity = isDark ? 0.22 : 0.12;
    this.group.add(this.gridFloor);

    // 2. Volumetric Deep Starfield (800 stars)
    const starCount = 800;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 180;
      starPositions[i + 1] = (Math.random() - 0.5) * 120;
      starPositions[i + 2] = (Math.random() - 0.5) * 140;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: isDark ? colors.primary : 0xe4e2dc,
      size: isDark ? 0.65 : 0.35,
      transparent: true,
      opacity: isDark ? 0.45 : 0.22,
      blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.starfield = new THREE.Points(starGeo, this.starMat);
    this.group.add(this.starfield);
  }

  public update(time: number, isReduced: boolean) {
    if (!isReduced) {
      this.starfield.rotation.y = -time * 0.006;
      this.starfield.rotation.x = Math.sin(time * 0.004) * 0.02;
    }
  }

  public setColors(colors: ThemeColors, isDark = true) {
    this.starMat.color.setHex(isDark ? colors.primary : 0xe4e2dc);
    this.starMat.size = isDark ? 0.65 : 0.35;
    this.starMat.opacity = isDark ? 0.45 : 0.22;
    this.starMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this.starMat.needsUpdate = true;
  }
}

