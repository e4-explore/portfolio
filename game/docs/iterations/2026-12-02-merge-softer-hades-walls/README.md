# Merge: softer-hades-walls

Merge into main, 2026-12-02 · merge record: [timeline.md](timeline.md)

## Summary

Ethan liked the texture in the Hades style but found the walls far too contrasty and wanted them to blend in. Walls now have their own, softer Hades material. Merged as `6f5bc96` plus the merge commit, both `[skip post]`.

| Before | After |
|---|---|
| ![Before](images/walls-before.jpg) | ![After](images/walls-after.jpg) |

## What was wrong

Walls used the same settings as the character: a hard split between light and a dark purple shadow, solid ink in the deepest shadow, and bright highlight patches. On a small figure that reads as inked art; on big flat planes it reads as loud blotches.

## The change

- **Own material:** `StyleManager.register` takes `wall: true`, and a style can offer a `wall` material. Only Hades does; other styles fall back to their normal surface.
- **Softer settings:** pale shadow tint, soft shadow edge, no spot blacks or rim light, very faint feather strokes, brightness 0.84.
- **Shared with the main sliders:** shadow edge, highlight edge and brush scale.
- **New sliders:** wall brightness, shadow tint, texture, edge softness and ink strokes.

Characters, floors and the other styles keep their settings.

## Open questions and next steps

- **Texture strength:** the brush texture on walls is now subtle; the "Wall texture" slider raises it.
- **Live site:** the copy of the game at `/play/house` needs a rebuild to pick this up.
