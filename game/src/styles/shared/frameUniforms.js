import { Vector2, Vector3 } from 'three';
import { RENDER } from '../../core/Constants.js';

// Uniforms every style material shares *by reference*. Updated once per frame by
// the PostPipeline, so styles never need to know about cameras or resize.
export const frameUniforms = {
  uTime: { value: 0 },
  uResolution: { value: new Vector2(1, 1) }, // pixels of the current render target
  uPixelRatio: { value: 1 }, // device pixels per CSS pixel for the current target
  uLightDir: { value: new Vector3(...RENDER.LIGHT_DIR).normalize() },
  // Ortho camera ⇒ screen ↔ world is linear. Feeding the projected world origin and
  // zoom lets screen-space patterns (halftone) stay locked to the world on pan/zoom.
  uScreenOrigin: { value: new Vector2() },
  uZoom: { value: 1 },
};
