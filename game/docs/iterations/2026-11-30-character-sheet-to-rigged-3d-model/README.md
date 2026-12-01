# Character sheet to rigged 3D model

2026-11-30 · one chat, about 1.5 hours · full turn-by-turn log: [timeline.md](timeline.md)

## Summary

The goal was to take a photo character sheet of Ethan in an olive tweed suit, build it as a rigged, animated game character, put it in the isometric Three.js style lab, and compare it across the five rendering styles to choose an art direction. The result is a 14.6k-triangle character with a swappable suit outfit, Idle and Walk animations, and a 591 KB GLB. It runs at 60 fps in every style (8–15 draw calls in total). The engine gained texture support, skinned outlines and an animation mixer. A published tuning page ([Iso Style Lab](https://claude.ai/artifact/CFncJPYgWuvwuV5dvMz6Sx)) saves style presets that Claude can bake back into the code.

## Stages

### 1. Environment setup (turns [1–2](timeline.md#turn-1--2026-11-30-0023--next-turn-my-character-sheet-into-a-rigged-3d-model-and-get-it-into-the-style-lab))

The brief asked for an environment check first. It turned up:
- Blender 3.6.1 instead of 5.2+, and no `uv` installed.
- No Blender MCP connection.
- The Blender skills plugin enabled but never installed.
- A local `main` one commit behind, so `game/` wasn't there yet.

After "Can you do all that for me?", Claude:
- Installed `uv` and Blender 5.3, keeping 3.6 as `Blender 3.6.app`.
- Read the BlenderMCP add-on's source, then installed it: localhost only, telemetry off, server starts automatically.
- Registered the MCP server and installed the skills plugin.

**Decision:** a second, older Blender MCP server already in the session spoke a different protocol and timed out, so all Blender work went through the new `blender` server.

### 2. Choosing how to get the likeness (turns 3–11)

Ethan chose 6.5 heads with "slightly larger hands and feet", a neutral-to-slight smile, swappable clothes, and a likeness "as close as we can get it". He asked to see what the options would look like.

To make that concrete, Claude first shrank the sheet to game size. At 60–150 px the face is only about 8×12 pixels, so hair, beard, build and colour blocks carry the likeness. It then built a ten-minute hand-made blockout to show the scripted route:

![The sheet at 60, 100 and 150 px](images/001-t03-read.png)
![Sheet vs hand-built blockout at 100 px](images/005-t03-sent-routea-vs-sheet.png)

**Decision:** the hybrid route, which means AI image-to-3D for the base, then a rebuild in Blender for game use.

**Dead ends along the way:**
- No Meshy MCP server existed in any config.
- The free Meshy API key was rejected.
- The free website plan forces a CC BY 4.0 licence on the output, which is an open licence on a scan of a real person's face. Claude stopped before generating to ask.

Ethan upgraded to Meshy Pro. Claude recommended Pro over Premium because it already has the private licence, multi-view input, A-pose and API access.

### 3. Base model from Meshy (turn [12](timeline.md#turn-12--2026-11-30-0100--i-have-upgraded-to-the-pro-plan-do-what-you-need-to-do-or-what-makes-the-best-sense))

From Ethan's second sheet (shirtless, in shorts), Claude cleaned front, right-side and back crops: it removed the height bar, the labels and slivers of the neighbouring figures. It then generated on meshy.ai through Chrome with multi-view input, A-pose, a 2K texture and the private licence, for 35 credits. It turned **Image Enhancement** off because it "redraws your input… details may change", which is bad for likeness.

![Meshy model vs the sheet](images/044-t12-sent-meshy-v1-vs-sheet.png)

The result was a strong likeness at 487k triangles. Its flaws were listed openly:
- Hair smoother and darker than in the photos.
- A toothy smile, where the brief asked for a slight one.
- Lighting baked into the texture.
- A ghost of a hand from the side photo printed on the shorts.

### 4. Game mesh: proportions, retopology, texture (turn [13](timeline.md#turn-13--2026-11-30-0112--do-what-you-think-is-best-so-it-looks-good-in-the-game))

- **Proportions:** the Meshy head was already about 6.7 heads, so 6.5 needed only a 5% larger head. Hands were scaled +10% and feet +8%, all with smooth falloffs. The first attempt grabbed the feet as "hands" and was redone. ![proportions](images/045-t13-blender-look.png)
- **Retopology took three tries:**
  1. The skill script's "project" shrinkwrap made spikes from the hands to the hips. ![spikes](images/046-t13-blender-look.png)
  2. Holes everywhere, because Meshy's mesh is split along every UV seam (40,614 open edges). ![holes](images/048-t13-blender-look.png)
  3. Welding the seams, then Quadriflow with a nearest-surface snap, gave clean quads. ![clean](images/049-t13-blender-look.png)
- **Head detail:** the head was subdivided once for facial shape, and the UVs give it about 2.5× the body's texel density.
- **Texture:** the base colour was baked from Meshy with an emission override, so no lighting got baked in. ![baked texture](images/050-t13-read.jpg)
- **Face cleanup:** the first pass shaded faceted, the hair went orange, and the teeth mask spilled lip colour onto the beard. Claude measured where the teeth really are (z 1.69–1.72 m) and kept the beard out of the shadow lift. Before and after: ![face before](images/052-t13-blender-look.png) ![face after](images/054-t13-blender-look.png)

### 5. Skeleton, outfit and animation (turn 13)

- **Skeleton:** a Rigify `basic_human` metarig with every joint measured from the mesh. The neck was first placed too far back and was re-centred. Rigify's control-rig generator kept crashing in Blender 5.3, so the fitted metarig became the game skeleton: 23 deform bones, auto-weighted, at most 4 influences per vertex. Stress poses showed no collapse. ![skeleton](images/055-t13-blender-look.png) ![stress poses](images/057-t13-blender-look.png)
- **Swappable outfit:** jacket, trousers and shoes are generated from body regions with the skill's garment tool, joined into one mesh, and skinned by weight transfer. The trousers were straightened (they first traced the Meshy shorts) and the shoes smoothed. The suit texture is painted from 3D position: olive tweed, pale-blue shirt V, tie, lapels, pocket square, buttons, cuffs and cognac shoes. Covered body faces are deleted in the exported body, so each outfit ships with its own trimmed body.
  - Painting fixes: the tie was invisible (shirt and tie both near-white), the collar looked like a sailor collar, and skin showed at the neck. ![first paint](images/061-t13-blender-look.jpg) ![fixed](images/063-t13-blender-look.png)
- **Walk cycle:** the first walk only swung the legs backward. His legs rest tilted slightly back, plus a forward lean, which biased the stride by about 7°. ![bad walk](images/064-t13-blender-look.png) ![fixed walk](images/066-t13-blender-look.jpg)
- **Speed:** the brief asked for 2.6 tiles/s, which at 1.3 tiles tall is a 3.8 m/s jog. `PLAYER.SPEED` became 1.6 tiles/s, and the walk clip's measured 1.995 m/s drives a speed-synced playback rate.
- **QA and export:** QA passed, and the outfit was decimated 13% to fit the budget: 14,629 triangles total. The export went through gltf-transform with meshopt and WebP, from 7.08 MB down to 591 KB. KTX2 was skipped because its tools need an admin-password installer.

### 6. Engine integration and style comparison (turn 13)

- `USE_MAP` texture path in the shared shader, plus a cached per-(style, texture) material variant that shares uniforms by reference.
- Skinned outline hulls.
- `Player.js` loads the GLB and runs an `AnimationMixer` with a weight crossfade, a speed-synced walk and 12 fps "on twos" stepping, and keeps the primitive humanoid as a fallback.

**Bugs found while verifying:**
- An infinite recursion: registering meshes during `traverse` also registered their own outline hulls. The fallback figure caught it.
- The character rendered nearly black. An unlit test showed the texture was fine. The real cause was the sheet's olive (#3B4330, about 4% brightness in linear light) going near-black on shaded sides, so the suit albedo was lightened about two shades. ![too dark](images/072-t13-browser-browser-batch.png) ![lighter suit](images/075-t13-browser-browser-batch.jpg)

![All five styles](images/094-t13-read.png)
*Left to right: Toon, Spider-Verse, Arcane, Hades, Flat.*

| Style | Draw calls (scene) | FPS (Chrome, DPR 2) |
| --- | --- | --- |
| Toon | 14 | 60 |
| Spider-Verse | 15 | 60 |
| Arcane | 15 | 60 |
| Hades | 15 | 60 |
| Flat | 8 | 60 |

**Recommendation: Toon.** The face and hair stay readable and the suit stays olive. Hades' solid black shadows swallow the suit, and Spider-Verse's dots break up the face. Suggested Toon tweaks: a neutral blue-grey shadow tint (about #8a90a8), 2 ramp bands, spec strength 0.1–0.15, outline about 1.8 px.

### 7. Merge and tuning page (turn [14](timeline.md#turn-14--2026-11-30-0147--you-can-commit-it-all-and-merge-also-can-you-make-an-artifact-so-i-can-tune-the-styles))

- **Merge:** both changes were merged to `main` with `[skip post]`, so no auto-post to X (`8403e16`, `d5b82ac`).
- **Tuning page:** the game published as an Artifact, with a Presets section (save, load, delete, mark as my pick, copy JSON, reset) backed by the artifact's database. The first publish failed because artifacts don't serve `.glb`, so the model ships as a self-contained glTF JSON (774 KB) behind a `VITE_CHARACTER_URL` build override.

## Later in this chat

The chat kept going after the first merge (it now has 43 turns):
- **Turns 15–22:** the iteration-log skill, and documenting every merge (see [the first log commit](../README.md)).
- **Turns 23–43:** suit v3, then starting over with the main character v2: new model, finger bones, Animation panel, Character viewer and Arcane as the default. That story is in [Merge: character-v2](../2026-12-01-merge-character-v2/README.md).

Previews taken in Ethan's own Chrome (the Meshy site) are excluded from this log.

## Final result

![The game at normal zoom, Toon](images/096-t13-sent-game-view-toon.png)

- `game/public/assets/models/character.glb`: body (6,083 tris) + suit (8,546 tris), 23 bones, Idle 4 s and Walk 0.87 s, 591 KB.
- Engine: textured style materials, skinned outlines, mixer-driven Player, presets UI.
- Tuning page: [Iso Style Lab](https://claude.ai/artifact/CFncJPYgWuvwuV5dvMz6Sx) (private), with its page file at [artifacts/style-lab-v1.html](artifacts/style-lab-v1.html).
- Blender source files (outside the repo): `~/Blender/character/character.blend` and the previews.

## Open questions and next steps

- **Tuning page now verified (turn 16):** once signed in, the page loaded but showed the fallback figure, because the artifact sandbox blocked the model (meshopt WebAssembly or the `data:` URI fetch). Version 2 ships a non-meshopt GLB as base64 JSON that the page decodes itself, and adds a **Character** status row to Stats. Checked on the live page: Character ready, 14 draw calls, 60–120 fps, and a test preset saved, read back and deleted.
- **Phone untested:** not tried on a real phone (`npm run dev:lan`). A simulated phone loaded fine at 14 draw calls.
- **KTX2 pending:** texture compression waits on KTX-Software.
- **Picks not applied:** once presets are marked as picks on the tuning page, apply them to the style files.
- **Not in this log:** the original character sheets Ethan attached (left out by default as personal material). Cropped inputs derived from them do appear in the turn 6 and 12 previews.
