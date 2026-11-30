// Style presets: serialize a style's tweak-panel values, apply them back, and (when the
// page runs as a claude.ai Artifact with the `db` capability) save them to a shared store
// that Claude can read and bake into the style files. Locally there is no store, so only
// "Copy values" and "Reset to defaults" are offered.

import { EventBus } from '../core/EventBus.js';

export const PresetEvents = { CHANGED: 'presets:changed', STATUS: 'presets:status' };

const COLLECTION = 'presets';

/** { label: value } for every control; colours as sRGB hex so they read like the panel. */
export function serializeStyle(style) {
  const values = {};
  for (const c of style.controls) {
    if (c.type === 'color') {
      const color = c.target.isColor ? c.target : c.target.value;
      values[c.label] = `#${color.getHexString()}`;
    } else {
      values[c.label] = c.target[c.key];
    }
  }
  return values;
}

/** Write values back into the style (unknown labels are ignored), running each onChange. */
export function applyValues(style, values) {
  for (const c of style.controls) {
    if (!(c.label in values)) continue;
    const v = values[c.label];
    if (c.type === 'color') {
      if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) continue;
      const color = c.target.isColor ? c.target : c.target.value;
      color.set(v);
    } else if (c.type === 'bool') {
      c.target[c.key] = !!v;
      c.onChange?.();
    } else {
      const n = Number(v);
      if (!Number.isFinite(n)) continue;
      c.target[c.key] = Math.min(c.max ?? n, Math.max(c.min ?? n, n));
      c.onChange?.();
    }
  }
}

export class PresetStore {
  constructor(styles) {
    this.defaults = new Map(styles.map((s) => [s.id, serializeStyle(s)]));
    this.presets = []; // [{ id, style, name, values, pick, savedAt }]
    this.db = null;
    this.status = 'Saving needs the published page. Copy values works here.';
    this.#connect();
  }

  get available() {
    return !!this.db;
  }

  forStyle(id) {
    return this.presets.filter((p) => p.style === id).sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
  }

  async #connect() {
    let db = null;
    try {
      db = (await window.claude?.use?.('db')) ?? null;
    } catch {
      db = null;
    }
    if (!db) return;
    this.db = db;
    this.#setStatus('Loading saved presets…');
    const timer = setTimeout(() => this.#setStatus("Can't reach saved presets yet."), 10_000);
    db.collection(COLLECTION).onSnapshot(
      (snap) => {
        if (!snap.metadata.fromCache) clearTimeout(timer);
        this.presets = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        this.#setStatus('Presets save to this page. Claude can read them.');
        EventBus.emit(PresetEvents.CHANGED);
      },
      (e) => {
        clearTimeout(timer);
        this.#setStatus(e.code === 'revoked' ? 'Saving is off for this view.' : `Presets unavailable (${e.code}).`);
      },
    );
    EventBus.emit(PresetEvents.CHANGED);
  }

  #setStatus(text) {
    this.status = text;
    EventBus.emit(PresetEvents.STATUS, text);
  }

  async save(style, name) {
    if (!this.db) return;
    const clean = String(name || '').trim().slice(0, 60) || `${style.label} ${new Date().toLocaleString()}`;
    try {
      await this.db.collection(COLLECTION).add({
        style: style.id,
        name: clean,
        values: serializeStyle(style),
        pick: false,
        savedAt: new Date().toISOString(),
      });
      this.#setStatus(`Saved "${clean}".`);
    } catch (e) {
      this.#setStatus(e?.code === 'invalid_argument' ? "You can view presets but can't save them." : `Save failed (${e?.code ?? 'error'}).`);
    }
  }

  async remove(preset) {
    if (!this.db) return;
    try {
      await this.db.doc(`${COLLECTION}/${preset.id}`).delete();
      this.#setStatus(`Deleted "${preset.name}".`);
    } catch (e) {
      this.#setStatus(`Delete failed (${e?.code ?? 'error'}).`);
    }
  }

  /** One pick per style: the preset Claude should bake into the style file. */
  async pick(preset) {
    if (!this.db) return;
    try {
      for (const p of this.forStyle(preset.style)) {
        const want = p.id === preset.id;
        if (!!p.pick !== want) await this.db.doc(`${COLLECTION}/${p.id}`).update({ pick: want });
      }
      this.#setStatus(`"${preset.name}" is your pick for this style.`);
    } catch (e) {
      this.#setStatus(`Couldn't mark the pick (${e?.code ?? 'error'}).`);
    }
  }
}
