import { STYLE } from './Constants.js';

// Single source of truth for runtime state. reset() must restore a clean slate.
class GameStateImpl {
  constructor() {
    this.reset();
  }

  reset() {
    this.player = {
      position: { x: 0, z: 0 }, // world units
      moving: false,
      inside: false, // under a roof (house, garage, porches): walls cut away, roof hidden
    };
    this.styleId = STYLE.DEFAULT;
  }
}

export const GameState = new GameStateImpl();
