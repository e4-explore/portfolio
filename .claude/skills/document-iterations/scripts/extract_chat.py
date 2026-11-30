#!/usr/bin/env python3
"""Turn a Claude Code chat transcript into an iteration log in the repo.

Reads ~/.claude/projects/<project>/<session>.jsonl (the chat's transcript) and writes:

  <out>/<date>-<slug>/
    timeline.md     generated: every turn, in order (prompt, images sent, previews,
                    artifacts, Claude's reply). Safe to regenerate.
    timeline.json   the same, structured.
    README.md       the stage-by-stage story. Created as a template only if missing,
                    so a written story is never overwritten.
    images/         images Claude sent (SendUserFile) and previews it looked at
                    (screenshots, renders, Read images), de-duplicated.
    artifacts/      a snapshot of each published Artifact page file, when small.
  <out>/README.md   index of all logs (rebuilt each run).

Only the main thread is followed (rewound branches and subagent side-chains are
skipped). Images come out of the transcript itself (base64), so they survive even
after the original temp files are gone. Standard library only; uses macOS `sips`
to cap image size when available.

Usage:
  extract_chat.py --list                         # recent chats in this project
  extract_chat.py --session current              # the newest chat (usually this one)
  extract_chat.py --session <uuid|path> [--slug character-model] [--out game/docs/iterations]
      [--previews all|none] [--include-user-images] [--max-px 1600]
      [--exclude-tool claude-in-chrome] (repeatable; substring of the tool name)
"""
import argparse
import base64
import datetime as dt
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

IMG_EXT = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif"}
IMAGE_FILE_EXT = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_SNAPSHOT_BYTES = 512 * 1024
# Tool calls whose image results are housekeeping, not part of the story.
NOISY_TOOLS = ("ToolSearch", "update_plan", "wrap_up")


def project_dir_for(cwd: Path) -> Path:
    return Path.home() / ".claude" / "projects" / re.sub(r"[^A-Za-z0-9]", "-", str(cwd.resolve()))


def find_repo_root(start: Path) -> Path:
    p = start.resolve()
    for q in [p, *p.parents]:
        if (q / ".git").exists():
            return q
    return p


def load_rows(path: Path):
    rows = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return rows


def session_title(rows):
    title = None
    for d in rows:
        if d.get("type") == "custom-title" and d.get("customTitle"):
            title = d["customTitle"]
    return title


def is_human_prompt(d):
    return d.get("type") == "user" and (d.get("origin") or {}).get("kind") == "human" and not d.get("isSidechain")


def prompt_text(content):
    if isinstance(content, str):
        text = content
    else:
        text = "\n".join(b.get("text", "") for b in content if b.get("type") == "text")
    text = re.sub(r"<system-reminder>.*?</system-reminder>", "", text, flags=re.S)
    text = re.sub(r"</?pasted_content[^>]*>", "", text)
    return text.strip()


def main_thread(rows):
    """Walk back from the last message so rewound branches drop out."""
    by_uuid = {d["uuid"]: d for d in rows if d.get("uuid")}
    last = None
    for d in rows:
        if d.get("uuid") and d.get("type") in ("user", "assistant") and not d.get("isSidechain"):
            last = d
    chain, seen = [], set()
    while last is not None and last["uuid"] not in seen:
        seen.add(last["uuid"])
        chain.append(last)
        last = by_uuid.get(last.get("parentUuid"))
    chain.reverse()
    return chain


def list_sessions(pdir: Path, n=15):
    files = sorted(pdir.glob("*.jsonl"), key=lambda p: p.stat().st_mtime, reverse=True)[:n]
    for p in files:
        rows = load_rows(p)
        prompts = [d for d in rows if is_human_prompt(d)]
        first = prompt_text(prompts[0]["message"]["content"])[:70].replace("\n", " ") if prompts else ""
        when = dt.datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d %H:%M")
        print(f"{p.stem}  {when}  {len(prompts):3d} prompts  {session_title(rows) or first!r}")


def resolve_session(arg: str, pdir: Path) -> Path:
    if arg == "current":
        files = sorted(pdir.glob("*.jsonl"), key=lambda p: p.stat().st_mtime, reverse=True)
        if not files:
            sys.exit(f"no transcripts in {pdir}")
        return files[0]
    p = Path(arg).expanduser()
    if p.exists():
        return p
    cand = pdir / f"{arg}.jsonl"
    if cand.exists():
        return cand
    sys.exit(f"session not found: {arg} (looked in {pdir})")


def slugify(s: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:48].strip("-") or "chat"


