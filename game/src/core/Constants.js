// Every tunable number lives here (game-creator convention: no magic numbers in logic).

// Phones/tablets: coarse pointer = finger. Used for touch-specific UI and perf defaults.
export const IS_TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

export const WORLD = {
  // The lawn around the house (1 tile ≈ 4.8 ft at HOUSE.FT). The house sits at the origin.
  TILES_X: 24,
  TILES_Z: 28,
  TILE_SIZE: 1,
  TILE_GAP: 0.04, // visual seam between tiles
  TILE_HEIGHT: 0.18,
  // Decorative trees placed outside the walkable grid (shows off instancing).
  BORDER_TREE_COUNT: 90,
  BORDER_RING_MIN: 1.5, // distance (tiles) beyond the grid edge
  BORDER_RING_MAX: 6,
  TREE_SCALE: [2.6, 3.4], // props were sized for a 10-tile toy board; the house sets real scale now
  SEED: 1337,
};

export const CAMERA = {
  // Classic 2:1 "pixel-art isometric" is really dimetric: pitch = atan(1/2) ≈ 26.565°.
  // (True isometric would be atan(1/√2) ≈ 35.264°.)
  PITCH_DEG: Math.atan(0.5) * (180 / Math.PI),
  YAW_DEG: 45,
  DISTANCE: 40, // far enough that nothing clips; ortho so it doesn't affect size
  VIEW_HEIGHT: 12, // world units visible vertically at zoom 1
  FIT_WIDTH: 13, // ...but never fewer than this horizontally (keeps the house in frame in portrait)
  ZOOM_MIN: 0.5,
  ZOOM_MAX: 3,
  ZOOM_STEP: 1.12, // per wheel notch
  PAN_KEY_SPEED: 8, // world units / second at zoom 1
  PAN_LIMIT: 14, // keep the target near the lot
  CLICK_DRAG_THRESHOLD_PX: 6, // below this a press counts as a click, not a pan
  TAP_DRAG_THRESHOLD_PX: 12, // fingers wobble more than mice
  NEAR: 0.1,
  FAR: 200,
  // Orbit + tilt. Pitch is clamped so the camera never goes under the ground or straight down.
  PITCH_MIN_DEG: 8,
  PITCH_MAX_DEG: 80,
  ROTATE_DRAG_DEG_PER_PX: 0.4, // right-drag / alt-drag: horizontal = orbit
  TILT_DRAG_DEG_PER_PX: 0.25, // ...vertical = tilt
  ROTATE_KEY_DEG_PER_S: 100, // Q/E held
  TILT_KEY_DEG_PER_S: 45, // Z/X held
  KEY_NUDGE_DEG: 3, // a single tap of Q/E/Z/X
  ROTATE_STEP_DEG: 45, // ⟲ ⟳ buttons
  ORBIT_SIGN: -1, // flips every orbit input (drag, Q/E, buttons, twist); −1 felt natural in play
  FLY_SECONDS: 1.1, // eased camera moves
  FLY_OUT_SECONDS: 2.2, // behind the character → overhead
  // Behind the character: low, close, following. BEHIND_CLIP world units in front of the
  // character stay drawn; everything nearer the camera is clipped away.
  BEHIND_PITCH_DEG: 18,
  BEHIND_ZOOM: 3,
  BEHIND_CLIP: 7, // ≥ (view half-height / zoom) / sin(pitch), so the floor in front stays drawn
  FOLLOW_RATE: 3, // 1/s damping toward the character's back
  FOLLOW_TARGET_RATE: 4, // 1/s: how tightly the overhead camera trails the character
  // Opening shot: start behind the character, then pull out to the overhead view.
  INTRO_FLYOUT: false, // replaced by the desk-screen intro (ScreenPortal)
  INTRO_HOLD_SECONDS: 0.8,
};

