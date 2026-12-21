export interface CameraKeyframe {
  /** Forward/backward dolly scale at [enter, mid, exit] */
  scale: [number, number, number];
  /** Horizontal camera travel at [enter, mid, exit] */
  x: [string, string, string];
  /** Vertical parallax drift at [enter, mid, exit] */
  y: [string, string, string];
  /** Image focal anchor protecting the subject across aspect ratios */
  objectPosition: string;
}

export interface BeatScrollRange {
  enterStart: number;
  enterEnd: number;
  exitStart: number;
  exitEnd: number;
}

/**
 * Compute strictly ascending scroll ranges for an arbitrary number of narrative beats.
 * Measuring real DOM offsets lets tall beats (like the Command Centre showcase) and
 * shorter transitional beats stay locked in sync with the pinned visual stage.
 */
export function computeBeatRanges(
  sectionStartRatios: number[]
): BeatScrollRange[] {
  const count = sectionStartRatios.length;
  if (count === 0) return [];

  return sectionStartRatios.map((curr, i) => {
    const prev = i > 0 ? sectionStartRatios[i - 1] : 0;
    const next = i < count - 1 ? sectionStartRatios[i + 1] : 1;

    // Crossfade occupies ~55% of the travel span between adjacent beats so the
    // camera flows continuously while each beat reaches crisp 1.0 opacity on arrival.
    const enterBand = i === 0 ? 0 : Math.min(0.068, (curr - prev) * 0.56);
    const exitBand =
      i === count - 1 ? 0 : Math.min(0.068, (next - curr) * 0.56);

    const enterStart = i === 0 ? 0 : Math.max(0, curr - enterBand);
    const enterEnd = i === 0 ? 0 : curr;
    const exitStart =
      i === count - 1 ? 1 : Math.max(curr, next - exitBand);
    const exitEnd = i === count - 1 ? 1 : next;

    return { enterStart, enterEnd, exitStart, exitEnd };
  });
}

/**
 * Fallback evenly spaced ranges used only during the initial frame before layout measurement.
 */
export function buildFallbackBeatRanges(count: number): BeatScrollRange[] {
  if (count <= 0) return [];
  const starts = Array.from({ length: count }, (_, i) => i / count);
  return computeBeatRanges(starts);
}

/**
 * Determine which high-resolution photographs should be eagerly loaded around the
 * active beat so we never force the browser to decode every large image simultaneously.
 */
export function shouldPreloadBeat(
  beatIndex: number,
  activeIndex: number,
  lookBehind = 1,
  lookAhead = 2
): boolean {
  if (beatIndex === 0) return true;
  return (
    beatIndex >= activeIndex - lookBehind &&
    beatIndex <= activeIndex + lookAhead
  );
}
