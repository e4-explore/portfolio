import { NoToneMapping, Scene, SRGBColorSpace, Timer, WebGLRenderer } from 'three';
import { EventBus, Events } from './EventBus.js';
import { GameState } from './GameState.js';
import { CameraRig } from '../systems/CameraRig.js';
import { InputSystem } from '../systems/InputSystem.js';
import { LevelBuilder } from '../level/LevelBuilder.js';
import { Player } from '../gameplay/Player.js';
import { PostPipeline } from '../styles/post/PostPipeline.js';
import { StyleManager } from '../styles/StyleManager.js';
import { frameUniforms } from '../styles/shared/frameUniforms.js';
import { DebugPanel } from '../ui/DebugPanel.js';
import { StylePanel } from '../ui/StylePanel.js';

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
    this.post = new PostPipeline(this.renderer);
    this.styles = new StyleManager({ scene: this.scene, renderer: this.renderer, camera: this.rig.camera, post: this.post });

    this.level = new LevelBuilder({ scene: this.scene, styles: this.styles });
    this.level.build();
    this.player = new Player({ scene: this.scene, styles: this.styles });

    this.input = new InputSystem({
      canvas: this.renderer.domElement,
      rig: this.rig,
      styleIds: this.styles.styles.map((s) => s.id),
    });

    this.debug = new DebugPanel(document.body);
    this.stylePanel = new StylePanel(document.body, this.styles.styles);
    this.#addHelp();

    EventBus.on(Events.CAMERA_RECENTER, () => this.rig.centerOn(this.player.position));

    this.#resize();
    window.addEventListener('resize', () => this.#resize());

    this.styles.setStyle(this.styles.savedStyleId());
    this.styles.precompileAll();

    this.timer = new Timer();
    this.timer.connect(document); // pauses delta accumulation while the tab is hidden
    // setAnimationLoop: the recommended loop; pauses automatically in background tabs.
    this.renderer.setAnimationLoop((ts) => this.#tick(ts));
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

    this.renderer.info.reset();
    this.post.render(this.scene, this.rig.camera);
    this.debug.update(dt, performance.now(), this.renderer.info, this.post.screenDpr);
  }

  #resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.post.setSize(w, h, window.devicePixelRatio);
    this.rig.setViewport(w, h);
  }

  #addHelp() {
    const el = document.createElement('div');
    el.className = 'panel help';
    el.innerHTML =
      '<b>Click</b> move · <b>Drag</b>/<b>WASD</b> pan · <b>Wheel</b>/<b>pinch</b> zoom · ' +
      '<b>F</b> recenter · <b>1-4</b> style · <b>`</b> stats';
    document.body.appendChild(el);
  }
}
