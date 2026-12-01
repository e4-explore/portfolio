# Merge: character-v2

Merge into main, 2026-11-30 → 2026-12-01 · one chat (turns 23–43 of [Character sheet to rigged 3D model](../2026-11-30-character-sheet-to-rigged-3d-model/README.md)) · full turn-by-turn log: [chat timeline](../2026-11-30-character-sheet-to-rigged-3d-model/timeline.md) · merge record: [timeline.md](timeline.md)

## Summary

Ethan asked for a better walk and idle ("walking like he's got chafed legs", "hands awkwardly stand out") and a suit that hangs like a real suit. After two rounds of suit fixes it became clear the body itself had to be stable first. Ethan sent new T-pose reference sheets and asked to "start over with the main character model… nail the main character and the walking animation first". The result is a new main character, rebuilt from the sheet: a locked bald, clean-shaven base with the hair and beard as swappable parts, 30 new finger bones, and a Meshy walk and idle cleaned up for his posture. Ethan tuned the motion himself with a new in-game Animation panel and a standalone Character viewer. Arcane is now the default style. Merged as `279e6af` (+ merge `c52ee50`, both `[skip post]`).

![New main character in Arcane](../2026-11-30-character-sheet-to-rigged-3d-model/images/224-t42-browser-browser-batch.jpg)

## Stages

### 1. Suit v3 and the first locked base (turns 23–29, superseded)

- **Animation v2:** Meshy library clips (Idle 4, Casual Walk) were retargeted onto the old 23-bone skeleton. Earlier the legs had played 2.3× too fast; walk speed was lowered to keep them in step.
- **Suit v3:** generated from the suit sheet (Meshy multi-view, then rigged by Meshy) and fitted by posing its rig onto the body's joints. Fixing its holes took several passes:
  - A colour rule that removed hair also matched olive cloth.
  - Cleanup removed small pieces before the mesh was welded, deleting real cloth.
  - The wrist cut sliced into the hips.
  - Pixels showing the hands from the photo had been painted onto the trousers.

  ![Suit v3](../2026-11-30-character-sheet-to-rigged-3d-model/images/112-t25-sent-v3-suit.png)
- **What Ethan saw next:** short sleeves, arms dropping inward while walking, and a face reshaped to fit the collar. He asked for one character that is "the same body and head wise with or without clothes", with swappable haircuts and facial hair.
- **The plan that followed:** outfits must fit the body, never the reverse. A first locked base with a bald head, a hair shell, region tags and a body fingerprint was built on the old model. It also found that the hand flare and the shrug came from Meshy's clips (wrists bent about 22°, collarbones rolled 28–33°), not from the suit.
- **Superseded:** this work was replaced by stage 2, but its scripts and rules carried over.

### 2. Starting over from the T-pose sheets (turns 30–31)

- **Candidates:** Meshy produced four T-pose candidates, 30 credits each. A and D came from the T-pose photo; B and C from the sheet's front, side and back views. C and D had image enhancement off.
- **Pick:** Ethan said "do what you think is best", so B was chosen for the closest build: softer midsection, right shoulders and arms. Meshy flattened his smile on all four.
- **Not used:** the bald T-pose image was a different face, so the bald head is made from B instead.

  ![Candidates](../2026-11-30-character-sheet-to-rigged-3d-model/images/165-t30-sent-model-candidates-v2.png)

- **Game mesh:** scaled to 1.88 m with head ×1.06 and hands/feet ×1.08 (6.75 heads including hair), then reduced to 24k triangles.
  - The first single-pass reduction gave the face 77k of 78k triangles; face protection barely helped.
  - The fix was two passes, head first and then body, leaving 8.8k triangles in the head.
- **Rig:** rigged by Meshy (5 credits) on its own 24-bone skeleton, so library clips need no retargeting.
- **Clips:** 6 walks and 5 idles were rendered side by side, measuring stance width, arm swing and loop error.
  - **Walk: Walking 2**, with a natural 9 cm stance. The default walk was 15 cm, bow-legged.
  - **Idle: Idle 4.**

  ![Walk candidates](../2026-11-30-character-sheet-to-rigged-3d-model/images/168-t31-read.jpg)

- **Baked corrections:** one clean walk cycle with the hip travel removed and the loop seam smoothed; hands about 4–5 cm closer to the body; wrist bend reduced from about 14° to 4°.
- **Scale bug:** the first bake used centimetre bone scale, which the corrections reset, so the hands landed 17 m out. Fixed by keeping each bone's scale.

### 3. Shoulders, traps and pecs (turns 32–35)

- **The shrug** came from the T-pose scan, where the trapezius is raised. The first fix lowered the slope 3 cm and the collarbones 14°.
- **Chin and shoulders:** Ethan then asked to "tilt his chin up a little bit and push his shoulders back a little bit".

  ![Posture](../2026-11-30-character-sheet-to-rigged-3d-model/images/183-t32-sent-posture-before-after.png)
- **"Shallow or empty" traps:** the 3 cm drop had hollowed out the base of the neck. It was replaced with 1 cm of added volume around the neck base and an 18° collarbone drop.
  - The first try opened cracks along the texture seams, because the scan is split there and each side moved separately.
  - From then on every edit moves duplicate vertices at the same position together.
- **Narrow outer pecs:** the outer chest followed the collarbone and arm bones, so posture changes pinched it. 90% of that skin's weight moved to the chest bones.

  ![Pecs](../2026-11-30-character-sheet-to-rigged-3d-model/images/189-t34-sent-pecs-before-after.png)

