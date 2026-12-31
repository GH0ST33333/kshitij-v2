/**
 * True 3D perspective ASCII renderer for the 9-step Storybook & Tower diorama.
 *
 * Every surface, ray, stone, leaf, strand of hair, lantern, ember, and poetic
 * word is projected from 3D world coordinates into crisp monospace ASCII glyphs
 * with depth shading, selective offscreen additive bloom, organic shimmer,
 * continuous C2 easing, and damped spring mouse-move parallax.
 */

import { buildDiorama, type Ember, type GlyphPoint, type Lantern, type PartId, type WordAnchor } from './geometry.ts';

interface RGB {
  r: number;
  g: number;
  b: number;
}

const CHAR_SETS: Record<string, string> = {
  swarm: 'AHM8FbdX%?*:+.',
  navy: '@#MWB8&%X*+:=~-.',
  gold: '@#8%$*+=:~.',
  parchment: 'MWN8Hbdpqoe+=~:,.',
  grass: 'mwv*#%o+;:~,.',
  ivy: '8@%#&*+=;:.',
  stone: '#MW8Hbd=+:-,.',
  water: '~-=:.,',
  hair: 'S8$&@#*=~;:',
  lanternBody: '#%8O@*+:',
  lanternCore: '@*O#',
  scramble: '+#*:=~?@%&',
  dissolve: '.*:+.',
};

