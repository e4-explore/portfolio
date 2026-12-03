import { BoxGeometry, Mesh, PlaneGeometry, Raycaster, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOUSE } from '../core/Constants.js';
import { paint } from './geometry.js';

const S = HOUSE.FT;
const X = (x) => (x - HOUSE.ORIGIN_FT.x) * S;
const Z = (z) => (z - HOUSE.ORIGIN_FT.z) * S;

/**
 * The office desk, in plan feet. Modelled on the real one: an UPLIFT V2 standing desk, 60" × 30"
 * rubberwood butcher-block top on a black two-leg C-frame, 29" modesty panel, angled keypad,
 * desk mat, bamboo organizer and an E3 LED lamp, plus monitor, keyboard and office chair.
 *
 * It's authored in "desk space" (a desk against a wall, user facing −z) and placed by PLACE:
 * turned 180° into the office's back-right corner, so you sit with your back to the back wall,
 * looking over the screen at the French doors (+z). From behind the chair you see the screen,
 * which is where the way in/out of the game starts.
 */
// The desk stands about 4 ft out from the back wall (the porch slider), like the real one: room for
// the chair and to walk right behind it, so he stands up and steps out inside the office.
const PLACE = { cx: 45.7, cz: -14.35, tx: 54.8, tz: -10.5 }; // rotate 180° about (cx, cz), move centre to (tx, tz)
const px = (x) => 2 * PLACE.cx - x + (PLACE.tx - PLACE.cx);
const pz = (z) => 2 * PLACE.cz - z + (PLACE.tz - PLACE.cz);

const AUTHORED = {
  top: [43.2, 48.2, -15.6, -13.1],
  seat: { x: 45.7, z: -12.2 }, // 0.9 ft from the desk edge: knees under the top
  screen: { x0: 44.68, x1: 46.72, y0: 3.13, y1: 4.32, z: -14.83 },
};

export const DESK = {
  top: [px(48.2), px(43.2), pz(-13.1), pz(-15.6)], // x0, x1, z0, z1 (placed)
  topY: 2.6, // desktop surface, ft above grade (floor is 0.15; seated height ~29")
  seat: { x: px(45.7), z: pz(-12.2) }, // chair centre; the character's hips go here
  stand: { x: px(45.7), z: pz(-12.2) - 1.6 }, // where he stands up to: straight back, behind the chair
  heading: 0, // seated, facing +z (the French doors)
  // The monitor's glass, seen from the chair: user's left/right x, bottom/top y, and the face's z.
  screen: { left: px(44.68), right: px(46.72), y0: 3.13, y1: 4.32, z: pz(-14.83) },
};

const C = {
  wood: 0xc99a62, // rubberwood butcher block
  woodEdge: 0xb07c47,
  frame: 0x1b1c1f,
  mat: 0x2c2e33,
  bezel: 0x131416,
  screen: 0xe7edf5,
  keyboard: 0x25262a,
  bamboo: 0xd8b67c,
  lampHead: 0xf2eee3,
  chair: 0x2b2d31,
  chairDark: 0x17181a,
};

// Geometry helpers take desk-space coordinates and place them (a 180° turn keeps boxes axis-aligned).
function box(x0, x1, y0, y1, z0, z1, c) {
  const g = new BoxGeometry(Math.abs(x1 - x0) * S, (y1 - y0) * S, Math.abs(z1 - z0) * S);
  g.translate(X(px((x0 + x1) / 2)), ((y0 + y1) / 2) * S, Z(pz((z0 + z1) / 2)));
  return paint(g, c);
}

function quad(x0, x1, z0, z1, y, c) {
  const g = new PlaneGeometry(Math.abs(x1 - x0) * S, Math.abs(z1 - z0) * S);
  g.rotateX(-Math.PI / 2);
  g.translate(X(px((x0 + x1) / 2)), y * S, Z(pz((z0 + z1) / 2)));
  return paint(g, c);
}

function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function tone(hex, k) {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + k))));
  return (f(r) << 16) | (f(g) << 8) | f(b);
}