def summarize_input(name, inp):
    """Short human description of a tool call, used as a preview caption."""
    if not isinstance(inp, dict):
        return name
    for k in ("file_path", "path", "url", "target", "mode", "action"):
        v = inp.get(k)
        if v:
            return f"{name} {k}={json.dumps(v)[:120]}"
    if name.endswith("browser_batch"):
        acts = [a.get("name") + ":" + str((a.get("input") or {}).get("action", "")) for a in inp.get("actions", [])]
        return f"{name} [{', '.join(acts)[:160]}]"
    return name


def tool_label(name: str) -> str:
    """mcp__Claude_Browser__computer -> browser.computer, mcp__blender__look -> blender.look."""
    if name.startswith("mcp__"):
        parts = name.split("__")
        srv = parts[1].lower().replace("claude_", "").replace("claude-in-", "")
        return f"{srv}.{parts[-1]}"
    return name


class Writer:
    def __init__(self, out: Path, max_px: int):
        self.out = out
        self.img_dir = out / "images"
        self.img_dir.mkdir(parents=True, exist_ok=True)
        self.by_hash = {}
        self.max_px = max_px
        self.sips = shutil.which("sips")
        self.count = 0

    def _store(self, data: bytes, ext: str, stem: str):
        h = hashlib.sha1(data).hexdigest()
        if h in self.by_hash:
            return self.by_hash[h], False
        self.count += 1
        name = f"{self.count:03d}-{stem}.{ext}"
        path = self.img_dir / name
        path.write_bytes(data)
        self._shrink(path)
        rel = f"images/{name}"
        self.by_hash[h] = rel
        return rel, True

    def _shrink(self, path: Path):
        if not (self.sips and self.max_px):
            return
        try:
            info = subprocess.run([self.sips, "-g", "pixelWidth", "-g", "pixelHeight", str(path)],
                                  capture_output=True, text=True, timeout=30).stdout
            dims = [int(x) for x in re.findall(r"pixel(?:Width|Height): (\d+)", info)]
            if dims and max(dims) > self.max_px:
                subprocess.run([self.sips, "-Z", str(self.max_px), str(path)], capture_output=True, timeout=60)
        except (subprocess.SubprocessError, ValueError, OSError):
            pass

    def from_b64(self, block, stem):
        src = block.get("source") or {}
        if src.get("type") != "base64":
            return None, False
        ext = IMG_EXT.get(src.get("media_type"), "png")
        return self._store(base64.b64decode(src["data"]), ext, stem)

    def from_file(self, path: Path, stem):
        if not path.exists() or path.suffix.lower() not in IMAGE_FILE_EXT:
            return None, False
        return self._store(path.read_bytes(), path.suffix.lower().lstrip(".").replace("jpeg", "jpg"), stem)


