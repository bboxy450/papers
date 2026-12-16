// Project: bboxy450 papers — https://github.com/bboxy450/papers
// Credit copied or adapted reuse accurately: https://github.com/bboxy450/papers/blob/main/ATTRIBUTION.md
// Started from a bboxy450-servitor-kit template: https://github.com/bboxy450/bboxy450-singularity/blob/main/crates/bboxy450-servitor-kit
// Template license: https://github.com/bboxy450/bboxy450-singularity/blob/main/LICENSE
// Credit request: https://github.com/bboxy450/bboxy450-singularity/blob/main/ATTRIBUTION.md
//! The corpus map. Every record is a tile: colour is its kind, width grows with its size.
//! Point at a tile to read its title and intent; tap it to select it and light the records it
//! links to. The selected path goes out on port `open`; a path arriving on port `goto` selects it.
//! The table is compiled in (corpus.rs, written by build.py), so it runs with no ports at all.
#![no_std]
use bboxy450_servitor::*;
use core::fmt::Write;
mod corpus;
use corpus::{N, RECORDS};

bboxy450_servitor::meta!(
    r#"{"title": "papers map", "w": 900, "h": 640, "ports": ["open", "goto"], "job": "show every paper and spec in the corpus as a tile and say which one is selected", "watch": "open https://papers.bboxy450.lol in a browser, or play the artifact in a pane", "dismiss": "close its view"}"#
);

const COLOR: [u32; 4] = [0xf2c14e, 0x4ea1f2, 0x3a8f7b, 0xa77bf2];
const GROUP: [&str; 4] = ["PAPERS", "SPECS IN DEN", "SPECS IN MARKDOWN", "PROOFS IN LEAN"];
const NONE: u32 = u32::MAX;

#[repr(C)]
#[derive(Clone, Copy)]
struct World {
    selected: u32,
    sent: u32,
    keys: u32,
}
static mut WORLD: World = World { selected: 0, sent: NONE, keys: 0 };
bboxy450_servitor::state!(WORLD);

/// Place every tile for row height `th`; returns the bottom of the last row.
fn layout(w: f32, top: f32, th: f32, out: &mut [[f32; 4]; N]) -> f32 {
    let (pad, gap, label) = (12., 3., 16.);
    let (mut x, mut y, mut kind) = (pad, top, 255u8);
    for (n, r) in RECORDS.iter().enumerate() {
        if r.kind != kind {
            if kind != 255 {
                y += th + gap + 4.;
            }
            kind = r.kind;
            y += label;
            x = pad;
        }
        let tw = (th * (0.7 + 0.45 * r.wu)).max(6.).min(w - 2. * pad);
        if x + tw > w - pad && x > pad {
            x = pad;
            y += th + gap;
        }
        out[n] = [x, y, tw, th];
        x += tw + gap;
    }
    y + th
}

/// Draw `s` wrapped at spaces to `cols` characters and at most `lines` lines; returns the lines used.
fn wrapped(x: f32, y: f32, s: &str, size: f32, rgb: u32, cols: usize, lines: usize) -> usize {
    let (b, mut start, mut used) = (s.as_bytes(), 0, 0);
    while start < b.len() && used < lines {
        let mut end = (start + cols).min(b.len());
        if end < b.len() {
            let mut cut = end;
            while cut > start && b[cut] != b' ' {
                cut -= 1;
            }
            if cut > start {
                end = cut;
            }
        }
        text(x, y + used as f32 * size * 9., &s[start..end], size, rgb);
        used += 1;
        start = end;
        while start < b.len() && b[start] == b' ' {
            start += 1;
        }
    }
    used
}

