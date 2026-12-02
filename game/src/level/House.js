import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, MathUtils, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOUSE } from '../core/Constants.js';
import { EventBus, Events } from '../core/EventBus.js';
import { GameState } from '../core/GameState.js';
import { paint, worldToFt } from './geometry.js';
import { BUILTINS, COLORS, DOOR_HEAD_FT, FLOORS, INSIDE, ROOFS, STAIR, WALLS } from './HouseData.js';

const T = HOUSE.WALL_THICKNESS_FT;
const CUT = HOUSE.CUT_HEIGHT_FT;
const S = HOUSE.FT;
const X = (x) => (x - HOUSE.ORIGIN_FT.x) * S;
const Z = (z) => (z - HOUSE.ORIGIN_FT.z) * S;

/** Box in plan feet → painted world-space geometry. */
function box(x0, x1, y0, y1, z0, z1, color) {
  const [xa, xb] = [Math.min(x0, x1), Math.max(x0, x1)];
  const [za, zb] = [Math.min(z0, z1), Math.max(z0, z1)];
  const g = new BoxGeometry((xb - xa) * S, (y1 - y0) * S, (zb - za) * S);
  g.translate(X((xa + xb) / 2), ((y0 + y1) / 2) * S, Z((za + zb) / 2));
  return paint(g, color);
}

/** Oriented box (angle in degrees from +x toward +z), plan feet → painted world geometry. */
function obox({ cx, cz, len, wid, y0, y1, angle, color }) {
  const g = new BoxGeometry(len * S, (y1 - y0) * S, wid * S);
  g.rotateY(-MathUtils.degToRad(angle));
  g.translate(X(cx), ((y0 + y1) / 2) * S, Z(cz));
  return paint(g, color);
}

/** A box split at the cut line: the part below goes to `lower`, the part above to `upper`. */
function splitBox(x0, x1, y0, y1, z0, z1, c, lower, upper) {
  if (y0 < CUT) lower.push(box(x0, x1, y0, Math.min(y1, CUT), z0, z1, c));
  if (y1 > CUT) upper.push(box(x0, x1, Math.max(y0, CUT) - CUT, y1 - CUT, z0, z1, c));
}

const _ca = new Color();
const _cb = new Color();
function mix(a, b, t) {
  return _ca.set(a).lerp(_cb.set(b), t).getHex();
}

/**
 * The house from the county sketch, with Sims-style cutaway: while the character is
 * under a roof (or hidden behind the house) the roof lifts off and every wall between
 * the camera and the character sinks to a short stub; the far walls stay up.
 *
 * Draw calls: everything that never changes is merged (walls below the cut line +
 * posts → 1 mesh, floors → 1, roofs → 1). Above the cut line each wall is its own mesh
 * so it can sink on its own: ~17 walls × (surface + outline).
 */
export class House {
  constructor({ scene, styles, nav }) {
    this.scene = scene;
    this.styles = styles;
    this.nav = nav;
    this.root = new Group();
    this.root.name = 'house';
    this.walls = [];
    this.disposables = [];
    this.inside = null;
  }

  build() {
    const lower = [];
    const attached = new Map(); // wall name → built-in pieces above the cut line that sink with it
    for (const b of BUILTINS) {
      if (b.obox) {
        lower.push(obox(b.obox));
        continue;
      }
      const [x0, x1, z0, z1, y0, y1, c] = b.box;
      if (b.wall) {
        if (!attached.has(b.wall)) attached.set(b.wall, []);
        splitBox(x0, x1, y0, y1, z0, z1, c, lower, attached.get(b.wall));
      } else lower.push(box(x0, x1, y0, y1, z0, z1, c));
    }
    this.#buildStair(lower);
    for (const wall of WALLS) this.#buildWall(wall, lower, attached.get(wall.name) ?? []);
    this.#mesh('house-walls-lower', lower, { outline: true });

    this.#mesh(
      'house-floors',
      FLOORS.map(([x0, x1, z0, z1, c, top]) => box(x0, x1, -0.4, top, z0, z1, c)),
      { outline: false, ground: true },
    );

