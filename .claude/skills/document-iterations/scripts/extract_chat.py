#!/usr/bin/env python3
"""Turn Claude Code chat transcripts into iteration logs in the repo.

Two modes:

  One chat      extract_chat.py --session current|<uuid>|<path>
  One merge     extract_chat.py --merge --since-commit ORIG_HEAD --head HEAD
                Every chat turn in this repo since the previous merge log (or since the
                previous main commit, for the first one), plus the commits merged.
                Run by the post-merge git hook in .githooks/; safe to run by hand.

Each log is a folder:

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

Transcripts live in ~/.claude/projects/<project>/<session>.jsonl. Only each chat's main
thread is followed (rewound branches and subagent side-chains are skipped). Images
come out of the transcript itself (base64), so they survive after temp files are
gone. Standard library only; uses macOS `sips` to cap image size when available.

Other options:
  --list                     recent chats in this project
  --slug <name>              folder name after the date
  --out game/docs/iterations
  --previews all|none        none = only images Claude sent
  --include-user-images      also copy images the user attached (off: personal material)
  --exclude-tool <substr>    skip previews from matching tools (repeatable)
  --max-px 1600              longest side for stored images (0 = keep)
"""
import argparse
import base64
import datetime as dt
import hashlib
import json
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


# ---------- paths, time, transcripts ----------

def mangle(path: Path) -> str:
    return re.sub(r"[^A-Za-z0-9]", "-", str(path.resolve()))


def project_dirs_for(repo: Path):
    """This repo's transcript folder, plus folders of worktrees inside it."""
    base = Path.home() / ".claude" / "projects"
    name = mangle(repo)
    return [p for p in base.glob(name + "*") if p.is_dir() and (p.name == name or p.name.startswith(name + "-"))]


def find_repo_root(start: Path) -> Path:
    p = start.resolve()
    for q in [p, *p.parents]:
        if (q / ".git").exists():
            return q
    return p


def parse_ts(ts):
    if not ts:
        return None
    try:
        t = dt.datetime.fromisoformat(str(ts).replace("Z", "+00:00"))
        return t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)
    except ValueError:
        return None


def local_time(ts):
    t = parse_ts(ts)
    return t.astimezone().strftime("%Y-%m-%d %H:%M") if t else ""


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
        # A compacted (summarised) chat restarts with parentUuid None; logicalParentUuid
        # links back to the pre-summary turns, so the log keeps the whole conversation.
        last = by_uuid.get(last.get("parentUuid")) or by_uuid.get(last.get("logicalParentUuid"))
    chain.reverse()
    return chain


def all_transcripts(pdirs):
    return sorted((p for d in pdirs for p in d.glob("*.jsonl")), key=lambda p: p.stat().st_mtime, reverse=True)


def list_sessions(pdirs, n=15):
    for p in all_transcripts(pdirs)[:n]:
        rows = load_rows(p)
        prompts = [d for d in rows if is_human_prompt(d)]
        first = prompt_text(prompts[0]["message"]["content"])[:70].replace("\n", " ") if prompts else ""
        when = dt.datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d %H:%M")
        print(f"{p.stem}  {when}  {len(prompts):3d} prompts  {session_title(rows) or first!r}")


def resolve_session(arg: str, pdirs) -> Path:
    if arg == "current":
        files = all_transcripts(pdirs)
        if not files:
            sys.exit("no transcripts found for this repo")
        return files[0]
    p = Path(arg).expanduser()
    if p.exists():
        return p
    for d in pdirs:
        cand = d / f"{arg}.jsonl"
        if cand.exists():
            return cand
    sys.exit(f"session not found: {arg}")


def slugify(s: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:48].strip("-") or "chat"


def git(repo: Path, *args):
    r = subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else ""


# ---------- extraction ----------

def summarize_input(name, inp):
    """Short description of a tool call, used as a preview caption."""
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
        self.by_hash = {}
        self.max_px = max_px
        self.sips = shutil.which("sips")
        self.count = 0

    def _store(self, data: bytes, ext: str, stem: str):
        h = hashlib.sha1(data).hexdigest()
        if h in self.by_hash:
            return self.by_hash[h], False
        self.img_dir.mkdir(parents=True, exist_ok=True)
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


