import { Color, Vector3 } from 'three';
import { createOutlineMaterial, createPostMaterial, createSurfaceMaterial } from './shared/materials.js';
import { surfaceFragmentCommon } from './shared/glsl.js';
import { makeBrushTexture } from './shared/textures.js';

// HADES — inked graphic-novel look (after the in-game character renders):
//  · flat local color, ONE hard-edged cool shadow tone (no gradients), its edge
//    broken by painted noise so shapes read as cut/brushed, not computed
//  · "spot blacks": the deepest shadow fills solid with ink
//  · short ink feathering strokes just inside the shadow edge
//  · a flat painted highlight shape on the most-lit planes
//  · hard, saturated rim light from one side (environment glow)
//  · heavy black contours, thicker on the shadow side, plus a post pass that
//    inks depth breaks (where an arm crosses the torso, etc.) and grades color

const fragmentShader = /* glsl */ `
${surfaceFragmentCommon}
uniform sampler2D uBrush;
uniform float uBrushScale;
uniform float uEdgeBreakup;
uniform float uShadowEdge;
uniform float uEdgeSoft;
uniform vec3 uShadowTint;
uniform float uSpotBlack;
uniform vec3 uInk;
uniform float uHighlightEdge;
uniform float uHighlight;
uniform float uFeather;
uniform float uFeatherSpacing;
uniform vec3 uRimColor;
uniform vec3 uRimDir;
uniform float uRimWidth;
uniform float uRimStrength;
uniform float uSaturation;
uniform float uValue;

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uLightDir);
  vec3 v = normalize(vViewDirW);

  // Lighting value, pushed around by painted noise so shadow shapes look hand-cut.
  float b = triplanar(uBrush, vPosW, n, uBrushScale);
  float k = dot(n, l) + (b - 0.5) * uEdgeBreakup;
  float aa = fwidth(k) * 0.75 + 1e-4;

  float soft = aa + uEdgeSoft;
  float lit = smoothstep(uShadowEdge - soft, uShadowEdge + soft, k);
  vec3 col = mix(base * uShadowTint, base, lit);

  // Flat painted highlight on the most-lit planes.
  float hi = smoothstep(uHighlightEdge - soft, uHighlightEdge + soft, k);
  col = mix(col, base * (1.0 + uHighlight), hi);

  // Ink feathering: short parallel strokes in a band just inside the shadow edge.
  vec2 sp = rotate2(worldLockedScreen(), 0.95);
  float stripe = abs(fract(sp.y / uFeatherSpacing) - 0.5) * 2.0;
  float dash = texture2D(uBrush, sp * vec2(0.006, 0.08)).r;
  float band = smoothstep(uShadowEdge - 0.45, uShadowEdge - 0.08, k) * (1.0 - lit);
  float strokes = (1.0 - smoothstep(0.22, 0.22 + fwidth(stripe) * 1.5, stripe)) * step(0.5, dash) * band;
  col = mix(col, uInk, strokes * uFeather);

  // Spot blacks: deepest shadow becomes solid ink.
  float spot = 1.0 - smoothstep(uSpotBlack - aa, uSpotBlack + aa, k);
  col = mix(col, uInk, spot);

  // Hard rim light on edges facing the rim direction.
  float fres = 1.0 - max(dot(n, v), 0.0);
  float fa = fwidth(fres) + 1e-4;
  float rim = smoothstep(1.0 - uRimWidth - fa, 1.0 - uRimWidth + fa, fres)
            * smoothstep(0.05, 0.3, dot(n, normalize(uRimDir)));
  col = mix(col, uRimColor, rim * uRimStrength);

  col *= uValue;
  col = mix(vec3(luma(col)), col, uSaturation);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// Post: ink lines where scene depth jumps (interior contours the hulls can't draw),
// then a punchy grade (saturation/contrast) and a tinted vignette.
const postFragment = /* glsl */ `
uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uNear;
uniform float uFar;
uniform float uLineWidth;
uniform float uDepthEdge;
uniform vec3 uInk;
uniform float uSaturation;
uniform float uContrast;
uniform float uVignette;
uniform vec3 uVignetteColor;
varying vec2 vUv;