#[unsafe(no_mangle)]
pub extern "C" fn frame(_dt: f32) {
    let world = unsafe { &mut *core::ptr::addr_of_mut!(WORLD) };
    let i = input();
    let (w, h) = (if i.w > 0. { i.w } else { 900. }, if i.h > 0. { i.h } else { 640. });
    let (head, panel) = (34., (h * 0.3).clamp(120., 190.));

    // The largest row height at which every tile fits between the header and the panel.
    let mut tiles = [[0f32; 4]; N];
    let mut th = 64.;
    while th > 5. && layout(w, head, th, &mut tiles) > h - panel - 6. {
        th -= 1.;
    }

    // A path on `goto` selects that record.
    let mut buf = [0u8; 256];
    while let Ok(Some(n)) = recv("goto", &mut buf) {
        if let Some(k) = RECORDS.iter().position(|r| r.path.as_bytes() == &buf[..n]) {
            world.selected = k as u32;
        }
    }

    let over = |t: &[f32; 4]| i.x >= t[0] && i.x < t[0] + t[2] && i.y >= t[1] && i.y < t[1] + t[3];
    let hover = tiles.iter().position(over);
    if i.tap != 0 {
        if let Some(n) = hover {
            world.selected = n as u32;
        }
    }
    let keys = (key(key::LEFT) as u32) | (key(key::RIGHT) as u32) << 1;
    let pressed = keys & !world.keys;
    world.keys = keys;
    if pressed & 1 != 0 {
        world.selected = (world.selected + N as u32 - 1) % N as u32;
    }
    if pressed & 2 != 0 {
        world.selected = (world.selected + 1) % N as u32;
    }
    let selected = (world.selected as usize).min(N - 1);
    if world.sent != selected as u32 && send("open", RECORDS[selected].path.as_bytes()) {
        world.sent = selected as u32;
    }

    sky(0x0b0d12);
    rect(0., 0., w, head - 8., 0x151922, 1.);
    text(12., 6., "PAPERS.BBOXY450.LOL", 2., 0xffffff);
    let mut count = Line::<48>::new();
    let papers = RECORDS.iter().filter(|r| r.kind == 0).count();
    let _ = write!(count, "{} PAPERS  {} SPECS", papers, N - papers);
    if w > 620. {
        text(w - 12. - 12. * count.as_str().len() as f32, 6., count.as_str(), 2., 0x8b93a7);
    }

    let linked = RECORDS[selected].links;
    let mut kind = 255u8;
    for (n, r) in RECORDS.iter().enumerate() {
        let [x, y, tw, t] = tiles[n];
        if r.kind != kind {
            kind = r.kind;
            text(12., y - 12., GROUP[kind as usize], 1., 0x8b93a7);
        }
        let is_link = linked.contains(&(n as u16));
        if n == selected {
            rect(x - 2., y - 2., tw + 4., t + 4., 0xffffff, 1.);
        } else if hover == Some(n) {
            rect(x - 1., y - 1., tw + 2., t + 2., 0x95c6ff, 1.);
        }
        let dim = n != selected && !is_link && !linked.is_empty() && RECORDS[selected].kind != 0;
        rect(x, y, tw, t, COLOR[r.kind as usize], if dim { 0.35 } else if is_link || n == selected { 1. } else { 0.8 });
        let cols = ((tw - 6.) / 6.) as usize;
        if t >= 13. && cols >= 3 {
            text(x + 3., y + (t - 7.) / 2., &r.slug[..r.slug.len().min(cols)], 1., 0x0b0d12);
        }
    }

    // The panel: the record under the pointer, else the selected one.
    let r = &RECORDS[hover.unwrap_or(selected)];
    let py = h - panel;
    rect(0., py, w, panel, 0x151922, 1.);
    rect(0., py, 4., panel, COLOR[r.kind as usize], 1.);
    let cols = ((w - 28.) / 12.) as usize;
    let used = wrapped(16., py + 10., r.title, 2., 0xffffff, cols, 2);
    let mut y = py + 10. + used as f32 * 18. + 2.;
    let mut line = Line::<160>::new();
    let _ = write!(line, "{}  {} BYTES  {} LINKS", r.path, r.bytes, r.links.len());
    text(16., y, &line.as_str()[..line.as_str().len().min(((w - 28.) / 6.) as usize)], 1., COLOR[r.kind as usize]);
    y += 14.;
    let room = ((h - y - 6.) / 18.) as usize;
    wrapped(16., y, r.intent, 2., 0xc7cedd, cols, room);
}

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    loop {}
}
