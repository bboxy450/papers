// Project: bboxy450 papers — https://github.com/bboxy450/papers
// Credit copied or adapted reuse accurately: https://papers.bboxy450.lol/ATTRIBUTION.md
//
// The reader compiles a machine record into a page for a person. The record stays the source: a Den
// header becomes blocks (intent, claims, evidence, origin, cites), the Markdown body becomes prose,
// numeric tables become bar charts and mermaid fences become diagrams. Nothing here is read by agents.

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- Den ----------------------------------------------------------------------------------------

function dedent(text) {
  const lines = text.replace(/^\n/, '').replace(/\s+$/, '').split('\n');
  const pad = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length), 99);
  return lines.map((l) => l.slice(pad)).join('\n');
}

// A record is `kind Name { field value ... }`. A value is a quoted list, a """text""" block, a
// {nested block} kept as written, or bare words to the end of the line.
export function parseDen(src) {
  let i = 0;
  const out = { module: '', records: [] };
  const ws = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  const string = () => {
    let s = ''; i++;
    while (i < src.length && src[i] !== '"') { if (src[i] === '\\') i++; s += src[i++]; }
    i++; return s;
  };
  const text = () => { const end = src.indexOf('"""', i + 3); const t = src.slice(i + 3, end < 0 ? src.length : end); i = end < 0 ? src.length : end + 3; return dedent(t); };
  const block = () => {
    const start = i; let depth = 0;
    while (i < src.length) {
      if (src.startsWith('"""', i)) { text(); continue; }
      if (src[i] === '"') { string(); continue; }
      if (src[i] === '{') depth++;
      if (src[i] === '}' && --depth === 0) { i++; break; }
      i++;
    }
    return src.slice(start + 1, i - 1);
  };
  const fields = () => {
    const list = [];
    for (;;) {
      ws();
      if (i >= src.length || src[i] === '}') { i++; return list; }
      if (src.startsWith('"""', i)) { list.push({ key: 'body', text: text() }); continue; }
      const key = (src.slice(i).match(/^[A-Za-z_][\w-]*/) || [''])[0];
      if (!key) { i++; continue; }
      i += key.length;
      while (src[i] === ' ') i++;
      if (src.startsWith('"""', i)) { list.push({ key, text: text() }); continue; }
      if (src[i] === '"') {
        const items = [string()];
        for (;;) { const at = i; ws(); if (src[i] === ',') { i++; ws(); if (src[i] === '"') { items.push(string()); continue; } } i = at; break; }
        list.push({ key, items }); continue;
      }
      let head = '';
      while (i < src.length && src[i] !== '\n' && src[i] !== '{') head += src[i++];
      if (src[i] === '{') list.push({ key, head: head.trim(), block: dedent(block()) });
      else list.push({ key, bare: head.trim() });
    }
  };
  for (;;) {
    ws();
    if (i >= src.length) break;
    const line = src.slice(i).match(/^([a-z_]+)\s+([^\n{]*)/);
    if (!line) { i++; continue; }
    i += line[0].length;
    if (src[i] === '{') { i++; out.records.push({ kind: line[1], name: line[2].trim(), fields: fields() }); }
    else if (line[1] === 'module') out.module = line[2].trim();
  }
  return out;
}

// ---- Markdown -----------------------------------------------------------------------------------

function inline(s, link) {
  const keep = [];
  const hold = (html) => `\u0000${keep.push(html) - 1}\u0000`;
  s = s.replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`));
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, to, label) => hold(link(to, label || to)));
  s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, label, url) => hold(`<a href="${esc(url)}" rel="noopener">${esc(label)}</a>`));
  s = s.replace(/https?:\/\/[^\s<)\]]+[^\s<)\].,;:]/g, (url) => hold(`<a href="${esc(url)}" rel="noopener">${esc(url.replace(/^https?:\/\//, ''))}</a>`));
  s = esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => keep[n]);
}

const number = (cell) => {
  const m = cell.replace(/[`*~$,]/g, '').trim().match(/^(-?\d+(?:\.\d+)?)\s*(%|x|×|ms|s|min|h|k|K|M|GB|MB|tok\/s|t\/s)?(?:\s*\/\s*\d+(?:\.\d+)?)?(?:\s*\([^)]*\))?$/);
  return m ? { n: parseFloat(m[1]) * ({ k: 1e3, K: 1e3, M: 1e6 }[m[2]] || 1), unit: m[2] || '' } : null;
};

// A table column that is all numbers is a chart waiting to be drawn: one bar per row.
function charts(head, rows) {
  if (rows.length < 2 || rows.length > 24) return '';
  const label = head.findIndex((_, c) => rows.every((r) => !number(r[c] || '')));
  if (label < 0) return '';
  const cols = [];
  head.forEach((name, c) => {
    const vals = rows.map((r) => number(r[c] || ''));
    if (c === label || vals.some((v) => !v) || /^(#|no\.?|year|id|rank|step|phase|layer|round|version|priority|level|tier)$/i.test(name.trim())) return;
    const max = Math.max(...vals.map((v) => Math.abs(v.n)));
    if (max && !vals.every((v, k) => v.n === k + 1)) cols.push({ name, c, vals, max });
  });
  if (!cols.length) return '';
  const plain = (x) => inline(x, (to, l) => esc(l));
  return `<figure class="chart" style="--cols:${cols.length}"><div class="bar head"><span></span>${cols.map((k) => `<em>${plain(k.name)}</em>`).join('')}</div>` + rows.map((r, n) =>
    `<div class="bar"><span>${plain(r[label])}</span>${cols.map((k) => `<div><i style="width:${(Math.abs(k.vals[n].n) / k.max * 100).toFixed(1)}%"></i><b>${esc(r[k.c].replace(/[`*]/g, '').trim())}</b></div>`).join('')}</div>`).join('') + '</figure>';
}

export function markdown(src, link = (to, label) => esc(label)) {
  const lines = src.split('\n');
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
  let html = '', i = 0, para = [];
  const flush = () => { if (para.length) html += `<p>${inline(para.join(' '), link)}</p>`; para = []; };
  while (i < lines.length) {
    const l = lines[i];
    const fence = l.match(/^\s*(```+|~~~+)\s*([\w-]*)/);
    if (fence) {
      flush();
      const body = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++;
      html += fence[2] === 'mermaid' ? `<figure class="diagram"><pre class="mermaid">${esc(body.join('\n'))}</pre></figure>`
        : `<pre class="code"${fence[2] ? ` data-lang="${esc(fence[2])}"` : ''}>${esc(dedent(body.join('\n')))}</pre>`;
      continue;
    }
    if (!l.trim()) { flush(); i++; continue; }
    const h = l.match(/^(#{1,6})\s+(.*)/);
    if (h) { flush(); html += `<h${h[1].length}>${inline(h[2], link)}</h${h[1].length}>`; i++; continue; }
    if (/^\s*([-*_])\s*\1\s*\1[\s\-*_]*$/.test(l)) { flush(); html += '<hr>'; i++; continue; }
    if (l.includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1] || '')) {
      flush();
      const head = cells(l), rows = []; i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
      html += `<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c, link)}</th>`).join('')}</tr></thead><tbody>` +
        rows.map((r) => `<tr>${r.map((c) => `<td${number(c) ? ' class="num"' : ''}>${inline(c, link)}</td>`).join('')}</tr>`).join('') + `</tbody></table></div>` + charts(head, rows);
      continue;
    }
    if (/^\s*>/.test(l)) {
      flush();
      const quote = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ''));
      const call = quote[0].match(/^\[!(\w+)\]\s*(.*)/);
      if (call) quote[0] = `**${call[2] || call[1][0] + call[1].slice(1).toLowerCase()}**`;
      html += `<blockquote${call ? ` class="${call[1].toLowerCase()}"` : ''}>${markdown(quote.join('\n'), link)}</blockquote>`;
      continue;
    }
    const item = (s) => s.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)/);
    if (item(l)) {
      flush();
      // Nested lists by indentation.
      const open = [];
      while (i < lines.length) {
        const m = item(lines[i]);
        if (!m) {
          if (lines[i].trim() && /^\s+/.test(lines[i]) && open.length) { html = html.replace(/<\/li>$/, ' ' + inline(lines[i].trim(), link) + '</li>'); i++; continue; }
          if (!lines[i].trim() && item(lines[i + 1] || '')) { i++; continue; }
          break;
        }
        const depth = m[1].length, tag = /\d/.test(m[2]) ? 'ol' : 'ul';
        while (open.length && open[open.length - 1].depth > depth) html += `</${open.pop().tag}>`;
        if (!open.length || open[open.length - 1].depth < depth) { html += `<${tag}>`; open.push({ depth, tag }); }
        const box = m[3].match(/^\[([ xX])\]\s+(.*)/);
        html += box ? `<li class="${box[1] === ' ' ? 'todo' : 'done'}">${inline(box[2], link)}</li>` : `<li>${inline(m[3], link)}</li>`;
        i++;
      }
      while (open.length) html += `</${open.pop().tag}>`;
      continue;
    }
    para.push(l.trim()); i++;
  }
  flush();
  return html;
}

