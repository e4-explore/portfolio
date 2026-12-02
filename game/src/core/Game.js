import { NoToneMapping, Scene, SRGBColorSpace, Timer, WebGLRenderer } from 'three';
import { EventBus, Events } from './EventBus.js';
import { CAMERA, HOUSE, IS_TOUCH, WORLD } from './Constants.js';
import { GameState } from './GameState.js';
import { CameraRig } from '../systems/CameraRig.js';
import { InputSystem } from '../systems/InputSystem.js';
import { AdaptiveResolution } from '../systems/AdaptiveResolution.js';
import { LevelBuilder } from '../level/LevelBuilder.js';
import { House } from '../level/House.js';
import { worldToFt } from '../level/geometry.js';
import { NavGrid } from '../systems/NavGrid.js';
import { Player } from '../gameplay/Player.js';
import { PostPipeline } from '../styles/post/PostPipeline.js';
import { StyleManager } from '../styles/StyleManager.js';
import { frameUniforms } from '../styles/shared/frameUniforms.js';
import { DebugPanel } from '../ui/DebugPanel.js';
import { StylePanel } from '../ui/StylePanel.js';
import { AnimPanel } from '../ui/AnimPanel.js';
import { Wardrobe } from '../systems/Wardrobe.js';
import { Desk } from '../level/Desk.js';
import { ScreenPortal } from '../systems/ScreenPortal.js';

// Orchestrator: creates systems, wires events, runs the loop. No gameplay logic here.
export class Game {
  constructor(container) {
    this.container = container;
    GameState.reset();

    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NoToneMapping; // stylized: each style owns its own color response
    this.renderer.info.autoReset = false; // count scene + post passes together
    container.appendChild(this.renderer.domElement);

    this.scene = new Scene();
    this.rig = new CameraRig();
    this.intro = { pending: false, ready: false, t: 0 };
    this.post = new PostPipeline(this.renderer);
    this.styles = new StyleManager({ scene: this.scene, renderer: this.renderer, camera: this.rig.camera, post: this.post });

    // Walking grid covers the lawn, in house-plan feet.
    const halfX = (WORLD.TILES_X * WORLD.TILE_SIZE) / 2;
    const halfZ = (WORLD.TILES_Z * WORLD.TILE_SIZE) / 2;
    const lo = worldToFt(-halfX, -halfZ, HOUSE);
    const hi = worldToFt(halfX, halfZ, HOUSE);
    this.nav = new NavGrid({ minX: lo.x, minZ: lo.z, maxX: hi.x, maxZ: hi.z });

    this.level = new LevelBuilder({ scene: this.scene, styles: this.styles, nav: this.nav });
    this.level.build();
    this.house = new House({ scene: this.scene, styles: this.styles, nav: this.nav });
    this.house.build();
    this.desk = new Desk({ scene: this.scene, styles: this.styles, nav: this.nav });
    this.desk.build();
    this.player = new Player({
      scene: this.scene,
      styles: this.styles,
      nav: this.nav,
      loadAssets: () => this.getAssets(),
      // The character brings new shader variants (skinned + textured): compile them all
      // now rather than stalling on the first switch to each style.
      onModelReady: () => {
        this.styles.precompileAll();
        this.intro.ready = true;
      },
    });

    this.input = new InputSystem({
      canvas: this.renderer.domElement,
      rig: this.rig,
      styleIds: this.styles.styles.map((s) => s.id),
    });

    this.debug = new DebugPanel(document.body, { hidden: IS_TOUCH });
    this.stylePanel = new StylePanel(document.body, this.styles.styles, { collapsed: IS_TOUCH });
    // Both panels sit in the same corner: opening one closes the other.
    this.animPanel = new AnimPanel(this.player, {
      onOpen: () => this.stylePanel.setHidden(true),
      onClose: () => this.stylePanel.setHidden(false),
    });
    EventBus.on(Events.ANIM_PANEL_TOGGLE, () => this.animPanel.toggle());
    this.wardrobe = new Wardrobe({ renderer: this.renderer, rig: this.rig, player: this.player });
    // He starts at the desk. The page you came from (?from=/path, same site only; the site root
    // when hosted under /play/house/) zooms out onto the monitor, and clicking the monitor while
    // seated goes back to it.
    this.player.sitNow(this.desk.seat);
    const from = new URLSearchParams(location.search).get('from');
    const entry = from && from.startsWith('/') && !from.startsWith('//') ? from : import.meta.env.BASE_URL !== '/' ? '/' : null;
    this.portal = new ScreenPortal({
      rig: this.rig,
      desk: this.desk,
      player: this.player,
      entry,
      isReady: () => this.intro.ready,
    });
    this.input.onPick = (px, py) => this.#pick(px, py);
    this.portal.intro();
    this.#addHelp();
    this.#addActionBar();
    this.adaptive = new AdaptiveResolution(() => this.#resize());
    EventBus.on(Events.STYLE_CHANGED, () => this.adaptive.reset());

    // The camera trails the character; panning lets go, walking or Follow (F) picks it back up.
    EventBus.on(Events.CAMERA_RECENTER, () => this.rig.resumeFollow());
    EventBus.on(Events.INPUT_CLICK_GROUND, () => this.rig.resumeFollow());
    EventBus.on(Events.CAMERA_BEHIND_TOGGLE, () => this.rig.toggleBehind(this.player));
    EventBus.on(Events.CAMERA_RESET_VIEW, () => this.rig.resetView());
    EventBus.on(Events.CAMERA_ROTATE_STEP, ({ sign }) => this.rig.rotateStep(sign));
    this.rig.centerOn(this.player.position);
    // Opening shot: start low behind the character, then pull out to the overhead view once
    // the model is in. Skipped for reduced motion.
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (CAMERA.INTRO_FLYOUT && !calm) {
      this.rig.enterBehind(this.player, { instant: true });
      this.intro.pending = true;
    }

    this.#resize();
    window.addEventListener('resize', () => this.#resize());
    // Phones: rotation and the collapsing URL bar change the visual viewport.
    window.visualViewport?.addEventListener('resize', () => this.#resize());

    this.styles.setStyle(this.styles.savedStyleId());
    this.styles.precompileAll();

    this.timer = new Timer();
    this.timer.connect(document); // pauses delta accumulation while the tab is hidden
    // setAnimationLoop: the recommended loop; pauses automatically in background tabs.
    this.renderer.setAnimationLoop((ts) => this.#tick(ts));
  }

  /** Clicks on the desk furniture: sit down, or (seated) click the screen to leave. */
  #pick(px, py) {
    if (this.portal.busy) return true; // swallow clicks while the page zooms
    if (this.wardrobe.busy) return false;
    const hit = this.desk.pick(this.rig.rayAt(px, py));
    if (!hit) return false;
    if (hit === 'screen' && this.player.seated) this.portal.exit();
    else this.player.sitAt(this.desk.seat);
    this.rig.resumeFollow();
    return true;
  }

  /** Lazy-loaded so glTF/Draco/KTX2 code isn't in the initial bundle until first use. */
  async getAssets() {
    if (!this.assets) {
      const { AssetLoader } = await import('../level/AssetLoader.js');
      this.assets = new AssetLoader(this.renderer);
    }
    return this.assets;
  }

  #tick(timestamp) {
    this.timer.update(timestamp);
    const dt = Math.min(this.timer.getDelta(), 0.1); // clamp long frames
    const t = this.timer.getElapsed();
    frameUniforms.uTime.value = t;

    this.input.update(dt);
    this.player.update(dt, t, this.styles.current.animateOnTwos);
    if (this.intro.pending && this.intro.ready && (this.intro.t += dt) > CAMERA.INTRO_HOLD_SECONDS) {
      this.intro.pending = false;
      this.rig.exitBehind();
    }
    this.rig.tick(dt, this.player);
    this.portal.update(dt);
    this.house.update(dt, this.player.position, this.rig.view);

    this.wardrobe.update(dt);

    this.renderer.info.reset();
    this.wardrobe.beforeScene();
    this.post.render(this.scene, this.rig.camera);
    this.wardrobe.render();
    this.debug.update(dt, performance.now(), this.renderer.info, this.post.screenDpr);
    this.adaptive.update(dt);
  }

  #resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.post.setSize(w, h, this.adaptive ? this.adaptive.pixelRatio() : window.devicePixelRatio);
    this.rig.setViewport(w, h);
  }

  #addHelp() {
    const el = document.createElement('div');
    el.className = 'panel help';
    el.innerHTML =
      '<b>Click</b> move · <b>Drag</b>/<b>WASD</b> pan · <b>Right-drag</b>/<b>Q E</b>/<b>twist</b> orbit · <b>Z X</b> tilt · ' +
      '<b>C</b> behind · <b>R</b> reset angle · <b>Wheel</b>/<b>pinch</b> zoom · ' +
      '<b>F</b> follow · <b>1-5</b> style · <b>H</b>/<b>B</b> hair/beard · <b>O</b> outfit · <b>N</b> animation · <b>`</b> stats';
    document.body.appendChild(el);
  }

