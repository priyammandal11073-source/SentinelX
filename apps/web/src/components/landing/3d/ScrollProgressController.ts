import { MotionValue } from 'motion/react';

export interface SceneDefinition {
  index: number;
  id: string;
  anchor: string;
  label: string;
  range: [number, number];
}

export interface CheckpointInfo {
  index: number;
  id: string;
  name: string;
  range: [number, number];
  active: boolean;
  progressInSegment: number;
}

/**
 * ScrollProgressController — Frame-rate independent Motion-to-WebGL timeline bridge.
 * Synchronizes window/Motion scroll progress across the 6 continuous world locations
 * with zero React re-renders inside the animation loop.
 */
export class ScrollProgressController {
  private targetProgress = 0;
  private currentProgress = 0;
  private lastProgress = 0;
  private velocity = 0;
  private unsubscribe: (() => void) | null = null;

  public static readonly CHECKPOINTS: SceneDefinition[] = [
    { index: 0, id: 'scene-world', anchor: '#world', label: '01 Digital World', range: [0.00, 0.16] },
    { index: 1, id: 'scene-monitor', anchor: '#monitor', label: '02 Continuous Monitoring', range: [0.16, 0.34] },
    { index: 2, id: 'scene-detect', anchor: '#detect', label: '03 Threat Detection', range: [0.34, 0.52] },
    { index: 3, id: 'scene-investigate', anchor: '#investigate', label: '04 Investigation', range: [0.52, 0.70] },
    { index: 4, id: 'scene-respond', anchor: '#respond', label: '05 Incident Response', range: [0.70, 0.85] },
    { index: 5, id: 'scene-guardian', anchor: '#guardian', label: '06 Guardian Fox', range: [0.85, 1.00] },
  ];

  constructor(motionProgress?: MotionValue<number>) {
    if (motionProgress) {
      this.attachMotionValue(motionProgress);
    }
  }

  public attachMotionValue(motionProgress: MotionValue<number>): () => void {
    if (this.unsubscribe) {
      this.unsubscribe();
    }
    this.targetProgress = Math.max(0, Math.min(1, motionProgress.get()));
    this.currentProgress = this.targetProgress;
    this.lastProgress = this.targetProgress;

    this.unsubscribe = motionProgress.on('change', (latest: number) => {
      this.targetProgress = Math.max(0, Math.min(1, latest));
    });

    return () => this.dispose();
  }

  public setTarget(target: number): void {
    this.targetProgress = Math.max(0, Math.min(1, target));
  }

  /**
   * Frame-rate independent exponential smoothing toward scroll target.
   */
  public update(delta = 0.016, isReduced = false): number {
    if (isReduced) {
      this.currentProgress = this.targetProgress;
      this.velocity = 0;
      this.lastProgress = this.currentProgress;
      return this.currentProgress;
    }

    const clampedDelta = Math.min(Math.max(delta, 0.001), 0.05);
    const alpha = 1 - Math.exp(-9.5 * clampedDelta);
    this.currentProgress += (this.targetProgress - this.currentProgress) * alpha;
    this.velocity = (this.currentProgress - this.lastProgress) / clampedDelta;
    this.lastProgress = this.currentProgress;

    return this.currentProgress;
  }

  public getProgress(): number {
    return this.currentProgress;
  }

  public getTargetProgress(): number {
    return this.targetProgress;
  }

  public getVelocity(): number {
    return this.velocity;
  }

  public getSegmentProgress(start: number, end: number): number {
    if (this.currentProgress <= start) return 0;
    if (this.currentProgress >= end) return 1;
    return (this.currentProgress - start) / (end - start);
  }

  public getActiveCheckpoint(): CheckpointInfo {
    const p = this.currentProgress;
    for (let i = 0; i < ScrollProgressController.CHECKPOINTS.length; i++) {
      const cp = ScrollProgressController.CHECKPOINTS[i];
      if (p >= cp.range[0] && p <= cp.range[1]) {
        const span = cp.range[1] - cp.range[0];
        const seg = span > 0 ? (p - cp.range[0]) / span : 0;
        return {
          index: i + 1,
          id: cp.id,
          name: cp.label,
          range: cp.range,
          active: true,
          progressInSegment: seg,
        };
      }
    }

    const last = ScrollProgressController.CHECKPOINTS[ScrollProgressController.CHECKPOINTS.length - 1];
    return {
      index: ScrollProgressController.CHECKPOINTS.length,
      id: last.id,
      name: last.label,
      range: last.range,
      active: true,
      progressInSegment: 1,
    };
  }

  public dispose(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
  }
}
