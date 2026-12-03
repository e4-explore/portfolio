// A real house, in plan feet: x runs left→right as drawn (bedroom end → garage end),
// z runs from the back of the house (0) toward the street (+).
//
// MEASURED (assessor sketch): every outer dimension. West wing 31×30 with a 6×5 recessed
// entry, east wing 27×30, 2-car brick garage 21×22 toward the street, office (the old
// enclosed porch) 16×16 and screened porch 16×12 out back, 8×6 wood deck, masonry stoop.
// FROM THE OWNER + PHOTOS (house plan revision 17): every interior wall, door, window,
// floor and wall finish. Sizes inside are estimates until the rooms are measured.
// GUESSED: wall/roof heights and pitch.

export const COLORS = {
  brick: 0xa8553f,
  brickPainted: 0xebe7de, // old back wall, painted, seen from the office
  siding: 0xd8c8a6, // tan vinyl on the office and screened porch
  paint: 0xf0eee8, // most interior walls
  charcoal: 0x3c3e42, // living room TV wall
  navy: 0x223a57, // master bedroom accent wall
  bathBrown: 0x6e4c34, // master bath walls
  garageWall: 0xcdc4b3,
  trim: 0xf7f5f0,
  glass: 0x2f3b47,
  garageDoor: 0xe3ded4,
  closetDoor: 0xf6f3ec,
  frontDoor: 0x1c1d20,
  roof: 0x4b4a48,
  // floors
  lvp: 0xc8baa3, // light gray-oak plank (2025)
  lvpDark: 0x7d7166, // office plank
  tile: 0xddd1ba, // beige ceramic
  redWood: 0x9a5638, // bedroom 3
  concrete: 0xaaa59c,
  sealed: 0x9aa1a6, // screened porch
  deck: 0x9a6a3e,
  stairDark: 0x2c2b2a,
  // built-ins
  cabinet: 0xf1ece0,
  counterTop: 0x1f2022,
  stainless: 0xa8acb0,
  appliance: 0xf3f3f1,
  stone: 0xe4ded3,
  firebox: 0x1b1b1d,
  post: 0xf2efe8,
};
const C = COLORS;

const H = 9; // house wall height
const HP = 8; // office / porch wall height
const DOOR = 7; // door head

/**
 * Walls. `at` is the fixed coordinate, `from`/`to` the run along the other axis.
 * axis 'x' = the wall runs along x (fixed z); axis 'z' = runs along z (fixed x).
 * `colors`: [face toward −at, face toward +at]. `out`: which side is outdoors (−1/+1), 0 = interior.
 * doors:   [a, b, leaf?]                   walkable gap with a header (≥ 3 ft so the walker fits).
 *          leaf: { type: 'single'|'french', hinge: 'a'|'b', swing: −1|+1 (side it opens to), color, glass, screen }
 *          drawn standing open against the swing side; no leaf = a plain opening
 * windows: [a, b, sill, head, cols, rows]  glass in the wall, mullions cols × rows
 * holes:   [a, b, sill, head]              open, not walkable (pass-through, screens)
 * insets:  [a, b, y0, y1, side, color]     a flat panel on one face (closed closet doors)
 * t: thickness (default HOUSE.WALL_THICKNESS_FT). h: height.
 */
