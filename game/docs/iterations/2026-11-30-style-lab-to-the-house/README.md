# Style lab to the house: building the isometric game and putting a real house in it

2026-11-30 · one cloud chat, 03:49–16:53 with a break · branch `claude/friendly-keller-56m2ww` · full turn-by-turn log: [timeline.md](timeline.md)

> **Redacted for this repo.** Turns 10–12 searched the user's email and the web for floor plans of their own house. The street address, city, county, lender, servicer, agent and builder have been removed from the timeline and the artifact snapshot. The address is also covered in the house-model screenshots. The assessor sketch the user attached isn't included.

## Summary

The chat started from an empty `game/` folder: *"a browser-based 3D game with an isometric camera, built in Three.js… explore stylized looks like Arcane (painterly) and Into the Spider-Verse (halftone, comic outlines) before committing."* It produced a Vite + Three.js style lab: a 2:1 isometric camera, a 10×10 board, a click-to-move character, and five switchable rendering styles (Toon, Spider-Verse, Arcane, Hades, Flat). It was made phone friendly and merged as PR #2. The second half took a property-assessor sketch of the user's house, turned it into a to-scale 3D model page, and then rebuilt the game's scene around that house. The new scene has a Sims-style cutaway: the roof lifts off and the walls in front of the character sink while it's indoors. The character starts in the enclosed back porch. The chat ended by setting up this log.

## Stages

### 1. Setup and scaffold (turn [1](timeline.md#turn-1--2026-11-30-0349--im-starting-a-browser-based-3d-game-with-an-isometric-camera-built-in-threejs-i-haven))

- **Goal:** install the skills, check Blender MCP, scaffold the game, build a style switcher, run it.
- **Skills:** each SKILL.md and script was read before installing. Flagged: the game-creator installer pulled in two skills that weren't in the reviewed repo (`deploy`, and `subgames`, which writes a credentials file in the home folder and claims to auto-trigger). Both were removed. Also noted: telemetry in `use-template`, a `meshyai` skill calling itself "the preferred source for all 3D game assets", and an unpinned Blender marketplace.
- **Blender MCP:** couldn't be checked, because no computer was connected to the cloud session. The container had `uv` but not Blender. The steps went into the README instead.
- **Scaffold:**
  - a 2:1 dimetric orthographic camera (pitch atan(½) ≈ 26.57°) with zoom toward the cursor and drag/WASD panning
  - an instanced 10×10 board, A* click-to-move, and a stats panel
- **Styles:** each style is one module with one shared material, base colour comes from vertex colours, and outlines are inverted hulls.
- **Measured:** Flat 13 draw calls, Toon 24, the post-processed styles 25 each, 21 shader programs after precompiling.
- **Fixes along the way:**
  - Outlines were invisible on instanced props, because `BackSide` flips normals inward. Fixed in the outline shader.
  - A shader error: `vColor` is a vec4 in Three r187.
  - Shader programs piled up on the first switch to a post-processed style. Fixed by precompiling against the post render target.

| Toon | Spider-Verse | Arcane | Flat |
| --- | --- | --- | --- |
| ![](images/001-t01-read.png) | ![](images/008-t01-read.jpg) | ![](images/009-t01-read.jpg) | ![](images/004-t01-read.png) |

### 2. Hades style (turn [2](timeline.md#turn-2--2026-11-30-0414--can-you-add-one-more-art-style-that-is-like-the-game-hades))

The user sent Hades reference art and in-game renders: *"how it looks in the game and the output I am looking for painted on my 3d model"*. The new style uses:
- hard-cut tinted shadows and spot blacks
- ink feathering strokes and a hard teal rim
- a depth-edge ink post pass

A muted ground material stopped the floor from out-shouting the character. The reference images aren't stored in the repo.

![Hades style](images/011-t02-read.jpg)

### 3. Phone support (turn [3](timeline.md#turn-3--2026-11-30-0419--can-we-make-this-mobile-friendly-so-i-can-open-on-my-mobile-device))

- **Layout:** safe-area insets, 44 px touch targets, tap vs drag thresholds, pinch zoom, a swipeable style row and a bottom action bar (Center / Stats / Tweak).
- **Performance:** adaptive resolution steps between 0.5× and 1× when the frame rate sags.
- **Dead end:** lil-gui's auto-placement overrode the layout and covered the style buttons. Fixed by mounting it by hand.
- **Published:** the lab as a private artifact so it opens on a phone ([v1](artifacts/iso-style-lab-v1.html)).

| Portrait | Landscape |
| --- | --- |
| ![](images/014-t03-read.jpg) | ![](images/013-t03-read.jpg) |

### 4. Arcane rework (turn [4](timeline.md#turn-4--2026-11-30-0428--for-arcane-here-are-some-references))

From Arcane references:
- **Surface shading:** a side key light of its own, a brush-broken warm terminator, a teal kicker rim, and a darker ground.
- **Post pass:** Kuwahara painting, depth haze, a faked light shaft, dust and a split-tone grade.

