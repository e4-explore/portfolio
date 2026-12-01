# Merge: casual-outfit

Merge into main, 2026-12-01 · one chat (turns 44–53 of [Character sheet to rigged 3D model](../2026-11-30-character-sheet-to-rigged-3d-model/README.md)) · full turn-by-turn log: [chat timeline](../2026-11-30-character-sheet-to-rigged-3d-model/timeline.md) · merge record: [timeline.md](timeline.md)

## Summary

Ethan set the rule for every outfit: "As long as we are not editing the base model and rather hiding certain parts of it and replacing it with other parts, I think we're good to go." He asked for a basic first outfit instead of the suit: "dark sweatpants, white tee, and socks".

All three garments are built in Blender from the locked base without changing it. Each one is its own skinned mesh on the shared skeleton and carries a map of the body area it covers. The game hides those body triangles while the garment is worn, and **O** toggles the outfit.

Six rounds of fit feedback followed, from "Pants are too baggy" to "A lot better". Merged as `85ea596` + merge, both `[skip post]`.

![Final drape](../2026-11-30-character-sheet-to-rigged-3d-model/images/289-t52-sent-pants-drape.png)

## Stages

### 1. How outfits attach (turns 44–45)

- **Clothing that bends with the body** (shirts, trousers, shoes) gets its skin weights from the body, declares the regions it covers, and hides them while it's worn.
- **Rigid accessories** (hats, glasses, watches) attach to a single bone.
- **Hats and hair:** for each hairstyle, a hat either hides the hair, swaps in a flattened version, or sits above it.
- **The rule:** the base is never edited.

### 2. First build (turn 46)

**Approach.** Generated clothing had caused the suit's holes, jagged edges and drooping, so this outfit was built directly from the base body instead.

**Garments:**
- **Tee:** copies the body's chest, shoulders and sleeves, with plane cuts and a crew neck snapped to an oval.
- **Sweatpants:** procedural tubes. Copying the body didn't work here, because the scan's boxer-shorts layer made a step at mid-thigh.
- **Socks:** a thin layer over the feet.

**Hiding the body.** Each garment stores a sparse 1 cm grid of the area it covers, in its glTF extras. `src/gameplay/Outfits.js` drops body triangles with two or more covered corners, which takes the body from 24k to about 11.7k triangles when dressed.

**Problems fixed along the way:**
- **Bad openings.** Welding seams at 2 cm collapsed the mesh. 3 mm worked, and openings are now defined by location rather than by every loose scan edge.
- **Skin specks at the collar.** They turned out to be the beard piece's neck strip, not the body. The fix was hiding body cells by majority rule.
- **Invisible tee band.** Its faces pointed inward, so whole pieces are now flipped to face outward.
- **Wrong scale in the game.** Glossy skinned positions are quantized, so rest positions are now read through the skeleton.

![First build](../2026-11-30-character-sheet-to-rigged-3d-model/images/252-t46-sent-casual-outfit.png)

### 3. Fit rounds (turns 47–52)

1. **"Pants are too baggy."** Each leg was being sized around the leg bone, which runs off-centre, so it came out deeper than the real leg. The leg is now sized around its own cross-section, with a third of the looseness: 16–17 cm at the knee instead of 18–21 cm.
2. **"Shirt is too long."** The hem moved to 0.95 m.
3. **"Shirt still way too long… too form-fitting… pants… more straight-legged."**
   - The hem is now 0.985 m and the tee has about 60% more room.
   - The pants were rebuilt as two full-length legs that become halves of the hip outline above the crotch and meet at a centre seam. This replaced three tubes that never joined, which had given the hips a rubber-ring look.
4. **"Pushing out the shirt."** The hip slices had included his hands hanging at his sides. The torso is now measured on its own:
   - The waistband went from 44 cm to 37 cm.
   - The tee now hangs straight at about 39 cm from chest to hem and stays 7 mm clear of the pants.
   - The upper tee and its lower band are stitched into one surface.
   - The sleeves follow the upper arm.
   - **A bug I caused and fixed:** a weight-smoothing step ran once per vertex, about 2,000 times, which spread chest weights into the sleeves.
5. **"Bumps on the mid-thighs."** These came from the scan's shorts hem. The thigh now blends in one smooth curve to a single reference shape.
6. **"Too curvy… needs to fill out on the butt side."**
   - Each leg now hangs on a straight line from crotch to ankle.
   - A drape rule lets the cloth narrow only slowly going down, so it spans the hollow under the seat. The back now holds at 14–15 cm down to the knee.

![Thigh fix](../2026-11-30-character-sheet-to-rigged-3d-model/images/284-t51-sent-thigh-before-after.png)

## Final result

- **Size:** the character file is 1.17 MB, with the tee, sweatpants and socks in vertex colour (no textures).
- **Controls:** O toggles the outfit in the game and the viewer, and H and B still toggle the hair and beard.
- **Base body:** unchanged.
- **Build scripts:** `build_tee.py`, `build_pants.py` and `build_casual.py` (scratchpad). They're tuned with environment variables such as `TEE_HEM`, `LOOSE`, `BAGGY` and `DRAPE_TAPER`.

## Open questions and next steps

- **Next pieces:** shoes, outfit and hair pickers, and the suit on this system.
- **Repo:** the build scripts live outside the repo for now.
- **Close-up quality:** the fabric has no texture or folds yet. That reads fine at game size but is plain up close.
