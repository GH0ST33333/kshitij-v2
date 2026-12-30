/**
 * True 3D perspective ASCII renderer for the 9-step Storybook & Tower diorama.
 *
 * Every surface, ray, stone, leaf, strand of hair, and lantern is projected
 * from 3D world coordinates into crisp monospace ASCII glyphs with depth
 * shading, selective additive glow/bloom, and damped mouse-move parallax.
 */

import { buildDiorama, type GlyphPoint, type Lantern, type PartId } from './geometry.ts';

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
  tower_silhouette: [{ r: 10, g: 8, b: 10 }, { r: 22, g: 16, b: 14 }],
  roof_shingle: [{ r: 18, g: 38, b: 104 }, { r: 44, g: 82, b: 178 }],
  roof_gold: [{ r: 214, g: 164, b: 48 }, { r: 255, g: 234, b: 122 }],
  hair: [{ r: 240, g: 186, b: 46 }, { r: 255, g: 244, b: 176 }],
  lantern_body: [{ r: 217, g: 83, b: 30 }, { r: 255, g: 165, b: 50 }],
  lantern_core: [{ r: 255, g: 228, b: 112 }, { r: 255, g: 250, b: 212 }],
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutCubic = (t: number) => {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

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
  /** Pause/resume RAF loop when scrolled out of view. */
  setActive: (active: boolean) => void;
  destroy: () => void;
}

export interface DioramaOptions {
  onPhase?: (settled: boolean) => void;
  startTime?: number;
  reducedMotion?: boolean;
}