const PALETTES: Record<PartId, [RGB, RGB]> = {
  sun_bg: [{ r: 13, g: 27, b: 78 }, { r: 30, g: 58, b: 140 }],
  sun_gold: [{ r: 204, g: 152, b: 44 }, { r: 255, g: 230, b: 112 }],
  cover_front: [{ r: 18, g: 38, b: 102 }, { r: 42, g: 76, b: 162 }],
  cover_front_gold: [{ r: 208, g: 158, b: 46 }, { r: 255, g: 228, b: 108 }],
  cover_back: [{ r: 15, g: 31, b: 86 }, { r: 34, g: 62, b: 138 }],
  cover_back_gold: [{ r: 188, g: 142, b: 42 }, { r: 248, g: 214, b: 98 }],
  spine: [{ r: 14, g: 28, b: 78 }, { r: 34, g: 60, b: 136 }],
  spine_gold: [{ r: 208, g: 158, b: 46 }, { r: 255, g: 228, b: 108 }],
  page_block: [{ r: 152, g: 130, b: 90 }, { r: 224, g: 205, b: 160 }],
  page_fan: [{ r: 166, g: 144, b: 102 }, { r: 236, g: 218, b: 174 }],
  page_open: [{ r: 152, g: 132, b: 92 }, { r: 228, g: 210, b: 166 }],
  water: [{ r: 18, g: 54, b: 112 }, { r: 52, g: 118, b: 192 }],
  cliff: [{ r: 54, g: 58, b: 64 }, { r: 136, g: 132, b: 124 }],
  grass: [{ r: 34, g: 100, b: 44 }, { r: 98, g: 194, b: 76 }],
  tower_stone: [{ r: 62, g: 64, b: 72 }, { r: 154, g: 148, b: 138 }],
  tower_ivy: [{ r: 30, g: 92, b: 40 }, { r: 102, g: 204, b: 80 }],
  tower_window_glow: [{ r: 255, g: 164, b: 46 }, { r: 255, g: 248, b: 194 }],
  tower_silhouette: [{ r: 8, g: 6, b: 8 }, { r: 18, g: 12, b: 12 }],
  roof_shingle: [{ r: 18, g: 38, b: 104 }, { r: 44, g: 82, b: 178 }],
  roof_gold: [{ r: 214, g: 164, b: 48 }, { r: 255, g: 234, b: 122 }],
  hair: [{ r: 240, g: 186, b: 46 }, { r: 255, g: 244, b: 176 }],
  lantern_body: [{ r: 217, g: 83, b: 30 }, { r: 255, g: 165, b: 50 }],
  lantern_core: [{ r: 255, g: 228, b: 112 }, { r: 255, g: 250, b: 212 }],
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const clampRange = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const lin = (a: number, b: number, v: number) => clamp01((v - a) / (b - a));
/** Single C2-continuous quintic smootherstep (zero 1st & 2nd derivatives at endpoints). */
const smoother = (a: number, b: number, v: number) => {
  const t = lin(a, b, v);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const easeOutQuint = (t: number) => 1 - Math.pow(1 - clamp01(t), 5);
const easeInOutQuart = (t: number) => {
  const c = clamp01(t);
  return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2;
};
const easeOutBackSoft = (t: number) => {
  const c = clamp01(t);
  const s = 0.82;
  const u = c - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
};

/** Fast deterministic hash in [0, 1) for ASCII scramble transitions. */
function scrambleHash(seed: number, charIdx: number, step: number): number {
  const v = Math.sin(seed * 91.7 + charIdx * 17.3 + step * 31.1) * 43758.5453;
  return v - Math.floor(v);
}

interface DrawItem {
  x: number;
  y: number;
  depth: number;
  size: number;
  ch: string;
  color: string;
  alpha: number;
  glow: boolean;
}

export interface DioramaController {
  /** Seek directly to a timestamp in seconds (used for reduced motion / testing). */
  seek: (seconds: number) => void;
  /** Pause/resume RAF loop when scrolled out of view or hidden. */
  setActive: (active: boolean) => void;
  destroy: () => void;
}

export interface DioramaOptions {
  onPhase?: (settled: boolean) => void;
  startTime?: number;
  reducedMotion?: boolean;
}

function pickChar(set: string, seed: number, shade: number, phaseShift = 0): string {
  const idx = Math.floor(clamp01((1 - shade) * 0.72 + seed * 0.36 + phaseShift) * (set.length - 1));
  return set[Math.max(0, Math.min(set.length - 1, idx))];
}

function charsetForPart(part: PartId): string {
  switch (part) {
    case 'sun_bg':
    case 'cover_front':
    case 'cover_back':
    case 'spine':
    case 'roof_shingle':
      return CHAR_SETS.navy;
    case 'sun_gold':
    case 'cover_front_gold':
    case 'cover_back_gold':
    case 'spine_gold':
    case 'roof_gold':
      return CHAR_SETS.gold;
    case 'page_block':
    case 'page_fan':
    case 'page_open':
      return CHAR_SETS.parchment;
    case 'grass':
      return CHAR_SETS.grass;
    case 'tower_ivy':
      return CHAR_SETS.ivy;
    case 'tower_stone':
    case 'cliff':
    case 'tower_silhouette':
      return CHAR_SETS.stone;
    case 'water':
      return CHAR_SETS.water;
    case 'hair':
      return CHAR_SETS.hair;
    case 'tower_window_glow':
    case 'lantern_core':
      return CHAR_SETS.lanternCore;
    case 'lantern_body':
      return CHAR_SETS.lanternBody;
  }
}

const MONO_FONT = '"Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

export function startDiorama(canvas: HTMLCanvasElement, opts: DioramaOptions = {}): DioramaController {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    return { seek: () => {}, setActive: () => {}, destroy: () => {} };
  }

  // Offscreen low-res glow & blur ping-pong buffers (zero full-res ctx.filter!)
  const glowCanvas = document.createElement('canvas');
  const glowCtx = glowCanvas.getContext('2d');
  const blurCanvas = document.createElement('canvas');
  const blurCtx = blurCanvas.getContext('2d');
  const supportsBlurFilter = blurCtx ? 'filter' in blurCtx : false;

  // Quantized RGB string cache & half-pixel font string cache (zero per-frame template churn)
  const colorCache = new Map<number, string>();
  const getRgb = (r: number, g: number, b: number): string => {
    const rq = r < 0 ? 0 : r > 255 ? 255 : r & 0xfc;
    const gq = g < 0 ? 0 : g > 255 ? 255 : g & 0xfc;
    const bq = b < 0 ? 0 : b > 255 ? 255 : b & 0xfc;
    const key = (rq << 16) | (gq << 8) | bq;
    let s = colorCache.get(key);
    if (!s) {
      s = `rgb(${rq},${gq},${bq})`;
      colorCache.set(key, s);
    }
    return s;
  };

  const fontCache: string[] = [];
  const getFont = (size: number): string => {
    const bin = Math.max(8, Math.min(48, Math.round(size * 2)));
    let f = fontCache[bin];
    if (!f) {
      f = `600 ${bin * 0.5}px ${MONO_FONT}`;
      fontCache[bin] = f;
    }
    return f;
  };

  let width = 1;
  let height = 1;
  let dpr = 1;
  let isMobile = window.innerWidth < 640;

  let data = buildDiorama(isMobile ? 0.58 : 0.96);
  let points: GlyphPoint[] = data.points;
  let lanterns: Lantern[] = data.lanterns;
  let words: WordAnchor[] = data.words;
  let embers: Ember[] = data.embers;

  // Pre-allocated zero-churn reusable draw pool + index order array
  const pool: DrawItem[] = [];
  const order: number[] = [];
  let drawCount = 0;

  const allocItem = (
    x: number,
    y: number,
    depth: number,
    size: number,
    ch: string,
    color: string,
    alpha: number,
    glow: boolean,
  ) => {
    const idx = drawCount++;
    let item = pool[idx];
    if (!item) {
      item = { x, y, depth, size, ch, color, alpha, glow };
      pool[idx] = item;
    } else {
      item.x = x;
      item.y = y;
      item.depth = depth;
      item.size = size;
      item.ch = ch;
      item.color = color;
      item.alpha = alpha;
      item.glow = glow;
    }
  };

  const rawStart = opts.startTime !== undefined && Number.isFinite(opts.startTime) ? Math.max(0, opts.startTime) : 0;
  let elapsed = opts.reducedMotion ? 13.8 : rawStart;
  let lastNow = performance.now();
  let active = true;
  let destroyed = false;
  let settledSent = false;
  let hasInitialized = false;
  let rafId = 0;

  let targetPx = 0;
  let targetPy = 0;
  let smoothPx = 0;
  let smoothPy = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(100, rect.width || window.innerWidth);
    height = Math.max(100, rect.height || window.innerHeight);
    const mobileNow = width < 640;
    if (mobileNow !== isMobile) {
      isMobile = mobileNow;
      data = buildDiorama(isMobile ? 0.58 : 0.96);
      points = data.points;
      lanterns = data.lanterns;
      words = data.words;
      embers = data.embers;
    }
    dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Glow buffer at 0.25x res; soft blur ping-pong buffer at 0.125x res
    glowCanvas.width = Math.max(64, Math.round(width * 0.25));
    glowCanvas.height = Math.max(48, Math.round(height * 0.25));
    if (glowCtx) {
      glowCtx.setTransform(glowCanvas.width / width, 0, 0, glowCanvas.height / height, 0, 0);
    }
    blurCanvas.width = Math.max(32, Math.round(width * 0.125));
    blurCanvas.height = Math.max(24, Math.round(height * 0.125));

    // Re-render immediately so prefers-reduced-motion / paused viewports never blank on resize
    if (hasInitialized) {
      render(elapsed);
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    targetPx = clampRange((e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2, -1, 1);
    targetPy = clampRange((e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2, -1, 1);
  };
  const onPointerLeave = () => {
    targetPx = 0;
    targetPy = 0;
  };
  const onPointerOut = (e: PointerEvent) => {
    if (!e.relatedTarget) {
      targetPx = 0;
      targetPy = 0;
    }
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerout', onPointerOut, { passive: true });
  window.addEventListener('blur', onPointerLeave, { passive: true });
  window.addEventListener('resize', resize, { passive: true });

  // Reusable projection outputs (zero object allocation per point)
  let projSx = 0;
  let projSy = 0;
  let projZ = 0;
  let projScale = 0;

  // Book / tower constants matching geometry.ts
  const coverCx = 1.09; // BOOK.halfW * 0.5
  const twX = 0.0;
  const twZ = -0.22;
  const windowCenterY = 2.86; // approx center of front arched window
  const windowFrontZ = twZ + 0.44;

  const render = (t: number) => {
    // ------------------------------------------------------------------
    // C2-continuous overlapped 9-step timeline (0:00 -> 12s+ living idle)
    // Every channel uses AT MOST ONE easing curve on linear lin(a, b, t).
    // ------------------------------------------------------------------
    const swarmToSun = easeInOutQuart(lin(0.0, 2.05, t));
    const colorShift = smoother(0.85, 2.25, t);
    const revealBook = easeInOutQuart(lin(1.65, 3.35, t));
    const openLin = lin(2.85, 4.85, t);
    const openBook = easeInOutQuart(openLin);
    const bluffLin = lin(4.15, 6.1, t);
    const towerLin = lin(5.3, 7.45, t);
    const roofWindowLin = lin(6.6, 8.6, t);
    const hairLin = lin(7.95, 11.7, t);
    const earlyLanterns = smoother(5.6, 9.2, t) * 0.34;
    const fullLanterns = smoother(8.6, 12.6, t);
    const lanternReveal = clamp01(earlyLanterns + fullLanterns * 0.85);
    const livingIdle = smoother(10.8, 12.6, t);
    const breathAmp = mix(0.35, 1.0, livingIdle);
    const parallaxAmp = mix(0.28, 1.0, smoother(0.0, 4.5, t));

    if (!settledSent && t >= 12.0) {
      settledSent = true;
      opts.onPhase?.(true);
    } else if (settledSent && t < 12.0) {
      settledSent = false;
      opts.onPhase?.(false);
    }

    // ------------------------------------------------------------------
    // Smooth overlapping C2 camera spline + breathing & spring parallax
    // ------------------------------------------------------------------
    // K0: centered on Step 1 radial swarm (0, 0.72, 0)
    // K1: overhead on golden sun medallion (1.09, 0.49, 0)
    // K2: isometric closed ornate book
    // K3: elevated front 3/4 view framing entire diorama with generous headroom
    const w01 = smoother(0.15, 2.05, t);
    const w12 = smoother(1.55, 3.25, t);
    const w23 = smoother(2.7, 4.9, t);

    const k3Dist = isMobile ? 8.35 : 8.25;
    const k3Pitch = isMobile ? 0.35 : 0.36;
    const k3Yaw = -0.3;
    const k3TargetY = isMobile ? 1.66 : 1.76;
    const k3TargetX = isMobile ? -0.1 : 0.0;

    const camDist =
      mix(mix(mix(6.2, 4.9, w01), 6.6, w12), k3Dist, w23) + Math.sin(t * 0.27) * 0.08 * breathAmp;
    const camPitch =
      mix(mix(mix(0.45, 1.38, w01), 0.84, w12), k3Pitch, w23) +
      Math.cos(t * 0.23) * 0.018 * breathAmp -
      smoothPy * 0.075 * parallaxAmp;
    const camYaw =
      mix(mix(mix(0.0, 0.0, w01), -0.5, w12), k3Yaw, w23) +
      Math.sin(t * 0.19) * 0.055 * breathAmp +
      smoothPx * 0.21 * parallaxAmp;
    const targetY = mix(mix(mix(0.72, 0.49, w01), 0.3, w12), k3TargetY, w23);
    const targetX = mix(mix(mix(0.0, coverCx, w01), 0.78, w12), k3TargetX, w23);
    const fov = Math.min(width, height * 1.15) * 1.06;

    const cosY = Math.cos(camYaw);
    const sinY = Math.sin(camYaw);
    const cosP = Math.cos(camPitch);
    const sinP = Math.sin(camPitch);

    // Camera-right basis vector on XZ plane so poetic words always read left-to-right
    const rightX = cosY;
    const rightZ = -sinY;

    const projectInto = (wx: number, wy: number, wz: number): boolean => {
      const dx = wx - targetX;
      const dy = wy - targetY;
      const rx = dx * cosY - wz * sinY;
      const rz = dx * sinY + wz * cosY;
      const ry = dy * cosP - rz * sinP;
      const zCam = dy * sinP + rz * cosP + camDist;
      if (zCam < 0.8) return false;
      const inv = fov / zCam;
      projSx = width * 0.5 + rx * inv;
      projSy = height * 0.54 - ry * inv;
      projZ = zCam;
      projScale = inv;
      return true;
    };

    const coverAngle = -openBook * Math.PI * 0.985;
    const cosC = Math.cos(coverAngle);
    const sinC = Math.sin(coverAngle);
    const hingeX = 0.0;
    const hingeY = 0.44;

    const baseGlyphSize = isMobile ? 0.112 : 0.078;
    const minGlyphPx = isMobile ? 3.9 : 4.6;
    const maxGlyphPx = 14.5;

    drawCount = 0;

    // ------------------------------------------------------------------
    // 1. Core 3D diorama point cloud
    // ------------------------------------------------------------------
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      let wx = pt.x;
      let wy = pt.y;
      let wz = pt.z;
      let alpha = 1;
      let glow = pt.glow;
      let brightness = pt.shade;
      let cycleShift = 0;
      const part = pt.part;

      if (part === 'sun_bg' || part === 'sun_gold') {
        if (openBook > 0.005) {
          const lx = wx - hingeX;
          const ly = wy - hingeY;
          wx = hingeX + lx * cosC - ly * sinC;
          wy = hingeY + lx * sinC + ly * cosC;
        }
        if (swarmToSun < 0.999) {
          const swirlA = (1 - swarmToSun) * (2.6 + pt.seed * 1.4);
          const cs = Math.cos(swirlA);
          const ss = Math.sin(swirlA);
          const sx = pt.sx * cs - pt.sz * ss;
          const sz = pt.sx * ss + pt.sz * cs;
          wx = mix(sx, wx, swarmToSun);
          wy = mix(pt.sy, wy, swarmToSun);
          wz = mix(sz, wz, swarmToSun);
        }
        // Single ease on openLin: reaches exact 0.000 before cover crosses -90° (openLin >= 0.495)
        alpha = 1 - smoother(0.32, 0.495, openLin);
        if (part === 'sun_gold') {
          brightness *= 0.9 + 0.16 * Math.sin(t * 3.2 + pt.seed * 20);
          cycleShift = Math.sin(t * 1.6 + pt.seed * 40) * 0.07;
          glow = colorShift > 0.15 + pt.seed * 0.35;
        }
      } else if (part === 'cover_front' || part === 'cover_front_gold') {
        if (revealBook <= 0.01) continue;
        // Genuine spatial swirl-in arrival as Step 3 book materializes
        if (revealBook < 0.999) {
          const arr = 1 - revealBook;
          const ang = arr * (0.95 + pt.seed * 0.65);
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const cx = wx - coverCx;
          wx = coverCx + cx * ca - wz * sa;
          wz = cx * sa + wz * ca;
          wy += arr * (0.45 + pt.seed * 0.38);
        }
        alpha = revealBook;
        if (openBook > 0.001) {
          const lx = wx - hingeX;
          const ly = wy - hingeY;
          wx = hingeX + lx * cosC - ly * sinC;
          wy = hingeY + lx * sinC + ly * cosC;
        }
        if (part === 'cover_front_gold') {
          glow = pt.glow || Math.sin(t * 2.5 + pt.seed * 35) > 0.5;
        }
      } else if (part === 'cover_back' || part === 'cover_back_gold' || part === 'spine' || part === 'spine_gold') {
        if (revealBook <= 0.01) continue;
        if (revealBook < 0.999) {
          const arr = 1 - revealBook;
          wy -= arr * (0.28 + pt.seed * 0.22);
          wx += arr * (pt.seed - 0.5) * 0.28;
        }
        if ((part === 'cover_back' || part === 'cover_back_gold') && pt.x < -0.04) {
          const leftIn = smoother(0.36, 0.80, openLin);
          if (leftIn <= 0.01) continue;
          alpha = revealBook * leftIn;
        } else {
          alpha = revealBook;
        }
        if (part === 'spine_gold' || part === 'cover_back_gold') {
          glow = pt.glow || Math.sin(t * 2.8 + pt.seed * 25) > 0.6;
        }
      } else if (part === 'page_block') {
        if (revealBook <= 0.01) continue;
        if (revealBook < 0.999) {
          wy -= (1 - revealBook) * 0.22;
        }
        const sideAlpha = pt.x > 0 ? 1 : smoother(0.50, 0.85, openLin);
        alpha = revealBook * sideAlpha;
        // Softly settle upper closed fore-edge stack glow down to open book height as cover opens
        if (pt.y > 0.26) {
          alpha *= 1 - smoother(0.28, 0.72, openLin);
          glow = glow && openLin < 0.3;
        }
      } else if (part === 'page_fan') {
        const fanWindow = smoother(0.05, 0.24, openLin) * (1 - smoother(0.76, 0.98, openLin));
        if (fanWindow <= 0.02) continue;
        // Strictly single C2 ease on raw linear openLin (zero double-easing!)
        const pageLin = lin(pt.t * 0.36, 0.56 + pt.t * 0.44, openLin);
        const pageProgress = easeInOutQuart(pageLin);
        const pa = -pageProgress * Math.PI * 0.96;
        const ripple = Math.sin(pt.u * Math.PI) * Math.sin(pageProgress * Math.PI) * 0.14;
        const lx = wx;
        const ly = wy - 0.14;
        wx = lx * Math.cos(pa) - ly * Math.sin(pa);
        wy = 0.14 + lx * Math.sin(pa) + ly * Math.cos(pa) + ripple;
        cycleShift = Math.sin(t * 2.2 + pt.seed * 36) * 0.06;
        alpha = fanWindow;
      } else if (part === 'page_open') {
        const pageIn = smoother(0.34, 0.88, openLin);
        if (pageIn <= 0.01) continue;
        alpha = pageIn;
      } else if (part === 'water' || part === 'cliff' || part === 'grass') {
        if (bluffLin <= 0.005) continue;
        // Single soft spring pop-up ease on staggered linear progress
        const localLin = lin(pt.t * 0.26, 0.66 + pt.t * 0.34, bluffLin);
        if (localLin <= 0.005) continue;
        const localRise = easeOutBackSoft(localLin);
        wy = mix(0.14, wy, localRise);
        alpha = clamp01(localLin * 1.4);
        if (part === 'water') {
          brightness *= 0.78 + 0.22 * Math.sin(t * 2.2 + pt.u * 6);
          cycleShift = Math.sin(t * 1.9 + pt.seed * 38) * 0.12;
        } else if (part === 'grass') {
          // Gentle wind sway across upper grassy bluff tips
          const swayEnv = smoothstep01(pt.t);
          wx += Math.sin(t * 1.35 + pt.x * 2.1 + pt.z * 1.6) * 0.018 * swayEnv;
          cycleShift = Math.sin(t * 1.15 + pt.seed * 42) * 0.06;
        }
      } else if (part === 'tower_stone' || part === 'tower_ivy') {
        if (towerLin <= 0.005) continue;
        const segLin = lin(pt.t * 0.48, 0.42 + pt.t * 0.58, towerLin);
        if (segLin <= 0.005) continue;
        const segIn = easeOutQuint(segLin);
        wy = mix(0.55, wy, segIn);
        alpha = clamp01(segLin * 1.35);
        if (part === 'tower_ivy') {
          // Gentle breeze sway along spiraling ivy tendrils
          wx += Math.sin(t * 1.55 + pt.t * 6.0 + pt.u) * 0.016 * (0.4 + 0.6 * pt.t);
          wz += Math.cos(t * 1.25 + pt.t * 5.0 + pt.u) * 0.012 * (0.4 + 0.6 * pt.t);
        }
      } else if (part === 'tower_window_glow' || part === 'tower_silhouette') {
        if (roofWindowLin <= 0.005) continue;
        const wIn = smoother(0.0, 0.55, roofWindowLin);
        alpha = wIn;
        if (part === 'tower_window_glow') {
          const candle = 0.88 + 0.12 * Math.sin(t * 4.8 + pt.seed * 19) + 0.05 * Math.sin(t * 11.3 + pt.seed * 7);
          brightness = Math.min(1, pt.shade * candle);
          glow = true;
        }
      } else if (part === 'roof_shingle' || part === 'roof_gold') {
        if (roofWindowLin <= 0.005) continue;
        const rLin = lin(pt.t * 0.3, 0.54 + pt.t * 0.46, roofWindowLin);
        if (rLin <= 0.005) continue;
        const rIn = easeOutQuint(rLin);
        wy += (1 - rIn) * 0.52;
        alpha = clamp01(rLin * 1.3);
        if (part === 'roof_gold') {
          brightness = 0.86 + 0.18 * Math.sin(t * 3.1 + pt.seed * 24);
          cycleShift = Math.sin(t * 1.5 + pt.seed * 34) * 0.07;
          glow = true;
        }
      } else if (part === 'hair') {
        if (hairLin <= 0.005) continue;
        const strandIn = smoother(pt.t * 0.78, pt.t * 0.78 + 0.22, hairLin);
        if (strandIn <= 0.01) continue;
        alpha = strandIn;
        const swayAmp = 0.055 * smoother(0.12, 0.55, pt.t) * (1 - smoother(0.75, 0.96, pt.t) * 0.65);
        wx += Math.sin(t * 1.9 - pt.t * 6.4 + pt.u * 1.4) * swayAmp;
        wz += Math.cos(t * 1.4 - pt.t * 4.8) * swayAmp * 0.45;
        // Traveling golden sparkle wave cascading down the hair ribbon
        const sparkleWave = Math.pow(Math.max(0, Math.sin(t * 2.5 - pt.t * 8.6 + pt.seed * 3.6)), 6);
        brightness = Math.min(1, pt.shade * (0.85 + 0.16 * Math.sin(t * 3.4 - pt.t * 8 + pt.seed * 10) + sparkleWave * 0.34));
        cycleShift = Math.sin(t * 2.1 + pt.seed * 44) * 0.08 + sparkleWave * 0.12;
        glow = true;
      }

      if (alpha <= 0.02) continue;
      if (!projectInto(wx, wy, wz)) continue;
      if (projSx < -24 || projSx > width + 24 || projSy < -24 || projSy > height + 24) continue;

      const [c0, c1] = PALETTES[part];
      const sh = clamp01(brightness);
      let r = mix(c0.r, c1.r, sh);
      let g = mix(c0.g, c1.g, sh);
      let b = mix(c0.b, c1.b, sh);

      if (part === 'sun_bg' || part === 'sun_gold') {
        const mono = 180 + sh * 75;
        r = mix(mono, r, colorShift);
        g = mix(mono, g, colorShift);
        b = mix(mono, b, colorShift);
      }

      const depthNorm = clamp01((projZ - 2.4) / 9.2);
      const depthDim = mix(1.06, 0.44, depthNorm);
      const color = getRgb(Math.round(r * depthDim), Math.round(g * depthDim), Math.round(b * depthDim));
      const size = clampRange(projScale * baseGlyphSize, minGlyphPx, maxGlyphPx);

      let chSet: string;
      if (part === 'sun_bg' || part === 'sun_gold') {
        // Per-point smooth character transition instead of single-frame snap
        chSet = colorShift > 0.1 + pt.seed * 0.72 ? charsetForPart(part) : CHAR_SETS.swarm;
      } else {
        chSet = charsetForPart(part);
      }
      const ch = pickChar(chSet, pt.seed, sh, cycleShift);

      allocItem(projSx, projSy, projZ, size, ch, color, alpha * (1 - depthNorm * 0.28), glow);
    }

    // ------------------------------------------------------------------
    // 2. Warm candle pulse halo radiating softly around the lit upper window
    // ------------------------------------------------------------------
    if (roofWindowLin > 0.15) {
      const haloIn = smoother(0.15, 0.85, roofWindowLin);
      const pulse = 0.78 + 0.22 * Math.sin(t * 2.8) + 0.08 * Math.sin(t * 7.3);
      for (let h = 0; h < 6; h++) {
        const a = (h / 6) * Math.PI * 2 + t * 0.42;
        const rad = 0.34 + 0.12 * Math.sin(t * 1.9 + h * 1.7);
        const hx = twX + Math.cos(a) * rad;
        const hy = windowCenterY + Math.sin(a) * rad * 0.85;
        const hz = windowFrontZ + 0.08 + Math.sin(t * 1.5 + h) * 0.05;
        if (!projectInto(hx, hy, hz)) continue;
        allocItem(
          projSx,
          projSy,
          projZ,
          clampRange(projScale * baseGlyphSize * 1.15, 7, 16),
          h % 2 === 0 ? '*' : '+',
          getRgb(255, Math.round(205 + 40 * pulse), Math.round(108 + 50 * pulse)),
          haloIn * 0.26 * pulse,
          true,
        );
      }
    }

    // ------------------------------------------------------------------
    // 3. Ambient Step 1 spherical halo dust
    // ------------------------------------------------------------------
    if (swarmToSun < 0.94) {
      const dustAlpha = (1 - swarmToSun) * (isMobile ? 0.72 : 0.9);
      const count = isMobile ? 42 : 70;
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + t * 0.62;
        const elev = Math.sin(k * 2.13) * 0.72;
        const rad = (isMobile ? 2.1 : 2.6) + (k % 5) * 0.5;
        if (!projectInto(Math.cos(a) * rad, 0.8 + elev * rad * 0.7, Math.sin(a) * rad)) continue;
        const dn = clamp01((projZ - 2.4) / 9.2);
        const lum = Math.round(mix(235, 95, dn));
        allocItem(
          projSx,
          projSy,
          projZ,
          clampRange(projScale * 0.082, 5.2, 15),
          CHAR_SETS.swarm[k % CHAR_SETS.swarm.length],
          getRgb(lum, lum, lum),
          dustAlpha * (1 - dn * 0.58),
          !isMobile && dn < 0.25,
        );
      }
    }

    // ------------------------------------------------------------------
    // 4. Floating paper lanterns (smoothly staggered cascade, zero plateau)
    //    Compute active poetic word bounding boxes first so lanterns gently
    //    dim out of readable letter corridors instead of colliding over words.
    // ------------------------------------------------------------------
    const wordMinPx = isMobile ? 8.5 : 10.5;
    const wordMaxPx = isMobile ? 13.5 : 17.5;
    const lanternWordGate = smoother(6.5, 11.2, t);
    const visSpanLantern = 0.30;
    const activeWordBoxes: Array<{ x0: number; x1: number; y0: number; y1: number }> = [];
    if (lanternWordGate > 0.05 && lanternReveal > 0.01) {
      for (let wi = 0; wi < words.length; wi++) {
        const w = words[wi];
        if (w.kind !== 'lantern') continue;
        const cycle = ((w.phase + (t - 6.0) * w.speed) % 1 + 1) % 1;
        if (cycle >= visSpanLantern) continue;
        const p = cycle / visSpanLantern;
        const fade = smoother(0.0, 0.18, p) * (1 - smoother(0.76, 1.0, p));
        if (lanternWordGate * fade <= 0.1) continue;
        const sideOffset = w.side * (isMobile ? w.radius * 0.68 : w.radius);
        const cx = sideOffset + Math.sin(t * 0.32 + w.seed * 6.28) * 0.10;
        const cz = w.angle + Math.cos(t * 0.25 + w.seed * 4.2) * 0.10;
        const cy = w.yBase + p * w.ySpan;
        if (!projectInto(cx, cy, cz)) continue;
        const sz = clampRange(projScale * baseGlyphSize * w.scale, wordMinPx, wordMaxPx);
        const step = isMobile ? w.charStep * 0.92 : w.charStep;
        const halfPxW = ((w.text.length - 1) * 0.5 * step * projScale) + sz * 0.9 + 18;
        const halfPxH = sz * 1.15 + 18;
        activeWordBoxes.push({
          x0: projSx - halfPxW,
          x1: projSx + halfPxW,
          y0: projSy - halfPxH,
          y1: projSy + halfPxH,
        });
      }
    }

    if (lanternReveal > 0.01) {
      const lLen = lanterns.length;
      for (let i = 0; i < lLen; i++) {
        const l = lanterns[i];
        const frac = i / Math.max(1, lLen - 1);
        const gate = smoother(5.6 + frac * 4.8, 7.6 + frac * 4.9, t);
        if (gate <= 0.01) continue;

        const cycle = (l.phase + t * l.speed) % 1;
        const wy = l.yBase + cycle * l.ySpan;
        const wx = l.x + Math.sin(t * 0.72 + l.seed) * 0.22;
        const wz = l.z + Math.cos(t * 0.54 + l.seed * 1.3) * 0.16;
        const fadeIn = smoother(0.0, 0.14, cycle);
        const fadeOut = 1 - smoother(0.84, 1.0, cycle);
        const flicker = 0.86 + 0.14 * Math.sin(t * 6.2 + l.seed * 3.1) + 0.06 * Math.sin(t * 16.5 + l.seed);
        let alpha = gate * fadeIn * fadeOut;
        if (alpha <= 0.04) continue;
        if (!projectInto(wx, wy, wz)) continue;

        // Reserve clear visual breathing room around active readable words
        if (activeWordBoxes.length > 0) {
          let wordDim = 1.0;
          for (let bi = 0; bi < activeWordBoxes.length; bi++) {
            const box = activeWordBoxes[bi];
            if (projSx >= box.x0 && projSx <= box.x1 && projSy >= box.y0 && projSy <= box.y1) {
              wordDim = l.tier === 2 ? 0.06 : 0.16;
              break;
            }
          }
          alpha *= wordDim;
          if (alpha <= 0.03) continue;
        }

        const unit = l.scale * projScale;
        if (l.tier === 0) {
          allocItem(
            projSx,
            projSy,
            projZ,
            Math.max(5.5, unit * 0.13),
            flicker > 0.9 ? '*' : '+',
            getRgb(255, Math.round(168 + 45 * flicker), Math.round(68 + 40 * flicker)),
            alpha * 0.78,
            true,
          );
          continue;
        }

        const rows = l.tier === 2 ? [-0.9, -0.3, 0.3, 0.9] : [-0.45, 0.45];
        const cols = l.tier === 2 ? [-0.7, 0, 0.7] : [-0.4, 0, 0.4];
        const stepX = Math.max(3.6, unit * 0.064);
        const stepY = Math.max(4.0, unit * 0.072);
        const baseX = projSx;
        const baseY = projSy;
        const depth = projZ;

        for (let ryIdx = 0; ryIdx < rows.length; ryIdx++) {
          const ry = rows[ryIdx];
          for (let rxIdx = 0; rxIdx < cols.length; rxIdx++) {
            const rx = cols[rxIdx];
            const isCore = Math.abs(rx) < 0.2 && Math.abs(ry) < 0.42;
            const cr = isCore ? 255 : Math.round(mix(217, 255, clamp01(flicker - 0.05)));
            const cg = isCore ? Math.round(244 * flicker) : Math.round(mix(104, 178, clamp01(0.45 + (ry + 1) * 0.22)));
            const cb = isCore ? Math.round(182 * flicker) : Math.round(mix(28, 66, clamp01(0.25 + (ry + 1) * 0.2)));
            const ch = isCore ? '@' : Math.abs(ry) > 0.7 ? '-' : Math.abs(rx) < 0.15 ? 'O' : '#';
            allocItem(
              baseX + rx * stepX,
              baseY + ry * stepY,
              depth,
              clampRange(unit * (isCore ? 0.115 : 0.095), 5.5, 12.5),
              ch,
              getRgb(cr, cg, cb),
              alpha * (isCore ? 1 : 0.9),
              true,
            );
          }
        }
      }
    }

    // ------------------------------------------------------------------
    // 5. Rising golden firefly / ember flecks around bluff & spire
    // ------------------------------------------------------------------
    if (bluffLin > 0.25) {
      const emberGate = smoother(4.8, 9.5, t);
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        const cycle = (e.phase + t * e.speed) % 1;
        const angle = e.angle + t * 0.08 * (e.seed > 50 ? 1 : -1);
        const rad = e.radius + Math.sin(t * 1.1 + e.seed) * e.wobbleAmp;
        const wx = Math.cos(angle) * rad;
        const wz = Math.sin(angle) * rad;
        const wy = e.yBase + cycle * e.ySpan;
        const fade = smoother(0.0, 0.16, cycle) * (1 - smoother(0.76, 1.0, cycle));
        const twinkle = 0.55 + 0.45 * Math.sin(t * 5.4 + e.seed * 2.7);
        const alpha = emberGate * fade * twinkle * 0.72;
        if (alpha <= 0.05) continue;
        if (!projectInto(wx, wy, wz)) continue;
        if (projSx < -16 || projSx > width + 16 || projSy < -16 || projSy > height + 16) continue;
        allocItem(
          projSx,
          projSy,
          projZ,
          clampRange(projScale * 0.068, 4.8, 9.5),
          twinkle > 0.8 ? '*' : '.',
          getRgb(255, Math.round(215 + 32 * twinkle), Math.round(112 + 78 * twinkle)),
          alpha,
          true,
        );
      }
    }

    // ------------------------------------------------------------------
    // 6. Poetic 3D ASCII Words (same depth-sorted 3D canvas pipeline!)
    //    Deterministic scramble reveal/dissolve — zero HTML overlays.
    // ------------------------------------------------------------------
    const scrambleStep = Math.floor(t * 14);

    for (let wi = 0; wi < words.length; wi++) {
      const w = words[wi];
      const text = w.text;
      const len = text.length;
      const halfSpan = (len - 1) * 0.5;

      if (w.kind === 'swarm') {
        const win = smoother(0.0, 0.22, t) * (1 - smoother(0.62, 1.02, t));
        if (win <= 0.02) continue;
        // Symmetrical tilted 360° perimeter ring framing the sphere outside the bright core
        const orbitA = w.angle + t * w.speed;
        const rx = isMobile ? w.radius * 0.68 : w.radius * 0.96;
        const ry = isMobile ? w.ySpan * 1.12 : w.ySpan * 1.05;
        const radX = mix(rx, rx * 0.78, swarmToSun);
        const radY = mix(ry, ry * 0.82, swarmToSun);
        const cx = Math.cos(orbitA) * radX;
        const cy = w.yBase + Math.sin(orbitA) * radY;
        const cz = Math.sin(orbitA * 1.0 + 0.5) * 0.62;
        const frontBias = clamp01(0.55 + Math.sin(orbitA) * 0.35 + cz * 0.15);
        const wordAlpha = win * mix(0.66, 0.98, frontBias);
        if (wordAlpha <= 0.04) continue;
        const revealP = lin(0.0, 0.38, t);
        const dissolveP = lin(0.68, 1.02, t);
        const step = isMobile ? w.charStep * 0.86 : w.charStep;

        for (let ci = 0; ci < len; ci++) {
          let ch = text[ci];
          if (ch === ' ') continue;
          const charFrac = ci / Math.max(1, len - 1);
          const resolved = revealP > charFrac * 0.65 + 0.15;
          if (!resolved) {
            ch = CHAR_SETS.scramble[Math.floor(scrambleHash(w.seed, ci, scrambleStep) * CHAR_SETS.scramble.length)];
          } else if (dissolveP > 0.35 && scrambleHash(w.seed, ci, scrambleStep + 7) < dissolveP * 0.85) {
            ch = CHAR_SETS.dissolve[Math.floor(scrambleHash(w.seed, ci, 3) * CHAR_SETS.dissolve.length)];
          }
          const off = (ci - halfSpan) * step;
          const arcY = Math.sin((charFrac - 0.5) * Math.PI) * 0.04 * (w.tilt >= 0 ? 1 : -1);
          const spread = dissolveP * dissolveP * 0.28;
          const wx = cx + rightX * (off + (ci - halfSpan) * spread * 0.25);
          const wz = cz + rightZ * (off + (ci - halfSpan) * spread * 0.25) + Math.cos(off * 1.4) * 0.06;
          const wy = cy + arcY + off * w.tilt * 0.25 + spread * (scrambleHash(w.seed, ci, 1) - 0.5);
          if (!projectInto(wx, wy, wz)) continue;
          if (projSx < -24 || projSx > width + 24 || projSy < -24 || projSy > height + 24) continue;
          const cr = Math.round(mix(232, 255, colorShift));
          const cg = Math.round(mix(236, 224, colorShift));
          const cb = Math.round(mix(248, 128, colorShift));
          allocItem(
            projSx,
            projSy,
            projZ,
            clampRange(projScale * baseGlyphSize * w.scale, wordMinPx, wordMaxPx),
            ch,
            getRgb(cr, cg, cb),
            wordAlpha,
            colorShift > 0.15 || frontBias > 0.65,
          );
        }
      } else if (w.kind === 'medallion') {
        const medIn = smoother(1.05, 1.95, t);
        // Single ease on openLin: exact 0.000 before cover crosses -90° (openLin >= 0.49)
        const medOut = 1 - smoother(0.30, 0.49, openLin);
        const medAlpha = medIn * medOut;
        if (medAlpha <= 0.02) continue;
        const gentleSway = Math.sin(t * 0.55) * w.speed;
        const revealP = lin(1.05, 2.02, t);
        const dir = w.side < 0 ? 1 : -1; // top arc & bottom arc both read left-to-right upright
        for (let ci = 0; ci < len; ci++) {
          let ch = text[ci];
          if (ch === ' ') continue;
          const charFrac = ci / Math.max(1, len - 1);
          if (revealP < charFrac * 0.68 + 0.12) {
            ch = CHAR_SETS.scramble[Math.floor(scrambleHash(w.seed, ci, scrambleStep) * CHAR_SETS.scramble.length)];
          }
          const a = w.angle + gentleSway + dir * (ci - halfSpan) * w.charStep;
          let wx = coverCx + Math.cos(a) * w.radius;
          let wy = w.yBase;
          let wz = Math.sin(a) * w.radius;
          if (openBook > 0.005) {
            const lx = wx - hingeX;
            const ly = wy - hingeY;
            wx = hingeX + lx * cosC - ly * sinC;
            wy = hingeY + lx * sinC + ly * cosC;
          }
          if (!projectInto(wx, wy, wz)) continue;
          const shimmer = 0.85 + 0.15 * Math.sin(t * 2.8 + ci * 0.7);
          allocItem(
            projSx,
            projSy,
            projZ,
            clampRange(projScale * baseGlyphSize * w.scale, isMobile ? 7.2 : 9.0, 15.0),
            ch,
            getRgb(255, Math.round(220 * shimmer + 20), Math.round(118 * shimmer)),
            medAlpha * (0.8 + 0.18 * shimmer),
            true,
          );
        }
      } else if (w.kind === 'page') {
        // Fanning-page arched word-streams start only once book is genuinely opening (openLin > 0.25)
        const localStart = 3.38 + w.phase * 2.25;
        const localDur = 1.55;
        const p = lin(localStart, localStart + localDur, t);
        if (p <= 0.001 || p >= 0.999) continue;
        const fade = smoother(0.0, 0.2, p) * (1 - smoother(0.74, 1.0, p));
        if (fade <= 0.03) continue;

        const riseEase = 1 - Math.pow(1 - p, 1.6);
        const anchorX = w.angle * (isMobile ? 0.78 : 1.05);
        const anchorZ = 0.15 + (w.seed - 0.5) * 0.35;
        const anchorY = w.yBase + riseEase * w.ySpan;
        const step = isMobile ? w.charStep * 0.88 : w.charStep;

        for (let ci = 0; ci < len; ci++) {
          let ch = text[ci];
          if (ch === ' ') continue;
          const charFrac = ci / Math.max(1, len - 1);
          const revealOk = p > charFrac * 0.14 + 0.03;
          const dissolving = p > 0.78;
          if (!revealOk) {
            ch = CHAR_SETS.scramble[Math.floor(scrambleHash(w.seed, ci, scrambleStep) * CHAR_SETS.scramble.length)];
          } else if (dissolving && scrambleHash(w.seed, ci, scrambleStep + 13) < (p - 0.78) * 4.2) {
            ch = CHAR_SETS.dissolve[Math.floor(scrambleHash(w.seed, ci, 5) * CHAR_SETS.dissolve.length)];
          }
          const off = (ci - halfSpan) * step;
          const arch = Math.sin(charFrac * Math.PI) * 0.2;
          const driftOut = dissolving ? Math.pow((p - 0.78) / 0.22, 1.6) * 0.22 : 0;
          const wx = anchorX + rightX * (off + (ci - halfSpan) * driftOut * 0.18);
          const wz = anchorZ + rightZ * (off + (ci - halfSpan) * driftOut * 0.18) + (ci - halfSpan) * 0.015;
          const wy = anchorY + arch + driftOut * (0.16 + scrambleHash(w.seed, ci, 2) * 0.2);
          if (!projectInto(wx, wy, wz)) continue;
          if (projSx < -24 || projSx > width + 24 || projSy < -24 || projSy > height + 24) continue;
          const warmth = 0.7 + 0.3 * Math.sin(t * 2.4 + ci * 0.5);
          allocItem(
            projSx,
            projSy,
            projZ,
            clampRange(projScale * baseGlyphSize * w.scale, wordMinPx, wordMaxPx),
            ch,
            getRgb(255, Math.round(mix(210, 240, warmth)), Math.round(mix(124, 186, warmth))),
            fade * 0.94,
            true,
          );
        }
      } else {
        // Step 6–9 rising lantern & tower whisper words (strictly flanking left/right sky, zero collisions!)
        if (lanternWordGate <= 0.01) continue;
        const cycle = ((w.phase + (t - 6.0) * w.speed) % 1 + 1) % 1;
        // Visible slice [0, 0.30] of 14 uniform-speed phases => 4–5 words visible, >= 1.40 units Y gap per side!
        if (cycle >= visSpanLantern) continue;
        const p = cycle / visSpanLantern;
        const fade = smoother(0.0, 0.18, p) * (1 - smoother(0.76, 1.0, p));
        const wordAlpha = lanternWordGate * fade;
        if (wordAlpha <= 0.03) continue;

        const sideOffset = w.side * (isMobile ? w.radius * 0.68 : w.radius);
        const cx = sideOffset + Math.sin(t * 0.32 + w.seed * 6.28) * 0.10;
        const cz = w.angle + Math.cos(t * 0.25 + w.seed * 4.2) * 0.10;
        const cy = w.yBase + p * w.ySpan;
        const step = isMobile ? w.charStep * 0.92 : w.charStep;

        for (let ci = 0; ci < len; ci++) {
          let ch = text[ci];
          if (ch === ' ') continue;
          const charFrac = ci / Math.max(1, len - 1);
          const resolved = p > 0.04 + charFrac * 0.14;
          const dissolving = p > 0.78;
          if (!resolved) {
            ch = CHAR_SETS.scramble[Math.floor(scrambleHash(w.seed, ci, scrambleStep) * CHAR_SETS.scramble.length)];
          } else if (dissolving && scrambleHash(w.seed, ci, scrambleStep + 19) < (p - 0.78) * 4.4) {
            ch = CHAR_SETS.dissolve[Math.floor(scrambleHash(w.seed, ci, 9) * CHAR_SETS.dissolve.length)];
          }
          const off = (ci - halfSpan) * step;
          const arcY = Math.sin(charFrac * Math.PI) * 0.05;
          const scatter = dissolving ? Math.pow((p - 0.78) / 0.22, 1.5) * 0.22 : 0;
          const wx = cx + rightX * (off + (ci - halfSpan) * scatter * 0.15);
          const wz = cz + rightZ * (off + (ci - halfSpan) * scatter * 0.15);
          const wy = cy + arcY + off * w.tilt * 0.15 + scatter * (scrambleHash(w.seed, ci, 4) * 0.22);
          if (!projectInto(wx, wy, wz)) continue;
          if (projSx < -24 || projSx > width + 24 || projSy < -24 || projSy > height + 24) continue;
          const glowPulse = 0.8 + 0.2 * Math.sin(t * 2.2 + w.seed * 12 + ci * 0.4);
          allocItem(
            projSx,
            projSy,
            projZ,
            clampRange(projScale * baseGlyphSize * w.scale, wordMinPx, wordMaxPx),
            ch,
            getRgb(255, Math.round(mix(208, 240, glowPulse)), Math.round(mix(118, 178, glowPulse))),
            wordAlpha * 0.96,
            true,
          );
        }
      }
    }

    // ------------------------------------------------------------------
    // Sort reusable index array far -> near (zero object reallocation!)
    // ------------------------------------------------------------------
    order.length = drawCount;
    for (let i = 0; i < drawCount; i++) order[i] = i;
    order.sort((a, b) => pool[b].depth - pool[a].depth);

    // ------------------------------------------------------------------
    // Pass 1: Pitch-black clear & crisp ASCII glyph pass + 0.25x glow pass
    // ------------------------------------------------------------------
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (glowCtx) {
      glowCtx.clearRect(0, 0, width, height);
      glowCtx.textAlign = 'center';
      glowCtx.textBaseline = 'middle';
    }

    let lastFont = '';
    let lastGlowFont = '';
    let glowCount = 0;

    for (let k = 0; k < drawCount; k++) {
      const item = pool[order[k]];
      const font = getFont(item.size);
      if (font !== lastFont) {
        ctx.font = font;
        lastFont = font;
      }
      ctx.globalAlpha = item.alpha;
      ctx.fillStyle = item.color;
      ctx.fillText(item.ch, item.x, item.y);

      if (glowCtx && item.glow && item.alpha >= 0.08) {
        if (font !== lastGlowFont) {
          glowCtx.font = font;
          lastGlowFont = font;
        }
        glowCtx.globalAlpha = item.alpha * 0.9;
        glowCtx.fillStyle = item.color;
        glowCtx.fillText(item.ch, item.x, item.y);
        glowCount++;
      }
    }

    ctx.globalAlpha = 1;

    // ------------------------------------------------------------------
    // Pass 2: Fast offscreen 0.25x / 0.125x bloom composite (NO full-res ctx.filter!)
    // ------------------------------------------------------------------
    if (glowCtx && blurCtx && glowCount > 0) {
      const bw = blurCanvas.width;
      const bh = blurCanvas.height;
      blurCtx.clearRect(0, 0, bw, bh);
      blurCtx.save();
      if (supportsBlurFilter) {
        blurCtx.filter = 'blur(2px)';
      }
      blurCtx.imageSmoothingEnabled = true;
      blurCtx.imageSmoothingQuality = 'high';
      blurCtx.drawImage(glowCanvas, 0, 0, bw, bh);
      blurCtx.restore();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = mix(isMobile ? 0.36 : 0.56, 0.78, smoother(0.3, 1.4, t));
      ctx.drawImage(blurCanvas, 0, 0, width, height);
      ctx.globalAlpha = mix(isMobile ? 0.16 : 0.24, 0.34, smoother(0.3, 1.4, t));
      ctx.drawImage(glowCanvas, 0, 0, width, height);
      ctx.restore();
    } else if (glowCtx && glowCount > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.56;
      ctx.drawImage(glowCanvas, 0, 0, width, height);
      ctx.restore();
    }
  };

  const loop = (now: number) => {
    if (destroyed || !active) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (!opts.reducedMotion) {
      elapsed += dt;
      // Smooth critically-damped spring feel for mouse parallax
      const lerp = 1 - Math.exp(-dt * 5.6);
      smoothPx += (targetPx - smoothPx) * lerp;
      smoothPy += (targetPy - smoothPy) * lerp;
    }

    render(elapsed);
    if (!destroyed && active && !opts.reducedMotion) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = 0;
    }
  };

  resize();
  hasInitialized = true;
  render(elapsed);
  if (!opts.reducedMotion && active) {
    rafId = requestAnimationFrame(loop);
  }

  return {
    seek(seconds: number) {
      elapsed = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
      smoothPx = 0;
      smoothPy = 0;
      targetPx = 0;
      targetPy = 0;
      render(elapsed);
    },
    setActive(next: boolean) {
      active = next;
      if (!next) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      lastNow = performance.now();
      if (!destroyed && !opts.reducedMotion && rafId === 0) {
        rafId = requestAnimationFrame(loop);
      }
    },
    destroy() {
      destroyed = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerout', onPointerOut);
      window.removeEventListener('blur', onPointerLeave);
      window.removeEventListener('resize', resize);
    },
  };
}

function smoothstep01(v: number): number {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
}