export const WALLS = [
  // ---- Exterior, main house ----
  { name: 'back-master', axis: 'x', at: 0, from: 0, to: 16, h: H, colors: [C.brick, C.paint], out: -1,
    windows: [[4, 9, 3, 7, 2, 1]] },
  { name: 'back-mbath', axis: 'x', at: 0, from: 16, to: 25, h: H, colors: [C.brick, C.bathBrown], out: -1,
    windows: [[20.5, 22.5, 5, 7, 1, 1]] },
  { name: 'back-living', axis: 'x', at: 0, from: 25, to: 42, h: H, colors: [C.brick, C.paint], out: -1,
    windows: [[28, 36, 2.2, 7, 5, 3]] },
  { name: 'back-dining', axis: 'x', at: 0, from: 42, to: 58, h: H, colors: [C.brickPainted, C.paint], out: -1,
    doors: [[48.5, 53.5, { type: 'french', swing: -1, color: C.trim, glass: true }]] }, // French doors into the office
  { name: 'west-master', axis: 'z', at: 0, from: 0, to: 17.5, h: H, colors: [C.brick, C.paint], out: -1,
    windows: [[4, 9, 3, 7, 2, 1]] },
  { name: 'west-bed2', axis: 'z', at: 0, from: 17.5, to: 30, h: H, colors: [C.brick, C.paint], out: -1,
    windows: [[21, 26, 3, 7, 2, 1]] },
  { name: 'front-bed2', axis: 'x', at: 30, from: 0, to: 12, h: H, colors: [C.paint, C.brick], out: 1,
    windows: [[4, 9, 3, 7, 2, 1]] },
  { name: 'front-bed3', axis: 'x', at: 30, from: 12, to: 25, h: H, colors: [C.paint, C.brick], out: 1,
    windows: [[16, 22, 3, 7, 2, 1]] },
  { name: 'entry-west', axis: 'z', at: 25, from: 25, to: 30, h: H, colors: [C.paint, C.brick], out: 1 },
  { name: 'entry-back', axis: 'x', at: 25, from: 25, to: 31, h: H, colors: [C.paint, C.brick], out: 1,
    doors: [[26.6, 29.6, { type: 'single', hinge: 'a', swing: -1, color: C.frontDoor }]], windows: [[25.8, 26.5, 0.6, 7, 1, 3], [29.7, 30.4, 0.6, 7, 1, 3]] }, // door + sidelights
  { name: 'entry-east', axis: 'z', at: 31, from: 25, to: 30, h: H, colors: [C.brick, C.paint], out: -1 },
  { name: 'front-nook', axis: 'x', at: 30, from: 31, to: 37, h: H, colors: [C.paint, C.brick], out: 1,
    windows: [[32.5, 35.5, 3, 7, 1, 2]] },
  { name: 'east-dining', axis: 'z', at: 58, from: 0, to: 18.5, h: H, colors: [C.paint, C.brick], out: 1 },
  { name: 'east-kitchen', axis: 'z', at: 58, from: 18.5, to: 30, h: H, colors: [C.paint, C.brick], out: 1,
    windows: [[21, 26, 4, 7, 2, 1]] },
  // ---- Garage (no side door: the overhead door and the door into the kitchen) ----
  { name: 'garage-house', axis: 'x', at: 30, from: 37, to: 58, h: H, colors: [C.paint, C.garageWall], out: 0,
    doors: [[38.5, 41.5, { type: 'single', hinge: 'a', swing: 1 }]] },
  { name: 'garage-west', axis: 'z', at: 37, from: 30, to: 52, h: H, colors: [C.brick, C.garageWall], out: -1 },
  { name: 'garage-east', axis: 'z', at: 58, from: 30, to: 52, h: H, colors: [C.garageWall, C.brick], out: 1 },
  { name: 'garage-front', axis: 'x', at: 52, from: 37, to: 58, h: H, colors: [C.garageWall, C.brick], out: 1,
    garageDoor: [39.5, 55.5, 0, 7] },
  // ---- Office (old enclosed porch) ----
  { name: 'office-west', axis: 'z', at: 42, from: -16, to: 0, h: HP, colors: [C.siding, C.paint], out: -1,
    doors: [[-8.5, -5.5]], windows: [[-11.5, -8.5, 0.15, 7, 1, 1]] }, // slider to the deck: fixed pane + open half
  { name: 'office-east', axis: 'z', at: 58, from: -16, to: 0, h: HP, colors: [C.paint, C.siding], out: 1,
    windows: [[-15, -1, 2.5, 7, 5, 1]] },
  { name: 'office-back', axis: 'x', at: -16, from: 42, to: 58, h: HP, colors: [C.siding, C.paint], out: 0,
    // Four-panel slider to the porch (photo): fixed glass each end, the two middle panels slide;
    // the right-middle one is drawn open so you can walk through.
    doors: [[49.6, 52.6]], windows: [[43.6, 46.6, 0.15, 7, 1, 1], [46.6, 49.6, 0.15, 7, 1, 1], [52.6, 55.6, 0.15, 7, 1, 1]] },
  // ---- Screened porch: knee wall, posts, screens ----
  { name: 'porch-west', axis: 'z', at: 42, from: -28, to: -16, h: HP, colors: [C.siding, C.siding], out: -1,
    holes: [[-27.5, -22.2, 2.5, 7.2], [-21.8, -16.5, 2.5, 7.2]] },
  { name: 'porch-east', axis: 'z', at: 58, from: -28, to: -16, h: HP, colors: [C.siding, C.siding], out: 1,
    holes: [[-27.5, -22.2, 2.5, 7.2], [-21.8, -16.5, 2.5, 7.2]] },
  { name: 'porch-back', axis: 'x', at: -28, from: 42, to: 58, h: HP, colors: [C.siding, C.siding], out: -1,
    doors: [[48.5, 51.5, { type: 'single', hinge: 'a', swing: -1, color: C.trim, screen: true }]], holes: [[42.5, 48, 2.5, 7.2], [52, 57.5, 2.5, 7.2]] },

  // ---- Interior: bedroom wing ----
  { name: 'master-front', axis: 'x', at: 15, from: 0, to: 16, h: H, colors: [C.paint, C.paint], out: 0,
    doors: [[12.8, 15.8, { type: 'single', hinge: 'b', swing: -1 }]], insets: [[0.6, 5.6, 0, 7, -1, C.closetDoor], [6.4, 11.4, 0, 7, -1, C.closetDoor]] },
  { name: 'master-bath-wall', axis: 'z', at: 16, from: 0, to: 7, h: H, colors: [C.navy, C.bathBrown], out: 0,
    doors: [[1.5, 4.5, { type: 'single', hinge: 'a', swing: 1 }]] },
  { name: 'master-main-bath', axis: 'z', at: 16, from: 7, to: 15, h: H, colors: [C.navy, C.paint], out: 0 },
  { name: 'bath-split', axis: 'x', at: 7, from: 16, to: 25, h: H, colors: [C.bathBrown, C.paint], out: 0 },
  { name: 'hall-back', axis: 'x', at: 15, from: 16, to: 25, h: H, colors: [C.paint, C.paint], out: 0,
    doors: [[16.6, 19.6, { type: 'single', hinge: 'a', swing: -1 }]] }, // main bath
  { name: 'living-west-mbath', axis: 'z', at: 25, from: 0, to: 7, h: H, colors: [C.bathBrown, C.charcoal], out: 0 },
  { name: 'living-west-bath', axis: 'z', at: 25, from: 7, to: 15, h: H, colors: [C.paint, C.charcoal], out: 0 },
  { name: 'closet-back', axis: 'x', at: 17.5, from: 0, to: 12, h: H, colors: [C.paint, C.paint], out: 0 },
  { name: 'bed2-east', axis: 'z', at: 12, from: 15, to: 30, h: H, colors: [C.paint, C.paint], out: 0,
    doors: [[18, 21, { type: 'single', hinge: 'b', swing: -1 }]] }, // bedroom 2, off the end-of-hall alcove
  { name: 'hall-closets', axis: 'x', at: 18.5, from: 16.5, to: 25, h: H, colors: [C.paint, C.paint], out: 0,
    insets: [[17, 19.3, 0, 7, -1, C.closetDoor], [19.8, 24.7, 0, 7, -1, C.closetDoor]] },
  { name: 'alcove-side', axis: 'z', at: 16.5, from: 18.5, to: 21, h: H, colors: [C.paint, C.paint], out: 0 },
  { name: 'closet-split', axis: 'z', at: 19.5, from: 18.5, to: 21, h: H, colors: [C.paint, C.paint], out: 0 },
  { name: 'bed3-back', axis: 'x', at: 21, from: 12, to: 25, h: H, colors: [C.paint, C.paint], out: 0,
    doors: [[12.8, 15.8, { type: 'single', hinge: 'a', swing: 1 }]] }, // bedroom 3, set back in the alcove
  { name: 'bed3-foyer', axis: 'z', at: 25, from: 18.5, to: 25, h: H, colors: [C.paint, C.paint], out: 0 },

  // ---- Interior: living, stair, kitchen ----
  { name: 'living-walkway', axis: 'x', at: 15, from: 31, to: 43, h: H, colors: [C.paint, C.paint], out: 0,
    holes: [[33, 40.5, 3.5, 8]] }, // pass-through with a ledge
  { name: 'stair-halfwall', axis: 'z', at: 31, from: 18.5, to: 25, h: 3.3, colors: [C.paint, C.paint], out: 0 },
  { name: 'stair-rail-side', axis: 'z', at: 34.5, from: 18.5, to: 29, h: 3, t: 0.25, colors: [C.trim, C.trim], out: 0 },
  { name: 'stair-rail-end', axis: 'x', at: 29, from: 31, to: 34.5, h: 3, t: 0.25, colors: [C.trim, C.trim], out: 0 },
  { name: 'fridge-pier', axis: 'z', at: 43.5, from: 27.5, to: 30, h: H, colors: [C.paint, C.paint], out: 0 },
];