def collect(session: Path, w: Writer, opts, prefix="", since=None, until=None):
    """One chat's turns (optionally only prompts in (since, until]), writing its images."""
    rows = load_rows(session)
    title = session_title(rows)
    turns, cur, n_seen = [], None, 0
    tool_uses = {}
    branches = set()
    art_dir = w.out / "artifacts"

    for d in main_thread(rows):
        if is_human_prompt(d):
            n_seen += 1
            t = parse_ts(d.get("timestamp"))
            in_window = (since is None or (t and t > since)) and (until is None or (t and t <= until))
            if not in_window:
                cur = None
                continue
            cur = {"n": n_seen, "time": d.get("timestamp"), "prompt": prompt_text(d["message"]["content"]),
                   "user_images": [], "sent": [], "previews": [], "artifacts": [], "notes": [], "reply": ""}
            turns.append(cur)
            if d.get("gitBranch"):
                branches.add(d["gitBranch"])
            if opts.include_user_images and isinstance(d["message"]["content"], list):
                for b in d["message"]["content"]:
                    if b.get("type") == "image":
                        rel, _ = w.from_b64(b, f"{prefix}t{cur['n']:02d}-from-you")
                        if rel:
                            cur["user_images"].append(rel)
            continue
        if cur is None:
            continue
        if d.get("gitBranch"):
            branches.add(d["gitBranch"])
        content = (d.get("message") or {}).get("content")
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
                            rel, _ = w.from_file(p, f"{prefix}t{cur['n']:02d}-sent-{slugify(p.stem)}")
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
                            art_dir.mkdir(parents=True, exist_ok=True)
                            snap = art_dir / f"{prefix}{slugify(fp.stem)}-v{art['version'] or 0}{fp.suffix}"
                            shutil.copyfile(fp, snap)
                            art["snapshot"] = f"artifacts/{snap.name}"
                        turn["artifacts"].append(art)
                    continue
                if opts.previews == "none" or any(t in name for t in NOISY_TOOLS) or any(e in name for e in opts.exclude_tool):
                    continue
                for x in blocks:
                    if x.get("type") == "image":
                        rel, new = w.from_b64(x, f"{prefix}t{turn['n']:02d}-{slugify(tool_label(name))}")
                        if rel and new:
                            lines = [ln for ln in text.strip().split("\n") if ln.strip() and not ln.startswith("[Image")]
                            turn["previews"].append({"image": rel, "tool": tool_label(name),
                                                     "call": summarize_input(tool_label(name), inp),
                                                     "note": lines[0][:200] if lines else ""})
    for t in turns:
        t["reply"] = t["notes"][-1] if t["notes"] else ""
        t["notes"] = t["notes"][:-1]
    return {"session": session.stem, "title": title, "branches": sorted(branches), "turns": turns}


# ---------- rendering ----------

def md_quote(text, limit=2500):
    t = text if len(text) <= limit else text[:limit] + " …"
    return "\n".join("> " + line if line.strip() else ">" for line in t.split("\n"))


def render_turns(chat, heading="##"):
    out = []
    for t in chat["turns"]:
        head = t["prompt"].split("\n")[0].lstrip("#").strip()[:90] or "(image only)"
        out += [f"{heading} Turn {t['n']} · {local_time(t['time'])} · {head}", "", md_quote(t["prompt"] or "(no text)"), ""]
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
    return out


def render_artifacts(data):
    arts = [(c, t["n"], a) for c in data["chats"] for t in c["turns"] for a in t["artifacts"]]
    if not arts:
        return []
    multi = len(data["chats"]) > 1
    out = ["## Artifacts", "", f"| {'Chat | ' if multi else ''}Turn | Page | Version | Result |",
           f"| {'--- | ' if multi else ''}--- | --- | --- | --- |"]
    for c, n, a in arts:
        page = f"[{Path(a['file_path'] or '').name or 'page'}]({a['url']})" if a["url"] else Path(a["file_path"] or "").name
        res = "published" if a["ok"] else f"failed: {a['error'] or ''}"
        snap = f" ([snapshot]({a['snapshot']}))" if a.get("snapshot") else ""
        chat = f"{(c['title'] or c['session'][:8]).replace('|', '/')} | " if multi else ""
        out.append(f"| {chat}{n} | {page}{snap} | {a['version'] or ''} | {res.replace('|', '/')} |")
    return out + [""]


