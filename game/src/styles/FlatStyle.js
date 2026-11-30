import { Color } from 'three';
import { createSurfaceMaterial } from './shared/materials.js';
import { surfaceFragmentCommon } from './shared/glsl.js';

// FLAT / LOW-POLY — the baseline. Faceted normals from screen derivatives (so any mesh
// reads low-poly), lambert sun + hemisphere ambient. No outline, no post: this is also
// the cheapest style and the reference point for the perf panel.

const fragmentShader = /* glsl */ `
${surfaceFragmentCommon}
uniform vec3 uSky;
uniform vec3 uGround;
uniform float uAmbient;
uniform float uSun;
uniform float uFaceted;

void main() {
  vec3 base = surfaceBase();
  vec3 n = normalize(mix(normalize(vNormalW), faceNormal(vPosW), uFaceted));
  vec3 l = normalize(uLightDir);
  float ndl = max(dot(n, l), 0.0);
  vec3 hemi = mix(uGround, uSky, n.y * 0.5 + 0.5);
  vec3 col = base * (hemi * uAmbient + ndl * uSun);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function createFlatStyle() {
  const surface = createSurfaceMaterial({
    name: 'Flat',
    fragmentShader,
    uniforms: {
      uSky: { value: new Color(0xdfeeff) },
      uGround: { value: new Color(0x8a7a66) },
      uAmbient: { value: 0.55 },
      uSun: { value: 0.75 },
      uFaceted: { value: 1 },
    },
  });
  const u = surface.uniforms;

  return {
    id: 'flat',
    label: 'Flat',
    blurb: 'Faceted lambert + hemisphere ambient. Baseline: no outline, no post',
    background: new Color(0xcfd8dc),
    surface,
    ground: surface,
    outline: null,
    post: null,
    animateOnTwos: false,
    controls: [
      { label: 'Faceted', target: u.uFaceted, key: 'value', min: 0, max: 1, step: 0.01 },
      { label: 'Sun', target: u.uSun, key: 'value', min: 0, max: 2, step: 0.01 },
      { label: 'Ambient', target: u.uAmbient, key: 'value', min: 0, max: 1.5, step: 0.01 },
      { label: 'Sky', target: u.uSky, type: 'color' },
      { label: 'Ground bounce', target: u.uGround, type: 'color' },
    ],
    dispose() {
      surface.dispose();
    },
  };
}
