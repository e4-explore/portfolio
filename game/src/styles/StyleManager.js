import { BufferGeometry, InstancedMesh, Mesh, SkinnedMesh } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EventBus, Events } from '../core/EventBus.js';
import { GameState } from '../core/GameState.js';
import { STYLE } from '../core/Constants.js';
import { STYLE_FACTORIES } from './index.js';
import { createMapVariant } from './shared/materials.js';
import { TUNED_STYLE_DEFAULTS } from './tuned.js';
import { applyValues } from '../ui/Presets.js';

// Owns every style instance and every "styleable" mesh. Switching style is just
// reassigning one shared material per role (surface / ground / wall / outline), toggling the
// outline hulls, and handing the post material to the PostPipeline.
export class StyleManager {
  constructor({ scene, renderer, camera, post }) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.post = post;
    this.styles = STYLE_FACTORIES.map((create) => create());
    for (const s of this.styles) if (TUNED_STYLE_DEFAULTS[s.id]) applyValues(s, TUNED_STYLE_DEFAULTS[s.id]);
    this.byId = new Map(this.styles.map((s) => [s.id, s]));
    this.entries = [];
    this.outlineGeoCache = new WeakMap();
    this.mapVariants = new Map(); // `${styleId}|${texture.uuid}` → textured surface material
    this.current = null;

    EventBus.on(Events.STYLE_REQUEST, ({ id }) => this.setStyle(id));
  }

  /**
   * Make a mesh follow the active style.
   * @param {Mesh|InstancedMesh} mesh
   * @param {{ outline?: boolean, ground?: boolean, wall?: boolean, map?: import('three').Texture|null }} opts
   *   `wall`: use the style's quieter wall material, if it has one.
   *   `map`: base-colour texture (e.g. a glTF character). Without it, vertex colour is used.
   */
  register(mesh, { outline = true, ground = false, wall = false, map = null } = {}) {
    const entry = { mesh, ground, wall, map, outlineMesh: null };
    if (outline) entry.outlineMesh = this.#createOutlineMesh(mesh);
    this.entries.push(entry);
    if (this.current) this.#apply(entry, this.current);
    return entry;
  }

  setStyle(id) {
    const style = this.byId.get(id) ?? this.styles[0];
    this.current = style;
    for (const entry of this.entries) this.#apply(entry, style);
    this.scene.background = style.background;
    this.post.setMaterial(style.post);
    GameState.styleId = style.id;
    try {
      localStorage.setItem(STYLE.STORAGE_KEY, style.id);
    } catch {
      /* storage unavailable (private mode) — fine */
    }
    EventBus.emit(Events.STYLE_CHANGED, { id: style.id, style });
  }

  savedStyleId() {
    try {
      return localStorage.getItem(STYLE.STORAGE_KEY) || STYLE.DEFAULT;
    } catch {
      return STYLE.DEFAULT;
    }
  }

  /**
   * Compile every style's shader programs up front so the first switch to a style
   * doesn't stall for a frame while the driver compiles.
   */
  precompileAll() {
    const keep = this.current?.id;
    for (const style of this.styles) {
      for (const entry of this.entries) this.#apply(entry, style);
      // Post styles render into a linear offscreen target, which is a different shader
      // variant than drawing to the sRGB canvas, so compile against the real target.
      this.post.setMaterial(style.post);
      this.renderer.setRenderTarget(style.post ? this.post.target : null);
      this.renderer.compile(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      if (style.post) this.post.compile(style.post);
    }
    if (keep) this.setStyle(keep);
  }

  #apply(entry, style) {
    entry.mesh.material = entry.ground
      ? style.ground
      : (entry.wall && style.wall) || this.#surfaceFor(style, entry.map);
    if (entry.outlineMesh) {
      entry.outlineMesh.visible = !!style.outline;
      if (style.outline) entry.outlineMesh.material = style.outline;
    }
  }

  // One cached textured variant per (style, texture); created lazily, compiled by precompileAll.
  #surfaceFor(style, map) {
    if (!map) return style.surface;
    const key = `${style.id}|${map.uuid}`;
    let mat = this.mapVariants.get(key);
    if (!mat) {
      mat = createMapVariant(style.surface, map);
      this.mapVariants.set(key, mat);
    }
    return mat;
  }

  #createOutlineMesh(mesh) {
    const geo = this.#outlineGeometry(mesh.geometry);
    let hull;
    if (mesh.isSkinnedMesh) {
      // Same skeleton + bind matrix as the source, so the hull deforms with the animation.
      hull = new SkinnedMesh(geo);
      hull.bindMode = mesh.bindMode;
      hull.bind(mesh.skeleton, mesh.bindMatrix);
    } else if (mesh.isInstancedMesh) {
      hull = new InstancedMesh(geo, undefined, mesh.count);
      hull.instanceMatrix = mesh.instanceMatrix; // share the buffer: zero extra upload
      hull.count = mesh.count;
      hull.computeBoundingSphere();
    } else {
      hull = new Mesh(geo);
    }
    hull.name = `${mesh.name || 'mesh'}:outline`;
    hull.frustumCulled = mesh.frustumCulled;
    hull.visible = false;
    mesh.add(hull); // child with identity transform → follows the mesh (and its animation)
    return hull;
  }

  // Inverted hulls need smooth, welded normals or the outline splits at hard edges.
  #outlineGeometry(src) {
    const cached = this.outlineGeoCache.get(src);
    if (cached) return cached;
    const g = new BufferGeometry();
    g.setAttribute('position', src.getAttribute('position').clone());
    // Skinned: keep joints/weights so the hull can follow the skeleton. Welding still works,
    // because the copies at UV seams carry identical skin data.
    for (const name of ['skinIndex', 'skinWeight']) {
      const a = src.getAttribute(name);
      if (a) g.setAttribute(name, a.clone());
    }
    if (src.index) g.setIndex(src.index.clone());
    const welded = mergeVertices(g, 1e-4);
    welded.computeVertexNormals();
    g.dispose();
    this.outlineGeoCache.set(src, welded);
    return welded;
  }

  dispose() {
    this.styles.forEach((s) => s.dispose());
    this.mapVariants.forEach((m) => m.dispose());
    this.mapVariants.clear();
  }
}