def counts(data):
    turns = [t for c in data["chats"] for t in c["turns"]]
    return (len(turns), sum(len(t["sent"]) for t in turns), sum(len(t["previews"]) for t in turns),
            sum(len(t["artifacts"]) for t in turns))


def render_timeline(data):
    n, sent, prev, arts = counts(data)
    branches = sorted({b for c in data["chats"] for b in c["branches"]})
    out = [f"# {data['title']}: timeline", ""]
    if data["mode"] == "merge":
        m = data["merge"]
        tip = (m.get("second_parent") or m.get("commit") or "")[:7]
        nc, nl = len(data["chats"]), len(data.get("linked") or [])
        linked = f" (+{nl} with their own log)" if nl else ""
        out += [f"Merge of `{m.get('branch') or tip}` (tip `{tip}`) into main · {local_time(data['since'])} → {local_time(data['until'])} · "
                f"{nc} chat{'s' if nc != 1 else ''}{linked} · {n} prompts · {sent} images sent · {prev} previews · {arts} artifact publishes", ""]
    else:
        out += [f"Session `{data['chats'][0]['session']}` · {data['date']} · branch {', '.join(branches) or 'n/a'} · "
                f"{n} prompts · {sent} images sent · {prev} previews · {arts} artifact publishes", ""]
    out += ["Generated by the `document-iterations` skill from chat transcripts. Regenerating overwrites this file; "
            "the story lives in [README.md](README.md).", ""]
    if data["mode"] == "merge" and data.get("commits"):
        out += ["## Commits merged", ""] + [f"- `{c['hash']}` {c['subject']}" for c in data["commits"]] + [""]
    if data.get("linked"):
        out += ["## Chats with their own log", ""] + [
            f"- [{c['title'] or c['session']}](../{c['folder']}/README.md) ([timeline](../{c['folder']}/timeline.md))"
            for c in data["linked"]] + [""]
    out += render_artifacts(data)
    if data["mode"] == "merge":
        for c in data["chats"]:
            out += [f"## Chat: {c['title'] or c['session']}", "",
                    f"Session `{c['session']}` · branch {', '.join(c['branches']) or 'n/a'} · {len(c['turns'])} prompts in this window", ""]
            out += render_turns(c, heading="###")
    else:
        out += render_turns(data["chats"][0])
    return "\n".join(out)


