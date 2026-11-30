# Iso Style Lab

Isometric Three.js prototype for choosing an art direction. The scene and character are fixed; five interchangeable rendering styles sit on top so you can compare them like for like.

```bash
cd game
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # production bundle in dist/
```

## On a phone

- **Same Wi-Fi as your computer:** `npm run dev:lan`, then open the `Network:` URL Vite prints (e.g. `http://192.168.1.20:5173`) on the phone. This exposes the dev server to your local network while it runs.
- **Anywhere:** `npm run build -- --base ./` produces a `dist/` folder that works from any static host or subfolder.

Touch: tap a tile to walk, one-finger drag to pan, pinch to zoom. The style row scrolls sideways, and the bottom bar has **Center**, **Stats** and **Tweak**. Phones start with stats hidden and controls collapsed. Rendering resolution adapts to keep the frame rate up (`systems/AdaptiveResolution.js`, tuned in `Constants.js → ADAPTIVE`). The current value is shown as *Pixel ratio* in Stats.

## Controls

| Input | Action |
| --- | --- |
| Click / tap a tile | Walk there (A* pathing around props) |
| Drag, right-drag, WASD / arrows | Pan |
| Mouse wheel, pinch, `+` / `-` | Zoom toward the cursor |
| `F` | Recenter on the character |
| `1` – `5` | Toon / Spider-Verse / Arcane / Hades / Flat |
| `` ` `` | Toggle the stats panel |

The panel on the right edits the active style's uniforms live. Each style keeps its own values when you switch away and back. Values reset on reload, so copy the ones you like into the style file.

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

- **One material per style for the whole scene.** Base colour comes from vertex or instance colour (`level/geometry.js → paint()`), so switching style reassigns about three shared materials. Shader programs are precompiled for every style at startup, including the variants that render into the offscreen target, so switching never stalls.
- **Instancing.** 100 tiles plus about 80 trees, rocks and crates render in 5 instanced draws. Outline hulls share the same `instanceMatrix` buffer, so nothing is uploaded twice.
- **Draw-call budget:** 100, flagged red in the stats panel. Current counts: Flat 13, Toon 24, Spider-Verse, Arcane and Hades 25. The placeholder character is 7 meshes (14 draws with outlines). A single skinned Blender mesh would be 2.
- **Fill rate.** Pixel ratio is capped at 2. Post-processing styles render offscreen at a pixel ratio of 1.5 with 4× MSAA, and that target only exists while such a style is active.
- **Textures.** Everything is procedural and tiny today: a 256×1 ramp, a 128² brush texture and a 64² blob shadow. For real art, `level/AssetLoader.js` is set up for glTF with **meshopt/Draco + KTX2** and is lazy-loaded (a separate chunk, about 48 KB gzipped). Recommended pipeline:
  `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress ktx2`
  KTX2 stays compressed in GPU memory, unlike PNG or WebP, which expand to raw RGBA.
- **Shadows** are a blob decal, not shadow maps. Decide on real shadows per style once one is chosen.
- **Loop:** `renderer.setAnimationLoop` with `THREE.Timer`. `renderer.info.autoReset = false`, so the stats panel counts the scene and post passes together.

## Structure (game-creator convention)

```
src/
  core/      Game.js (orchestrator), EventBus.js, GameState.js, Constants.js (all tunables)
  systems/   CameraRig.js (2:1 dimetric ortho), InputSystem.js, Pathfinding.js (A*)
  gameplay/  Player.js (placeholder humanoid, walk cycle, click-to-move)
  level/     LevelBuilder.js (instanced board + props), AssetLoader.js, geometry.js
  styles/    one module per style + StyleManager + post/PostPipeline
  ui/        DebugPanel.js, StylePanel.js, ui.css
```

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
