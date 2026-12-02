import { MathUtils, Vector3 } from 'three';
import { CAMERA } from '../core/Constants.js';

const D2R = MathUtils.DEG2RAD;
// Behind the chair, over the shoulder: steep enough that his head sits below the screen.
const BEHIND_PITCH_DEG = 32;
// Lags shape the move: the intro scales out behind the chair first, then orbits round; the exit
// orbits back behind first, then pushes in.
const INTRO = { HOLD: 0.45, FLY: 3.6, ZOOM_OUT: 1.55, READY_TIMEOUT: 6, PAN_LAG: 2.0, ANGLE_LAG: 1.9 };
const EXIT = { FLY: 2.6, PAN_LAG: 0.5, ANGLE_LAG: 0.5 };
// Things nearer the camera than this (world units in front of the glass) are clipped while framed
// on the screen: the back wall stub, porch, yard trees. The character and chair stay in.
const CLIP_AHEAD = 1.2;
const _p = [new Vector3(), new Vector3(), new Vector3()];
const _q = new Vector3();

/**
 * The way in and out of the game through the desk monitor.
 *
 * Way in: the portfolio page you came from (an iframe of the same page) fills the screen. The
 * camera starts behind the seated character, framed on the monitor glass, then orbits round and
 * pulls back to the overhead view. All the while the page is pinned onto the glass — each frame
 * the glass's three corners are projected to the screen and the page gets the matching 2D affine
 * transform (exact, because the camera is orthographic) — and it fades out as the screen turns
 * away from the camera.
 *
 * Way out: sitting at the desk, click the screen. The camera orbits back behind the chair, the
 * page fades in on the glass as it turns toward you, then grows to fill the window and the
 * browser goes to that page.
 */
export class ScreenPortal {
  /**
   * @param {object} o
   * @param {import('./CameraRig.js').CameraRig} o.rig
   * @param {import('../level/Desk.js').Desk} o.desk
   * @param {import('../gameplay/Player.js').Player} o.player
   * @param {string|null} o.entry same-origin path of the page to show and return to (null: none)
   * @param {() => boolean} o.isReady true once the character model is in
   */
  constructor({ rig, desk, player, entry, isReady }) {
    this.rig = rig;
    this.desk = desk;
    this.player = player;
    this.entry = entry;
    this.isReady = isReady;
    this.state = 'idle'; // idle | hold | in | exitFly | leaving
    this.t = 0;
    this.loaded = false;
    this.#buildDom();
  }

  get busy() {
    return this.state !== 'idle';
  }

  #buildDom() {
    const el = document.createElement('div');
    el.className = 'screen-portal';
    el.hidden = true;
    document.body.appendChild(el);
    this.el = el;

