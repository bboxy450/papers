#!/usr/bin/env python3
# Project: bboxy450 papers — https://github.com/bboxy450/papers
# Credit copied or adapted reuse accurately: https://github.com/bboxy450/papers/blob/main/ATTRIBUTION.md
"""Assemble the corpus into dist/: every record at its own URL as plain text, index.json,
llms.txt, llms-full.txt, and the map servitor's embedded table (viewer/src/corpus.rs).

    python3 build.py            write viewer/src/corpus.rs and dist/ (expects viewer.wasm built: make)
    python3 build.py --check    exit 1 if a record has no title, a paper has no intent or claims,
                                or a [[link]] in a paper does not resolve
"""
import hashlib, json, math, os, re, shutil, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = "https://papers.bboxy450.lol"
REPO = "https://github.com/bboxy450/papers"
KINDS = ["paper", "spec-den", "spec-md", "proof-lean"]  # the order the map draws them in


def den_text(src, field):
    """The value of a one-line Text field in a Den header record."""
    m = re.search(r'^\s*' + field + r'\s+"((?:[^"\\]|\\.)*)"', src, re.M)
    return m.group(1).replace('\\"', '"').replace("\\\\", "\\") if m else ""


def den_list(src, field):
    """A Den list field: quoted items separated by commas, possibly across lines."""
    m = re.search(r'^\s*' + field + r'\s+((?:"(?:[^"\\]|\\.)*"\s*,?\s*)+)', src, re.M)
    return [s.replace('\\"', '"') for s in re.findall(r'"((?:[^"\\]|\\.)*)"', m.group(1))] if m else []


def front(src, field):
    """A scalar from a Markdown record's YAML header, without a YAML parser."""
    if not src.startswith("---"):
        return ""
    head = src[3:src.find("\n---", 3)]
    m = re.search(r"^" + field + r":\s*(.+)$", head, re.M)
    if not m:
        return ""
    v = m.group(1).strip()
    if len(v) > 1 and v[0] == v[-1] and v[0] in "'\"":
        v = v[1:-1].replace("''", "'")
    return v


