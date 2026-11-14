import { MotionValue } from 'motion/react';

export interface CheckpointInfo {
  index: number;
  id: string;
  name: string;
  range: [number, number];
  active: boolean;
  progressInSegment: number;
}

/**
 * ScrollProgressController — High-performance Motion-to-WebGL Bridge
 *
 * Coordinates continuous scroll progress from Motion for React (scrollYProgress)
 * into the persistent Three.js frame loop.
 *
 * Features:
 * - Sub-millisecond direct ref updates without triggering React DOM re-renders.
 * - Smooth spring/cubic damping for cinematic camera momentum.
 * - Exact waypoint evaluation across the 6 SentinelX storytelling checkpoints.
 * - Bidirectional reverse travel preservation (scrolling back reverses journey).
 */
export class ScrollProgressController {
  private targetProgress = 0;
  private currentProgress = 0;
  private lastProgress = 0;
  private velocity = 0;
  private unsubscribe: (() => void) | null = null;

  public static readonly CHECKPOINTS = [
    { id: 'network-arrival', name: 'Network Arrival', range: [0.00, 0.16] as [number, number] },
    { id: 'threat-investigation', name: 'Threat Investigation', range: [0.16, 0.32] as [number, number] },
    { id: 'detection-core', name: 'Detection Core Traversal', range: [0.32, 0.48] as [number, number] },
    { id: 'capabilities', name: 'Capabilities Journey', range: [0.48, 0.66] as [number, number] },
    { id: 'architecture-product', name: 'Architecture & Product Reveal', range: [0.66, 0.83] as [number, number] },
    { id: 'local-environment', name: 'Local Environment & Final Reveal', range: [0.83, 1.00] as [number, number] },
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
    this.targetProgress = motionProgress.get();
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

  public update(damping = 0.08, isReduced = false): number {
    if (isReduced) {
      this.currentProgress = this.targetProgress;
      this.velocity = 0;
      return this.currentProgress;
    }

    const delta = this.targetProgress - this.currentProgress;
    this.currentProgress += delta * damping;
    this.velocity = this.currentProgress - this.lastProgress;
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

  public isInRange(start: number, end: number, tolerance = 0.02): boolean {
    return (
      this.currentProgress >= start - tolerance &&
      this.currentProgress <= end + tolerance
    );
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
          name: cp.name,
          range: cp.range,
          active: true,
          progressInSegment: seg,
        };
      }
    }

    // Default to last checkpoint if at 1.0
    const last = ScrollProgressController.CHECKPOINTS[ScrollProgressController.CHECKPOINTS.length - 1];
    return {
      index: ScrollProgressController.CHECKPOINTS.length,
      id: last.id,
      name: last.name,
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

