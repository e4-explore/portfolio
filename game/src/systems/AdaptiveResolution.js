import { ADAPTIVE, RENDER } from '../core/Constants.js';

/**
 * Dynamic resolution. Every WINDOW_SEC it compares the average FPS against thresholds:
 * too slow → render fewer pixels; comfortably fast for several windows → more pixels.
 * Cheapest knob there is on phones, where fill rate dominates (especially the
 * Kuwahara and depth-ink post passes).
 */
export class AdaptiveResolution {
  constructor(onChange) {
    this.onChange = onChange;
    this.scale = ADAPTIVE.START_SCALE;
    this.frames = 0;
    this.elapsed = 0;
    this.goodWindows = 0;
    this.skipWindows = 1; // ignore the first window (shader warm-up, page load)
  }

  /** Device pixel ratio to render at right now. */
  pixelRatio(deviceRatio = window.devicePixelRatio || 1) {
    const capped = Math.min(deviceRatio, RENDER.MAX_PIXEL_RATIO);
    return Math.max(Math.min(ADAPTIVE.MIN_DPR, capped), capped * this.scale);
  }

  update(dt) {
    if (!ADAPTIVE.ENABLED) return;
    this.frames++;
    this.elapsed += dt;
    if (this.elapsed < ADAPTIVE.WINDOW_SEC) return;
    const fps = this.frames / this.elapsed;
    this.frames = 0;
    this.elapsed = 0;
    if (this.skipWindows > 0) {
      this.skipWindows--;
      return;
    }

    const before = this.pixelRatio();
    if (fps < ADAPTIVE.LOW_FPS) {
      this.goodWindows = 0;
      this.scale = Math.max(ADAPTIVE.MIN_SCALE, this.scale - ADAPTIVE.STEP);
    } else if (fps > ADAPTIVE.HIGH_FPS) {
      if (++this.goodWindows >= ADAPTIVE.UP_WINDOWS) {
        this.goodWindows = 0;
        this.scale = Math.min(1, this.scale + ADAPTIVE.STEP);
      }
    } else {
      this.goodWindows = 0;
    }
    if (this.pixelRatio() !== before) {
      this.skipWindows = 1; // let the new size settle before judging again
      this.onChange();
    }
  }

  /** Call when a style changes: costs differ a lot between styles, so re-probe upward. */
  reset() {
    this.goodWindows = 0;
    this.skipWindows = 1;
  }
}