def extract(session: Path, out: Path, previews: str, include_user_images: bool, exclude: list, max_px: int):
    rows = load_rows(session)
    chain = main_thread(rows)
    title = session_title(rows)
    w = Writer(out, max_px)
    (out / "artifacts").mkdir(exist_ok=True)

    turns, cur = [], None
    tool_uses = {}  # tool_use_id -> (name, input, turn)
    branches = set()

    def new_turn(d):
        nonlocal cur
        cur = {"n": len(turns) + 1, "time": d.get("timestamp"), "prompt": prompt_text(d["message"]["content"]),
               "user_images": [], "sent": [], "previews": [], "artifacts": [], "notes": [], "reply": ""}
        turns.append(cur)
        if include_user_images and isinstance(d["message"]["content"], list):
            for b in d["message"]["content"]:
                if b.get("type") == "image":
                    rel, _ = w.from_b64(b, f"t{cur['n']:02d}-from-you")
                    if rel:
                        cur["user_images"].append(rel)

    for d in chain:
        if d.get("gitBranch"):
            branches.add(d["gitBranch"])
        if is_human_prompt(d):
            new_turn(d)
            continue
        if cur is None:
            continue
        msg = d.get("message") or {}
        content = msg.get("content")
        if d.get("type") == "assistant" and isinstance(content, list):
            for b in content:
                if b.get("type") == "text" and b.get("text", "").strip():
                    cur["notes"].append(b["text"].strip())
                elif b.get("type") == "tool_use":
                    name, inp = b.get("name", ""), b.get("input") or {}
                    tool_uses[b.get("id")] = (name, inp, cur)
                    if name == "SendUserFile":
                        for f in inp.get("files", []):
                            p = Path(f).expanduser()
                            rel, _ = w.from_file(p, f"t{cur['n']:02d}-sent-{slugify(p.stem)}")
                            cur["sent"].append({"file": f, "image": rel, "caption": inp.get("caption", "")})
        elif d.get("type") == "user" and isinstance(content, list):
            for b in content:
                if b.get("type") != "tool_result":
                    continue
                name, inp, turn = tool_uses.get(b.get("tool_use_id"), ("", {}, cur))
                res = b.get("content")
                blocks = res if isinstance(res, list) else [{"type": "text", "text": res or ""}]
                text = "\n".join(x.get("text", "") for x in blocks if x.get("type") == "text")
                if name == "Artifact":
                    action = inp.get("action") or "publish"
                    if action == "publish" and (inp.get("file_path") or inp.get("type_url")):
                        m = re.search(r"https://claude\.ai/(?:code/)?artifact/[A-Za-z0-9-]+", text)
                        ver = re.search(r"Version (\d+)", text)
                        ok = bool(m) and "Nothing was published" not in text and not b.get("is_error")
                        art = {"file_path": inp.get("file_path"), "url": m.group(0) if m else None,
                               "version": int(ver.group(1)) if ver else None, "ok": ok,
                               "description": inp.get("description", ""), "capabilities": inp.get("capabilities"),
                               "files": sorted((inp.get("files") or {}).keys()) if isinstance(inp.get("files"), dict) else [],
                               "error": None if ok else text.strip().split("\n")[0][:300]}
                        fp = Path(inp["file_path"]) if inp.get("file_path") else None
                        if ok and fp and fp.exists() and fp.stat().st_size <= MAX_SNAPSHOT_BYTES:
                            snap = out / "artifacts" / f"{slugify(fp.stem)}-v{art['version'] or 0}{fp.suffix}"
                            shutil.copyfile(fp, snap)
                            art["snapshot"] = f"artifacts/{snap.name}"
                        turn["artifacts"].append(art)
                    continue
                if previews == "none" or any(t in name for t in NOISY_TOOLS) or any(e in name for e in exclude):
                    continue
                for x in blocks:
                    if x.get("type") == "image":
                        rel, new = w.from_b64(x, f"t{turn['n']:02d}-{slugify(tool_label(name))}")
                        if rel and new:
                            lines = [ln for ln in text.strip().split("\n") if ln.strip() and not ln.startswith("[Image")]
                            cap = lines[0][:200] if lines else ""
                            turn["previews"].append({"image": rel, "tool": tool_label(name),
                                                     "call": summarize_input(tool_label(name), inp), "note": cap})

    for t in turns:
        t["reply"] = t["notes"][-1] if t["notes"] else ""
        t["notes"] = t["notes"][:-1]

    first_time = turns[0]["time"] if turns else None
    date = local_time(first_time)[:10] or dt.date.today().isoformat()
    data = {"session": session.stem, "title": title, "date": date, "branches": sorted(branches),
            "generated": dt.datetime.now().isoformat(timespec="seconds"), "turns": turns}
    (out / "timeline.json").write_text(json.dumps(data, indent=2), encoding="utf-8")
    (out / "timeline.md").write_text(render_timeline(data), encoding="utf-8")
    readme = out / "README.md"
    if not readme.exists():
        readme.write_text(render_story_template(data), encoding="utf-8")
    return data, w.count


def local_time(ts):
    """Transcript timestamps are UTC ISO strings; show local time."""
    if not ts:
        return ""
    try:
        return dt.datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone().strftime("%Y-%m-%d %H:%M")
    except ValueError:
        return ts[:16].replace("T", " ")


def md_quote(text, limit=2500):
    t = text if len(text) <= limit else text[:limit] + " …"
    return "\n".join("> " + line if line.strip() else ">" for line in t.split("\n"))


def render_timeline(data):
    turns = data["turns"]
    arts = [(t["n"], a) for t in turns for a in t["artifacts"]]
    out = [f"# {data['title'] or 'Chat'}: timeline", "",
           f"Session `{data['session']}` · {data['date']} · branch {', '.join(data['branches']) or 'n/a'} · "
           f"{len(turns)} prompts · {sum(len(t['sent']) for t in turns)} images sent · "
           f"{sum(len(t['previews']) for t in turns)} previews · {len(arts)} artifact publishes", "",
           "Generated by the `document-iterations` skill from the chat transcript. Regenerating overwrites this file; "
           "the story lives in [README.md](README.md).", ""]
    if arts:
        out += ["## Artifacts", "", "| Turn | Page | Version | Result |", "| --- | --- | --- | --- |"]
        for n, a in arts:
            page = f"[{Path(a['file_path'] or '').name or 'page'}]({a['url']})" if a["url"] else Path(a["file_path"] or "").name
            res = "published" if a["ok"] else f"failed: {a['error'] or ''}"
            snap = f" ([snapshot]({a['snapshot']}))" if a.get("snapshot") else ""
            out.append(f"| {n} | {page}{snap} | {a['version'] or ''} | {res.replace('|', '/')} |")
        out.append("")
    for t in turns:
        head = t["prompt"].split("\n")[0].lstrip("#").strip()[:90] or "(image only)"
        out += [f"## Turn {t['n']} · {local_time(t['time'])} · {head}", "", md_quote(t["prompt"] or "(no text)"), ""]
        for img in t["user_images"]:
            out += [f"![Attached by you]({img})", ""]
        if t["sent"]:
            out += ["**Sent to you**", ""]
            for s in t["sent"]:
                out += [f"![{s['caption'][:80]}]({s['image']})" if s["image"] else f"`{s['file']}` (file not found)", ""]
                if s["caption"]:
                    out += [f"*{s['caption']}*", ""]
        for a in t["artifacts"]:
            out += [f"**Artifact:** {'[' + a['url'] + '](' + a['url'] + ')' if a['url'] else 'not published'}"
                    f"{' v' + str(a['version']) if a['version'] else ''}. {a['description'] or a['error'] or ''}", ""]
        if t["previews"]:
            out += [f"<details><summary>Previews ({len(t['previews'])})</summary>", ""]
            for p in t["previews"]:
                out += [f"![{p['tool']}]({p['image']})", "", f"<sub>{p['call']}{' · ' + p['note'] if p['note'] else ''}</sub>", ""]
            out += ["</details>", ""]
        if t["notes"]:
            out += [f"<details><summary>Working notes ({len(t['notes'])})</summary>", ""]
            out += ["- " + n.replace("\n", " ")[:400] for n in t["notes"]]
            out += ["", "</details>", ""]
        if t["reply"]:
            out += ["**Claude's reply**", "", t["reply"], ""]
        out += ["---", ""]
    return "\n".join(out)