    this.roof = this.#mesh('house-roof', ROOFS.map((r) => roofGeometry(r)), { outline: true });

    for (const wall of WALLS) this.nav.blockWall(wall, (wall.t ?? T) / 2);
    for (const b of BUILTINS) {
      if (Array.isArray(b.block)) this.nav.blockRect(...b.block);
      else if (b.block && b.box) this.nav.blockRect(b.box[0], b.box[1], b.box[2], b.box[3]);
    }
    this.nav.blockRect(...STAIR.rect); // no basement yet: the stairwell is not walkable
    this.scene.add(this.root);
  }

  #mesh(name, geos, opts, parent = this.root) {
    const geo = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    const mesh = new Mesh(geo);
    mesh.name = name;
    parent.add(mesh);
    this.disposables.push(geo);
    this.styles.register(mesh, opts);
    return mesh;
  }

  /**
   * The stairwell for now: treads at floor level, shading darker down the run so it reads
   * as stairs going down. (The lawn tiles sit right under the floor; the real drop comes
   * with the basement level.)
   */
  #buildStair(lower) {
    const [x0, x1, z0, z1] = STAIR.rect;
    const n = STAIR.treads;
    const step = (z1 - z0) / n;
    for (let i = 0; i < n; i++) {
      const za = z0 + i * step;
      const shade = mix(COLORS.lvp, COLORS.stairDark, Math.min(1, (i + 1) / (n * 0.8)));
      lower.push(box(x0, x1, -0.4, 0.14 - i * 0.01, za, za + step, shade));
      lower.push(box(x0, x1, -0.4, 0.145 - i * 0.01, za, za + 0.08, mix(COLORS.trim, COLORS.stairDark, i / n)));
    }
  }

  #buildWall(wall, lower, attachedUpper) {
    const upper = [...attachedUpper];
    const { axis, at, h, out } = wall;
    const t = wall.t ?? T;
    const [cNeg, cPos] = wall.colors;
    const lo = Math.min(wall.from, wall.to) - t / 2; // overlap half a thickness: closed corners
    const hi = Math.max(wall.from, wall.to) + t / 2;
    // A piece of this wall: `along` range, height range, and offset across the wall line.
    // Split at the cut line: below → the static merged mesh, above → this wall's own mesh.
    const piece = (s0, s1, y0, y1, d0, d1, c) => {
      if (s1 <= s0 || y1 <= y0) return;
      const [x0, x1, z0, z1] = axis === 'x' ? [s0, s1, at + d0, at + d1] : [at + d0, at + d1, s0, s1];
      splitBox(x0, x1, y0, y1, z0, z1, c, lower, upper);
    };
    // Two half-thickness slabs so each face carries its own room's finish.
    const slab = (s0, s1, y0, y1) => {
      piece(s0, s1, y0, y1, -t / 2, 0, cNeg);
      piece(s0, s1, y0, y1, 0, t / 2, cPos);
    };

    // Solid runs between openings; above and below each opening where it doesn't reach.
    const cuts = [
      ...(wall.doors ?? []).map(([a, b]) => ({ a, b, y0: 0, y1: DOOR_HEAD_FT })),
      ...(wall.windows ?? []).map(([a, b, sill, head]) => ({ a, b, y0: sill, y1: head })),
      ...(wall.holes ?? []).map(([a, b, sill, head]) => ({ a, b, y0: sill, y1: head })),
    ].sort((p, q) => p.a - q.a);
    let s = lo;
    for (const c of cuts) {
      slab(s, c.a, 0, h);
      slab(c.a, c.b, 0, c.y0);
      slab(c.a, c.b, c.y1, h);
      s = c.b;
    }
    slab(s, hi, 0, h);

    const trim = COLORS.trim;
    const w0 = -t / 2 - 0.06;
    const w1 = t / 2 + 0.06;
    // Windows: glass in the middle of the wall, a trim frame on both faces, mullions.
    for (const [a, b, sill, head, cols = 1, rows = 1] of wall.windows ?? []) {
      piece(a, b, sill, head, -0.04, 0.04, COLORS.glass);
      piece(a - 0.2, b + 0.2, sill - 0.2, sill, w0, w1, trim);
      piece(a - 0.2, b + 0.2, head, head + 0.2, w0, w1, trim);
      piece(a - 0.2, a, sill, head, w0, w1, trim);
      piece(b, b + 0.2, sill, head, w0, w1, trim);
      for (let i = 1; i < cols; i++) {
        const m = a + (i * (b - a)) / cols;
        piece(m - 0.06, m + 0.06, sill, head, -0.09, 0.09, trim);
      }
      for (let j = 1; j < rows; j++) {
        const y = sill + (j * (head - sill)) / rows;
        piece(a, b, y - 0.06, y + 0.06, -0.09, 0.09, trim);
      }
    }
    // Open holes (pass-through, screens): a trimmed ledge and head.
    for (const [a, b, sill, head] of wall.holes ?? []) {
      piece(a - 0.15, b + 0.15, sill - 0.12, sill + 0.04, w0 - 0.1, w1 + 0.1, trim);
      if (head < h) piece(a - 0.15, b + 0.15, head, head + 0.15, w0, w1, trim);
    }
    // Door casings, where the wall is taller than the door.
    if (h > DOOR_HEAD_FT) {
      for (const [a, b] of wall.doors ?? []) {
        piece(a - 0.2, a, 0, DOOR_HEAD_FT + 0.2, w0, w1, trim);
        piece(b, b + 0.2, 0, DOOR_HEAD_FT + 0.2, w0, w1, trim);
        piece(a - 0.2, b + 0.2, DOOR_HEAD_FT, DOOR_HEAD_FT + 0.2, w0, w1, trim);
      }
    }
    // Closed doors drawn on one face (closet doors).
    for (const [a, b, y0, y1, side, color] of wall.insets ?? []) {
      const [d0, d1] = side < 0 ? [-t / 2 - 0.05, -t / 2] : [t / 2, t / 2 + 0.05];
      piece(a, b, Math.max(y0, 0.15), y1, d0, d1, color);
      const [e0, e1] = side < 0 ? [-t / 2 - 0.08, -t / 2] : [t / 2, t / 2 + 0.08];
      piece(a - 0.15, b + 0.15, y1, y1 + 0.15, e0, e1, trim);
    }
    // The garage door, proud of the outside face.
    if (out && wall.garageDoor) {
      const face = (d) => out * (t / 2 + d);
      const [a, b, y0, y1] = wall.garageDoor;
      const f0 = (d0, d1) => [Math.min(face(d0), face(d1)), Math.max(face(d0), face(d1))];
      piece(a - 0.3, b + 0.3, y0, y1 + 0.3, ...f0(0, 0.08), trim);
      piece(a, b, y0, y1, ...f0(0, 0.12), COLORS.garageDoor);
      for (let y = y0 + 1.4; y < y1 - 0.2; y += 1.4) piece(a, b, y - 0.06, y + 0.06, ...f0(0, 0.16), COLORS.concrete);
    }

    const holder = new Group();
    holder.position.y = CUT * S; // upper part scales down onto the cut line
    this.root.add(holder);
    const mesh = this.#mesh(`wall:${wall.name}`, upper, { outline: true }, holder);
    this.walls.push({ wall, mesh, k: 1 });
  }

  /** @param {import('three').Vector3} playerPos world units */
  update(dt, playerPos) {
    const p = worldToFt(playerPos.x, playerPos.z, HOUSE);
    const inside = INSIDE.some((r) => inRect(r, p.x, p.z));
    const cutaway = inside || hiddenBehindHouse(p);
    if (cutaway !== this.inside) {
      this.inside = cutaway;
      this.roof.visible = !cutaway;
      GameState.player.inside = inside;
      EventBus.emit(Events.PLAYER_INSIDE_CHANGED, { inside, cutaway });
    }
    for (const w of this.walls) {
      // The camera looks from +x/+z, so walls at or beyond the character on either axis
      // stand between it and the camera.
      const between = w.wall.axis === 'x' ? w.wall.at >= p.z - 0.3 : w.wall.at >= p.x - 0.3;
      const target = cutaway && between ? 0 : 1;
      w.k = Math.abs(w.k - target) < 0.002 ? target : MathUtils.damp(w.k, target, HOUSE.CUT_SPEED, dt);
      w.mesh.scale.y = Math.max(w.k, 0.001);
      w.mesh.visible = w.k > 0.01;
    }
  }

  dispose() {
    this.disposables.forEach((g) => g.dispose());
  }
}

