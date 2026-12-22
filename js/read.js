/* The part of the page you read: who, the papers by research area, and the way here.
   The first screen is only the world. "See more", a turn of the wheel or a swipe sets off one single motion, run by the clock and not
   by the wheel: the stars draw together, pour out of the planet to where the text will stand, and the planet moves to where a portrait
   would be. Going up from the top of the text plays it backwards.
   Scrolling is done here as well: many computers have the browser's own smooth scrolling switched off, and the page then jumps.

   Read.open          0 on the first screen, 1 once the planet sits in its corner
   Read.gather        0..1, how far the stars are drawn together before they pour
   Read.pour          0..1, the stars on their way from the planet to the text; 0 and 1 are both at rest
   Read.bed           the bed of the unrolled river: on the page it leaves the planet at x = from and goes over the text, out of the window and back (curve: its points, long: its length, y: its
                      highest, r: how far down it reaches; 0: no room for that), then down at x, w wide; words = right edge of the text
   Read.gaps          where nothing is written, between the chapters and after the end: [from, to] on the page
   Read.figs          the pictures: { el, id, c, x, y, w, h } on the page, c = colour of the paper
   Read.rows          the way they take on the screen: points [x, y, width], or, at the top of the page, .bow: they follow Read.stream
   Read.speed         how fast the page is being scrolled, in pixels a second, down is positive
   Read.item          id of the paper being read ('me', 'origin' or null as well)
   Read.back          0 beside the papers, then up to 1 along what came before, where the world goes back to its beginning
   Read.size          how much larger everything is written in a large window
   Read.dock          the planet's corner: { x, y, r, left, w, h, name }, r = room for the ring, left, w and h = the corner itself, name = height of what is written under it
   Read.planet        where the planet is right now, on the way too (world.js writes it)
   Read.frame         the one frame, which glides to the picture next to the reading line: { x, y, w, h } on the page, c = its colour
   Read.playing       the id of the paper whose film runs; it is the one that is lit, here and in the world
   Read.held          set by the world while a finger holds the sun or a comet
   Read.goTo(id)      go there, from the first screen too
   Read.onChange(fn)  fn() after everything that changed any of these
*/
(() => {
  'use strict';

  const C = window.COSMOS, root = document.documentElement, main = document.getElementById('read'), stage = document.getElementById('stage');
  const calm = /[?&]calm\b/.test(location.search);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- the text, all of it from data.js ---------- */

  const links = (list) => (!list || !list.length ? '' : '<p class="links">' + list.map((l) => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('') + '</p>');
  const by = (w) => (w.authors ? `<p class="by">${w.authors.map((a) => esc(a).replace(/ /g, '&nbsp;')).map((a, i) => (w.authors[i] === C.me.name ? `<b>${a}</b>` : a) + (i < (w.equal || 0) ? '<sup title="Equal contribution">*</sup>' : '')).join(', ').replace(', et&nbsp;al.', ' et&nbsp;al.')}</p>` : '');
  const project = (w) => `<p class="links">${w.project ? `<a href="${esc(w.project)}" target="_blank" rel="noopener">Project</a>` : '<span>Coming soon</span>'}</p>`;

  const pane = '<i class="pane" aria-hidden="true"></i>';      // the light around a picture whose film runs
  function paper(w) {
    const m = w.media, img = m ? `<img src="${esc(m.still)}" alt="${esc(w.line)}" loading="lazy" decoding="async">` : '';
    const fig = !m ? '' : m.film
      ? `<button class="fig${m.light ? ' fig--light' : ''}" type="button" data-film="${esc(m.film)}" aria-label="Play the film of ${esc(w.name)}">${pane}${img}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8L18.6 12z" fill="currentColor"/></svg></button>`
      : `<div class="fig${m.light ? ' fig--light' : ''}">${pane}${img}</div>`;
    return `<article class="paper" data-id="${esc(w.id)}" style="--c:${esc(w.color)}">${fig}<div><p class="venue"><span>${esc(w.venue)}</span>${w.scores ? ` <span class="scores">Scores ${esc(w.scores)}</span>` : ''}</p><h3>${esc(w.name)}</h3><p class="title">${esc(w.title)}</p>${by(w)}${project(w)}</div></article>`;
  }

  function build() {
    let h = `<div class="lead" data-id="me"><p>${esc(C.me.line)}</p>${C.me.creed ? `<p class="creed">${esc(C.me.creed)}</p>` : ''}</div>`;
    const rest = C.works.filter((w) => !C.areas.some((a) => a.id === w.area));   // a paper without an area still gets its place
    for (const a of C.areas) {
      const list = C.works.filter((w) => w.area === a.id).concat(a.id === 'other' ? rest : []).sort((p, q) => q.born - p.born);
      if (list.length) h += `<section><h2>${esc(a.name)}</h2>${list.map(paper).join('')}</section>`;
    }
    // what came before; every piece of it is read as the atmosphere, and the world goes back to its beginning meanwhile
    const o = C.origin, id = `data-id="${esc(o.id)}"`;
    h += `<section class="before" style="--c:${esc(o.color)}"><h2>${esc(o.title)}</h2><div class="lead" ${id}><p>${esc(o.line)}</p></div>`
      + o.items.map((p) => `<div class="early" ${id}><h3>${esc(p.what)}</h3><div><p class="title">${esc(p.text)}</p>${links(p.links)}</div></div>`).join('') + '</section>';
    main.innerHTML = h + '<i class="frame" aria-hidden="true"></i>';
  }
  build();

  /* ---------- where the reader is ---------- */

  const listeners = [], rows = [...main.querySelectorAll('[data-id]')].map((el) => ({ el, id: el.dataset.id, mid: 0 }));
  const lead = rows.find((r) => r.id === 'me'), last = rows[rows.length - 1], before = rows.find((r) => r.id === C.origin.id) || last;
  const phone = () => W <= 720;
  const figs = [...main.querySelectorAll('.fig')].map((el) => { const p = el.closest('.paper'), n = parseInt(p.style.getPropertyValue('--c').trim().slice(1), 16); return { el, pane: el.querySelector('.pane'), id: p.dataset.id, c: [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255], x: 0, y: 0, w: 1, h: 1, side: false, lit: false, leans: false }; });
  let line = 0, H = 1, W = 1, start = 1, homeX = 0, end = 0, onRow = null;
  let place = 'home';                                              // 'home' | 'in' | 'text' | 'out'
  const Read = {
    open: 0, gather: 0, pour: 0, rows: [], speed: 0, size: 1, held: false, item: null, back: 0, dock: { x: 0, y: 0, r: 100, left: 0, w: 300, h: 0, name: 0 }, planet: { x: 0, y: 0, r: 0 }, frame: { x: 0, y: 0, w: 0, h: 0, v: 0, c: [1, 1, 1], on: null }, playing: null,
    onChange(fn) { listeners.push(fn); }, stream, goTo, enter, leave, measure, figs, gaps: [], bed: { x: 0, w: 1, r: 0, y: 0, from: 0, dip: 0, left: 0, words: 0 }, get place() { return place; }, get row() { return onRow && onRow.el; },
  };
  const tell = () => { for (const fn of listeners) fn(); };

  // sizes and places, only when they can have changed
  function measure() {
    W = root.clientWidth; H = window.innerHeight;
    // a large window: everything is written a little larger, and the text begins a little to the left of the middle: the left part belongs to the planet
    // a very wide one (21:9 and wider) shows the page exactly as a 16:9 window of that height does, in its middle, and the sky has both sides
    const d = Read.dock, q = W / H, V = phone() ? W : Math.round(H * (q < 2.05 ? q : 2.05 + (16 / 9 - 2.05) * soft(2.05, 2.35, q))), left = Math.round((W - V) / 2), slim = W <= 960;
    const k = phone() ? 0 : Math.min(clamp((V - 1440) / 960, 0, 2), clamp((H - 560) / 284, 0, 2)), size = 1 + 0.2 * k, air = 1 + 0.4 * k, wide = clamp((V - 1440) / 800, 0, 1);
    const gap = Math.round(40 * air), under = 32 * air;             // the space between things grows faster than the writing
    if (phone()) {                                                 // a strip along the top, the planet at its left end
      d.h = 148; d.w = W; d.left = 0; d.x = 74; d.y = 76; d.r = 60;
    } else {                                                       // beside the text: the planet with the name under it, as large as there is room, but never larger than on the first screen
      const name = under + 125 * size;                              // the name, the school and the links
      d.w = Math.round(Math.max(280, V * (0.36 + 0.085 * wide))); d.h = 0; d.left = left; d.x = left + d.w / 2;
      d.name = 125 * size;
      d.r = Math.min(d.w * 0.44, (H * 0.92 - name) / 1.94, 1.36 * Math.min(H * 0.35, V * 0.27)); d.y = Math.round((H - name) / 2);
    }
    const words = Math.round(Math.min(706 + 250 * k, V * (phone() ? 1 : slim ? 0.885 : 0.92) - d.w - gap));    // the river has the rest
    Read.size = size; root.style.setProperty('--size', size.toFixed(3)); root.style.setProperty('--air', air.toFixed(3)); root.style.setProperty('--words', words + 'px'); root.style.setProperty('--pic', (40 + 5.5 * k).toFixed(2) + '%');
    root.style.setProperty('--dock-x', d.left + 'px'); root.style.setProperty('--dock-w', d.w + 'px'); root.style.setProperty('--dock-h', d.h + 'px'); root.style.setProperty('--gap', gap + 'px');
    root.style.setProperty('--dock-y', Math.round(d.y + d.r * 0.97 + under) + 'px');
    if (place === 'text') curtain(1);
    const y0 = window.scrollY;
    start = main.getBoundingClientRect().top + y0; homeX = main.getBoundingClientRect().left;
    end = Math.max(0, root.scrollHeight - H);
    line = d.h + (H - d.h) * 0.45;
    for (const r of rows) { const b = r.el.getBoundingClientRect(); r.mid = b.top + y0 + b.height / 2; }
    for (const f of figs) { f.el.style.transform = ''; const b = f.el.getBoundingClientRect(); f.x = b.left; f.y = b.top + y0; f.w = b.width; f.h = b.height; f.side = b.right < left + V * 0.8 && f.el.parentNode.offsetWidth > b.width + 40; }
    const bed = Read.bed;
    if (!phone()) {                                        // out of the planet, along the top, and down beside the papers
      bed.left = homeX; bed.words = homeX + words; const room = Math.min(W - bed.words, 300 + 190 * k + 50 * soft(2.05, 2.35, q));      // beside the 16:9 page there is more room: it spreads into the sky
      bed.x = bed.words + room * (slim ? 0.42 : 0.55); bed.w = clamp(room * 1.15, 140, 560);
      sweep(bed, d, y0);
    } else { bed.words = 0; bed.x = W * 0.88; bed.w = W * 0.86; bed.r = 0; }
    Read.gaps = [...main.querySelectorAll('h2')].map((el) => { let q = el; while (q && !q.previousElementSibling && q !== main) q = q.parentNode; q = q && q !== main && q.previousElementSibling; return q ? [q.getBoundingClientRect().bottom + y0, el.getBoundingClientRect().top + y0] : null; }).filter(Boolean);
    const foot = [...main.querySelectorAll('p, a')].reduce((m, el) => Math.max(m, el.getBoundingClientRect().bottom), 0);
    if (foot) Read.gaps.push([foot + y0, 1e6]);
    if (figs.length) { frame.style.width = figs[0].w + 21 + 'px'; frame.style.height = figs[0].h + 21 + 'px'; if (place !== 'home') toFrame(true); }
    last.mid = Math.min(last.mid, end + line);                     // the end of the page is the end of the way back
    look();
  }

  let lookY = 0, lookAt = 0;
  function look() {
    if (place === 'home') return;
    const y = window.scrollY, at = y + line, now = performance.now();
    if (now - lookAt < 200 && now > lookAt) Read.speed += ((y - lookY) / (now - lookAt) * 1000 - Read.speed) * 0.35;
    if (y !== lookY) movedAt = now;
    lookY = y; lookAt = now;
    // the row nearest to the reading line, and never none in between
    let best = null, bd = 1e9;
    for (const r of rows) { const d = Math.abs(r.mid - at); if (d < bd) { best = r; bd = d; } }
    if (best !== onRow) { onRow = best; rested(); }
    Read.item = best && place !== 'in' ? best.id : null;            // the world waits until the planet has arrived
    toFrame();
    Read.back = clamp((at - before.mid) / Math.max(1, last.mid - before.mid), 0, 1);
    tell();
  }
  // the frame is always there; it glides, quickly and without a jerk, to the picture next to the reading line
  const frame = main.querySelector('.frame');
  let sliding = 0;
  function toFrame(put) {
    const F = Read.frame, at = window.scrollY + line; let best = null, bd = 1e9;
    for (const f of figs) { const d = Math.abs(f.y + f.h / 2 - at); if (d < bd) { best = f; bd = d; } }
    if (!best || (best === F.on && !put)) return;
    put = put || !F.on || calm; F.on = best;
    if (put) { F.x = best.x; F.y = best.y; F.v = 0; F.c = best.c.slice(); setFrame(); } else if (!sliding) { sliding = performance.now(); requestAnimationFrame(slip); }
  }
  function setFrame() { const F = Read.frame, m = F.on; F.w = m.w; F.h = m.h; frame.style.transform = `translate(${(F.x - homeX).toFixed(2)}px, ${(F.y - start).toFixed(2)}px)`; }
  function slip(now) {
    const F = Read.frame, f = F.on, dt = clamp((now - sliding) / 1000, 0.001, 0.05);
    if (!f) { sliding = 0; return; }
    const w = 17, d = F.y - f.y, q = (F.v + w * d) * dt, e = Math.exp(-w * dt);
    F.v = (F.v - w * q) * e; F.y = f.y + (d + q) * e; F.x = f.x;
    for (let i = 0; i < 3; i++) F.c[i] += (f.c[i] - F.c[i]) * (1 - Math.exp(-dt * 12));
    if (Math.abs(F.y - f.y) < 0.3 && Math.abs(F.v) < 4) { F.y = f.y; F.v = 0; F.c = f.c.slice(); setFrame(); sliding = 0; return; }
    setFrame(); sliding = now; requestAnimationFrame(slip);
  }
  const topOf = (id) => {
    const r = id === 'me' ? lead : rows.find((q) => q.id === id);
    return !r || r === lead ? 0 : clamp(r.mid - line, 0, end);
  };
  function goTo(id, now) {
    if (place === 'home' || place === 'out') enter(id, now);
    else if (place === 'text') { if (now || calm) { still(); window.scrollTo(0, topOf(id)); } else glide(topOf(id), 6.5); }
  }

  /* ---------- the one motion between the world and the text ---------- */

  const ease = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 8 * t * t * t * t : 1 - 8 * Math.pow(1 - t, 4); };
  const soft = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TIN = 2.05, TOUT = 1.5;
  let clock = 0, beat = 0, wish = null;
  // on a phone the world lies over the text; the curtain is what is cut off it, from the bottom up
  function curtain(k) { root.classList.toggle('is-cut', phone() && k > 0 && k < 1); root.style.setProperty('--cut', phone() ? Math.round((stage.clientHeight - Read.dock.h) * k) + 'px' : '0px'); }
  // the pieces of text on the screen now, from the top down
  function inView() {
    const top = phone() ? Read.dock.h : 0;
    return [...main.querySelectorAll('.lead, h2, .paper, .early')].map((el) => ({ el, b: el.getBoundingClientRect() })).filter((q) => q.b.bottom > top && q.b.top < H);
  }
  // where the stars come down: along the bed of the river, from the planet on
  // the course of the river at the top of the page. It is larger than the window: a thin stream leaves the planet near its top, leans over the beginning of the text, slips out over the
  // upper edge, and comes back from above beside the text, near and wide, to run on beside the papers. So it is never seen as a whole, which would look like an arch around the writing.
  const NODES = 40;
  function sweep(b, d, y0) {
    // where the writing is: its first line, and how far to the right it goes at all
    const range = document.createRange(); let first = null; b.edge = 0;
    for (const el of main.querySelectorAll('p, h2, h3')) { range.selectNodeContents(el); for (const q of range.getClientRects()) { if (q.width > 1) b.edge = Math.max(b.edge, q.right); first = first || q; } }
    b.lead = [0, 0]; for (const el of lead.el.querySelectorAll('p')) { range.selectNodeContents(el); for (const q of range.getClientRects()) b.lead = [Math.max(b.lead[0], q.right), Math.max(b.lead[1], q.bottom + y0)]; }
    b.top = first ? first.top + y0 : 110; b.y = clamp(b.top * 0.3, 24, 46);
    const R = d.r / 1.36 * 1.03, L = b.left, T = b.top, D = Math.max(120, b.lead[0] - L), G = Math.max(b.x - b.lead[0], 1.1 * Math.min(b.w, 150));
    b.th = -Math.PI / 2 + 0.227; b.from = d.x + R * Math.cos(b.th); const y1 = d.y + R * Math.sin(b.th); b.dip = y1 - b.y; b.r = H * 0.94 - b.y;
    const thin = Math.min(1, (150 + 0.45 * (b.w - 150)) / b.w), glow = Math.pow(thin, -0.4);          // over the text a stream, only beside it as wide as there is room
    const A = [L, Math.min(0.38 * T, y1 - 40)], O = [L + 0.48 * D, 0], I = [b.x - 0.78 * G, 0], q = clamp((L - b.from) / (y1 - A[1]), 1.5, 2.4);
    // the places it goes through, how wide it is there and how bright
    const by = [
      [b.from, y1, 0.3 * thin, 0], [b.from + 0.42 * (L - b.from), y1 - (1 - Math.pow(0.58, q)) * (y1 - A[1]), 0.55 * thin, 0.7 * glow], [A[0], A[1], 0.8 * thin, glow],
      [O[0], O[1], 1.15 * thin, 1.05], [(O[0] + I[0]) / 2, -0.06 * H, 1.4, 0.8], [I[0], I[1], 1.6, 0.9],
      [b.x - 0.3 * G, 0.2 * H, 1.6, 1.15], [b.x + 0.12 * b.w, 0.5 * H, 1.4, 1.25], [b.x, 0.94 * H, 1, 1]];
    const u = [0]; for (let i = 1; i < by.length; i++) u.push(u[i - 1] + Math.hypot(by[i][0] - by[i - 1][0], by[i][1] - by[i - 1][1]));
    const all = u[u.length - 1], way = smooth(by, u, 90), l = [0]; for (let i = 1; i < way.length; i++) l.push(l[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
    b.long = l[l.length - 1]; b.near = 0.17 * b.long; b.curve = new Float32Array(NODES * 4); b.band = new Float32Array(NODES * 2);
    // evenly spaced, from its lower end back to the planet: where it is, which way it goes, how wide and how bright it is
    const get = (s) => { let j = 1; while (j < l.length - 1 && l[j] < s) j++; const f = clamp((s - l[j - 1]) / Math.max(0.001, l[j] - l[j - 1]), 0, 1); return [way[j - 1][0] + (way[j][0] - way[j - 1][0]) * f, way[j - 1][1] + (way[j][1] - way[j - 1][1]) * f]; };
    const mid = (k, s) => { let j = 1; while (j < u.length - 1 && u[j] < s) j++; return by[j - 1][k] + (by[j][k] - by[j - 1][k]) * soft(0, 1, (s - u[j - 1]) / (u[j] - u[j - 1])); };
    for (let i = 0; i < NODES; i++) {
      const v = 1 - i / (NODES - 1), e = b.long * v, c = get(e), o = get(Math.max(0, e - 14)), t = get(Math.min(b.long, e + 14)), h = Math.hypot(t[0] - o[0], t[1] - o[1]) || 1;
      b.curve.set([c[0], c[1], (t[0] - o[0]) / h, (t[1] - o[1]) / h], i * 4); b.band.set([mid(2, all * v), mid(3, all * v)], i * 2);
    }
  }
  // the line that changes its bend as little as possible while it passes near the given places (u: how far along they are); it ends straight down
  function smooth(by, u, n) {
    const M = Array.from({ length: n }, () => new Float64Array(n)), x = new Float64Array(n), y = new Float64Array(n), c = [-1, 3, -3, 1], z = by.length - 1, step = u[z] / (n - 1);
    for (let i = 0; i + 3 < n; i++) for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) M[i + p][i + q] += c[p] * c[q];
    const pin = (j, a, b, w) => { M[j][j] += w; x[j] += w * a; y[j] += w * b; };
    by.forEach((p, i) => pin(Math.round(u[i] / step), p[0], p[1], i === 0 || i === z ? 10 : 0.01)); pin(n - 2, by[z][0], by[z][1] - step, 1);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < Math.min(n, i + 4); j++) { const f = M[j][i] / M[i][i]; if (!f) continue; for (let q = i; q < Math.min(n, i + 4); q++) M[j][q] -= f * M[i][q]; x[j] -= f * x[i]; y[j] -= f * y[i]; }
    const out = Array(n); for (let i = n - 1; i >= 0; i--) { let p = x[i], q = y[i]; for (let j = i + 1; j < Math.min(n, i + 4); j++) { p -= M[i][j] * out[j][0]; q -= M[i][j] * out[j][1]; } out[i] = [p / M[i][i], q / M[i][i]]; }
    return out;
  }
  // a point of the river on the screen, s along it from the planet: x, y, how wide it is there
  function stream(s) {
    const b = Read.bed, c = b.curve, y0 = window.scrollY, u = s / b.long;
    if (u >= 1) { const y = b.y + b.r - y0 + s - b.long; return [window.Drift && Drift.ok ? Drift.bed(y) : b.x, y, b.w]; }
    const q = (1 - u) * (NODES - 1), i = Math.min(NODES - 2, Math.floor(q)), f = q - i, o = i * 4;
    return [c[o] + (c[o + 4] - c[o]) * f, c[o + 1] + (c[o + 5] - c[o + 1]) * f - y0, b.w * (b.band[i * 2] + (b.band[i * 2 + 2] - b.band[i * 2]) * f)];
  }
  function aim() {
    const b = Read.bed, n = 16, top = phone() ? Read.dock.h : -30, hw = phone() ? b.w * 0.22 : b.w, out = [];
    out.bow = b.r && window.scrollY < 40;                          // the whole way from the planet on can be seen; else only the part beside the papers
    if (out.bow) out.reach = b.long + Math.max(0, H + 40 - (b.y + b.r - window.scrollY));
    else for (let i = 0; i < n; i++) { const y = top + (H + 40 - top) * i / (n - 1); out.push([b.r && window.Drift && Drift.ok ? Drift.bed(y) : b.x, y, hw]); }
    Read.rows = out;
  }
  function settle(to) {
    place = to;
    const text = to === 'text';
    Read.open = text ? 1 : 0; Read.gather = 0; Read.pour = 0;
    root.classList.remove('is-moving', 'is-leaving');
    main.inert = !text;
    root.classList.toggle('is-home', !text); root.classList.toggle('is-docked', text); root.classList.toggle('is-text', text);
    curtain(text ? 1 : 0);
    if (!text) { onRow = null; Read.frame.on = null; Read.item = null; Read.back = 0; Read.speed = 0; }
    look(); tell();
    if (wish) { const w = wish; wish = null; w(); }
  }
  function enter(id, now) {
    if (place === 'out') { wish = () => enter(id, now); return; }
    if (place !== 'home') return;
    still();
    place = 'in'; main.inert = false;
    root.classList.remove('is-home');
    if (history.replaceState) history.replaceState(null, '', '#papers');   // so that a reload comes back to the text
    measure();
    window.scrollTo(0, topOf(id)); look();
    if (now || calm) { settle('text'); return; }
    const list = inView();
    aim();
    list.forEach((q, i) => { q.el.style.setProperty('--d', (0.95 + i * 0.1).toFixed(2) + 's'); q.el.classList.add('rise'); });
    root.classList.add('is-moving');
    clock = 0; beat = performance.now(); requestAnimationFrame(run);
  }
  function leave() {
    if (place !== 'text') return;
    still();
    if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    if (calm) { window.scrollTo(0, 0); settle('home'); return; }
    place = 'out';
    aim();
    root.classList.add('is-moving', 'is-leaving');
    clock = 0; beat = performance.now(); requestAnimationFrame(run);
  }
  function run(now) {
    if (place !== 'in' && place !== 'out') return;
    clock += Math.min(0.034, Math.max(0, (now - beat) / 1000)); beat = now;    // a slow picture makes it later, never jump
    const t = clock;
    if (place === 'in') {
      Read.gather = soft(0, 0.42, t) * (1 - soft(0.42, 0.95, t));
      Read.open = ease((t - 0.22) / 1.25);
      Read.pour = clamp((t - 0.34) / 1.7, 0, 1);
      if (t > 0.3) root.classList.add('is-docked');
      if (t > 1.15) { root.classList.remove('is-moving'); root.classList.add('is-text'); }
      if (phone()) curtain(ease((t - 0.7) / 0.95));
      if (t >= TIN) { for (const el of main.querySelectorAll('.rise')) el.classList.remove('rise'); settle('text'); return; }
    } else {
      Read.pour = 0.78 * (1 - clamp(t / 1.25, 0, 1));                          // the first stars are back in the river's bed before the river itself has faded
      Read.open = 1 - ease((t - 0.14) / 1.15);
      Read.gather = 0.7 * soft(0.75, 1.1, t) * (1 - soft(1.1, TOUT, t));
      if (t > 0.1) root.classList.remove('is-text');
      if (t > 0.32 && root.classList.contains('is-docked')) { root.classList.remove('is-docked'); window.scrollTo(0, 0); }
      if (t > 1.05) root.classList.remove('is-moving');
      if (phone()) curtain(1 - ease((t - 0.05) / 0.7));
      if (t >= TOUT) { settle('home'); return; }
    }
    tell();
    requestAnimationFrame(run);
  }

  /* ---------- scrolling: every step of the wheel runs into the next one ---------- */

  let gliding = false, target = 0, gy = 0, gv = 0, gw = 13, gAt = 0;
  function still() { gliding = false; gv = 0; }
  function glide(y, w) {
    target = clamp(y, 0, end); gw = w;
    if (gliding) return;
    gliding = true; gy = window.scrollY; gv = 0; gAt = performance.now();
    requestAnimationFrame(slide);
  }
  function slide(now) {
    if (!gliding) return;
    if (Math.abs(window.scrollY - gy) > 3) { still(); return; }    // something else moved the page, the scroll bar for one
    const dt = Math.min(0.05, Math.max(0.001, (now - gAt) / 1000)); gAt = now;
    const d = gy - target, q = (gv + gw * d) * dt, e = Math.exp(-gw * dt);    // a spring that never swings back
    gy = target + (d + q) * e; gv = (gv - gw * q) * e;
    if (Math.abs(gy - target) < 0.4 && Math.abs(gv) < 8) { gy = target; gliding = false; }
    window.scrollTo(0, gy);
    if (gliding) requestAnimationFrame(slide);
  }

  let wheelAt = 0, fromTop = false, pulled = 0;
  window.addEventListener('wheel', (ev) => {
    if (ev.ctrlKey) return;                                        // zooming
    const now = performance.now(), dy = ev.deltaY * (ev.deltaMode === 1 ? 33 : ev.deltaMode === 2 ? H : 1);
    if (place !== 'text') { ev.preventDefault(); wheelAt = now; if (place === 'home' && dy > 3) enter(); return; }
    if (now - wheelAt > 180) { fromTop = window.scrollY < 1 && !gliding; pulled = 0; }    // a new turn of the wheel, not the end of the last
    wheelAt = now;
    if (dy > 0 || window.scrollY >= 1) fromTop = false;
    if (fromTop && dy < 0) { ev.preventDefault(); pulled -= dy; if (pulled > 50) leave(); return; }
    // a wheel moves in steps, a touch pad does not and is left alone
    const notch = Math.abs(ev.wheelDeltaY || 0) / 120, scaled = notch * (window.devicePixelRatio || 1), whole = (v) => v > 0.9 && Math.abs(v - Math.round(v)) < 0.03;
    if (ev.deltaMode !== 0 || whole(notch) || whole(scaled)) { ev.preventDefault(); if (calm) window.scrollBy(0, dy); else glide((gliding ? target : window.scrollY) + dy * 1.35, 13); }
  }, { passive: false });

  let fingerY = 0, fingerTop = false;
  window.addEventListener('touchstart', (ev) => { fingerY = ev.touches[0].clientY; fingerTop = window.scrollY < 1; still(); }, { passive: true });
  window.addEventListener('touchmove', (ev) => {
    if (ev.touches.length > 1 || Read.held) return;
    const up = fingerY - ev.touches[0].clientY;
    if (place === 'home' && up > 26) enter();
    else if (place === 'text' && fingerTop && up < -70 && window.scrollY < 1) leave();
  }, { passive: true });

  window.addEventListener('scroll', look, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);

  /* ---------- the few things to press ---------- */

  main.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.film) { if (b.classList.contains('is-playing')) pause(b); else play(b); }
  });

  // a film runs when it is pressed, one at a time, and is fetched only then
  const films = [...main.querySelectorAll('[data-film]')];
  let restT = 0, movedAt = 0;
  function play(b) {
    for (const o of films) if (o !== b) pause(o);
    let v = b.querySelector('video');
    if (!v) { v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.src = b.dataset.film; v.addEventListener('playing', () => b.classList.add('is-live'), { once: true }); b.appendChild(v); }
    b.classList.add('is-playing'); played();
    v.play().catch(() => { b.classList.remove('is-playing'); played(); });
  }
  function pause(b) { const v = b.querySelector('video'); if (v && !v.paused) v.pause(); if (b.classList.contains('is-playing')) { b.classList.remove('is-playing'); played(); } }
  // the paper whose film runs is lit: its picture here, its moon in the world
  function played() { const b = films.find((f) => f.classList.contains('is-playing')); Read.playing = b ? b.closest('.paper').dataset.id : null; main.classList.toggle('has-film', !!b); tell(); }
  function rested() {
    clearTimeout(restT);
    // a film nobody sees any more stops, but only once the page is still: stopping it can hold the page up for a moment, and in motion that is felt
    restT = setTimeout(() => {
      if (place === 'in' || performance.now() - movedAt < 400) { rested(); return; }
      for (const b of films) { const r = b.getBoundingClientRect(); if (place !== 'text' || r.bottom < 0 || r.top > window.innerHeight) pause(b); }
    }, 450);
  }

  for (const b of document.querySelectorAll('[data-go]')) b.addEventListener('click', () => { if (b.dataset.go === 'top') leave(); else goTo(b.dataset.go); });

  // left and right walk through the papers; the other keys scroll, as everywhere, only without jumping
  window.addEventListener('keydown', (ev) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.defaultPrevented) return;
    const k = ev.key, held = ev.target.closest && ev.target.closest('button, a');
    if (k === 'ArrowRight' || k === 'ArrowLeft') {
      const dir = k === 'ArrowRight' ? 1 : -1, list = rows.filter((r) => r.id && r !== lead), i = place === 'text' ? list.findIndex((r) => r === onRow) : -1, n = list.length;
      goTo(list[i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n].id);
      ev.preventDefault(); return;
    }
    if (k === 'Escape') { leave(); return; }
    const space = k === ' ' && !held, page = (H - Read.dock.h) * 0.85;
    const by = k === 'ArrowDown' ? 110 : k === 'ArrowUp' ? -110 : k === 'PageDown' || (space && !ev.shiftKey) ? page : k === 'PageUp' || (space && ev.shiftKey) ? -page : k === 'Home' ? -1e6 : k === 'End' ? 1e6 : 0;
    if (!by) return;
    ev.preventDefault();
    if (place === 'home') { if (by > 0) enter(); return; }
    if (place !== 'text') return;
    if (by < 0 && window.scrollY < 1 && !gliding && !ev.repeat) { leave(); return; }
    if (calm) window.scrollBy(0, by); else glide((gliding ? target : window.scrollY) + by, 13);
  });

  // an address that ends in #papers, or in the id of a paper, opens the text at once
  const hash = location.hash.slice(1);
  if (hash) { settle('text'); measure(); if (rows.some((r) => r.id === hash)) window.scrollTo(0, topOf(hash)); }
  else { root.classList.add('is-home'); main.inert = true; if ('scrollRestoration' in history) window.scrollTo(0, 0); }
  measure();
  window.Read = Read;
})();