export const DOOR_HEAD_FT = DOOR;

/**
 * Room floors and outdoor flatwork: [x0, x1, z0, z1, colour, top (ft above grade), pattern?].
 * Patterns: 'plank' (6 in boards along x, staggered joints), 'strip' (narrow wood strips),
 * 'tile' (12 in squares), 'deck' (boards along x with gaps), 'slab' (control joints).
 * Plank rows and joints sit on one house-wide grid, so open rooms read as one floor.
 */
export const FLOORS = [
  [0, 16, 0, 15, C.lvp, 0.15, 'plank'], // master
  [0, 12, 15, 17.5, C.lvp, 0.15, 'plank'], // master closets
  [16, 25, 0, 7, C.tile, 0.16, 'tile'], // master bath
  [16, 25, 7, 15, C.tile, 0.16, 'tile'], // main bath
  [0, 12, 17.5, 30, C.lvp, 0.15, 'plank'], // bedroom 2
  [12, 25, 21, 30, C.redWood, 0.15, 'strip'], // bedroom 3
  [12, 25, 15, 18.5, C.lvp, 0.15, 'plank'], // hall
  [12, 16.5, 18.5, 21, C.lvp, 0.15, 'plank'], // end-of-hall alcove
  [16.5, 25, 18.5, 21, C.lvp, 0.15, 'plank'], // hall closets
  [25, 31, 15, 25, C.lvp, 0.15, 'plank'], // foyer
  [25, 44, 0, 15, C.lvp, 0.15, 'plank'], // living
  [31, 44, 15, 18.5, C.lvp, 0.15, 'plank'], // walkway
  [34.5, 40, 18.5, 30, C.lvp, 0.15, 'plank'], // sitting nook
  [31, 34.5, 29, 30, C.lvp, 0.15, 'plank'], // under the front window, past the stair
  [44, 58, 0, 18.5, C.lvp, 0.15, 'plank'], // dining
  [40, 58, 18.5, 30, C.lvp, 0.15, 'plank'], // kitchen
  [37, 58, 30, 52, C.concrete, 0.12, 'slab'], // garage
  [42, 58, -16, 0, C.lvpDark, 0.15, 'plank'], // office
  [42, 58, -28, -16, C.sealed, 0.12], // screened porch
  [36, 42, -13, -5, C.deck, 0.6, 'deck'], // deck, off the office slider
  [25, 31, 25, 30, C.concrete, 0.2], // stoop
  [38, 57, 52, 90, C.concrete, 0.06, 'slab'], // driveway, out past the lawn edge
  [26, 30, 30, 56, C.concrete, 0.06], // front walk
  [30, 38, 52, 56, C.concrete, 0.06],
];