### 4. Bald base and swappable hair and beard (turn 35)

- **Head split:** the v1 script was adapted to real-world units and the new bone names. Hair and beard are found by brightness in the texture, painted out to skin, and the scalp is pulled onto a fixed skull shape. The original hair and beard are kept as separate pieces on the same skeleton.
- **Problems fixed:**
  - The first scalp looked bumpy because the normals broke at texture seams; recomputing them per position fixed it.
  - Hair colour showed around the island edges until the texture borders were filled.
  - The crown rendered black because the colour fill stopped 5 cm from known skin; its reach was extended.
  - The lip area was masked too tall and kept a moustache strip; it was tightened to just the lips.
  - Fitting the skull shape automatically was unstable, so it is fixed in place.

  ![Head split](../2026-11-30-character-sheet-to-rigged-3d-model/images/205-t35-sent-head-split.png)

- **In the game:** he scales from a fixed `HEIGHT_M = 1.88` because the bald head is 5 cm shorter. Body regions are tagged and the body's fingerprint is saved to `base_v2_manifest.json`.
- **Testing:** "i want to test it" added `H` and `B` keys to hide the hair and beard (turn 36).

### 5. Animation panel and Character viewer (turns 37–40)

- **Animation panel:** "create a tool so i can edit the animations" became a live layer on top of the clips (`PoseAdjust.js`), driven by `AnimPanel.js`.
  - Bug found by measuring: three.js only rewrites a bone when its animated value changes, so on still frames the adjustments piled up. Fixed by restoring each bone's clean pose before adjusting it.
  - Layout bug: the closed style panel's title covered the new panel. lil-gui's own CSS overrides the `hidden` attribute, so hiding needed an explicit rule.
- **Character viewer:** "i need to see his walk from all angles" became `viewer.html`, with an orbit camera, nine preset angles, a turntable, a floor that slides at walking speed, a skeleton overlay and the same panel.

  ![Viewer](../2026-11-30-character-sheet-to-rigged-3d-model/images/212-t38-browser-browser-batch.png)

- **Ethan's tuning, round 1:** measuring his first pass showed the walk leaned 8° and pushed the shoulders 1.6 cm ahead of the idle. Walk-only lean and shoulder controls fixed that.
- **Round 2:** "his right shoulder is naturally higher… hands swing too far forward… fingers are really stiff".
  - **Shoulders:** measured 0.7 cm higher on the right standing and 2.3 cm walking. Two new right-shoulder sliders bring both to 0.0 cm.
  - **Hands:** the swing reached 36 cm forward and only 10 cm back. A swing-back offset and a separate forearm-swing control make it 28 / 18 cm.
  - **Fingers:** the rig had no finger bones, so 30 were added. Fingers were found in the mesh and given smooth skin weights. A 50° test curl crumpled the low-poly fingers; after smoothing the weights, 20° looked relaxed.

    ![Finger test](../2026-11-30-character-sheet-to-rigged-3d-model/images/214-t39-read.png)
  - **Transitions:** a walk/stop button, an automatic walk ⇄ idle cycle, and a transition-speed control.
- **Saving values:** the panel now stores only values that differ from the defaults, so new defaults reach every browser. Ethan's final values are `POSE_DEFAULTS`; move speed is 0.75 tiles/s.

### 6. Bald spot, Arcane and merge (turns 41–43)

- **Bald spot:** the patch at the back of the head was the bald scalp poking through the hair. The smoothed skull sat slightly outside the original surface, and the hair is only 1.5 mm above it. A clearance pass now pushes the hair and beard out to keep at least a 2.5 mm gap.
  - Its first run pulled the quiff 6 cm into the head because some scan faces point inward. Fixed by facing every normal away from the head centre and capping any push.

  ![Hair spot](../2026-11-30-character-sheet-to-rigged-3d-model/images/223-t41-sent-hair-spot-fixed.png)
- **Arcane:** "arcane is the style I want to use" made it `STYLE.DEFAULT`, under a new storage key so everyone lands on it. Ethan's tuned Spider-Verse, Hades and Arcane values are in `src/styles/tuned.js`. The other styles remain in the lab.
- **Logging fix:** the iteration-log script stopped at the chat's context compaction and dropped the first 27 turns of this chat. It now follows the compaction's link back to the earlier conversation (`extract_chat.py`, one line).
- **Privacy:** previews taken in Ethan's own Chrome (the Meshy site) are now excluded from the log.

## Final result

The model file is 1.03 MB: 24k-triangle body, 3.5k hair, 0.8k beard, 54 joints and three textures. It runs with no console errors.

- **Game** (`index.html`): opens in Arcane. `N` opens the Animation panel, `H` and `B` toggle hair and beard, and **Model** opens the viewer.
- **Viewer** (`viewer.html`): the character alone, from any angle.
- **Meshy credits:** 188 this round (4 models, 1 rig, 11 clips), about 880 left.

## Open questions and next steps

- **Outfits:** refit the suit to this base, following the fitting plan and region hiding. Then add outfit, hair and beard pickers.
- **Face:** the smile was lost in generation. Retexturing the face from the face photo is still untested.
- **Chest texture:** Meshy left blotchy light patches on the chest and a faint line down the breastbone.
- **Baking:** the pose adjustments run live. Writing them into the clips is optional.
- **Tuning page:** the published style-tuning page still has the old model.
- **Git history:** the 39 Chrome previews dropped from the log are still in history from `5a60fd3`.
