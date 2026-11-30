import { Color, Vector2 } from 'three';
import { createOutlineMaterial, createPostMaterial, createSurfaceMaterial } from './shared/materials.js';
import { surfaceFragmentCommon } from './shared/glsl.js';

// SPIDER-VERSE — comic-print look: flat color fills, Ben-Day halftone dots that grow
// with shadow, diagonal hatching in the deepest shadow, thick "boiling" ink lines,
// a print-misregistration post pass (offset color plates + paper grain), and
// character animation stepped "on twos" (12 fps poses).

const fragmentShader = /* glsl */ `
${surfaceFragmentCommon}
uniform float uDotSize;      // CSS px at zoom 1
uniform float uDotAngle;     // radians
uniform float uDotStart;     // shadow amount where dots begin
uniform vec3 uShadowTint;
uniform vec3 uInk;
uniform float uHatchBelow;   // lighting level under which hatching appears
uniform float uHatchStrength;
uniform float uHighlight;    // flat highlight boost on the lit side

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uLightDir);
  float ndl = max(dot(n, l), 0.0);

  // Halftone grid in world-locked screen space (doesn't swim when the camera pans).
  vec2 p = rotate2(worldLockedScreen(), uDotAngle) / uDotSize;
  vec2 cell = fract(p) - 0.5;
  float d = length(cell);
  float shadow = clamp((1.0 - ndl - uDotStart) / (1.0 - uDotStart), 0.0, 1.0);
  float radius = sqrt(shadow) * 0.72; // area ∝ darkness, like real print
  float aa = fwidth(d) * 0.75;
  float dots = 1.0 - smoothstep(radius - aa, radius + aa, d);

  vec3 col = base * (1.0 + uHighlight * step(0.75, ndl));
  col = mix(col, base * uShadowTint, dots);

  // Diagonal hatching in the deepest shadow.
  float lines = abs(fract((p.x + p.y) * 0.5) - 0.5) * 2.0;
  float hatch = (1.0 - smoothstep(0.25, 0.25 + fwidth(lines) * 1.5, lines)) * step(ndl, uHatchBelow);
  col = mix(col, uInk, hatch * uHatchStrength);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const postFragment = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 uResolution;
uniform float uTime;
uniform float uPixelRatio;
uniform vec2 uPlateOffset;  // CSS px
uniform float uGrain;
uniform float uPaperTint;
uniform vec3 uPaper;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 o = uPlateOffset * uPixelRatio / uResolution;
  // Misregistered plates: red shifted one way, blue the other.
  float r = texture2D(tDiffuse, vUv + o).r;
  vec2 gb = texture2D(tDiffuse, vUv).gb;
  float b = texture2D(tDiffuse, vUv - o).b;
  vec3 col = vec3(r, gb.x, b);

  col = mix(col, col * uPaper, uPaperTint);
  float g = hash12(floor(vUv * uResolution / uPixelRatio) + floor(uTime * 12.0) * 17.0) - 0.5;
  col += g * uGrain;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createSpiderVerseStyle() {
  const surface = createSurfaceMaterial({
    name: 'SpiderVerse',
    fragmentShader,
    uniforms: {
      uDotSize: { value: 6 },
      uDotAngle: { value: Math.PI / 4 },
      uDotStart: { value: 0.38 },
      uShadowTint: { value: new Color(0x4b3a8c) },
      uInk: { value: new Color(0x0d0a12) },
      uHatchBelow: { value: 0.06 },
      uHatchStrength: { value: 0.75 },
      uHighlight: { value: 0.12 },
    },
  });
  const outline = createOutlineMaterial({ color: 0x0b0910, thickness: 3.4, wobble: 0.45, boil: 6 });
  const post = createPostMaterial({
    name: 'SpiderVersePrint',
    fragmentShader: postFragment,
    uniforms: {
      uPlateOffset: { value: new Vector2(1.6, -1.0) },
      uGrain: { value: 0.035 },
      uPaperTint: { value: 0.12 },
      uPaper: { value: new Color(0xfff1d6) },
    },
  });
  const u = surface.uniforms;
  const o = outline.uniforms;
  const p = post.uniforms;
  const state = { animateOnTwos: true };

  return {
    id: 'spiderverse',
    label: 'Spider-Verse',
    blurb: 'Halftone dots, hatching, boiling ink, plate offset, animated on twos',
    background: new Color(0xf7e9c8),
    surface,
    ground: surface,
    outline,
    post,
    get animateOnTwos() {
      return state.animateOnTwos;
    },
    controls: [
      { label: 'Dot size px', target: u.uDotSize, key: 'value', min: 3, max: 20, step: 0.5 },
      { label: 'Dot angle', target: u.uDotAngle, key: 'value', min: 0, max: Math.PI / 2, step: 0.01 },
      { label: 'Dots start', target: u.uDotStart, key: 'value', min: 0, max: 0.9, step: 0.01 },
      { label: 'Shadow tint', target: u.uShadowTint, type: 'color' },
      { label: 'Hatch below', target: u.uHatchBelow, key: 'value', min: 0, max: 0.6, step: 0.01 },
      { label: 'Hatch strength', target: u.uHatchStrength, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Outline px', target: o.uThickness, key: 'value', min: 0, max: 8, step: 0.1 },
      { label: 'Line wobble', target: o.uWobble, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Line boil /s', target: o.uBoil, key: 'value', min: 0, max: 12, step: 1 },
      { label: 'Plate offset X', target: p.uPlateOffset.value, key: 'x', min: -6, max: 6, step: 0.1 },
      { label: 'Plate offset Y', target: p.uPlateOffset.value, key: 'y', min: -6, max: 6, step: 0.1 },
      { label: 'Paper grain', target: p.uGrain, key: 'value', min: 0, max: 0.15, step: 0.005 },
      { label: 'Animate on twos', target: state, key: 'animateOnTwos', type: 'bool' },
    ],
    dispose() {
      surface.dispose();
      outline.dispose();
      post.dispose();
    },
  };
}
