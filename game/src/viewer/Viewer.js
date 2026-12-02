import {
  ACESFilmicToneMapping,
  AnimationMixer,
  CanvasTexture,
  Clock,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  SkeletonHelper,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import GUI from 'lil-gui';
import { PLAYER, WORLD } from '../core/Constants.js';
import { AssetLoader } from '../level/AssetLoader.js';
import { PoseAdjust } from '../gameplay/PoseAdjust.js';
import { BodyHider } from '../gameplay/Outfits.js';
import { AnimPanel } from '../ui/AnimPanel.js';

const M = PLAYER.MODEL;
const TARGET = new Vector3(0, 0.98, 0); // hips height: orbit pivot
const VIEWS = {
  // name: [azimuth° (0 = facing the camera), elevation°, distance m]
  Front: [0, 4, 4.2],
  'Three-quarter': [40, 10, 4.2],
  'Left side': [90, 4, 4.2],
  'Right side': [-90, 4, 4.2],
  Back: [180, 4, 4.2],
  Top: [0, 85, 4.6],
  'Game view': [45, Math.atan(0.5) * (180 / Math.PI), 5.2], // the game's dimetric angle
  Feet: [70, 6, 1.9, 0.25],
  'Upper body': [25, 6, 1.9, 1.5],
};

/** Plays the character in place with the same pose layer + Animation panel as the game. */
export class Viewer {
  constructor(container) {
    this.renderer = new WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new Scene();
    this.scene.background = new Color(0x2b2d33);
    this.camera = new PerspectiveCamera(30, 1, 0.05, 100);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(TARGET);
    this.controls.enableDamping = true;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 12;
    this.controls.autoRotateSpeed = 1.5; // ~40 s per turn

    this.scene.add(new HemisphereLight(0xdfe8ff, 0x3a3328, 1.1));
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(-2.5, 5, 3.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -0.5, near: 0.5, far: 15 });
    this.scene.add(sun);
    this.#buildFloor();

    // Same object shape the Animation panel expects from the game's Player.
    this.preview = { mode: 'walk', paused: false, scrub: 0, playback: 1, cycleSecs: 3 };
    this.time = 0;
    this.pose = null;
    this.opts = { turntable: false, treadmill: true, skeleton: false, hair: true, beard: true, outfit: PLAYER.MODEL.OUTFIT ?? 'none' };

    this.clock = new Clock();
    this.#setView('Three-quarter');
    this.#buildViewPanel();
    window.addEventListener('resize', () => this.#resize());
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'KeyH') this.#toggle('hair');
      if (e.code === 'KeyB') this.#toggle('beard');
      if (e.code === 'KeyO') { this.opts.outfit = this.outfits.cycle() ?? 'none'; this.viewGui?.controllersRecursive().forEach((c) => c.updateDisplay()); }
      if (e.code === 'KeyT') this.#toggle('turntable');
      if (e.code === 'Space') { this.preview.paused = !this.preview.paused; e.preventDefault(); }
      const views = Object.keys(VIEWS);
      const d = /^Digit([1-9])$/.exec(e.code);
      if (d && views[d[1] - 1]) this.#setView(views[d[1] - 1]);
    });
    this.#resize();
    this.#load();
    this.renderer.setAnimationLoop(() => this.#tick());
  }

  async #load() {
    const loader = new AssetLoader(this.renderer);
    const gltf = await loader.loadModel(`${import.meta.env.BASE_URL}${M.URL}`);
    const model = gltf.scene;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.frustumCulled = false; // skinned bounds don't follow the animation
      const map = o.material.map;
      const vertexColors = !map && !!o.geometry.getAttribute('color'); // garments: per-vertex fabric colour
      o.material = new MeshStandardMaterial({ map, vertexColors, roughness: vertexColors ? 0.9 : 0.75, metalness: 0 });
    });
    this.scene.add(model);
    this.model = model;
    this.outfits = new BodyHider(model);
    this.outfits.setOutfit(this.opts.outfit === 'none' ? null : this.opts.outfit);
    this.outfitCtl = this.viewGui.__outfitFolder.add(this.opts, 'outfit', ['none', ...this.outfits.names]).name('Outfit (O)').onChange(() => this.#applyOpts());
    this.skeleton = new SkeletonHelper(model);
    this.skeleton.visible = this.opts.skeleton;
    this.scene.add(this.skeleton);

    const clip = (n) => gltf.animations.find((a) => a.name === n);
    this.mixer = new AnimationMixer(model);
    this.idleAction = this.mixer.clipAction(clip(M.IDLE_CLIP)).play();
    this.walkAction = this.mixer.clipAction(clip(M.WALK_CLIP)).play();
    this.walkBlend = 1;
    this.setMoveSpeed(PLAYER.SPEED);
    this.pose = new PoseAdjust(model, clip(M.WALK_CLIP));
    this.panel = new AnimPanel(this, {
      modes: { 'Walk in place': 'walk', 'Idle in place': 'idle', 'Walk ⇄ idle (auto)': 'cycle' },
      startOpen: true,
    });
  }

  /** Ground speed in game tiles/s → metres/s at the character's size; the walk clip follows it. */
  setMoveSpeed(tilesPerSec) {
    PLAYER.SPEED = tilesPerSec;
    this.groundMps = (tilesPerSec * WORLD.TILE_SIZE * M.HEIGHT_M) / M.HEIGHT_TILES;
    if (this.walkAction) this.walkAction.timeScale = this.groundMps / M.WALK_CLIP_MPS;
  }

  #tick() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const pv = this.preview;
    if (this.mixer) {
      if (!pv.paused) this.time += dt;
      const target = pv.mode === 'idle' ? 0 : pv.mode === 'cycle' ? 1 - (Math.floor(this.time / pv.cycleSecs) % 2) : 1;
      this.walkBlend += (target - this.walkBlend) * Math.min(1, M.BLEND_RATE * dt);
      this.walkAction.setEffectiveWeight(this.walkBlend);
      this.idleAction.setEffectiveWeight(1 - this.walkBlend);
      const active = this.walkBlend > 0.5 ? this.walkAction : this.idleAction;
      if (pv.paused) {
        for (const a of [this.idleAction, this.walkAction]) a.time = pv.scrub * a.getClip().duration;
        this.mixer.update(0);
      } else {
        this.mixer.update(dt * pv.playback);
        pv.scrub = active.time / active.getClip().duration;
      }
      this.pose.apply(this.walkBlend);
      // Treadmill: the floor slides back at walking speed, so foot sliding shows.
      if (this.opts.treadmill && !pv.paused) {
        this.floorTex.offset.y -= (this.groundMps * this.walkBlend * pv.playback * dt) / this.floorTile;
      }
    }
    this.controls.autoRotate = this.opts.turntable;
    this.controls.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  #setView(name) {
    const [az, el, dist, y = TARGET.y] = VIEWS[name];
    const a = (az * Math.PI) / 180;
    const e = (el * Math.PI) / 180;
    this.controls.target.set(0, y, 0);
    // The model faces +Z: azimuth 0 puts the camera in front of him.
    this.camera.position.set(Math.sin(a) * Math.cos(e) * dist, y + Math.sin(e) * dist, Math.cos(a) * Math.cos(e) * dist);
    this.controls.update();
  }

  #toggle(key) {
    this.opts[key] = !this.opts[key];
    this.#applyOpts();
    this.viewGui?.controllersRecursive().forEach((c) => c.updateDisplay());
  }

  #applyOpts() {
    if (this.skeleton) this.skeleton.visible = this.opts.skeleton;
    this.model?.traverse((o) => {
      if (o.isSkinnedMesh && o.name.startsWith('Hair_')) o.visible = this.opts.hair;
      if (o.isSkinnedMesh && o.name.startsWith('Beard_')) o.visible = this.opts.beard;
    });
    this.outfits?.setOutfit(this.opts.outfit === 'none' ? null : this.opts.outfit);
  }

  #buildViewPanel() {
    const gui = new GUI({ title: 'View', width: 220, autoPlace: false });
    gui.domElement.classList.add('viewer-gui');
    document.body.appendChild(gui.domElement);
    const cams = gui.addFolder('Camera  (1–9)');
    Object.keys(VIEWS).forEach((name, i) => cams.add({ go: () => this.#setView(name) }, 'go').name(`${i + 1}  ${name}`));
    const show = gui.addFolder('Show');
    show.add(this.opts, 'turntable').name('Turntable (T)');
    show.add(this.opts, 'treadmill').name('Moving floor');
    show.add(this.opts, 'skeleton').name('Skeleton').onChange(() => this.#applyOpts());
    show.add(this.opts, 'hair').name('Hair (H)').onChange(() => this.#applyOpts());
    show.add(this.opts, 'beard').name('Beard (B)').onChange(() => this.#applyOpts());
    gui.__outfitFolder = show; // the outfit picker is added once the model (and its outfit list) loads
    const back = document.createElement('a');
    back.href = `${import.meta.env.BASE_URL}`;
    back.textContent = '← Back to the game';
    back.className = 'viewer-back';
    gui.$children.append(back);
    if (window.innerWidth <= 720) gui.close(); // phones: keep the character visible
    this.viewGui = gui;
  }

  #buildFloor() {
    // Checker floor (0.5 m squares) on a canvas texture; scrolls for the treadmill.
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#5b5f69';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#4c4f58';
    g.fillRect(0, 0, 64, 64);
    g.fillRect(64, 64, 64, 64);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = tex.wrapT = RepeatWrapping;
    const size = 12;
    this.floorTile = 1; // metres per texture repeat (two 0.5 m squares)
    tex.repeat.set(size / this.floorTile, size / this.floorTile);
    this.floorTex = tex;
    const floor = new Mesh(new PlaneGeometry(size, size), new MeshStandardMaterial({ map: tex, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  #resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
