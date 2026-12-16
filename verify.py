#!/usr/bin/env python3
# Project: bboxy450 papers — https://github.com/bboxy450/papers
"""Exit 0 only if the copied specs match Singularity at the recorded commit (via the GitHub tree API,
git blob hashes), and, with --live, if the deployed site serves what dist/ holds."""
import hashlib, json, os, subprocess, sys, urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = "https://papers.bboxy450.lol"
repo, rev = open(os.path.join(ROOT, "specs/singularity/ORIGIN")).read().split()


def get(url, accept=None):
    req = urllib.request.Request(url, headers={"User-Agent": "papers-verify", **({"Accept": accept} if accept else {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read(), r.headers.get("content-type", "")


def blob(data):
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


fail = []
tree = json.loads(subprocess.run(["gh", "api", f"repos/{repo.split('github.com/')[1]}/git/trees/{rev}:.bboxy/specs?recursive=1"],
                                 capture_output=True, check=True).stdout)["tree"]
want = {t["path"]: t["sha"] for t in tree if t["type"] == "blob"}
have = {}
for d, _, fs in os.walk(os.path.join(ROOT, "specs/singularity")):
    for f in fs:
        p = os.path.relpath(os.path.join(d, f), os.path.join(ROOT, "specs/singularity"))
        if p != "ORIGIN":
            have[p] = blob(open(os.path.join(d, f), "rb").read())
# Every copied spec is byte-identical to the origin. Origin files that trip the identity gate are not copied.
fail += [f"spec differs from origin: {p}" for p in sorted(have) if want.get(p) != have[p]]
print(f"specs: {len(have)} copied of {len(want)} at origin {rev[:9]}, {len(fail)} differ")

if "--live" in sys.argv:
    index = json.load(open(os.path.join(ROOT, "dist/index.json")))
    root_plain, _ = get(SITE + "/", "*/*")
    root_html, ctype = get(SITE + "/", "text/html")
    if not root_plain.startswith(b"# bboxy450 papers"):
        fail.append("/ without Accept: text/html is not llms.txt")
    if b"<canvas" not in root_html or "text/html" not in ctype:
        fail.append("/ with Accept: text/html is not the map page")
    for r in index["records"]:
        data, ctype = get(f"{SITE}/{r['path']}")
        if hashlib.sha256(data).hexdigest() != r["sha256"]:
            fail.append(f"live bytes differ: {r['path']}")
        if "text/" not in ctype:
            fail.append(f"not served as text: {r['path']} ({ctype})")
    wasm, _ = get(SITE + "/viewer.wasm")
    if wasm != open(os.path.join(ROOT, "dist/viewer.wasm"), "rb").read():
        fail.append("live viewer.wasm differs")
    json.loads(get(SITE + "/index.json")[0])
    print(f"live: {len(index['records'])} records fetched and hashed, map and index checked, {len(fail)} failures")

sys.exit("\n".join(fail) if fail else 0)