// ---- Record to page -----------------------------------------------------------------------------

const GRADE = [['observed', /^(observed|measured|verified|checked)/i], ['reported', /^(reported|cited|quoted)/i], ['argued', /^(argued|inferred|claimed|not |unverified)/i]];
const grade = (s) => (GRADE.find(([, re]) => re.test(s)) || ['noted'])[0];
const host = (url) => { try { const u = new URL(url); return u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? u.pathname.replace(/\/$/, '') : ''); } catch { return url; } };
const pill = (word, tone = '') => `<span class="pill ${tone}">${esc(word)}</span>`;

function header(rec, kind, f, link) {
  const one = (k) => { const x = f[k]; return x ? (x.items ? x.items[0] : x.bare || x.text || '') : ''; };
  const many = (k) => (f[k] ? f[k].items || [one(k)] : []);
  const status = one('status').match(/^(\w+)(?:.*date"([^"]+)")?/) || [];
  let html = `<header><div class="meta">${pill(kind, 'kind')}${status[1] ? pill(status[1], /publish|accept|done|baselin/i.test(status[1]) ? 'good' : 'soft') : ''}${status[2] ? `<time>${esc(status[2])}</time>` : ''}${one('author') ? `<span>${esc(one('author'))}</span>` : ''}</div>`;
  html += `<h1>${inline(one('title') || rec.name, link)}</h1>`;
  if (one('intent')) html += `<p class="intent">${inline(one('intent'), link)}</p>`;
  html += '</header>';
  const ev = many('evidence');
  if (ev.length) {
    const count = {};
    ev.forEach((e) => { count[grade(e)] = (count[grade(e)] || 0) + 1; });
    html += `<div class="meter" title="How the evidence is graded">${Object.entries(count).map(([g, n]) => `<i class="${g}" style="flex:${n}">${n} ${g}</i>`).join('')}</div>`;
  }
  const cards = (k, title, cls, each) => { const xs = many(k); return xs.length ? `<section class="block ${cls}"><h2>${title}</h2>${xs.map(each).join('')}</section>` : ''; };
  html += cards('claims', 'Claims', 'claims', (c, n) => `<div class="card"><b>${n + 1}</b><p>${inline(c, link)}</p></div>`);
  html += cards('acceptance', 'Acceptance', 'claims', (c, n) => `<div class="card"><b>${n + 1}</b><p>${inline(c, link)}</p></div>`);
  html += cards('evidence', 'Evidence', 'evidence', (c) => { const m = c.match(/^([^:]{3,40}):\s*(.*)/s); return `<div class="card ${grade(c)}">${pill(m ? m[1] : grade(c), grade(c))}<p>${inline(m ? m[2] : c, link)}</p></div>`; });
  html += cards('origin', 'Origin', 'origin', (c) => `<div class="card"><p>${inline(c, link)}</p></div>`);
  const cites = many('cites');
  if (cites.length) html += `<section class="block"><h2>Cites</h2><div class="chips">${cites.map((c) => /^https?:/.test(c) ? `<a href="${esc(c)}" rel="noopener">${esc(host(c))}</a>` : `<span>${inline(c, link)}</span>`).join('')}</div></section>`;
  return html;
}

