import { PERF } from '../core/Constants.js';
import { EventBus, Events } from '../core/EventBus.js';

/**
 * FPS / frame time / draw calls / triangles / GPU resource counts.
 * Reads renderer.info (autoReset is off in Game.js so post passes are counted too).
 * DOM is updated at most every PERF.PANEL_UPDATE_MS to keep the panel itself cheap.
 * Toggle with the backtick key.
 */
export class DebugPanel {
  constructor(parent, { hidden = false } = {}) {
    this.el = document.createElement('div');
    this.el.className = `panel debug${hidden ? ' hidden' : ''}`;
    this.el.innerHTML = `
      <div class="row"><span>FPS</span><b data-k="fps">–</b></div>
      <div class="row"><span>Frame</span><b data-k="ms">–</b></div>
      <div class="row"><span>Draw calls</span><b data-k="calls">–</b></div>
      <div class="row"><span>Triangles</span><b data-k="tris">–</b></div>
      <div class="row"><span>Programs</span><b data-k="programs">–</b></div>
      <div class="row"><span>Geo / Tex</span><b data-k="mem">–</b></div>
      <div class="row"><span>Pixel ratio</span><b data-k="dpr">–</b></div>
      <div class="row"><span>Character</span><b data-k="model">loading</b></div>`;
    parent.appendChild(this.el);
    this.fields = Object.fromEntries([...this.el.querySelectorAll('[data-k]')].map((n) => [n.dataset.k, n]));
    // Shown on screen because inside an embedded page (e.g. a claude.ai Artifact) the console isn't reachable.
    EventBus.on(Events.PLAYER_MODEL, ({ status, detail }) => {
      this.fields.model.textContent = status;
      this.fields.model.title = detail ?? '';
      this.fields.model.className = status === 'fallback' ? 'bad' : '';
      if (status === 'fallback' && detail) this.fields.model.textContent = `fallback: ${String(detail).slice(0, 48)}`;
    });
    this.fps = 60;
    this.ms = 16.7;
    this.lastDom = 0;
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Backquote') this.toggle();
    });
  }

  toggle() {
    this.el.classList.toggle('hidden');
  }

  update(dt, now, info, pixelRatio) {
    if (dt > 0) {
      const a = PERF.FPS_SMOOTHING;
      this.fps = this.fps * a + (1 / dt) * (1 - a);
      this.ms = this.ms * a + dt * 1000 * (1 - a);
    }
    if (now - this.lastDom < PERF.PANEL_UPDATE_MS) return;
    this.lastDom = now;
    const { calls, triangles } = info.render;
    const f = this.fields;
    f.fps.textContent = this.fps.toFixed(0);
    f.fps.className = this.fps < 50 ? (this.fps < 30 ? 'bad' : 'warn') : '';
    f.ms.textContent = `${this.ms.toFixed(1)} ms`;
    f.calls.textContent = `${calls} / ${PERF.DRAW_CALL_BUDGET}`;
    f.calls.className = calls > PERF.DRAW_CALL_BUDGET ? 'bad' : '';
    f.tris.textContent = triangles.toLocaleString();
    f.tris.className = triangles > PERF.TRIANGLE_BUDGET ? 'bad' : '';
    f.programs.textContent = info.programs?.length ?? '–';
    f.mem.textContent = `${info.memory.geometries} / ${info.memory.textures}`;
    f.dpr.textContent = pixelRatio.toFixed(2);
  }
}
