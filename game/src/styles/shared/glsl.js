// GLSL shared by every style. Styles import these strings; nothing here is style-specific.

// Surface vertex shader. Built from three's own chunks so it automatically supports
// InstancedMesh (instanceMatrix + instanceColor) and SkinnedMesh (future Blender rigs).
export const surfaceVertex = /* glsl */ `
#include <common>
#include <color_pars_vertex>
#include <skinning_pars_vertex>

varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vViewDirW;
#ifdef USE_MAP
  varying vec2 vMapUv; // base-colour texture (characters); props keep vertex colour
#endif

void main() {
  #ifdef USE_MAP
    vMapUv = uv;
  #endif
  #include <color_vertex>
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>

  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  vPosW = wp.xyz;
  vNormalW = inverseTransformDirection(transformedNormal, viewMatrix);
  // Orthographic: every pixel looks along the camera's -Z, so the view dir is constant.
  vViewDirW = isOrthographic
    ? normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]))
    : normalize(cameraPosition - wp.xyz);
}
`;

// Uniform declarations + helpers available to every surface fragment shader.
export const surfaceFragmentCommon = /* glsl */ `
#include <common>
#include <color_pars_fragment>

uniform float uTime;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform vec3 uLightDir;
uniform vec2 uScreenOrigin;
uniform float uZoom;

varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vViewDirW;

#ifdef USE_MAP
  uniform sampler2D map; // sRGB texture: the GPU decodes to linear on sampling
  varying vec2 vMapUv;
#endif

// Unlit base colour: the texture when the material variant has one (see
// StyleManager.#surfaceFor), otherwise vertex/instance colour. Styles do all lighting.
vec3 surfaceBase() {
  #ifdef USE_MAP
    return texture2D(map, vMapUv).rgb;
  #else
    return vColor.rgb;
  #endif
}

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Faceted normal from screen derivatives: low-poly look regardless of mesh normals.
vec3 faceNormal(vec3 posW) { return normalize(cross(dFdx(posW), dFdy(posW))); }

// World-locked screen coordinates in CSS pixels at zoom 1 (see frameUniforms).
vec2 worldLockedScreen() {
  return (gl_FragCoord.xy - uScreenOrigin) / (uPixelRatio * uZoom);
}

vec2 rotate2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c) * p;
}

// Sample a tiling noise texture by world position, blended by normal: lets painterly
// breakup wrap any mesh without UVs.
float triplanar(sampler2D tex, vec3 p, vec3 n, float scale) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= (w.x + w.y + w.z);
  return texture2D(tex, p.zy * scale).r * w.x
       + texture2D(tex, p.xz * scale).r * w.y
       + texture2D(tex, p.xy * scale).r * w.z;
}
`;

// Inverted-hull outline: back faces pushed out along the screen-space normal by a
// constant number of pixels (independent of zoom). Optional "wobble" varies width
// along the line and "boil" re-randomizes it a few times a second, like hand inking.
export const outlineVertex = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>

uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uTime;
uniform float uThickness; // CSS pixels
uniform float uWobble;    // 0..1
uniform float uBoil;      // re-rolls per second (0 = static)
uniform vec3 uLightDir;
uniform float uLightWeight; // 0 = even width; >0 = heavier line on the side facing away from the light

void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>

  vec3 nV = normalize(transformedNormal);
  #ifdef FLIP_SIDED
    nV = -nV; // BackSide materials get flipped normals from three; we want the outward one
  #endif
  vec2 dir = (projectionMatrix * vec4(nV, 0.0)).xy;
  dir = dir / max(length(dir), 1e-5);

  float frame = uBoil > 0.0 ? floor(uTime * uBoil) : 0.0;
  float n = sin(dot(position, vec3(12.9898, 78.233, 37.719)) * 3.0 + frame * 1.7);
  float width = uThickness * (1.0 + uWobble * n);
  vec3 nW = inverseTransformDirection(nV, viewMatrix);
  width *= 1.0 + uLightWeight * (0.5 - 0.5 * dot(nW, normalize(uLightDir)));

  gl_Position.xy += dir * width * uPixelRatio * gl_Position.w * 2.0 / uResolution;
}
`;

export const outlineFragment = /* glsl */ `
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
}
`;

// Fullscreen-triangle vertex shader for post passes.
export const postVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;
