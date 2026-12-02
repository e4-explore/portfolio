import { MathUtils, Vector3 } from 'three';
import { CAMERA } from '../core/Constants.js';
import { EventBus, Events } from '../core/EventBus.js';

const _hit = new Vector3();

/**
 * Pointer + keyboard input.
 *  - Left click / tap: move (emits INPUT_CLICK_GROUND)
 *  - Left drag / one-finger drag, or middle drag: pan
 *  - Right drag, or Alt/Shift + left drag: orbit (horizontal) and tilt (vertical)
 *  - Two-finger twist: orbit · pinch: zoom · two-finger drag: pan
 *  - Wheel / +−: zoom toward cursor
 *  - WASD / arrows: pan · Q/E: orbit · Z/X: tilt · C: behind the character · R: reset angle
 *  - F: recenter · 1-5: style · H/B: hair/beard · O: outfit · N: animation
 */
export class InputSystem {
  constructor({ canvas, rig, styleIds }) {
    this.canvas = canvas;
    this.rig = rig;
    this.styleIds = styleIds;
    this.pointers = new Map(); // id → {x, y, startX, startY, button}
    this.panning = false;
    this.rotating = false;
    this.pinchDist = 0;
    this.pinchAngle = 0;
    this.keys = new Set();
    this.disposers = [];
    this.onPick = null; // (px, py) => true if a click hit something that handled it

    this.#listen(canvas, 'pointerdown', this.#onDown);
    this.#listen(window, 'pointermove', this.#onMove);
    this.#listen(window, 'pointerup', this.#onUp);
    this.#listen(window, 'pointercancel', this.#onUp);
    this.#listen(canvas, 'wheel', this.#onWheel, { passive: false });
    this.#listen(canvas, 'contextmenu', (e) => e.preventDefault());
    this.#listen(window, 'keydown', this.#onKeyDown);
    this.#listen(window, 'keyup', (e) => this.keys.delete(e.code));
    this.#listen(window, 'blur', () => this.keys.clear());
    // iOS Safari ignores user-scalable=no; block its page pinch-zoom so pinch zooms the game.
    this.#listen(document, 'gesturestart', (e) => e.preventDefault());
  }

  update(dt) {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy -= 1;
    if (dx || dy) this.rig.panByAxes(dx, dy, dt);

    let yaw = 0;
    let tilt = 0;
    if (this.keys.has('KeyQ')) yaw -= 1;
    if (this.keys.has('KeyE')) yaw += 1;
    if (this.keys.has('KeyZ')) tilt -= 1;
    if (this.keys.has('KeyX')) tilt += 1;
    if (yaw || tilt) {
      const d2r = MathUtils.DEG2RAD;
      this.rig.rotateBy(yaw * CAMERA.ROTATE_KEY_DEG_PER_S * d2r * dt, tilt * CAMERA.TILT_KEY_DEG_PER_S * d2r * dt);
    }
  }

