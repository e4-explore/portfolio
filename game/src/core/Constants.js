// Every tunable number lives here (game-creator convention: no magic numbers in logic).

export const WORLD = {
  TILES_X: 10,
  TILES_Z: 10,
  TILE_SIZE: 1,
  TILE_GAP: 0.04, // visual seam between tiles
  TILE_HEIGHT: 0.18,
  // Decorative trees placed outside the walkable grid (shows off instancing).
  BORDER_TREE_COUNT: 70,
  BORDER_RING_MIN: 1.2, // distance (tiles) beyond the grid edge
  BORDER_RING_MAX: 4.5,
  SEED: 1337,
};

export const CAMERA = {
  // Classic 2:1 "pixel-art isometric" is really dimetric: pitch = atan(1/2) ≈ 26.565°.
  // (True isometric would be atan(1/√2) ≈ 35.264°.)
  PITCH_DEG: Math.atan(0.5) * (180 / Math.PI),
  YAW_DEG: 45,
  DISTANCE: 40, // far enough that nothing clips; ortho so it doesn't affect size
  VIEW_HEIGHT: 9, // world units visible vertically at zoom 1
  ZOOM_MIN: 0.5,
  ZOOM_MAX: 3,
  ZOOM_STEP: 1.12, // per wheel notch
  PAN_KEY_SPEED: 8, // world units / second at zoom 1
  PAN_LIMIT: 9, // keep the target near the board
  CLICK_DRAG_THRESHOLD_PX: 6, // below this a press counts as a click, not a pan
  NEAR: 0.1,
  FAR: 200,
};

export const PLAYER = {
  SPEED: 2.6, // tiles / second
  TURN_SPEED: 14, // rad / second (slerp factor)
  START_TILE: { x: 4, z: 5 },
  WALK_CYCLE_HZ: 2.2,
  LIMB_SWING_RAD: 0.7,
  BOB_HEIGHT: 0.05,
  COLORS: {
    skin: 0xf2c6a0,
    shirt: 0x3f7cd9,
    pants: 0x2b2f45,
    hair: 0x3a2418,
  },
};

export const RENDER = {
  MAX_PIXEL_RATIO: 2, // cap DPR: 3x phones would quadruple fill cost for little gain
  POST_PIXEL_RATIO: 1.5, // post passes (Kuwahara etc.) are fill-bound; render them a bit lower
  MSAA_SAMPLES: 4, // for the offscreen target when a style uses post
  LIGHT_DIR: [-0.45, 1.0, 0.6], // world-space direction *towards* the sun
};

export const PERF = {
  // Budgets the debug panel warns against. Tune per target device.
  DRAW_CALL_BUDGET: 100,
  TRIANGLE_BUDGET: 250_000,
  FPS_SMOOTHING: 0.9,
  PANEL_UPDATE_MS: 250,
};

export const STYLE = {
  DEFAULT: 'toon',
  STORAGE_KEY: 'iso-style-lab:style',
};