def render_story_template(data):
    return "\n".join([
        f"# {data['title'] or 'Chat'}", "",
        f"{data['date']} · session `{data['session']}` · full turn-by-turn log: [timeline.md](timeline.md)", "",
        "## Summary", "", "_What we set out to do and where it ended up._", "",
        "## Stages", "", "_One section per stage: goal, what changed, key images, decisions and dead ends._", "",
        "## Final result", "", "", "## Open questions and next steps", "", ""])


def rebuild_index(root: Path):
    logs = []
    for d in sorted(root.iterdir(), reverse=True):
        tj = d / "timeline.json"
        if d.is_dir() and tj.exists():
            try:
                j = json.loads(tj.read_text(encoding="utf-8"))
            except json.JSONDecodeError:
                continue
            logs.append(f"- [{j.get('title') or d.name}]({d.name}/README.md) · {j.get('date')} · "
                        f"{len(j.get('turns', []))} prompts · [timeline]({d.name}/timeline.md)")
    (root / "README.md").write_text("\n".join(
        ["# Iteration logs", "", "How the game was built, chat by chat: prompts, images, previews, artifacts and decisions. "
         "Generated with the `document-iterations` skill (`.claude/skills/document-iterations`).", "", *logs, ""]), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--session", help="'current', a session uuid, or a .jsonl path")
    ap.add_argument("--list", action="store_true", help="list recent chats in this project")
    ap.add_argument("--project-dir", help="transcript folder (default: derived from the repo path)")
    ap.add_argument("--out", default="game/docs/iterations", help="logs folder, relative to the repo root")
    ap.add_argument("--slug", help="folder name after the date (default: from the chat title)")
    ap.add_argument("--previews", choices=["all", "none"], default="all")
    ap.add_argument("--include-user-images", action="store_true", help="also copy images you attached")
    ap.add_argument("--exclude-tool", action="append", default=[], help="skip previews from tools whose name contains this")
    ap.add_argument("--max-px", type=int, default=1600, help="longest side for stored images (0 = keep)")
    a = ap.parse_args()

    repo = find_repo_root(Path.cwd())
    pdir = Path(a.project_dir).expanduser() if a.project_dir else project_dir_for(repo)
    if a.list or not a.session:
        list_sessions(pdir)
        return
    session = resolve_session(a.session, pdir)
    rows = load_rows(session)
    first = next((d for d in rows if is_human_prompt(d)), None)
    date = local_time((first or {}).get("timestamp"))[:10] or dt.date.today().isoformat()
    slug = a.slug or slugify(session_title(rows) or (prompt_text(first["message"]["content"])[:60] if first else session.stem))
    root = repo / a.out
    out = root / f"{date}-{slug}"
    out.mkdir(parents=True, exist_ok=True)
    data, n_img = extract(session, out, a.previews, a.include_user_images, a.exclude_tool, a.max_px)
    rebuild_index(root)
    print(json.dumps({"ok": True, "folder": str(out.relative_to(repo)), "prompts": len(data["turns"]),
                      "images_written": n_img,
                      "sent": sum(len(t["sent"]) for t in data["turns"]),
                      "previews": sum(len(t["previews"]) for t in data["turns"]),
                      "artifacts": sum(len(t["artifacts"]) for t in data["turns"]),
                      "story": str((out / "README.md").relative_to(repo))}, indent=2))


if __name__ == "__main__":
    main()