function inRect([x0, x1, z0, z1], x, z) {
  return x >= x0 && x <= x1 && z >= z0 && z <= z1;
}

// Outdoors but behind the house from the camera's point of view: march from the character
// toward the camera (+x,+z in plan; the 2:1 view rises 1 ft per 2 ft of ground) and see
// whether the building is taller than the sight line before it clears the roof.
function hiddenBehindHouse(p) {
  const step = Math.SQRT1_2;
  for (let t = 1; t <= 34; t++) {
    const x = p.x + t * step;
    const z = p.z + t * step;
    const eye = 3 + t * 0.5; // sight line from mid-body
    if (eye > 16.5) return false; // above the main ridge
    if (INSIDE.some((r) => inRect(r, x, z))) return true;
  }
  return false;
}

/** Gable or hip roof over a rect, in plan feet → world geometry with gable-end walls. */
function roofGeometry({ rect, axis, eave, pitch, overhang: o, ends, gable }) {
  const [x0, x1, z0, z1] = rect;
  const [u0, u1, v0, v1] = axis === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1];
  const half = (v1 - v0) / 2;
  const vc = (v0 + v1) / 2;
  const top = eave + half * pitch;
  const ey = eave - o * pitch;
  const U0 = u0 - (ends[0] ? o : 0);
  const U1 = u1 + (ends[1] ? o : 0);
  const P = (u, y, v) => (axis === 'x' ? [X(u), y * S, Z(v)] : [X(v), y * S, Z(u)]);

  const slopes = [];
  const quad = (a, b, c, d) => slopes.push(a, b, c, a, c, d);
  quad(P(U0, ey, v0 - o), P(U1, ey, v0 - o), P(U1, top, vc), P(U0, top, vc));
  quad(P(U1, ey, v1 + o), P(U0, ey, v1 + o), P(U0, top, vc), P(U1, top, vc));
  const gables = [];
  [[u0, ends[0]], [u1, ends[1]]].forEach(([u, show]) => {
    if (show) gables.push(P(u, eave, v0), P(u, eave, v1), P(u, top, vc));
  });

  // Wind every triangle to face away from the roof's centre (the u/v→x/z swap for
  // z-axis roofs mirrors the winding, so fix it here rather than per case).
  const c = P((u0 + u1) / 2, eave, vc);
  const outward = (tris) => {
    for (let i = 0; i < tris.length; i += 3) {
      const [a, b, d] = [tris[i], tris[i + 1], tris[i + 2]];
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const m = [0, 1, 2].map((k) => (a[k] + b[k] + d[k]) / 3 - c[k]);
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) [tris[i + 1], tris[i + 2]] = [d, b];
    }
    return tris;
  };
  const toGeo = (tris, color) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(outward(tris).flat(), 3));
    g.computeVertexNormals();
    return paint(g, color);
  };
  const parts = [toGeo(slopes, COLORS.roof)];
  if (gables.length) parts.push(toGeo(gables, gable));
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged;
}