const SHOWN = new Set(['title', 'status', 'author', 'contact', 'intent', 'claims', 'acceptance', 'evidence', 'origin', 'cites', 'body', 'managed']);

function denPage(src, link) {
  const den = parseDen(src);
  if (!den.records.length) return `<pre class="code">${esc(src)}</pre>`;
  return den.records.map((rec) => {
    const f = Object.fromEntries(rec.fields.map((x) => [x.key, x]));
    let html = header(rec, rec.kind === 'proposal' && den.module.startsWith('papers.') ? 'paper' : rec.kind, f, link);
    // Fields the page has no special block for: shown as written, so nothing in the record is hidden.
    const rest = rec.fields.filter((x) => !SHOWN.has(x.key));
    const lists = rest.filter((x) => x.items || x.bare !== undefined);
    if (lists.length) html += `<section class="block"><h2>Fields</h2><dl>${lists.map((x) => `<dt>${esc(x.key)}</dt><dd>${x.items ? x.items.map((s) => inline(s, link)).join('<br>') : esc(x.bare)}</dd>`).join('')}</dl></section>`;
    const blocks = rest.filter((x) => x.block !== undefined);
    if (blocks.length) html += `<section class="block"><h2>Model</h2>${blocks.map((x) => `<div class="rule"><span>${esc(x.key)}${x.head ? ' ' + esc(x.head) : ''}</span><pre class="code">${esc(x.block)}</pre></div>`).join('')}</section>`;
    for (const x of rec.fields) if (x.text !== undefined) html += `<article>${markdown(x.text, link)}</article>`;
    if (f.managed) html += `<details><summary>Signed record metadata</summary><pre class="code">${esc(f.managed.block)}</pre></details>`;
    return html;
  }).join('<hr>');
}

