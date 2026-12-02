import { MathUtils, Vector3 } from 'three';
import { CAMERA } from '../core/Constants.js';

const D2R = MathUtils.DEG2RAD;
const INTRO = { HOLD: 0.45, FLY: 2.8, FADE: 0.5, ZOOM_OUT: 1.55, READY_TIMEOUT: 6 };
const EXIT = { FADE: 0.3, FLY: 1.4 };
const _p = [new Vector3(), new Vector3(), new Vector3()];
const _q = new Vector3();

/**
 * The way in and out of the game through the desk monitor.
 *
 * Way in: the portfolio page you came from (an iframe of the same page) fills the screen. The
 * camera starts framed on the monitor glass and pulls back to the overhead view while the page
 * is pinned onto the glass — each frame the glass's three corners are projected to the screen
 * and the page gets the matching 2D affine transform (exact, because the camera is
 * orthographic). Then the page fades into the monitor.
 *
 * Way out: sitting at the desk, click the screen. The page fades back onto the glass, the camera
 * pushes in until it fills the screen, and the browser goes to that page.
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
    this.state = 'idle'; // idle | hold | in | fade | exitFade | exitFly | leaving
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
    this.state = 'exitFade';
    this.t = 0;
  }

  /** Default overhead angles, framed so the monitor glass covers the screen. */
  #closeView(yaw, pitch) {
    const [tl, tr, bl] = this.desk.screenCorners(_p);
    const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const up = new Vector3(-Math.sin(pitch) * Math.sin(yaw), Math.cos(pitch), -Math.sin(pitch) * Math.cos(yaw));
    const br = _q.copy(tr).add(bl).sub(tl);
    const span = (axis) => {
      const d = [tl, tr, bl, br].map((v) => v.dot(axis));
      return Math.max(...d) - Math.min(...d);
    };
    const centre = new Vector3().addVectors(tr, bl).multiplyScalar(0.5);
    return this.rig.viewCovering(centre, span(right), span(up), { yaw, pitch });
  }

  /** CSS affine transform taking the full-screen page onto the monitor glass. */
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
          const yaw = CAMERA.YAW_DEG * D2R;
          const pitch = CAMERA.PITCH_DEG * D2R;
          this.rig.jumpTo(this.#closeView(yaw, pitch));
          // Pan late so the monitor stays near the middle while the zoom does the work.
          this.rig.flyTo({ yaw, pitch, zoom: INTRO.ZOOM_OUT, x: p.x, z: p.z }, INTRO.FLY, { panLag: 2.2 });
          this.state = 'in';
        }
        break;
      }
      case 'in': {
        // Glued to the glass almost at once; the skew grows in as the camera pulls back.
        this.#blend(MathUtils.smoothstep(this.rig.flightT, 0, 0.35));
        if (!this.rig.busy) {
          this.state = 'fade';
          this.t = 0;
        }
        break;
      }
      case 'fade': {
        this.#blend(1);
        this.el.style.opacity = String(1 - MathUtils.clamp(this.t / INTRO.FADE, 0, 1));
        if (this.t >= INTRO.FADE) {
          this.el.hidden = true;
          this.el.replaceChildren(); // let the page go
          this.state = 'idle';
        }
        break;
      }
      case 'exitFade': {
        this.#blend(1);
        this.el.style.opacity = String(MathUtils.clamp(this.t / EXIT.FADE, 0, 1));
        if (this.t >= EXIT.FADE) {
          this.rig.flyTo(this.#closeView(this.rig.yaw, this.rig.pitch), EXIT.FLY, { panLag: 0.45 }); // centre the monitor early
          this.state = 'exitFly';
        }
        break;
      }
      case 'exitFly': {
        this.#blend(1 - MathUtils.smoothstep(this.rig.flightT, 0.6, 1));
        if (!this.rig.busy) {
          this.#setTransform([1, 0, 0, 1, 0, 0]);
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
