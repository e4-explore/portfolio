import { Color } from 'three';
import { createOutlineMaterial, createPostMaterial, createSurfaceMaterial } from './shared/materials.js';
import { surfaceFragmentCommon } from './shared/glsl.js';
import { makeBrushTexture } from './shared/textures.js';

// ARCANE — painterly: soft wrap lighting with a warm key / cool shadow split, the
// light terminator broken up by world-space brush-stroke noise (hand-painted feel),
// a saturated neon rim light, thin warm-brown linework, and a Kuwahara post filter
// that flattens detail into paint daubs, plus canvas grain and vignette.

const fragmentShader = /* glsl */ `
${surfaceFragmentCommon}
uniform sampler2D uBrush;
uniform float uBrushScale;
uniform float uBrushStrength;
uniform float uWrap;
uniform float uSoftness;
uniform vec3 uWarm;
uniform vec3 uCool;
uniform vec3 uRimColor;
uniform float uRimPower;
uniform float uRimStrength;
uniform float uSaturation;

float brush(vec3 p, vec3 n) {
  // Triplanar so strokes wrap any mesh without UVs.
  vec3 w = pow(abs(n), vec3(4.0));
  w /= (w.x + w.y + w.z);
  float s = uBrushScale;
  return texture2D(uBrush, p.zy * s).r * w.x
       + texture2D(uBrush, p.xz * s).r * w.y
       + texture2D(uBrush, p.xy * s).r * w.z;
}

void main() {
  vec3 base = vColor.rgb;
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uLightDir);
  vec3 v = normalize(vViewDirW);

  float b = brush(vPosW, n);
  float wrapped = (dot(n, l) + uWrap) / (1.0 + uWrap);
  float t = smoothstep(0.5 - uSoftness, 0.5 + uSoftness, wrapped * 0.5 + 0.5 + (b - 0.5) * uBrushStrength);

  vec3 col = mix(base * uCool, base * uWarm, t);
  col *= 1.0 + (b - 0.5) * 0.18; // paint thickness variation

  float rim = pow(1.0 - max(dot(n, v), 0.0), uRimPower);
  rim *= 0.4 + 0.6 * (1.0 - t); // rim reads strongest on the shadow side
  col += uRimColor * rim * uRimStrength;

  col = mix(vec3(luma(col)), col, uSaturation);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// Kuwahara: for each pixel, pick the mean of whichever of 4 overlapping quadrants has
// the lowest variance. Edges stay sharp while flat areas turn into paint daubs.
// Cost is (2r+1)² taps per pixel, so it runs at RENDER.POST_PIXEL_RATIO.
const postFragment = /* glsl */ `
#define MAX_R 6
uniform sampler2D tDiffuse;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform int uRadius;
uniform float uCanvas;
uniform float uVignette;
uniform vec3 uGrade;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

