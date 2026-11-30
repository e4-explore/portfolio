import { PLAYER, STYLE } from './Constants.js';

// Single source of truth for runtime state. reset() must restore a clean slate.
class GameStateImpl {
  constructor() {
    this.reset();
  }

  reset() {
    this.player = {
      tile: { ...PLAYER.START_TILE },
      moving: false,
    };
    this.styleId = STYLE.DEFAULT;
    this.blockedTiles = new Set(); // "x,z" keys
  }

  isBlocked(x, z) {
    return this.blockedTiles.has(`${x},${z}`);
  }
}

export const GameState = new GameStateImpl();
