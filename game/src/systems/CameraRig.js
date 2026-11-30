import { MathUtils, OrthographicCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import { CAMERA } from '../core/Constants.js';

const GROUND = new Plane(new Vector3(0, 1, 0), 0);
const _ray = new Raycaster();
const _ndc = new Vector2();
const _a = new Vector3();
const _b = new Vector3();

/**
 * Orthographic isometric camera orbiting a ground-plane target.
 * Pan moves the target; zoom changes camera.zoom (cheap: no frustum rebuild per notch).
 */
export class CameraRig {
  constructor() {
    this.camera = new OrthographicCamera(-1, 1, 1, -1, CAMERA.NEAR, CAMERA.FAR);
    this.target = new Vector3();
    const pitch = MathUtils.degToRad(CAMERA.PITCH_DEG);
    const yaw = MathUtils.degToRad(CAMERA.YAW_DEG);
    this.offset = new Vector3(
      Math.cos(pitch) * Math.sin(yaw),
      Math.sin(pitch),
      Math.cos(pitch) * Math.cos(yaw),
    ).multiplyScalar(CAMERA.DISTANCE);
    // Screen-aligned pan axes on the ground plane.
    this.right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    this.forward = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    this.viewport = { width: 1, height: 1 };
    this.update();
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

  /** Screen (CSS px, relative to canvas) → point on y=0 plane. Returns null if parallel. */
  screenToGround(px, py, out = new Vector3()) {
    _ndc.set((px / this.viewport.width) * 2 - 1, -(py / this.viewport.height) * 2 + 1);
    _ray.setFromCamera(_ndc, this.camera);
    return _ray.ray.intersectPlane(GROUND, out);
  }

  /** Drag-pan: keep the ground point under the cursor glued to it. */
  panByScreen(fromX, fromY, toX, toY) {
    if (!this.screenToGround(fromX, fromY, _a) || !this.screenToGround(toX, toY, _b)) return;
    this.target.add(_a.sub(_b));
    this.#clamp();
    this.update();
  }

  /** Keyboard pan in screen directions, scaled so speed feels constant at any zoom. */
  panByAxes(dx, dy, dt) {
    const s = (CAMERA.PAN_KEY_SPEED * dt) / this.camera.zoom;
    this.target.addScaledVector(this.right, dx * s).addScaledVector(this.forward, dy * s);
    this.#clamp();
    this.update();
  }

  /** Zoom keeping the ground point under (px, py) fixed on screen. */
  zoomAt(factor, px, py) {
    const before = this.screenToGround(px, py, _a);
    this.camera.zoom = MathUtils.clamp(this.camera.zoom * factor, CAMERA.ZOOM_MIN, CAMERA.ZOOM_MAX);
    this.camera.updateProjectionMatrix();
    const after = before && this.screenToGround(px, py, _b);
    if (before && after) {
      this.target.add(before.clone().sub(after));
      this.#clamp();
    }
    this.update();
  }

  centerOn(pos) {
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

