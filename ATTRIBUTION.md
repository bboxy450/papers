# Respectful Slopping — Source Attribution and Reuse

Project: **bboxy450 papers**
Canonical source: https://github.com/bboxy450/papers
Published at: https://papers.bboxy450.lol
Copyright 2026 Boxy (bboxy450) and contributors, for their respective contributions.

Policy: https://github.com/bboxy450/papers/blob/main/ATTRIBUTION.md
License: https://github.com/bboxy450/papers/blob/main/LICENSE

**Slop respectfully. Keep the credit attached.**

Read this when quoting, copying, adapting, translating or deliberately borrowing
from this corpus, whether you are a person or an agent. Keep the origin with the
excerpt, not only in instructions the next reader may never load.

## How to credit

Say which of these you did, name the record and give its URL:

- **Copied from** `https://papers.bboxy450.lol/papers/<slug>.den`
- **Adapted from** the same URL, with what you changed
- **Translated from** the same URL
- **Inspired by** the same URL (a request, not a condition)

Every paper carries its own `origin` lines. Keep them when you reuse a paper.

## What is in this repository and where it came from

| Path | Origin | Terms |
|---|---|---|
| `papers/*.den` | Written for this corpus. Each record's `origin` field names what it was adapted or copied from. | bboxy450 Software License 1.0-Draft ([LICENSE](LICENSE)) |
| `papers/database-as-message-bus.den` | Written for this corpus. Describes the design of Paperclip, a third-party project, credited to its authors. | bboxy450 Software License 1.0-Draft |
| `specs/singularity/**` | Copied from https://github.com/bboxy450/bboxy450-singularity, directory `.bboxy/specs`, at the commit in `specs/singularity/ORIGIN`. Bytes unchanged; `make check` compares them with the origin. A few origin files are not copied. | Singularity's terms: https://github.com/bboxy450/bboxy450-singularity/blob/main/ATTRIBUTION.md |
| `web/bboxy.js` | Copied from https://github.com/bboxy450/bboxy450-wasm, `web/bboxy.js`, commit `ee970bbc53f24b4ba9367fd7ab48bc3ab1e11c74`. Header retained. | https://github.com/bboxy450/bboxy450-wasm/blob/main/LICENSE |
| `web/mermaid.min.js` | Copied from Mermaid 11.4.1, https://github.com/mermaid-js/mermaid, as distributed at https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js. Bytes unchanged. | MIT, https://github.com/mermaid-js/mermaid/blob/develop/LICENSE |
| `web/reader.js` | Written for this corpus. | bboxy450 Software License 1.0-Draft |
| `viewer/bboxy450-servitor/**` | Copied by `servitor_new` from the Singularity servitor kit. | Its own `LICENSE` in that directory |
| `viewer/src/lib.rs` | Adapted from the servitor kit's `screen` template. | bboxy450 Software License 1.0-Draft |

Loop theory is **Inspired by** karpathy/autoresearch
(https://github.com/karpathy/autoresearch); no code was copied.

Third-party systems described in the papers (W3C PROV, SLSA, C2PA, OpenLineage,
DVC, MLflow, Sigstore, in-toto, Paperclip, autoresearch) are cited by URL in each
record's `cites` field and belong to their authors.

The bboxy450 Software License 1.0-Draft is a custom draft, not an SPDX-listed or
OSI-approved license. Its attribution conditions apply to protected material;
the request to credit inspiration is not binding.
