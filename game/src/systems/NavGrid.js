import { NAV } from '../core/Constants.js';

const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

/**
 * Walkability grid in house-plan feet (NAV.CELL_FT cells), plus 8-directional A*.
 * Walls and props are stamped in already inflated by the agent radius, so the
 * character's centre can go anywhere that's free. ~17k cells: A* uses typed arrays and a
 * binary heap, and paths are string-pulled so the character walks straight lines.
 */
export class NavGrid {
  constructor({ minX, minZ, maxX, maxZ }) {
    this.cell = NAV.CELL_FT;
    this.minX = minX;
    this.minZ = minZ;
    this.w = Math.ceil((maxX - minX) / this.cell);
    this.h = Math.ceil((maxZ - minZ) / this.cell);
    const n = this.w * this.h;
    this.blocked = new Uint8Array(n);
    this.g = new Float32Array(n);
    this.from = new Int32Array(n);
    this.stamp = new Uint32Array(n); // generation counter: no per-search clears
    this.closed = new Uint32Array(n);
    this.gen = 0;
  }

  // ---- building ----

  #cellOf(x, z) {
    return [Math.floor((x - this.minX) / this.cell), Math.floor((z - this.minZ) / this.cell)];
  }

  #center(cx, cz) {
    return [this.minX + (cx + 0.5) * this.cell, this.minZ + (cz + 0.5) * this.cell];
  }

  #forCellsIn(x0, x1, z0, z1, fn) {
    const [a0, b0] = this.#cellOf(x0, z0);
    const [a1, b1] = this.#cellOf(x1, z1);
    for (let cz = Math.max(0, b0); cz <= Math.min(this.h - 1, b1); cz++) {
      for (let cx = Math.max(0, a0); cx <= Math.min(this.w - 1, a1); cx++) fn(cx, cz, ...this.#center(cx, cz));
    }
  }

  /** Axis-aligned wall with door openings (see HouseData WALLS), inflated by the agent radius. */
  blockWall({ axis, at, from, to, doors = [] }, halfThickness) {
    const r = NAV.AGENT_RADIUS_FT + halfThickness;
    const lo = Math.min(from, to) - r;
    const hi = Math.max(from, to) + r;
    const inDoor = (s) => doors.some(([d0, d1]) => s > d0 + NAV.AGENT_RADIUS_FT && s < d1 - NAV.AGENT_RADIUS_FT);
    const stamp = (cx, cz, x, z) => {
      const along = axis === 'x' ? x : z;
      const across = axis === 'x' ? z : x;
      if (Math.abs(across - at) <= r && along >= lo && along <= hi && !inDoor(along)) {
        this.blocked[cz * this.w + cx] = 1;
      }
    };
    if (axis === 'x') this.#forCellsIn(lo, hi, at - r, at + r, stamp);
    else this.#forCellsIn(at - r, at + r, lo, hi, stamp);
  }

  /** Axis-aligned rectangle (built-ins, the stairwell), inflated by the agent radius. */
  blockRect(x0, x1, z0, z1) {
    const r = NAV.AGENT_RADIUS_FT;
    this.#forCellsIn(x0 - r, x1 + r, z0 - r, z1 + r, (cx, cz, x, z) => {
      if (x >= x0 - r && x <= x1 + r && z >= z0 - r && z <= z1 + r) this.blocked[cz * this.w + cx] = 1;
    });
  }

  blockCircle(x, z, radius) {
    const r = radius + NAV.AGENT_RADIUS_FT;
    this.#forCellsIn(x - r, x + r, z - r, z + r, (cx, cz, px, pz) => {
      if (Math.hypot(px - x, pz - z) <= r) this.blocked[cz * this.w + cx] = 1;
    });
  }

  // ---- queries ----

  isFree(x, z) {
    const [cx, cz] = this.#cellOf(x, z);
    return this.#free(cx, cz);
  }

  #free(cx, cz) {
    return cx >= 0 && cz >= 0 && cx < this.w && cz < this.h && !this.blocked[cz * this.w + cx];
  }

  /** Nearest free cell centre to (x, z) within NAV.SNAP_RADIUS_CELLS, or null. */
  nearestFree(x, z) {
    const [cx, cz] = this.#cellOf(x, z);
    if (this.#free(cx, cz)) return { x, z };
    let best = null;
    let bestD = Infinity;
    const R = NAV.SNAP_RADIUS_CELLS;
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        if (!this.#free(cx + dx, cz + dz)) continue;
        const [px, pz] = this.#center(cx + dx, cz + dz);
        const d = Math.hypot(px - x, pz - z);
        if (d < bestD && d <= R * this.cell) {
          bestD = d;
          best = { x: px, z: pz };
        }
      }
    }
    return best;
  }

  /** Straight walk from a to b stays on free cells (sampled at quarter cells). */
  clearLine(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.ceil(d / (this.cell * 0.25));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!this.isFree(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }

  /**
   * @param {{x:number,z:number}} start plan feet
   * @param {{x:number,z:number}} goal plan feet (must be free; use nearestFree first)
   * @returns {{x:number,z:number}[] | null} waypoints after start, ending exactly at goal
   */
  findPath(start, goal) {
    const s0 = this.nearestFree(start.x, start.z) ?? start;
    const [sx, sz] = this.#cellOf(s0.x, s0.z);
    const [gx, gz] = this.#cellOf(goal.x, goal.z);
    if (!this.#free(gx, gz)) return null;
    if (sx === gx && sz === gz) return [{ x: goal.x, z: goal.z }];

    const gen = ++this.gen;
    const { w, g, from, stamp, closed } = this;
    const h = (cx, cz) => {
      const dx = Math.abs(cx - gx);
      const dz = Math.abs(cz - gz);
      return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz);
    };
    const heap = new MinHeap();
    const si = sz * w + sx;
    const gi = gz * w + gx;
    g[si] = 0;
    stamp[si] = gen;
    from[si] = -1;
    heap.push(si, h(sx, sz));

    let found = false;
    while (heap.size) {
      const ci = heap.pop();
      if (closed[ci] === gen) continue;
      closed[ci] = gen;
      if (ci === gi) {
        found = true;
        break;
      }
      const cx = ci % w;
      const cz = (ci - cx) / w;
      for (const [dx, dz, cost] of DIRS) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (!this.#free(nx, nz)) continue;
        if (dx && dz && (!this.#free(cx + dx, cz) || !this.#free(cx, cz + dz))) continue; // no corner cutting
        const ni = nz * w + nx;
        if (closed[ni] === gen) continue;
        const ng = g[ci] + cost;
        if (stamp[ni] !== gen || ng < g[ni]) {
          stamp[ni] = gen;
          g[ni] = ng;
          from[ni] = ci;
          heap.push(ni, ng + h(nx, nz));
        }
      }
    }
    if (!found) return null;

    const cells = [];
    for (let i = gi; i !== -1; i = from[i]) {
      const cx = i % w;
      const [x, z] = this.#center(cx, (i - cx) / w);
      cells.push({ x, z });
    }
    cells.reverse();
    cells[cells.length - 1] = { x: goal.x, z: goal.z };
    return this.#smooth({ x: start.x, z: start.z }, cells);
  }

  // String pulling: from each waypoint, jump to the farthest one in a straight clear line.
  #smooth(start, cells) {
    const out = [];
    let cur = start;
    let i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !this.clearLine(cur, cells[j])) j--;
      out.push(cells[j]);
      cur = cells[j];
      i = j + 1;
    }
    return out;
  }
}

class MinHeap {
  constructor() {
    this.ids = [];
    this.keys = [];
  }

  get size() {
    return this.ids.length;
  }

  push(id, key) {
    const { ids, keys } = this;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      ids[i] = ids[p];
      keys[i] = keys[p];
      i = p;
    }
    ids[i] = id;
    keys[i] = key;
  }

  pop() {
    const { ids, keys } = this;
    const top = ids[0];
    const lastId = ids.pop();
    const lastKey = keys.pop();
    if (ids.length) {
      let i = 0;
      const n = ids.length;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= lastKey) break;
        ids[i] = ids[c];
        keys[i] = keys[c];
        i = c;
      }
      ids[i] = lastId;
      keys[i] = lastKey;
    }
    return top;
  }
}
