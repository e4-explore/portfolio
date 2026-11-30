import GUI from 'lil-gui';
import { EventBus, Events } from '../core/EventBus.js';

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
    EventBus.on(Events.STYLE_CHANGED, ({ style }) => this.#show(style));
  }

  #show(style) {
    this.buttons.forEach((b, id) => b.classList.toggle('active', id === style.id));
    this.blurb.textContent = style.blurb;
    this.gui?.destroy();
    // autoPlace off: we position it ourselves (ui.css) so the mobile layout isn't overridden.
    this.gui = new GUI({ title: `${style.label} controls`, width: 260, autoPlace: false });
    this.gui.domElement.classList.add('style-gui');
    document.body.appendChild(this.gui.domElement);
    for (const c of style.controls) this.#addControl(c);
    if (!this.controlsOpen) this.gui.close();
    this.gui.onOpenClose((g) => {
      if (g === this.gui) this.controlsOpen = !g._closed;
    });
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