/** Office skylights, on the garage-side slope of the porch roof (ROOFS[2]): [x0, x1, z0, z1]. */
export const SKYLIGHTS = [
  [52, 55, -14.5, -11.5],
  [52, 55, -9.5, -6.5],
  [52, 55, -4.5, -1.5],
];

/** The stairwell (stairs down to the basement): open rect and run direction. */
export const STAIR = { rect: [31, 34.5, 18.5, 29], down: '+z', drop: 8.5, treads: 12 };

/**
 * Fixed built-ins (no loose furniture). box: [x0, x1, z0, z1, y0, y1, colour].
 * obox: oriented box { cx, cz, len, wid, y0, y1, angle (deg, from +x), color }.
 * wall: name of the wall it sinks with in the cutaway (tall pieces only). block: stops walking.
 */
export const BUILTINS = [
  // Kitchen: cabinets along the side wall and the garage wall, uppers above.
  { box: [56, 58, 19, 29, 0.15, 3, C.cabinet], block: true },
  { box: [55.9, 58, 19, 29, 3, 3.15, C.counterTop] },
  { box: [56.8, 58, 19, 29, 4.6, 8.2, C.cabinet], wall: 'east-kitchen' },
  { box: [46.5, 56, 28, 30, 0.15, 3, C.cabinet], block: true },
  { box: [46.5, 56, 27.9, 30, 3, 3.15, C.counterTop] },
  { box: [46.5, 56, 28.8, 30, 4.6, 8.2, C.cabinet], wall: 'garage-house' },
  // Peninsula: straight along the walkway, an angled corner with the sink, straight toward the front.
  { box: [46.4, 52, 18.5, 20, 0.15, 3, C.cabinet], block: true },
  { box: [46.4, 52, 18.3, 20.2, 3, 3.15, C.counterTop] },
  { box: [43.5, 45, 21.6, 24.5, 0.15, 3, C.cabinet], block: true },
  { box: [43.3, 45.2, 21.6, 24.7, 3, 3.15, C.counterTop] },
  { obox: { cx: 45.05, cz: 20.15, len: 2.6, wid: 1.5, y0: 0.15, y1: 3, angle: -45, color: C.cabinet }, block: [43.5, 46.5, 18.5, 21.6] },
  { obox: { cx: 45.05, cz: 20.15, len: 2.8, wid: 1.9, y0: 3, y1: 3.15, angle: -45, color: C.counterTop } },
  // Fridge in its surround, then the stacked washer and dryer in the open alcove.
  { box: [43.6, 46.4, 27.6, 30, 0.15, 6, C.stainless], block: true, wall: 'garage-house' },
  { box: [43.5, 46.5, 27.5, 30, 6.2, 8.4, C.cabinet], wall: 'garage-house' },
  { box: [41.3, 43.4, 27.7, 30, 0.15, 6, C.appliance], block: true, wall: 'garage-house' },
  // Porch slider: black pull handles at the middle panels' meeting stile, both faces, and the rough
  // timber beam lying on the office floor in front of it (photo). Walk-over: not blocking.
  { box: [49.38, 49.5, -15.75, -15.64, 2.9, 4.3, C.frontDoor], wall: 'office-back' },
  { box: [49.38, 49.5, -16.36, -16.25, 2.9, 4.3, C.frontDoor], wall: 'office-back' },
  { box: [47.0, 54.9, -15.7, -15.2, 0.15, 0.68, 0xa2744c] },
  // Dining: floor-to-ceiling stacked-stone fireplace on the side wall, raised hearth.
  { box: [56.3, 58, 3.5, 10, 0.15, H, C.stone], block: true, wall: 'east-dining' },
  { box: [55.2, 58, 3.5, 10, 0.15, 1.1, C.stone], block: true },
  { box: [56.22, 56.3, 5, 8.5, 1.4, 3.8, C.firebox], wall: 'east-dining' },
];

