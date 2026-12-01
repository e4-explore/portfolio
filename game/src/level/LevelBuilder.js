import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  InstancedMesh,
  Object3D,
  Vector3,
} from 'three';
import { HOUSE, WORLD } from '../core/Constants.js';
import { mulberry32 } from '../styles/shared/textures.js';
import { ftToWorld, paint, tileToWorld } from './geometry.js';

const _o = new Object3D();
const _c = new Color();
const _p = new Vector3();

// Yard props in house-plan feet (see level/HouseData.js). They block walking.
// Placeholder landscaping: swap for the real trees once there are photos of the lot.
const YARD_PROPS = [
  { type: 'tree', x: -18, z: -36 },
  { type: 'tree', x: -22, z: 12 },
  { type: 'tree', x: -18, z: 58 },
  { type: 'tree', x: 76, z: -40 },
  { type: 'tree', x: 80, z: 8 },
  { type: 'tree', x: 78, z: 46 },
  { type: 'tree', x: 14, z: 66 },
  { type: 'tree', x: 10, z: -48 },
  { type: 'rock', x: -10, z: -14 },
  { type: 'rock', x: 70, z: -16 },
  { type: 'rock', x: 12, z: 46 },
  { type: 'crate', x: 63, z: 46 },
  { type: 'crate', x: 63, z: 49 },
];
const PROP_RADIUS_FT = { tree: 1.6, rock: 1.6, crate: 1.4 };

/**
 * Builds the board. Everything repeated is an InstancedMesh, so the whole world is
 * ~5 draw calls (+5 outline hulls) no matter how many tiles/trees there are.
 */
export class LevelBuilder {
  constructor({ scene, styles, nav }) {
    this.scene = scene;
    this.styles = styles;
    this.nav = nav;
    this.rand = mulberry32(WORLD.SEED);
    this.disposables = [];
  }

  build() {
    this.#buildGround();
    this.#buildProps();
  }

  #track(mesh) {
    this.disposables.push(mesh.geometry);
    this.scene.add(mesh);
    return mesh;
  }

  #buildGround() {
    const { TILES_X, TILES_Z, TILE_SIZE, TILE_GAP, TILE_HEIGHT } = WORLD;
    const size = TILE_SIZE - TILE_GAP;
    const geo = paint(new BoxGeometry(size, TILE_HEIGHT, size), 0xffffff);
    const tiles = this.#track(new InstancedMesh(geo, undefined, TILES_X * TILES_Z));
    tiles.name = 'ground';
    const light = new Color(0x9ccf6e);
    const dark = new Color(0x84bb5c);
    let i = 0;
    for (let z = 0; z < TILES_Z; z++) {
      for (let x = 0; x < TILES_X; x++) {
        tileToWorld(x, z, WORLD, _p);
        _o.position.set(_p.x, -TILE_HEIGHT / 2, _p.z);
        _o.rotation.set(0, 0, 0);
        _o.scale.setScalar(1);
        _o.updateMatrix();
        tiles.setMatrixAt(i, _o.matrix);
        _c.copy((x + z) % 2 ? dark : light).offsetHSL(0, 0, (this.rand() - 0.5) * 0.04);
        tiles.setColorAt(i, _c);
        i++;
      }
    }
    tiles.computeBoundingSphere();
    // Outlines on every tile read as a busy grid, so the ground opts out.
    this.styles.register(tiles, { outline: false, ground: true });
  }

  #buildProps() {
    const trees = [];
    const rocks = [];
    const crates = [];
    const [t0, t1] = WORLD.TREE_SCALE;
    const treeScale = () => t0 + this.rand() * (t1 - t0);
    for (const p of YARD_PROPS) {
      this.nav.blockCircle(p.x, p.z, PROP_RADIUS_FT[p.type]);
      ftToWorld(p.x, p.z, HOUSE, _p);
      const scale = p.type === 'tree' ? treeScale() : p.type === 'rock' ? 2 + this.rand() * 0.6 : 1.4;
      const item = { x: _p.x, z: _p.z, scale, rot: this.rand() * Math.PI * 2 };
      ({ tree: trees, rock: rocks, crate: crates })[p.type].push(item);
    }

    // Decorative ring of trees outside the board: lots of instances, same 2 draw calls.
    const halfX = (WORLD.TILES_X * WORLD.TILE_SIZE) / 2;
    const halfZ = (WORLD.TILES_Z * WORLD.TILE_SIZE) / 2;
    for (let n = 0; n < WORLD.BORDER_TREE_COUNT; n++) {
      const side = Math.floor(this.rand() * 4);
      const along = (this.rand() * 2 - 1) * (side < 2 ? halfX + 3 : halfZ + 3);
      const out = WORLD.BORDER_RING_MIN + this.rand() * (WORLD.BORDER_RING_MAX - WORLD.BORDER_RING_MIN);
      const x = side === 0 ? along : side === 1 ? along : side === 2 ? halfX + out : -halfX - out;
      const z = side === 0 ? halfZ + out : side === 1 ? -halfZ - out : along;
      trees.push({ x, z, y: -WORLD.TILE_HEIGHT, scale: treeScale(), rot: this.rand() * Math.PI * 2 });
    }

    this.#instanced('trunks', paint(new CylinderGeometry(0.07, 0.1, 0.5, 7).translate(0, 0.25, 0)), trees, () =>
      _c.set(0x7a5233),
    );
    this.#instanced('canopies', paint(new ConeGeometry(0.38, 0.95, 8).translate(0, 0.85, 0)), trees, () =>
      _c.set(0x3f9a4f).offsetHSL((this.rand() - 0.5) * 0.06, 0, (this.rand() - 0.5) * 0.08),
    );
    this.#instanced('rocks', paint(new DodecahedronGeometry(0.28, 0).scale(1, 0.7, 1).translate(0, 0.14, 0)), rocks, () =>
      _c.set(0x8d8f99).offsetHSL(0, 0, (this.rand() - 0.5) * 0.1),
    );
    this.#instanced('crates', paint(new BoxGeometry(0.5, 0.5, 0.5).translate(0, 0.25, 0)), crates, () =>
      _c.set(0xc08a4a),
    );
  }

  #instanced(name, geometry, items, colorFn) {
    const mesh = this.#track(new InstancedMesh(geometry, undefined, items.length));
    mesh.name = name;
    items.forEach((it, i) => {
      _o.position.set(it.x, it.y ?? 0, it.z);
      _o.rotation.set(0, it.rot, 0);
      _o.scale.setScalar(it.scale);
      _o.updateMatrix();
      mesh.setMatrixAt(i, _o.matrix);
      mesh.setColorAt(i, colorFn());
    });
    mesh.computeBoundingSphere();
    this.styles.register(mesh, { outline: true });
    return mesh;
  }

  dispose() {
    this.disposables.forEach((g) => g.dispose());
  }
}
