# Iso Style Lab

Isometric Three.js prototype for choosing an art direction. The scene is a real house, built to scale from its property-assessor sketch, with the rigged character starting in the enclosed back porch. Five interchangeable rendering styles sit on top so you can compare them like for like.

```bash
cd game
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # production bundle in dist/
```

## On a phone

- **Same Wi-Fi as your computer:** `npm run dev:lan`, then open the `Network:` URL Vite prints (e.g. `http://192.168.1.20:5173`) on the phone. This exposes the dev server to your local network while it runs.
- **Anywhere:** `npm run build -- --base ./` produces a `dist/` folder that works from any static host or subfolder.

Touch: tap to walk, one-finger drag to pan, pinch to zoom. The style row scrolls sideways, and the bottom bar has **Center**, **Stats** and **Tweak**. Phones start with stats hidden and controls collapsed. Rendering resolution adapts to keep the frame rate up (`systems/AdaptiveResolution.js`, tuned in `Constants.js → ADAPTIVE`). The current value is shown as *Pixel ratio* in Stats.

## Controls

| Input | Action |
| --- | --- |
| Click / tap | Walk there (A* through doorways, around walls and props; clicking a wall walks next to it) |
| Drag, right-drag, WASD / arrows | Pan |
| Mouse wheel, pinch, `+` / `-` | Zoom toward the cursor |
| `F` | Recenter on the character |
| `1` – `5` | Toon / Spider-Verse / Arcane / Hades / Flat |
| `H` / `B` | Hair / beard on or off |
| `O` | Next outfit: suit → casual → none |
| `N` (or **Anim**) | Animation panel |
| **Model** button | Character viewer (`viewer.html`) |
| `` ` `` | Toggle the stats panel |

**Arcane is the game's style** and loads by default; the others stay in the lab for comparison. The panel on the right edits the active style's uniforms live. Tuned defaults live in `src/styles/tuned.js` (applied over each style's built-in values at startup, so "Reset to defaults" returns there).

**Animation panel** (`src/ui/AnimPanel.js` → `src/gameplay/PoseAdjust.js`): a live layer on top of the Walk and Idle clips (posture, shoulders, right-shoulder level, arms, wrists, fingers, stance, walk-only lean / shoulders / arm-swing offset, swing amounts), plus preview controls (walk / idle in place, walk ⇄ idle auto-cycle, transition speed, pause and scrub, playback and move speed). It never edits the clips; the final values are the defaults in `POSE_DEFAULTS`. "Copy values" gives JSON to make new defaults.

**Character viewer** (`viewer.html`, `src/viewer/`): the character alone on a plain stage with orbit camera, preset angles (front, ¾, sides, back, top, game view, feet, upper body), turntable, a floor that slides at walking speed (to spot foot sliding), skeleton overlay, hair/beard toggles and the same Animation panel.

## Styles

Each style is one file in `src/styles/`. It owns its fragment shader, uniforms, outline settings and optional post pass:

| File | Look | Extra cost |
| --- | --- | --- |
| `ToonStyle.js` | Half-lambert lighting through a stepped ramp texture, tinted shadows, hard specular, rim light, ink outline | Outline hulls (+1 draw per outlined mesh) |
| `SpiderVerseStyle.js` | Flat fills, Ben-Day halftone dots sized by shadow, diagonal hatching, thick "boiling" ink, misregistered colour plates and paper grain, poses animated on twos (12 fps) | Outlines and one cheap post pass |
| `ArcaneStyle.js` | Side-lit chiaroscuro with its own key light: a brush-broken terminator, deep shadows filled with coloured bounce (sky from above, warm from below), and a saturated warm band at the shadow edge. Brush strokes are strongest in the light, there's a painted sheen and a thin kicker rim. The post pass adds a Kuwahara paint filter, depth haze, a light shaft with drifting dust, and a teal/warm split-tone grade. The ground uses a darker instance. | Outlines and a fill-heavy post pass ((2r+1)² taps) |
| `HadesStyle.js` | Flat colour with one hard-edged cool shadow tone, its edge broken by painted noise. Deepest shadows fill solid with ink, short ink strokes run along the shadow edge, and there's a flat painted highlight and a hard saturated rim light. Heavy contours thicken on the shadow side, and a post pass inks depth breaks (e.g. an arm crossing the torso). The ground uses a darker, muted instance of the same shader so characters stand out. | Outlines and a post pass (5 depth taps) |
| `FlatStyle.js` | Faceted lambert lighting with hemisphere ambient, no outline, no post. This is the baseline. | None |

The contract (see `styles/index.js`): a factory returns `{ id, label, surface, ground, outline | null, post | null, controls, animateOnTwos, dispose }`. To add another style, write a new file and add it to `STYLE_FACTORIES`.

Shared pieces in `styles/shared/`:
- `glsl.js`: the vertex shader every style uses. It's built from three's own shader chunks, so it handles `InstancedMesh` and `SkinnedMesh` automatically, which means rigged Blender characters will work without changes. It also holds the inverted-hull outline shader, which keeps a constant pixel width at any zoom.
- `frameUniforms.js`: time, resolution, pixel ratio and sun direction, shared by reference. It also holds the projected world origin and zoom, which keep the halftone pattern locked to the world when you pan with the orthographic camera.

## Performance decisions

- **One material per style for the whole scene.** Props and tiles take base colour from vertex or instance colour (`level/geometry.js → paint()`), so switching style reassigns about three shared materials. Textured meshes (the character) get a `USE_MAP` variant of the style's material, cached per (style, texture) in `StyleManager` and sharing every uniform by reference, so the tweak panel still drives them. Every style's shaders use `surfaceBase()` from `glsl.js` for base colour. Shader programs are precompiled for every style at startup and again once the character loads, including the variants that render into the offscreen target, so switching never stalls.
- **Instancing.** 672 lawn tiles plus about 100 trees, rocks and crates render in 5 instanced draws. Outline hulls share the same `instanceMatrix` buffer, so nothing is uploaded twice.
- **Draw-call budget:** 100, flagged red in the stats panel. Current counts: Flat 8, Toon 14, Spider-Verse, Arcane and Hades 15. The character is 2 skinned meshes (body + outfit), so 2 draws, or 4 with outline hulls. Outline hulls for skinned meshes are `SkinnedMesh`es bound to the same skeleton.
- **Fill rate.** Pixel ratio is capped at 2. Post-processing styles render offscreen at a pixel ratio of 1.5 with 4× MSAA, and that target only exists while such a style is active.
- **Textures.** Everything is procedural and tiny today: a 256×1 ramp, a 128² brush texture and a 64² blob shadow. For real art, `level/AssetLoader.js` is set up for glTF with **meshopt/Draco + KTX2** and is lazy-loaded (a separate chunk, about 48 KB gzipped). Recommended pipeline:
  `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress ktx2`
  KTX2 stays compressed in GPU memory, unlike PNG or WebP, which expand to raw RGBA.
- **Shadows** are a blob decal, not shadow maps. Decide on real shadows per style once one is chosen.
- **Loop:** `renderer.setAnimationLoop` with `THREE.Timer`. `renderer.info.autoReset = false`, so the stats panel counts the scene and post passes together.

## The house

`level/HouseData.js` holds the house in plan feet: x left→right as drawn on the assessor sketch, z from the back wall toward the street. `HOUSE.FT` (0.21 tiles per foot) scales it so the 1.3-tile character is about 6'2" against 9 ft walls.

- **From the sketch (measured):** every outer dimension. The 31×30 west wing with its 6×5 recessed entry and stoop, the 27×30 east wing, the 21×22 brick garage, the 16×16 enclosed porch, the 16×12 open porch and the 8×6 deck.
- **Guessed:** wall and roof heights, the 6/12 roof pitch, every door and window, and all interior walls. The assessor card has no interior layout, so the west wing is split into a living room and two bedrooms and the east wing is open plan. Edit `WALLS` once there are photos or a real floor plan.

**Cutaway (like The Sims).** While the character stands under a roof, or is hidden behind the house from the camera's view, the roof is removed and every wall between the camera and the character sinks to a 1.6 ft stub (`HOUSE.CUT_HEIGHT_FT`, eased by `CUT_SPEED`). Walls behind the character stay at full height. The camera looks from +x/+z, so "between" means a wall at or past the character on either axis.

**Walking.** `systems/NavGrid.js` is a 1 ft grid with walls and props stamped in, inflated by the character's radius. Doorways (3 ft) stay passable. A* runs on typed arrays with a binary heap, and paths are string-pulled into straight lines.

**Draw calls.** Everything that never changes is merged: walls below the cut line plus porch posts, floors, and roofs. Above the cut line each wall is its own mesh (17 walls, plus outlines) so it can sink independently. Measured at 1280×800 in Toon: 23–33 calls inside, about 53 outdoors with the roof on.

## Structure (game-creator convention)

```
src/
  core/      Game.js (orchestrator), EventBus.js, GameState.js, Constants.js (all tunables)
  systems/   CameraRig.js (2:1 dimetric ortho), InputSystem.js, NavGrid.js (1 ft walk grid + A*)
  gameplay/  Player.js (rigged character, click-to-move)
  level/     HouseData.js (the house in plan feet), House.js (meshes + cutaway),
             LevelBuilder.js (instanced lawn + props), AssetLoader.js, geometry.js
  styles/    one module per style + StyleManager + post/PostPipeline
  ui/        DebugPanel.js, StylePanel.js, ui.css
