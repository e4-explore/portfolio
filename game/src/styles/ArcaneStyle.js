import { Color, Vector2, Vector3 } from 'three';
import { createOutlineMaterial, createPostMaterial, createSurfaceMaterial } from './shared/materials.js';
import { surfaceFragmentCommon } from './shared/glsl.js';
import { makeBrushTexture } from './shared/textures.js';
import { CAMERA } from '../core/Constants.js';

// ARCANE — painted, cinematic chiaroscuro:
//  · strong warm key with a fairly tight terminator, broken by brush-stroke noise
//  · deep shadows filled by coloured bounce: sky/ambient from above, warm from below
//  · a saturated warm band right at the terminator (painter's "core shadow" trick)
//  · visible stroke texture, strongest in the light; a painted (cut-off) sheen
//  · thin kicker rim on the shadow side, thin dark-brown linework
//  · post: Kuwahara paint flattening, depth haze, a light shaft with drifting dust,
//    teal-shadow / warm-highlight split toning with an S-curve, canvas grain, vignette

const fragmentShader = /* glsl */ `
${surfaceFragmentCommon}
uniform sampler2D uBrush;
uniform float uBrushScale;
uniform float uBrushBreakup;
uniform float uStrokeContrast;
uniform float uTerminatorPos;
uniform float uSoftness;
uniform vec3 uKey;
uniform vec3 uShadow;
uniform vec3 uSkyFill;
uniform vec3 uGroundBounce;
uniform float uFill;
uniform vec3 uTerminatorTint;
uniform float uTerminator;
uniform float uSheen;
uniform float uSheenSize;
uniform vec3 uRimColor;
uniform float uRimWidth;
uniform float uRimStrength;
uniform float uSaturation;
uniform vec3 uKeyDir;    // Arcane's own key: side light, not the scene's frontal sun
uniform float uExposure;

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uKeyDir);
  vec3 v = normalize(vViewDirW);

  float b = triplanar(uBrush, vPosW, n, uBrushScale);
  float k = dot(n, l) + (b - 0.5) * uBrushBreakup;
  float t = smoothstep(uTerminatorPos - uSoftness, uTerminatorPos + uSoftness, k);

  // Shadow = dark base + coloured bounce (sky from above, warm bounce from below).
  vec3 fill = mix(uGroundBounce, uSkyFill, n.y * 0.5 + 0.5) * uFill;
  vec3 shadowCol = base * (uShadow + fill);
  vec3 litCol = base * uKey;
  vec3 col = mix(shadowCol, litCol, t);

  // Saturated warm band where light turns into shadow.
  float band = clamp(t * (1.0 - t) * 4.0, 0.0, 1.0);
  col = mix(col, col * uTerminatorTint, band * uTerminator);

  // Brush strokes: value variation that reads most in the light, like thick paint.
  col *= 1.0 + (b - 0.5) * uStrokeContrast * (0.35 + 0.65 * t);

  // Painted sheen: a soft specular cut into a shape rather than a smooth falloff.
  vec3 h = normalize(l + v);
  float sh = dot(n, h) + (b - 0.5) * 0.12;
  col += uKey * base * smoothstep(1.0 - uSheenSize, 1.0 - uSheenSize * 0.6, sh) * uSheen * t;

  // Thin kicker rim, strongest on the shadow side.
  float fres = 1.0 - max(dot(n, v), 0.0);
  float rim = smoothstep(1.0 - uRimWidth, 1.0 - uRimWidth * 0.4, fres) * (0.25 + 0.75 * (1.0 - t));
  col += uRimColor * rim * uRimStrength;

  col *= uExposure;
  col = mix(vec3(luma(col)), col, uSaturation);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// Kuwahara: per pixel, take the mean of whichever of 4 overlapping quadrants has the
// lowest variance — edges stay crisp, flat areas become paint daubs. (2r+1)² taps,
// run at RENDER.POST_PIXEL_RATIO. Then atmosphere (haze, shaft, dust) and grade.
const postFragment = /* glsl */ `
#define MAX_R 6
uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform float uNear;
uniform float uFar;
uniform int uRadius;
uniform float uHazeFocus;
uniform float uHazeStart;
uniform float uHazeEnd;
uniform float uHaze;
uniform vec3 uHazeColor;
uniform vec2 uShaftOrigin;
uniform vec2 uShaftDir;
uniform float uShaftWidth;
uniform float uShaft;
uniform vec3 uShaftColor;
uniform float uDust;
uniform vec3 uShadowTone;
uniform vec3 uHighlightTone;
uniform float uContrast;
uniform float uCanvas;
uniform float uVignette;
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