  // Touch-friendly buttons for actions that are otherwise keyboard-only.
  #addActionBar() {
    const bar = document.createElement('div');
    bar.className = 'panel actions';
    const actions = [
      ['⟲', 'Orbit left (Q)', () => EventBus.emit(Events.CAMERA_ROTATE_STEP, { sign: -1 })],
      ['⟳', 'Orbit right (E)', () => EventBus.emit(Events.CAMERA_ROTATE_STEP, { sign: 1 })],
      ['Behind', 'Behind the character / back out (C)', () => EventBus.emit(Events.CAMERA_BEHIND_TOGGLE)],
      ['Follow', 'Follow the character (F)', () => EventBus.emit(Events.CAMERA_RECENTER)],
      ['Stats', 'Toggle stats (`)', () => this.debug.toggle()],
      ['Tweak', 'Show style controls', () => (this.animPanel.close(), this.stylePanel.toggleControls())],
      ['Anim', 'Animation tuner (N)', () => this.animPanel.toggle()],
      ['Model', 'Character viewer: the model alone, any angle', () => (location.href = `${import.meta.env.BASE_URL}viewer.html`)],
    ];
    for (const [label, title, fn] of actions) {
      const b = document.createElement('button');
      b.textContent = label;
      b.title = title;
      b.addEventListener('click', fn);
      bar.appendChild(b);
      if (label === 'Follow') {
        // Lit while the camera is on the character; dim once a pan has let go.
        const sync = (mode) => {
          const on = mode !== 'free';
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', String(on));
        };
        this.rig.onModeChange = sync;
        sync(this.rig.mode);
      }
    }
    document.body.appendChild(bar);
  }
}
