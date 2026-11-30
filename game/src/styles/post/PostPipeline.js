import {
  BufferGeometry,
  Camera,
  DepthTexture,
  Float32BufferAttribute,
  HalfFloatType,
  Mesh,
  Scene,
  UnsignedByteType,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import { RENDER } from '../../core/Constants.js';
import { frameUniforms } from '../shared/frameUniforms.js';

const _origin = new Vector3();

// Renders the scene either straight to screen (no post) or into an MSAA half-float
// target followed by one fullscreen pass. The target is only allocated when a style
// with post is active, and runs at RENDER.POST_PIXEL_RATIO to bound fill cost.
export class PostPipeline {
  constructor(renderer) {
    this.renderer = renderer;
    this.material = null;
    this.target = null;
    this.cssWidth = 1;
    this.cssHeight = 1;
    this.screenDpr = 1;
    this.postDpr = 1;

    // One oversized triangle covers the screen with no diagonal seam (cheaper than a quad).
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new Mesh(geo);
    this.quad.frustumCulled = false;
    this.quadScene = new Scene();
    this.quadScene.add(this.quad);
    this.quadCamera = new Camera();
  }

  setMaterial(material) {
    this.material = material;
    if (material) {
      this.quad.material = material;
      this.#ensureTarget();
    } else if (this.target) {
      this.target.dispose(); // free GPU memory when no style needs it
      this.target = null;
    }
  }

  setSize(width, height, devicePixelRatio) {
    this.cssWidth = width;
    this.cssHeight = height;
    this.screenDpr = Math.min(devicePixelRatio, RENDER.MAX_PIXEL_RATIO);
    this.postDpr = Math.min(this.screenDpr, RENDER.POST_PIXEL_RATIO);
    this.renderer.setPixelRatio(this.screenDpr);
    this.renderer.setSize(width, height, false);
    this.target?.setSize(Math.round(width * this.postDpr), Math.round(height * this.postDpr));
  }

  /** Compile the post material ahead of time to avoid a hitch on first switch. */
  compile(material) {
    this.quad.material = material;
    this.renderer.compile(this.quadScene, this.quadCamera);
    if (this.material) this.quad.material = this.material;
  }

  render(scene, camera) {
    const r = this.renderer;
    const usePost = !!this.material;
    const dpr = usePost ? this.postDpr : this.screenDpr;
    const w = Math.round(this.cssWidth * dpr);
    const h = Math.round(this.cssHeight * dpr);

    frameUniforms.uResolution.value.set(w, h);
    frameUniforms.uPixelRatio.value = dpr;
    frameUniforms.uZoom.value = camera.zoom;
    _origin.set(0, 0, 0).project(camera);
    frameUniforms.uScreenOrigin.value.set((_origin.x * 0.5 + 0.5) * w, (_origin.y * 0.5 + 0.5) * h);

    if (!usePost) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    r.setRenderTarget(this.target);
    r.render(scene, camera);
    const u = this.material.uniforms;
    u.tDiffuse.value = this.target.texture;
    if (u.tDepth) {
      // Post passes that ink depth edges (Hades) read the scene depth. Ortho depth is linear.
      u.tDepth.value = this.target.depthTexture;
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
    }
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCamera);
  }

  #ensureTarget() {
    if (this.target) return;
    this.target = new WebGLRenderTarget(
      Math.max(1, Math.round(this.cssWidth * this.postDpr)),
      Math.max(1, Math.round(this.cssHeight * this.postDpr)),
      // Half-float avoids banding; fall back to 8-bit on GPUs that can't render to it.
      { type: this.#colorType(), samples: RENDER.MSAA_SAMPLES, depthBuffer: true },
    );
    // Sampleable depth for edge-detecting post passes; resolved from MSAA by three.
    this.target.depthTexture = new DepthTexture(this.target.width, this.target.height);
  }

  #colorType() {
    const ext = this.renderer.extensions;
    const ok = ext.has('EXT_color_buffer_half_float') || ext.has('EXT_color_buffer_float');
    return ok ? HalfFloatType : UnsignedByteType;
  }

  dispose() {
    this.target?.dispose();
    this.quad.geometry.dispose();
  }
}