export class Desk {
  constructor({ scene, styles, nav }) {
    this.scene = scene;
    this.styles = styles;
    this.nav = nav;
    this.ray = new Raycaster();
    this.disposables = [];
  }

  build() {
    const [x0, x1, z0, z1] = AUTHORED.top;
    const ty = DESK.topY;
    const parts = [];

    // Top: a slab with butcher-block staves (1.5" wide, finger-jointed lengths) laid on it.
    parts.push(box(x0, x1, ty - 0.125, ty, z0, z1, C.woodEdge));
    const w = 0.125;
    for (let r = 0; z0 + r * w < z1 - 0.01; r++) {
      const za = z0 + r * w + 0.006;
      const zb = Math.min(z1, z0 + (r + 1) * w) - 0.006;
      let x = x0;
      for (let k = 0; x < x1 - 0.01; k++) {
        const len = 0.9 + hash(r, k) * 1.4;
        const xb = Math.min(x1, x + len);
        parts.push(quad(x + 0.004, xb - 0.004, za, zb, ty + 0.002, tone(C.wood, (hash(k, r + 99) - 0.5) * 0.16)));
        x = xb;
      }
    }
    // C-frame: a column at the back, a foot and a top bracket running front to back, each side.
    for (const lx of [x0 + 0.3, x1 - 0.55]) {
      parts.push(box(lx, lx + 0.25, 0.32, ty - 0.12, z0 + 0.35, z0 + 0.65, C.frame)); // column
      parts.push(box(lx, lx + 0.25, 0.15, 0.32, z0 + 0.05, z1 - 0.15, C.frame)); // foot
      parts.push(box(lx, lx + 0.25, ty - 0.24, ty - 0.125, z0 + 0.1, z1 - 0.2, C.frame)); // bracket
    }
    parts.push(box(x0 + 0.55, x1 - 0.55, ty - 0.42, ty - 0.2, z0 + 0.42, z0 + 0.62, C.frame)); // crossbar
    parts.push(box(44.48, 46.92, 1.05, ty - 0.2, z0 + 0.22, z0 + 0.27, C.frame)); // 29" modesty panel
    parts.push(box(47.35, 47.9, ty - 0.24, ty - 0.12, z1 - 0.12, z1 + 0.06, C.frame)); // angled keypad

    // On the desk: mat, keyboard, mouse, monitor, lamp, bamboo organizer.
    parts.push(box(44.0, 47.4, ty, ty + 0.015, -14.9, -13.45, C.mat));
    parts.push(box(45.05, 46.35, ty + 0.015, ty + 0.08, -14.05, -13.65, C.keyboard));
    parts.push(box(46.62, 46.82, ty + 0.015, ty + 0.06, -13.95, -13.7, C.keyboard));
    // The monitor (stand + bezel) is its own mesh: clicking any of it, front or back, is "the computer".
    const sc = AUTHORED.screen;
    const monitor = [
      box(45.35, 46.05, ty, ty + 0.04, -15.25, -14.8, C.frame), // foot
      box(45.6, 45.8, ty + 0.04, 3.3, -15.12, -14.98, C.frame), // neck
      box(sc.x0 - 0.08, sc.x1 + 0.08, sc.y0 - 0.08, sc.y1 + 0.08, sc.z - 0.16, sc.z - 0.02, C.bezel),
    ];
    parts.push(box(47.5, 47.85, ty, ty + 0.05, -15.45, -15.1, C.frame)); // lamp base
    parts.push(box(47.62, 47.72, ty + 0.05, 4.3, -15.33, -15.23, C.frame)); // lamp post
    parts.push(box(46.9, 47.72, 4.24, 4.32, -15.33, -15.23, C.frame)); // lamp arm
    parts.push(box(46.55, 47.1, 4.16, 4.26, -15.42, -15.14, C.lampHead));
    parts.push(box(43.45, 44.25, ty, ty + 0.34, -15.5, -15.05, C.bamboo)); // organizer
    parts.push(box(43.75, 43.8, ty + 0.34, ty + 0.5, -15.45, -15.1, tone(C.bamboo, -0.1)));

    this.deskMesh = this.#mesh('desk', parts, true);
    this.monitorMesh = this.#mesh('desk-monitor', monitor, true);
    // The glass on its own mesh: it's what you click to leave, and its corners place the page.
    this.screenMesh = this.#mesh('desk-screen', [box(sc.x0, sc.x1, sc.y0, sc.y1, sc.z - 0.03, sc.z, C.screen)], false);
    this.chairMesh = this.#mesh('desk-chair', this.#chairParts(), true);

    this.nav.blockRect(...DESK.top);
  }

