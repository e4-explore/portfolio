import { Vector3 } from 'three';
import { CAMERA } from '../core/Constants.js';
import { EventBus, Events } from '../core/EventBus.js';

const _hit = new Vector3();

/**
 * Pointer + keyboard input.
 *  - Left click / tap: move (emits INPUT_CLICK_GROUND)
 *  - Left drag / one-finger drag, or right/middle drag: pan
 *  - Wheel / pinch / +−: zoom toward cursor
 *  - WASD / arrows: pan · F: recenter · 1-5: style · H/B: hair/beard · O: outfit · N: animation
 */
export class InputSystem {
  constructor({ canvas, rig, styleIds }) {
    this.canvas = canvas;
    this.rig = rig;
    this.styleIds = styleIds;
    this.pointers = new Map(); // id → {x, y, startX, startY, button}
    this.panning = false;
    this.pinchDist = 0;
    this.keys = new Set();
    this.disposers = [];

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
    this.canvas.setPointerCapture?.(e.pointerId);
    this.panning = e.button === 1 || e.button === 2; // right/middle pan immediately
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      this.panning = true;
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
      this.rig.panByScreen(midBefore.x, midBefore.y, midAfter.x, midAfter.y);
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
    if (!this.panning && !wasPinch && p.button === 0 && e.type === 'pointerup') {
      if (this.rig.screenToGround(p.x, p.y, _hit)) {
        EventBus.emit(Events.INPUT_CLICK_GROUND, { x: _hit.x, z: _hit.z });
      }
    }
    if (this.pointers.size === 0) this.panning = false;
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
