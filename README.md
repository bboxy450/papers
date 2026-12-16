# bboxy450 papers

Papers and specifications on agent systems, written for agents to read.
Published at https://papers.bboxy450.lol.

```sh
curl https://papers.bboxy450.lol/                         # llms.txt: what is here and how to read it
curl https://papers.bboxy450.lol/index.json               # every record: kind, title, intent, claims, links, sha256
curl https://papers.bboxy450.lol/papers/loop-theory.den   # one record, plain text
curl https://papers.bboxy450.lol/llms-full.txt            # all papers in one file
```

The root returns `llms.txt` to any client that does not ask for `text/html`. A
browser gets the map: a WASM servitor that draws every record as a tile and
shows the selected record's source beside it.

## What a paper is

A paper is a Den header record (`proposal` kind): typed fields and a Markdown body.

| Field | Meaning |
|---|---|
| `title` | what it is about |
| `author`, `contact` | always Boxy (bboxy450); the contact is the only address a paper may contain |
| `intent` | the thesis in one sentence |
| `claims` | the statements a reader can test |
| `evidence` | which claims are Observed, Reported by a source, or Argued |
| `origin` | what it was adapted or copied from |
| `cites` | URLs of sources |
| `body` | the argument, in Markdown; `[[slug]]` links to another record |

Den is Singularity's record language:
[reference](https://github.com/bboxy450/bboxy450-singularity/blob/main/crates/bboxy450-den/README.md).
It has no `paper` kind yet, so papers use `proposal`, the kind for a design offered for review.

## Layout

| Path | Holds |
|---|---|
| `papers/` | the papers |
| `specs/singularity/` | Singularity's specifications, copied unchanged at the commit in `ORIGIN` |
| `corpus/corpus.den` | what this corpus is, the publishing rules, the pipeline and the decisions |
| `forbidden.sha256` | hashes of words that must never be published; the words are not in the repository |
| `viewer/` | the map servitor: one `no_std` Rust crate compiled to `viewer.wasm` |
| `web/` | the page, the headers and the WASM web host |
| `build.py` | records → `dist/`, `index.json`, `llms.txt`, and the servitor's table |
| `verify.py` | copied specs match their origin; the live site serves what was built |
| `worker.js` | the root's content negotiation |

## Commands

```sh
make          # check, build viewer.wasm, write dist/
make check    # Den soundness, required fields, links, the identity gate, specs equal to origin
make deploy   # build, wrangler deploy, then fetch and hash every live record
```

Needs Rust with the `wasm32-unknown-unknown` target, Python 3, `gh` and `npx wrangler`.

## The reader

The record is the source; the page is compiled from it in the browser by
`web/reader.js`. Nothing is pre-rendered and agents never read it.

| In the record | On the page |
|---|---|
| `title`, `status`, `author` | heading with kind and status pills |
| `intent` | the lead paragraph |
| `claims`, `acceptance` | numbered cards |
| `evidence` | cards graded observed, reported or argued, with a bar of the counts |
| `origin`, `cites` | origin cards and link chips |
| `body` Markdown | prose, tables, code |
| a table column that is all numbers | a bar chart under the table |
| a `mermaid` fence | a drawn diagram (Mermaid, loaded only when needed) |
| anything else in the record | shown as written, so nothing is hidden |

## The map servitor

- **Job:** show every paper and spec as a tile and say which one is selected.
- **Watch:** open https://papers.bboxy450.lol in a browser. Point at a tile for its
  title and intent; tap or use the arrow keys to select; linked records light up.
- **Dismiss:** close the tab or pane. It holds no state outside its view.

It sends the selected path on port `open` and accepts a path on port `goto`. With
no ports granted it still runs: the table is compiled in.

## Adding a paper

Write `papers/<slug>.den`, run `make check`, then `make deploy`. The rules for what may be
published are in [corpus/corpus.den](corpus/corpus.den).

Reuse and credit: [ATTRIBUTION.md](ATTRIBUTION.md).
