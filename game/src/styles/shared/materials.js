import { BackSide, Color, ShaderMaterial } from 'three';
import { frameUniforms } from './frameUniforms.js';
import { outlineFragment, outlineVertex, postVertex, surfaceVertex } from './glsl.js';

// Factory helpers so each style module only writes its fragment shader + uniforms.

export function createSurfaceMaterial({ name, fragmentShader, uniforms = {}, defines = {} }) {
  return new ShaderMaterial({
    name,
    vertexShader: surfaceVertex,
    fragmentShader,
    uniforms: { ...frameUniforms, ...uniforms }, // frame uniforms shared by reference
    defines,
    vertexColors: true, // base color comes from vertex/instance color → one material per style
  });
}

/**
 * A textured copy of a style's surface material. A material can only hold one texture,
 * so each (style, texture) pair needs its own material, but every uniform is shared
 * *by reference* with the style's material, so the tweak panel still drives both.
 */
export function createMapVariant(surface, map) {
  return new ShaderMaterial({
    name: `${surface.name}+map`,
    vertexShader: surface.vertexShader,
    fragmentShader: surface.fragmentShader,
    uniforms: { ...surface.uniforms, map: { value: map } },
    defines: { ...surface.defines, USE_MAP: '' },
    vertexColors: false,
    side: surface.side,
  });
}

export function createOutlineMaterial({ color = 0x000000, thickness = 2, wobble = 0, boil = 0, lightWeight = 0 } = {}) {
  return new ShaderMaterial({
    name: 'Outline',
    vertexShader: outlineVertex,
    fragmentShader: outlineFragment,
    side: BackSide,
    uniforms: {
      ...frameUniforms,
      uColor: { value: new Color(color) },
      uThickness: { value: thickness },
      uWobble: { value: wobble },
      uBoil: { value: boil },
      uLightWeight: { value: lightWeight },
    },
  });
}

export function createPostMaterial({ name, fragmentShader, uniforms = {} }) {
  return new ShaderMaterial({
    name,
    vertexShader: postVertex,
    fragmentShader,
    uniforms: { ...frameUniforms, tDiffuse: { value: null }, ...uniforms },
    depthTest: false,
    depthWrite: false,
  });
}
