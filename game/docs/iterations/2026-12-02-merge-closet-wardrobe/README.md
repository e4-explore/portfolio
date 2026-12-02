# Merge: closet-wardrobe

Merge into main, 2026-12-02 · turns 59–61 of [Character sheet to rigged 3D model](../2026-11-30-character-sheet-to-rigged-3d-model/README.md) · full turn-by-turn log: [chat timeline](../2026-11-30-character-sheet-to-rigged-3d-model/timeline.md) · merge record: [timeline.md](timeline.md)

## Summary

Ethan asked for a Sims-style outfit change at the master bedroom closet. Getting close shows a prompt. Changing outfits dims the whole scene and lifts the character, enlarged, into focus while you go through the options. Confirming reverses the animation back to where he was standing.

All of that is now `src/systems/Wardrobe.js`. Merged as `e197c8f` plus the merge commit, both `[skip post]`.

![Wardrobe flow](../2026-11-30-character-sheet-to-rigged-3d-model/images/344-t60-sent-wardrobe-flow.png)

## How it works

- **Trigger:** `WARDROBE.ZONE_FT` is the strip of floor in front of the two master closet doors, in plan feet, from the house data. When the character stops there, a "Change outfit (Enter)" bubble follows his head. Click it or press Enter.
- **Lift and dim:** the character's meshes move to their own render layer. While the wardrobe is up, the game camera skips that layer, and after the normal scene and post pass two more passes run:
  - a full-screen dimmer,
  - the character, drawn by a second orthographic "stage" camera.

  The stage camera starts with exactly the game camera's position, rotation and frustum, so frame 0 matches the game. It then eases to a near-eye-level close-up where he fills 78% of the height, framed left of centre. Meanwhile he turns to face the viewer and idles.
- **Choosing:** cards come from the outfit names on the garments (`casual`, `suit`, plus Underwear for none). A click or the arrow keys preview the outfit instantly.
  - **Confirm** (Enter) keeps it; **Cancel** (Esc) restores the outfit he came in with.
  - Both ease the stage camera back to the current game camera and restore his heading, so he lands exactly where he stood. This measured 0 cm moved and 0 heading change.
  - Walking is blocked (`GameState.ui.modal`) and the game's other panels hide while it's open.

## Problems found while testing

- **Black background:** the scene's background colour was drawn again in the character pass, so the background went black instead of dimmed. The background is now disabled for that pass.
- **Character missing:** the character vanished from the close-up. The other session's new camera uses a 33-unit near clip to cut walls, and the stage camera copied it. The stage camera now eases its near clip down to 1 unit as it comes in.
- **Panels not hiding:** the panel library's root class is `lil-root`, not `root`.
- **Page reloads:** the other session kept editing files in the same folder while I tested, so the page reloaded several times. Tests were re-run after each reload.

## Open questions and next steps

- **No paint filter:** while lifted, the character is drawn without the style's post filter, so he looks a bit crisper than the dimmed scene.
- **Live site:** the copy of the game on the site at `/play/house` needs rebuilding to include the wardrobe.
- **More outfits:** they appear in the list automatically once built with `tools/outfits/`.
