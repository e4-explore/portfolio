# Merge: suit-outfit

Merge into main, 2026-12-01 · turns 54–58 of [Character sheet to rigged 3D model](../2026-11-30-character-sheet-to-rigged-3d-model/README.md) · full turn-by-turn log: [chat timeline](../2026-11-30-character-sheet-to-rigged-3d-model/timeline.md) · merge record: [timeline.md](timeline.md)

## Summary

Ethan asked for the suit from his character sheet, built with "everything you learned from this session". It is made of five garments on the locked base: dress trousers, tan dress shoes, a light-blue shirt, a lavender tie, and an olive tweed jacket.

All five come from the build scripts written for the casual outfit, which now live in the repo at `game/tools/outfits/`. `build_all.sh` rebuilds every outfit in order.

The game now wears one outfit at a time. **O** cycles suit → casual → none, the viewer has an outfit picker, and the game starts in the suit. Two rounds of collar feedback followed. Merged as `3718d16` plus the merge commit, both `[skip post]`.

![Suit](../2026-11-30-character-sheet-to-rigged-3d-model/images/315-t54-sent-suit-v1.png)

## Stages

### 1. Building the suit from the casual-outfit tools (turn 54)

**Trousers.** Built with the sweatpants script in a "dress" mode: the same straight drape from the seat and centre seam, slimmer, with no elastic cuff. The hem runs down onto the shoe and drops lower at the front, like a slight break. The fabric is an olive tweed fleck with a faint crease.

**Shoes.** The first attempt (copy the foot, inflate it, voxel-remesh) came out shredded. Lofting cross-sections of the foot came out lumpy, because it followed the toes. The final version builds a simple shoe shape sized to the foot's length and width, with a heel counter, instep, vamp, toe box and a welt along the sole. Tan leather, darker sole, cap-toe seam, and rigid on the foot bone.

**Shirt and jacket.** Both come from the tee script with new settings:
- **Shirt:** long sleeves, a closer fit, and a standing collar.
- **Jacket:** shoulder padding, more room, the hem at 0.80 m, a V opening down to the top button, closed between the buttons, and a cutaway below. Lapels are laid along the V, and pocket flaps, a pocket square and buttons are painted on in vertex colour.

**Tie.** A strip laid on the shirt front from the knot down to the waistband.

**Layering.** The rule that kept the tee clear of the sweatpants now keeps the jacket 8 mm outside the shirt and the tie everywhere. My first version only checked the copied chest area, and the jacket band cut through the tie.

**Game side.** Faces on single-layer pieces have to point forward, because the game draws front faces only. The tie and lapels were invisible until this was fixed. The tie also has no hide map, so the outfit switch was missing it until garments without one were included.

### 2. Collar (turns 55–56)

**"Points on either side of the tie and the back collar should be white."** The shirt collar is now a band plus a collar that folds down over it, with two points that run straight down to sharp tips on either side of the knot. The jacket's back collar was 4.5 cm tall and covered the shirt collar, so it was lowered to 1.2 cm and the shirt collar now shows all the way round.

**"The lapel overlay… higher than the shoulders and lower than the collar."** The lapels existed but disappeared: the colour difference from the jacket was only 14%, and the step that turns faces outward flipped one lapel backward. They now:
- run from the top button up to just under the shirt collar,
- sit 9–19 mm off the jacket with a rolled edge,
- are 38% lighter than the jacket, with a dark edge line.

![Collar](../2026-11-30-character-sheet-to-rigged-3d-model/images/324-t55-sent-suit-collar.png)

**"Closer to the neck and a little higher."** Neck slices pick up the traps and beard, so instead of fixed sizes each collar column is cast inward onto the neck and placed 6 mm off the skin. The collar went from 9.1 cm to 7.4 cm on each side of centre and sits about 1 cm higher (1.56–1.65 m). The shirt's neck opening shrank to match.

![Neck fit](../2026-11-30-character-sheet-to-rigged-3d-model/images/327-t56-sent-neck-fit.png)

### 3. Zoomed-out check (turn 57)

At the default camera distance he is about 40 px tall: the suit reads as a well-proportioned dark figure with tan shoes. At 2× the olive suit, light shirt and collar read clearly. The tie and lapels stay faint under Arcane's dark lighting.

## Final result

- **Outfits:** two, each switched in whole. The suit is about 28k triangles with roughly 13k body triangles hidden under it.
- **File size:** the character file is 1.41 MB with both outfits.
- **Tools:** `game/tools/outfits/` holds every script (`build_pants.py`, `build_tee.py` with `jacket_details.py`, `build_tie.py`, `build_shoes.py`, `build_casual.py`) plus `build_all.sh` with the tuned settings.

## Open questions and next steps

- **Contrast at game distance:** the tie and lapels would read better with stronger colour.
- **Rough edges:** small jagged edges where the jacket's back collar meets the lapels.
- **Missing detail:** buttonholes, real pockets, fabric texture and folds.
- **Shirt colour:** it's light blue, matching the sheet. Ethan mentioned a white back collar, which may mean a white shirt.
