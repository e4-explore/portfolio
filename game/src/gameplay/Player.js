import {
  AnimationMixer,
  Box3,
  CapsuleGeometry,
  CircleGeometry,
  DataTexture,
  Group,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  RedFormat,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import { HOUSE, PLAYER, WORLD } from '../core/Constants.js';
import { EventBus, Events } from '../core/EventBus.js';
import { GameState } from '../core/GameState.js';
import { ftToWorld, paint, worldToFt } from '../level/geometry.js';
import { floorTopFt } from '../level/HouseData.js';
import { PoseAdjust } from './PoseAdjust.js';
import { BodyHider } from './Outfits.js';

const _v = new Vector3();
const TWOS_STEP = 1 / 12; // "animating on twos" at 24 fps = 12 poses / second

/**
 * The player character: a rigged glTF (body + outfit SkinnedMeshes, Idle/Walk clips)
 * driven by an AnimationMixer, with click-to-move pathing on the NavGrid (plan feet), turning, a blob shadow and a
 * click marker. If the model fails to load, it falls back to the primitive humanoid
 * (7 meshes + procedural limb swing).
 */
export class Player {
  constructor({ scene, styles, nav, loadAssets = null, onModelReady = null }) {
    this.scene = scene;
    this.nav = nav;
    this.styles = styles;
    this.onModelReady = onModelReady;
    this.root = new Group();
    this.root.name = 'player';
    this.body = new Group(); // bobs while walking
    this.root.add(this.body);
    this.path = [];
    this.phase = 0;
    this.heading = Math.PI / 4;
    this.poseClock = 0;
    this.poseTime = 0;
    this.disposables = [];
    this.mixer = null;
    this.pose = null; // PoseAdjust layer, once the model is in
    // Animation-panel preview: 'auto' follows movement; 'idle' / 'walk' force a clip in place.
    this.preview = { mode: 'auto', paused: false, scrub: 0, playback: 1, cycleSecs: 3 };
    // Sitting: w eases toward target; while seated the root slides between the spot he stood on
    // (`from`) and the seat. `pending` is a seat he's walking to.
    this.sit = { w: 0, target: 0, seat: null, from: new Vector3(), pending: null };
    this.hipDrop = 0; // world units the body lowers when seated (hip to knee, measured at load)

    if (loadAssets) {
      EventBus.emit(Events.PLAYER_MODEL, { status: 'loading' });
      this.#loadModel(loadAssets).then(
        () => EventBus.emit(Events.PLAYER_MODEL, { status: 'ready' }),
        (err) => {
          console.warn('[Player] character model failed to load; using the primitive fallback.', err);
          EventBus.emit(Events.PLAYER_MODEL, { status: 'fallback', detail: err?.message ?? String(err) });
          this.#buildBody();
        },
      );
    } else {
      this.#buildBody();
    }
    this.#buildShadow();
    this.#buildMarker();

    ftToWorld(PLAYER.START_FT.x, PLAYER.START_FT.z, HOUSE, this.root.position);
    this.root.position.y = this.#floorY(this.root.position.x, this.root.position.z);
    this.heading = Math.PI / 4; // face the camera
    this.#syncState();
    scene.add(this.root);

    EventBus.on(Events.INPUT_CLICK_GROUND, ({ x, z }) => this.moveToWorld(x, z));
    EventBus.on(Events.PLAYER_PART_TOGGLE, ({ part }) => this.togglePart(part));
  }

  #part(geo, color, parent, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1 } = {}) {
    const mesh = new Mesh(paint(geo, color));
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    this.disposables.push(geo);
    this.styles.register(mesh, { outline: true });
    return mesh;
  }

  #pivot(parent, x, y, z = 0) {
    const g = new Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  #buildBody() {
    const C = PLAYER.COLORS;
    const b = this.body;
    this.#part(new CapsuleGeometry(0.17, 0.26, 6, 12), C.shirt, b, { y: 0.78, sz: 0.75 });
    this.#part(new SphereGeometry(0.16, 16, 12), C.skin, b, { y: 1.18 });
    // Hair: a slightly bigger sphere pushed back/up reads as a hair mass and shows facing.
    this.#part(new SphereGeometry(0.165, 16, 12), C.hair, b, { y: 1.235, z: -0.035, sx: 1.04, sy: 0.82, sz: 1.04 });

    const armGeo = () => new CapsuleGeometry(0.055, 0.3, 4, 8).translate(0, -0.17, 0);
    const legGeo = () => new CapsuleGeometry(0.07, 0.32, 4, 8).translate(0, -0.2, 0);
    this.armL = this.#pivot(b, 0.235, 0.98);
    this.armR = this.#pivot(b, -0.235, 0.98);
    this.legL = this.#pivot(b, 0.09, 0.5);
    this.legR = this.#pivot(b, -0.09, 0.5);
    this.#part(armGeo(), C.skin, this.armL);
    this.#part(armGeo(), C.skin, this.armR);
    this.#part(legGeo(), C.pants, this.legL);
    this.#part(legGeo(), C.pants, this.legR);
  }

  async #loadModel(loadAssets) {
    const M = PLAYER.MODEL;
    const assets = await loadAssets();
    // VITE_CHARACTER_URL lets a build point at another copy (the Artifact build uses a
    // self-contained .json glTF, because artifacts don't serve .glb files).
    const url = import.meta.env.VITE_CHARACTER_URL || M.URL;
    const gltf = await assets.loadModel(`${import.meta.env.BASE_URL}${url}`);
    const model = gltf.scene;

    // Scale to HEIGHT_TILES from the character's fixed authored height, not its bounding box:
    // swapping hair or outfits changes the box, and must never change his size.
    // The glTF is authored facing +Z, which is what heading expects.
    const height = M.HEIGHT_M ?? new Box3().setFromObject(model).getSize(_v).y;
    this.modelScale = (M.HEIGHT_TILES * WORLD.TILE_SIZE) / height;
    model.scale.setScalar(this.modelScale);
    model.position.y = (M.FOOT_LIFT_M ?? 0) * this.modelScale;

    // Collect first: register() adds an outline hull as a child, which traverse would visit.
    const meshes = [];
    model.traverse((o) => o.isMesh && meshes.push(o));
    meshes.forEach((o) => {
      const map = o.material.map ?? null; // keep the albedo; the glTF material itself is replaced
      o.material.dispose();
      this.styles.register(o, { outline: true, map });
      this.disposables.push(o.geometry);
      if (map) this.disposables.push(map);
    });
    this.body.add(model);
    this.model = model;
    // Outfits: drop the body triangles each worn garment covers (the base itself never changes).
    this.outfits = new BodyHider(model);
    this.outfits.setOutfit(M.OUTFIT); // garments ship in the model; one outfit is worn at a time

    const clip = (name) => {
      const c = gltf.animations.find((a) => a.name === name);
      if (!c) throw new Error(`clip "${name}" missing from ${M.URL}`);
      return c;
    };
    this.mixer = new AnimationMixer(model);
    this.idleAction = this.mixer.clipAction(clip(M.IDLE_CLIP)).play();
    this.walkAction = this.mixer.clipAction(clip(M.WALK_CLIP)).play();
    this.walkAction.setEffectiveWeight(0);
    // Feet keep pace with the ground: rate = actual speed / speed the clip was authored at.
    this.#syncWalkRate();
    this.pose = new PoseAdjust(model, clip(M.WALK_CLIP));
    // Seated, the thighs go level, so the hips drop by about the hip→knee height standing.
    model.updateMatrixWorld(true);
    const bones = {};
    model.traverse((o) => o.isBone && (bones[o.name] = o));
    if (bones.Hips && bones.LeftLeg) {
      this.hipDrop = bones.Hips.getWorldPosition(new Vector3()).y - bones.LeftLeg.getWorldPosition(new Vector3()).y;
    }
    this.onModelReady?.();
  }

  #buildShadow() {
    // Blob shadow: a radial-gradient decal. Far cheaper than a shadow map, and it reads
    // well in every style. Real shadow maps are a later decision per style.
    const N = 64;
    const data = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const d = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2);
        data[y * N + x] = Math.round(255 * MathUtils.clamp(1 - MathUtils.smoothstep(d, 0.35, 1), 0, 1));
      }
    }
    const tex = new DataTexture(data, N, N, RedFormat);
    tex.magFilter = tex.minFilter = LinearFilter;
    tex.needsUpdate = true;
    const geo = new CircleGeometry(0.34, 24).rotateX(-Math.PI / 2);
    const mat = new MeshBasicMaterial({ color: 0x1b1530, alphaMap: tex, transparent: true, opacity: 0.4, depthWrite: false });
    this.shadow = new Mesh(geo, mat);
    this.shadow.position.y = 0.005;
    this.shadow.renderOrder = 1;
    this.root.add(this.shadow);
    this.disposables.push(geo, mat, tex);
  }

  #buildMarker() {
    const geo = new RingGeometry(0.28, 0.38, 32).rotateX(-Math.PI / 2);
    this.markerMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
    this.marker = new Mesh(geo, this.markerMat);
    this.marker.position.y = 0.01;
    this.marker.visible = false;
    this.marker.renderOrder = 1;
    this.scene.add(this.marker);
    this.disposables.push(geo, this.markerMat);
  }

  /**
   * Show/hide a swappable part (hair, beard; later outfits). Parts are separate skinned meshes on the
   * shared skeleton, named `<Part>_<Variant>` (e.g. Hair_Current); the bald, shaven body never changes.
   */
  togglePart(part) {
    if (!this.model) return;
    if (part === 'outfit') return void this.outfits?.cycle(); // suit → casual → none → …
    const prefix = part[0].toUpperCase() + part.slice(1) + '_';
    this.model.traverse((o) => {
      // The outline hull is a child, so hiding the part hides its outline too; never flip the hull itself.
      if (o.isSkinnedMesh && o.name.startsWith(prefix) && !o.name.endsWith(':outline')) o.visible = !o.visible;
    });
  }

  #syncWalkRate() {
    const M = PLAYER.MODEL;
    this.walkAction.timeScale = (PLAYER.SPEED * WORLD.TILE_SIZE) / (M.WALK_CLIP_MPS * this.modelScale);
  }

  /** Ground speed in tiles/s; the Walk clip's rate follows so the feet don't slide. */
  setMoveSpeed(tilesPerSec) {
    PLAYER.SPEED = tilesPerSec;
    if (this.walkAction) this.#syncWalkRate();
  }

  get position() {
    return this.root.position;
  }

  /** Seated (or settling into the seat). */
  get seated() {
    return this.sit.target === 1 && this.sit.w > 0.9;
  }

  /** Sit straight down at a seat {x, z, heading} (world), e.g. at start-up. */
  sitNow(seat) {
    const s = this.sit;
    // Where he'll stand up to: the seat's own stand spot (or beside the chair), snapped to walkable.
    const p = seat.stand ? worldToFt(seat.stand.x, seat.stand.z, HOUSE) : worldToFt(seat.x, seat.z, HOUSE);
    const stand = this.nav.nearestFree(p.x, p.z) ?? p;
    ftToWorld(stand.x, stand.z, HOUSE, s.from);
    s.seat = seat;
    s.pending = null;
    s.w = s.target = 1;
    this.path = [];
    this.root.position.x = seat.x;
    this.root.position.z = seat.z;
    this.heading = this.targetHeading = seat.heading;
    this.root.rotation.y = this.heading;
    this.#syncState();
  }

  /** Walk to a seat and sit down. */
  sitAt(seat) {
    if (this.sit.target === 1) return;
    this.moveToWorld(seat.x, seat.z);
    this.sit.pending = seat;
    if (!this.path.length) this.#beginSit();
  }

  #beginSit() {
    const s = this.sit;
    s.seat = s.pending;
    s.pending = null;
    s.from.copy(this.root.position);
    s.target = 1;
    this.targetHeading = s.seat.heading;
    this.marker.visible = false;
  }

  moveToWorld(wx, wz) {
    if (GameState.ui?.modal) return; // e.g. the wardrobe is open
    this.sit.pending = null;
    if (this.sit.target === 1 || this.sit.w > 0.01) this.sit.target = 0; // stand up first
    // Clicking a wall, tree or post walks to the nearest free spot next to it.
    const clicked = worldToFt(wx, wz, HOUSE);
    const goal = this.nav.nearestFree(clicked.x, clicked.z);
    const start = worldToFt(this.root.position.x, this.root.position.z, HOUSE);
    const path = goal && this.nav.findPath(start, goal);
    const at = goal ?? clicked;
    ftToWorld(at.x, at.z, HOUSE, this.marker.position);
    this.marker.position.y = this.#floorY(this.marker.position.x, this.marker.position.z) + 0.04;
    this.marker.visible = true;
    this.markerFlash = 0;
    if (!path) {
      this.markerMat.color.set(0xff4d4d); // blocked / unreachable
      this.markerFlash = 0.6;
      return;
    }
    this.markerMat.color.set(0xffffff);
    this.path = path.map((p) => ftToWorld(p.x, p.z, HOUSE, new Vector3()));
    if (this.path.length && this.path[this.path.length - 1].distanceTo(this.root.position) < 0.05) {
      this.path = [];
      this.marker.visible = false; // clicked where we're standing
    }
    GameState.player.moving = this.path.length > 0;
    EventBus.emit(Events.PLAYER_PATH, { path: this.path.map((v) => ({ x: v.x, z: v.z })) });
  }

  /** World height of the floor surface under a world point (rooms sit a little above the lawn). */
  #floorY(x, z) {
    const p = worldToFt(x, z, HOUSE);
    return floorTopFt(p.x, p.z) * HOUSE.FT;
  }

  #syncState() {
    GameState.player.position.x = this.root.position.x;
    GameState.player.position.z = this.root.position.z;
  }

  update(dt, time, animateOnTwos) {
    const s = this.sit;
    s.w = Math.abs(s.w - s.target) < 0.002 ? s.target : MathUtils.damp(s.w, s.target, PLAYER.SIT_RATE, dt);
    const k = MathUtils.smoothstep(s.w, 0, 1);
    if (this.model) this.body.position.y = -this.hipDrop * k;
    this.#move(dt);
    this.#animate(dt, time, animateOnTwos);
    this.marker.scale.setScalar(1 + Math.sin(time * 6) * 0.06);
    if (this.markerFlash > 0) {
      this.markerFlash -= dt;
      if (this.markerFlash <= 0) this.marker.visible = false;
    }
  }

  #move(dt) {
    const pos = this.root.position;
    const s = this.sit;
    // Sitting down / standing up: slide between the standing spot and the seat, and hold the
    // walk until he's mostly up.
    if (s.seat && s.w > 0.001) {
      const k = MathUtils.smoothstep(s.w, 0, 1);
      pos.x = s.from.x + (s.seat.x - s.from.x) * k;
      pos.z = s.from.z + (s.seat.z - s.from.z) * k;
      if (s.target === 1) this.targetHeading = s.seat.heading;
    }
    let budget = s.w > 0.25 ? 0 : PLAYER.SPEED * WORLD.TILE_SIZE * dt;
    while (budget > 0 && this.path.length) {
      const next = this.path[0];
      _v.subVectors(next, pos).setY(0);
      const dist = _v.length();
      if (dist > 1e-4) this.targetHeading = Math.atan2(_v.x, _v.z);
      if (dist <= budget) {
        pos.x = next.x; // y follows the floor below
        pos.z = next.z;
        budget -= dist;
        this.path.shift();
        this.phase += dist;
      } else {
        pos.addScaledVector(_v, budget / dist);
        this.phase += budget;
        budget = 0;
      }
    }
    // Stand on the floor under him; ease over steps (lawn → stoop → foyer) instead of popping.
    const floor = this.#floorY(pos.x, pos.z);
    pos.y = Math.abs(floor - pos.y) < 1e-4 ? floor : pos.y + (floor - pos.y) * Math.min(1, dt * 14);
    this.#syncState();
    const wasMoving = GameState.player.moving;
    GameState.player.moving = this.path.length > 0 && s.w <= 0.25;
    if (wasMoving && !this.path.length) {
      this.marker.visible = false;
      EventBus.emit(Events.PLAYER_ARRIVED, { position: { ...GameState.player.position } });
      if (s.pending) this.#beginSit();
    }
    if (this.targetHeading !== undefined) {
      // shortest-arc turn
      let d = this.targetHeading - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += d * Math.min(1, PLAYER.TURN_SPEED * dt);
    }
    this.root.rotation.y = this.heading;
  }

  #animate(dt, time, onTwos) {
    // On twos, poses only update 12×/s while movement stays smooth.
    this.poseClock += dt;
    if (onTwos && this.poseClock < TWOS_STEP) return;
    const step = onTwos ? this.poseClock : dt;
    this.poseClock = onTwos ? this.poseClock % TWOS_STEP : 0;
    this.poseTime += step;

    const moving = GameState.player.moving;
    const pv = this.preview;
    const cycling = pv.mode === 'cycle' && Math.floor(this.poseTime / pv.cycleSecs) % 2 === 0;
    const target = pv.mode === 'walk' || cycling ? 1 : pv.mode === 'idle' || pv.mode === 'cycle' ? 0 : moving ? 1 : 0;

    if (this.mixer) {
      // Crossfade by weight (both clips keep running, so walk resumes mid-stride cleanly).
      this.walkBlend = MathUtils.damp(this.walkBlend ?? 0, target, PLAYER.MODEL.BLEND_RATE, step);
      this.walkAction.setEffectiveWeight(this.walkBlend);
      this.idleAction.setEffectiveWeight(1 - this.walkBlend);
      if (pv.paused) {
        // Scrub: both clips to the same fraction of their cycle, then re-pose without advancing.
        for (const a of [this.idleAction, this.walkAction]) a.time = pv.scrub * a.getClip().duration;
        this.mixer.update(0);
      } else {
        this.mixer.update(step * pv.playback); // on twos: called 12×/s with the accumulated time
        pv.scrub = (this.walkBlend > 0.5 ? this.walkAction : this.idleAction).time /
          (this.walkBlend > 0.5 ? this.walkAction : this.idleAction).getClip().duration;
      }
      this.pose?.apply(this.walkBlend, MathUtils.smoothstep(this.sit.w, 0, 1));
      return;
    }
    if (!this.legL) return; // fallback body not built yet

    this.walkBlend = MathUtils.damp(this.walkBlend ?? 0, target, 10, step);
    const cycle = (this.phase / (PLAYER.SPEED * WORLD.TILE_SIZE)) * PLAYER.WALK_CYCLE_HZ * Math.PI * 2;
    const swing = Math.sin(cycle) * PLAYER.LIMB_SWING_RAD * this.walkBlend;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.8;
    this.armR.rotation.x = swing * 0.8;
    const breathe = Math.sin(this.poseTime * 2) * 0.008 * (1 - this.walkBlend);
    this.body.position.y = Math.abs(Math.cos(cycle)) * PLAYER.BOB_HEIGHT * this.walkBlend + breathe;
  }

  dispose() {
    this.mixer?.stopAllAction();
    this.disposables.forEach((d) => d.dispose());
  }
}