float depthAt(vec2 uv) { return texture2D(tDepth, uv).r * (uFar - uNear); } // ortho: linear

void main() {
  vec2 o = uLineWidth * uPixelRatio / uResolution;
  float d = depthAt(vUv);
  float far = max(
    max(depthAt(vUv + vec2(o.x, 0.0)), depthAt(vUv - vec2(o.x, 0.0))),
    max(depthAt(vUv + vec2(0.0, o.y)), depthAt(vUv - vec2(0.0, o.y))));
  // Only the nearer side of a depth break gets the line, like a contour drawn on the object.
  float edge = smoothstep(uDepthEdge, uDepthEdge * 1.6, far - d);

  vec3 col = texture2D(tDiffuse, vUv).rgb;
  float y = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(y), col, uSaturation);
  col = max((col - 0.18) * uContrast + 0.18, 0.0); // pivot around linear mid-grey
  col = mix(col, uInk, edge);

  vec2 q = vUv - 0.5;
  col = mix(col, col * uVignetteColor, clamp(dot(q, q) * 2.5 * uVignette, 0.0, 1.0));

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createHadesStyle() {
  const brushTex = makeBrushTexture(128, 23);

  const makeUniforms = () => ({
      uBrush: { value: brushTex },
      uBrushScale: { value: 0.9 },
      uEdgeBreakup: { value: 0.45 },
      uShadowEdge: { value: 0.12 },
      uEdgeSoft: { value: 0 },
      uShadowTint: { value: new Color(0x6f6497) },
      uSpotBlack: { value: -0.45 },
      uInk: { value: new Color(0x120e16) },
      uHighlightEdge: { value: 0.82 },
      uHighlight: { value: 0.14 },
      uFeather: { value: 0.85 },
      uFeatherSpacing: { value: 4.5 },
      uRimColor: { value: new Color(0x7dffc8) },
      uRimDir: { value: new Vector3(0.9, 0.25, -0.25) },
      uRimWidth: { value: 0.3 },
      uRimStrength: { value: 0.9 },
      uSaturation: { value: 1.1 },
      uValue: { value: 1 },
  });
  const surface = createSurfaceMaterial({ name: 'Hades', fragmentShader, uniforms: makeUniforms() });
  // Floors in this look sit darker and quieter than characters so figures pop.
  // Same shader, its own uniforms: one extra material, no extra draw calls.
  const groundUniforms = makeUniforms();
  groundUniforms.uBrush = surface.uniforms.uBrush;
  groundUniforms.uValue.value = 0.62;
  groundUniforms.uSaturation.value = 0.78;
  groundUniforms.uRimStrength.value = 0;
  groundUniforms.uFeather.value = 0.4;
  const ground = createSurfaceMaterial({ name: 'HadesGround', fragmentShader, uniforms: groundUniforms });
  const g = ground.uniforms;
  // Walls are big flat planes, where the figure's hard two-tone reads as loud blotches.
  // They keep the brushed texture but in a narrow range: pale shadow, soft edge, no spot
  // blacks, no rim. Shadow edge, highlight edge and brush scale stay shared with the main sliders.
  const wallUniforms = makeUniforms();
  for (const name of ['uBrush', 'uBrushScale', 'uShadowEdge', 'uHighlightEdge']) wallUniforms[name] = surface.uniforms[name];
  wallUniforms.uEdgeBreakup.value = 0.35;
  wallUniforms.uEdgeSoft.value = 0.14;
  wallUniforms.uShadowTint.value = new Color(0xc2bdd6);
  wallUniforms.uSpotBlack.value = -2;
  wallUniforms.uFeather.value = 0.1;
  wallUniforms.uHighlight.value = 0.1;
  wallUniforms.uRimStrength.value = 0;
  wallUniforms.uValue.value = 0.84;
  wallUniforms.uSaturation.value = 0.9;
  const wall = createSurfaceMaterial({ name: 'HadesWall', fragmentShader, uniforms: wallUniforms });
  const w = wall.uniforms;
  const outline = createOutlineMaterial({ color: 0x0c090f, thickness: 3, wobble: 0.25, lightWeight: 1.4 });
  const post = createPostMaterial({
    name: 'HadesInk',
    fragmentShader: postFragment,
    uniforms: {
      tDepth: { value: null },
      uNear: { value: 0.1 },
      uFar: { value: 200 },
      uLineWidth: { value: 1.6 },
      uDepthEdge: { value: 0.1 },
      uInk: { value: new Color(0x0c090f) },
      uSaturation: { value: 1.0 },
      uContrast: { value: 1.08 },
      uVignette: { value: 0.75 },
      uVignetteColor: { value: new Color(0x1c3a34) },
    },
  });
  const u = surface.uniforms;
  const o = outline.uniforms;
  const p = post.uniforms;

  return {
    id: 'hades',
    label: 'Hades',
    blurb: 'Hard cut shadows, spot blacks, ink feathering, hard rim, heavy inked contours',
    background: new Color(0x1f3b33),
    surface,
    ground,
    wall,
    outline,
    post,
    animateOnTwos: false,
    controls: [
      { label: 'Shadow edge', target: u.uShadowEdge, key: 'value', min: -0.6, max: 0.8, step: 0.01 },
      { label: 'Edge breakup', target: u.uEdgeBreakup, key: 'value', min: 0, max: 1.2, step: 0.01 },
      { label: 'Brush scale', target: u.uBrushScale, key: 'value', min: 0.1, max: 3, step: 0.01 },
      { label: 'Shadow tint', target: u.uShadowTint, type: 'color' },
      { label: 'Spot black below', target: u.uSpotBlack, key: 'value', min: -1, max: 0.3, step: 0.01 },
      { label: 'Feather strokes', target: u.uFeather, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Feather spacing px', target: u.uFeatherSpacing, key: 'value', min: 2, max: 12, step: 0.5 },
      { label: 'Highlight above', target: u.uHighlightEdge, key: 'value', min: 0.3, max: 1.2, step: 0.01 },
      { label: 'Highlight boost', target: u.uHighlight, key: 'value', min: 0, max: 0.6, step: 0.01 },
      { label: 'Rim color', target: u.uRimColor, type: 'color' },
      { label: 'Rim width', target: u.uRimWidth, key: 'value', min: 0, max: 0.8, step: 0.01 },
      { label: 'Rim strength', target: u.uRimStrength, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Saturation', target: u.uSaturation, key: 'value', min: 0, max: 2, step: 0.01 },
      { label: 'Floor brightness', target: g.uValue, key: 'value', min: 0.2, max: 1.2, step: 0.01 },
      { label: 'Floor saturation', target: g.uSaturation, key: 'value', min: 0, max: 1.5, step: 0.01 },
      { label: 'Wall brightness', target: w.uValue, key: 'value', min: 0.4, max: 1.2, step: 0.01 },
      { label: 'Wall shadow tint', target: w.uShadowTint, type: 'color' },
      { label: 'Wall texture', target: w.uEdgeBreakup, key: 'value', min: 0, max: 1.2, step: 0.01 },
      { label: 'Wall edge softness', target: w.uEdgeSoft, key: 'value', min: 0, max: 0.5, step: 0.01 },
      { label: 'Wall ink strokes', target: w.uFeather, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Contour px', target: o.uThickness, key: 'value', min: 0, max: 8, step: 0.1 },
      { label: 'Contour shadow weight', target: o.uLightWeight, key: 'value', min: 0, max: 3, step: 0.05 },
      { label: 'Contour wobble', target: o.uWobble, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Overlap lines px', target: p.uLineWidth, key: 'value', min: 0, max: 4, step: 0.1 },
      { label: 'Overlap depth', target: p.uDepthEdge, key: 'value', min: 0.02, max: 1, step: 0.01 },
      { label: 'Grade contrast', target: p.uContrast, key: 'value', min: 0.8, max: 1.4, step: 0.01 },
      { label: 'Vignette', target: p.uVignette, key: 'value', min: 0, max: 1, step: 0.01 },
    ],
    dispose() {
      brushTex.dispose();
      surface.dispose();
      ground.dispose();
      wall.dispose();
      outline.dispose();
      post.dispose();
    },
  };
}