  #chairParts() {
    const { x, z } = AUTHORED.seat;
    const p = [];
    p.push(box(x - 1.0, x + 1.0, 0.2, 0.32, z - 0.09, z + 0.09, C.chairDark)); // star base
    p.push(box(x - 0.09, x + 0.09, 0.2, 0.32, z - 1.0, z + 1.0, C.chairDark));
    for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      p.push(box(x + dx * 0.95 - 0.08, x + dx * 0.95 + 0.08, 0.15, 0.24, z + dz * 0.95 - 0.08, z + dz * 0.95 + 0.08, C.chairDark));
    }
    p.push(box(x - 0.11, x + 0.11, 0.32, 1.32, z - 0.11, z + 0.11, C.chairDark)); // gas column
    p.push(box(x - 0.85, x + 0.85, 1.32, 1.58, z - 0.85, z + 0.8, C.chair)); // seat
    p.push(box(x - 0.08, x + 0.08, 1.4, 1.95, z + 0.75, z + 0.95, C.chairDark)); // back spine
    p.push(box(x - 0.8, x + 0.8, 1.95, 3.35, z + 0.8, z + 1.02, C.chair)); // backrest
    for (const s of [-1, 1]) {
      p.push(box(x + s * 0.92 - 0.06, x + s * 0.92 + 0.06, 1.58, 2.2, z + 0.2, z + 0.32, C.chairDark));
      p.push(box(x + s * 0.92 - 0.1, x + s * 0.92 + 0.1, 2.2, 2.3, z - 0.45, z + 0.5, C.chair)); // armrest
    }
    return p;
  }

  #mesh(name, geos, outline) {
    const geo = mergeGeometries(geos);
    geos.forEach((g) => g.dispose());
    const mesh = new Mesh(geo);
    mesh.name = name;
    this.scene.add(mesh);
    this.disposables.push(geo);
    this.styles.register(mesh, { outline });
    return mesh;
  }

  /** Where the character sits (world x/z, facing the screen), and where he stands up to. */
  get seat() {
    return {
      x: X(DESK.seat.x),
      z: Z(DESK.seat.z),
      heading: DESK.heading,
      stand: { x: X(DESK.stand.x), z: Z(DESK.stand.z) },
    };
  }

  /** The monitor glass in world space: [top-left, top-right, bottom-left], as seen from the chair. */
  screenCorners(out = [new Vector3(), new Vector3(), new Vector3()]) {
    const s = DESK.screen;
    out[0].set(X(s.left), s.y1 * S, Z(s.z));
    out[1].set(X(s.right), s.y1 * S, Z(s.z));
    out[2].set(X(s.left), s.y0 * S, Z(s.z));
    return out;
  }

  /** Unit vector the glass faces (toward the chair), world space. */
  get screenNormal() {
    return new Vector3(Math.sin(DESK.heading + Math.PI), 0, Math.cos(DESK.heading + Math.PI));
  }

  /** What a click ray hits first: 'screen' (the monitor, glass or back) | 'desk' | 'chair' | null. */
  pick(raycaster) {
    const hit = raycaster.intersectObjects([this.screenMesh, this.monitorMesh, this.deskMesh, this.chairMesh], false)[0];
    if (!hit) return null;
    if (hit.object === this.screenMesh || hit.object === this.monitorMesh) return 'screen';
    return hit.object === this.chairMesh ? 'chair' : 'desk';
  }

  dispose() {
    this.disposables.forEach((g) => g.dispose());
  }
}