/**
 * Roofs: rect, ridge axis, eave height, pitch (rise/run), overhang, gable ends shown.
 * The garage and porch roofs run back into the main roof so their hidden ends are buried.
 */
export const ROOFS = [
  { rect: [0, 58, 0, 30], axis: 'x', eave: H, pitch: 0.5, overhang: 1.5, ends: [true, true], gable: C.brick },
  { rect: [37, 58, 18, 52], axis: 'z', eave: H, pitch: 0.5, overhang: 1.5, ends: [false, true], gable: C.brick },
  { rect: [42, 58, -28, 4], axis: 'z', eave: HP, pitch: 0.33, overhang: 1, ends: [true, false], gable: C.siding },
];

/** Areas under a roof: standing in one cuts the walls away and lifts the roof. [x0, x1, z0, z1] */
export const INSIDE = [
  [0, 25, 0, 30],
  [25, 31, 0, 25], // west wing minus the recessed entry
  [31, 58, 0, 30],
  [37, 58, 30, 52],
  [42, 58, -28, 0], // office + screened porch
];

/** Height of the floor surface at a plan point (ft above grade): the highest floor there, else the lawn (0). */
export function floorTopFt(x, z) {
  let top = 0;
  for (const [x0, x1, z0, z1, , t] of FLOORS) {
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && t > top) top = t;
  }
  return top;
}
