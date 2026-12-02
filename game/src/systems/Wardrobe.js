import { Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Quaternion, Scene, Vector3 } from 'three';
import { HOUSE, WARDROBE } from '../core/Constants.js';
import { EventBus, Events } from '../core/EventBus.js';
import { GameState } from '../core/GameState.js';
import { worldToFt } from '../level/geometry.js';

const CHAR_LAYER = 1;
const LABELS = { suit: 'Suit', casual: 'Casual', none: 'Underwear' };
const _v = new Vector3();
const _q = new Quaternion();
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * The master-bedroom closet: standing in front of it offers "Change outfit". Opening it dims
 * the scene and lifts the character into a close, framed view (a second render pass with its
 * own camera, eased from the exact game camera), with outfit cards on the side. Picking a card
 * previews it; Confirm keeps it, Cancel restores the old one; either way the camera eases back
 * down into the game view, so the character lands exactly where he was standing.
 */
export class Wardrobe {
  constructor({ renderer, rig, player }) {
    this.renderer = renderer;
    this.rig = rig;
    this.player = player;
    this.state = 'closed'; // closed | opening | open | closing
    this.t = 0;
    this.stage = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.stage.layers.set(CHAR_LAYER);
    rig.camera.layers.enable(CHAR_LAYER);
    // Full-screen dimmer drawn between the scene and the character.
    this.dimMat = new MeshBasicMaterial({ color: 0x07060c, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    this.dimScene = new Scene();
    this.dimScene.add(new Mesh(new PlaneGeometry(2, 2), this.dimMat));
    this.dimCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.from = { pos: new Vector3(), quat: new Quaternion(), l: 0, r: 0, t: 0, b: 0 };
    this.to = { pos: new Vector3(), quat: new Quaternion(), l: 0, r: 0, t: 0, b: 0 };
    this.#buildUi();
    window.addEventListener('keydown', (e) => this.#onKey(e));
  }

  get busy() {
    return this.state !== 'closed';
  }

  /** Put the character (and its outline hulls) on its own layer, so it can be drawn separately. */
  #tagCharacter() {
    if (this.tagged || !this.player.model) return;
    this.player.model.traverse((o) => o.layers.set(CHAR_LAYER));
    this.tagged = true;
  }

  #nearCloset() {
    const p = worldToFt(this.player.position.x, this.player.position.z, HOUSE);
    const z = WARDROBE.ZONE_FT;
    return p.x >= z.x0 && p.x <= z.x1 && p.z >= z.z0 && p.z <= z.z1;
  }

  open() {
    if (this.state !== 'closed' || !this.player.outfits) return;
    this.#tagCharacter();
    this.player.path.length = 0;
    GameState.player.moving = false;
    GameState.ui = { ...(GameState.ui ?? {}), modal: true };
    this.restoreOutfit = this.player.outfits.current ?? null;
    this.restoreHeading = this.player.heading;
    this.player.preview.mode = 'idle';
    this.#captureFrom();
    this.#computeStage();
    this.#fillCards();
    this.state = 'opening';
    this.t = 0;
    document.body.classList.add('wardrobe-open');
    this.prompt.hidden = true;
  }

  close(confirm) {
    if (this.state !== 'open') return;
    if (!confirm) this.#select(this.restoreOutfit);
    this.panel.classList.remove('show');
    this.panel.inert = true;
    this.#captureFrom(); // the game camera may have drifted; land on where it is now
    this.state = 'closing';
  }

  #captureFrom() {
    const c = this.rig.camera;
    this.from.pos.copy(c.position);
    this.from.quat.copy(c.quaternion);
    Object.assign(this.from, { l: c.left / c.zoom, r: c.right / c.zoom, t: c.top / c.zoom, b: c.bottom / c.zoom });
  }