def record(path):
    raw = open(os.path.join(ROOT, path), "rb").read()
    src = raw.decode("utf-8", "replace")
    stem = os.path.splitext(os.path.basename(path))[0]
    ext = os.path.splitext(path)[1]
    r = {"path": path, "slug": stem, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
    if path.startswith("papers/"):
        r.update(kind="paper", title=den_text(src, "title"), intent=den_text(src, "intent"),
                 claims=den_list(src, "claims"), evidence=den_list(src, "evidence") or [den_text(src, "evidence")],
                 origin=den_list(src, "origin") or [den_text(src, "origin")], cites=den_list(src, "cites"))
        m = re.search(r'status\s+(\w+)\s+on\s+date"([^"]+)"', src)
        r["status"], r["date"] = (m.group(1), m.group(2)) if m else ("", "")
    elif ext == ".den":
        intent = den_text(src, "intent")
        r.update(kind="spec-den", title=den_text(src, "title") or intent.split(". ")[0] or stem, intent=intent)
    elif ext == ".md":
        h1 = re.search(r"^# (.+)$", src, re.M)
        r.update(kind="spec-md", title=front(src, "title") or (h1.group(1) if h1 else stem), intent=front(src, "intent"))
    else:
        r.update(kind="proof-lean", title=stem + " (Lean proof)", intent="Kernel-checked proof for the Den spec of the same name.")
    r["links"] = sorted(set(re.findall(r"\[\[([^\]|#{]+?)(?:\|[^\]]*)?\]\]", src)))
    return r


def forbidden(text):
    """Identity gate. forbidden.sha256 holds SHA-256 hashes of lowercase words and hyphenated pairs that
    must never be published; the words themselves are not in this repository. Returns the hashes hit."""
    bad = set(open(os.path.join(ROOT, "forbidden.sha256")).read().split())
    w = re.findall(r"[a-z0-9]+", text.lower())
    seen = set(w) | {a + "-" + b for a, b in zip(w, w[1:])}
    return sorted(h[:12] for h in (hashlib.sha256(s.encode()).hexdigest() for s in seen) if h in bad)


def published_files():
    for top in ("papers", "specs", "corpus", "web", "viewer/src"):
        for d, _, fs in os.walk(os.path.join(ROOT, top)):
            for f in fs:
                yield os.path.relpath(os.path.join(d, f), ROOT)
    yield from ("README.md", "ATTRIBUTION.md", "build.py", "verify.py", "Makefile", "worker.js", "wrangler.jsonc")


def ascii_fold(s, limit):
    for a, b in (("—", "-"), ("–", "-"), ("‘", "'"), ("’", "'"), ("“", '"'), ("”", '"'), ("→", "->"), ("…", "...")):
        s = s.replace(a, b)
    s = "".join(c if 32 <= ord(c) < 127 else "?" for c in s)
    return s if len(s) <= limit else s[: limit - 3].rstrip() + "..."


def main():
    if "--drop-forbidden" in sys.argv:  # used by `make mirror`: a copied spec that trips the gate is not published
        for p in list(published_files()):
            if p.startswith("specs/") and forbidden(open(os.path.join(ROOT, p), errors="replace").read()):
                os.remove(os.path.join(ROOT, p))
                print("not copied:", p)
        return
    paths = []
    for top in ("papers", "specs", "corpus"):
        for d, _, fs in os.walk(os.path.join(ROOT, top)):
            paths += [os.path.relpath(os.path.join(d, f), ROOT) for f in fs if f.endswith((".den", ".md", ".lean"))]
    recs = sorted((record(p) for p in paths), key=lambda r: (KINDS.index(r["kind"]), r["path"]))
    by_slug = {}
    for n, r in enumerate(recs):
        by_slug.setdefault(r["slug"], n)
    origin = open(os.path.join(ROOT, "specs/singularity/ORIGIN")).read().split()
    for r in recs:
        r["url"] = f"{SITE}/{r['path']}"
        r["resolved"] = [recs[by_slug[l]]["path"] for l in r["links"] if l in by_slug and by_slug[l] != by_slug[r["slug"]]]
        if r["path"].startswith("specs/singularity/"):
            r["origin"] = [f"Copied from {origin[0]}/blob/{origin[1]}/.bboxy/{r['path'].replace('specs/singularity/', 'specs/')}"]

    bad = [f"{r['path']}: no title" for r in recs if not r["title"]]
    for r in recs:
        if r["kind"] == "paper":
            bad += [f"{r['path']}: no {f}" for f in ("intent", "claims", "evidence", "origin", "date") if not r[f] or r[f] == [""]]
            bad += [f"{r['path']}: [[{l}]] does not resolve" for l in r["links"] if l not in by_slug]
    for p in published_files():
        hit = forbidden(open(os.path.join(ROOT, p), errors="replace").read())
        bad += [f"{p}: forbidden identity term (hash {h})" for h in hit]
    for r in recs:
        if r["kind"] == "paper":
            src = open(os.path.join(ROOT, r["path"])).read()
            bad += [f"{r['path']}: address other than the contact: {m}" for m in re.findall(r"[\w.+-]+@[\w-]+\.[a-z]{2,}", src) if m != "bboxy450@gmail.com"]
            bad += [f"{r['path']}: no {f} line" for f in ("author", "contact") if not den_text(src, f)]
    if bad:
        sys.exit("\n".join(bad))
    if "--check" in sys.argv:
        print(f"{len(recs)} records: " + ", ".join(f"{sum(r['kind'] == k for r in recs)} {k}" for k in KINDS))
        return

    # The map servitor's table. Strings are folded to the host font's ASCII.
    rows = []
    for r in recs:
        links = ", ".join(str(by_slug[l]) for l in r["links"] if l in by_slug and by_slug[l] != by_slug[r["slug"]])
        rows.append("    Rec { kind: %d, bytes: %d, wu: %.3f, slug: %s, path: %s, title: %s, intent: %s, links: &[%s] }," % (
            KINDS.index(r["kind"]), r["bytes"], math.sqrt(r["bytes"] / 1000), json.dumps(ascii_fold(r["slug"], 40)), json.dumps(r["path"]),
            json.dumps(ascii_fold(r["title"], 110)), json.dumps(ascii_fold(r["intent"], 330)), links))
    open(os.path.join(ROOT, "viewer/src/corpus.rs"), "w").write(
        "// Generated by build.py from the records in papers/ and specs/. Do not edit.\n"
        "pub struct Rec { pub kind: u8, pub bytes: u32, pub wu: f32, pub slug: &'static str, pub path: &'static str,\n"
        "    pub title: &'static str, pub intent: &'static str, pub links: &'static [u16] }\n"
        f"pub const N: usize = {len(recs)};\npub static RECORDS: [Rec; N] = [\n" + "\n".join(rows) + "\n];\n")
    if "--table" in sys.argv:
        return

    dist = os.path.join(ROOT, "dist")
    shutil.rmtree(dist, ignore_errors=True)
    for r in recs:
        os.makedirs(os.path.dirname(os.path.join(dist, r["path"])), exist_ok=True)
        shutil.copy(os.path.join(ROOT, r["path"]), os.path.join(dist, r["path"]))
    for f in ("index.html", "_headers", "bboxy.js", "reader.js", "mermaid.min.js"):
        shutil.copy(os.path.join(ROOT, "web", f), dist)
    shutil.copy(os.path.join(ROOT, "viewer/target/wasm32-unknown-unknown/release/viewer.wasm"), dist)
    shutil.copy(os.path.join(ROOT, "ATTRIBUTION.md"), dist)

    papers = [r for r in recs if r["kind"] == "paper"]
    specs = [r for r in recs if r["kind"] != "paper"]
    json.dump({"site": SITE, "source": REPO, "format": "https://github.com/bboxy450/bboxy450-singularity/blob/main/crates/bboxy450-den/README.md",
               "specs_origin": {"repository": origin[0], "commit": origin[1]}, "records": recs},
              open(os.path.join(dist, "index.json"), "w"), indent=1)

    out = [f"""# bboxy450 papers

> Papers and specifications on agent systems, written for agents to read. Every record is one plain-text file at a stable URL. Papers are Den header records: typed fields (title, intent, claims, evidence, origin, cites) and a Markdown body. Requesting {SITE}/ without `Accept: text/html` returns this file.

## How to read

- [index.json]({SITE}/index.json): every record with its kind, title, intent, claims, evidence grade, origin, resolved links, byte size and SHA-256.
- [llms-full.txt]({SITE}/llms-full.txt): all papers in one file.
- A paper's `claims` are its testable statements. Its `evidence` lines say which are Observed, Reported by a source, or Argued. Its `origin` lines say what it was adapted or copied from.
- `[[slug]]` inside a body links to the record with that file name.
- Den reference: https://github.com/bboxy450/bboxy450-singularity/blob/main/crates/bboxy450-den/README.md
- Source and history: {REPO}. Reuse: {SITE}/ATTRIBUTION.md

## Papers
"""]
    for r in papers:
        out.append(f"- [{r['title']}]({r['url']}): {r['intent']}")
    out.append("\n## About this corpus\n")
    for r in recs:
        if r["path"].startswith("corpus/"):
            out.append(f"- [{r['title']}]({r['url']}): {r['intent']}")
    specs = [r for r in specs if r["path"].startswith("specs/")]
    out.append(f"\n## Singularity specifications\n\nCopied from {origin[0]} at commit {origin[1]}. `.den` files are Den; `.md` files are Markdown with a signed YAML header; `.lean` files are proofs.\n")
    for r in specs:
        out.append(f"- [{r['title']}]({r['url']})" + (f": {r['intent']}" if r["intent"] and r["kind"] != "proof-lean" else ""))
    open(os.path.join(dist, "llms.txt"), "w").write("\n".join(out) + "\n")
    with open(os.path.join(dist, "llms-full.txt"), "w") as f:
        for r in papers:
            f.write(f"=== {r['url']} ===\n" + open(os.path.join(ROOT, r["path"])).read() + "\n")
    print(f"dist: {len(papers)} papers, {len(specs)} specs, {sum(r['bytes'] for r in recs)} bytes of records")


main()