The first republish failed (`edits` can't be combined with `files`). It went out as [v2](artifacts/iso-style-lab-v2.html).

| Before | After |
| --- | --- |
| ![](images/016-t04-read.jpg) | ![](images/018-t04-read.jpg) |

### 5. Merge and hand-off (turns [5–9](timeline.md#turn-5--2026-11-30-0515--can-you-merge-this))

- **Merge:** squash-merged as PR #2. The user added *"Skip post"*, so the merge commit carries `[skip post]` and the repo's auto-post to X didn't fire.
- **Running it locally:** the user asked to turn this into a session they control from their phone. That can't be set up from a cloud session, so the reply gave the Remote Control steps instead.
- **Hand-off prompt:** written for the local session that turns the user's character sheet into a rigged model. That work landed on `main` separately, see [character sheet to rigged 3D model](../2026-11-30-character-sheet-to-rigged-3d-model/README.md).

### 6. From floor plans to a 3D house page (turns [10–12](timeline.md#turn-10--2026-11-30-0634--can-you-find-the-floor-plans-for-my-house))

- **Search:** no floor plans turned up in email. Listing and records sites were blocked from the cloud session.
- **The sketch:** the user then shared the county assessor sketch, and every outer dimension came from it:
  - a one-storey brick house, a 31×30 ft west wing with a 6×5 ft recessed entry and a 27×30 ft east wing (1,710 sq ft living)
  - a 21×22 ft two-car garage
  - a 16×16 ft enclosed porch and a 16×12 ft open porch
  - an 8×6 ft deck
- **Reading the codes:** the assessor codes gave the materials and foundations: `1s Br/B` is one-storey brick over a basement, `EFP/C` is an enclosed frame porch over a crawl space.
- **Model page:** a Three.js page with orbit, front/back/plan views, gable/hip/no-roof options and room labels ([snapshot](artifacts/house-model-v1.html)).
- **Fixes:** the first render had washed-out colours, labels showing through walls, and a plan view rotated 45°. All were fixed before publishing.
- **Guessed:** roof pitch, wall height, windows and colours.

| 3D view | Plan view |
| --- | --- |
| ![](images/023-t12-read.png) | ![](images/024-t12-read.png) |

### 7. The house in the game, with a Sims-style cutaway (turn [13](timeline.md#turn-13--2026-11-30-0649--i-want-to-use-this-3d-model-of-the-house-in-the-game-can-you-put-this-house-in-the-game-a))

The request: *"have the character be in the enclosed porch to start… when the character's in the house, we need to do something like The Sims does, where the walls, some walls are disappeared in the house and the roof can be seen through."*

- **`level/HouseData.js`:** the house in plan feet. 0.21 tiles per foot makes the 1.3-tile character about 6'2" against 9 ft walls. Interior walls are invented (two bedrooms and a living room in the west wing, open plan in the east) because the sketch has none.
- **`level/House.js`:** static geometry is merged (walls below 1.6 ft plus posts, floors, roofs). Above that line each of the 17 walls is its own mesh so it can sink on its own.
  - **Cutaway rule:** the camera looks from +x/+z, so a wall at or past the character on either axis sinks.
  - **Outdoors:** the cutaway also kicks in when the character is hidden behind the house, checked by marching the sight line toward the camera.
- **`systems/NavGrid.js`:** a new pathfinder replaces the tile A*. 3 ft doorways are narrower than a tile, so walking moved to a 1 ft grid.
  - Walls and props are inflated by the agent radius.
  - A* runs on a binary heap, and paths are string-pulled into straight lines.
  - Clicking a wall walks to the nearest free spot next to it.
- **Verified:** porch → yard → front door → living room → bedroom in four styles, with 23–33 draw calls inside and 53 outdoors (budget 100), and no errors.
- **Dead ends:**
  - Artifacts don't serve `.glb` files.
  - The first workaround (glTF JSON with a `data:` buffer) worked locally but uses the meshopt decoder, which the artifact sandbox blocks.
  - After `main` was merged in, the artifact was rebuilt with main's recipe: a non-meshopt GLB wrapped in base64 JSON, plus the `db` capability for presets ([v3](artifacts/iso-style-lab-v3.html) → [v4](artifacts/iso-style-lab-v4.html)).
- **Privacy:** the address was kept out of the code and docs, because the repo may be public.

| Start: enclosed porch, walls cut | Outdoors, roof on | Living room | Hades style |
| --- | --- | --- | --- |
| ![](images/026-t13-read.png) | ![](images/027-t13-read.png) | ![](images/028-t13-read.png) | ![](images/029-t13-read.jpg) |

### 8. Keeping the branch current and documenting (turns [14–17](timeline.md#turn-14--2026-11-30-0728--can-we-merge-main-into-this-branch-also-after-that-is-done-and-we-decide-to-merge-will-it))

- **Merges from `main`:** two merges brought in style presets, the artifact loading fix and the iteration-log hooks. Both merged cleanly and the walkthrough was re-run.
- **Push:**
  - A push was rejected because the remote branch still held PR #2's pre-squash commits.
  - Force-pushing was blocked by the permission check.
  - A `-s ours` merge of the old tip kept the files as they were and allowed a normal push.
- **Why this log was made by hand:** the new pre-commit hook logs a chat only if the session started after the hook existed. This one started before.
- **Extractor fix:** the log script stopped at the point where the chat was summarised, so it missed turns 1–9. It now follows the `logicalParentUuid` link left by summarising.

## Final result

- **The game:** a five-style isometric game set in and around the house. The character starts in the enclosed porch, walks through doorways, and the walls and roof cut away like The Sims. Live: [Iso Style Lab artifact](https://claude.ai/artifact/QiCuTUwsZYdbYWagSqsv8G) (private).
- **The house model page:** [house model artifact](https://claude.ai/artifact/LUdHmZGzqP3fq4cnkJfqRS) (private).

![Living room with the walls cut away](images/028-t13-read.png)

## Open questions and next steps

- Interior walls, doors, windows, roof pitch and colours are placeholders. Photos of the house, or a sketch of the rooms, would let `HouseData.js` match the real layout.
- No furniture yet.
- The cutaway uses a fixed rule for which walls count as being in front. It's tuned for the fixed +x/+z camera and would need revisiting if camera rotation is added.
- On a portrait phone the whole lot fits on screen, so the character starts small. A closer default zoom on phones is worth trying.
- The branch isn't merged into `main` yet. When it is, use `[skip post]` unless the user wants the X post.
