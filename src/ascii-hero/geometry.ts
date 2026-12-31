/**
 * Procedural 3D surface samplers for the 9-step ASCII Storybook & Tower diorama.
 *
 * Coordinate convention:
 *   - Spine of the book lies along the Z axis at x = 0.
 *   - Y points upward (+Y = sky).
 *   - +Z faces toward the viewer.
 *   - Open book rests around y = 0, total span ~4.6 wide × 3.2 deep.
 */

export type PartId =
  | 'sun_bg'
  | 'sun_gold'
  | 'cover_front'
  | 'cover_front_gold'
  | 'cover_back'
  | 'cover_back_gold'
  | 'spine'
  | 'spine_gold'
  | 'page_block'
  | 'page_fan'
  | 'page_open'
  | 'water'
  | 'cliff'
  | 'grass'
  | 'tower_stone'
  | 'tower_ivy'
  | 'tower_window_glow'
  | 'tower_silhouette'
  | 'roof_shingle'
  | 'roof_gold'
  | 'hair'
  | 'lantern_body'
  | 'lantern_core';

export interface GlyphPoint {
  x: number;
  y: number;
  z: number;
  /** Randomised start point on the Step 1 spherical glyph swarm. */
  sx: number;
  sy: number;
  sz: number;
  /** Normal vector for directional & emissive shading. */
  nx: number;
  ny: number;
  nz: number;
  part: PartId;
  /** 0..1 deterministic hash for glyph choice, shimmer, flicker. */
  seed: number;
  /** Secondary parameter: fan page index, hair strand progress 0..1, height t, etc. */
  t: number;
  /** Auxiliary parameter (angle, strand offset, local x, etc.). */
  u: number;
  /** Relative glyph brightness boost 0..1. */
  shade: number;
  /** Whether this glyph receives the additive soft bloom pass. */
  glow: boolean;
}

export interface Lantern {
  /** World base X/Z offset around the tower. */
  x: number;
  z: number;
  /** Spawn height & loop height span. */
  yBase: number;
  ySpan: number;
  /** Initial phase 0..1. */
  phase: number;
  /** Rising speed multiplier. */
  speed: number;
  /** Scale multiplier (foreground lanterns larger & more detailed). */
  scale: number;
  /** Drift wobble seed. */
  seed: number;
  /** Depth band: 0 far, 1 mid, 2 foreground. */
  tier: 0 | 1 | 2;
}

export type WordKind = 'swarm' | 'medallion' | 'page' | 'lantern';

export interface WordAnchor {
  text: string;
  kind: WordKind;
  seed: number;
  radius: number;
  yBase: number;
  ySpan: number;
  angle: number;
  tilt: number;
  speed: number;
  charStep: number;
  phase: number;
  scale: number;
  side: number;
}

export interface Ember {
  angle: number;
  radius: number;
  yBase: number;
  ySpan: number;
  phase: number;
  speed: number;
  wobbleAmp: number;
  seed: number;
}

export interface DioramaData {
  points: GlyphPoint[];
  lanterns: Lantern[];
  words: WordAnchor[];
  embers: Ember[];
}

/** Deterministic PRNG (Mulberry32) so every build renders identically. */
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function vnoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number): number {
  return vnoise(x, y) * 0.56 + vnoise(x * 2.17 + 5.2, y * 2.17 + 1.3) * 0.29 + vnoise(x * 4.31 + 11.4, y * 4.31 + 8.7) * 0.15;
}

/** Shared book dimensions in world units. */
export const BOOK = {
  halfW: 2.18,
  halfD: 1.56,
  boardThick: 0.085,
  pageStackH: 0.44,
  coverH: 0.49,
  pageInsetX: 0.14,
  pageInsetZ: 0.12,
};

/** Height of the open parchment page curve at x in [-halfW, +halfW]. */
export function openPageY(x: number): number {
  const ax = Math.min(1, Math.abs(x) / BOOK.halfW);
  // Gentle arch rising from spine crease, settling near the outer edge.
  return BOOK.boardThick + 0.06 + Math.sin(ax * Math.PI * 0.88) * 0.22 - ax * ax * 0.06;
}

/**
 * Generates the complete 3D point cloud for the storybook & tower diorama.
 * `density` (0.55..1.0) tunes glyph counts for mobile vs desktop smoothly.
 */