export const PLAYER = {
  // Tiles / second. At 1.3 tiles tall, 1 tile ≈ 1.45 m for a 1.88 m (6'2") person, so 0.75 tiles/s
  // ≈ 1.08 m/s: an easy stroll. The Walk clip's rate follows this, so the feet never slide.
  SPEED: 0.75, // tuned in the Animation panel
  TURN_SPEED: 14, // rad / second (slerp factor)
  SIT_RATE: 4, // 1/s: sitting down / standing up blend
  START_FT: { x: 54.8, z: -12.65 }, // house plan feet: at the office desk (he starts seated)
  WALK_CYCLE_HZ: 2.2,
  LIMB_SWING_RAD: 0.7,
  BOB_HEIGHT: 0.05,
  COLORS: {
    skin: 0xf2c6a0,
    shirt: 0x3f7cd9,
    pants: 0x2b2f45,
    hair: 0x3a2418,
  },
  // Rigged glTF character (Blender → gltf-transform; see README "Character pipeline").
  // The primitive humanoid above is only the fallback if this fails to load.
  MODEL: {
    URL: 'assets/models/character.glb', // under public/, resolved against Vite's BASE_URL
    HEIGHT_TILES: 1.3,
    OUTFIT: 'casual', // outfit worn at start ('suit' | 'casual' | null); O cycles them. Comfy by default.
    HEIGHT_M: 1.88, // authored height in model units (6'2\" with the current hair); scale is based on this, not the bounding box
    // The Idle pose plants the soles 3.2 cm below the model origin; lift by that so they rest on the floor.
    FOOT_LIFT_M: 0.032,
    IDLE_CLIP: 'Idle',
    WALK_CLIP: 'Walk',
    // Ground speed the Walk clip was authored for, in model units (m) per second at
    // playback rate 1: measured foot travel in Blender. timeScale = actual / this.
    WALK_CLIP_MPS: 1.264, // Meshy "Walking 2" on the v2 rig: 1.475 m of hip travel per 1.167 s cycle
    BLEND_RATE: 8, // idle↔walk crossfade sharpness (damp lambda)
  },
};

// The house, built from its property-assessor sketch (see level/HouseData.js).
// Plan coordinates are feet: x to the right as drawn, z toward the street.
export const HOUSE = {
  FT: 0.21, // world units (tiles) per foot → the 1.3-tile character is about 6'2"
  ORIGIN_FT: { x: 29, z: 12 }, // plan point placed at the world origin (middle of the footprint)
  WALL_HEIGHT_FT: 9,
  WALL_THICKNESS_FT: 0.5,
  CUT_HEIGHT_FT: 1.6, // "walls down" height when cut away, like The Sims
  CUT_SPEED: 6, // walls sink/rise with this damp rate (1/s)
};

// Walking grid. Finer than the lawn tiles because doorways are only 3 ft wide.
export const NAV = {
  CELL_FT: 1,
  AGENT_RADIUS_FT: 0.9, // walls/props are inflated by this so the body never clips them
  SNAP_RADIUS_CELLS: 6, // a click on a wall or tree snaps to the nearest free spot within this
};

// Master-bedroom closet: standing in ZONE_FT (house-plan feet, in front of the two closet doors)
// offers "Change outfit"; the wardrobe view then dims the scene and lifts the character.
export const WARDROBE = {
  ZONE_FT: { x0: 0.5, x1: 11.5, z0: 11.0, z1: 15.0 },
  CHAR_HEIGHT: 1.3, // world units (PLAYER.MODEL.HEIGHT_TILES)
  FILL: 0.78, // share of the screen height the character fills
  SHIFT_X: 0.32, // frame the character left of centre (fraction of half-width) to leave room for cards
  PITCH_DEG: 10, // close-up camera, nearly eye level
  DIM: 0.72, // background dim at full open
  OPEN_SECONDS: 0.9,
  CLOSE_SECONDS: 0.8,
};

export const RENDER = {
  MAX_PIXEL_RATIO: 2, // cap DPR: 3x phones would more than double fill cost for little gain
  POST_PIXEL_RATIO: 1.5, // post passes (Kuwahara etc.) are fill-bound; render them a bit lower
  MSAA_SAMPLES: 4, // for the offscreen target when a style uses post
  LIGHT_DIR: [-0.45, 1.0, 0.6], // world-space direction *towards* the sun
};

// Adaptive resolution: drop render scale when FPS sags, recover when there's headroom.
// Mostly matters on phones, where fill rate (pixels × post passes) is the bottleneck.
export const ADAPTIVE = {
  ENABLED: true,
  START_SCALE: IS_TOUCH ? 0.75 : 1, // start phones conservatively; it scales up if it can
  MIN_SCALE: 0.5, // never below half of the capped pixel ratio...
  MIN_DPR: 1, // ...or below 1 CSS pixel per pixel
  STEP: 0.125,
  WINDOW_SEC: 2, // judge FPS over this window
  LOW_FPS: 45, // below: scale down
  HIGH_FPS: 57, // above for UP_WINDOWS windows in a row: scale up
  UP_WINDOWS: 3,
};

export const PERF = {
  // Budgets the debug panel warns against. Tune per target device.
  DRAW_CALL_BUDGET: 100,
  TRIANGLE_BUDGET: 250_000,
  FPS_SMOOTHING: 0.9,
  PANEL_UPDATE_MS: 250,
};

export const STYLE = {
  // Hades is the chosen look for the game (Dec 2026); the others stay in the lab for comparison.
  DEFAULT: 'hades',
  // v3: a fresh key so everyone starts on Hades rather than a style their browser remembered.
  STORAGE_KEY: 'iso-style-lab:style:v3',
};