def render_story_template(data):
    lead = (f"Merge into main, {local_time(data['since'])} → {local_time(data['until'])}"
            if data["mode"] == "merge" else f"{data['date']} · session `{data['chats'][0]['session']}`")
    return "\n".join([
        f"# {data['title']}", "", f"{lead} · full turn-by-turn log: [timeline.md](timeline.md)", "",
        "<!-- document-iterations: story not written yet. Ask Claude to \"write the story for this iteration log\". -->", "",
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
            chats = j.get("chats") or [{"turns": j.get("turns", [])}]
            n = sum(len(c.get("turns", [])) for c in chats)
            kind = "merge" if j.get("mode") == "merge" else "chat"
            pending = "story to write" if "story not written yet" in (d / "README.md").read_text(encoding="utf-8", errors="ignore") else ""
            logs.append(f"- [{j.get('title') or d.name}]({d.name}/README.md) · {j.get('date')} · {kind} · "
                        f"{len(chats)} chat{'s' if len(chats) != 1 else ''}, {n} prompts · [timeline]({d.name}/timeline.md)"
                        f"{' · ' + pending if pending else ''}")
    (root / "README.md").write_text("\n".join(
        ["# Iteration logs", "",
         "How the game was built: prompts, images, previews, artifacts and decisions. A log is written automatically "
         "for every merge into `main` (the `post-merge` hook in `.githooks/`), and on request for a single chat. "
         "Generated with the `document-iterations` skill (`.claude/skills/document-iterations`).", "", *logs, ""]),
        encoding="utf-8")


def write_log(out: Path, data):
    out.mkdir(parents=True, exist_ok=True)
    (out / "timeline.json").write_text(json.dumps(data, indent=2), encoding="utf-8")
    (out / "timeline.md").write_text(render_timeline(data), encoding="utf-8")
    readme = out / "README.md"
    if not readme.exists():
        readme.write_text(render_story_template(data), encoding="utf-8")


# ---------- modes ----------

def do_chat(a, repo, pdirs, root):
    return chat_log(resolve_session(a.session, pdirs), root, a)


def chat_logs_by_session(root: Path):
    """session id -> folder of its single-chat log, for chats that already have one."""
    found = {}
    for tj in root.glob("*/timeline.json"):
        try:
            j = json.loads(tj.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            continue
        if j.get("mode", "chat") == "chat":
            sid = j.get("session") or ((j.get("chats") or [{}])[0].get("session"))
            if sid:
                found[sid] = tj.parent
    return found


def chat_log(session: Path, root: Path, a, out: Path = None):
    rows = load_rows(session)
    first = next((d for d in rows if is_human_prompt(d)), None)
    date = local_time((first or {}).get("timestamp"))[:10] or dt.date.today().isoformat()
    title = session_title(rows) or (prompt_text(first["message"]["content"])[:60] if first else session.stem)
    if out is None:
        # Keep writing to the chat's existing log folder, even if its title changed since.
        out = chat_logs_by_session(root).get(session.stem) or root / f"{date}-{a.slug or slugify(title)}"
    w = Writer(out, a.max_px)
    chat = collect(session, w, a)
    data = {"mode": "chat", "title": title, "date": date, "generated": dt.datetime.now().isoformat(timespec="seconds"),
            "chats": [chat], "turns": chat["turns"], "session": chat["session"], "branches": chat["branches"]}
    write_log(out, data)
    return out, data, w.count


def merge_info(repo, head):
    commit = git(repo, "rev-parse", head)
    subject = git(repo, "log", "-1", "--format=%s", commit)
    second = git(repo, "rev-parse", "-q", "--verify", f"{commit}^2")
    m = (re.match(r"Merge (?:branch '([^']+)'|pull request #\d+ from [^/\s]+/(\S+)|([\w./-]+):)", subject) or None)
    branch = next((g for g in (m.groups() if m else ()) if g), None)
    if not branch and second:
        branch = git(repo, "name-rev", "--name-only", "--exclude=tags/*", second).split("~")[0].split("^")[0]
    return {"commit": commit, "subject": subject, "branch": branch or None, "second_parent": second or None}


def do_merge(a, repo, pdirs, root):
    since_commit = git(repo, "rev-parse", a.since_commit)
    if not since_commit:
        sys.exit(f"unknown commit: {a.since_commit}")
    info = merge_info(repo, a.head)
    # Already documented (e.g. the hook ran twice for the same merge)?
    prev_untils = []
    for tj in root.glob("*/timeline.json"):
        try:
            j = json.loads(tj.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            continue
        if j.get("mode") != "merge":
            continue
        jm = j.get("merge", {})
        # Parents survive the hook's amend (which adds the log), so match on them.
        same = (jm.get("second_parent") == info["second_parent"]) if info["second_parent"] else (jm.get("commit") == info["commit"])
        if jm.get("parent") == since_commit and same:
            print(json.dumps({"ok": True, "skipped": "already documented", "folder": str(tj.parent.relative_to(repo))}))
            return None, None, 0
        if parse_ts(j.get("until")):
            prev_untils.append(parse_ts(j["until"]))
    # Window: since the last merge log; for the first one, since the previous main commit.
    since = max(prev_untils) if prev_untils else parse_ts(git(repo, "show", "-s", "--format=%cI", since_commit))
    until = dt.datetime.now(dt.timezone.utc)
    commits = [dict(zip(("hash", "subject"), line.split(" ", 1)))
               for line in git(repo, "log", "--no-merges", "--format=%h %s", f"{since_commit}..{info['commit']}").splitlines() if " " in line]

    date = until.astimezone().strftime("%Y-%m-%d")
    title = f"Merge: {info['branch'] or info['subject']}"
    out = root / f"{date}-{a.slug or 'merge-' + slugify(info['branch'] or info['subject'])}"
    if out.exists() and not (out / "timeline.json").exists():
        out = out.with_name(out.name + "-" + info["commit"][:7])
    w = Writer(out, a.max_px)
    chats, linked = [], []
    logged = chat_logs_by_session(root)
    candidates = [p for p in all_transcripts(pdirs) if since is None or
                  dt.datetime.fromtimestamp(p.stat().st_mtime, dt.timezone.utc) > since]
    for i, p in enumerate(sorted(candidates, key=lambda p: p.stat().st_mtime)):
        if p.stem in logged:
            # This chat has its own log (written by the pre-commit hook or by hand): refresh it
            # and link to it rather than copying its turns into the merge log too.
            folder, cdata, _ = chat_log(p, root, a, out=logged[p.stem])
            if any(t for t in cdata["chats"][0]["turns"] if (lambda ts: ts and ts > since)(parse_ts(t["time"]))):
                linked.append({"session": p.stem, "title": cdata["title"], "folder": folder.name})
            continue
        c = collect(p, w, a, prefix=f"c{i + 1}-", since=since, until=until)
        if c["turns"]:
            chats.append(c)
    if not chats and not linked:
        print(json.dumps({"ok": True, "skipped": "no chat activity since the last merge log",
                          "since": since.isoformat() if since else None}))
        return None, None, 0
    data = {"mode": "merge", "title": title, "date": date, "generated": dt.datetime.now().isoformat(timespec="seconds"),
            "since": since.isoformat() if since else None, "until": until.isoformat(),
            "merge": {**info, "parent": since_commit},
            "commits": commits, "chats": chats, "linked": linked}
    write_log(out, data)
    return out, data, w.count


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--session", help="'current', a session uuid, or a .jsonl path")
    ap.add_argument("--merge", action="store_true", help="document all chats since the last merge log")
    ap.add_argument("--since-commit", default="ORIG_HEAD", help="merge mode: main before the merge")
    ap.add_argument("--head", default="HEAD", help="merge mode: the merge commit")
    ap.add_argument("--list", action="store_true", help="list recent chats in this project")
    ap.add_argument("--project-dir", help="transcript folder (default: derived from the repo path)")
    ap.add_argument("--out", default="game/docs/iterations", help="logs folder, relative to the repo root")
    ap.add_argument("--slug", help="folder name after the date")
    ap.add_argument("--previews", choices=["all", "none"], default="all")
    ap.add_argument("--include-user-images", action="store_true", help="also copy images the user attached")
    ap.add_argument("--exclude-tool", action="append", default=[], help="skip previews from tools whose name contains this")
    ap.add_argument("--max-px", type=int, default=1600, help="longest side for stored images (0 = keep)")
    a = ap.parse_args()

    repo = find_repo_root(Path.cwd())
    pdirs = [Path(a.project_dir).expanduser()] if a.project_dir else project_dirs_for(repo)
    if a.list or not (a.session or a.merge):
        list_sessions(pdirs)
        return
    root = repo / a.out
    root.mkdir(parents=True, exist_ok=True)
    out, data, n_img = do_merge(a, repo, pdirs, root) if a.merge else do_chat(a, repo, pdirs, root)
    if out is None:
        return
    rebuild_index(root)
    # Paths the git hooks should stage, one per line, ahead of the JSON summary.
    for p in [out, *[root / c["folder"] for c in data.get("linked", [])], root / "README.md"]:
        print(f"@@add {p.relative_to(repo)}")
    n, sent, prev, arts = counts(data)
    print(json.dumps({"ok": True, "folder": str(out.relative_to(repo)), "chats": len(data["chats"]), "prompts": n,
                      "images_written": n_img, "sent": sent, "previews": prev, "artifacts": arts,
                      "story": str((out / "README.md").relative_to(repo))}, indent=2))


if __name__ == "__main__":
    main()