    const hint = document.createElement('button');
    hint.className = 'panel desk-hint';
    hint.type = 'button';
    hint.textContent = 'Click the screen to go back to the portfolio';
    hint.hidden = true;
    hint.addEventListener('click', () => this.exit());
    document.body.appendChild(hint);
    this.hint = hint;
  }

  /** The page itself, or a stand-in card when there's no page to show (local dev). */
  #fill() {
    this.el.replaceChildren();
    this.loaded = false;
    if (this.entry) {
      const f = document.createElement('iframe');
      f.src = this.entry;
      f.title = 'Portfolio';
      f.tabIndex = -1;
      f.setAttribute('aria-hidden', 'true');
      f.addEventListener('load', () => (this.loaded = true), { once: true });
      this.el.appendChild(f);
    } else {
      const card = document.createElement('div');
      card.className = 'screen-portal-card';
      card.innerHTML = '<b>The Groves</b><span>My life, but in Sim form.</span>';
      this.el.appendChild(card);
      this.loaded = true;
    }
  }

  /** Start the way in. Call once at start-up, with the character already seated. */
  intro() {
    this.#fill();
    this.el.hidden = false;
    this.el.style.opacity = '1';
    this.#setTransform([1, 0, 0, 1, 0, 0]);
    this.state = 'hold';
    this.t = 0;
  }

  /** Start the way out (only while seated). */
  exit() {
    if (this.state !== 'idle' || !this.player.seated || !this.entry) return;
    this.#fill();
    this.el.hidden = false;
    this.el.style.opacity = '0';
    this.rig.flyTo(this.#behindView(), EXIT.FLY, { panLag: EXIT.PAN_LAG, angleLag: EXIT.ANGLE_LAG });
    this.state = 'exitFly';
    this.t = 0;
  }

  /** Behind the seated character, framed so the monitor glass covers the window. */
  #behindView() {
    const yaw = this.player.sit.seat ? this.player.sit.seat.heading + Math.PI : this.rig.yaw;
    const pitch = BEHIND_PITCH_DEG * D2R;
    const [tl, tr, bl] = this.desk.screenCorners(_p);
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const up = new Vector3(-Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch), -Math.sin(pitch) * Math.cos(yaw));
    const br = _q.copy(tr).add(bl).sub(tl);
    const span = (axis) => {
      const d = [tl, tr, bl, br].map((v) => v.dot(axis));
      return Math.max(...d) - Math.min(...d);
    };
    const centre = new Vector3().addVectors(tr, bl).multiplyScalar(0.5);
    const view = this.rig.viewCovering(centre, span(right), span(up), { yaw, pitch });
    // Distance from the camera to the glass along the view line, then clip just in front of it.
    const toGlass = CAMERA.DISTANCE - centre.y / Math.sin(pitch);
    view.near = Math.max(CAMERA.NEAR, toGlass - CLIP_AHEAD);
    return view;
  }

  /** How squarely the glass faces the camera: 1 head-on, 0 edge-on, < 0 from behind. */
  #facing() {
    const n = this.desk.screenNormal;
    const { yaw, pitch } = this.rig;
    return n.x * Math.sin(yaw) * Math.cos(pitch) + n.z * Math.cos(yaw) * Math.cos(pitch);
  }

  /** CSS affine transform taking the full-window page onto the monitor glass. */
  #glassMatrix() {
    const { width: W, height: H } = this.rig.viewport;
    const cam = this.rig.camera;
    const px = (v) => {
      v.project(cam);
      return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
    };
    const [tl, tr, bl] = this.desk.screenCorners(_p).map(px);
    return [(tr[0] - tl[0]) / W, (tr[1] - tl[1]) / W, (bl[0] - tl[0]) / H, (bl[1] - tl[1]) / H, tl[0], tl[1]];
  }

  #setTransform(m) {
    const { width: W, height: H } = this.rig.viewport;
    this.el.style.width = `${W}px`;
    this.el.style.height = `${H}px`;
    this.el.style.transform = `matrix(${m.map((n) => n.toFixed(5)).join(',')})`;
  }

  /** w = 0: full window; w = 1: on the glass. */
  #blend(w) {
    const g = this.#glassMatrix();
    const id = [1, 0, 0, 1, 0, 0];
    this.#setTransform(g.map((v, i) => id[i] + (v - id[i]) * w));
  }

  update(dt) {
    this.t += dt;
    const p = this.player.position;
    switch (this.state) {
      case 'hold': {
        this.#setTransform([1, 0, 0, 1, 0, 0]);
        const ready = this.isReady() && (this.loaded || this.t > INTRO.READY_TIMEOUT);
        if (ready && this.t > INTRO.HOLD) {
          this.rig.jumpTo(this.#behindView());
          this.rig.flyTo(
            { yaw: CAMERA.YAW_DEG * D2R, pitch: CAMERA.PITCH_DEG * D2R, zoom: INTRO.ZOOM_OUT, near: CAMERA.NEAR, x: p.x, z: p.z },
            INTRO.FLY,
            { panLag: INTRO.PAN_LAG, angleLag: INTRO.ANGLE_LAG },
          );
          this.state = 'in';
        }
        break;
      }
      case 'in': {
        // On the glass almost at once; it fades as the screen turns away during the orbit.
        this.#blend(MathUtils.smoothstep(this.rig.flightT, 0, 0.3));
        this.el.style.opacity = String(MathUtils.smoothstep(this.#facing(), 0.2, 0.6));
        if (!this.rig.busy) {
          this.el.hidden = true;
          this.el.replaceChildren(); // let the page go
          this.state = 'idle';
        }
        break;
      }
      case 'exitFly': {
        // Fades in as the screen turns toward the camera, then grows to fill the window.
        this.#blend(1 - MathUtils.smoothstep(this.rig.flightT, 0.72, 1));
        this.el.style.opacity = String(MathUtils.smoothstep(this.#facing(), 0.2, 0.6));
        if (!this.rig.busy) {
          this.#setTransform([1, 0, 0, 1, 0, 0]);
          this.el.style.opacity = '1';
          this.state = 'leaving';
          window.location.assign(this.entry);
        }
        break;
      }
      default:
        break;
    }
    this.hint.hidden = !(this.state === 'idle' && this.entry && this.player.seated);
  }
}
