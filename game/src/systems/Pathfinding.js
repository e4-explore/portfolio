import { WORLD } from '../core/Constants.js';
import { GameState } from '../core/GameState.js';
import { inBounds } from '../level/geometry.js';

const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

const walkable = (x, z) => inBounds(x, z, WORLD) && !GameState.isBlocked(x, z);

/**
 * 8-directional A* on the tile grid; diagonals can't cut blocked corners.
 * A 10×10 grid is tiny, so a linear-scan open list beats a heap here.
 * @returns {{x:number,z:number}[] | null} tiles from start (exclusive) to goal (inclusive)
 */
export function findPath(start, goal) {
  if (!walkable(goal.x, goal.z)) return null;
  if (start.x === goal.x && start.z === goal.z) return [];
  const key = (x, z) => z * WORLD.TILES_X + x;
  const h = (x, z) => {
    const dx = Math.abs(x - goal.x);
    const dz = Math.abs(z - goal.z);
    return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz); // octile distance
  };
  const g = new Map([[key(start.x, start.z), 0]]);
  const from = new Map();
  const open = [{ x: start.x, z: start.z, f: h(start.x, start.z) }];
  const closed = new Set();

  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const cur = open.splice(bi, 1)[0];
    const ck = key(cur.x, cur.z);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (cur.x === goal.x && cur.z === goal.z) {
      const path = [];
      let k = ck;
      while (k !== key(start.x, start.z)) {
        path.push({ x: k % WORLD.TILES_X, z: Math.floor(k / WORLD.TILES_X) });
        k = from.get(k);
      }
      return path.reverse();
    }
    for (const [dx, dz, cost] of DIRS) {
      const nx = cur.x + dx;
      const nz = cur.z + dz;
      if (!walkable(nx, nz)) continue;
      if (dx && dz && (!walkable(cur.x + dx, cur.z) || !walkable(cur.x, cur.z + dz))) continue;
      const nk = key(nx, nz);
      const ng = g.get(ck) + cost;
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        from.set(nk, ck);
        open.push({ x: nx, z: nz, f: ng + h(nx, nz) });
      }
    }
  }
  return null;
}