function mdPage(src, link) {
  const fm = src.match(/^---\n([\s\S]*?)\n---\n?/);
  const f = {};
  if (fm) for (const l of fm[1].split('\n')) { const m = l.match(/^([\w-]+):\s*(.+)$/); if (m) f[m[1]] = { bare: m[2].replace(/^["']|["']$/g, '') }; }
  const body = fm ? src.slice(fm[0].length) : src;
  let html = fm ? header({ name: '' }, f.type ? f.type.bare : 'spec', f, link) : '';
  html += `<article>${markdown(fm && f.title ? body.replace(/^\s*#\s+.*\n/, '') : body, link)}</article>`;
  if (fm) html += `<details><summary>Record metadata</summary><pre class="code">${esc(fm[1])}</pre></details>`;
  return html;
}

export function page(path, src, link) {
  if (path.endsWith('.den')) return denPage(src, link);
  if (path.endsWith('.md')) return mdPage(src, link);
  return `<pre class="code">${esc(src)}</pre>`;
}

// The front page: every paper as a card, then the specs as a list.
export function home(index, link) {
  const papers = index.records.filter((r) => r.kind === 'paper').sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const others = index.records.filter((r) => r.kind !== 'paper');
  const kinds = {};
  index.records.forEach((r) => { kinds[r.kind] = (kinds[r.kind] || 0) + 1; });
  return `<header><h1>bboxy450 papers</h1><p class="intent">Research on agent systems, written as machine records and compiled here into pages for people. Agents read <a href="/llms.txt">llms.txt</a> and <a href="/index.json">index.json</a>.</p></header>` +
    `<div class="meter">${Object.entries(kinds).map(([k, n]) => `<i class="k-${esc(k)}" style="flex:${n}">${n} ${esc(k)}</i>`).join('')}</div>` +
    `<section class="block"><h2>Papers</h2><div class="grid">${papers.map((r) => `<a class="card paper" href="#${esc(r.path)}" data-go="${esc(r.path)}"><time>${esc(r.date || '')}</time><b>${esc(r.title)}</b><p>${esc(r.intent || '')}</p><span>${(r.claims || []).length} claims · ${(r.evidence || []).length} evidence · ${Math.round(r.bytes / 1024)} kB</span></a>`).join('')}</div></section>` +
    `<section class="block"><h2>Specifications and proofs</h2><div class="rows">${others.map((r) => `<a href="#${esc(r.path)}" data-go="${esc(r.path)}">${pill(r.kind, 'kind')}<b>${esc(r.title)}</b><span>${esc(r.intent || '')}</span></a>`).join('')}</div></section>`;
}
