# Merge: feet-on-floor

Merge into main, 2026-12-02 · turn 62 of [Character sheet to rigged 3D model](../2026-11-30-character-sheet-to-rigged-3d-model/README.md) · merge record: [timeline.md](timeline.md)

## Summary

Ethan sent a photo of the game: the character looked like he was standing *in* the floor, with his feet cut off. Two things were sinking him, about 6 cm in all. Both are fixed: at idle his soles now sit within 1 mm of the floor. Merged as `4a8dc17` plus the merge commit, both `[skip post]`.

![Feet on the floor](images/feet-on-floor.jpg)

## What was wrong

- **He stood at lawn height.** Every room's floor is built a little above the lawn (most are 0.15 ft, the deck 0.6 ft), but the player was always placed at height 0. That put the floor surface 3.2 cm above his soles.
- **The Idle pose dips below the model's origin.** The Idle animation plants the soles 3.2 cm below the model's origin point, about another 2.2 cm at game scale.

## The fix

- **Floor lookup:** `floorTopFt(x, z)` in `HouseData.js` returns the floor height under a point, taking the highest floor there.
- **Following the floor:** the player now follows that height and eases over steps (lawn → stoop → foyer) instead of popping up.
- **Path points:** these no longer reset his height to 0.
- **Click marker:** sits on the floor too.
- **Model lift:** `PLAYER.MODEL.FOOT_LIFT_M = 0.032` raises the model by the Idle dip.
- **Wardrobe:** its close-up framing and its prompt bubble add the floor height.

## Checked

Measured in the running game, at the master bedroom floor:

| | Before | After |
|---|---|---|
| Lowest sole, idle | −5.6 cm | −0.07 cm |
| Lowest sole, walking | down to −6.3 cm | −1.1 cm at heel strike, otherwise on or just above |

## Open questions and next steps

- **Heel strike:** the walk still dips about 1 cm into the floor at heel strike. A per-foot ground lock would remove it if it's ever visible.
- **Live site:** the copy of the game at `/play/house` needs a rebuild to pick this up.