export function buildDiorama(density = 1): DioramaData {
  const rng = makeRng(20261230);
  const pts: GlyphPoint[] = [];

  const swarmPos = (radiusMin = 2.6, radiusMax = 6.2): [number, number, number] => {
    const theta = rng() * Math.PI * 2;
    const phi = Math.acos(2 * rng() - 1);
    const r = radiusMin + Math.pow(rng(), 0.72) * (radiusMax - radiusMin);
    return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.82 + 0.7, r * Math.sin(phi) * Math.sin(theta)];
  };

  const push = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    part: PartId,
    t = 0,
    u = 0,
    shade = 0.75,
    glow = false,
  ) => {
    const [sx, sy, sz] = swarmPos();
    pts.push({ x, y, z, sx, sy, sz, nx, ny, nz, part, seed: rng(), t, u, shade, glow });
  };

  const n = (base: number) => Math.max(8, Math.round(base * density));

  // Center of the sun emblem on the CLOSED front cover (lies on right half before opening).
  const coverCx = BOOK.halfW * 0.5;
  const coverCy = BOOK.coverH;
  const coverCz = 0;

  // =========================================================================
  // 1. SUN MEDALLION (Steps 2 & 3 — embossed on front cover)
  // =========================================================================
  // Deep midnight-navy circular backdrop disc
  const discR = 0.82;
  const discCount = n(520);
  for (let i = 0; i < discCount; i++) {
    const r = Math.sqrt(rng()) * discR;
    const a = rng() * Math.PI * 2;
    const lx = coverCx + Math.cos(a) * r;
    const lz = coverCz + Math.sin(a) * r;
    push(lx, coverCy + 0.012, lz, 0, 1, 0, 'sun_bg', r / discR, a, 0.38 + 0.25 * (1 - r / discR), false);
  }

  // Outer double gold ring around medallion
  for (const ringR of [0.81, 0.72]) {
    const steps = n(ringR > 0.75 ? 110 : 88);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      push(
        coverCx + Math.cos(a) * ringR,
        coverCy + 0.025,
        coverCz + Math.sin(a) * ringR,
        0,
        1,
        0,
        'sun_gold',
        1,
        a,
        0.92,
        false,
      );
    }
  }

  // Central sun disc
  const sunCoreR = 0.24;
  const coreCount = n(240);
  for (let i = 0; i < coreCount; i++) {
    const r = Math.sqrt(rng()) * sunCoreR;
    const a = rng() * Math.PI * 2;
    push(
      coverCx + Math.cos(a) * r,
      coverCy + 0.032,
      coverCz + Math.sin(a) * r,
      0,
      1,
      0,
      'sun_gold',
      r / sunCoreR,
      a,
      1.0 - r * 0.25,
      false,
    );
  }

  // Corona crest rays: 8 straight pointed rays + 8 gracefully curled wavy rays
  const rayCount = 8;
  for (let k = 0; k < rayCount; k++) {
    const baseA = (k / rayCount) * Math.PI * 2;
    // Straight tapered ray
    const straightSteps = n(22);
    for (let s = 0; s < straightSteps; s++) {
      const frac = s / straightSteps;
      const r = 0.27 + frac * 0.42;
      const spread = (1 - frac) * 0.055;
      for (const side of frac < 0.78 ? [-1, 1] : [0]) {
        const a = baseA + side * spread;
        push(
          coverCx + Math.cos(a) * r,
          coverCy + 0.03,
          coverCz + Math.sin(a) * r,
          0,
          1,
          0,
          'sun_gold',
          frac,
          baseA,
          0.88 + (1 - frac) * 0.12,
          false,
        );
      }
    }
    // Wavy S-curved ray between straight rays
    const waveA = baseA + Math.PI / rayCount;
    const waveSteps = n(24);
    for (let s = 0; s < waveSteps; s++) {
      const frac = s / waveSteps;
      const r = 0.28 + frac * 0.4;
      const curl = Math.sin(frac * Math.PI * 2.15) * 0.12 * Math.sin(frac * Math.PI);
      const a = waveA + curl;
      push(
        coverCx + Math.cos(a) * r,
        coverCy + 0.03,
        coverCz + Math.sin(a) * r,
        0,
        1,
        0,
        'sun_gold',
        frac,
        waveA,
        0.9,
        false,
      );
    }
  }

  // =========================================================================
  // 2. FRONT COVER (hinges open around x = 0 in Step 4)
  // =========================================================================
  const fRows = n(30);
  const fCols = n(24);
  for (let ix = 0; ix < fCols; ix++) {
    for (let iz = 0; iz < fRows; iz++) {
      const fx = (ix + 0.5) / fCols;
      const fz = (iz + 0.5) / fRows;
      const x = 0.06 + fx * (BOOK.halfW - 0.06);
      const z = -BOOK.halfD + fz * BOOK.halfD * 2;
      const dx = x - coverCx;
      const dz = z - coverCz;
      const dist = Math.hypot(dx, dz);
      // Leave room for the sun medallion disc
      if (dist < discR * 0.96) continue;
      // Double-lined rectangular gold border
      const edgeX = Math.min(x - 0.08, BOOK.halfW - x);
      const edgeZ = BOOK.halfD - Math.abs(z);
      const edge = Math.min(edgeX, edgeZ);
      const isOuterGold = (edge > 0.05 && edge < 0.12) || (edge > 0.19 && edge < 0.25);
      // Subtle filigree corner diamond/scroll accents
      const inCorner = edgeX < 0.48 && edgeZ < 0.48 && edge > 0.22;
      const isFiligree = inCorner && Math.sin(edgeX * 18) * Math.sin(edgeZ * 18) > 0.22;
      if (isOuterGold || isFiligree) {
        push(x, coverCy + 0.015, z, 0, 1, 0, 'cover_front_gold', fx, fz, 0.94, true);
      } else {
        const leather = 0.48 + 0.26 * fbm(x * 2.5, z * 2.5);
        push(x, coverCy, z, 0, 1, 0, 'cover_front', fx, fz, leather, false);
      }
    }
  }

  // Front cover outer gold filigree scroll rings in all 4 corners
  const corners: Array<[number, number, number, number]> = [
    [0.34, -BOOK.halfD + 0.34, 1, 1],
    [BOOK.halfW - 0.34, -BOOK.halfD + 0.34, -1, 1],
    [0.34, BOOK.halfD - 0.34, 1, -1],
    [BOOK.halfW - 0.34, BOOK.halfD - 0.34, -1, -1],
  ];
  for (const [cx, cz, sx, sz] of corners) {
    for (let s = 0; s < n(20); s++) {
      const a = (s / n(20)) * Math.PI * 1.9;
      const r = 0.05 + (a / (Math.PI * 1.9)) * 0.19;
      push(cx + sx * Math.cos(a) * r, coverCy + 0.024, cz + sz * Math.sin(a) * r, 0, 1, 0, 'cover_front_gold', r, a, 0.95, true);
    }
  }

  // Front cover side rim thickness (so edge looks solid when closed & open)
  for (let i = 0; i < n(48); i++) {
    const f = i / n(48);
    const z = -BOOK.halfD + f * BOOK.halfD * 2;
    push(BOOK.halfW, coverCy - 0.02, z, 1, 0, 0, 'cover_front_gold', f, 0, 0.8, true);
  }
  for (let i = 0; i < n(34); i++) {
    const f = i / n(34);
    const x = 0.08 + f * (BOOK.halfW - 0.08);
    push(x, coverCy - 0.02, BOOK.halfD, 0, 0, 1, 'cover_front_gold', f, 0, 0.78, false);
    push(x, coverCy - 0.02, -BOOK.halfD, 0, 0, -1, 'cover_front_gold', f, 0, 0.65, false);
  }

  // =========================================================================
  // 3. BACK COVER BOARD (sits flat underneath pages)
  // =========================================================================
  const bCols = n(28);
  const bRows = n(20);
  for (let ix = 0; ix < bCols; ix++) {
    for (let iz = 0; iz < bRows; iz++) {
      const fx = (ix + 0.5) / bCols;
      const fz = (iz + 0.5) / bRows;
      // Only visible outer rim once open; still covers full right board when closed
      const x = -BOOK.halfW + fx * BOOK.halfW * 2;
      const z = -BOOK.halfD + fz * BOOK.halfD * 2;
      const edgeX = BOOK.halfW - Math.abs(x);
      const edgeZ = BOOK.halfD - Math.abs(z);
      const onRim = edgeX < 0.16 || edgeZ < 0.16;
      const isGoldRim = (edgeX > 0.03 && edgeX < 0.085) || (edgeZ > 0.03 && edgeZ < 0.085);
      if (isGoldRim) {
        push(x, 0.015, z, 0, 1, 0, 'cover_back_gold', fx, fz, 0.82, false);
      } else if (onRim || x >= 0) {
        push(x, 0, z, 0, 1, 0, 'cover_back', fx, fz, 0.55 + 0.2 * fbm(x * 2.2, z * 2.2), false);
      }
    }
  }

  // Ribbed leather spine with horizontal gold bands along x = 0 (closed) / spine base (open)
  const spRows = n(32);
  const spCols = n(9);
  for (let iz = 0; iz < spRows; iz++) {
    const fz = iz / (spRows - 1);
    const z = -BOOK.halfD + fz * BOOK.halfD * 2;
    const isBand = Math.abs(fz - 0.14) < 0.03 || Math.abs(fz - 0.38) < 0.03 || Math.abs(fz - 0.62) < 0.03 || Math.abs(fz - 0.86) < 0.03;
    for (let ir = 0; ir < spCols; ir++) {
      const a = (ir / (spCols - 1)) * Math.PI; // semicircle bulging -X
      const rad = BOOK.coverH * 0.52;
      const x = -Math.sin(a) * rad * 0.55;
      const y = rad * (1 - Math.cos(a));
      push(x, y, z, -Math.sin(a), -Math.cos(a), 0, isBand ? 'spine_gold' : 'spine', fz, a, isBand ? 0.95 : 0.62, isBand);
    }
  }

  // =========================================================================
  // 4. CLOSED PAGE BLOCK (thick stacked gilded parchment visible on right & front)
  // =========================================================================
  const pbLayers = n(11);
  for (let il = 0; il < pbLayers; il++) {
    const fy = il / (pbLayers - 1);
    const y = BOOK.boardThick + fy * (BOOK.pageStackH - BOOK.boardThick);
    // Right fore-edge
    for (let iz = 0; iz < n(34); iz++) {
      const fz = iz / n(34);
      const z = -BOOK.halfD + BOOK.pageInsetZ + fz * (BOOK.halfD - BOOK.pageInsetZ) * 2;
      const x = BOOK.halfW - BOOK.pageInsetX + Math.sin(fy * Math.PI) * 0.025;
      push(x, y, z, 1, 0, 0, 'page_block', fy, fz, 0.72 + 0.18 * (il % 2), fy > 0.75);
    }
    // Front bottom edge
    for (let ix = 0; ix < n(28); ix++) {
      const fx = ix / n(28);
      const x = 0.06 + fx * (BOOK.halfW - BOOK.pageInsetX - 0.06);
      const z = BOOK.halfD - BOOK.pageInsetZ;
      push(x, y, z, 0, 0, 1, 'page_block', fy, fx, 0.68 + 0.16 * (il % 2), false);
    }
  }

  // =========================================================================
  // 5. FANNING / RIPPLING PAGES (Step 4 dynamic swing across spine)
  // =========================================================================
  const fanSheets = 10;
  for (let k = 0; k < fanSheets; k++) {
    const sheetIdx = k / (fanSheets - 1);
    const cols = n(14);
    const rows = n(14);
    for (let ix = 0; ix < cols; ix++) {
      const fx = (ix + 0.4) / cols;
      const x = 0.06 + fx * (BOOK.halfW - BOOK.pageInsetX - 0.06);
      for (let iz = 0; iz < rows; iz++) {
        const fz = (iz + 0.5) / rows;
        const z = -BOOK.halfD + BOOK.pageInsetZ + fz * (BOOK.halfD - BOOK.pageInsetZ) * 2;
        const curl = Math.sin(fx * Math.PI) * 0.14;
        push(x, BOOK.boardThick + 0.16 + curl, z, 0, 1, 0, 'page_fan', sheetIdx, fx, 0.76 + 0.18 * (1 - fx), false);
      }
    }
  }

  // =========================================================================
  // 6. OPEN CURVED PARCHMENT PAGES (Steps 4–9)
  // =========================================================================
  const opCols = n(44);
  const opRows = n(28);
  for (let ix = 0; ix < opCols; ix++) {
    const fx = (ix + 0.5) / opCols;
    const xBase = -(BOOK.halfW - BOOK.pageInsetX) + fx * (BOOK.halfW - BOOK.pageInsetX) * 2;
    for (let iz = 0; iz < opRows; iz++) {
      const fz = (iz + 0.5) / opRows;
      const x = xBase + (rng() - 0.5) * 0.05;
      const z = -(BOOK.halfD - BOOK.pageInsetZ) + fz * (BOOK.halfD - BOOK.pageInsetZ) * 2 + (rng() - 0.5) * 0.05;
      const yBase = openPageY(x);
      // Outer parchment border shade & subtle handwritten-line texture hints
      const edge = Math.min(BOOK.halfW - BOOK.pageInsetX - Math.abs(x), BOOK.halfD - BOOK.pageInsetZ - Math.abs(z));
      const isScriptLine = Math.abs(x) > 0.72 && edge > 0.22 && Math.floor(fz * 16) % 2 === 0 && rng() > 0.58;
      const shade = isScriptLine ? 0.42 : 0.74 + 0.2 * (1 - (Math.abs(x) / BOOK.halfW) * 0.3) + (edge < 0.16 ? 0.14 : 0);
      // Center crease dark shadow right at x ≈ 0
      const crease = Math.abs(x) < 0.12 ? 0.4 : 1;
      push(x, yBase, z, 0, 1, 0, 'page_open', Math.abs(x) / BOOK.halfW, fz, shade * crease, edge < 0.09);
    }
  }

  // Open page thick front & side stacks (left & right outer edges)
  for (const side of [-1, 1]) {
    for (let il = 0; il < n(5); il++) {
      const fy = il / n(5);
      const y = BOOK.boardThick + fy * 0.16;
      for (let iz = 0; iz < n(22); iz++) {
        const z = -(BOOK.halfD - BOOK.pageInsetZ) + (iz / n(22)) * (BOOK.halfD - BOOK.pageInsetZ) * 2;
        push(side * (BOOK.halfW - BOOK.pageInsetX), y, z, side, 0, 0, 'page_block', fy, 0, 0.72 + fy * 0.2, false);
      }
      for (let ix = 0; ix < n(18); ix++) {
        const x = side * (0.08 + (ix / n(18)) * (BOOK.halfW - BOOK.pageInsetX - 0.08));
        push(x, y, BOOK.halfD - BOOK.pageInsetZ, 0, 0, 1, 'page_block', fy, 0, 0.68 + fy * 0.18, false);
      }
    }
  }

  // =========================================================================
  // 7. POP-UP GRASSY BLUFF, ROCKY CLIFFS & WATER ACCENTS (Step 5)
  // =========================================================================
  const islandRx = 1.56;
  const islandRz = 1.12;
  const bluffCenterZ = -0.04;

  // Height function for the grassy mound
  const moundH = (x: number, z: number): number => {
    const dx = x / islandRx;
    const dz = (z - bluffCenterZ) / islandRz;
    const r = Math.hypot(dx, dz);
    if (r >= 1.15) return -1;
    const falloff = Math.max(0, 1 - r * r);
    const rough = (fbm(x * 2.2 + 3.1, z * 2.2 + 7.4) - 0.45) * 0.22;
    return Math.pow(falloff, 0.56) * 0.62 + rough * falloff;
  };

  const grassCount = n(1950);
  for (let i = 0; i < grassCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 1.04;
    const x = Math.cos(a) * r * islandRx;
    const z = bluffCenterZ + Math.sin(a) * r * islandRz;
    const h = moundH(x, z);
    if (h < 0.02) continue;
    const pageY = openPageY(x);
    if (r > 0.74) {
      // Rocky charcoal-slate cliff faces bordering the bluff
      const cliffY = pageY + h * (0.2 + rng() * 0.8);
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      const lit = Math.max(0.32, Math.min(1, 0.52 + nx * 0.25 + nz * 0.35 + fbm(x * 4, z * 4) * 0.25));
      push(x, cliffY, z, nx, 0.3, nz, 'cliff', h / 0.62, a, lit, false);
    } else {
      // Layered mossy emerald & forest-green grass surface
      const nx = -x * 0.35;
      const nz = -(z - bluffCenterZ) * 0.35;
      const grassShade = 0.48 + 0.52 * Math.min(1, h / 0.52 + (fbm(x * 3.8, z * 3.8) - 0.36) * 0.45);
      push(x, pageY + h, z, nx, 1, nz, 'grass', r, a, grassShade, false);
    }
  }

  // Subtle dark-blue water accent ring hugging the front-right & side edges of the bluff
  const waterCount = n(240);
  for (let i = 0; i < waterCount; i++) {
    const a = rng() * Math.PI * 2;
    const r = 1.02 + rng() * 0.26;
    const x = Math.cos(a) * r * islandRx;
    const z = bluffCenterZ + Math.sin(a) * r * islandRz;
    if (Math.abs(x) > BOOK.halfW - 0.28 || Math.abs(z) > BOOK.halfD - 0.28) continue;
    const y = openPageY(x) + 0.02 + Math.sin(a * 5) * 0.01;
    push(x, y, z, 0, 1, 0, 'water', (r - 1.02) / 0.26, a, 0.5 + 0.4 * rng(), false);
  }

  // =========================================================================
  // 8. STONE TOWER, SPIRALING IVY, LOOKOUT PARAPET & WINDOWS (Steps 6 & 7)
  // =========================================================================
  const twX = 0.0;
  const twZ = -0.22;
  const baseY = openPageY(twX) + 0.42;
  const shaftH = 1.62;
  const shaftR = 0.33;
  const roomBaseY = baseY + shaftH;
  const roomH = 0.78;
  const roomR = 0.47;
  const towerTopY = roomBaseY + roomH;
  const towerNormT = (wy: number) => Math.max(0, Math.min(1, (wy - baseY) / (towerTopY - baseY)));

  // Cylindrical masonry shaft
  const shaftRows = n(30);
  for (let iy = 0; iy < shaftRows; iy++) {
    const fy = iy / (shaftRows - 1);
    const y = baseY + fy * shaftH;
    const taper = shaftR * (1.07 - fy * 0.14);
    const ring = n(24);
    for (let ia = 0; ia < ring; ia++) {
      const a = (ia / ring) * Math.PI * 2 + (iy % 2) * (Math.PI / ring);
      const x = twX + Math.cos(a) * taper;
      const z = twZ + Math.sin(a) * taper;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      const mortar = Math.sin(iy * 2.1 + ia * 0.7) * 0.14;
      const lit = Math.max(0.24, Math.min(1, 0.46 + nx * 0.25 + nz * 0.32 + mortar));
      push(x, y, z, nx, 0, nz, 'tower_stone', towerNormT(y), a, lit, false);
    }
  }

  // Thick vines of dark & bright green ivy spiraling up the shaft
  for (let v = 0; v < 3; v++) {
    const vineSteps = n(95);
    const aOffset = (v / 3) * Math.PI * 2;
    for (let s = 0; s < vineSteps; s++) {
      const fy = s / vineSteps;
      const a = aOffset + fy * Math.PI * 3.4 + Math.sin(fy * 14 + v) * 0.18;
      const r = shaftR * (1.09 - fy * 0.14) + 0.045;
      const y = baseY + fy * (shaftH + 0.18);
      const spread = (rng() - 0.5) * 0.09;
      const wy = y + spread * 0.3;
      push(
        twX + Math.cos(a) * r + spread * 0.4,
        wy,
        twZ + Math.sin(a) * r + spread * 0.4,
        Math.cos(a),
        0.1,
        Math.sin(a),
        'tower_ivy',
        towerNormT(wy),
        a,
        0.55 + 0.45 * rng(),
        false,
      );
    }
  }

  // Flared upper stone lookout room & carved parapet balustrade
  // Corbel flare connecting shaft -> lookout floor
  for (let ic = 0; ic < n(7); ic++) {
    const f = ic / n(7);
    const r = shaftR * 0.93 + f * (roomR * 1.08 - shaftR * 0.93);
    const y = roomBaseY - 0.16 + f * 0.18;
    const ty = towerNormT(y);
    for (let ia = 0; ia < n(26); ia++) {
      const a = (ia / n(26)) * Math.PI * 2;
      push(twX + Math.cos(a) * r, y, twZ + Math.sin(a) * r, Math.cos(a), -0.4, Math.sin(a), 'tower_stone', ty, a, 0.55 + 0.3 * f, false);
    }
  }

  // Carved stone parapet/balustrade rim
  for (let ip = 0; ip < n(5); ip++) {
    const f = ip / n(5);
    const y = roomBaseY + f * 0.17;
    const ty = towerNormT(y);
    const r = roomR * 1.09;
    for (let ia = 0; ia < n(30); ia++) {
      const a = (ia / n(30)) * Math.PI * 2;
      // Leave slight gaps between battlements
      if (f > 0.65 && ia % 3 === 1) continue;
      push(twX + Math.cos(a) * r, y, twZ + Math.sin(a) * r, Math.cos(a), 0.1, Math.sin(a), 'tower_stone', ty, a, 0.65 + 0.25 * Math.sin(a), false);
    }
  }

  // Upper room walls with 4 warm illuminated arched windows (front central window faces +Z)
  const roomRows = n(16);
  for (let iy = 0; iy < roomRows; iy++) {
    const fy = iy / (roomRows - 1);
    const y = roomBaseY + 0.08 + fy * (roomH - 0.08);
    const ty = towerNormT(y);
    const ring = n(32);
    for (let ia = 0; ia < ring; ia++) {
      const a = (ia / ring) * Math.PI * 2;
      // Windows centered at +Z (π/2), +X (0), -Z (3π/2), -X (π)
      const nearest = Math.abs(Math.sin(a * 2));
      const inWindowX = nearest < 0.42;
      const archTop = 0.86 - nearest * nearest * 0.48;
      const isWindow = inWindowX && fy > 0.08 && fy < archTop;
      const isFrontWindow = isWindow && Math.sin(a) > 0.72;
      const x = twX + Math.cos(a) * (isWindow ? roomR * 0.92 : roomR);
      const z = twZ + Math.sin(a) * (isWindow ? roomR * 0.92 : roomR);

      if (isWindow) {
        // Central front window features a small dark backlit silhouette looking out over the ledge
        const localX = Math.cos(a);
        const isHead = isFrontWindow && Math.hypot(localX * 1.15, (fy - 0.56) * 1.35) < 0.14;
        const isTorso = isFrontWindow && Math.abs(localX) < 0.13 && fy >= 0.16 && fy < 0.48;
        if (isHead || isTorso) {
          push(x, y, z + 0.025, Math.cos(a), 0, Math.sin(a), 'tower_silhouette', ty, a, 0.12, false);
        } else {
          push(x, y, z, Math.cos(a), 0, Math.sin(a), 'tower_window_glow', ty, a, 1.0, true);
        }
      } else {
        // Warm glow spills onto arches framing the windows
        const nearGlow = nearest < 0.58 && fy < 0.92;
        push(
          x,
          y,
          z,
          Math.cos(a),
          0,
          Math.sin(a),
          nearGlow ? 'tower_window_glow' : 'tower_stone',
          ty,
          a,
          nearGlow ? 0.42 : 0.48 + 0.3 * Math.sin(a + 0.6),
          nearGlow,
        );
      }
    }
  }

  // Dedicated high-definition pass for the dark backlit silhouette inside the front arched window
  // (ensures ~22–28 glyphs desktop and ~10–14 glyphs mobile so the figure reads clearly)
  const silCols = Math.max(4, Math.round(6 * density));
  const silRows = Math.max(5, Math.round(7 * density));
  for (let iy = 0; iy < silRows; iy++) {
    const fy = 0.16 + (iy / Math.max(1, silRows - 1)) * 0.56;
    const y = roomBaseY + 0.08 + fy * (roomH - 0.08);
    for (let ix = 0; ix < silCols; ix++) {
      const fx = ((ix + 0.5) / silCols - 0.5) * 0.28;
      const inHead = Math.hypot(fx * 1.15, (fy - 0.56) * 1.35) < 0.125;
      const inShoulders = fy >= 0.34 && fy < 0.45 && Math.abs(fx) < 0.125;
      const inTorso = fy >= 0.16 && fy < 0.36 && Math.abs(fx) < 0.105;
      if (!inHead && !inShoulders && !inTorso) continue;
      const localZ = Math.sqrt(Math.max(0.01, 1 - fx * fx)) * roomR * 0.92 + 0.032;
      push(twX + fx * roomR * 0.92, y, twZ + localZ, 0, 0, 1, 'tower_silhouette', towerNormT(y), Math.PI * 0.5, 0.1, false);
    }
  }

  // =========================================================================
  // 9. CONICAL ROYAL-BLUE SHINGLED ROOF, GOLD RIBS & FINIAL SPIRE (Step 7)
  // =========================================================================
  const roofBaseY = roomBaseY + roomH - 0.02;
  const roofH = 1.48;
  const roofBaseR = 0.72;

  const roofRows = n(28);
  for (let iy = 0; iy < roofRows; iy++) {
    const fy = iy / (roofRows - 1);
    const y = roofBaseY + fy * roofH;
    // Slight graceful flared witch-hat curve on the cone
    const r = roofBaseR * Math.pow(1 - fy, 1.16);
    const ring = Math.max(8, n(36 * (1 - fy * 0.72)));
    for (let ia = 0; ia < ring; ia++) {
      const a = (ia / ring) * Math.PI * 2 + (iy % 2) * (Math.PI / ring);
      const isRib = Math.abs(Math.sin(a * 4)) < 0.095;
      const isEave = fy < 0.065;
      const isPeak = fy > 0.92;
      const x = twX + Math.cos(a) * r;
      const z = twZ + Math.sin(a) * r;
      if (isRib || isEave || isPeak) {
        push(x, y, z, Math.cos(a), 0.45, Math.sin(a), 'roof_gold', fy, a, 0.95, true);
      } else {
        const shingle = 0.45 + 0.38 * (0.5 + 0.5 * Math.sin(a + 0.8)) + (iy % 2 === 0 ? 0.1 : -0.05);
        push(x, y, z, Math.cos(a), 0.45, Math.sin(a), 'roof_shingle', fy, a, shingle, false);
      }
    }
  }

  // Slender golden finial spire at the peak
  for (let is = 0; is < n(16); is++) {
    const f = is / n(16);
    const y = roofBaseY + roofH + f * 0.52;
    const rad = f > 0.25 && f < 0.4 ? 0.05 : 0.015;
    push(twX + (rng() - 0.5) * rad, y, twZ + (rng() - 0.5) * rad, 0, 1, 0, 'roof_gold', f, 0, 1.0, true);
  }

  // =========================================================================
  // 10. CASCADING LUMINOUS GOLDEN HAIR (Step 8 — smooth Catmull-Rom spline)
  // =========================================================================
  // Continuous C1 spline: window sill -> parapet lip -> tower front -> bluff slope -> left page pool
  const hairCtrl: Array<[number, number, number]> = [
    [twX, roomBaseY + 0.22, twZ + roomR * 0.90],
    [twX + 0.01, roomBaseY + 0.08, twZ + roomR * 1.14],
    [twX - 0.04, roomBaseY - 0.56, twZ + shaftR * 1.24 + 0.14],
    [twX - 0.19, baseY + 0.22, twZ + shaftR * 1.28 + 0.21],
    [twX - 0.56, openPageY(-0.56) + Math.max(0.08, moundH(-0.56, 0.68) + 0.075), 0.68],
    [twX - 0.98, openPageY(-0.98) + Math.max(0.06, moundH(-0.98, 1.04) + 0.055), 1.04],
    [twX - 1.48, openPageY(-1.48) + 0.058, 1.36],
  ];

  const evalCatmull = (u: number): [number, number, number] => {
    const segs = hairCtrl.length - 1;
    const s = Math.max(0, Math.min(segs - 0.0001, u * segs));
    const idx = Math.floor(s);
    const t = s - idx;
    const t2 = t * t;
    const t3 = t2 * t;
    const p0 = hairCtrl[Math.max(0, idx - 1)];
    const p1 = hairCtrl[idx];
    const p2 = hairCtrl[Math.min(segs, idx + 1)];
    const p3 = hairCtrl[Math.min(segs, idx + 2)];
    const interp = (a: number, b: number, c: number, d: number) =>
      0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    return [
      interp(p0[0], p1[0], p2[0], p3[0]),
      interp(p0[1], p1[1], p2[1], p3[1]),
      interp(p0[2], p1[2], p2[2], p3[2]),
    ];
  };

  const hairCount = n(1180);
  for (let i = 0; i < hairCount; i++) {
    const p = rng(); // 0 at window sill -> 1 pooling on front-left page
    const strandOffset = (rng() - 0.5) * 2; // -1..1 across ribbon width
    let [x, y, z] = evalCatmull(p);

    // Subtle organic wave along ribbon that tapers cleanly to 0 at window sill
    const waveEnv = Math.sin(Math.min(1, p * 3.2) * Math.PI * 0.5);
    x += Math.sin(p * Math.PI * 3.4) * 0.055 * waveEnv;
    z += Math.cos(p * Math.PI * 2.8) * 0.025 * waveEnv;
    // Keep ribbon gracefully above the parchment page and mossy bluff
    const mh = moundH(x, z);
    const minSurfaceY = openPageY(x) + (mh > 0.02 ? mh + 0.045 : 0.052);
    if (y < minSurfaceY) y = minSurfaceY;

    // Monotonically expanding ribbon width from window sill to page pool
    const width = 0.11 + 0.44 * Math.pow(p, 1.18);
    // Gentle silky flare at the pooling tail
    const poolCurl = p > 0.72 ? Math.pow((p - 0.72) / 0.28, 1.4) : 0;
    const ox = strandOffset * width * (0.52 + 0.48 * rng()) + Math.sin(p * 12 + strandOffset * 1.4) * 0.055 * poolCurl;
    const oz = (rng() - 0.5) * (0.065 + 0.12 * poolCurl) + Math.cos(p * 10 + strandOffset) * 0.04 * poolCurl;
    const shade = 0.78 + 0.22 * (1 - Math.abs(strandOffset) * 0.55);
    push(x + ox, y, z + oz, 0, 0.4, 1, 'hair', p, strandOffset, shade, true);
  }

  // =========================================================================
  // 11. FLOATING PAPER LANTERNS (Step 6 trickle -> Step 9 full lantern sky)
  // =========================================================================
  const lanternTotal = density < 0.75 ? 32 : 42;
  const lanterns: Lantern[] = [];
  for (let i = 0; i < lanternTotal; i++) {
    const tierRoll = rng();
    const tier: 0 | 1 | 2 = tierRoll < 0.42 ? 0 : tierRoll < 0.78 ? 1 : 2;
    const angle = rng() * Math.PI * 2;
    const dist =
      tier === 2
        ? 2.25 + rng() * 1.65 // Outer framing sky clear of central tower & word bands
        : tier === 1
          ? 2.4 + rng() * 2.2
          : 2.9 + rng() * 3.0;
    // Keep clear corridor directly in front of the central lit window AND flanking word lanes
    let lx = Math.cos(angle) * dist;
    let lz = Math.sin(angle) * dist * 0.72 - (tier === 0 ? 1.85 : 0.45);
    if (Math.abs(lx) < 0.95 && lz > -0.6 && lz < 1.1) lx += lx < 0 ? -1.15 : 1.15;
    if (tier >= 1 && Math.abs(lx) >= 1.35 && Math.abs(lx) <= 3.05 && lz > -0.95) {
      // Gently tuck lanterns behind the word Z-plane or push to outer sky margin
      if (tier === 2 && rng() < 0.45) {
        lx = (lx < 0 ? -1 : 1) * (3.25 + rng() * 0.85);
      } else {
        lz = -1.15 - rng() * 0.85;
      }
    }

    lanterns.push({
      x: lx,
      z: lz,
      yBase: -0.15 + rng() * 0.85,
      ySpan: 4.8 + rng() * 1.8,
      phase: rng(),
      speed: tier === 2 ? 0.065 + rng() * 0.03 : tier === 1 ? 0.048 + rng() * 0.025 : 0.032 + rng() * 0.02,
      scale: tier === 2 ? 1.18 + rng() * 0.3 : tier === 1 ? 0.78 + rng() * 0.26 : 0.45 + rng() * 0.22,
      seed: rng() * 100,
      tier,
    });
  }

  // =========================================================================
  // 12. POETIC 3D ASCII WORD EMITTERS (zero HTML chrome, pure 3D scene)
  // =========================================================================
  const words: WordAnchor[] = [];

  // Step 1 radial swarm words: evenly spaced 360° perimeter halo outside central core
  const swarmWords = ['CURIOSITY', 'WONDER', 'STORIES', 'LIGHT', 'BEGIN', 'BUILD', 'DREAM', 'DECIDE'];
  for (let i = 0; i < swarmWords.length; i++) {
    const frac = i / swarmWords.length;
    words.push({
      text: swarmWords[i],
      kind: 'swarm',
      seed: rng(),
      radius: 2.75 + (i % 2) * 0.25,
      yBase: 0.72,
      ySpan: 1.72,
      // Even 45° spacing offset so 4 words frame the left and 4 frame the right at t=0.6
      angle: frac * Math.PI * 2 + Math.PI / 8 - 0.14,
      tilt: (i % 2 === 0 ? 1 : -1) * 0.04,
      speed: 0.22, // Uniform speed preserves full 360° separation
      charStep: 0.125,
      phase: frac,
      scale: 1.24,
      side: i < 4 ? 1 : -1,
    });
  }

  // Step 2–3 medallion rim inscription: two upright left-to-right arcs clear of sun rays & book edge
  const medallionTop = 'ONCE · UPON';
  const medallionBottom = 'A · QUESTION';
  words.push({
    text: medallionTop,
    kind: 'medallion',
    seed: rng(),
    radius: 0.90,
    yBase: coverCy + 0.052,
    ySpan: 0,
    angle: -Math.PI * 0.5,
    tilt: 0,
    speed: 0.035,
    charStep: 0.165,
    phase: 0,
    scale: 1.18,
    side: -1, // top arc (left -> right upright)
  });
  words.push({
    text: medallionBottom,
    kind: 'medallion',
    seed: rng(),
    radius: 0.92,
    yBase: coverCy + 0.052,
    ySpan: 0,
    angle: Math.PI * 0.5,
    tilt: 0,
    speed: 0.035,
    charStep: 0.158,
    phase: 0.5,
    scale: 1.18,
    side: 1, // bottom arc (left -> right upright)
  });

  // Step 4 fanning-page arched word-streams lifting off the open spread
  // Centered lanes float cleanly above the open pages & clear right fore-edge
  const pageSpecs: Array<{ text: string; side: -1 | 1; laneX: number; yBase: number; ySpan: number; phase: number }> = [
    { text: 'every story', side: -1, laneX: -1.06, yBase: 0.92, ySpan: 2.05, phase: 0.0 },
    { text: 'begins with', side: 1, laneX: 1.04, yBase: 0.96, ySpan: 2.05, phase: 0.16 },
    { text: 'a question', side: -1, laneX: -0.92, yBase: 0.98, ySpan: 2.15, phase: 0.34 },
    { text: 'turn the page', side: 1, laneX: 0.88, yBase: 1.02, ySpan: 2.15, phase: 0.50 },
    { text: 'choose wisely', side: -1, laneX: -1.32, yBase: 0.96, ySpan: 2.05, phase: 0.62 },
    { text: 'keep building', side: 1, laneX: 1.56, yBase: 1.00, ySpan: 2.05, phase: 0.72 },
    { text: 'follow the light', side: -1, laneX: -1.62, yBase: 1.04, ySpan: 2.05, phase: 0.88 },
  ];
  for (let i = 0; i < pageSpecs.length; i++) {
    const spec = pageSpecs[i];
    words.push({
      text: spec.text,
      kind: 'page',
      seed: rng(),
      radius: Math.abs(spec.laneX),
      yBase: spec.yBase,
      ySpan: spec.ySpan,
      angle: spec.laneX,
      tilt: 0.12,
      speed: 0.24,
      charStep: 0.114,
      phase: spec.phase,
      scale: 1.18,
      side: spec.side,
    });
  }

  // Step 6–9 rising lantern & tower whisper words (continuous loop, 4–5 visible at once)
  // Uniform yBase + ySpan + speed guarantees large vertical separation (>= 1.4 units) per side
  // across ALL t ∈ [12, ∞) with zero word-vs-word or tower overlaps!
  const lanternSlots: Array<{ text: string; side: -1 | 1; xDist: number; zOff: number }> = [
    { text: 'curiosity', side: -1, xDist: 2.38, zOff: -0.20 },
    { text: 'clarity', side: 1, xDist: 2.26, zOff: -0.32 },
    { text: 'craft', side: -1, xDist: 2.18, zOff: -0.38 },
    { text: 'ambition', side: 1, xDist: 2.48, zOff: -0.16 },
    { text: 'wonder', side: -1, xDist: 2.52, zOff: -0.12 },
    { text: 'impact', side: 1, xDist: 2.22, zOff: -0.35 },
    { text: 'listen', side: -1, xDist: 2.26, zOff: -0.28 },
    { text: 'build', side: 1, xDist: 2.46, zOff: -0.18 },
    { text: 'horizon', side: -1, xDist: 2.44, zOff: -0.24 },
    { text: 'lantern', side: 1, xDist: 2.32, zOff: -0.26 },
    { text: 'ember', side: -1, xDist: 2.48, zOff: -0.16 },
    { text: 'become', side: 1, xDist: 2.40, zOff: -0.30 },
    { text: 'spark', side: -1, xDist: 2.20, zOff: -0.36 },
    { text: 'stillness', side: 1, xDist: 2.44, zOff: -0.22 },
  ];
  for (let i = 0; i < lanternSlots.length; i++) {
    const slot = lanternSlots[i];
    words.push({
      text: slot.text,
      kind: 'lantern',
      seed: rng(),
      radius: slot.xDist,
      yBase: 1.05,
      ySpan: 2.95,
      angle: slot.zOff,
      tilt: (i % 2 === 0 ? 1 : -1) * 0.03,
      speed: 0.046, // Uniform speed preserves guaranteed phase & vertical separation
      charStep: 0.122,
      phase: (i / lanternSlots.length + 0.02) % 1,
      scale: 1.24,
      side: slot.side,
    });
  }

  // =========================================================================
  // 13. RISING GOLDEN FIREFLY / EMBER FLECKS (living idle motion)
  // =========================================================================
  const emberTotal = density < 0.75 ? 24 : 36;
  const embers: Ember[] = [];
  for (let i = 0; i < emberTotal; i++) {
    embers.push({
      angle: rng() * Math.PI * 2,
      radius: 0.65 + rng() * 2.55,
      yBase: 0.25 + rng() * 0.6,
      ySpan: 3.6 + rng() * 1.9,
      phase: rng(),
      speed: 0.075 + rng() * 0.055,
      wobbleAmp: 0.12 + rng() * 0.18,
      seed: rng() * 100,
    });
  }

  return { points: pts, lanterns, words, embers };
}
