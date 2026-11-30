import { Color, Float32BufferAttribute } from 'three';

const _c = new Color();

/**
 * Bake a constant color into a geometry's `color` attribute. Every styled mesh carries
 * its base color this way (or via instanceColor) so all meshes can share ONE material
 * per style — fewer shader programs and state changes.
 */
export function paint(geometry, hex = 0xffffff) {
  _c.set(hex); // sRGB hex → linear working space
  const n = geometry.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = _c.r;
    arr[i * 3 + 1] = _c.g;
    arr[i * 3 + 2] = _c.b;
  }
  geometry.setAttribute('color', new Float32BufferAttribute(arr, 3));
  return geometry;
}

/** Tile (grid) coords → world position of the tile's top-center. */
export function tileToWorld(x, z, WORLD, out) {
  out.set(
    (x - (WORLD.TILES_X - 1) / 2) * WORLD.TILE_SIZE,
    0,
    (z - (WORLD.TILES_Z - 1) / 2) * WORLD.TILE_SIZE,
  );
  return out;
}

/** World position → nearest tile coords (may be out of bounds). */
export function worldToTile(wx, wz, WORLD) {
  return {
    x: Math.round(wx / WORLD.TILE_SIZE + (WORLD.TILES_X - 1) / 2),
    z: Math.round(wz / WORLD.TILE_SIZE + (WORLD.TILES_Z - 1) / 2),
  };
}

export function inBounds(x, z, WORLD) {
  return x >= 0 && z >= 0 && x < WORLD.TILES_X && z < WORLD.TILES_Z;
}

/** House plan feet → world units (y untouched). */
export function ftToWorld(x, z, HOUSE, out) {
  out.x = (x - HOUSE.ORIGIN_FT.x) * HOUSE.FT;
  out.z = (z - HOUSE.ORIGIN_FT.z) * HOUSE.FT;
  return out;
}

/** World units → house plan feet. */
export function worldToFt(wx, wz, HOUSE) {
  return { x: wx / HOUSE.FT + HOUSE.ORIGIN_FT.x, z: wz / HOUSE.FT + HOUSE.ORIGIN_FT.z };
}
