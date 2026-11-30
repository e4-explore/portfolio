import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Compressed-asset loader, ready for Blender exports.
 *
 * Pipeline we're planning for (see README "Assets"):
 *   Blender → glTF (.glb) → `gltf-transform optimize` with meshopt geometry +
 *   KTX2/UASTC (normals) or ETC1S (color) textures.
 * KTX2 stays compressed *on the GPU* (unlike PNG/WebP, which expand to raw RGBA),
 * which is the big win for VRAM and upload time on mobile.
 *
 * Decoders: three's loaders reference their own wasm via `new URL(..., import.meta.url)`,
 * so Vite bundles them automatically and they're only fetched the first time they're used.
 */
export class AssetLoader {
  constructor(renderer) {
    this.draco = new DRACOLoader();
    this.ktx2 = new KTX2Loader().detectSupport(renderer);
    this.gltf = new GLTFLoader()
      .setDRACOLoader(this.draco)
      .setKTX2Loader(this.ktx2)
      .setMeshoptDecoder(MeshoptDecoder);
    this.cache = new Map();
  }

  /** Load (and cache) a glTF. Clone `scene` per use; use SkeletonUtils.clone for rigs. */
  loadModel(url) {
    if (!this.cache.has(url)) {
      this.cache.set(url, url.endsWith('.b64.json') ? this.#loadBase64Glb(url) : this.gltf.loadAsync(url));
    }
    return this.cache.get(url);
  }

  // `{ "glb": "<base64>" }`: for hosts that won't serve .glb files (claude.ai Artifacts).
  // Decoding here avoids fetching a data: URI, which a strict CSP can block.
  async #loadBase64Glb(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const { glb } = await res.json();
    const bin = atob(glb);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return this.gltf.parseAsync(bytes.buffer, '');
  }

  loadTexture(url) {
    return this.ktx2.loadAsync(url);
  }

  dispose() {
    this.draco.dispose();
    this.ktx2.dispose();
    this.cache.clear();
  }
}
