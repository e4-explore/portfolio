import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, MathUtils, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOUSE } from '../core/Constants.js';
import { EventBus, Events } from '../core/EventBus.js';
import { GameState } from '../core/GameState.js';
import { paint, worldToFt } from './geometry.js';
import { COLORS, DOOR_HEAD_FT, FLOORS, INSIDE, POSTS, ROOFS, WALLS } from './HouseData.js';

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
    for (const wall of WALLS) this.#buildWall(wall, lower);
    for (const [x, z] of POSTS) lower.push(box(x - 0.3, x + 0.3, 0.12, 8, z - 0.3, z + 0.3, COLORS.post));
    this.#mesh('house-walls-lower', lower, { outline: true });

    this.#mesh(
      'house-floors',
      FLOORS.map(([x0, x1, z0, z1, c, top]) => box(x0, x1, -0.4, top, z0, z1, c)),
      { outline: false, ground: true },
    );

    this.roof = this.#mesh('house-roof', ROOFS.map((r) => roofGeometry(r)), { outline: true });

    for (const wall of WALLS) this.nav.blockWall(wall, T / 2);
    for (const [x, z] of POSTS) this.nav.blockCircle(x, z, 0.3);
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

  #buildWall(wall, lower) {
    const upper = [];
    const { axis, at, h, color, out } = wall;
    const lo = Math.min(wall.from, wall.to) - T / 2; // overlap half a thickness: closed corners
    const hi = Math.max(wall.from, wall.to) + T / 2;
    // A piece of this wall: `along` range, height range, and offset across the wall line.
    // Split at the cut line: below → the static merged mesh, above → this wall's own mesh.
    const piece = (s0, s1, y0, y1, d0, d1, c) => {
      const make = (ya, yb, yOff) => {
        const [x0, x1, z0, z1] = axis === 'x' ? [s0, s1, at + d0, at + d1] : [at + d0, at + d1, s0, s1];
        return box(x0, x1, ya - yOff, yb - yOff, z0, z1, c);
      };
      if (y0 < CUT) lower.push(make(y0, Math.min(y1, CUT), 0));
      if (y1 > CUT) upper.push(make(Math.max(y0, CUT), y1, CUT));
    };

    // Solid runs between door openings, plus a header over each door.
    const doors = [...(wall.doors ?? [])].sort((a, b) => a[0] - b[0]);
    let s = lo;
    for (const [d0, d1] of doors) {
      piece(s, d0, 0, h, -T / 2, T / 2, color);
      piece(d0, d1, DOOR_HEAD_FT, h, -T / 2, T / 2, color);
      s = d1;
    }
    piece(s, hi, 0, h, -T / 2, T / 2, color);

    // Windows and the garage door are drawn proud of the outside face only.
    if (out) {
      const face = (d) => out * (T / 2 + d);
      for (const [a, b, sill, head] of wall.windows ?? []) {
        piece(a - 0.3, b + 0.3, sill - 0.3, head + 0.3, face(0), face(0.08), COLORS.trim);
        piece(a, b, sill, head, face(0), face(0.12), COLORS.glass);
        for (let m = a + 3; m < b - 1; m += 3) piece(m - 0.12, m + 0.12, sill, head, face(0), face(0.16), COLORS.trim);
      }
      if (wall.garageDoor) {
        const [a, b, y0, y1] = wall.garageDoor;
        piece(a - 0.3, b + 0.3, y0, y1 + 0.3, face(0), face(0.08), COLORS.trim);
        piece(a, b, y0, y1, face(0), face(0.12), COLORS.garageDoor);
        for (let y = y0 + 1.4; y < y1 - 0.2; y += 1.4) piece(a, b, y - 0.06, y + 0.06, face(0), face(0.16), COLORS.concrete);
      }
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