  #listen(target, type, fn, opts) {
    const bound = fn.bind(this);
    target.addEventListener(type, bound, opts);
    this.disposers.push(() => target.removeEventListener(type, bound, opts));
  }

  #local(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  #onDown(e) {
    const { x, y } = this.#local(e);
    this.pointers.set(e.pointerId, { x, y, startX: x, startY: y, button: e.button, touch: e.pointerType === 'touch' });
    try {
      this.canvas.setPointerCapture?.(e.pointerId);
    } catch {
      /* pointer already gone (or synthetic) — capture is a nicety */
    }
    this.rotating = e.button === 2 || (e.button === 0 && (e.altKey || e.shiftKey)); // orbit/tilt
    this.panning = e.button === 1; // middle pans immediately
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      this.pinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
      this.panning = true;
      this.rotating = false;
    }
  }

  #onMove(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const { x, y } = this.#local(e);

    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const midBefore = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      p.x = x;
      p.y = y;
      const [a2, b2] = [...this.pointers.values()];
      const midAfter = { x: (a2.x + b2.x) / 2, y: (a2.y + b2.y) / 2 };
      const dist = Math.hypot(a2.x - b2.x, a2.y - b2.y);
      if (this.pinchDist > 0) this.rig.zoomAt(dist / this.pinchDist, midAfter.x, midAfter.y);
      this.pinchDist = dist;
      const angle = Math.atan2(b2.y - a2.y, b2.x - a2.x);
      const twist = Math.atan2(Math.sin(angle - this.pinchAngle), Math.cos(angle - this.pinchAngle));
      if (Math.abs(twist) < 0.5) this.rig.rotateBy(-twist); // turn the fingers, turn the world
      this.pinchAngle = angle;
      this.rig.panByScreen(midBefore.x, midBefore.y, midAfter.x, midAfter.y);
      return;
    }

    if (this.rotating) {
      const d2r = MathUtils.DEG2RAD;
      this.rig.rotateBy(-(x - p.x) * CAMERA.ROTATE_DRAG_DEG_PER_PX * d2r, (y - p.y) * CAMERA.TILT_DRAG_DEG_PER_PX * d2r);
      p.x = x;
      p.y = y;
      return;
    }

    const threshold = p.touch ? CAMERA.TAP_DRAG_THRESHOLD_PX : CAMERA.CLICK_DRAG_THRESHOLD_PX;
    if (!this.panning && Math.hypot(x - p.startX, y - p.startY) > threshold) {
      this.panning = true;
    }
    if (this.panning) this.rig.panByScreen(p.x, p.y, x, y);
    p.x = x;
    p.y = y;
  }

  #onUp(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const wasPinch = this.pointers.size > 1;
    this.pointers.delete(e.pointerId);
    if (!this.panning && !this.rotating && !wasPinch && p.button === 0 && e.type === 'pointerup') {
      // Objects first (the desk, its screen, the chair); otherwise it's a walk to the ground.
      if (this.onPick?.(p.x, p.y)) {
        if (this.pointers.size === 0) this.panning = this.rotating = false;
        return;
      }
      if (this.rig.screenToGround(p.x, p.y, _hit)) {
        EventBus.emit(Events.INPUT_CLICK_GROUND, { x: _hit.x, z: _hit.z });
      }
    }
    if (this.pointers.size === 0) {
      this.panning = false;
      this.rotating = false;
    }
  }

  #onWheel(e) {
    e.preventDefault();
    const { x, y } = this.#local(e);
    const factor = e.deltaY < 0 ? CAMERA.ZOOM_STEP : 1 / CAMERA.ZOOM_STEP;
    this.rig.zoomAt(factor, x, y);
  }

  #onKeyDown(e) {
    if (e.target instanceof HTMLInputElement) return; // don't steal keys from GUI fields
    this.keys.add(e.code);
    const cx = this.rig.viewport.width / 2;
    const cy = this.rig.viewport.height / 2;
    if (e.code === 'Equal' || e.code === 'NumpadAdd') this.rig.zoomAt(CAMERA.ZOOM_STEP, cx, cy);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.rig.zoomAt(1 / CAMERA.ZOOM_STEP, cx, cy);
    if (e.code === 'KeyF') EventBus.emit(Events.CAMERA_RECENTER);
    if (!e.repeat) {
      const n = CAMERA.KEY_NUDGE_DEG * MathUtils.DEG2RAD; // taps move a little; holding keeps turning
      if (e.code === 'KeyQ') this.rig.rotateBy(-n);
      if (e.code === 'KeyE') this.rig.rotateBy(n);
      if (e.code === 'KeyZ') this.rig.rotateBy(0, -n);
      if (e.code === 'KeyX') this.rig.rotateBy(0, n);
    }
    if (e.code === 'KeyC' && !e.repeat) EventBus.emit(Events.CAMERA_BEHIND_TOGGLE);
    if (e.code === 'KeyR' && !e.repeat) EventBus.emit(Events.CAMERA_RESET_VIEW);
    if (e.code === 'KeyH') EventBus.emit(Events.PLAYER_PART_TOGGLE, { part: 'hair' });
    if (e.code === 'KeyN') EventBus.emit(Events.ANIM_PANEL_TOGGLE);
    if (e.code === 'KeyO') EventBus.emit(Events.PLAYER_PART_TOGGLE, { part: 'outfit' });
    if (e.code === 'KeyB') EventBus.emit(Events.PLAYER_PART_TOGGLE, { part: 'beard' });
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit) {
      const id = this.styleIds[Number(digit[1]) - 1];
      if (id) EventBus.emit(Events.STYLE_REQUEST, { id });
    }
  }

  dispose() {
    this.disposers.forEach((d) => d());
  }
}
