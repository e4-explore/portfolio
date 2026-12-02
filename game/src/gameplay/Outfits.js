import { Matrix4, Vector3 } from 'three';

/**
 * Outfits sit on the locked base body: every garment is its own skinned mesh on the shared
 * skeleton (named `Outfit_*`), and the body itself is never edited. Instead, each garment
 * carries a "hide map" of the body area it covers (glTF extras → `userData.hide`): a sparse
 * 1 cm grid in the character's model space. While a garment is shown, body triangles with at
 * least two corners inside its map are dropped from the body's index buffer (and from its
 * outline hull); taking the garment off restores the original index.
 */

const _v = new Vector3();
const _m = new Matrix4();

function decodeHide(raw) {
  const h = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const bin = atob(h.runs);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const runs = new Uint32Array(bytes.buffer);
  const starts = new Float64Array(runs.length / 2);
  const ends = new Float64Array(runs.length / 2);
  for (let i = 0; i < starts.length; i++) {
    starts[i] = runs[i * 2];
    ends[i] = runs[i * 2] + runs[i * 2 + 1];
  }
  return { origin: h.origin, cell: h.cell, dims: h.dims, starts, ends };
}

function inGrid(g, x, y, z) {
  const ix = Math.floor((x - g.origin[0]) / g.cell);
  const iy = Math.floor((y - g.origin[1]) / g.cell);
  const iz = Math.floor((z - g.origin[2]) / g.cell);
  if (ix < 0 || iy < 0 || iz < 0 || ix >= g.dims[0] || iy >= g.dims[1] || iz >= g.dims[2]) return false;
  const f = (ix * g.dims[1] + iy) * g.dims[2] + iz;
  let lo = 0;
  let hi = g.starts.length - 1;
  while (lo <= hi) { // last run starting at or before f
    const mid = (lo + hi) >> 1;
    if (g.starts[mid] <= f) lo = mid + 1;
    else hi = mid - 1;
  }
  return hi >= 0 && f < g.ends[hi];
}

export class BodyHider {
  /** @param model gltf.scene of the character (call before it's animated) */
  constructor(model) {
    this.model = model;
    this.body = model.getObjectByName('Body');
    this.parts = [];
    model.traverse((o) => {
      // Every garment switches with its outfit; only those with a hide map (not e.g. the tie) hide body.
      if (o.isSkinnedMesh && o.name.startsWith('Outfit_') && !o.name.endsWith(':outline')) {
        this.parts.push({ mesh: o, grid: o.userData.hide ? decodeHide(o.userData.hide) : null });
      }
    });
    this.targets = new Map(); // geometry → { original index, model-space positions }
    this.update(); // capture rest positions now, while the skeleton is still in its rest pose
  }

  get hasOutfit() {
    return this.parts.length > 0;
  }

  /** Outfit names found on the garments (glTF extras `outfit`), e.g. ['casual', 'suit']. */
  get names() {
    return [...new Set(this.parts.map((pt) => pt.mesh.userData.outfit).filter(Boolean))];
  }

  /** Wear one outfit (or null for none): shows its garments, hides the rest, re-hides the body. */
  setOutfit(name) {
    this.current = name && this.names.includes(name) ? name : null;
    for (const pt of this.parts) pt.mesh.visible = pt.mesh.userData.outfit === this.current;
    this.update();
    return this.current;
  }

  /** Next outfit in the list, then none, then back to the first. */
  cycle() {
    const order = [...this.names, null];
    return this.setOutfit(order[(order.indexOf(this.current ?? null) + 1) % order.length]);
  }

  #target(mesh) {
    const geometry = mesh.geometry;
    let t = this.targets.get(geometry);
    if (t) return t;
    // Model-space rest positions. Skinned glTF positions are quantized, with the scale folded into
    // the bind data, so go through the skeleton (getVertexPosition) rather than the raw attribute.
    // Called on first use, before any animation has played, so the skeleton is in its rest pose.
    this.model.updateMatrixWorld(true);
    _m.copy(this.model.matrixWorld).invert().multiply(mesh.matrixWorld);
    const count = geometry.getAttribute('position').count;
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      mesh.getVertexPosition(i, _v).applyMatrix4(_m);
      p[i * 3] = _v.x;
      p[i * 3 + 1] = _v.y;
      p[i * 3 + 2] = _v.z;
    }
    t = { index: geometry.index.array.slice(), p };
    this.targets.set(geometry, t);
    return t;
  }

  /** Re-apply hiding for whichever garments are currently visible. */
  update() {
    if (!this.body) return;
    const grids = this.parts.filter((pt) => pt.mesh.visible && pt.grid).map((pt) => pt.grid);
    const meshes = [this.body];
    const hull = this.body.children.find((c) => c.name.endsWith(':outline'));
    if (hull) meshes.push(hull);
    for (const mesh of meshes) {
      const geo = mesh.geometry;
      const t = this.#target(mesh);
      if (!grids.length) {
        geo.index.array.set(t.index);
        geo.setDrawRange(0, t.index.length);
        geo.index.needsUpdate = true;
        continue;
      }
      const n = t.p.length / 3;
      const hidden = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const x = t.p[i * 3], y = t.p[i * 3 + 1], z = t.p[i * 3 + 2];
        for (const g of grids) if (inGrid(g, x, y, z)) { hidden[i] = 1; break; }
      }
      const src = t.index;
      const dst = geo.index.array;
      let k = 0;
      for (let i = 0; i < src.length; i += 3) {
        const a = src[i], b = src[i + 1], c = src[i + 2];
        if (hidden[a] + hidden[b] + hidden[c] >= 2) continue;
        dst[k++] = a;
        dst[k++] = b;
        dst[k++] = c;
      }
      geo.setDrawRange(0, k);
      geo.index.needsUpdate = true;
    }
  }
}
