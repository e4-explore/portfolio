import GUI from 'lil-gui';
import { EventBus, Events } from '../core/EventBus.js';
import { PresetEvents, PresetStore, applyValues, serializeStyle } from './Presets.js';

/**
 * Style switcher (buttons + 1-4 hotkeys) and a live tweak panel built from the active
 * style's `controls` list. Tweaks write straight into that style's uniforms, so each
 * style is tuned independently and keeps its values when you switch away and back.
 */
export class StylePanel {
  constructor(parent, styles, { collapsed = false } = {}) {
    this.controlsOpen = !collapsed; // survives style switches (the GUI is rebuilt each time)
    this.styles = styles;
    this.el = document.createElement('div');
    this.el.className = 'panel styles';
    this.el.innerHTML = `<div class="buttons"></div><div class="blurb"></div>`;
    parent.appendChild(this.el);
    this.buttons = new Map();
    const row = this.el.querySelector('.buttons');
    styles.forEach((s, i) => {
      const b = document.createElement('button');
      b.innerHTML = `<kbd>${i + 1}</kbd>${s.label}`;
      b.addEventListener('click', () => EventBus.emit(Events.STYLE_REQUEST, { id: s.id }));
      row.appendChild(b);
      this.buttons.set(s.id, b);
    });
    this.blurb = this.el.querySelector('.blurb');
    this.gui = null;
    this.style = null;
    this.presets = new PresetStore(styles);
    this.presetUi = { name: '' };
    EventBus.on(Events.STYLE_CHANGED, ({ style }) => this.#show(style));
    EventBus.on(PresetEvents.CHANGED, () => this.#fillPresetList());
    EventBus.on(PresetEvents.STATUS, (text) => {
      if (this.statusEl) this.statusEl.textContent = text;
    });
  }

  #show(style) {
    this.buttons.forEach((b, id) => b.classList.toggle('active', id === style.id));
    this.blurb.textContent = style.blurb;
    this.gui?.destroy();
    // autoPlace off: we position it ourselves (ui.css) so the mobile layout isn't overridden.
    this.gui = new GUI({ title: `${style.label} controls`, width: 260, autoPlace: false });
    this.gui.domElement.classList.add('style-gui');
    document.body.appendChild(this.gui.domElement);
    this.style = style;
    for (const c of style.controls) this.#addControl(c);
    this.#buildPresetFolder();
    if (!this.controlsOpen) this.gui.close();
    this.gui.domElement.hidden = !!this.hidden;
    this.gui.onOpenClose((g) => {
      if (g === this.gui) this.controlsOpen = !g._closed;
    });
  }

  // Presets: save / load / pick (Artifact db), copy values, reset. Lives under the controls.
  #buildPresetFolder() {
    const style = this.style;
    const f = this.gui.addFolder('Presets');
    f.domElement.classList.add('presets');
    this.statusEl = document.createElement('div');
    this.statusEl.className = 'preset-status';
    this.statusEl.textContent = this.presets.status;
    f.$children.prepend(this.statusEl);

    if (this.presets.available) {
      f.add(this.presetUi, 'name').name('Preset name');
      f.add({ save: () => this.presets.save(style, this.presetUi.name) }, 'save').name('Save preset');
    }
    f.add({ copy: () => this.#copyValues() }, 'copy').name('Copy values (JSON)');
    f.add({ reset: () => this.#apply(this.presets.defaults.get(style.id)) }, 'reset').name('Reset to defaults');
    this.listFolder = f.addFolder('Saved');
    this.#fillPresetList();
  }

  #fillPresetList() {
    const list = this.listFolder;
    if (!list || !this.style) return;
    list.controllersRecursive().forEach((c) => c.destroy());
    list.foldersRecursive().forEach((g) => g.destroy());
    const mine = this.presets.forStyle(this.style.id);
    list.domElement.hidden = !this.presets.available;
    if (!mine.length) {
      list.add({ none: () => {} }, 'none').name('No saved presets yet').disable();
      return;
    }
    for (const p of mine) {
      const g = list.addFolder(`${p.pick ? '★ ' : ''}${p.name}`);
      g.add({ load: () => this.#apply(p.values) }, 'load').name('Load');
      if (!p.pick) g.add({ pick: () => this.presets.pick(p) }, 'pick').name('Mark as my pick');
      g.add({ del: () => this.presets.remove(p) }, 'del').name('Delete');
      g.close();
    }
  }

  #apply(values) {
    if (!values) return;
    applyValues(this.style, values);
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
    // Colour pickers edit a proxy hex, so rebuild to show the applied colours.
    this.#show(this.style);
  }

  async #copyValues() {
    const json = JSON.stringify({ style: this.style.id, values: serializeStyle(this.style) }, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      if (this.statusEl) this.statusEl.textContent = 'Copied values to the clipboard.';
    } catch {
      if (this.statusEl) this.statusEl.textContent = 'Copy was blocked. Values are logged to the console.';
      console.log(json);
    }
  }

  /** Hide the controls entirely (the animation panel uses the same corner). */
  setHidden(hidden) {
    this.hidden = hidden;
    if (this.gui) this.gui.domElement.hidden = hidden;
  }

  toggleControls() {
    if (!this.gui) return;
    this.controlsOpen = this.gui._closed;
    this.gui.openAnimated(this.controlsOpen);
  }

  #addControl(c) {
    if (c.type === 'color') {
      // Uniform Colors are linear; edit them as sRGB hex so the picker matches what you see.
      const color = c.target.isColor ? c.target : c.target.value; // accept a Color or a uniform
      const proxy = { hex: `#${color.getHexString()}` };
      this.gui.addColor(proxy, 'hex').name(c.label).onChange((v) => color.set(v));
      return;
    }
    if (c.type === 'bool') {
      this.gui.add(c.target, c.key).name(c.label).onChange(() => c.onChange?.());
      return;
    }
    this.gui
      .add(c.target, c.key, c.min, c.max, c.step)
      .name(c.label)
      .onChange(() => c.onChange?.());
  }
}