  /** The close-up: character facing the camera, filling most of the height, framed left of centre. */
  #computeStage() {
    const p = this.player.position;
    const yaw = this.rig.yaw; // keep the game's viewing direction so the move reads as a lift + zoom
    const pitch = WARDROBE.PITCH_DEG * (Math.PI / 180);
    const h = WARDROBE.CHAR_HEIGHT;
    const look = _v.set(p.x, p.y + h * 0.52, p.z);
    const dir = new Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw));
    this.to.pos.copy(look).addScaledVector(dir, 30);
    const tmp = new OrthographicCamera();
    tmp.position.copy(this.to.pos);
    tmp.lookAt(look);
    this.to.quat.copy(tmp.quaternion);
    const aspect = this.renderer.domElement.clientWidth / Math.max(1, this.renderer.domElement.clientHeight);
    const halfH = (h * 0.5) / WARDROBE.FILL;
    const halfW = halfH * aspect;
    const shift = aspect > 1 ? halfW * WARDROBE.SHIFT_X : 0; // character sits left; cards on the right
    Object.assign(this.to, { l: -halfW + shift, r: halfW + shift, t: halfH + halfH * 0.08, b: -halfH + halfH * 0.08 });
    this.faceYaw = yaw; // model faces +Z, so heading = camera yaw faces the camera
  }

  #applyStage(k) {
    const s = this.stage;
    const f = this.from;
    const t = this.to;
    s.position.lerpVectors(f.pos, t.pos, k);
    s.quaternion.slerpQuaternions(f.quat, _q.copy(t.quat), k);
    s.left = f.l + (t.l - f.l) * k;
    s.right = f.r + (t.r - f.r) * k;
    s.top = f.t + (t.t - f.t) * k;
    s.bottom = f.b + (t.b - f.b) * k;
    // Ease the near clip from the game's (which may cut walls between camera and character) to a
    // close one, so the character is never clipped as the camera comes in.
    s.near = this.rig.camera.near + (1 - this.rig.camera.near) * k;
    s.far = this.rig.camera.far;
    s.updateProjectionMatrix();
    s.updateMatrixWorld();
  }

  update(dt) {
    // Prompt: only when standing at the closet and nothing else is going on.
    const near = this.state === 'closed' && this.player.model && !GameState.player.moving && this.#nearCloset();
    this.prompt.hidden = !near;
    if (near) {
      const p = this.player.position;
      _v.set(p.x, p.y + WARDROBE.CHAR_HEIGHT * 1.12, p.z).project(this.rig.camera);
      const el = this.renderer.domElement;
      this.prompt.style.left = `${(_v.x * 0.5 + 0.5) * el.clientWidth}px`;
      this.prompt.style.top = `${(-_v.y * 0.5 + 0.5) * el.clientHeight}px`;
    }
    if (this.state === 'closed') return;
    const dur = this.state === 'closing' ? WARDROBE.CLOSE_SECONDS : WARDROBE.OPEN_SECONDS;
    if (this.state === 'opening') {
      this.t = Math.min(1, this.t + dt / dur);
      if (this.t >= 1) {
        this.state = 'open';
        this.panel.classList.add('show');
        this.panel.inert = false;
        this.cards[0]?.focus?.({ preventScroll: true });
      }
    } else if (this.state === 'closing') {
      this.t = Math.max(0, this.t - dt / dur);
      if (this.t <= 0) this.#finish();
    }
    const k = ease(this.t);
    // Turn to face the camera on the way up, back to the old heading on the way down.
    const d = Math.atan2(Math.sin(this.faceYaw - this.restoreHeading), Math.cos(this.faceYaw - this.restoreHeading));
    this.player.heading = this.restoreHeading + d * k;
    this.player.targetHeading = this.player.heading;
    this.player.root.rotation.y = this.player.heading;
    this.dimMat.opacity = WARDROBE.DIM * k;
    this.#applyStage(k);
  }

  #finish() {
    this.state = 'closed';
    document.body.classList.remove('wardrobe-open');
    this.player.preview.mode = 'auto';
    GameState.ui = { ...(GameState.ui ?? {}), modal: false };
  }

  /** Called after the scene has been rendered: dimmer + character on top while the wardrobe is up. */
  render() {
    const cam = this.rig.camera;
    if (this.state === 'closed') {
      cam.layers.enable(CHAR_LAYER);
      return false;
    }
    const r = this.renderer;
    const auto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(null);
    r.render(this.dimScene, this.dimCam);
    r.clearDepth();
    const scene = this.player.root.parent;
    const bg = scene.background; // the background would paint over the dimmed scene
    scene.background = null;
    r.render(scene, this.stage);
    scene.background = bg;
    r.autoClear = auto;
    return true;
  }

  /** Before the scene pass: hide the character from the game camera while it's drawn on top. */
  beforeScene() {
    const cam = this.rig.camera;
    if (this.state === 'closed') cam.layers.enable(CHAR_LAYER);
    else cam.layers.disable(CHAR_LAYER);
  }

  #select(name) {
    this.player.outfits.setOutfit(name);
    this.selected = name;
    this.cards?.forEach((b) => b.classList.toggle('active', (b.dataset.outfit || null) === (name ?? null)));
  }

  #fillCards() {
    const list = this.panel.querySelector('.wardrobe-list');
    list.textContent = '';
    const names = [...this.player.outfits.names, null];
    this.cards = names.map((n) => {
      const b = document.createElement('button');
      b.className = 'wardrobe-card';
      b.dataset.outfit = n ?? '';
      b.textContent = LABELS[n ?? 'none'] ?? n;
      b.addEventListener('click', () => this.#select(n));
      list.appendChild(b);
      return b;
    });
    this.#select(this.player.outfits.current ?? null);
  }

  #onKey(e) {
    if (e.target instanceof HTMLInputElement) return;
    if (this.state === 'closed') {
      if (e.code === 'Enter' && !this.prompt.hidden) { e.preventDefault(); this.open(); }
      return;
    }
    if (this.state !== 'open') return;
    if (e.code === 'Escape') { e.preventDefault(); this.close(false); }
    else if (e.code === 'Enter') { e.preventDefault(); this.close(true); }
    else if (e.code === 'ArrowDown' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowLeft') {
      e.preventDefault();
      const names = this.cards.map((b) => b.dataset.outfit || null);
      const step = e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1;
      const i = names.indexOf(this.selected ?? null);
      this.#select(names[(i + step + names.length) % names.length]);
    }
  }

  #buildUi() {
    this.prompt = document.createElement('button');
    this.prompt.className = 'wardrobe-prompt';
    this.prompt.innerHTML = 'Change outfit <kbd>Enter</kbd>';
    this.prompt.hidden = true;
    this.prompt.addEventListener('click', () => this.open());
    document.body.appendChild(this.prompt);

    this.panel = document.createElement('div');
    this.panel.className = 'wardrobe-panel';
    this.panel.inert = true; // not focusable or announced until it's open
    this.panel.innerHTML =
      '<div class="wardrobe-title">Wardrobe</div><div class="wardrobe-list"></div>' +
      '<div class="wardrobe-actions"><button class="wardrobe-cancel">Cancel <kbd>Esc</kbd></button>' +
      '<button class="wardrobe-confirm">Confirm <kbd>Enter</kbd></button></div>';
    this.panel.querySelector('.wardrobe-confirm').addEventListener('click', () => this.close(true));
    this.panel.querySelector('.wardrobe-cancel').addEventListener('click', () => this.close(false));
    // Clicks on the panel must not reach the game (walking).
    for (const ev of ['pointerdown', 'pointerup', 'click']) this.panel.addEventListener(ev, (e) => e.stopPropagation());
    document.body.appendChild(this.panel);
    EventBus.on(Events.PLAYER_MODEL, ({ status }) => status === 'ready' && this.#tagCharacter());
  }
}
