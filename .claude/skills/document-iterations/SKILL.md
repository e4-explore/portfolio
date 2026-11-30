---
name: document-iterations
description: Document how something was built in a Claude Code chat, from first prompt to finished result, as an iteration log in the repo, including every image Claude sent, the previews and screenshots it checked, every Artifact it published, the prompts, and the stage-by-stage decisions. Use this whenever the user asks to document, log, record, archive, write up or keep a history of a chat, its iterations, images, renders, screenshots or artifacts, or says to save "how we built this" or "the process" somewhere. Also use it at the end of any session that changed the game in `game/` (new art, styles, characters, mechanics), even if the user doesn't ask in those words, and offer it after a session that produced several images or artifacts.
---

# Document iterations

Each chat that changes the game becomes an **iteration log**: a folder in the repo with
the images, artifacts and a readable story of how the work went from start to finish, so
it can be referenced later and shared.

```
game/docs/iterations/
  README.md                          index of every log (rebuilt automatically)
  2026-11-30-character-sheet-to-rigged-3d-model/
    README.md      the story: stages, decisions, key images      ← you write this
    timeline.md    every turn: prompt, images sent, previews, artifacts, reply  (generated)
    timeline.json  same data, structured                                     (generated)
    images/        images Claude sent + previews it checked, de-duplicated    (generated)
    artifacts/     snapshot of each published Artifact page file              (generated)
```

The split matters: `timeline.md` is regenerated whenever the script runs (for example when
the chat continues), while `README.md` is your written story and is never overwritten.

## 1. Pick the chat

The script reads Claude Code's own transcript of a chat. List recent chats in this project:

```bash
python3 .claude/skills/document-iterations/scripts/extract_chat.py --list
```

`--session current` is the most recently active chat, normally the one you're in. For
another chat, pass its id from the list. If the user names a chat by topic, match it
against the titles and first prompts the list prints, and confirm when unsure.

## 2. Extract

Run from the repo root:

```bash
python3 .claude/skills/document-iterations/scripts/extract_chat.py --session current
```

Useful options:
- `--slug <name>` sets the folder name after the date; by default it comes from the chat title.
- `--previews none` keeps only the images Claude sent. Use it for chats with hundreds of screenshots.
- `--include-user-images` also copies images the user attached, such as reference sheets
  or screenshots of their accounts. It's off by default because those are the user's own
  material, often personal. Turn it on only when the user asks.
- `--exclude-tool <substring>` drops previews from tools whose name contains the substring,
  for example `claude-in-chrome` for browsing on third-party sites.
- `--max-px 1600` caps image size (macOS `sips`), which keeps the repo light.

The script prints a summary: counts of prompts, sent images, previews and artifacts. A
chat that ran on for a long time can be re-extracted later; the generated files are
replaced and the story is kept.

## 3. Review the images before anything is committed

Previews are whatever Claude looked at, and that can include pages that shouldn't go in a
repo: account dashboards, billing or credit screens, sign-in pages, emails, API keys,
other people's data. Skim `images/` (open a few files, or use the timeline) and delete
anything sensitive, then regenerate with `--exclude-tool` if a whole tool's previews
should go. Also tell the user if images show a real person's face or body (theirs
included), so they can decide before the log lands in a repo that may be public.

## 4. Write the story (README.md)

Read `timeline.md` (and `timeline.json` if you need detail). Then replace the README
template with a narrative someone who wasn't in the chat can follow. Build it from what
actually happened, not from the plan:

- **Summary:** what was asked, what came out, in three to five sentences.
- **Stages:** group turns into the real phases of the work, for example "Environment
  setup", "Likeness route", "Base model", "Retopology and texture", "Rig and animation",
  "Engine integration", "Style comparison". For each stage give:
  - the goal and the turns it covers (link `timeline.md#turn-N` headings),
  - what changed (files, assets, numbers such as triangle counts, sizes, draw calls, fps),
  - one to three key images, embedded from `images/`, choosing before/after pairs where
    they exist,
  - decisions and why, plus dead ends and fixes (a failed export, a wrong texture
    mask): these are the most useful part for later readers,
  - artifacts published in that stage, with links.
- **Final result:** the finished state, with the best image(s) and the artifact links.
- **Open questions and next steps:** what was left undone or unverified.

Write plainly. Quote the user's own words when they set a direction ("6.5 heads with
slightly larger hands and feet"). Use numbers from the transcript rather than adjectives.

## 5. Finish

- Tell the user where the log is, how many images, previews and artifacts it holds, and
  what you removed in step 3.
- Commit only if the user asks. Iteration logs can be large (images), so mention the
  folder size (`du -sh`) when it's over about 20 MB. On this repo, put `[skip post]` in the
  commit title when the commit lands on `main`, because every push to `main` triggers an
  automatic post to X.

## What the script captures

- **Prompts:** every message the user typed, in order. Rewound branches and subagent
  side-chains are left out.
- **Sent images:** files from each `SendUserFile` call, with the caption.
- **Previews:** every image a tool returned, such as Blender renders, browser screenshots
  and images opened with Read. Housekeeping tools are skipped and duplicates are stored once.
- **Artifacts:** every publish attempt, with URL, version, description and failures (a
  failed publish is part of the story), plus a snapshot of the page file when it's under
  512 KB.
- **Claude's text:** the closing reply of each turn, and the shorter working notes along
  the way.
