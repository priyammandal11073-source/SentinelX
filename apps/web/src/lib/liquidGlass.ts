export type LiquidGlassVariant = 'ios' | 'card' | 'lens' | 'chrome';

interface SdfVariantConfig {
  mode: 'sdf';
  blur: number;
  slope: number;
  icpt: number;
  noise: number;
  disp: number;
  rim: number;
  mag: number;
  sign: number;
}

interface SlabVariantConfig {
  mode: 'slab';
  blur: number;
  slope: number;
  icpt: number;
  noise: number;
  disp: number;
  vr: number;
  glow: number;
}

type VariantConfig = SdfVariantConfig | SlabVariantConfig;

const VARIANTS: Record<LiquidGlassVariant, VariantConfig> = {
  ios: {
    mode: 'sdf',
    blur: 2.0,
    slope: 1,
    icpt: 0,
    noise: 0.015,
    disp: 0.46,
    rim: 0.34,
    mag: 0,
    sign: 1,
  },
  card: {
    mode: 'slab',
    blur: 12,
    slope: 0.98,
    icpt: 0,
    noise: 0.02,
    disp: 0.22,
    vr: 0.43,
    glow: 0.09,
  },
  lens: {
    mode: 'sdf',
    blur: 0.3,
    slope: 1,
    icpt: 0,
    noise: 0,
    disp: 0.5,
    rim: 0.55,
    mag: 0.55,
    sign: 1,
  },
  chrome: {
    mode: 'sdf',
    blur: 11,
    slope: 1,
    icpt: 0,
    noise: 0.015,
    disp: 0.32,
    rim: 0.40,
    mag: 0,
    sign: 1,
  },
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_CACHE_ENTRIES = 48;
const mapCache = new Map<string, string>();
let filterSeq = 0;

export function isChromiumEngine(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Chrom(e|ium)\//.test(navigator.userAgent);
}

export function prefersReducedMotionMedia(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function prefersReducedTransparencyMedia(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
}

function getCachedMap(key: string, make: () => string): string {
  const hit = mapCache.get(key);
  if (hit) return hit;
  if (mapCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = mapCache.keys().next().value;
    if (firstKey !== undefined) {
      mapCache.delete(firstKey);
    }
  }
  const value = make();
  mapCache.set(key, value);
  return value;
}

/**
 * Signed-distance rim displacement map matching the Apple Liquid Glass layer model.
 * Neutral 128 gray in the interior keeps underlying content sharp while bending edges.
 */
function buildSdfPixels(
  w: number,
  h: number,
  r: number,
  thick: number,
  sign: number,
  mag: number
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  const hx = w / 2 - r;
  const hy = h / 2 - r;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - hx;
      const qy = Math.abs(py) - hy;
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const len = Math.hypot(ox, oy);
      const depth = -(len + Math.min(Math.max(qx, qy), 0) - r);

      let nx: number;
      let ny: number;
      if (len > 0) {
        nx = (ox * Math.sign(px)) / len;
        ny = (oy * Math.sign(py)) / len;
      } else if (qx > qy) {
        nx = Math.sign(px) || 1;
        ny = 0;
      } else {
        nx = 0;
        ny = Math.sign(py) || 1;
      }

      const falloff = depth >= 0 && depth < thick ? Math.pow(1 - depth / thick, 2) : 0;
      let red = -nx * falloff * sign;
      let green = -ny * falloff * sign;

      if (mag && depth >= 0) {
        red += (-mag * px) / (w / 2);
        green += (-mag * py) / (h / 2);
      }

      const idx = (y * w + x) * 4;
      data[idx] = 128 + 127 * Math.max(-1, Math.min(1, red));
      data[idx + 1] = 128 + 127 * Math.max(-1, Math.min(1, green));
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  return data;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * After Effects slab displacement map with #00151C interior + soft inward rim glow.
 */
function buildSlabCanvas(w: number, h: number, r: number, glow: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = 'rgb(128,128,128)';
  ctx.fillRect(0, 0, w, h);

  ctx.beginPath();
  traceRoundedRect(ctx, 0, 0, w, h, r);
  ctx.fillStyle = 'rgb(0,21,28)';
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  traceRoundedRect(ctx, 0, 0, w, h, r);
  ctx.clip();

  const off = 20000;
  ctx.shadowColor = 'rgba(255,255,255,.75)';
  ctx.shadowBlur = glow * 1.6;
  ctx.shadowOffsetX = off;

  ctx.beginPath();
  ctx.rect(-off - 2000, -2000, w + 4000, h + 4000);
  traceRoundedRect(ctx, -off, 0, w, h, r);
  ctx.fillStyle = '#000';
  ctx.fill('evenodd');
  ctx.restore();

  return canvas;
}

function readCornerRadius(el: HTMLElement, w: number, h: number): number {
  const raw = getComputedStyle(el).borderTopLeftRadius;
  const minDim = Math.min(w, h);
  if (!raw) return Math.min(12, minDim / 2);
  if (raw.endsWith('%')) {
    return (minDim / 2) * (parseFloat(raw) / 50);
  }
  const parsed = parseFloat(raw);
  if (!Number.isFinite(parsed)) return Math.min(12, minDim / 2);
  return Math.min(parsed, minDim / 2);
}

function createFilterElement(id: string, cfg: VariantConfig): SVGFilterElement {
  const filter = document.createElementNS(SVG_NS, 'filter');
  filter.setAttribute('id', id);
  filter.setAttribute('x', '0');
  filter.setAttribute('y', '0');
  filter.setAttribute('width', '100%');
  filter.setAttribute('height', '100%');
  filter.setAttribute('color-interpolation-filters', 'sRGB');

  const comp = document.createElementNS(SVG_NS, 'feComponentTransfer');
  comp.setAttribute('in', 'SourceGraphic');
  comp.setAttribute('result', 'bc');
  for (const ch of ['R', 'G', 'B']) {
    const fn = document.createElementNS(SVG_NS, `feFunc${ch}`);
    fn.setAttribute('type', 'linear');
    fn.setAttribute('slope', String(cfg.slope));
    fn.setAttribute('intercept', String(cfg.icpt));
    comp.appendChild(fn);
  }
  filter.appendChild(comp);

  const blur = document.createElementNS(SVG_NS, 'feGaussianBlur');
  blur.setAttribute('in', 'bc');
  blur.setAttribute('stdDeviation', String(Math.max(cfg.blur, 0.1)));
  blur.setAttribute('result', 'bl');
  filter.appendChild(blur);

  const turb = document.createElementNS(SVG_NS, 'feTurbulence');
  turb.setAttribute('type', 'fractalNoise');
  turb.setAttribute('baseFrequency', '0.9');
  turb.setAttribute('numOctaves', '1');
  turb.setAttribute('seed', '3');
  turb.setAttribute('result', 't');
  filter.appendChild(turb);

  const nzMatrix = document.createElementNS(SVG_NS, 'feColorMatrix');
  nzMatrix.setAttribute('in', 't');
  nzMatrix.setAttribute('type', 'matrix');
  nzMatrix.setAttribute(
    'values',
    `1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 ${cfg.noise}`
  );
  nzMatrix.setAttribute('result', 'nz');
  filter.appendChild(nzMatrix);

  const blend = document.createElementNS(SVG_NS, 'feBlend');
  blend.setAttribute('in', 'nz');
  blend.setAttribute('in2', 'bl');
  blend.setAttribute('result', 'nb');
  filter.appendChild(blend);

  const feImg = document.createElementNS(SVG_NS, 'feImage');
  feImg.setAttribute('x', '0');
  feImg.setAttribute('y', '0');
  feImg.setAttribute('width', '100');
  feImg.setAttribute('height', '100');
  feImg.setAttribute('preserveAspectRatio', 'none');
  feImg.setAttribute('result', 'mr');
  filter.appendChild(feImg);

  const mapMatrix = document.createElementNS(SVG_NS, 'feColorMatrix');
  mapMatrix.setAttribute('in', 'mr');
  mapMatrix.setAttribute('type', 'matrix');
  mapMatrix.setAttribute('values', '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0');
  mapMatrix.setAttribute('result', 'map');
  filter.appendChild(mapMatrix);

  const disp = document.createElementNS(SVG_NS, 'feDisplacementMap');
  disp.setAttribute('in', 'nb');
  disp.setAttribute('in2', 'map');
  disp.setAttribute('scale', '28');
  disp.setAttribute('xChannelSelector', 'R');
  disp.setAttribute('yChannelSelector', 'G');
  filter.appendChild(disp);

  return filter;
}

export interface LiquidGlassHandle {
  update: (refractionMul: number) => void;
  destroy: () => void;
}

export function attachLiquidGlassLens(
  el: HTMLElement,
  defsEl: SVGDefsElement,
  variant: LiquidGlassVariant,
  getRefractionMul: () => number
): LiquidGlassHandle {
  const id = `sx-lgf-${filterSeq++}`;
  const cfg = VARIANTS[variant] || VARIANTS.ios;
  const filterEl = createFilterElement(id, cfg);
  defsEl.appendChild(filterEl);

  const feImg = filterEl.querySelector('feImage');
  const disp = filterEl.querySelector('feDisplacementMap');
  const matrices = filterEl.querySelectorAll('feColorMatrix');
  const mapMatrix = matrices[1] || null;

  const update = (refMul: number) => {
    if (prefersReducedTransparencyMedia() || refMul <= 0.01) {
      el.removeAttribute('data-lg-refracting');
      el.style.removeProperty('--lg-bf');
      return;
    }

    const w = Math.round(el.offsetWidth);
    const h = Math.round(el.offsetHeight);
    if (w < 16 || h < 16 || !feImg || !disp || !mapMatrix) {
      return;
    }

    const minDim = Math.min(w, h);
    const r = Math.round(readCornerRadius(el, w, h));
    const pressed = el.classList.contains('lg-pressed');
    const pressScale = pressed && !prefersReducedMotionMedia() ? 1.45 : 1;
    // Cap optical amplitude so wide banners / modals bend cleanly at rims without warping interiors
    const maxH = Math.min(28, minDim * cfg.disp) * refMul * pressScale;

    let url: string;
    let k = 1;

    if (cfg.mode === 'slab') {
      const glowSize = Math.round(Math.max(6, Math.min(36, minDim * cfg.glow)));
      url = getCachedMap(`slab|${w}|${h}|${r}|${glowSize}`, () =>
        buildSlabCanvas(w, h, r, glowSize).toDataURL('image/png')
      );
      k = cfg.vr;
    } else {
      const rimThick = Math.round(Math.max(6, Math.min(26, minDim * cfg.rim)));
      url = getCachedMap(`sdf|${w}|${h}|${r}|${rimThick}|${cfg.sign}|${cfg.mag}`, () => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';
        const pixels = buildSdfPixels(w, h, r, rimThick, cfg.sign, cfg.mag);
        const imgData = new ImageData(new Uint8ClampedArray(pixels), w, h);
        ctx.putImageData(imgData, 0, 0);
        return canvas.toDataURL('image/png');
      });
    }

    if (!url) return;

    feImg.setAttribute('width', String(w));
    feImg.setAttribute('height', String(h));
    feImg.setAttribute('href', url);
    disp.setAttribute('scale', (2 * maxH).toFixed(2));
    mapMatrix.setAttribute(
      'values',
      `1 0 0 0 0  0 ${k} 0 0 ${(0.5 * (1 - k)).toFixed(3)}  0 0 1 0 0  0 0 0 1 0`
    );

    el.style.setProperty('--lg-bf', `url(#${id})`);
    el.setAttribute('data-lg-refracting', 'true');
  };

  let rafPending = 0;
  const scheduleUpdate = () => {
    if (rafPending) return;
    rafPending = window.requestAnimationFrame(() => {
      rafPending = 0;
      update(getRefractionMul());
    });
  };

  const ro = new ResizeObserver(scheduleUpdate);
  ro.observe(el);

  const onDown = () => {
    if (prefersReducedMotionMedia()) return;
    el.classList.add('lg-pressed');
    update(getRefractionMul());
  };
  const onUp = () => {
    if (!el.classList.contains('lg-pressed')) return;
    el.classList.remove('lg-pressed');
    update(getRefractionMul());
  };

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('pointerleave', onUp);

  update(getRefractionMul());

  return {
    update,
    destroy: () => {
      if (rafPending) {
        window.cancelAnimationFrame(rafPending);
      }
      ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('pointerleave', onUp);
      el.removeAttribute('data-lg-refracting');
      el.classList.remove('lg-pressed');
      el.style.removeProperty('--lg-bf');
      filterEl.remove();
    },
  };
}
