import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  RedFormat,
  RepeatWrapping,
  UnsignedByteType,
} from 'three';

// Procedural textures are generated once on the CPU: tiny (single channel, ≤128²),
// zero download, and easy to swap for hand-painted KTX2 textures later.

/**
 * 1-D toon ramp: `bands` flat steps with `softness` blending between them.
 * Artists can replace this with a painted 256×1 strip of the same layout.
 */
export function makeRampTexture(bands = 3, softness = 0.02, target = null) {
  const W = 256;
  const data = target?.image.data ?? new Uint8Array(W);
  for (let i = 0; i < W; i++) {
    const x = i / (W - 1);
    const scaled = x * bands;
    const step = Math.floor(scaled);
    const f = scaled - step;
    const s = Math.max(softness * bands, 1e-4);
    const blend = smoothstep(1 - s, 1, f); // ease into the next band
    const v = Math.min(step + blend, bands - 1) / Math.max(bands - 1, 1);
    data[i] = Math.round(Math.min(v, 1) * 255);
  }
  if (target) {
    target.needsUpdate = true;
    return target;
  }
  const tex = new DataTexture(data, W, 1, RedFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tileable "brush stroke" noise: periodic value-noise fbm, stretched along one axis
 * so it reads as directional paint strokes. Used by the Arcane style.
 */
export function makeBrushTexture(size = 128, seed = 7) {
  const rand = mulberry32(seed);
  const data = new Uint8Array(size * size);
  const octaves = [
    { cells: 4, amp: 0.5 },
    { cells: 8, amp: 0.28 },
    { cells: 16, amp: 0.14 },
    { cells: 32, amp: 0.08 },
  ];
  const grids = octaves.map(({ cells }) => {
    // stretched lattice: 4× more cells across than along → streaks
    const gx = cells * 4;
    const gy = cells;
    return { gx, gy, v: Float32Array.from({ length: gx * gy }, rand) };
  });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let n = 0;
      octaves.forEach(({ amp }, o) => {
        const { gx, gy, v } = grids[o];
        n += amp * periodicValueNoise(v, gx, gy, (x / size) * gx, (y / size) * gy);
      });
      data[y * size + x] = Math.round(Math.min(Math.max(n, 0), 1) * 255);
    }
  }
  const tex = new DataTexture(data, size, size, RedFormat, UnsignedByteType);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function makeNearest(tex) {
  tex.magFilter = tex.minFilter = NearestFilter;
  return tex;
}

function periodicValueNoise(v, gx, gy, x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const at = (i, j) => v[((j % gy) + gy) % gy * gx + (((i % gx) + gx) % gx)];
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
  const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
  return a + (b - a) * sy;
}

function smoothstep(a, b, x) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
