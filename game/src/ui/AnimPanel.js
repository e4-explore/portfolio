import GUI from 'lil-gui';
import { PLAYER } from '../core/Constants.js';
import { EventBus, Events } from '../core/EventBus.js';
import { POSE_DEFAULTS } from '../gameplay/PoseAdjust.js';

// Only differences from POSE_DEFAULTS are stored, so new defaults reach everyone; bump on a reset of defaults.
const STORAGE_KEY = 'iso-style-lab:pose:v2';

/**
 * Animation tuner: live sliders for the PoseAdjust layer (posture, shoulders, arms, hands,
 * legs, walk swing) plus preview controls (idle / walk in place, pause + scrub, playback speed,
 * move speed). Values persist in this browser; "Copy values" gives the JSON to bake into the clips.
 */
export class AnimPanel {
  constructor(player, { onOpen, onClose, modes, startOpen = false } = {}) {
    this.player = player;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.values = { ...POSE_DEFAULTS, ...load() };
    this.speed = { moveSpeed: PLAYER.SPEED };
    this.speedDefault = PLAYER.SPEED;
    this.blendDefault = PLAYER.MODEL.BLEND_RATE;

    const gui = new GUI({ title: 'Animation', width: 270, autoPlace: false });
    gui.domElement.classList.add('style-gui', 'anim-gui');
    document.body.appendChild(gui.domElement);
    this.gui = gui;

    const pv = player.preview;
    const prev = gui.addFolder('Preview');
    prev.add(pv, 'mode', modes ?? { 'Follow movement': 'auto', 'Idle in place': 'idle', 'Walk in place': 'walk', 'Walk ⇄ idle (auto)': 'cycle' }).name('Show').listen();
    prev.add({ go: () => (pv.mode = pv.mode === 'walk' ? 'idle' : 'walk') }, 'go').name('▶ Start / stop walking');
    prev.add(pv, 'cycleSecs', 1, 8, 0.5).name('Auto: switch every (s)');
    prev.add(PLAYER.MODEL, 'BLEND_RATE', 1, 20, 0.5).name('Transition speed');
    prev.add(pv, 'paused').name('Pause');
    prev.add(pv, 'scrub', 0, 1, 0.001).name('Timeline').listen().onChange(() => (pv.paused = true));
    prev.add(pv, 'playback', 0.1, 2, 0.05).name('Playback speed');
    prev
      .add(this.speed, 'moveSpeed', 0.5, 2, 0.05)
      .name('Move speed (tiles/s)')
      .onChange((s) => player.setMoveSpeed(s));

    const S = (f, key, label, min, max, step = 0.5) =>
      f.add(this.values, key, min, max, step).name(label).onChange(() => this.#changed());
    const body = gui.addFolder('Posture');
    S(body, 'chestLift', 'Chest lift °', -15, 15);
    S(body, 'lean', 'Lean forward °', -15, 15);
    S(body, 'chinUp', 'Chin up °', -20, 20);
    S(body, 'headTurn', 'Head turn °', -30, 30);
    const arms = gui.addFolder('Shoulders & arms');
    S(arms, 'shoulderDown', 'Shoulders down °', -20, 20);
    S(arms, 'shoulderBack', 'Shoulders back °', -20, 20);
    S(arms, 'armsIn', 'Arms in °', -20, 20);
    S(arms, 'elbowBend', 'Elbow bend °', -20, 30);
    S(arms, 'wristIn', 'Wrists in °', -30, 30);
    S(arms, 'rightShoulderDown', 'Right shoulder down °', -15, 15);
    const hands = gui.addFolder('Hands');
    S(hands, 'fingerCurl', 'Finger curl °', -10, 45);
    S(hands, 'curlGradient', 'More curl toward pinky °', 0, 25);
    S(hands, 'thumbCurl', 'Thumb curl °', -15, 40);
    S(hands, 'fingerSpread', 'Finger spread °', -5, 15);
    const legs = gui.addFolder('Legs');
    S(legs, 'stanceWidth', 'Stance width °', -5, 5, 0.25);
    const walk = gui.addFolder('Walk only');
    S(walk, 'walkLean', 'Lean forward °', -15, 15);
    S(walk, 'walkShoulderBack', 'Shoulders back °', -20, 20);
    S(walk, 'walkArmBack', 'Arm swing back °', -15, 25);
    S(walk, 'walkRightShoulderDown', 'Right shoulder down °', -15, 15);
    S(walk, 'armSwing', 'Upper-arm swing ×', 0, 2, 0.05);
    S(walk, 'forearmSwing', 'Forearm swing ×', 0, 2, 0.05);
    S(walk, 'legSwing', 'Leg swing ×', 0, 2, 0.05);

    const out = gui.addFolder('Save');
    this.statusEl = document.createElement('div');
    this.statusEl.className = 'preset-status';
    this.statusEl.textContent = 'Changes stay in this browser. Copy values to send them for baking.';
    out.$children.prepend(this.statusEl);
    out.add({ copy: () => this.#copy() }, 'copy').name('Copy values (JSON)');
    out.add({ reset: () => this.#reset() }, 'reset').name('Reset to defaults');

    gui.close();
    gui.domElement.hidden = true; // shown in place of the style controls (same corner)
    if (startOpen) queueMicrotask(() => this.toggle());
    gui.onOpenClose((g) => g === gui && gui._closed && this.close());
    this.#attach();
    EventBus.on(Events.PLAYER_MODEL, ({ status }) => status === 'ready' && this.#attach());
  }

  #attach() {
    if (this.player.pose) this.player.pose.values = this.values; // shared object: sliders act live
  }

  #changed() {
    try {
      const diff = Object.fromEntries(Object.entries(this.values).filter(([k, v]) => v !== POSE_DEFAULTS[k]));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(diff));
    } catch {
      /* storage unavailable — values still apply for this session */
    }
  }

  #reset() {
    Object.assign(this.values, POSE_DEFAULTS);
    this.speed.moveSpeed = this.speedDefault;
    this.player.setMoveSpeed(this.speedDefault);
    Object.assign(this.player.preview, { mode: this.player.preview.mode === 'auto' ? 'auto' : 'walk', paused: false, playback: 1, cycleSecs: 3 });
    PLAYER.MODEL.BLEND_RATE = this.blendDefault;
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
    this.#changed();
    this.statusEl.textContent = 'Back to the defaults.';
  }

  async #copy() {
    const changed = Object.fromEntries(Object.entries(this.values).filter(([k, v]) => v !== POSE_DEFAULTS[k]));
    const json = JSON.stringify({ pose: changed, moveSpeed: this.speed.moveSpeed }, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      this.statusEl.textContent = 'Copied. Paste it to Claude to bake into the clips.';
    } catch {
      this.statusEl.textContent = 'Copy was blocked. Values are logged to the console.';
      console.log(json);
    }
  }

  get isOpen() {
    return !this.gui.domElement.hidden;
  }

  toggle() {
    if (this.isOpen) return this.close();
    this.gui.domElement.hidden = false;
    this.gui.open();
    this.onOpen?.();
  }

  close() {
    if (!this.isOpen) return;
    this.gui.domElement.hidden = true;
    if (!this.gui._closed) this.gui.close();
    this.onClose?.();
  }
}

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return Object.fromEntries(Object.entries(v).filter(([k, x]) => k in POSE_DEFAULTS && typeof x === 'number'));
  } catch {
    return {};
  }
}