void main() {
  // --- Kuwahara paint flattening
  vec2 texel = 1.0 / uResolution;
  vec3 m[4];
  vec3 s[4];
  for (int q = 0; q < 4; q++) { m[q] = vec3(0.0); s[q] = vec3(0.0); }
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
  for (int q = 0; q < 4; q++) {
    vec3 mean = m[q] / count;
    vec3 var = abs(s[q] / count - mean * mean);
    float sigma = var.r + var.g + var.b;
    if (sigma < best) { best = sigma; col = mean; }
  }

  // --- Depth haze (ortho depth is linear): things behind the focus fade into air.
  float depth = uNear + texture2D(tDepth, vUv).r * (uFar - uNear);
  float haze = smoothstep(uHazeStart, uHazeEnd, depth - uHazeFocus) * uHaze;
  col = mix(col, uHazeColor, haze);

  // --- Light shaft from a corner, streaked into rays, with drifting dust.
  float aspect = uResolution.x / uResolution.y;
  vec2 p = (vUv - uShaftOrigin) * vec2(aspect, 1.0);
  vec2 dir = normalize(uShaftDir);
  float along = dot(p, dir);
  float across = dot(p, vec2(-dir.y, dir.x));
  float width = uShaftWidth * (0.35 + along);
  float beam = (1.0 - smoothstep(0.0, width, abs(across)))
             * smoothstep(0.0, 0.15, along) * (1.0 - smoothstep(0.5, 1.4, along));
  float r = across / (along + 0.2);
  float rays = 0.55 + 0.45 * sin(r * 37.0 + 1.3) * sin(r * 13.0 + uTime * 0.15);
  col += uShaftColor * beam * rays * uShaft;

  vec2 px = vUv * uResolution / uPixelRatio; // CSS px
  vec2 g = (px + vec2(uTime * 5.0, -uTime * 3.0)) / 22.0;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  vec2 off = (vec2(hash12(id + 3.1), hash12(id + 7.7)) - 0.5) * 0.6;
  float mote = step(0.92, hash12(id)) * (1.0 - smoothstep(0.02, 0.07, length(f - off)));
  mote *= 0.5 + 0.5 * sin(uTime * 1.7 + hash12(id) * 40.0);
  col += uShaftColor * mote * uDust * (0.15 + beam * 2.0);

  // --- Grade: teal shadows / warm highlights, gentle S-curve.
  float lum = luma(col);
  col *= mix(uShadowTone, uHighlightTone, smoothstep(0.03, 0.45, lum));
  vec3 cc = clamp(col, 0.0, 1.0);
  col = mix(col, cc * cc * (3.0 - 2.0 * cc), uContrast);

  // --- Canvas weave, grain, vignette.
  float weave = sin(px.x * 1.9) * sin(px.y * 1.9) * 0.5 + 0.5;
  float grain = hash12(floor(px)) - 0.5;
  col *= 1.0 + (weave - 0.5) * uCanvas + grain * uCanvas * 0.6;
  vec2 q2 = vUv - 0.5;
  col *= mix(1.0, 1.0 - dot(q2, q2) * 2.4, uVignette);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createArcaneStyle() {
  const brushTex = makeBrushTexture(128, 7);

  const makeUniforms = () => ({
      uBrush: { value: brushTex },
      uBrushScale: { value: 0.6 },
      uBrushBreakup: { value: 0.4 },
      uStrokeContrast: { value: 0.32 },
      uTerminatorPos: { value: 0.05 },
      uSoftness: { value: 0.09 },
      uKey: { value: new Color(1.12, 0.98, 0.82) },
      uShadow: { value: new Color(0.17, 0.16, 0.22) },
      uSkyFill: { value: new Color(0.07, 0.22, 0.24) },
      uGroundBounce: { value: new Color(0.26, 0.14, 0.08) },
      uFill: { value: 1 },
      uTerminatorTint: { value: new Color(1.35, 0.72, 0.55) },
      uTerminator: { value: 0.7 },
      uSheen: { value: 0.18 },
      uSheenSize: { value: 0.12 },
      uRimColor: { value: new Color(0x4fe0c8) },
      uRimWidth: { value: 0.22 },
      uRimStrength: { value: 0.35 },
      uSaturation: { value: 1.08 },
      // Side key from screen-left and slightly behind: roughly half of every form falls
      // into shadow, which is what gives the references their sculpted, lit-plane look.
      uKeyDir: { value: new Vector3(-0.85, 0.75, 0.15).normalize() },
      uExposure: { value: 1 },
  });
  const surface = createSurfaceMaterial({ name: 'Arcane', fragmentShader, uniforms: makeUniforms() });
  // Environments in this look sit darker and quieter than characters (pools of light,
  // not a lit stage). Same shader, own uniforms; shares brush texture and key direction.
  const gu = makeUniforms();
  gu.uBrush = surface.uniforms.uBrush;
  gu.uKeyDir = surface.uniforms.uKeyDir;
  gu.uExposure.value = 0.55;
  gu.uSaturation.value = 0.85;
  gu.uRimStrength.value = 0;
  const ground = createSurfaceMaterial({ name: 'ArcaneGround', fragmentShader, uniforms: gu });
  const g = ground.uniforms;
  const outline = createOutlineMaterial({ color: 0x1e1210, thickness: 1, wobble: 0.35, lightWeight: 1.2 });
  const post = createPostMaterial({
    name: 'ArcanePaint',
    fragmentShader: postFragment,
    uniforms: {
      tDepth: { value: null },
      uNear: { value: 0.1 },
      uFar: { value: 200 },
      uRadius: { value: 3 },
      uHazeFocus: { value: CAMERA.DISTANCE },
      uHazeStart: { value: 2 },
      uHazeEnd: { value: 14 },
      uHaze: { value: 0.55 },
      uHazeColor: { value: new Color(0x2f4a45) },
      uShaftOrigin: { value: new Vector2(0.08, 1.05) },
      uShaftDir: { value: new Vector2(0.55, -0.85) },
      uShaftWidth: { value: 0.16 },
      uShaft: { value: 0.22 },
      uShaftColor: { value: new Color(0xffd79a) },
      uDust: { value: 0.6 },
      uShadowTone: { value: new Color(0.8, 0.97, 1.0) },
      uHighlightTone: { value: new Color(1.07, 1.0, 0.88) },
      uContrast: { value: 0.35 },
      uCanvas: { value: 0.06 },
      uVignette: { value: 0.65 },
    },
  });
  const u = surface.uniforms;
  const o = outline.uniforms;
  const p = post.uniforms;

  return {
    id: 'arcane',
    label: 'Arcane',
    blurb: 'Chiaroscuro key, coloured bounce, warm terminator, brush strokes, haze, light shaft',
    background: new Color(0x16211f),
    surface,
    ground,
    outline,
    post,
    animateOnTwos: false,
    controls: [
      { label: 'Key from side', target: u.uKeyDir.value, key: 'x', min: -1, max: 1, step: 0.01 },
      { label: 'Key height', target: u.uKeyDir.value, key: 'y', min: 0.1, max: 1.5, step: 0.01 },
      { label: 'Key front/back', target: u.uKeyDir.value, key: 'z', min: -1, max: 1, step: 0.01 },
      { label: 'Shadow edge', target: u.uTerminatorPos, key: 'value', min: -0.6, max: 0.6, step: 0.01 },
      { label: 'Edge softness', target: u.uSoftness, key: 'value', min: 0.01, max: 0.5, step: 0.01 },
      { label: 'Brush breakup', target: u.uBrushBreakup, key: 'value', min: 0, max: 1.2, step: 0.01 },
      { label: 'Stroke contrast', target: u.uStrokeContrast, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Brush scale', target: u.uBrushScale, key: 'value', min: 0.05, max: 3, step: 0.01 },
      { label: 'Shadow depth', target: u.uShadow, type: 'color' },
      { label: 'Sky fill', target: u.uSkyFill, type: 'color' },
      { label: 'Ground bounce', target: u.uGroundBounce, type: 'color' },
      { label: 'Fill amount', target: u.uFill, key: 'value', min: 0, max: 3, step: 0.01 },
      { label: 'Warm terminator', target: u.uTerminator, key: 'value', min: 0, max: 1.5, step: 0.01 },
      { label: 'Sheen', target: u.uSheen, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Rim color', target: u.uRimColor, type: 'color' },
      { label: 'Rim strength', target: u.uRimStrength, key: 'value', min: 0, max: 1.5, step: 0.01 },
      { label: 'Floor exposure', target: g.uExposure, key: 'value', min: 0.2, max: 1.2, step: 0.01 },
      { label: 'Saturation', target: u.uSaturation, key: 'value', min: 0, max: 2, step: 0.01 },
      { label: 'Line px', target: o.uThickness, key: 'value', min: 0, max: 4, step: 0.1 },
      { label: 'Paint radius', target: p.uRadius, key: 'value', min: 0, max: 6, step: 1 },
      { label: 'Haze', target: p.uHaze, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Haze color', target: p.uHazeColor, type: 'color' },
      { label: 'Light shaft', target: p.uShaft, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Shaft color', target: p.uShaftColor, type: 'color' },
      { label: 'Dust', target: p.uDust, key: 'value', min: 0, max: 2, step: 0.01 },
      { label: 'Grade contrast', target: p.uContrast, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Canvas texture', target: p.uCanvas, key: 'value', min: 0, max: 0.3, step: 0.005 },
      { label: 'Vignette', target: p.uVignette, key: 'value', min: 0, max: 1, step: 0.01 },
    ],
    dispose() {
      brushTex.dispose();
      surface.dispose();
      ground.dispose();
      outline.dispose();
      post.dispose();
    },
  };
}