void main() {
  vec2 texel = 1.0 / uResolution;
  vec3 m[4];
  vec3 s[4];
  for (int k = 0; k < 4; k++) { m[k] = vec3(0.0); s[k] = vec3(0.0); }

  for (int y = -MAX_R; y <= MAX_R; y++) {
    if (abs(y) > uRadius) continue;
    for (int x = -MAX_R; x <= MAX_R; x++) {
      if (abs(x) > uRadius) continue;
      vec3 c = texture2D(tDiffuse, vUv + vec2(float(x), float(y)) * texel).rgb;
      vec3 c2 = c * c;
      if (x <= 0 && y <= 0) { m[0] += c; s[0] += c2; }
      if (x >= 0 && y <= 0) { m[1] += c; s[1] += c2; }
      if (x <= 0 && y >= 0) { m[2] += c; s[2] += c2; }
      if (x >= 0 && y >= 0) { m[3] += c; s[3] += c2; }
    }
  }

  float count = float((uRadius + 1) * (uRadius + 1));
  vec3 col = m[0] / count;
  float best = 1e9;
  for (int k = 0; k < 4; k++) {
    vec3 mean = m[k] / count;
    vec3 var = abs(s[k] / count - mean * mean);
    float sigma = var.r + var.g + var.b;
    if (sigma < best) { best = sigma; col = mean; }
  }

  // Canvas weave + grain.
  vec2 px = vUv * uResolution / uPixelRatio; // CSS px, independent of target size
  float weave = (sin(px.x * 1.9) * sin(px.y * 1.9)) * 0.5 + 0.5;
  float grain = hash12(floor(px)) - 0.5;
  col *= 1.0 + (weave - 0.5) * uCanvas + grain * uCanvas * 0.6;

  // Vignette + warm grade.
  vec2 q = vUv - 0.5;
  col *= mix(1.0, 1.0 - dot(q, q) * 2.2, uVignette);
  col *= uGrade;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createArcaneStyle() {
  const brushTex = makeBrushTexture(128, 7);

  const surface = createSurfaceMaterial({
    name: 'Arcane',
    fragmentShader,
    uniforms: {
      uBrush: { value: brushTex },
      uBrushScale: { value: 0.55 },
      uBrushStrength: { value: 0.55 },
      uWrap: { value: 0.45 },
      uSoftness: { value: 0.16 },
      uWarm: { value: new Color(1.08, 0.97, 0.85) },
      uCool: { value: new Color(0x5d5590) },
      uRimColor: { value: new Color(0x3fd6e0) },
      uRimPower: { value: 3.2 },
      uRimStrength: { value: 0.55 },
      uSaturation: { value: 1.12 },
    },
  });
  const outline = createOutlineMaterial({ color: 0x2a1a17, thickness: 1.1, wobble: 0.3 });
  const post = createPostMaterial({
    name: 'ArcanePaint',
    fragmentShader: postFragment,
    uniforms: {
      uRadius: { value: 3 },
      uCanvas: { value: 0.07 },
      uVignette: { value: 0.55 },
      uGrade: { value: new Color(1.03, 1.0, 0.95) },
    },
  });
  const u = surface.uniforms;
  const o = outline.uniforms;
  const p = post.uniforms;

  return {
    id: 'arcane',
    label: 'Arcane',
    blurb: 'Wrap light, warm/cool split, brush-broken terminator, neon rim, Kuwahara paint',
    background: new Color(0x2c2f45),
    surface,
    ground: surface,
    outline,
    post,
    animateOnTwos: false,
    controls: [
      { label: 'Brush scale', target: u.uBrushScale, key: 'value', min: 0.05, max: 3, step: 0.01 },
      { label: 'Brush strength', target: u.uBrushStrength, key: 'value', min: 0, max: 1.5, step: 0.01 },
      { label: 'Wrap light', target: u.uWrap, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Terminator soft', target: u.uSoftness, key: 'value', min: 0.01, max: 0.5, step: 0.01 },
      { label: 'Shadow (cool)', target: u.uCool, type: 'color' },
      { label: 'Rim color', target: u.uRimColor, type: 'color' },
      { label: 'Rim power', target: u.uRimPower, key: 'value', min: 0.5, max: 8, step: 0.1 },
      { label: 'Rim strength', target: u.uRimStrength, key: 'value', min: 0, max: 2, step: 0.01 },
      { label: 'Saturation', target: u.uSaturation, key: 'value', min: 0, max: 2, step: 0.01 },
      { label: 'Line px', target: o.uThickness, key: 'value', min: 0, max: 4, step: 0.1 },
      { label: 'Kuwahara radius', target: p.uRadius, key: 'value', min: 0, max: 6, step: 1 },
      { label: 'Canvas texture', target: p.uCanvas, key: 'value', min: 0, max: 0.3, step: 0.005 },
      { label: 'Vignette', target: p.uVignette, key: 'value', min: 0, max: 1, step: 0.01 },
    ],
    dispose() {
      brushTex.dispose();
      surface.dispose();
      outline.dispose();
      post.dispose();
    },
  };
}
