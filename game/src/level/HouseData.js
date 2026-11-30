// A real house, from its property-assessor sketch. All numbers are plan feet:
// x runs left→right as drawn, z runs from the back of the house (0) toward the street (+).
//
// MEASURED (sketch): every outer dimension. West wing 31×30 with a 6×5 recessed entry,
// east wing 27×30, 2-car brick garage 21×22 projecting toward the street, enclosed frame
// porch 16×16 and open porch 16×12 out back, 8×6 wood deck, masonry stoop.
// GUESSED: wall/roof heights and pitch, every interior wall, door and window position.
// The assessor card has no interior layout; replace these when there are photos.

export const COLORS = {
  brick: 0xa8553f,
  siding: 0xeeeae2,
  paint: 0xe6dccb, // interior partitions
  trim: 0xf7f5f0,
  glass: 0x2f3b47,
  garageDoor: 0xe3ded4,
  roof: 0x4b4a48,
  wood: 0xb3835a,
  tile: 0xd8cdb8,
  concrete: 0xaaa59c,
  deck: 0x9a6a3e,
  post: 0xf2efe8,
};

const H = 9; // house wall height
const HP = 8; // porch wall height

/**
 * Walls. `at` is the fixed coordinate, `from`/`to` the run along the other axis.
 * axis 'x' = the wall runs along x (fixed z); axis 'z' = runs along z (fixed x).
 * `out` is the outside direction (+1/-1 on the fixed axis) for windows; 0 = interior.
 * doors: [start, end] openings (walkable). windows: [start, end, sill, head].
 * garageDoor: a closed door drawn on the wall (still blocks walking).
 */
export const WALLS = [
  // House shell
  { name: 'back', axis: 'x', at: 0, from: 0, to: 58, h: H, color: COLORS.brick, out: -1,
    doors: [[35, 41], [48.5, 51.5]], windows: [[5, 10, 3, 7], [16, 22, 3, 7]] },
  { name: 'west', axis: 'z', at: 0, from: 0, to: 30, h: H, color: COLORS.brick, out: -1,
    windows: [[6, 10, 3, 7], [19, 24, 3, 7]] },
  { name: 'front-west', axis: 'x', at: 30, from: 0, to: 25, h: H, color: COLORS.brick, out: 1,
    windows: [[4, 10, 3, 7], [15, 21, 3, 7]] },
  { name: 'entry-west', axis: 'z', at: 25, from: 25, to: 30, h: H, color: COLORS.brick, out: 1 },
  { name: 'entry-back', axis: 'x', at: 25, from: 25, to: 31, h: H, color: COLORS.brick, out: 1, doors: [[27, 30]] },
  { name: 'entry-east', axis: 'z', at: 31, from: 25, to: 30, h: H, color: COLORS.brick, out: -1 },
  { name: 'front-east', axis: 'x', at: 30, from: 31, to: 37, h: H, color: COLORS.brick, out: 1,
    windows: [[32.5, 35.5, 3, 7]] },
  { name: 'east', axis: 'z', at: 58, from: 0, to: 52, h: H, color: COLORS.brick, out: 1,
    windows: [[4, 9, 3, 7], [14, 19, 3, 7]] },
  // Garage
  { name: 'garage-front', axis: 'x', at: 52, from: 37, to: 58, h: H, color: COLORS.brick, out: 1,
    garageDoor: [39.5, 55.5, 0, 7] },
  { name: 'garage-west', axis: 'z', at: 37, from: 30, to: 52, h: H, color: COLORS.brick, out: -1, doors: [[44, 47]] },
  { name: 'garage-house', axis: 'x', at: 30, from: 37, to: 58, h: H, color: COLORS.paint, out: 0, doors: [[40, 43]] },
  // Enclosed porch (frame walls, lots of glass)
  { name: 'porch-west', axis: 'z', at: 42, from: -16, to: 0, h: HP, color: COLORS.siding, out: -1,
    windows: [[-14.5, -1.5, 2.5, 7]] },
  { name: 'porch-east', axis: 'z', at: 58, from: -16, to: 0, h: HP, color: COLORS.siding, out: 1,
    windows: [[-14.5, -1.5, 2.5, 7]] },
  { name: 'porch-back', axis: 'x', at: -16, from: 42, to: 58, h: HP, color: COLORS.siding, out: -1,
    doors: [[48.5, 51.5]], windows: [[43.5, 47.5, 2.5, 7], [52.5, 56.5, 2.5, 7]] },
  // Interior partitions (invented: bedrooms in the west wing, open plan in the east)
  { name: 'wing-divider', axis: 'z', at: 31, from: 0, to: 25, h: H, color: COLORS.paint, out: 0, doors: [[10, 15]] },
  { name: 'hall', axis: 'x', at: 15, from: 0, to: 31, h: H, color: COLORS.paint, out: 0, doors: [[6, 9], [20, 23]] },
  { name: 'bedrooms', axis: 'z', at: 13, from: 0, to: 15, h: H, color: COLORS.paint, out: 0 },
];

export const DOOR_HEAD_FT = 7;

/** Floors and flatwork: [x0, x1, z0, z1, colour, top (ft above grade)]. */
export const FLOORS = [
  [0, 58, 0, 30, COLORS.wood, 0.15],
  [37, 58, 30, 52, COLORS.concrete, 0.12],
  [42, 58, -16, 0, COLORS.tile, 0.15],
  [42, 58, -28, -16, COLORS.concrete, 0.12],
  [34, 42, -6, 0, COLORS.deck, 0.3],
  [25, 31, 25, 30, COLORS.concrete, 0.2], // stoop (sits over the house slab rect's notch)
  [38, 57, 52, 90, COLORS.concrete, 0.06], // driveway, out past the lawn edge
  [26, 30, 30, 56, COLORS.concrete, 0.06], // front walk
  [30, 38, 52, 56, COLORS.concrete, 0.06],
];

/** Open-porch posts: [x, z]. */
export const POSTS = [[42.5, -27.5], [50, -27.5], [57.5, -27.5]];

/**
 * Roofs: rect, ridge axis, eave height, pitch (rise/run), overhang, gable ends shown.
 * The garage and porch roofs run back into the main roof so their hidden ends are buried.
 */
export const ROOFS = [
  { rect: [0, 58, 0, 30], axis: 'x', eave: H, pitch: 0.5, overhang: 1.5, ends: [true, true], gable: COLORS.brick },
  { rect: [37, 58, 18, 52], axis: 'z', eave: H, pitch: 0.5, overhang: 1.5, ends: [false, true], gable: COLORS.brick },
  { rect: [42, 58, -28, 4], axis: 'z', eave: HP, pitch: 0.33, overhang: 1, ends: [true, false], gable: COLORS.siding },
];

/** Areas under a roof: standing in one cuts the walls away and lifts the roof. [x0, x1, z0, z1] */
export const INSIDE = [
  [0, 25, 0, 30],
  [25, 31, 0, 25], // west wing minus the recessed entry
  [31, 58, 0, 30],
  [37, 58, 30, 52],
  [42, 58, -28, 0], // enclosed + open porch
];
