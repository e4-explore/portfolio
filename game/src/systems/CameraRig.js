import { MathUtils, OrthographicCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { CAMERA } from '../core/Constants.js';

const GROUND = new Plane(new Vector3(0, 1, 0), 0);
const _ray = new Raycaster();
const _ndc = new Vector2();
const _a = new Vector3();
const _b = new Vector3();
const D2R = MathUtils.DEG2RAD;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // → (−π, π]
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // easeInOutCubic

/**
 * Orthographic camera orbiting a ground-plane target.
 *  - yaw: full 360° around the target · pitch: clamped between CAMERA.PITCH_MIN/MAX_DEG
 *  - pan moves the target; zoom changes camera.zoom (no frustum rebuild per notch)
 *  - flyTo() eases yaw, pitch, zoom, target and the near clip to a new view
 *  - 'follow' (default): the view trails the character. Panning switches to 'free' so you can
 *    look around; walking, F or the Follow button pick the character back up. Zoom and orbit
 *    keep following.
 *  - 'behind' mode follows the character from low behind its back. The near plane is pushed
 *    up to just behind the character so trees and walls between it and the camera drop out
 *    (an orthographic camera would otherwise see them all).
 */
export class CameraRig {
  constructor() {
    this.camera = new OrthographicCamera(-1, 1, 1, -1, CAMERA.NEAR, CAMERA.FAR);
    this.target = new Vector3();
    this.yaw = CAMERA.YAW_DEG * D2R;
    this.pitch = CAMERA.PITCH_DEG * D2R;
    this.offset = new Vector3();
    this.right = new Vector3(); // screen-aligned pan axes on the ground plane
    this.forward = new Vector3();
    this.viewport = { width: 1, height: 1 };
    this.mode = 'follow'; // 'follow' | 'free' | 'behind'
    this.onModeChange = null; // (mode) => void, for the Follow button
    this.flight = null;
    this.behindYaw = 0; // manual orbit on top of the follow while behind
    this.saved = null; // the view to fly back to when leaving 'behind'
    this.#applyAngles();
    this.update();
  }

  /** Plan-space view for the house cutaway: direction from target toward the camera, and slope. */
  get view() {
    return { dx: Math.sin(this.yaw), dz: Math.cos(this.yaw), slope: Math.tan(this.pitch) };
  }

  get busy() {
    return !!this.flight;
  }

  #setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.onModeChange?.(mode);
  }

  /** Trail the character again (after a pan). */
  resumeFollow() {
    if (this.mode === 'free') this.#setMode('follow');
  }

  #applyAngles() {
    const { yaw, pitch } = this;
    this.offset
      .set(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw))
      .multiplyScalar(CAMERA.DISTANCE);
    this.right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    this.forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  }

  setViewport(width, height) {
    this.viewport.width = width;
    this.viewport.height = height;
    // Portrait phones: widen the view until FIT_WIDTH world units fit across.
    const halfH = Math.max(CAMERA.VIEW_HEIGHT, CAMERA.FIT_WIDTH / (width / height)) / 2;
    const halfW = halfH * (width / height);
    Object.assign(this.camera, { left: -halfW, right: halfW, top: halfH, bottom: -halfH });
    this.camera.updateProjectionMatrix();
  }

  update() {
    this.camera.position.copy(this.target).add(this.offset);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
  }

  /**
   * Per frame: run a flight, or follow the character while behind it.
   * @param {{position: Vector3, heading: number}} [subject] the character
   */
  tick(dt, subject) {
    const f = this.flight;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.dur);
      const k = ease(f.t);
      const ka = f.angleLag ? Math.pow(k, f.angleLag) : k; // >1: zoom first, then orbit
      this.yaw = f.from.yaw + wrap(f.to.yaw - f.from.yaw) * ka;
      this.pitch = MathUtils.lerp(f.from.pitch, f.to.pitch, ka);
      // Zoom eases in log space, so a big pull-back reads as an even move rather than a lurch.
      this.camera.zoom = Math.exp(MathUtils.lerp(Math.log(f.from.zoom), Math.log(f.to.zoom), k));
      this.camera.near = MathUtils.lerp(f.from.near, f.to.near, k);
      const kt = f.panLag ? Math.pow(k, f.panLag) : k; // >1: hold the pan back behind the zoom
      this.target.set(MathUtils.lerp(f.from.x, f.to.x, kt), 0, MathUtils.lerp(f.from.z, f.to.z, kt));
      this.camera.updateProjectionMatrix();
      if (f.t >= 1) this.flight = null;
    } else if (this.mode === 'behind' && subject) {
      const p = subject.position;
      const goal = subject.heading + Math.PI + this.behindYaw;
      const k = 1 - Math.exp(-CAMERA.FOLLOW_RATE * dt);
      this.yaw += wrap(goal - this.yaw) * k;
      this.target.x += (p.x - this.target.x) * k;
      this.target.z += (p.z - this.target.z) * k;
    } else if (this.mode === 'follow' && subject) {
      const p = subject.position;
      const k = 1 - Math.exp(-CAMERA.FOLLOW_TARGET_RATE * dt);
      this.target.x += (p.x - this.target.x) * k;
      this.target.z += (p.z - this.target.z) * k;
    }
    this.#applyAngles();
    this.update();
  }

  #snapshot() {
    return {
      yaw: this.yaw,
      pitch: this.pitch,
      zoom: this.camera.zoom,
      near: this.camera.near,
      x: this.target.x,
      z: this.target.z,
    };
  }

  /**
   * Ease to a new view. Missing fields keep their current value. `panLag` / `angleLag` > 1 pan /
   * orbit later than the zoom (< 1: earlier).
   */
  flyTo(to, dur = CAMERA.FLY_SECONDS, { panLag = 0, angleLag = 0 } = {}) {
    const from = this.#snapshot();
    this.flight = { from, to: { ...from, ...to }, t: 0, dur: Math.max(dur, 0.001), panLag, angleLag };
  }

  /** Jump straight to a view (no easing). Missing fields keep their current value. */
  jumpTo(to) {
    this.flyTo(to, 0.001);
    this.tick(1);
  }

  /** Progress of the current flight, 0..1 (1 when idle). */
  get flightT() {
    return this.flight ? this.flight.t : 1;
  }

  /**
   * The view that frames a world point dead centre at the current yaw/pitch, zoomed so a
   * rectangle of `spanX` × `spanY` screen units (world units, as projected) just covers the screen.
   */
  viewCovering(point, spanX, spanY, { yaw = this.yaw, pitch = this.pitch } = {}) {
    const dir = new Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw));
    const t = point.y / dir.y; // slide along the view line down to the ground
    const viewW = this.camera.right - this.camera.left;
    const viewH = this.camera.top - this.camera.bottom;
    return { yaw, pitch, x: point.x - dir.x * t, z: point.z - dir.z * t, zoom: Math.max(viewW / spanX, viewH / spanY) };
  }

  /** A raycaster through a screen point (CSS px relative to the canvas). */
  rayAt(px, py) {
    _ndc.set((px / this.viewport.width) * 2 - 1, -(py / this.viewport.height) * 2 + 1);
    _ray.setFromCamera(_ndc, this.camera);
    return _ray;
  }

  /** Orbit (yaw) and tilt (pitch) around the target. Radians. */
  rotateBy(dYaw, dPitch = 0) {
    if (this.flight) return;
    dYaw *= CAMERA.ORBIT_SIGN;
    if (this.mode === 'behind') this.behindYaw = wrap(this.behindYaw + dYaw);
    this.yaw = wrap(this.yaw + dYaw);
    this.pitch = MathUtils.clamp(this.pitch + dPitch, CAMERA.PITCH_MIN_DEG * D2R, CAMERA.PITCH_MAX_DEG * D2R);
    this.#applyAngles();
    this.update();
  }

  /** Quarter-turn style step (buttons, Q/E taps on touch): eased. */
  rotateStep(sign) {
    if (this.flight) return;
    sign *= CAMERA.ORBIT_SIGN;
    if (this.mode === 'behind') this.behindYaw = wrap(this.behindYaw + sign * CAMERA.ROTATE_STEP_DEG * D2R);
    this.flyTo({ yaw: this.yaw + sign * CAMERA.ROTATE_STEP_DEG * D2R }, 0.35);
  }

  /** Back to the classic 2:1 view (keeps the current target and zoom). */
  resetView() {
    if (this.mode === 'behind') return this.exitBehind();
    this.flyTo({ yaw: CAMERA.YAW_DEG * D2R, pitch: CAMERA.PITCH_DEG * D2R });
  }

  /** Swing down behind the character and follow it. */
  enterBehind(subject, { instant = false } = {}) {
    if (this.mode === 'behind') return;
    this.saved = this.flight ? { ...this.flight.to } : this.#snapshot();
    this.flight = null;
    this.#setMode('behind');
    this.behindYaw = 0;
    const to = {
      yaw: subject.heading + Math.PI,
      pitch: CAMERA.BEHIND_PITCH_DEG * D2R,
      zoom: CAMERA.BEHIND_ZOOM,
      near: CAMERA.DISTANCE - CAMERA.BEHIND_CLIP,
      x: subject.position.x,
      z: subject.position.z,
    };
    if (instant) {
      this.flyTo(to, 0.001);
      this.tick(1);
    } else this.flyTo(to, CAMERA.FLY_SECONDS);
  }

  /** Pull back out to the saved (or default) overhead view; `then` is the mode afterwards. */
  exitBehind(dur = CAMERA.FLY_OUT_SECONDS, then = 'follow') {
    if (this.mode !== 'behind') return;
    this.#setMode(then);
    const back = this.saved ?? {};
    this.flyTo(
      {
        yaw: back.yaw ?? CAMERA.YAW_DEG * D2R,
        pitch: back.pitch ?? CAMERA.PITCH_DEG * D2R,
        zoom: back.zoom ?? 1,
        near: CAMERA.NEAR,
        x: this.target.x,
        z: this.target.z,
      },
      dur,
    );
    this.saved = null;
  }

  toggleBehind(subject) {
    if (this.mode === 'behind') this.exitBehind();
    else this.enterBehind(subject);
  }

  /** Screen (CSS px, relative to canvas) → point on y=0 plane. Returns null if parallel. */
  screenToGround(px, py, out = new Vector3()) {
    _ndc.set((px / this.viewport.width) * 2 - 1, -(py / this.viewport.height) * 2 + 1);
    _ray.setFromCamera(_ndc, this.camera);
    return _ray.ray.intersectPlane(GROUND, out);
  }

  /** Drag-pan: keep the ground point under the cursor glued to it. */
  panByScreen(fromX, fromY, toX, toY) {
    if (this.flight) return;
    if (this.mode === 'behind') return this.exitBehind(CAMERA.FLY_OUT_SECONDS, 'free'); // "let me look around"
    this.#setMode('free');
    if (!this.screenToGround(fromX, fromY, _a) || !this.screenToGround(toX, toY, _b)) return;
    this.target.add(_a.sub(_b));
    this.#clamp();
    this.update();
  }

  /** Keyboard pan in screen directions, scaled so speed feels constant at any zoom. */
  panByAxes(dx, dy, dt) {
    if (this.flight) return;
    if (this.mode === 'behind') return this.exitBehind(CAMERA.FLY_OUT_SECONDS, 'free');
    this.#setMode('free');
    const s = (CAMERA.PAN_KEY_SPEED * dt) / this.camera.zoom;
    this.target.addScaledVector(this.right, dx * s).addScaledVector(this.forward, dy * s);
    this.#clamp();
    this.update();
  }

  /** Zoom keeping the ground point under (px, py) fixed on screen. */
  zoomAt(factor, px, py) {
    if (this.flight) return;
    const before = this.mode === 'behind' ? null : this.screenToGround(px, py, _a);
    this.camera.zoom = MathUtils.clamp(this.camera.zoom * factor, CAMERA.ZOOM_MIN, CAMERA.ZOOM_MAX);
    this.camera.updateProjectionMatrix();
    const after = before && this.screenToGround(px, py, _b);
    if (before && after) {
      this.target.add(before.clone().sub(after));
      this.#clamp();
    }
    this.update();
  }

  /** Jump straight to a point (start-up). */
  centerOn(pos) {
    if (this.flight) return;
    this.target.set(pos.x, 0, pos.z);
    this.update();
  }

  #clamp() {
    const L = CAMERA.PAN_LIMIT;
    this.target.x = MathUtils.clamp(this.target.x, -L, L);
    this.target.z = MathUtils.clamp(this.target.z, -L, L);
    this.target.y = 0;
  }
}
