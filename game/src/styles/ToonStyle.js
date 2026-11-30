import { Color } from 'three';
import { createOutlineMaterial, createSurfaceMaterial } from './shared/materials.js';
import { surfaceFragmentCommon } from './shared/glsl.js';
import { makeRampTexture } from './shared/textures.js';

// TOON — classic cel shading: half-lambert lighting looked up in a stepped ramp
// texture, tinted shadows, a hard specular blob, rim light, and black ink outlines.

const fragmentShader = /* glsl */ `
${surfaceFragmentCommon}
uniform sampler2D uRamp;
uniform vec3 uShadowTint;
uniform float uSpecSize;
uniform float uSpecStrength;
uniform float uRimAmount;
uniform float uRimStrength;

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(vNormalW);
  vec3 l = normalize(uLightDir);
  vec3 v = normalize(vViewDirW);

  float halfLambert = dot(n, l) * 0.5 + 0.5;
  float band = texture2D(uRamp, vec2(halfLambert, 0.5)).r;
  vec3 col = mix(base * uShadowTint, base, band);

  vec3 h = normalize(l + v);
  float spec = step(1.0 - uSpecSize, dot(n, h)) * uSpecStrength * band;

  float rimDot = 1.0 - max(dot(n, v), 0.0);
  float rim = smoothstep(1.0 - uRimAmount - 0.01, 1.0 - uRimAmount + 0.01, rimDot) * band;

  col += spec + rim * uRimStrength * base;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createToonStyle() {
  const ramp = makeRampTexture(3, 0.02);
  const params = { bands: 3, softness: 0.02 };

  const surface = createSurfaceMaterial({
    name: 'Toon',
    fragmentShader,
    uniforms: {
      uRamp: { value: ramp },
      uShadowTint: { value: new Color(0x6a6aa8) },
      uSpecSize: { value: 0.035 },
      uSpecStrength: { value: 0.35 },
      uRimAmount: { value: 0.28 },
      uRimStrength: { value: 0.35 },
    },
  });
  const outline = createOutlineMaterial({ color: 0x15121c, thickness: 2.2 });
  const u = surface.uniforms;
  const o = outline.uniforms;
  const rebuildRamp = () => makeRampTexture(params.bands, params.softness, ramp);

  return {
    id: 'toon',
    label: 'Toon',
    blurb: 'Stepped ramp, tinted shadows, hard spec, ink outline',
    background: new Color(0xbfe3f2),
    surface,
    ground: surface,
    outline,
    post: null,
    animateOnTwos: false,
    controls: [
      { label: 'Ramp bands', target: params, key: 'bands', min: 2, max: 6, step: 1, onChange: rebuildRamp },
      { label: 'Band softness', target: params, key: 'softness', min: 0, max: 0.2, step: 0.005, onChange: rebuildRamp },
      { label: 'Shadow tint', target: u.uShadowTint, type: 'color' },
      { label: 'Spec size', target: u.uSpecSize, key: 'value', min: 0, max: 0.2, step: 0.005 },
      { label: 'Spec strength', target: u.uSpecStrength, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Rim amount', target: u.uRimAmount, key: 'value', min: 0, max: 0.8, step: 0.01 },
      { label: 'Rim strength', target: u.uRimStrength, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Outline px', target: o.uThickness, key: 'value', min: 0, max: 6, step: 0.1 },
      { label: 'Outline color', target: o.uColor, type: 'color' },
    ],
    dispose() {
      ramp.dispose();
      surface.dispose();
      outline.dispose();
    },
  };
}