function pickChar(set: string, seed: number, shade: number): string {
  const idx = Math.floor(clamp01((1 - shade) * 0.72 + seed * 0.36) * (set.length - 1));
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

export function startDiorama(canvas: HTMLCanvasElement, opts: DioramaOptions = {}): DioramaController {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    return { seek: () => {}, setActive: () => {}, destroy: () => {} };
  }

  // Offscreen additive glow canvas (quarter res + soft blur) for emissive bloom.
  const glowCanvas = document.createElement('canvas');
  const glowCtx = glowCanvas.getContext('2d');

  let width = 1;
  let height = 1;
  let dpr = 1;
  let isMobile = window.innerWidth < 640;

  let { points, lanterns } = buildDiorama(isMobile ? 0.58 : 0.96);

  // Reusable draw buffer (avoid GC churn per frame)
  const drawList: DrawItem[] = [];

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(100, rect.width || window.innerWidth);
    height = Math.max(100, rect.height || window.innerHeight);
    const mobileNow = width < 640;
    if (mobileNow !== isMobile) {
      isMobile = mobileNow;
      ({ points, lanterns } = buildDiorama(isMobile ? 0.58 : 0.96));
    }
    dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Glow buffer at ~28% resolution for fast soft bloom
    glowCanvas.width = Math.max(80, Math.round(width * 0.28));
    glowCanvas.height = Math.max(60, Math.round(height * 0.28));
    if (glowCtx) {
      glowCtx.setTransform(glowCanvas.width / width, 0, 0, glowCanvas.height / height, 0, 0);
    }
  };
  resize();

  let targetPx = 0;
  let targetPy = 0;
  let smoothPx = 0;
  let smoothPy = 0;

  const onPointerMove = (e: PointerEvent) => {
    targetPx = (e.clientX / window.innerWidth - 0.5) * 2;
    targetPy = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', resize, { passive: true });

  let elapsed = opts.reducedMotion ? 13.8 : (opts.startTime ?? 0);
  let lastNow = performance.now();
  let active = true;
  let destroyed = false;
  let settledSent = false;
  let rafId = 0;

  const pushLantern = (
    l: Lantern,
    t: number,
    reveal: number,
    project: (wx: number, wy: number, wz: number) => { sx: number; sy: number; z: number; scale: number } | null,
  ) => {
    if (reveal <= 0.01) return;
    const cycle = (l.phase + t * l.speed) % 1;
    const wy = l.yBase + cycle * l.ySpan;
    const wobbleX = Math.sin(t * 0.72 + l.seed) * 0.22;
    const wobbleZ = Math.cos(t * 0.54 + l.seed * 1.3) * 0.16;
    const fadeIn = smooth(0.0, 0.14, cycle);
    const fadeOut = 1 - smooth(0.84, 1.0, cycle);
    const flicker = 0.86 + 0.14 * Math.sin(t * 6.5 + l.seed * 3.1) + 0.06 * Math.sin(t * 17.3 + l.seed);
    const alpha = reveal * fadeIn * fadeOut;
    if (alpha <= 0.04) return;

    const wx = l.x + wobbleX;
    const wz = l.z + wobbleZ;
    const p = project(wx, wy, wz);
    if (!p) return;

    const unit = l.scale * p.scale;

    if (l.tier === 0) {
      // Far midground speck
      drawList.push({
        x: p.sx,
        y: p.sy,
        depth: p.z,
        size: Math.max(5.5, unit * 0.13),
        ch: flicker > 0.9 ? '*' : '+',
        color: `rgb(255,${Math.round(168 + 45 * flicker)},${Math.round(68 + 40 * flicker)})`,
        alpha: alpha * 0.78,
        glow: true,
      });
      return;
    }

    // Detailed mid/foreground glowing paper lantern built from tightly packed ASCII characters
    const rows = l.tier === 2 ? [-0.9, -0.3, 0.3, 0.9] : [-0.45, 0.45];
    const cols = l.tier === 2 ? [-0.7, 0, 0.7] : [-0.4, 0, 0.4];
    const stepX = Math.max(3.6, unit * 0.064);
    const stepY = Math.max(4.0, unit * 0.072);

    for (const ry of rows) {
      for (const rx of cols) {
        const isCore = Math.abs(rx) < 0.2 && Math.abs(ry) < 0.42;
        const r = isCore ? 255 : Math.round(mix(217, 255, clamp01(flicker - 0.05)));
        const g = isCore ? Math.round(244 * flicker) : Math.round(mix(104, 178, clamp01(0.45 + (ry + 1) * 0.22)));
        const b = isCore ? Math.round(182 * flicker) : Math.round(mix(28, 66, clamp01(0.25 + (ry + 1) * 0.2)));
        const ch = isCore ? '@' : Math.abs(ry) > 0.7 ? '-' : Math.abs(rx) < 0.15 ? 'O' : '#';
        drawList.push({
          x: p.sx + rx * stepX,
          y: p.sy + ry * stepY,
          depth: p.z,
          size: Math.max(5.5, Math.min(12.5, unit * (isCore ? 0.115 : 0.095))),
          ch,
          color: `rgb(${r},${g},${b})`,
          alpha: alpha * (isCore ? 1 : 0.9),
          glow: true,
        });
      }
    }
  };

  const render = (t: number) => {
    // ------------------------------------------------------------------
    // Timeline envelope (0:00 -> 0:12+ living idle loop)
    // ------------------------------------------------------------------
    const swarmToSun = easeInOutCubic(smooth(0.15, 1.95, t));
    const colorShift = easeOutCubic(smooth(1.05, 2.05, t));
    const revealBook = easeInOutCubic(smooth(2.05, 3.2, t));
    const openBook = easeInOutCubic(smooth(3.2, 4.7, t));
    const bluffRise = easeOutCubic(smooth(4.6, 6.0, t));
    const towerRise = easeOutCubic(smooth(5.85, 7.35, t));
    const roofWindowGlow = easeOutCubic(smooth(7.25, 8.65, t));
    const hairCascade = easeOutCubic(smooth(8.65, 11.75, t));
    const earlyLanterns = smooth(6.3, 7.9, t) * 0.24;
    const fullLanterns = smooth(10.8, 13.4, t);
    const lanternReveal = Math.min(1, earlyLanterns + fullLanterns * 0.92);
    const livingIdle = smooth(11.6, 13.2, t);

    if (!settledSent && t >= 12.0) {
      settledSent = true;
      opts.onPhase?.(true);
    }

    // ------------------------------------------------------------------
    // Camera path across all 9 steps (continuous, zero cuts!)
    // ------------------------------------------------------------------
    // Start overhead straight down on the sun medallion (Step 2),
    // pull back to isometric (Step 3), then smoothly settle into
    // elevated front 3/4 view framing the towering diorama (Steps 4–9).
    const camDist = mix(mix(4.9, 6.7, revealBook), isMobile ? 8.15 : 7.55, openBook);
    const camPitch = mix(mix(1.42, 0.86, revealBook), 0.37, openBook) - smoothPy * 0.08 * livingIdle;
    const camYaw = mix(mix(0.0, -0.52, revealBook), -0.32, openBook) + Math.sin(t * 0.19) * 0.055 * livingIdle + smoothPx * 0.22 * livingIdle;
    const targetY = mix(mix(0.49, 0.24, revealBook), 1.44, openBook);
    const targetX = mix(1.09, 0.0, openBook);
    const fov = Math.min(width, height * 1.15) * (isMobile ? 1.02 : 1.08);

    const cosY = Math.cos(camYaw);
    const sinY = Math.sin(camYaw);
    const cosP = Math.cos(camPitch);
    const sinP = Math.sin(camPitch);

    const project = (wx: number, wy: number, wz: number) => {
      // Shift relative to camera look-at target
      const dx = wx - targetX;
      const dy = wy - targetY;
      const dz = wz;

      // Rotate around Y (yaw)
      const rx = dx * cosY - dz * sinY;
      const rz = dx * sinY + dz * cosY;

      // Rotate around X (pitch)
      const ry = dy * cosP - rz * sinP;
      const zCam = dy * sinP + rz * cosP + camDist;

      if (zCam < 0.8) return null;
      const inv = fov / zCam;
      return {
        sx: width * 0.5 + rx * inv,
        sy: height * 0.54 - ry * inv,
        z: zCam,
        scale: inv,
      };
    };

    // Cover hinge angle: 0 (closed over right page) -> -PI (swung wide open to the left)
    const coverAngle = -openBook * Math.PI * 0.985;
    const cosC = Math.cos(coverAngle);
    const sinC = Math.sin(coverAngle);
    const hingeX = 0.0;
    const hingeY = 0.44;

    drawList.length = 0;

    for (let i = 0; i < points.length; i++) {
      const pt: GlyphPoint = points[i];
      let wx = pt.x;
      let wy = pt.y;
      let wz = pt.z;
      let alpha = 1;
      let extraGlow = false;
      let brightness = pt.shade;
      let part = pt.part;

      // -------- Step 1–2: Swarm -> Sun Medallion --------
      if (part === 'sun_bg' || part === 'sun_gold') {
        // Rotate gently with front cover when it opens & fade gracefully once pages take over
        if (openBook > 0.01) {
          const lx = wx - hingeX;
          const ly = wy - hingeY;
          wx = hingeX + lx * cosC - ly * sinC;
          wy = hingeY + lx * sinC + ly * cosC;
        }
        // Apply swirling condensation during Step 1–2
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
        // Once cover flips past 90°, medallion faces away beneath the left cover board
        alpha = 1 - smooth(0.45, 0.72, openBook);
        if (part === 'sun_gold') {
          brightness *= 0.9 + 0.16 * Math.sin(t * 3.8 + pt.seed * 20);
          extraGlow = colorShift > 0.25;
        }
      } else if (part === 'cover_front' || part === 'cover_front_gold') {
        if (revealBook <= 0.01) continue;
        // Swirl into place as camera pulls back (Step 3)
        alpha = revealBook;
        if (openBook > 0.001) {
          const lx = wx - hingeX;
          const ly = wy - hingeY;
          wx = hingeX + lx * cosC - ly * sinC;
          wy = hingeY + lx * sinC + ly * cosC;
        }
        extraGlow = part === 'cover_front_gold' && Math.sin(t * 2.5 + pt.seed * 35) > 0.55;
      } else if (part === 'cover_back' || part === 'cover_back_gold' || part === 'spine' || part === 'spine_gold') {
        if (revealBook <= 0.01) continue;
        // Only reveal left board once the book actually begins opening
        if ((part === 'cover_back' || part === 'cover_back_gold') && pt.x < -0.04) {
          const leftIn = smooth(0.32, 0.85, openBook);
          if (leftIn <= 0.01) continue;
          alpha = revealBook * leftIn;
        } else {
          alpha = revealBook;
        }
        if (part === 'spine_gold' || part === 'cover_back_gold') {
          extraGlow = Math.sin(t * 2.8 + pt.seed * 25) > 0.65;
        }
      } else if (part === 'page_block') {
        if (revealBook <= 0.01) continue;
        alpha = revealBook * (pt.x > 0 ? 1 : smooth(0.55, 0.9, openBook));
      } else if (part === 'page_fan') {
        // Dynamic fanning & rippling stack sweeping across spine during Step 4
        const fanWindow = smooth(0.02, 0.18, openBook) * (1 - smooth(0.76, 0.98, openBook));
        if (fanWindow <= 0.02) continue;
        const pageProgress = easeInOutCubic(smooth(pt.t * 0.42, 0.52 + pt.t * 0.44, openBook));
        const pa = -pageProgress * Math.PI * 0.96;
        const ripple = Math.sin(pt.u * Math.PI) * Math.sin(pageProgress * Math.PI) * 0.14;
        const lx = wx;
        const ly = wy - 0.14;
        wx = lx * Math.cos(pa) - ly * Math.sin(pa);
        wy = 0.14 + lx * Math.sin(pa) + ly * Math.cos(pa) + ripple;
        alpha = fanWindow;
      } else if (part === 'page_open') {
        const pageIn = smooth(0.32, 0.94, openBook);
        if (pageIn <= 0.01) continue;
        alpha = pageIn;
      } else if (part === 'water' || part === 'cliff' || part === 'grass') {
        if (bluffRise <= 0.01) continue;
        // Organic pop-up rise from the center crease
        const localRise = easeOutCubic(smooth(pt.t * 0.25, 0.65 + pt.t * 0.35, bluffRise));
        wy = mix(0.14, wy, localRise);
        alpha = localRise;
        if (part === 'water') {
          brightness *= 0.78 + 0.22 * Math.sin(t * 2.2 + pt.u * 6);
        }
      } else if (part === 'tower_stone' || part === 'tower_ivy') {
        if (towerRise <= 0.01) continue;
        const segIn = easeOutCubic(smooth(pt.t * 0.48, 0.42 + pt.t * 0.58, towerRise));
        if (segIn <= 0.01) continue;
        wy = mix(0.55, wy, segIn);
        alpha = segIn;
      } else if (part === 'tower_window_glow' || part === 'tower_silhouette') {
        if (roofWindowGlow <= 0.01) continue;
        alpha = smooth(0.0, 0.55, roofWindowGlow);
        if (part === 'tower_window_glow') {
          brightness = Math.min(1, pt.shade * (0.9 + 0.15 * Math.sin(t * 5.2 + pt.seed * 19)));
          extraGlow = true;
        }
      } else if (part === 'roof_shingle' || part === 'roof_gold') {
        if (roofWindowGlow <= 0.01) continue;
        const rIn = easeOutCubic(smooth(pt.t * 0.32, 0.55 + pt.t * 0.45, roofWindowGlow));
        if (rIn <= 0.01) continue;
        wy = wy + (1 - rIn) * 0.55;
        alpha = rIn;
        if (part === 'roof_gold') {
          brightness = 0.85 + 0.2 * Math.sin(t * 3.1 + pt.seed * 24);
          extraGlow = true;
        }
      } else if (part === 'hair') {
        const strandIn = smooth(pt.t * 0.78, pt.t * 0.78 + 0.22, hairCascade);
        if (strandIn <= 0.01) continue;
        alpha = strandIn;
        // Gentle breeze sway rippling down the cascade
        const swayAmp = 0.055 * smooth(0.12, 0.55, pt.t) * (1 - smooth(0.75, 0.96, pt.t) * 0.65);
        wx += Math.sin(t * 1.9 - pt.t * 6.4 + pt.u * 1.4) * swayAmp;
        wz += Math.cos(t * 1.4 - pt.t * 4.8) * swayAmp * 0.45;
        brightness = Math.min(1, pt.shade * (0.86 + 0.22 * Math.sin(t * 3.6 - pt.t * 9 + pt.seed * 10)));
        extraGlow = true;
      }

      if (alpha <= 0.02) continue;

      const proj = project(wx, wy, wz);
      if (!proj) continue;
      if (proj.sx < -24 || proj.sx > width + 24 || proj.sy < -24 || proj.sy > height + 24) continue;

      // Colour: monochrome white/silver in Step 1 -> full diorama palette from Step 2 onward
      let [c0, c1] = PALETTES[part];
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

      // Subtle atmospheric perspective dimming for deep glyphs
      const depthNorm = clamp01((proj.z - 2.4) / 9.2);
      const depthDim = mix(1.06, 0.44, depthNorm);
      r = Math.min(255, Math.round(r * depthDim));
      g = Math.min(255, Math.round(g * depthDim));
      b = Math.min(255, Math.round(b * depthDim));

      // Perspective glyph size: closer particles render noticeably larger & brighter
      const baseGlyphSize = isMobile ? 0.088 : 0.078;
      const size = Math.max(4.6, Math.min(14.5, proj.scale * baseGlyphSize));

      const chSet = part === 'sun_bg' || part === 'sun_gold' ? (colorShift < 0.35 ? CHAR_SETS.swarm : charsetForPart(part)) : charsetForPart(part);
      const ch = pickChar(chSet, pt.seed, sh);

      drawList.push({
        x: proj.sx,
        y: proj.sy,
        depth: proj.z,
        size,
        ch,
        color: `rgb(${r},${g},${b})`,
        alpha: alpha * (1 - depthNorm * 0.28),
        glow: pt.glow || extraGlow,
      });
    }

    // Add ambient early Step 1 swarm halo dust for extra spherical lens depth
    if (swarmToSun < 0.92) {
      const dustAlpha = 1 - swarmToSun;
      const count = isMobile ? 45 : 75;
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + t * 0.65;
        const elev = Math.sin(k * 2.13) * 0.72;
        const rad = 2.6 + (k % 5) * 0.55;
        const p = project(Math.cos(a) * rad, 0.8 + elev * rad * 0.7, Math.sin(a) * rad);
        if (!p) continue;
        const dn = clamp01((p.z - 2.4) / 9.2);
        const lum = Math.round(mix(245, 95, dn));
        drawList.push({
          x: p.sx,
          y: p.sy,
          depth: p.z,
          size: Math.max(5.5, Math.min(16, p.scale * 0.085)),
          ch: CHAR_SETS.swarm[k % CHAR_SETS.swarm.length],
          color: `rgb(${lum},${lum},${lum})`,
          alpha: dustAlpha * (1 - dn * 0.55),
          glow: dn < 0.35,
        });
      }
    }

    // Floating paper lanterns (Step 6 trickle -> Step 9 full sky)
    if (lanternReveal > 0.01) {
      for (let i = 0; i < lanterns.length; i++) {
        const l = lanterns[i];
        // Show only a few lanterns during Step 6–7, then full sky in Step 9
        const gate = i < 6 ? earlyLanterns * 4.2 : fullLanterns;
        pushLantern(l, t, Math.min(1, gate), project);
      }
    }

    // Painter's sort: draw farthest glyphs first, closest on top
    drawList.sort((a, b) => b.depth - a.depth);

    // ------------------------------------------------------------------
    // Pass 1: Clear pure pitch-black (#000000) & render crisp ASCII glyphs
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

    const mono = '"Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    let lastFont = '';
    let lastGlowFont = '';

    for (let i = 0; i < drawList.length; i++) {
      const item = drawList[i];
      const fSize = Math.round(item.size * 2) / 2;
      const font = `600 ${fSize}px ${mono}`;
      if (font !== lastFont) {
        ctx.font = font;
        lastFont = font;
      }
      ctx.globalAlpha = item.alpha;
      ctx.fillStyle = item.color;
      ctx.fillText(item.ch, item.x, item.y);

      if (glowCtx && item.glow) {
        if (font !== lastGlowFont) {
          glowCtx.font = font;
          lastGlowFont = font;
        }
        glowCtx.globalAlpha = item.alpha * 0.92;
        glowCtx.fillStyle = item.color;
        glowCtx.fillText(item.ch, item.x, item.y);
      }
    }

    ctx.globalAlpha = 1;

    // ------------------------------------------------------------------
    // Pass 2: Soft additive bloom/glow composite
    // ------------------------------------------------------------------
    if (glowCtx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.filter = 'blur(8px)';
      ctx.globalAlpha = 0.72;
      ctx.drawImage(glowCanvas, 0, 0, width, height);
      ctx.filter = 'blur(2px)';
      ctx.globalAlpha = 0.34;
      ctx.drawImage(glowCanvas, 0, 0, width, height);
      ctx.restore();
    }
  };

  const loop = (now: number) => {
    if (destroyed) return;
    rafId = requestAnimationFrame(loop);
    if (!active) {
      lastNow = now;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (!opts.reducedMotion) {
      elapsed += dt;
      // Smooth damped parallax lerp
      smoothPx += (targetPx - smoothPx) * (1 - Math.exp(-dt * 5.2));
      smoothPy += (targetPy - smoothPy) * (1 - Math.exp(-dt * 5.2));
    }

    render(elapsed);
  };

  // Render first frame immediately so there is zero blank flash
  render(elapsed);
  if (!opts.reducedMotion) {
    rafId = requestAnimationFrame(loop);
  }

  return {
    seek(seconds: number) {
      elapsed = Math.max(0, seconds);
      render(elapsed);
    },
    setActive(next: boolean) {
      active = next;
      if (next) lastNow = performance.now();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', resize);
    },
  };
}