```

## Iteration logs

[`docs/iterations/`](docs/iterations/README.md) records how the game was built: prompts, every image Claude sent, the previews it checked, the artifacts it published, and a written story of the stages and decisions.

- **Every merge into `main` is logged automatically.** `.githooks/post-merge` writes a log of all Claude Code chats since the previous merge, plus the merged commits. Then ask Claude to "write the story" for the new log.
- **Claude sessions log themselves into their commits, cloud sessions included.** `.githooks/pre-commit` adds the session's chat log to any commit that changes `game/`, so a pull request merged on GitHub still brings its log.
- Every Claude Code session turns the hooks on by itself (a SessionStart hook in `.claude/settings.json`). For your own terminal, run `git config core.hooksPath .githooks` once per clone.
- **A single chat** can be logged on request: ask Claude to "document this chat", or run `python3 .claude/skills/document-iterations/scripts/extract_chat.py --list` from the repo root.

The `document-iterations` skill in `.claude/skills/` has the details.

## Presets and the published tuning page

The tweak panel has a **Presets** section. *Copy values (JSON)* and *Reset to defaults* work everywhere. On the published claude.ai Artifact, presets are also saved (*Save preset*, *Load*, *Delete*, *Mark as my pick*) to the artifact's `db` store, in the `presets` collection as `{ style, name, values, pick, savedAt }`, where `values` is keyed by control label. Claude reads that collection and writes the picked values into the style files.

Rebuilding the Artifact. Artifacts don't serve `.glb`, and their sandbox blocks the meshopt WebAssembly decoder and `data:` URI fetches, so the page loads a GLB without meshopt, wrapped as base64 in JSON (`{ "glb": "<base64>" }`, decoded by `AssetLoader`):

```bash
npx @gltf-transform/cli optimize character_raw.glb nowasm.glb --compress quantize --texture-compress webp --simplify false --instance false
node -e 'const f=require("fs");f.writeFileSync("character.b64.json",JSON.stringify({glb:f.readFileSync("nowasm.glb").toString("base64")}))'
VITE_CHARACTER_URL=assets/models/character.b64.json npx vite build --base ./
# copy character.b64.json to dist/assets/models/ and publish dist/ (index page + JS, CSS, AssetLoader chunk) with the db capability
```

The Stats panel's **Character** row shows `ready` or `fallback: <reason>`, since the console isn't reachable inside an Artifact frame.

## Character pipeline

`public/assets/models/character.glb` is the main character (v2), built from a T-pose reference sheet:

1. **Source:** Meshy multi-view image-to-3D from the body sheet's front, side and back views (T-pose, lighting removed). Four candidates were generated; this one matched the build best.
2. **Proportions and mesh:** scaled to 1.88 m (6'2"), head +6 % about the chin, hands and feet +8 %. Welded, then decimated to 24k triangles in two passes so the head keeps 8.8k of them.
3. **Rig and clips:** Meshy auto-rig (its own 24-bone skeleton, so library clips apply directly) with **Walking 2** (one 1.17 s cycle, in place, seam closed; `WALK_CLIP_MPS` 1.264) and **Idle 4** (14 s). Baked corrections: wrists relaxed toward the forearm, arms brought in, collarbones lowered and pulled back, chin up, slight chest lift. The trapezius/neck base gets about 1 cm of volume and the outer chest is weighted to the chest bones so the pecs don't pinch at the armpit. Edits are seam-safe (UV-split vertices move together, normals recomputed per position).
4. **Fingers:** 30 finger bones (thumb + 4 fingers × 3 joints per hand) added in Blender. Fingers are found in the mesh (knuckle line, width by PCA, thumb by side, 1-D k-means across the width), skinned along each chain with smooth joint blends, then the weights are smoothed over the surface. Not animated by the clips; posed live by the Animation panel (relaxed curl by default).
5. **Base head + swappable parts:** the body is a locked bald, clean-shaven base. Hair and beard were found in the head texture, painted out to skin in 3D (seam-free), the scalp pulled to a fixed skull ellipsoid, and the original hair/beard kept as separate shells (`Hair_Current`, `Beard_Current`) on the same skeleton with their own textures, kept at least 2.5 mm off the scalp. New haircuts/beards follow the `Hair_*` / `Beard_*` naming; `Player.togglePart()` shows/hides them. Body regions are tagged (`_region` attribute) for outfits to hide what they cover; `~/Blender/character/base_v2_manifest.json` holds a fingerprint of the locked body.
6. **Scale:** the game scales from `PLAYER.MODEL.HEIGHT_M` (1.88), not the bounding box, so swapping parts never resizes him.
7. **Export:** glTF from Blender, then `npx @gltf-transform/cli optimize in.glb character.glb --compress meshopt --texture-compress webp --simplify false --instance false`.

8. **Outfits (first: casual — white tee, dark sweatpants, socks):** each garment is its own skinned mesh on the shared skeleton (`Outfit_*`), built from the base without touching it. The tee copies the body's chest, shoulders and sleeves (clean plane cuts, a crew neck snapped to an oval, scan holes fan-filled, relaxed so it spans hollows, kept clear of the body) plus a band that hangs straight from the chest to the hem (0.985 m, a couple of inches below the waistband); the sweatpants are two full-length legs that become halves of the hip outline above the crotch and meet at a centre seam: each leg hangs on a straight line from crotch to ankle and drapes from the seat (the cloth may only narrow slowly going down, so it bridges hollows), tapered at the ankle, elastic waist and cuffs; socks are a thin shell over the feet. Weights come from the body, colour is per vertex (no textures), and openings get turned-in hems. Each garment carries a hide map (glTF extras: a sparse 1 cm grid in model space); `src/gameplay/Outfits.js` drops body triangles with two or more covered corners while it's worn (body 24k → 11.5k triangles dressed) and restores them when it's off. Scripts: `build_casual.py`, `build_tee.py`, `build_pants.py`.

9. **Outfits (second: the suit, from the suit sheet).** Built with the same tools as the casual outfit, now in `tools/outfits/` (`build_all.sh` rebuilds every outfit in order):
   - **Trousers:** the sweatpants pattern in dress mode: straight drape from the seat, slimmer, no elastic cuff, a hem that runs down to the shoe with a slight break, olive tweed fleck and a faint pressed crease.
   - **Shoes:** a parametric last (heel counter, instep, vamp, toe box, welt) sized from the foot's length and width; tan leather, darker sole, cap-toe seam. Rigid on the foot bone.
   - **Shirt:** the tee pattern with long sleeves, a closer fit, and a standing collar with splayed points; light blue.
   - **Tie:** a strip laid on the shirt front from the knot to the waistband; lavender with a soft mottle.
   - **Jacket:** the tee pattern with shoulder padding, more ease, a V opening to the top button with a cutaway below, lapels laid along the V, a collar standing round the back of the neck, and the hem at 0.80 m. It stays 8 mm outside the shirt and tie everywhere. Pocket flaps, pocket square and buttons are painted in vertex colour.
   - Each garment is tagged with its outfit (`suit` / `casual`); `Outfits.js` wears one outfit at a time. `PLAYER.MODEL.OUTFIT` sets the starting outfit.
   - Faces on single-sided pieces (tie, lapels) are forced to face forward, because the game draws front faces only.

Budget: body 24k + hair 3.5k + beard 0.8k triangles, plus the outfit worn (casual ~13.5k, suit ~28k, with 11–13k body triangles hidden under it); 54 joints, three textures (2048² body, 1024² hair and beard), 1.41 MB on disk with both outfits.

## Blender MCP (run on your own machine)

Blender MCP connects Claude Code to a running Blender through a local socket (`localhost:9876`). Claude Code therefore has to run **on the same computer as Blender**. A cloud session can't reach it.

1. **Blender 5.2 or later.** Check with `blender --version`. On macOS: `/Applications/Blender.app/Contents/MacOS/Blender --version`. The blender-agent-skills plugin targets 5.3, and its `blender-core` skill requires 5.2+.
2. **uv.** Check with `uv --version`. To install:
   - macOS: `brew install uv`
   - Linux or macOS: `curl -LsSf https://astral.sh/uv/install.sh | sh`
   - Windows: `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`
3. **Add-on.** Download `addon.py` from https://github.com/ahujasid/blender-mcp. In Blender, go to *Edit → Preferences → Add-ons → ▾ → Install from Disk…*, pick the file, and enable *Blender MCP*.
4. **Start the server in Blender.** In the 3D Viewport press `N`, open the *BlenderMCP* tab and click *Connect to Claude*. Leave the Poly Haven / Hyper3D / Sketchfab options off unless you need them: they call external services.
5. **Register with Claude Code** from the repo root:
   `claude mcp add blender -- uvx blender-mcp`
   Then run `/mcp` inside Claude Code and confirm `blender` shows as connected.

Only run one MCP client against Blender at a time. Its `execute_blender_code` tool runs arbitrary Python inside Blender, so keep the per-call permission prompts on.
