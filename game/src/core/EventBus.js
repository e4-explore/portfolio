// Minimal pub/sub. Modules talk through events (`domain:action`), never by importing each other.
class EventBusImpl {
  constructor() {
    this.listeners = new Map();
  }

  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(fn);
    return () => this.off(event, fn);
  }

  once(event, fn) {
    const off = this.on(event, (...args) => {
      off();
      fn(...args);
    });
    return off;
  }

  off(event, fn) {
    this.listeners.get(event)?.delete(fn);
  }

  emit(event, payload) {
    this.listeners.get(event)?.forEach((fn) => fn(payload));
  }

  clear() {
    this.listeners.clear();
  }
}

export const EventBus = new EventBusImpl();

export const Events = {
  INPUT_CLICK_GROUND: 'input:click-ground', // { x, z } world coords
  PLAYER_PATH: 'player:path', // { path: [{x,z}...] } world units
  PLAYER_ARRIVED: 'player:arrived', // { position: {x, z} }
  PLAYER_INSIDE_CHANGED: 'player:inside-changed', // { inside }
  STYLE_CHANGED: 'style:changed', // { id }
  STYLE_REQUEST: 'style:request', // { id }
  CAMERA_RECENTER: 'camera:recenter',
  CAMERA_BEHIND_TOGGLE: 'camera:behind-toggle', // swing behind the character / back out
  CAMERA_RESET_VIEW: 'camera:reset-view', // back to the classic 2:1 angle
  CAMERA_ROTATE_STEP: 'camera:rotate-step', // { sign: ±1 }
  ANIM_PANEL_TOGGLE: 'ui:anim-panel-toggle',
  PLAYER_PART_TOGGLE: 'player:part-toggle', // { part: 'hair' | 'beard' }
  PLAYER_MODEL: 'player:model', // { status: 'loading' | 'ready' | 'fallback', detail? }
};
