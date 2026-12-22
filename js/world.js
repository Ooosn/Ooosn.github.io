/* The homepage: a small world that keeps being broken and keeps being made again.
   Every paper has a job in it. Origin is the atmosphere, and makes the builders out of air. I2V-FOCAL keeps dropping
   cars. AniGroom and EvoRig are the two stations of one line: fur first, then bones, then the animal jumps down.
   Gaussians Can Subtract builds the ground and moves the builders on strings. LoFT-GS is the sun. Geofield-LoRA sends
   comets that fall in on curving paths and land on something, and the paper that made it makes it again. Now and
   then a big one wipes everything out: the air grows back from Origin and a crowd of builders comes down.
   Inside the planet a river of stars runs across a dark lake (galaxy.js): the river is the timeline, each paper a star on it.

   The first screen is this world and nothing else. Scrolling moves it aside, next to the text (read.js), and what is being
   read lights up here; past the papers the years run back, and the world with them.

   To add a paper: give it a `law` in data.js, give it a job here, and list what it meets in CROSSINGS.
   The ring keeps open slots, so nothing else has to move. Canvas 2D for the world, WebGL for the river, no assets. */
(() => {
  'use strict';

  const C = window.COSMOS, Read = window.Read;
  const canvas = document.getElementById('stage');
  const main = canvas.getContext('2d');
  let ctx = main;                                // where the drawing goes: the stage, or for a moment the picture of the ground
  const galaxyCanvas = document.getElementById('galaxy');
  const G = galaxyCanvas && window.WorldGalaxy ? window.WorldGalaxy.create(galaxyCanvas) : null;
  // the world moves for everyone, whatever the system setting says; the address with ?calm at the end shows it at rest
  const reduce = /[?&]calm\b/.test(location.search);
  const PI = Math.PI, TAU = PI * 2;

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = (cur, target, dt, rate) => cur + (target - cur) * (1 - Math.exp(-dt * rate));
  const wrap = (a) => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
  const outBack = (t) => { const c = 1.70158, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a <= 0 ? 0 : a >= 1 ? 1 : a.toFixed(3)})`;
  const mix = (a, b, t) => [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))];
  const dist = (x1, y1, x2, y2) => Math.hypot(x1 - x2, y1 - y2);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const PALE = [226, 232, 228], INK = [5, 6, 8], SMOG = [138, 143, 150], DUSK = [52, 64, 98], WARM = [255, 204, 132],
    RED = [255, 84, 84], RAIN = [170, 200, 230], WOOD = [132, 104, 84], LEAF = [18, 40, 34], SKY = [120, 150, 196], EMBER = [255, 128, 72];
  const SANS = '"Segoe UI Variable Display","Segoe UI",-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif';
  const MONO = 'ui-monospace,"Cascadia Mono","SF Mono",Consolas,Menlo,monospace';
  let F_NAME = '', F_MINOR = '';                                 // the names of the moons: resize()
  const F_BODY = `400 13px ${SANS}`, F_PAPER = `500 13px ${SANS}`,
    F_MONO = `10px ${MONO}`;
  const spaced = (px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; };

  /* ---------- the laws: one per paper ---------- */

  const items = [C.origin].concat(C.works, C.minor).filter((it) => it && it.law).sort((p, q) => p.born - q.born);
  const RATE = { origin: 1, i2vfocal: 1.4, geofield: 1.6, gaussolve: 0.85, loftgs: 0.9, evorig: 0.7, anigroom: 0.55 };
  const law = {};
  for (const it of items) law[it.id] = { id: it.id, item: it, rgb: hex(it.color), a: 0, s: 0, on: false, bead: null };
  const off = new Set();                         // laws the visitor has switched off
  const amt = (id) => (law[id] ? law[id].s : 0);
  const lin = (id) => (law[id] ? law[id].a : 0);
  const col = (id, fb) => (law[id] ? law[id].rgb : fb);
  const AIR = col('origin', [201, 183, 154]), CARC = col('i2vfocal', [255, 111, 145]), GND = col('gaussolve', [126, 224, 181]),
    SUNC = col('loftgs', [255, 210, 125]), BONE = col('evorig', [110, 200, 255]), FURC = col('anigroom', [255, 159, 107]);
  const BIGC = mix(EMBER, RED, 0.5), COMC = col('geofield', [180, 155, 255]), CLEAN = [196, 226, 255];
  let aAir = 0, aAirV = 0, aCar = 0, aCom = 0, aGnd = 0, aGndLin = 0, aSun = 0, aRig = 0, aFur = 0, aFurLin = 0,
    aCloud = 0, aBird = 0, growth = 0;
  let airK = 1;                                  // how much atmosphere is left: a big comet strips it, Origin grows it back

  /* where two laws meet */
  const CROSSINGS = [
    ['origin', 'loftgs', 'Sky glow'],
    ['origin', 'i2vfocal', 'Exhaust, cleaned'],
    ['origin', 'geofield', 'The air burns up a comet'],
    ['origin', 'gaussolve', 'Builders made of air, moved by Gaussians'],
    ['origin', 'anigroom', 'A breeze in the meadow'],
    ['origin', 'evorig', 'Trees bend in the wind'],
    ['i2vfocal', 'loftgs', 'Headlights at night'],
    ['i2vfocal', 'evorig', 'A roadside eye warns the car'],
    ['i2vfocal', 'anigroom', 'The bear eats a car'],
    ['i2vfocal', 'geofield', 'A car is hit, the next one drops'],
    ['geofield', 'loftgs', 'A tail turned from the sun'],
    ['geofield', 'gaussolve', 'The builders put it back'],
    ['geofield', 'anigroom', 'An animal is hit, the line makes another'],
    ['gaussolve', 'loftgs', 'Day and night'],
    ['gaussolve', 'anigroom', 'A meadow'],
    ['loftgs', 'evorig', 'A moving shadow'],
    ['evorig', 'anigroom', 'The line: fur first, then bones'],
  ].filter(([a, b]) => law[a] && law[b])
    .map(([a, b, name], i) => ({ i, key: a + '+' + b, name, A: law[a], B: law[b], live: 0, want: 0, shown: 0, x: 0, y: 0, found: false, evUntil: -1, evX: 0, evY: 0 }));
  const X = {};
  CROSSINGS.forEach((c) => { X[c.key] = c; });
  const FOUND_KEY = 'world.found.5';
  try { for (const k of JSON.parse(sessionStorage.getItem(FOUND_KEY) || '[]')) if (X[k]) X[k].found = true; } catch (e) { /* private mode */ }

  /* ---------- the bodies: moons, the sun and the comet ---------- */

  const ring = items.filter((it) => it.id !== 'geofield' && it.id !== 'loftgs').map((it, i) => {
    const e = { item: it, law: law[it.id], major: it.kind !== 'minor', rgb: hex(it.color), slot: i, vis: 0, ping: 1, alive: false, x: 0, y: 0, ang: 0, dust: [], flash: 0 };
    e.law.bead = e;
    if (it.status === 'forming') for (let k = 0; k < 12; k++) e.dust.push({ a: rnd() * TAU, ph: rnd(), per: 3 + rnd() * 4, s: 0.6 + rnd() * 0.8 });
    return e;
  });
  // Geofield-LoRA is not a moon: it sends the comets. This body stands for the paper; the comets themselves are in `comets`
  const cometB = law.geofield ? { item: law.geofield.item, law: law.geofield, major: true, comet: true, rgb: law.geofield.rgb, slot: -1, vis: 0, ping: 1, alive: false, x: -1e4, y: -1e4, ang: 0, rep: null } : null;
  if (cometB) cometB.law.bead = cometB;
  const comets = [];
  // LoFT-GS is not a moon either: it is the sun
  const sunB = law.loftgs ? { item: law.loftgs.item, law: law.loftgs, major: true, sunb: true, rgb: law.loftgs.rgb, slot: -1, vis: 0, ping: 1, alive: false, x: 0, y: 0, ang: 0 } : null;
  if (sunB) sunB.law.bead = sunB;
  const bodies = ring.concat(cometB ? [cometB] : [], sunB ? [sunB] : []).sort((p, q) => p.item.born - q.item.born);   // the order the cards step through
  // where the moons ride: the two stations of the animal line side by side, and open slots for the papers still to come
  const ORDER = ['origin', 'i2vfocal', 'gaussolve', null, 'anigroom', 'evorig', null, null], NEXT_PREF = [6, 7, 3];
  const SLOTS = Math.max(ORDER.length, ring.length + 2), taken = new Set();
  const freeSlots = () => NEXT_PREF.concat(Array.from({ length: SLOTS }, (_, k) => k)).filter((k, i, a) => k < SLOTS && !taken.has(k) && a.indexOf(k) === i);
  for (const e of ring) { e.slot = ORDER.indexOf(e.item.id); if (e.slot >= 0) taken.add(e.slot); }
  for (const e of ring) if (e.slot < 0) { e.slot = freeSlots()[0]; taken.add(e.slot); }
  const OPEN_SLOTS = freeSlots();
  const slots = Array.from({ length: SLOTS }, (_, k) => { const e = ring.find((q) => q.slot === k); return { k, w: e ? (e.major ? 1 : 0.74) : 0.8, ang: 0, x: 0, y: 0 }; });
  const moonTh = (e) => Math.atan2(e.y - cy, e.x - cx);

  /* ---------- what the world is made of ---------- */

  const UK = 0.088;                              // one unit of a dog, as a fraction of the planet's radius
  const POLY = 22, SEG = TAU / POLY, POLY_K = Math.cos(SEG / 2);
  const MOUNT = -2.56;
  const hill = (th) => 0.024 * Math.sin(3 * th + 1.0) + 0.014 * Math.sin(5 * th + 4.1) + 0.007 * Math.sin(11 * th + 0.6)
    + 0.052 * Math.exp(-Math.pow(wrap(th - MOUNT) / 0.16, 2));
  const hillD = (th) => (hill(th + 0.003) - hill(th - 0.003)) / 0.006;

  const stars = [], meteors = [], crust = [], meadow = [], motes = [], vocs = [], cleanAir = [], drops = [], embers = [], sparks = [], tailP = [], debris = [], rings = [];
  for (let k = 0; k < 200; k++) stars.push({ x: rnd(), y: rnd(), s: rnd() < 0.12 ? 1.5 : 0.8, o: 0.1 + rnd() * 0.38, f: 0.5 + rnd() * 2, ph: rnd() * TAU });
  for (let k = 0; k < 520; k++) crust.push({ th: rnd() * TAU, d: Math.pow(rnd(), 1.7) * 0.1, s: 0.6 + rnd() * 1.1, a: 0.3 + rnd() * 0.6, g: rnd() < 0.4 });
  for (let k = 0; k < 360; k++) crust.push({ th: rnd() * TAU, d: 0.004 + rnd() * 0.05, s: 0.6 + rnd() * 0.9, a: 0.45 + rnd() * 0.5, g: rnd() < 0.55 });
  for (const c of crust) { c.cos = Math.cos(c.th); c.sin = Math.sin(c.th); }

  // the meadow grows in patches, with bare ground between them and none in the town
  const TOWN = -1.86;
  const townGap = (th) => 1 - 0.92 * Math.exp(-Math.pow(wrap(th - TOWN) / 0.22, 2));
  const patchAt = (th) => smooth(-0.35, 0.3, Math.sin(2 * th + 0.6) + 0.5 * Math.sin(5 * th + 2)) * townGap(th);
  for (let k = 0; k < 230; k++) {
    const th0 = ((k + rnd() * 0.9) / 230) * TAU, patch = patchAt(th0);
    if (patch < 0.06) continue;
    const n = 1 + Math.floor(rnd() * 3), o = rnd();                // a clump of strands from one root
    for (let j = 0; j < n; j++) {
      meadow.push({ th: th0 + (j - (n - 1) / 2) * 0.004, len: (0.03 + Math.pow(rnd(), 1.7) * 0.07) * (0.4 + 0.6 * patch), ph: rnd() * TAU,
        lean: (j - (n - 1) / 2) * 0.22 + (rnd() - 0.5) * 0.12, b: 0, v: 0, track: 0, o, c: rnd(), wet: 0, burn: 0 });
    }
  }
  // the richest patches near the top of the world: where the breeze and the meadow knots sit
  let BREEZE_TH = 0, MEADOW_TH = PI;
  (() => {
    let best = -9;
    for (let k = 0; k < 360; k++) { const th = (k / 360) * TAU - PI, p = patchAt(th) - 0.4 * Math.sin(th); if (p > best) { best = p; BREEZE_TH = th; } }
    best = -9;
    for (let k = 0; k < 360; k++) { const th = (k / 360) * TAU - PI, p = patchAt(th) - 0.25 * Math.sin(th); if (p > best && Math.abs(wrap(th - BREEZE_TH)) > 1.3) { best = p; MEADOW_TH = th; } }
  })();
  for (let k = 0; k < 80; k++) motes.push({ th: rnd() * TAU, h: 0.02 + rnd() * 0.12, sp: (rnd() - 0.5) * 0.05, s: 0.6 + rnd() * 0.7, o: 0.25 + rnd() * 0.5 });

  const TREES = [-2.98, -2.28, -1.4, -0.62, 0.3, 0.86, 2.24, 2.72].map((th, i) => {
    const t = { th, i, h: 1.9 + rnd() * 1.1, lean: (rnd() - 0.5) * 0.12, at: rnd() * 0.5, sw: 0, kick: 0, kv: 0, g: 0, leaves: [], pts: null, top: [0, 0], sx: -1e4, sy: -1e4,
      state: 'up', rg: 1, by: null };
    const n = 54 + Math.floor(rnd() * 16);
    for (let k = 0; k < n; k++) { const u = rnd(), v = rnd() * TAU, rr = Math.pow(rnd(), 0.6); t.leaves.push({ x: Math.cos(v) * rr * 0.78, y: t.h * 0.86 + Math.sin(v) * rr * 0.56 + u * 0.1, r: 0.18 + rnd() * 0.22, a: 0.45 + rnd() * 0.5 }); }
    t.leaves.sort((p, q) => p.y - q.y);           // the order the Gaussians go back in: from the bottom of the crown up
    return t;
  });
  const HOUSES = [{ th: -2.03, w: 1.5, h: 1.1, roof: 0.62 }, { th: -1.86, w: 1.1, h: 1.6, roof: 0.5 }, { th: -1.7, w: 1.35, h: 0.95, roof: 0.7 }].map((h) => {
    Object.assign(h, { lamp: 0, sx: -1e4, sy: -1e4, wx: 0, wy: 0, state: 'up', b: 1, by: null, tris: [] });
    // the house as a mesh: wall quads cut in two, then the roof; bottom to top, the order it is rebuilt in
    const cols = 3, rows = 2, y0 = -0.1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const xa = -h.w / 2 + (h.w * c) / cols, xb = -h.w / 2 + (h.w * (c + 1)) / cols, ya = y0 + ((h.h - y0) * r) / rows, yb = y0 + ((h.h - y0) * (r + 1)) / rows;
      h.tris.push([xa, ya, xb, ya, xb, yb], [xa, ya, xb, yb, xa, yb]);
    }
    h.tris.push([-h.w * 0.6, h.h, 0, h.h, 0, h.h + h.roof], [0, h.h, h.w * 0.6, h.h, 0, h.h + h.roof]);
    return h;
  });
  const CLOUDS = [-1.95, -0.25, 1.05, 2.55].map((th) => {
    const c = { th, alt: 0.13 + rnd() * 0.05, sp: 0.012 + rnd() * 0.008, rain: 0, drip: 0, wd: 1.5 + rnd() * 1.1, blobs: [], sx: -1e4, sy: -1e4, k: 1, dead: false, back: 0 };
    const n = 12 + Math.floor(rnd() * 6);
    for (let k = 0; k < n; k++) { const x = (rnd() - 0.5) * 2 * c.wd, f = 1 - Math.abs(x) / c.wd; c.blobs.push({ x, y: f * (0.05 + rnd() * 0.42), r: 0.34 + rnd() * 0.36 * (0.4 + f * 0.6) }); }
    c.pts = [];
    for (let k = 0; k < 110; k++) {
      const b = c.blobs[Math.floor(rnd() * c.blobs.length)], a = rnd() * TAU, rr = Math.sqrt(rnd()) * b.r * 1.15;
      c.pts.push({ x: b.x + Math.cos(a) * rr, y: b.y + Math.sin(a) * rr * 0.8, s: 0.5 + rnd() * 0.9, a: 0.25 + rnd() * 0.5 });
    }
    return c;
  });
  const BIRDS = [0, 1, 2].map((i) => ({ th: -0.55 + i * 0.1, alt: 0.2 + i * 0.022 + rnd() * 0.02, sp: 0.08 + rnd() * 0.02, ph: rnd() * TAU, fr: 5.5 + rnd() * 2, burst: 0, bob: rnd() * TAU, sx: -1e4, sy: -1e4, k: 1, dead: false, back: 0 }));
  const BEACONS = [-0.95, 1.12, 3.05].map((th, i) => ({ th, i, see: 0, hx: -1e4, hy: -1e4, ani: null }));

  const cars = [];
  let carN = 0;

  /* the animals: one skeleton for all of them, in different proportions */
  const LEGS0 = [
    { jx: 0.86, front: true, near: false, off: PI }, { jx: -0.9, front: false, near: false, off: 0 },
    { jx: 0.92, front: true, near: true, off: 0 }, { jx: -0.84, front: false, near: true, off: PI },
  ];
  const SEGS = [
    ['hip', 'mid', 0.2, -0.4], ['mid', 'sh', 0.2, -0.44], ['sh', 'hb', 0.2, -0.26], ['hb', 'sn', 0.15, -0.13],
    ['hip', 't1', 0.08, -0.08], ['t1', 't2', 0.07, -0.07], ['t2', 't3', 0.05, -0.05],
  ];
  const VOLUME = [['hip', 'mid', 0.62], ['mid', 'sh', 0.66], ['sh', 'hb', 0.4], ['hb', 'sn', 0.3], ['hip', 't1', 0.16], ['t1', 't2', 0.13], ['t2', 't3', 0.09]];
  const skin = [], fur = [];
  SEGS.forEach((sg, si) => {
    const n = si < 2 ? 16 : si < 4 ? 9 : 4;
    for (let k = 0; k < n; k++) skin.push({ si, t: rnd(), off: lerp(sg[3], sg[2], rnd()), s: 0.9 + rnd() * 1.2, a: 0.35 + rnd() * 0.5 });
    const m = si < 2 ? 24 : si === 2 ? 13 : si === 3 ? 6 : 12;
    for (let k = 0; k < m; k++) {
      const tail = si >= 4, top = tail ? k % 2 === 0 : rnd() < 0.72;
      fur.push({
        si, t: (k + rnd()) / m, side: top ? 1 : -1, root: top ? sg[2] : sg[3],
        len: tail ? 0.3 + rnd() * 0.22 : si === 3 ? 0.12 + rnd() * 0.08 : 0.2 + rnd() * 0.16,
        lean: tail ? -(0.7 + rnd() * 0.4) : 0.95 + rnd() * 0.35, ph: rnd() * TAU,
      });
    }
  });
  const SPECIES = {
    dog: { name: 'DOG', title: 'Dog', sc: 1, leg: 1, tail: 1, bulk: 1, fur: 1, bush: 1, curl: 0, bold: false, c: FURC },
    cat: { name: 'CAT', title: 'Cat', sc: 0.78, leg: 0.94, tail: 1.25, bulk: 0.82, fur: 0.75, bush: 1, curl: 0.9, bold: false, c: mix(FURC, PALE, 0.42) },
    fox: { name: 'FOX', title: 'Fox', sc: 0.9, leg: 0.94, tail: 1.3, bulk: 0.86, fur: 1.05, bush: 2.1, curl: -0.15, bold: false, c: mix(FURC, [255, 104, 48], 0.5) },
    bear: { name: 'BEAR', title: 'Bear', sc: 1.32, leg: 0.84, tail: 0.25, bulk: 1.42, fur: 1.25, bush: 1, curl: 0, bold: true, c: mix(FURC, [118, 78, 58], 0.55) },
  };
  const LINEUP = ['dog', 'fox', 'bear', 'cat', 'dog', 'cat', 'fox', 'bear'];
  const animals = [];
  let aniN = 0;

  /* the builders: Origin makes them out of the air, Gaussians Can Subtract moves them on strings */
  const builders = [], eggs = [];

  /* ---------- view ---------- */

  let W = 1, H = 1, HV = 1, DPR = 1, ratio = 0, narrow = false, portrait = false, headerBottom = 60, headRect = { r: 0, b: 0 };
  let P = 200, bx = 0, by = 0, settled = false;
  const lens = { x: 0, y: 0, w: 0, k: 1, hot: 0, turn: 0, narrow: false, at: 0, home: null };   // the eye of the river, "See more": its middle, the width of the planet's window, 1 while it is open, 1 under the pointer, how far its ring has turned
  const more = document.querySelector('.more'); let moreHot = false;
  if (more) { more.addEventListener('pointerenter', (e) => { moreHot = e.pointerType !== 'touch'; }); more.addEventListener('pointerleave', () => { moreHot = false; }); }
  let open = 0, nameK = 1;                       // 0 on the first screen, 1 when the planet sits beside the text; and how much of the names is left
  let cx = 0, cy = 0, zoom = 1, S = 200, U = 18, rx = 300, ry = 300, PZ = 1;
  let arcs = [[PI - 0.92, PI + 0.92], [-0.92, 0.92]], roomR = 1e4;
  let clock = 0, appear = 1, frameN = 0;
  let sunA = -0.62, sunAng = 0, sunX = 0, sunY = 0, lx = 1, ly = 0, sunRx = 300, sunRy = 300, sunHold = 1, sunK = 1, sunQuick = 0;
  let shadows = [];
  const ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, at: 0 };
  let hover = null, hoverStill = 0, selected = null, drag = null, pin = null;
  let shakeK = 0, shakeX = 0, shakeY = 0, flashK = 0;
  // the river inside: stroke the water and the current runs faster, and the wind picks up outside
  let flow = 60, flowDir = 1, curBoost = 0, windBoost = 0, galGrown = 0, stirK = 0, galHot = null, galHotK = 0, galSel = null, galSelK = 0;
  const wake = Array.from({ length: 6 }, () => ({ x: -1e4, y: -1e4, k: 0 }));
  const FOLLOW = [0, 9, 6.5, 4.6, 3.3, 2.4], PUSH = [0.5, 0.45, 0.4, 0.34, 0.28, 0.22];
  const rips = [];
  let cleaned = 0, lastBurn = null, burnK = 0;
  let sunLab = null;
  // the ground as one picture, painted again only a few times a second
  const land = { cv: document.createElement('canvas'), c2: null, at: -1e9, cx: 0, cy: 0, S: 0, x: 0, y: 0 };
  land.c2 = land.cv.getContext('2d');
  let wreck = null;                              // after a big comet: { ph: 'ruin' | 'restore', t, th0, front }

  /* how much the page may ask of the machine. It starts at the best picture and steps down, never up, when the machine cannot keep up */
  const LEVELS = [
    { px: 5.4e6, dpr: 2, stars: 1, land: 3, fps: 60 },
    { px: 3e6, dpr: 1.5, stars: 0.7, land: 4, fps: 60 },
    { px: 1.7e6, dpr: 1.15, stars: 0.45, land: 5, fps: 60 },
    { px: 1.1e6, dpr: 1, stars: 0.3, land: 4, fps: 30 },
  ];
  let level = 0, Q = LEVELS[0];
  function sizeCanvas() {
    DPR = Math.max(0.75, Math.min(window.devicePixelRatio || 1, Q.dpr, Math.sqrt(Q.px / (W * H))));
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    if (G) G.resize(W, H, Math.min(DPR, 1.5), Q.stars);
    land.at = -1e9;
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    HV = Math.min(h, window.innerHeight);                        // a phone's address bar comes and goes; the canvas does not change for it
    if (w === W && h === H && ratio === window.devicePixelRatio) return;
    W = w; H = h; ratio = window.devicePixelRatio;
    F_NAME = `500 ${14 * Read.size}px ${SANS}`; F_MINOR = `500 ${12.5 * Read.size}px ${SANS}`;
    sizeCanvas();
    narrow = W <= 720;
    portrait = W < H * 0.9;
    const pad = clamp(W * 0.024, 16, 34);
    headerBottom = pad; headRect = { r: 0, b: 0 };                // nothing is written in the corners of the first screen
    settled = false;
  }

  // where the planet sits, how big it is, and where the moons ride: the whole screen at first, a corner beside the text later
  function layout(dt) {
    const d = Read.dock;
    open = Read.open;                              // read.js runs the motion, already eased
    const e = open;
    let tx, ty, p, trx, tr2;
    if (portrait) {
      const top = headerBottom + 34, bottom = HV - top;
      p = Math.max(56, Math.min(W * 0.4, (bottom - top) / 3.1));
      tx = W / 2; ty = (top + bottom) / 2;
      tr2 = Math.min((bottom - top) / 2, p * 1.6); trx = Math.min(W / 2 - 26, p * 1.42);
      arcs = [[-PI + 0.62, -0.62], [0.62, PI - 0.62]];
    } else {
      p = Math.max(80, Math.min(H * 0.35, W * 0.27));
      tx = W / 2; ty = H * 0.5;
      trx = clamp(tx - 190, p * 1.3, p * 1.78);
      tr2 = p * 1.22;
      // keep the upper-left moons clear of the name
      const v = (ty - headerBottom - 30) / tr2;
      arcs = [[PI - 0.92, PI + lerp(Math.min(0.92, Math.asin(clamp(v, 0.2, 1))), 0.92, e)], [-0.92, 0.92]];
    }
    if (!settled) { const st = document.documentElement.style; st.setProperty('--well-x', Math.round(tx) + 'px'); st.setProperty('--well-y', Math.round(ty) + 'px'); lens.x = Math.round(tx); lens.y = Math.round(ty); lens.w = Math.round(p * 2); lens.narrow = narrow; lens.home = [lens.x, lens.y, lens.w]; st.setProperty('--disc', lens.w + 'px'); }
    settled = true;
    P = p;
    bx = lerp(tx, d.x, e); by = lerp(ty, d.y, e);
    zoom = lerp(1, d.r / 1.36 / p, e);
    roomR = narrow ? W : lerp(W, d.left + d.w, e);
    nameK = 1 - smooth(0.03, 0.26, open);
    cx = bx + shakeX; cy = by + shakeY;
    S = P * zoom * lerp(0.8, 1, growth) * (1 - 0.045 * Read.gather);   // the planet itself grows with every law it gains, and holds its breath before the stars pour out
    U = S * UK; PZ = Math.sqrt(S / 220);
    Read.planet.x = cx; Read.planet.y = cy; Read.planet.r = S;
    rx = lerp(trx, p * 1.36, e) * zoom * (1 - 0.08 * Read.gather); ry = lerp(tr2, p * 1.2, e) * zoom * (1 - 0.08 * Read.gather);      // whatever is around it is drawn in with the stars
    if (portrait) { sunRx = Math.min(W * 0.5 - 16, S * 2.0); sunRy = Math.min(S * 2.0, ty - headerBottom - 8, HV - 76 - ty); }
    else { sunRx = Math.min(tx - 34, S * 3.0, H * (8 / 9 + smooth(2.35, 2.05, W / H)) - 34);      // on a very wide window it stays inside the 16:9 in the middle
      sunRy = Math.min(S * 1.5, ty - headerBottom * 0.5, H - ty - 60); }
    sunRx = lerp(sunRx, d.r, e) * (1 - 0.08 * Read.gather); sunRy = lerp(sunRy, d.r * 0.98, e) * (1 - 0.08 * Read.gather);
  }

  function placeSlots() {
    const nA = Math.ceil(SLOTS / 2);
    [slots.slice(0, nA), slots.slice(nA)].forEach((g, gi) => {
      const [a0, a1] = arcs[gi], tot = g.reduce((s, q) => s + q.w, 0);
      let acc = 0;
      for (const q of g) {
        q.ang = lerp(a0, a1, (acc + q.w / 2) / tot); acc += q.w;
        q.x = cx + Math.cos(q.ang) * rx;
        q.y = cy + Math.sin(q.ang) * ry + (reduce ? 0 : Math.sin(clock * 0.7 + q.k * 1.7) * 2.2);
      }
    });
    for (const e of ring) { const q = slots[e.slot]; e.x = q.x; e.y = q.y; e.ang = q.ang; }
  }

  function rAt(th) {
    const m = (((th % SEG) + SEG) % SEG) - SEG / 2;
    return S * (lerp(POLY_K / Math.cos(m), 1, aGnd) + aGnd * hill(th));
  }
  const polar = (th, r) => [cx + Math.cos(th) * r, cy + Math.sin(th) * r];

  /* light: one function every law asks, which is why they all agree about day, night and shadow */
  const FLAT = 0.56;
  function lit(th) {
    if (aSun <= 0.001) return FLAT;
    let k = smooth(-0.2, 0.34, Math.cos(th - aGnd * hillD(th) - sunAng));
    for (const s of shadows) {
      const d = (((th - s.a) % TAU) + TAU) % TAU;
      if (d <= s.w) { const f = s.rev ? 1 - d / s.w : d / s.w; k *= 1 - s.k * (1 - 0.5 * f); }
    }
    return lerp(FLAT, 0.17 + 0.83 * k, aSun);
  }
  const day = (th) => lerp(FLAT, 0.2 + 0.8 * smooth(-0.2, 0.34, Math.cos(th - sunAng)), aSun);
  const night = (th) => aSun * (1 - smooth(-0.32, 0.08, Math.cos(th - sunAng)));

  function cast(th, h, half, k) {
    if (aSun < 0.02 || k < 0.02 || h <= 0) return null;
    const r0 = rAt(th), px = (r0 + h) * Math.cos(th), py = (r0 + h) * Math.sin(th);
    const pl = px * lx + py * ly;
    if (pl <= 0) return null;                                    // already on the night side
    const disc = pl * pl - (px * px + py * py - r0 * r0);
    const side = wrap(th - sunAng) >= 0 ? 1 : -1;                // shadows fall away from the sun
    let len = 1.0;
    if (disc > 0) { const s = pl - Math.sqrt(disc); len = Math.abs(wrap(Math.atan2(py - s * ly, px - s * lx) - th)); }
    len = clamp(len, 0.03, 1.0);
    const sh = side > 0 ? { a: th - half, w: len + 2 * half, rev: false } : { a: th - len - half, w: len + 2 * half, rev: true };
    sh.k = k * aSun; sh.mid = th + side * (len * 0.5 + half * 0.5);
    shadows.push(sh);
    return sh;
  }

  function wind(th) {
    if (reduce) return 0;
    return (0.55 + 0.45 * Math.sin(clock * 0.21)) * (0.75 + 0.35 * Math.sin(clock * 1.3 + th * 3.1)) * (1 + 1.6 * windBoost);
  }

  // after a big comet the world is scorched, except where the atmosphere has already grown it back
  const restored = (th) => !!wreck && wreck.ph === 'restore' && Math.abs(wrap(th - wreck.th0)) < wreck.front;
  const scorch = (th) => (!wreck ? 0 : restored(th) ? 0 : 1);

  /* ---------- time: the world grows one law at a time ---------- */

  const T0 = C.span[0], T1 = C.now;
  let T = T1, intro = null;
  // every paper gets its own beat in the opening, however close together they were written
  const BEATS = [{ y: T0, d: 0.55 }].concat(items.map((it) => ({ y: it.born, d: it.kind === 'minor' ? 0.45 : 0.72 })), [{ y: T1, d: 0 }]);
  const INTRO = BEATS.reduce((s, b) => s + b.d, 0);
  function introTime(t) {
    let acc = 0;
    for (let i = 0; i < BEATS.length - 1; i++) {
      const b = BEATS[i];
      if (t < acc + b.d) return lerp(b.y, BEATS[i + 1].y, (t - acc) / b.d);
      acc += b.d;
    }
    return T1;
  }
  function setTime(y) { T = clamp(y, T0, T1); }
  // going back: every paper leaves on its own, the newest first, until only the air is left
  const BACK = items.slice().reverse().filter((it) => it.id !== 'origin').map((it, i, all) => ({ u: (i + 0.6) / (all.length + 0.4), y: it.born }));
  function yearBack(u) {
    let a = { u: 0, y: T1 };
    for (const b of BACK.concat([{ u: 1, y: C.origin.born + 0.2 }])) { if (u < b.u) return lerp(a.y, b.y, (u - a.u) / (b.u - a.u)); a = b; }
    return a.y;
  }
  function startIntro() {
    if (reduce) { setTime(T1); return; }
    intro = { t: 0 };
    setTime(T0);
  }
  function skipIntro() { if (intro) { intro = null; setTime(T1); } }


  function lawOn(id) {
    if (id === 'anigroom') {                                       // the meadow spreads from where the animals come down
      const e = law.anigroom.bead, th0 = e && e.vis > 0 ? moonTh(e) : -0.65;
      for (const s of meadow) s.o = Math.abs(wrap(s.th - th0)) / PI;
    }
  }

  function updateLaws(dt) {
    for (const it of items) {
      const L = law[it.id], born = T >= it.born, want = born && !off.has(it.id), rate = RATE[it.id] || 1;
      if (want !== L.on) {
        if (want) lawOn(it.id);
      }
      L.on = want; L.born = born;
      L.a = reduce ? (want ? 1 : 0) : clamp(L.a + (want ? dt * rate : -dt * rate * 1.6), 0, 1);
      L.s = smooth(0, 1, L.a);
    }
    aAir = amt('origin'); aAirV = aAir * airK; aCar = amt('i2vfocal'); aCom = amt('geofield');
    aGnd = amt('gaussolve'); aGndLin = lin('gaussolve'); aSun = amt('loftgs'); aRig = amt('evorig');
    aFur = amt('anigroom'); aFurLin = lin('anigroom');
    aCloud = aAirV * aGnd; aBird = aAirV * aRig;
    growth = items.reduce((s, it) => s + law[it.id].s, 0) / items.length;
    for (const e of bodies) {
      const alive = T >= e.item.born;
      if (alive && !e.alive && !reduce) e.ping = 0;
      e.alive = alive;
      e.vis = reduce ? (alive ? 1 : 0) : clamp(e.vis + (alive ? dt / 0.5 : -dt / 0.18), 0, 1);
      if (e.ping < 1) e.ping = Math.min(1, e.ping + dt / 0.9);
    }
  }

  /* ---------- selection ---------- */

  const foundEl = document.getElementById('found');
  // nothing is counted on screen; whoever has found every meeting place gets an invitation
  function showFound() {
    foundEl.hidden = CROSSINGS.some((c) => !c.found);
    if (!foundEl.hidden) foundEl.innerHTML = `<a href="${C.me.links[2].href}">Say hello &nearr;</a>`;
  }
  function find(c) {
    if (!c || c.found) return;
    c.found = true;
    try { sessionStorage.setItem(FOUND_KEY, JSON.stringify(CROSSINGS.filter((q) => q.found).map((q) => q.key))); } catch (e) { /* private mode */ }
    showFound();
  }
  function toggle(id) {
    if (off.has(id)) off.delete(id); else off.add(id);
    return !off.has(id);
  }
  // a moon, a star or the sun was chosen: go and read about it
  function select(e) { skipIntro(); Read.goTo(e === 'me' ? 'me' : e.item.id); }
  // the text leads and the world follows: what is being read lights up, and after a moment shows what it does
  let showIn = 0;
  function follow() {
    if (intro && Read.open > 0) intro = null;
    if (!intro) setTime(yearBack(Read.back));
    const e = bodies.find((b) => b.item.id === Read.playing) || null;        // only the paper whose film runs is lit
    if (e !== selected) {
      selected = e; showIn = e ? 0.45 : 0;
      const st = e && G && open === 1 ? G.byId[e.item.id] : null;
      if (st && st.sx > -1e3) ripple(st.sx, st.sy, 0.8);          // its star stirs the water
    }
  }
  function perform(e) {
    switch (e.item.id) {
      case 'i2vfocal': carT = 0; for (const c of cars) c.flash = 1; break;
      case 'anigroom': case 'evorig': for (const a of animals) if (a.ph === 'live' && a.hop <= 0) a.hop = 1; break;
      case 'gaussolve': for (const b of builders) b.wave = 1; for (const h of HOUSES) h.lamp = 1; for (const t of TREES) t.kv += 2.4; break;
      case 'geofield': if (aCom > 0.5 && !wreck && comets.length <= MAXCOM()) launch(false, null, true); break;
      default: break;                                             // the sun goes round faster, see step(); the air needs no showing
    }
  }
  Read.onChange(follow);

  /* ---------- things the visitor can do ---------- */

  function moveSun(x, y) { sunA = Math.atan2((y - cy) / sunRy, (x - cx) / sunRx); }
  // a ring on the water, where it was touched or where something landed
  function ripple(x, y, k) {
    rips.unshift({ x, y, age: 0, k });
    if (rips.length > 4) rips.length = 4;
  }
  function nearestAnimal(th) {
    let best = null, bd = 9;
    for (const a of animals) { if (a.ph !== 'live') continue; const d = Math.abs(wrap(a.th - th)); if (d < bd) { best = a; bd = d; } }
    return best;
  }

  function act(hit, ev) {
    if (intro) { skipIntro(); return; }
    if (!hit) return;
    switch (hit.kind) {
      case 'bead': case 'sunb': select(hit.ref); break;
      case 'comet': select(cometB); break;
      case 'star': { const e = bodies.find((q) => q.item.id === hit.ref.id); if (e) select(e); break; }
      case 'core': select('me'); break;
      case 'cross': pin = { ref: hit.ref, until: clock + 4 }; find(hit.ref); break;
      case 'animal': { const a = hit.ref; if (a.hop <= 0 && a.ph === 'live') a.hop = 1; a.pet = 1; break; }
      case 'car': hit.ref.flash = 1; break;
      case 'bird': hit.ref.burst = 1; break;
      case 'tree': hit.ref.kv += 3.2; break;
      case 'cloud': hit.ref.rain = 5; break;
      case 'house': hit.ref.lamp = 1; break;
      case 'builder': hit.ref.wave = 1; break;
      case 'ground': case 'meadow': { const a = nearestAnimal(hit.th); if (a && aRig > 0.9) { a.mode = 'goto'; a.goal = hit.th; a.mark = 1; } break; }
      case 'water': ripple(ev.clientX, ev.clientY, 1); curBoost = Math.max(curBoost, 0.3); break;
      default: break;
    }
  }

  /* ---------- input ---------- */

  function pick(x, y) {
    if (x < -1e3) return null;
    for (const c of comets) if (c.shown > 0.4 && c.ph !== 'gone' && dist(x, y, c.x, c.y) < Math.max(22, 16 * c.k)) return { kind: 'comet', ref: c };
    let best = null, bd = 1e9;
    for (const e of ring) {
      if (e.vis < 0.5) continue;
      const d = dist(x, y, e.x, e.y);
      if (d < (e.major ? 18 : 14) && d < bd) { best = e; bd = d; }
    }
    if (best) return { kind: 'bead', ref: best };
    if (sunB && aSun > 0.5 && dist(x, y, sunX, sunY) < 30) return { kind: 'sunb', ref: sunB };
    let bk = null; bd = 14;
    for (const c of CROSSINGS) { if (c.shown < 0.5) continue; const d = dist(x, y, c.x, c.y); if (d < bd) { bk = c; bd = d; } }
    if (bk) return { kind: 'cross', ref: bk };
    for (const b of builders) if (b.k > 0.5 && dist(x, y, b.x, b.y) < Math.max(12, U * 0.9)) return { kind: 'builder', ref: b };
    for (const a of animals) if (a.k > 0.5 && grounded(a) && dist(x, y, a.x, a.y) < U * 1.9 * a.sp.sc) return { kind: 'animal', ref: a };
    if (aBird > 0.5) for (const b of BIRDS) if (b.k > 0.5 && dist(x, y, b.sx, b.sy) < Math.max(12, U)) return { kind: 'bird', ref: b };
    for (const c of cars) if (c.ph === 'drive' && dist(x, y, c.sx, c.sy) < U * 1.3) return { kind: 'car', ref: c };
    if (aCar > 0.5) for (const b of BEACONS) if (dist(x, y, b.hx, b.hy) < Math.max(10, U * 0.7)) return { kind: 'eye', ref: b };
    if (aGnd > 0.5) {
      for (const h of HOUSES) if (dist(x, y, h.sx, h.sy) < U * 0.95) return { kind: h.state === 'up' ? 'house' : 'ruin', ref: h };
      for (const t of TREES) if (t.g > 0.5 && dist(x, y, t.sx, t.sy) < U * 1.05) return { kind: t.state === 'up' ? 'tree' : 'ruin', ref: t };
    }
    if (aCloud > 0.5) for (const c of CLOUDS) if (c.k > 0.5 && dist(x, y, c.sx, c.sy) < U * (c.wd * 0.8 + 0.4)) return { kind: 'cloud', ref: c };
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx), rg = rAt(th);
    if (r < S * 0.9) {
      if (G && G.mode !== 'none') {
        // the stars on the river are the same papers as the moons
        const me = G.byId.me;
        if (me && dist(x, y, me.sx, me.sy) < 16) return { kind: 'core' };
        let bs = null; bd = 13;
        for (const b of G.bodies) { if (b.me || b.bornS > galGrown) continue; const d = dist(x, y, b.sx, b.sy); if (d < bd) { bs = b; bd = d; } }
        if (bs) return { kind: 'star', ref: bs };
      } else if (r < S * 0.12) return { kind: 'core' };
    }
    if (r < S * 0.86) return { kind: 'water' };
    if (r < rg + U * 1.5) return { kind: aFur * aGnd > 0.5 && patchAt(th) > 0.15 ? 'meadow' : 'ground', th };
    return { kind: 'sky' };
  }

  canvas.addEventListener('pointerdown', (ev) => {
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* synthetic pointer */ }
    ptr.x = ev.clientX; ptr.y = ev.clientY; ptr.at = performance.now(); ptr.vx = 0; ptr.vy = 0;
    const hit = pick(ev.clientX, ev.clientY);
    drag = { sx: ev.clientX, sy: ev.clientY, lx: ev.clientX, ly: ev.clientY, moved: false, hit };
    Read.held = !!hit && (hit.kind === 'sunb' || hit.kind === 'comet');
    if (hit && hit.kind === 'sunb') { drag.sun = true; skipIntro(); }
    else if (hit && hit.kind === 'comet') { const c = hit.ref; drag.comet = c; c.held = true; c.hx = ev.clientX; c.hy = ev.clientY; canvas.classList.add('is-grabbing'); }
    else if (hit && hit.kind === 'water') drag.water = true;
  });
  canvas.addEventListener('pointermove', (ev) => {
    const now = performance.now(), dt = Math.max(1, now - ptr.at) / 1000;
    if (ptr.x > -1e3) { ptr.vx = lerp(ptr.vx, (ev.clientX - ptr.x) / dt, 0.5); ptr.vy = lerp(ptr.vy, (ev.clientY - ptr.y) / dt, 0.5); }
    ptr.x = ev.clientX; ptr.y = ev.clientY; ptr.at = now;
    if (!drag) return;
    if (!drag.moved && dist(ev.clientX, ev.clientY, drag.sx, drag.sy) > 5) {
      drag.moved = true;
      if (drag.sun || drag.comet) canvas.classList.add('is-grabbing');
    }
    if (drag.sun) { if (drag.moved) moveSun(ev.clientX, ev.clientY); return; }
    if (drag.comet) { drag.comet.hx = ev.clientX; drag.comet.hy = ev.clientY; return; }
    drag.lx = ev.clientX; drag.ly = ev.clientY;
  });
  function endDrag(ev) {
    if (!drag) return;
    const d = drag; drag = null; Read.held = false;
    canvas.classList.remove('is-grabbing');
    if (d.comet) { releaseComet(d.comet, d.moved); if (!d.moved) act(d.hit, ev); }
    else if (d.sun) { if (!d.moved) act(d.hit, ev); }
    else if (!d.moved) act(pick(ev.clientX, ev.clientY), ev);
    if (ev.pointerType !== 'mouse') { ptr.x = -1e4; ptr.y = -1e4; ptr.vx = 0; ptr.vy = 0; }
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { if (drag && drag.comet) releaseComet(drag.comet, false); drag = null; Read.held = false; ptr.x = -1e4; ptr.y = -1e4; canvas.classList.remove('is-grabbing'); });
  canvas.addEventListener('pointerleave', () => { if (!drag) { ptr.x = -1e4; ptr.y = -1e4; } });
  // a finger on the sun or on a comet takes hold of it; anywhere else it scrolls the page
  canvas.addEventListener('touchstart', (ev) => {
    const t = ev.changedTouches[0], h = t && pick(t.clientX, t.clientY);
    if (h && (h.kind === 'sunb' || h.kind === 'comet') && ev.cancelable) ev.preventDefault();
  }, { passive: false });

  /* ---------- events: where two papers meet for a moment ---------- */

  const events = [];                             // what happened lately, for __cosmos
  const note = (what) => { events.push(clock.toFixed(1) + ' ' + what); if (events.length > 30) events.shift(); };
  function pulse(key, p, dur) {
    const c = X[key];
    if (!c || !p) return;
    c.evUntil = clock + dur; c.evX = p[0]; c.evY = p[1];
  }
  // pieces that fly off whatever was hit, fall back and lie there a while
  function shatter(th, h, color, shape, n, spread) {
    for (let k = 0; k < n; k++) {
      debris.push({ th: th + (rnd() - 0.5) * 0.05, h, vth: (rnd() - 0.5) * spread, vh: 0.2 + rnd() * 0.55, rot: rnd() * TAU, vr: (rnd() - 0.5) * 14,
        shape, col: color, s: 0.6 + rnd() * 0.9, age: 0, life: 2.4 + rnd() * 2.4 });
    }
    if (debris.length > 340) debris.splice(0, debris.length - 340);
  }
  function landDust(th, color) { shatter(th, 0.005, color, 'dot', 6, 0.25); }

  /* ---------- I2V-FOCAL: cars, dropped one at a time ---------- */

  const NCAR = () => (portrait ? 2 : 3), NANI = () => (portrait ? 3 : 4);
  const landing = (th0, free) => { for (const d of [0, 0.24, -0.24, 0.45, -0.45]) if (free(th0 + d)) return th0 + d; return null; };
  let carT = 1, carCause = null;
  const gapAhead = (c, th) => ((((th - c.th) * c.dir) % TAU) + TAU) % TAU;
  function spawnCar() {
    const src = law.i2vfocal && law.i2vfocal.bead;
    if (!src || src.vis < 0.5) return false;
    // land below the moon, or next to it if something is in the way
    const th = landing(moonTh(src) + (rnd() - 0.5) * 0.6, (q) => !cars.some((c) => c.ph !== 'dead' && Math.abs(wrap(c.th - q)) < 3.4 * UK)
      && !animals.some((a) => (grounded(a) || a.ph === 'drop') && Math.abs(wrap(a.th - q)) < 2.6 * UK * a.sp.sc));
    if (th == null) return false;
    // either way, leaning towards the way fewer cars are going
    const ways = cars.reduce((n, c) => n + (c.ph === 'dead' ? 0 : c.dir), 0), dir = rnd() < 0.5 - 0.2 * Math.sign(ways) ? 1 : -1;
    cars.push({ n: carN++, th, dir, honks: 0, v: 0, wait: 0, warn: 0, emit: rnd() * 0.5, eye: null, brake: 0, flash: 0, sx: -1e4, sy: -1e4,
      ph: reduce ? 'drive' : 'drop', t: 0, src, land: 0, cause: carCause, jump: 0, ghost: 0, eater: null });
    carCause = null;
    return true;
  }
  function updateCars(dt) {
    if (cars.length && aCar < 0.02) cars.length = 0;
    else if (!wreck && aCar > 0.6 && cars.filter((c) => c.ph === 'drop' || c.ph === 'drive').length < NCAR()) {
      carT -= dt;
      if (carT <= 0) carT = spawnCar() ? 2.4 + rnd() * 1.6 : 0.5;
    }
    // roadside eyes: each looks for the animal nearest to it
    for (const b of BEACONS) {
      let best = null, bd = 0.75;
      if (aCar > 0.5) for (const a of animals) { if (!grounded(a) || a.k < 0.5) continue; const d = Math.abs(wrap(a.th - b.th)); if (d < bd) { best = a; bd = d; } }
      if (best) b.ani = best;
      b.see = ease(b.see, best ? 1 : 0, dt, 6);
      if (b.see < 0.02) b.ani = null;
    }
    for (let i = cars.length - 1; i >= 0; i--) {
      const c = cars[i];
      if (c.ph === 'dead') { cars.splice(i, 1); continue; }
      if (c.ph === 'drop') {
        c.t += dt / 1.3;
        if (c.t >= 1) {
          c.ph = 'drive'; c.t = 0; c.land = 1; landDust(c.th, CARC);
          if (c.cause === 'comet') pulse('i2vfocal+geofield', polar(c.th, rAt(c.th) + U * 1.6), 3.2);
        }
        continue;
      }
      if (c.ph === 'eaten') { c.t += dt / 0.7; if (c.t >= 1) c.ph = 'dead'; continue; }
      c.land = Math.max(0, c.land - dt / 0.5);
      c.ghost = Math.max(0, c.ghost - dt); c.honks = Math.max(0, c.honks - dt / 12);
      c.jump = Math.max(0, c.jump - dt / 1.1);
      // what is ahead: an animal, or another car
      let ga = 9, ani = null, gc = 9;
      for (const a of animals) { if (!grounded(a)) continue; const g = gapAhead(c, a.th); if (g < ga) { ga = g; ani = a; } }
      for (const o of cars) { if (o === c || o.ph !== 'drive' || o.dir !== c.dir) continue; const g = gapAhead(c, o.th); if (g < gc) gc = g; }
      // an eye that sees the animal tells the car, over the horizon
      let eye = null;
      for (const b of BEACONS) if (b.see > 0.5 && b.ani === ani) eye = b;
      const warn = !!eye && ga > 0.1 && ga < 1.5;
      if (eye) c.eye = eye;
      c.warn = ease(c.warn, warn ? 1 : 0, dt, 5);
      const au = ani ? UK * ani.sp.sc : UK;
      const ahead = !!ani && c.ghost <= 0 && ga < 9 * au, stopK = ahead ? smooth(3.7 * au, 8 * au, ga) : 1;
      const follow = smooth(2.8 * UK, 4.8 * UK, gc);
      if (ahead && ga < 4.6 * au && c.v < 0.02) {
        c.wait += dt;
        if (c.wait > 3.2) {
          c.wait = 0; c.flash = 1; c.honks++;                      // the horn
          const mobile = ani.ph === 'live' && aRig > 0.92 && c.honks < 2.4;
          if (mobile && !ani.sp.bold) { ani.hop = 1; ani.mode = 'goto'; ani.goal = ani.th + c.dir * 0.7; }
          else if (mobile && clock - ani.ate > 14) ani.hungry = Math.min(ani.hungry, 1.2);   // honking at a hungry bear is a mistake
          else { c.jump = 1; c.ghost = 1.6; c.honks = 0; }         // it will not move, or it is caught between two cars: hop over it
        }
      } else c.wait = 0;
      const target = reduce ? 0 : 0.19 * (1 - 0.75 * c.warn) * (c.jump > 0 ? 1.3 : Math.min(stopK, follow)) * aCar;
      c.brake = ease(c.brake, target < c.v - 0.004 ? 1 : 0, dt, 8);
      c.v = ease(c.v, target, dt, 3);
      c.th += c.dir * c.v * dt;
      c.flash = Math.max(0, c.flash - dt / 1.2);
    }
  }

  /* ---------- AniGroom and EvoRig: the animal line ---------- */

  // the line: AniGroom grows the fur, the belt carries the animal to EvoRig, EvoRig puts the bones in, and it jumps down
  const grounded = (a) => a.ph === 'live' || a.ph === 'lump' || a.ph === 'grig';
  const station = (id) => { const L = law[id], e = L && L.bead; return e && e.vis > 0.5 && L.s > 0.5 ? e : null; };
  // a point on the belt, from AniGroom (u = 0) to EvoRig (u = 1), a little inside the moons' ring
  function beltAt(u) {
    const A = law.anigroom && law.anigroom.bead, E = law.evorig && law.evorig.bead;
    if (!A || !E) return null;
    const da = wrap(E.ang - A.ang), a = A.ang + da * u, f = 0.9;
    const oA = A.y - (cy + Math.sin(A.ang) * ry), oE = E.y - (cy + Math.sin(E.ang) * ry);
    return [cx + Math.cos(a) * rx * f, cy + Math.sin(a) * ry * f + lerp(oA, oE, u) * f];
  }
  const beltDir = () => { const A = law.anigroom && law.anigroom.bead, E = law.evorig && law.evorig.bead; return A && E && wrap(E.ang - A.ang) < 0 ? -1 : 1; };
  const freeSpot = (q) => !animals.some((b) => grounded(b) && Math.abs(wrap(b.th - q)) < 3 * UK) && !cars.some((c) => c.ph === 'drive' && Math.abs(wrap(c.th - q)) < 2 * UK);

  let aniT = 1.2, aniCause = null;
  function makeAnimal(kind, th) {
    const sp = SPECIES[kind];
    return { kind, sp, th, dir: rnd() < 0.5 ? 1 : -1, speed: 0, phase: rnd() * TAU, seed: rnd() * 9, mode: 'idle', goal: 0, idle: 1, hop: 0, pet: 0, mark: 0,
      turn: 8 + rnd() * 10, turnCool: 0, J: {}, legs: LEGS0.map((g) => Object.assign({}, g)), x: -1e4, y: -1e4, nx: 0, ny: -1, tx: 1, ty: 0, sh: null,
      ph: 'live', t: 0, u: 0, rigP: 0, furP: 1, lie: 1, fat: 0, chomp: 0, hungry: 9 + rnd() * 8, ate: -1e9, prey: null, cause: null, k: 0, zk: 1, xf: null, wait: 0 };
  }
  function startAnimal() {
    const ag = station('anigroom'), er = station('evorig');
    if (!ag && !er) return false;
    let kind = LINEUP[aniN % LINEUP.length];
    if (kind === 'bear' && animals.some((a) => a.kind === 'bear' && a.ph !== 'dead')) kind = 'dog';
    const a = makeAnimal(kind, moonTh(law.evorig ? law.evorig.bead : ag));
    if (reduce) {
      const th = landing(a.th, freeSpot);
      if (th == null) return false;
      Object.assign(a, { th, ph: er ? 'live' : 'lump', u: 1, rigP: er ? 1 : 0, furP: ag ? 1 : 0, lie: er ? 0 : 1, k: 1 });
    } else {
      a.furP = 0;
      if (ag) { a.ph = 'make'; a.u = 0; } else { a.ph = 'rig'; a.u = 1; }       // without AniGroom, EvoRig makes bare skeletons
    }
    aniN++;
    a.cause = aniCause; aniCause = null;
    animals.push(a);
    return true;
  }
  // off the end of the line and down to the world
  function jumpDown(a) {
    const th = landing(moonTh(law.evorig ? law.evorig.bead : law.anigroom.bead), freeSpot);
    if (th == null) return false;
    a.th = th; a.ph = 'drop'; a.t = 0;
    return true;
  }
  function eat(a, c) {
    c.ph = 'eaten'; c.t = 0; c.eater = a; a.ate = clock; note('bear ate car ' + c.n);
    a.chomp = 1; a.fat = 1; a.mode = 'idle'; a.idle = 2.8; a.hungry = 16 + rnd() * 12; a.prey = null;
    carCause = 'eaten';
    pulse('i2vfocal+anigroom', polar(a.th, rAt(a.th) + U * 2.6 * a.sp.sc), 5);
  }
  function updateAnimals(dt) {
    if (animals.length && aFur < 0.02 && aRig < 0.02) animals.length = 0;
    else if (!wreck && (aFur > 0.6 || aRig > 0.6)) {
      const alive = animals.filter((a) => a.ph !== 'dead').length;
      const lineBusy = animals.some((a) => a.ph === 'make' || (a.ph === 'belt' && a.u < 0.4) || (a.ph === 'rig' && !station('anigroom')));
      if (alive < NANI() && !lineBusy) { aniT -= dt; if (aniT <= 0) aniT = startAnimal() ? 0.8 + rnd() * 1.2 : 0.5; }
    }
    const busy = animals.some((b) => b.ph === 'rig');
    for (let i = animals.length - 1; i >= 0; i--) {
      const a = animals[i];
      if (a.ph === 'dead') { animals.splice(i, 1); continue; }
      a.k = Math.min(1, a.k + dt / 0.4);
      a.xf = null;
      if (a.ph === 'make') {
        a.furP = Math.min(1, a.furP + dt / 1.4);                       // AniGroom grows the fur on it
        if (a.furP >= 1 || !station('anigroom')) a.ph = 'belt';
      } else if (a.ph === 'belt') {
        const ahead = animals.some((b) => b !== a && b.ph === 'belt' && b.u > a.u && b.u - a.u < 0.34);
        if (!ahead && !(busy && a.u > 0.66)) a.u = Math.min(1, a.u + dt / 2.4);
        if (a.u >= 1 && !busy) { if (station('evorig')) { a.ph = 'rig'; a.wait = 0; } else jumpDown(a); }
      } else if (a.ph === 'rig') {
        if (station('evorig')) a.rigP = Math.min(1, a.rigP + dt / 1.8);   // EvoRig puts the bones in, and it stands up on the belt
        else { if (a.rigP < 1) a.rigP = 0; jumpDown(a); }               // no EvoRig: off the end of the line as it is
        if (a.rigP >= 1) { a.wait += dt; if (a.wait > 0.5) jumpDown(a); }
      } else if (a.ph === 'drop') {
        a.t += dt / 1.3;
        if (a.t >= 1) {
          a.ph = a.rigP >= 1 && aRig > 0.6 ? 'live' : 'lump'; a.t = 0; a.mode = 'idle'; a.idle = 1;
          landDust(a.th, a.furP > 0.5 ? a.sp.c : BONE);
          if (a.cause === 'comet') pulse('geofield+anigroom', polar(a.th, rAt(a.th) + U * 2.4), 3.5);
        }
      } else if (a.ph === 'lump') {
        if (station('evorig') && aRig > 0.6) a.ph = 'grig';              // it landed before EvoRig was here: rigged where it lies
      } else if (a.ph === 'grig') {
        a.rigP = Math.min(1, a.rigP + dt / 2.6);
        if (a.rigP >= 1) { a.ph = 'live'; a.mode = 'idle'; a.idle = 1.2; }
      }
      if (a.ph === 'live' && a.furP < 1 && aFur > 0.6) a.furP = Math.min(1, a.furP + dt / 2.5);
      // on the line, or on its way down: the same pose, carried there, turned and smaller
      if (a.ph === 'make' || a.ph === 'belt' || a.ph === 'rig') {
        const p = beltAt(a.u);
        if (p) a.xf = { ax: p[0], ay: p[1], phi: wrap(Math.atan2(p[1] - cy, p[0] - cx) - a.th), k: 0.6 };
        a.dir = beltDir();
      } else if (a.ph === 'drop') {
        const p = beltAt(1), G = polar(a.th, rAt(a.th)), e = a.t, v = 1 - e;
        if (p) {
          const mx = (p[0] + G[0]) / 2, my = (p[1] + G[1]) / 2, om = Math.hypot(mx - cx, my - cy) || 1;
          const Cx = mx + ((mx - cx) / om) * S * 0.16, Cy = my + ((my - cy) / om) * S * 0.16;
          const ax = v * v * p[0] + 2 * v * e * Cx + e * e * G[0], ay = v * v * p[1] + 2 * v * e * Cy + e * e * G[1];
          a.xf = { ax, ay, phi: wrap(Math.atan2(ay - cy, ax - cx) - a.th), k: lerp(0.6, 1, smooth(0, 1, e)) };
        }
      }
      const mobile = a.ph === 'live' && aRig > 0.92;
      const stand = mobile || ((a.ph === 'rig' || a.ph === 'grig') && a.rigP > 0.8) || (a.ph === 'drop' && a.rigP >= 1);
      a.lie = ease(a.lie, stand ? 0 : 1, dt, 4);
      if (grounded(a)) behave(a, dt, mobile);
      else { a.speed = 0; a.mode = 'idle'; a.hop = 0; }
      pose(a);
    }
  }
  function behave(a, dt, mobile) {
    let v = 0;
    const u = UK * a.sp.sc;
    if (mobile && a.lie < 0.3) {
      if (a.sp.bold) {
        a.hungry -= dt;
        if (a.hungry <= 0 && (a.mode === 'wander' || a.mode === 'idle')) {
          let best = null, bd = 1.5;
          for (const c of cars) { if (c.ph !== 'drive') continue; const d = Math.abs(wrap(c.th - a.th)); if (d < bd) { best = c; bd = d; } }
          if (best) { a.mode = 'hunt'; a.prey = best; } else a.hungry = 2;
        }
      }
      if (a.mode === 'hunt') {
        const c = a.prey;
        if (!c || c.ph !== 'drive') { a.mode = 'wander'; a.prey = null; }
        else {
          const d = wrap(c.th - a.th);
          if (Math.abs(d) > 0.3 * u) a.dir = d > 0 ? 1 : -1;
          const reach = wrap(c.th - (a.th + a.dir * 2.1 * u));
          if (Math.abs(reach) < 0.8 * u || Math.abs(d) < 1.2 * u) eat(a, c);
          else v = 0.2 * a.dir * clamp(Math.abs(reach) / 0.1 + 0.4, 0, 1);
        }
      } else if (a.mode === 'goto') {
        const d = wrap(a.goal - a.th);
        if (Math.abs(d) < 0.02) { a.mode = 'idle'; a.idle = 2.8; }
        else { a.dir = d > 0 ? 1 : -1; v = 0.3 * a.dir * clamp(Math.abs(d) / 0.14 + 0.25, 0, 1); }
      } else if (a.mode === 'idle') {
        a.idle -= dt; if (a.idle <= 0) a.mode = 'wander';
      } else if (!reduce) {
        v = 0.085 * a.dir * (a.sp.bold ? 0.75 : 1);
        a.turn -= dt;
        if (a.turn <= 0) { a.turn = 11 + rnd() * 12; a.mode = 'idle'; a.idle = 1.6; a.dir = -a.dir; }
        // do not walk into each other
        if (a.turnCool <= 0) for (const b of animals) {
          if (b === a || !grounded(b)) continue;
          const d = wrap(b.th - a.th) * a.dir;
          if (d > 0 && d < 1.3 * (u + UK * b.sp.sc) * 1.7) { a.dir = -a.dir; a.turnCool = 2.5; break; }
        }
      }
    } else if (a.mode === 'hunt') { a.mode = 'idle'; a.prey = null; }
    a.turnCool = Math.max(0, a.turnCool - dt);
    a.speed = ease(a.speed, v, dt, 6);
    a.th += a.speed * dt;
    a.phase += Math.abs(a.speed) * dt * (TAU / (1.7 * u));
    if (a.hop > 0) a.hop = Math.max(0, a.hop - dt / 0.42);
    a.pet = Math.max(0, a.pet - dt / 1.6);
    a.mark = Math.max(0, a.mark - dt / 1.2);
    a.chomp = Math.max(0, a.chomp - dt / 1.1);
    a.fat = Math.max(0, a.fat - dt / 7);
    // being stroked counts as being petted
    if (a.ph === 'live' && dist(ptr.x, ptr.y, a.x, a.y) < U * 1.6 * a.sp.sc && Math.hypot(ptr.vx, ptr.vy) > 60) a.pet = Math.max(a.pet, 0.7);
  }

  function pose(a) {
    const sp = a.sp, lg = sp.leg, tl = sp.tail, cu = sp.curl, th = a.th, dir = a.dir, u = UK * sp.sc, Us = U * sp.sc;
    const rb = (rAt(th - dir * 0.9 * u) + rAt(th + dir * 0.9 * u)) / 2;       // stand on the ground under hips and shoulders
    const nx = Math.cos(th), ny = Math.sin(th), tx = -ny * dir, ty = nx * dir;
    const hop = a.hop > 0 ? Math.sin(PI * (1 - a.hop)) * 0.95 : 0;
    const mv = clamp(Math.abs(a.speed) / 0.07, 0, 1), ph = a.phase;
    const bob = 0.05 * Math.sin(2 * ph) * mv, breathe = reduce ? 0 : 0.018 * Math.sin(clock * 1.7 + a.seed);
    const low = 1 - 0.7 * a.lie;                                   // lying down: the body sinks to the ground
    const L = (x, y) => { const h = rb + (y * lg * low + hop) * Us; return [cx + nx * h + tx * x * Us, cy + ny * h + ty * x * Us]; };
    const chomp = a.chomp > 0 ? Math.abs(Math.sin(PI * 4 * (1 - a.chomp))) * a.chomp * 0.35 : 0;
    const nod = 0.05 * Math.sin(2 * ph + 1) * mv + (a.mode === 'idle' && a.ph === 'live' ? 0.12 : 0) + breathe - chomp - (a.mode === 'hunt' ? 0.16 : 0);
    const wag = reduce ? 0 : Math.sin(clock * (2.6 + a.pet * 10) + a.seed) * (0.07 + 0.3 * a.pet + 0.05 * mv) * (1 - 0.7 * a.lie);
    const J = a.J;
    J.hip = L(-0.95, 1.2 + bob); J.mid = L(0, 1.33 + breathe + 0.03 * Math.sin(ph) * mv + 0.1 * a.fat); J.sh = L(0.95, 1.27 - bob * 0.6);
    J.hb = L(1.5, 1.88 + nod); J.sn = L(2.14, 1.68 + nod * 1.2); J.ear = L(1.36, 2.3 + nod);
    J.t1 = L(-0.95 - 0.55 * tl, 1.4 + 0.25 * cu + wag * 0.4); J.t2 = L(-0.95 - 1.1 * tl, 1.24 + 0.7 * cu + wag); J.t3 = L(-0.95 - 1.55 * tl, 1.42 + 1.3 * cu + wag * 1.9);
    [a.x, a.y] = L(0, 1.2);
    a.nx = nx; a.ny = ny; a.tx = tx; a.ty = ty;
    const l1 = 0.72 * Us * lg, l2 = l1;
    for (const g of a.legs) {
      const p = (((ph + g.off) % TAU) + TAU) % TAU, st = p < 1.2 * PI, sw = st ? 0 : (p - 1.2 * PI) / (0.8 * PI);
      const walk = (st ? lerp(0.5, -0.5, p / (1.2 * PI)) : lerp(-0.5, 0.5, smooth(0, 1, sw))) * mv + (g.near ? 0.07 : -0.07);
      const fxl = walk * (1 - a.lie) - g.jx * 0.3 * a.lie;           // lying: the feet tuck in under the body
      const lift = st ? 0 : 0.34 * Math.sin(PI * sw) * mv;
      const ang = th + dir * (g.jx + fxl) * u, rf = rAt(ang) + (lift + hop) * Us;
      const F = [cx + Math.cos(ang) * rf, cy + Math.sin(ang) * rf], Jt = L(g.jx, 1.14 + (g.front ? -bob * 0.6 : bob));
      const dx = F[0] - Jt[0], dy = F[1] - Jt[1], d = Math.hypot(dx, dy) || 1;
      const dm = Math.min(d, l1 + l2 - 0.01), base = Math.atan2(dy, dx);
      const bend = Math.acos(clamp((l1 * l1 + dm * dm - l2 * l2) / (2 * l1 * dm), -1, 1));
      const k1 = [Jt[0] + Math.cos(base + bend) * l1, Jt[1] + Math.sin(base + bend) * l1];
      const k2 = [Jt[0] + Math.cos(base - bend) * l1, Jt[1] + Math.sin(base - bend) * l1];
      const s1 = (k1[0] - Jt[0]) * tx + (k1[1] - Jt[1]) * ty, s2 = (k2[0] - Jt[0]) * tx + (k2[1] - Jt[1]) * ty;
      g.J = Jt; g.K = (g.front ? s1 < s2 : s1 > s2) ? k1 : k2;           // elbows point back, knees point forward
      g.F = d > l1 + l2 ? [Jt[0] + (dx / d) * (l1 + l2), Jt[1] + (dy / d) * (l1 + l2)] : F;
    }
    // on the line or in the air: the whole pose is carried to where it is, turned and made smaller
    if (a.xf) {
      const f = a.xf, gx = cx + nx * rb, gy = cy + ny * rb, c0 = Math.cos(f.phi), s0 = Math.sin(f.phi);
      const T = (q) => { const dx = (q[0] - gx) * f.k, dy = (q[1] - gy) * f.k; return [f.ax + dx * c0 - dy * s0, f.ay + dx * s0 + dy * c0]; };
      for (const key of Object.keys(J)) J[key] = T(J[key]);
      for (const g of a.legs) { g.J = T(g.J); g.K = T(g.K); g.F = T(g.F); }
      [a.x, a.y] = T([a.x, a.y]);
      const an = th + f.phi;
      a.nx = Math.cos(an); a.ny = Math.sin(an); a.tx = -a.ny * dir; a.ty = a.nx * dir; a.zk = f.k;
    } else a.zk = 1;
  }

  /* ---------- Gaussians Can Subtract: the builders. Origin makes them out of the air; this moon moves them on strings ---------- */

  const MAXB = () => (portrait ? 4 : 6);
  let eggT = 0;
  function jobOpen(j, b) {
    const r = j.ref;
    if (r.who && r.who !== b && builders.includes(r.who)) return false;        // someone else has it
    return j.house ? r.state === 'ruin' || (r.state === 'build' && r.by === 'builder') : r.state === 'down' || (r.state === 'grow' && r.by === 'builder');
  }
  function openJobs() {
    let n = 0;
    for (const h of HOUSES) if (h.state === 'ruin' || (h.state === 'build' && h.by === 'builder')) n++;
    for (const t of TREES) if (t.state === 'down' || (t.state === 'grow' && t.by === 'builder')) n++;
    return n;
  }
  function newBuilder(x, y, th) {
    return { th, dir: rnd() < 0.5 ? 1 : -1, speed: 0, phase: rnd() * TAU, mode: 'idle', ph: 'born', t: 0, fx: x, fy: y, job: null, hop: null,
      x: -1e4, y: -1e4, hx: -1e4, hy: -1e4, headX: -1e4, headY: -1e4, k: 0, wave: 0, turn: 2 + rnd() * 3, spare: 0, sc: 0.88 + rnd() * 0.24 };
  }
  function release(b) {
    for (const h of HOUSES) if (h.who === b) h.who = null;
    for (const t of TREES) if (t.who === b) t.who = null;
  }
  function updateBuilders(dt) {
    const gnd = aGnd > 0.5, org = law.origin && law.origin.bead, gs = law.gaussolve && law.gaussolve.bead;
    const air = !!org && aAir > 0.5 && org.vis > 0.5;
    const canBirth = gnd && air && (!wreck || wreck.ph === 'restore');
    const want = gnd && !(wreck && wreck.ph === 'ruin') ? Math.min(MAXB(), 1 + openJobs()) : 0;
    // Origin makes as many as are needed: one for each thing that breaks, a crowd after a big comet
    eggT -= dt;
    if (canBirth && builders.length + eggs.length < want && eggT <= 0) {
      eggs.push({ t: 0, dur: 1.2 + rnd() * 0.5, x: org.x, y: org.y });
      eggT = wreck ? 0.12 : 0.4;
    }
    // with no atmosphere, Gaussians Can Subtract can still lower one builder of its own
    if (gnd && !air && !builders.length && !eggs.length && gs && gs.vis > 0.5 && !wreck) builders.push(newBuilder(gs.x, gs.y, moonTh(gs)));
    for (let i = eggs.length - 1; i >= 0; i--) {
      const g = eggs[i];
      if (!canBirth) { eggs.splice(i, 1); continue; }
      g.t += dt / g.dur;
      if (g.t >= 1) { eggs.splice(i, 1); builders.push(newBuilder(g.x, g.y, moonTh(org) + (rnd() - 0.5) * 0.5)); org.flash = 1; }
    }
    for (let i = builders.length - 1; i >= 0; i--) {
      const b = builders[i];
      if (!gnd) { b.k = ease(b.k, 0, dt, 4); if (b.k < 0.02) { release(b); builders.splice(i, 1); } continue; }
      if (b.ph === 'born') {                                       // lowered on a string, from Origin down to the ground
        b.t += dt / 1.5; b.k = Math.min(1, b.k + dt / 0.4);
        if (b.t >= 1) { b.ph = 'live'; b.t = 0; landDust(b.th, GND); }
        continue;
      }
      if (b.ph === 'leave') {                                      // nothing left to do: back into the air
        b.t += dt / 1.3; b.k = Math.max(0, 1 - b.t);
        if (b.t >= 1) { release(b); builders.splice(i, 1); }
        continue;
      }
      b.k = ease(b.k, 1, dt, 4);
      b.wave = Math.max(0, b.wave - dt / 1.6);
      if (!b.job && builders.length > Math.max(1, want) && i > 0) { b.spare += dt; if (b.spare > 2.5) { b.ph = 'leave'; b.t = 0; release(b); continue; } }
      else b.spare = 0;
      work(b, i, dt);
    }
  }
  function work(b, i, dt) {
    let v = 0;
    if (b.job && !jobOpen(b.job, b)) { if (b.job.ref.who === b) b.job.ref.who = null; b.job = null; }
    if (!b.job && !(wreck && wreck.ph === 'ruin')) {
      // the nearest broken thing nobody has taken yet
      let bd = 9, best = null;
      for (const h of HOUSES) { const j = { ref: h, th: h.th, house: true }; const d = Math.abs(wrap(h.th - b.th)); if (d < bd && jobOpen(j, b)) { bd = d; best = j; } }
      for (const t of TREES) { const j = { ref: t, th: t.th, house: false }; const d = Math.abs(wrap(t.th - b.th)); if (d < bd && jobOpen(j, b)) { bd = d; best = j; } }
      if (best) { b.job = best; best.ref.who = b; }
    }
    if (b.hop) {
      b.hop.t = Math.min(1, b.hop.t + dt / b.hop.dur);
      b.th = lerp(b.hop.from, b.hop.to, smooth(0, 1, b.hop.t));
      if (b.hop.t >= 1) { b.hop = null; landDust(b.th, GND); }
    } else if (b.job) {
      const j = b.job, side = wrap(b.th - j.th) >= 0 ? 1 : -1, half = j.house ? j.ref.w * 0.5 + 0.75 : 0.95;
      const goal = j.th + side * half * UK, d = wrap(goal - b.th);
      if (Math.abs(d) > 0.45) {                                    // far: he jumps there
        b.dir = d > 0 ? 1 : -1; b.mode = 'go';
        b.hop = reduce ? null : { from: b.th, to: b.th + d, t: 0, dur: 0.55 + 0.32 * Math.abs(d), h: 0.12 + 0.17 * Math.abs(d) };
        if (reduce) b.th = goal;
      } else if (Math.abs(d) > 0.012) { b.dir = d > 0 ? 1 : -1; b.mode = 'go'; v = 0.2 * b.dir * clamp(Math.abs(d) / 0.08 + 0.3, 0, 1); }
      else {
        b.mode = 'work'; b.dir = -side;                            // face the job and get on with it
        const r = j.ref;
        if (j.house) {
          if (r.state === 'ruin') { r.state = 'build'; r.by = 'builder'; r.b = 0; }
          r.b = Math.min(1, r.b + dt / 5.5);
          if (r.b >= 1) { r.state = 'up'; r.by = null; r.who = null; b.job = null; b.mode = 'idle'; }
        } else {
          if (r.state === 'down') { r.state = 'grow'; r.by = 'builder'; r.rg = 0; }
          r.rg = Math.min(1, r.rg + dt / 4.6);
          if (r.rg >= 1) { r.state = 'up'; r.by = null; r.who = null; b.job = null; b.mode = 'idle'; }
        }
      }
    } else {
      b.mode = 'idle';
      b.turn -= dt;
      if (i === 0) {                                               // the one who stays potters about the town
        const home = wrap(TOWN + 0.32 - b.th);
        if (Math.abs(home) > 0.3) { b.dir = home > 0 ? 1 : -1; v = 0.07 * b.dir; }
        else if (!reduce && b.turn < 2.2) v = 0.035 * b.dir;
      } else if (!reduce && b.turn < 1.4) v = 0.03 * b.dir;
      if (b.turn <= 0) { b.turn = 3 + rnd() * 4; b.dir = -b.dir; }
    }
    b.speed = ease(b.speed, v, dt, 8);
    b.th += b.speed * dt;
    b.phase += Math.abs(b.speed) * dt * (TAU / (0.8 * UK));
  }

  /* ---------- the exhaust: VOCs rise off the road and the air carries them to Origin, whose catalyst sends them back clean ---------- */

  let streamK = 0;
  function toMoon(e, th0, r0, t, lane) {
    const da = wrap(e.ang - th0), a = th0 + da * t, f1 = smooth(0, 0.3, t), f2 = smooth(0.5, 1, t);
    const rr = lerp(r0 * S, lane * S, f1), ex = lerp(rr, rx, f2), ey = lerp(rr, ry, f2);
    const ox = e.x - (cx + rx * Math.cos(e.ang)), oy = e.y - (cy + ry * Math.sin(e.ang));
    return [cx + Math.cos(a) * ex + ox * f2, cy + Math.sin(a) * ey + oy * f2];
  }
  function updateVOCs(dt) {
    const org = law.origin ? law.origin.bead : null, open = !!org && aAirV > 0.5 && org.vis > 0.5;
    for (const c of cars) {
      if (c.ph !== 'drive') continue;
      c.emit -= dt * (c.v / 0.2);
      if (c.emit <= 0 && aCar > 0.6 && vocs.length < 90) {
        c.emit = 0.5;
        vocs.push({ th: c.th - c.dir * 1.0 * UK, h: 0.03, vh: 0.035 + rnd() * 0.02, top: 0.06 + rnd() * 0.07, drift: -c.dir * (0.01 + rnd() * 0.02),
          age: 0, ph: 0, t: 0, wait: 0.25 + rnd() * 0.6, rot: rnd() * TAU, spin: (rnd() - 0.5) * 2.4, lane: 1.11 + rnd() * 0.05, x: -1e4, y: -1e4, th0: 0, r0: 0, dur: 3 });
      }
    }
    const drift = windBoost * 0.2 * aAirV;
    let going = 0;
    for (let i = vocs.length - 1; i >= 0; i--) {
      const p = vocs[i];
      p.age += dt; if (!reduce) p.rot += p.spin * dt;
      if (p.ph < 2) {
        const up = p.h >= p.top;
        p.h = Math.min(p.top + (p.ph ? 0.05 : 0), p.h + p.vh * dt * (p.ph ? 0.08 : 1));
        p.th += (p.drift * (up ? 0.25 : 1) * (p.ph ? 0.3 : 1) + drift) * dt;
        if (up) p.wait -= dt;
        if (up && p.wait <= 0) {
          if (open) { p.ph = 2; p.th0 = p.th; p.r0 = rAt(p.th) / S + p.h; p.t = 0; p.dur = 2.4 + 2.2 * Math.abs(wrap(org.ang - p.th)) / PI; }
          else { p.ph = 1; p.wait = 0.3 + rnd() * 1.6; }                 // no air: it hangs over the road as smog
        }
        if (p.age > 90 || (aCar < 0.05 && p.ph === 0)) vocs.splice(i, 1);
      } else {
        going++;
        p.t += dt / p.dur;
        if (p.t >= 1) {
          vocs.splice(i, 1);
          if (org) {
            org.flash = 1; cleaned++;
            const oth = Math.atan2(org.y - cy, org.x - cx);
            for (let k = 0; k < 2; k++) cleanAir.push({ x0: org.x, y0: org.y, th: oth + (rnd() - 0.5) * 0.9, h: 0.06 + rnd() * 0.1, t: 0, life: 2.4 + rnd() * 1.2, k });
          }
        } else if (!open && p.t < 0.3) { p.ph = 1; p.h = Math.min(0.2, p.h); }
      }
    }
    streamK = ease(streamK, clamp(going / 3, 0, 1), dt, 3);
    for (let i = cleanAir.length - 1; i >= 0; i--) { cleanAir[i].t += dt / cleanAir[i].life; if (cleanAir[i].t >= 1) cleanAir.splice(i, 1); }
    for (const e of ring) e.flash = Math.max(0, (e.flash || 0) - dt / 0.7);
  }

  /* ---------- the river inside: the hand stirs it, and the stirring reaches the air outside ---------- */

  function updateGalaxy(dt) {
    const stroking = drag && drag.water && drag.moved;
    // scrolling is a current too: the river runs with the page, and backwards when the page goes up
    Read.speed *= Math.exp(-dt * 5);
    const pull = Math.max(clamp(Math.abs(Read.speed) / 2200, 0, 0.75), Read.pour > 0 && Read.pour < 1 ? 0.9 : Read.gather * 0.6), moving = pull > 0.02;
    curBoost = ease(curBoost, stroking ? clamp(Math.hypot(ptr.vx, ptr.vy) / 1300, 0, 1) : pull, dt, stroking || pull > curBoost ? 4 : moving ? 2 : 0.9);
    flowDir = ease(flowDir, moving && (Read.speed < -40 || Read.place === 'out') ? -1 : 1, dt, moving ? 5 : 1.5);
    if (!reduce) flow += dt * (1 + 7 * curBoost) * flowDir;
    windBoost = ease(windBoost, reduce ? 0 : curBoost, dt, 3);
    galGrown = G ? G.slotOf(T) * 1.03 : 1;
    // the hand leaves a wake on the water
    const on = ptr.x > -1e3 && dist(ptr.x, ptr.y, cx, cy) < S * 0.95;
    stirK = ease(stirK, on && !reduce ? clamp(Math.hypot(ptr.vx, ptr.vy) / 900, 0, 1) : 0, dt, 6);
    if (on) {
      if (wake[0].x < -1e3) for (const w of wake) { w.x = ptr.x; w.y = ptr.y; }
      wake[0].x = ptr.x; wake[0].y = ptr.y;
      for (let i = 1; i < wake.length; i++) { wake[i].x = ease(wake[i].x, wake[i - 1].x, dt, FOLLOW[i]); wake[i].y = ease(wake[i].y, wake[i - 1].y, dt, FOLLOW[i]); }
    }
    for (let i = 0; i < wake.length; i++) wake[i].k = stirK * PUSH[i];
    for (let i = rips.length - 1; i >= 0; i--) { rips[i].age += dt; if (rips[i].age > 3.2) rips.splice(i, 1); }
    // a star and its moon light up together
    let hb = null;
    if (G && hover) {
      if (hover.kind === 'star') hb = hover.ref;
      else if (hover.kind === 'bead' || hover.kind === 'sunb') hb = G.byId[hover.ref.item.id] || null;
      else if (hover.kind === 'comet') hb = G.byId.geofield || null;
      else if (hover.kind === 'core') hb = G.byId.me || null;
    }
    if (hb) galHot = hb;
    galHotK = ease(galHotK, hb ? 1 : 0, dt, 8);
    const sb = !G ? null : selected ? G.byId[selected.item.id] || null : null;
    if (sb) galSel = sb;
    galSelK = ease(galSelK, sb ? 1 : 0, dt, 5);
  }

  /* ---------- Geofield-LoRA: comets. Each one falls in on a curving path, faster and faster, and lands on something ---------- */

  let comT = 3, comN = 0, lastBig = -1e9, meteorT = 4;
  const MAXCOM = () => (portrait ? 2 : 3);
  function targets() {
    const out = [];
    for (const c of cars) if (c.ph === 'drive') out.push({ kind: 'car', ref: c, w: 3, at: () => [c.sx, c.sy], th: () => c.th, name: 'CAR' });
    for (const a of animals) if (grounded(a)) out.push({ kind: 'animal', ref: a, w: 3, at: () => [a.x, a.y], th: () => a.th, name: a.sp.name });
    if (aGnd > 0.5) {
      for (const h of HOUSES) if (h.state === 'up') out.push({ kind: 'house', ref: h, w: 1.6, at: () => [h.sx, h.sy], th: () => h.th, name: 'HOUSE' });
      for (const t of TREES) if (t.state === 'up' && t.g > 0.9) out.push({ kind: 'tree', ref: t, w: 1.3, at: () => [t.sx, t.sy], th: () => t.th, name: 'TREE' });
    }
    if (aCloud > 0.5) for (const c of CLOUDS) if (!c.dead) out.push({ kind: 'cloud', ref: c, w: 0.4, at: () => [c.sx, c.sy], th: () => c.th, name: 'CLOUD' });
    if (aBird > 0.5) for (const b of BIRDS) if (!b.dead) out.push({ kind: 'bird', ref: b, w: 0.4, at: () => [b.sx, b.sy], th: () => b.th, name: 'BIRD' });
    return out;
  }
  const targetAlive = (q) => {
    const r = q.ref;
    switch (q.kind) {
      case 'car': return r.ph === 'drive';
      case 'animal': return grounded(r);
      case 'house': case 'tree': return r.state === 'up';
      default: return !r.dead;
    }
  };
  function chooseTarget(kind) {
    let ts = targets().filter((q) => !comets.some((c) => c.ph !== 'gone' && c.tgt && c.tgt.ref === q.ref));
    if (kind) { const f = ts.filter((q) => q.kind === kind); if (f.length) ts = f; }
    if (!ts.length) return null;
    let r = rnd() * ts.reduce((sum, q) => sum + q.w, 0);
    for (const q of ts) { r -= q.w; if (r <= 0) return q; }
    return ts[ts.length - 1];
  }
  // where a comet comes from: just past the edge of the screen, on its target's side of the sky
  function entry(th, lean) {
    let best = null;
    for (let i = 0; i < 8; i++) {
      let a = th + (lean == null ? (rnd() - 0.5) * 1.6 : lean);
      if (open > 0.5 && Math.sin(a) > 0.2) a = Math.cos(a) >= 0 ? 0.2 : PI - 0.2;   // the name is under the planet then: in from the side
      if (open > 0.5 && !portrait && Math.cos(a) > -0.1) a = -PI / 2 + (rnd() - 0.5) * 0.5;       // and never from the side of the text: from above instead
      const ux = Math.cos(a), uy = Math.sin(a);
      let d = 1e9;
      if (ux > 0.01) d = Math.min(d, (W + 40 - cx) / ux);
      if (ux < -0.01) d = Math.min(d, (-40 - cx) / ux);
      if (uy > 0.01) d = Math.min(d, (H + 40 - cy) / uy);
      if (uy < -0.01) d = Math.min(d, (-40 - cy) / uy);
      const ex = cx + ux * d, ey = cy + uy * d, k = lean == null ? clamp(d / S, 1.9, 4.2) : clamp(d / S * 1.55, 2.6, 12);
      best = [ux * k, uy * k];
      if (portrait || !(ex < headRect.r + 60 && ey < headRect.b + 60)) break;   // not out of the name
    }
    return best;
  }
  function launch(big, kind, sure) {
    const tgt = big ? null : chooseTarget(kind);
    // the big one strikes out of an upper corner, right across the sky; beside the text always out of the left one
    const sg = open > 0.5 || rnd() < 0.5 ? -1 : 1, th = tgt ? tgt.th() : big ? -PI / 2 + sg * (0.15 + rnd() * 0.55) : rnd() * TAU - PI, p0 = reduce ? [1.75, -1.05] : entry(th, big ? -PI / 2 + sg * (0.75 + rnd() * 0.35) - th : null);
    const c = { big, ph: reduce ? 'park' : 'fly', t: 0, dur: big ? 1.5 : 5 + rnd() * 2, p0, bend: null, tgt, th, end: null, rx: p0[0], ry: p0[1], x: -1e4, y: -1e4, vx: 0, vy: 0,
      k: 0.5, shown: 0, fade: reduce ? 1 : 0, held: false, hx: 0, hy: 0, vrx: 0, vry: 0, burn: !big && !sure && aAirV > 0.5 && rnd() < 0.25, hist: [], emit: 0 };
    comets.push(c); comN++;
    if (big) lastBig = clock;
    return c;
  }
  // its path: it swings wide, then falls in at a slant, the way a comet bends round something heavy
  function pathAt(c, u) {
    if (c.tgt && targetAlive(c.tgt)) { const [x, y] = c.tgt.at(); if (x > -1e3) c.end = [(x - cx) / S, (y - cy) / S]; }
    if (!c.end) { const r = rAt(c.th) / S; c.end = [Math.cos(c.th) * r, Math.sin(c.th) * r]; }
    const P0 = c.p0, P3 = c.end, dx = P3[0] - P0[0], dy = P3[1] - P0[1], L = Math.hypot(dx, dy) || 1;
    if (c.big) {                                                   // the big one does not swing round anything: straight at the planet, with hardly a bend
      const b = 0.05 * (c.p0[0] >= P3[0] ? 1 : -1) * 4 * u * (1 - u);
      return [P0[0] + dx * u + dy * b, P0[1] + dy * u - dx * b];
    }
    const mx = (P0[0] + P3[0]) / 2, my = (P0[1] + P3[1]) / 2;
    let nx = -dy / L, ny = dx / L;
    if (c.bend == null) {
      // it swings round the planet, unless that would take it off the screen: then it swings the other way
      const on = (sg) => { const x = cx + (P0[0] + dx * 0.35 + sg * nx * L * 0.14) * S, y = cy + (P0[1] + dy * 0.35 + sg * ny * L * 0.14) * S; return x > 20 && x < W - 20 && y > 20 && y < H - 20; };
      const out = nx * mx + ny * my >= 0 ? 1 : -1;
      c.bend = on(out) || !on(-out) ? out : -out;
    }
    nx *= c.bend; ny *= c.bend;
    // the bends stay over the screen, so the whole fall can be seen
    const keep = (q) => [clamp(q[0], (30 - cx) / S, (W - 30 - cx) / S), clamp(q[1], (30 - cy) / S, (H - 30 - cy) / S)];
    const P1 = keep([P0[0] + dx * 0.35 + nx * L * 0.14, P0[1] + dy * 0.35 + ny * L * 0.14]);
    const om = Math.hypot(P3[0], P3[1]) || 1, ox = P3[0] / om, oy = P3[1] / om;
    const back = Math.atan2(ox * (P0[1] - P3[1]) - oy * (P0[0] - P3[0]), ox * (P0[0] - P3[0]) + oy * (P0[1] - P3[1]));
    const rot = clamp(back * 0.6, -0.95, 0.95), qx = ox * Math.cos(rot) - oy * Math.sin(rot), qy = ox * Math.sin(rot) + oy * Math.cos(rot);
    const P2 = keep([P3[0] + qx * L * 0.32, P3[1] + qy * L * 0.32]), v = 1 - u;
    return [v * v * v * P0[0] + 3 * v * v * u * P1[0] + 3 * v * u * u * P2[0] + u * u * u * P3[0],
      v * v * v * P0[1] + 3 * v * v * u * P1[1] + 3 * v * u * u * P2[1] + u * u * u * P3[1]];
  }
  function impact(c, tgt, th) {
    const big = c.big, p = polar(th, rAt(th));
    c.ph = 'gone'; c.t = 0;
    rings.push({ x: p[0], y: p[1], t: 0, big }); if (big) rings.push({ x: p[0], y: p[1], t: -0.13, big });
    ripple(p[0], p[1], big ? 2 : 1);
    flashK = Math.max(flashK, big ? 1 : 0.14); shakeK = Math.max(shakeK, big ? 1.5 : 0.28);
    // out of the big hole everything flies up, away from the planet
    for (let k = 0; k < (big ? 130 : 20); k++) { const a = big && k % 5 ? th + (rnd() - 0.5) * 2.7 : rnd() * TAU, v = (30 + rnd() * (big ? 420 : 90)) * PZ; sparks.push({ x: p[0], y: p[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.4 + rnd() * (big ? 1.2 : 0.6) }); }
    embers.push({ th, t: 0 });
    if (embers.length > 24) embers.shift();
    if (big) { bigImpact(th); return; }
    if (tgt && targetAlive(tgt)) destroy(tgt);
  }
  function destroy(q) {
    const r = q.ref;
    switch (q.kind) {
      case 'car':
        r.ph = 'dead'; carCause = 'comet'; note('comet hit car ' + r.n);
        shatter(r.th, 0.03, CARC, 'rect', 10, 0.5);
        pulse('i2vfocal+geofield', polar(r.th, rAt(r.th) + U * 1.6), 3);
        break;
      case 'animal':
        r.ph = 'dead'; aniCause = 'comet'; note('comet hit ' + r.kind);
        shatter(r.th, 0.08, BONE, 'line', 8, 0.6); shatter(r.th, 0.08, r.sp.c, 'dot', 16, 0.5);
        pulse('geofield+anigroom', polar(r.th, rAt(r.th) + U * 2.4), 3);
        break;
      case 'house':
        r.state = 'ruin'; r.b = 0; r.by = null; r.who = null; note('comet hit house');
        shatter(r.th, 0.06, mix(GND, PALE, 0.35), 'tri', 14, 0.7);
        break;
      case 'tree':
        r.state = 'down'; r.rg = 0; r.by = null; r.who = null; note('comet hit tree');
        shatter(r.th, 0.2, GND, 'dot', 22, 0.9); shatter(r.th, 0.1, WOOD, 'line', 4, 0.4);
        break;
      case 'cloud': r.dead = true; r.back = 8; break;
      case 'bird': r.dead = true; r.back = 10; shatter(r.th, r.alt, PALE, 'line', 5, 0.5); break;
      default: break;
    }
  }
  // a big one: nothing is left. Then the air grows back from Origin, and a crowd of builders comes down
  function bigImpact(th) {
    note('big comet');
    for (const c of cars) if (c.ph === 'drive' || c.ph === 'drop') { c.ph = 'dead'; shatter(c.th, 0.03, CARC, 'rect', 5, 0.9); }
    for (const a of animals) if (a.ph !== 'dead') { if (grounded(a)) { shatter(a.th, 0.08, BONE, 'line', 4, 0.9); shatter(a.th, 0.08, a.sp.c, 'dot', 6, 0.9); } a.ph = 'dead'; }
    for (const h of HOUSES) { if (h.state !== 'ruin') shatter(h.th, 0.06, mix(GND, PALE, 0.35), 'tri', 7, 1); h.state = 'ruin'; h.b = 0; h.by = null; h.who = null; }
    for (const t of TREES) { if (t.state !== 'down') shatter(t.th, 0.2, GND, 'dot', 7, 1); t.state = 'down'; t.rg = 0; t.by = null; t.who = null; }
    for (const c of CLOUDS) { c.dead = true; c.back = 1e9; }
    for (const b of BIRDS) { b.dead = true; b.back = 1e9; }
    for (const s2 of meadow) s2.burn = 1;
    for (const b of builders) shatter(b.th, 0.05, mix(PALE, GND, 0.3), 'line', 3, 0.9);
    builders.length = 0; eggs.length = 0;
    vocs.length = 0; cleanAir.length = 0;
    for (let k = 0; k < 14; k++) embers.push({ th: th + (k / 14 - 0.5) * TAU * 0.95, t: rnd() * 2 });
    if (embers.length > 24) embers.splice(0, embers.length - 24);
    carCause = null; aniCause = null;
    wreck = { ph: 'ruin', t: 0, th0: th, front: 0 };
  }
  function burnUp(c, th, r) {
    const p = polar(th, r * S);
    for (let k = 0; k < 26; k++) { const a = rnd() * TAU, v = (18 + rnd() * 60) * PZ; sparks.push({ x: p[0], y: p[1], vx: Math.cos(a) * v + c.vx * 0.12, vy: Math.sin(a) * v + c.vy * 0.12, age: 0, life: 0.4 + rnd() * 0.6 }); }
    lastBurn = { th, r }; burnK = 1;
    c.ph = 'gone'; c.t = 0;
  }
  function releaseComet(c, moved) {
    c.held = false;
    if (!moved || c.ph === 'gone') return;
    let vx = ptr.vx / S, vy = ptr.vy / S;
    const m = Math.hypot(vx, vy);
    if (m > 0.7) {                                                 // thrown: it flies on, and the world pulls it in
      if (m > 5) { vx *= 5 / m; vy *= 5 / m; }
      c.ph = 'free'; c.vrx = vx; c.vry = vy; c.t = 0; c.tgt = null; c.burn = false;
    } else {                                                       // let go: it falls in from here
      c.ph = 'fly'; c.p0 = [c.rx, c.ry]; c.t = 0; c.dur = c.big ? 1.3 : 3 + rnd() * 1.5; c.end = null; c.bend = null;
      if (!c.big && (!c.tgt || !targetAlive(c.tgt))) c.tgt = chooseTarget();
      if (c.tgt) c.th = c.tgt.th();
    }
  }
  function updateComets(dt) {
    const on = aCom > 0.5 && !intro;
    if (on) {
      comT -= dt;
      const live = comets.filter((c) => c.ph !== 'gone').length, bigIn = comets.some((c) => c.big && c.ph !== 'gone');
      if (comT <= 0 && !bigIn && !(wreck && wreck.ph === 'ruin') && live < (reduce ? 1 : MAXCOM())) {
        const big = !reduce && comN >= 6 && clock - lastBig > 75 && rnd() < 0.12;
        launch(big, null, false);
        comT = big ? 18 : 2.6 + rnd() * 3.2;
      }
    }
    let rep = null;
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      if (!on && c.ph !== 'gone') { c.ph = 'gone'; c.t = 0; c.held = false; }
      if (c.ph === 'gone') {
        c.t += dt; c.fade = Math.max(0, c.fade - dt / 0.25);
        if (c.t > (c.big ? 2.1 : 1.5)) { comets.splice(i, 1); continue; }
      } else if (c.held) { c.rx = (c.hx - cx) / S; c.ry = (c.hy - cy) / S; c.fade = 1; }
      else if (c.ph === 'park') c.fade = 1;
      else if (c.ph === 'fly') {
        c.fade = Math.min(1, c.fade + dt / (c.big ? 0.12 : 0.8));
        c.t = Math.min(1, c.t + dt / c.dur);
        [c.rx, c.ry] = pathAt(c, c.big ? c.t * (0.6 + 0.4 * c.t * c.t) : Math.pow(c.t, 1.45));      // faster and faster as it falls in; the big one is at full speed when it comes into sight
        if (c.big) { const e = smooth(0.35, 1, c.t); shakeK = Math.max(shakeK, 0.52 * e * e); }        // the ground feels it coming
        const r = Math.hypot(c.rx, c.ry), th = Math.atan2(c.ry, c.rx);
        if (c.burn && r < rAt(th) / S + 0.17) burnUp(c, th, r);
        else if (c.t >= 1) impact(c, c.tgt, th);
      } else if (c.ph === 'free') {
        const r = Math.hypot(c.rx, c.ry) || 1;
        c.vrx -= (c.rx / r) * (1.1 / (r * r)) * dt; c.vry -= (c.ry / r) * (1.1 / (r * r)) * dt;
        c.rx += c.vrx * dt; c.ry += c.vry * dt; c.t += dt;
        const th = Math.atan2(c.ry, c.rx), r2 = Math.hypot(c.rx, c.ry), sx = cx + c.rx * S, sy = cy + c.ry * S;
        if (r2 < rAt(th) / S + 0.03) {
          // it hits whatever is there
          let best = null, bd = 0.25;
          for (const q of targets()) { const d = Math.abs(wrap(q.th() - th)); if (d < bd) { best = q; bd = d; } }
          impact(c, best, th);
        } else if (sx < -160 || sx > W + 160 || sy < -160 || sy > H + 160 || c.t > 14) { c.ph = 'gone'; c.t = 0; }
      }
      if (c.ph !== 'gone') c.k = (c.held || c.ph === 'free' || c.ph === 'park' ? 1 : 0.65 + 0.35 * smooth(0, 0.85, c.t)) * (c.big ? (c.ph === 'fly' ? 1.3 + 2 * c.t * c.t : 2) : 1);      // the big one grows as it comes
      c.shown = (cometB ? cometB.vis : 1) * aCom * c.fade;
      if (c.ph !== 'gone') {
        const ox = cx + c.rx * S, oy = cy + c.ry * S;
        if (c.x > -1e3) {
          const vx = (ox - c.x) / Math.max(dt, 1e-3), vy = (oy - c.y) / Math.max(dt, 1e-3);
          if (Math.hypot(vx, vy) < 6000) { c.vx = ease(c.vx, vx, dt, 8); c.vy = ease(c.vy, vy, dt, 8); }
        }
        c.x = ox; c.y = oy;
        if (!reduce) c.hist.push({ rx: c.rx, ry: c.ry, t: clock });
        // dust thrown off the head: it drifts slowly, a little away from the sun
        if (c.shown > 0.05 && !reduce) {
          c.emit += dt * (c.big ? 260 : 30);
          let ax = 0, ay = 0;
          if (aSun > 0.01) { ax = c.x - sunX; ay = c.y - sunY; const am = Math.hypot(ax, ay) || 1; ax /= am; ay /= am; }
          while (c.emit >= 1 && tailP.length < 300) {
            c.emit -= 1;
            const a0 = rnd() * TAU, sp = (5 + rnd() * 14) * PZ * (c.big ? 4 : 1);
            tailP.push({ x: c.x + (rnd() - 0.5) * (c.big ? 9 : 4) * c.k, y: c.y + (rnd() - 0.5) * (c.big ? 9 : 4) * c.k, vx: -c.vx * 0.05 + Math.cos(a0) * sp + ax * 16 * PZ * aSun, vy: -c.vy * 0.05 + Math.sin(a0) * sp + ay * 16 * PZ * aSun,
              age: 0, life: c.big ? 0.4 + rnd() * 0.9 : 1 + rnd() * 1.4, s: (0.6 + rnd() * 1.2) * Math.sqrt(c.k), big: c.big });
          }
          c.emit = Math.min(c.emit, 1);
        }
        if (c.shown > 0.05 && (!rep || c.shown > rep.shown || (c.big && !rep.big))) rep = c;
      }
      const life = c.big ? 0.85 : 1.4;
      while (c.hist.length && clock - c.hist[0].t > life) c.hist.shift();
      if (c.hist.length > 200) c.hist.splice(0, c.hist.length - 200);
    }
    if (cometB) { cometB.rep = rep; if (rep) { cometB.x = rep.x; cometB.y = rep.y; cometB.ang = Math.atan2(rep.y - cy, rep.x - cx); } }
    for (let i = tailP.length - 1; i >= 0; i--) {
      const p = tailP[i];
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const f = Math.exp(-dt * 0.9); p.vx *= f; p.vy *= f;
      if (p.age > p.life) tailP.splice(i, 1);
    }
    // meteors: streaks across the sky
    if (!reduce && aCom > 0.5) {
      meteorT -= dt;
      if (meteorT <= 0) {
        meteorT = 3 + rnd() * 4;
        const sg = rnd() < 0.5 ? 1 : -1;
        meteors.push({ x: W * (0.15 + rnd() * 0.7), y: H * (0.05 + rnd() * 0.3), vx: sg * (480 + rnd() * 260), vy: 150 + rnd() * 120, age: 0, life: 0.9 });
      }
    }
    for (let i = meteors.length - 1; i >= 0; i--) { const m = meteors[i]; m.age += dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.age > m.life) meteors.splice(i, 1); }
    for (let i = sparks.length - 1; i >= 0; i--) { const q = sparks[i]; q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= Math.exp(-dt * 1.5); q.vy *= Math.exp(-dt * 1.5); if (q.age > q.life) sparks.splice(i, 1); }
    for (let i = embers.length - 1; i >= 0; i--) { embers[i].t += dt; if (embers[i].t > 9) embers.splice(i, 1); }
    for (let i = rings.length - 1; i >= 0; i--) { rings[i].t += dt / (rings[i].big ? 1.8 : 0.9); if (rings[i].t >= 1) rings.splice(i, 1); }
    burnK = Math.max(0, burnK - dt / 7);
  }

  /* ---------- after a big comet: the air grows back from Origin, and Origin makes a crowd of builders out of it ---------- */

  function updateWreck(dt) {
    if (!wreck) { airK = ease(airK, 1, dt, 1); return; }
    wreck.t += dt;
    if (wreck.ph === 'ruin') {
      airK = ease(airK, 0, dt, 3);
      if (wreck.t > 2.4) {
        const org = law.origin && law.origin.bead;
        if (org && aAir > 0.5 && org.vis > 0.5) {
          wreck.ph = 'restore'; wreck.t = 0; wreck.front = 0; wreck.th0 = moonTh(org); org.flash = 1;
        } else {
          // without the atmosphere nothing grows back on its own
          wreck = null;
          for (const c of CLOUDS) c.back = 6;
          for (const b of BIRDS) b.back = 8;
          for (const s2 of meadow) s2.burn = 0.6;
        }
      }
      return;
    }
    wreck.front = Math.min(PI + 0.06, wreck.front + dt * (PI / 6.5));
    airK = Math.max(airK, smooth(0, PI, wreck.front));
    // the builders put back the houses and the trees; with no Gaussians Can Subtract to move them, the air grows those back too
    if (aGnd < 0.5) {
      for (const t of TREES) if (t.state === 'down' && restored(t.th)) { t.state = 'grow'; t.by = 'air'; t.rg = 0; }
      for (const h of HOUSES) if (h.state === 'ruin' && restored(h.th)) { h.state = 'build'; h.by = 'air'; h.b = 0; }
    }
    for (const c of CLOUDS) if (c.dead && restored(c.th)) c.dead = false;
    for (const b of BIRDS) if (b.dead && restored(b.th)) b.dead = false;
    for (const s2 of meadow) if (s2.burn > 0 && restored(s2.th)) s2.burn = Math.max(0, s2.burn - dt / 1.4);
    if (wreck.front > PI + 0.05 && wreck.t > 9) {
      wreck = null; carT = 0.6; aniT = 1;
      for (const s2 of meadow) s2.burn = 0;
    }
  }

  function updateTrees(dt) {
    for (const t of TREES) {
      t.g = smooth(t.at, t.at + 0.5, aGndLin);
      if (t.state === 'grow' && t.by === 'air') { t.rg = Math.min(1, t.rg + dt / 1.7); if (t.rg >= 1) { t.state = 'up'; t.by = null; } }
      t.kv += (-t.kick * 26 - t.kv * 2.6) * dt; t.kick += t.kv * dt;
      t.sw = aRig * (aAirV * wind(t.th) * 0.2 + t.kick * 0.25) + (1 - aRig) * t.kick * 0.04;
    }
    for (const h of HOUSES) {
      h.lamp = Math.max(0, h.lamp - dt / 6);
      if (h.state === 'build' && h.by === 'air') { h.b = Math.min(1, h.b + dt / 1.9); if (h.b >= 1) { h.state = 'up'; h.by = null; } }
    }
  }

  function updateSky(dt) {
    // clouds drift with the wind; a clicked cloud rains; one a comet went through gathers again
    for (const c of CLOUDS) {
      if (c.dead && !wreck) { c.back -= dt; if (c.back <= 0) c.dead = false; }
      c.k = ease(c.k, c.dead ? 0 : 1, dt, c.dead ? 3 : 0.7);
      if (!reduce) c.th += (c.sp * (0.5 + 0.8 * wind(c.th)) + windBoost * 0.18 * aAirV) * dt;
      if (c.rain > 0) {
        c.rain -= dt;
        if (aCloud > 0.5 && c.k > 0.5) {
          c.drip += dt * 46;
          while (c.drip >= 1) { c.drip -= 1; drops.push({ th: c.th + (rnd() - 0.5) * c.wd * 1.5 * UK, r: rAt(c.th) / S + c.alt - 0.01, v: 0.25 + rnd() * 0.2 }); }
        }
      }
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.v += dt * 1.6; d.r -= d.v * dt;
      if (d.r <= rAt(d.th) / S) {
        for (const s of meadow) if (Math.abs(wrap(s.th - d.th)) < 0.035) s.wet = Math.min(1, s.wet + 0.1);   // rain makes the meadow grow
        drops.splice(i, 1);
      }
    }
    // birds: wings need bones, flight needs air
    for (const b of BIRDS) {
      if (b.dead && !wreck) { b.back -= dt; if (b.back <= 0) b.dead = false; }
      b.k = ease(b.k, b.dead ? 0 : 1, dt, b.dead ? 5 : 0.8);
      b.burst = Math.max(0, b.burst - dt / 2.2);
      if (!reduce) { b.th += (b.sp * (1 + b.burst * 1.6) + windBoost * 0.12 * aAirV) * dt; b.ph += b.fr * TAU * dt * (1 + b.burst * 0.8 + windBoost * 0.5); }
    }
    if (!reduce) for (const m of motes) m.th += (m.sp + windBoost * 0.28 * aAirV) * dt;
  }

  function updateDebris(dt) {
    for (let i = debris.length - 1; i >= 0; i--) {
      const p = debris[i];
      p.age += dt;
      if (p.age > p.life) { debris.splice(i, 1); continue; }
      p.vh -= 1.6 * dt; p.h += p.vh * dt; p.th += p.vth * dt; p.rot += p.vr * dt;
      if (p.h <= 0) { p.h = 0; p.vh = -p.vh * 0.25; p.vth *= 0.4; p.vr *= 0.5; if (Math.abs(p.vh) < 0.03) p.vh = 0; }
    }
  }

  function updateMeadow(dt) {
    if (aFur < 0.01 || aGnd < 0.01) return;
    const reach = 36 * PZ, fall = Math.exp(-dt / 3.5);
    for (const s of meadow) {
      let target = s.track;
      if (!reduce) target += aAirV * ((0.11 * Math.sin(clock * 0.9 + s.th * 4 + s.ph * 0.3) + 0.05 * Math.sin(clock * 2.3 + s.th * 9)) * (1 + 1.4 * windBoost) - windBoost * 0.5);
      const rr = rAt(s.th) + s.len * S * 0.5, pd = dist(ptr.x, ptr.y, cx + Math.cos(s.th) * rr, cy + Math.sin(s.th) * rr);
      if (pd < reach) target += clamp((-ptr.vx * Math.sin(s.th) + ptr.vy * Math.cos(s.th)) * 0.0045, -1.25, 1.25) * (1 - pd / reach);
      for (const a of animals) {
        if (!grounded(a)) continue;
        const d = wrap(s.th - a.th) * S, rr2 = U * 1.5 * a.sp.sc;
        if (Math.abs(d) < rr2) target += (d > 0 ? 1 : -1) * 0.5 * (1 - Math.abs(d) / rr2);
      }
      for (const c of cars) { if (c.ph !== 'drive') continue; const d = wrap(s.th - c.th) * S; if (Math.abs(d) < U * 1.05) s.track = c.dir * 0.62; }   // the cars leave tracks
      s.track *= fall;
      s.wet = Math.max(0, s.wet - dt / 30);
      s.v += ((target - s.b) * 70 - s.v * 9) * dt;
      s.b += s.v * dt;
    }
  }

  function castAll() {
    shadows = [];
    for (const a of animals) a.sh = !grounded(a) ? null : cast(a.th, U * 1.9 * a.sp.sc * (1 - 0.6 * a.lie), UK * a.sp.sc, 0.74 * a.k * Math.max(a.rigP * aRig, a.furP * aFur));
    for (const c of cars) if (c.ph === 'drive') cast(c.th, U * 0.9, 0.9 * UK, 0.6 * aCar);
    for (const b of BEACONS) cast(b.th, U * 1.5, 0.03, 0.4 * aCar);
    for (const t of TREES) if (t.state !== 'down') cast(t.th, U * t.h * 0.75 * t.g, 0.45 * UK, 0.5 * t.g * aGnd * (t.state === 'grow' ? t.rg : 1));
    for (const h of HOUSES) if (h.state === 'up') cast(h.th, U * (h.h + h.roof * 0.5), h.w * 0.5 * UK, 0.55 * aGnd);
    for (const c of CLOUDS) cast(c.th, c.alt * S, c.wd * 0.75 * UK, 0.26 * aCloud * c.k);
    for (const b of builders) if (b.ph === 'live' && b.k > 0.1 && !b.hop) cast(b.th, U * 1.2 * b.sc, 0.2 * UK, 0.4 * b.k);
  }

  function updateCrossings(dt) {
    const put = (key, live, p) => { const c = X[key]; if (!c) return; c.want = p ? live : 0; if (p) { c.x = p[0]; c.y = p[1]; } };
    const ev = (key) => { const c = X[key]; if (!c) return; const on = clock < c.evUntil; c.want = on ? 1 : 0; if (on) { c.x = c.evX; c.y = c.evY; } };
    put('origin+loftgs', aAirV * aSun, polar(sunAng, S * 1.13));
    const org = law.origin && law.origin.bead, car0 = cars.find((c) => c.ph === 'drive');
    if (org && car0) { const th0 = car0.th - car0.dir * 0.3; put('origin+i2vfocal', aAirV * aCar * streamK * org.vis, toMoon(org, th0, rAt(th0) / S + 0.1, 0.42, 1.14)); } else put('origin+i2vfocal', 0, null);
    put('origin+geofield', aAirV * aCom * smooth(0, 0.3, burnK), lastBurn ? polar(lastBurn.th, lastBurn.r * S) : null);
    put('origin+anigroom', aAirV * aFur * aGnd * (wreck ? 0 : 1) * (reduce ? 0.6 : 0.55 + 0.45 * Math.sin(clock * 0.9)), polar(BREEZE_TH, rAt(BREEZE_TH) + U * 1.2));
    const gb = builders.find((b) => b.ph === 'born' && b.headX > -1e3);
    put('origin+gaussolve', gb || eggs.length ? aAir * aGnd : 0, gb ? [gb.headX, gb.headY] : eggs.length ? [eggs[0].x, eggs[0].y - 14] : null);
    const t3 = TREES[3];
    put('origin+evorig', aAirV * aRig * t3.g * (t3.state === 'up' ? 1 : 0), t3.top);
    let nb = 0, nc = null;
    for (const c of cars) if (c.ph === 'drive') { const n = night(c.th); if (n > nb) { nb = n; nc = c; } }
    put('i2vfocal+loftgs', aCar * aSun * nb, nc ? polar(nc.th + nc.dir * 2.6 * UK, rAt(nc.th + nc.dir * 2.6 * UK) + U * 0.55) : null);
    let wc = null;
    for (const c of cars) if (c.ph === 'drive' && (!wc || c.warn > wc.warn)) wc = c;
    put('i2vfocal+evorig', wc ? aCar * aRig * wc.warn : 0, wc && wc.eye ? [wc.eye.hx, wc.eye.hy] : null);
    ev('i2vfocal+anigroom'); ev('i2vfocal+geofield'); ev('geofield+anigroom');
    const rc = cometB && cometB.rep, th0 = rc && rc.hist.length > 12 ? tailPoint(rc, rc.hist[rc.hist.length - 12]) : null;
    put('geofield+loftgs', rc && th0 && rc.ph === 'fly' ? aSun * rc.shown : 0, th0);
    const wb = builders.find((b) => b.mode === 'work' && b.job), bj = wb ? wb.job.ref : null;
    put('geofield+gaussolve', bj ? aGnd * wb.k : 0, bj ? [bj.sx, bj.sy] : null);
    put('gaussolve+loftgs', aGnd * aSun, polar(sunAng - PI / 2, rAt(sunAng - PI / 2) - U * 1.0));
    put('gaussolve+anigroom', aGnd * aFur * (wreck ? 0 : 1), polar(MEADOW_TH, rAt(MEADOW_TH) + U * 0.5));
    const sa = animals.find((a) => a.ph === 'live' && a.sh);
    put('loftgs+evorig', sa ? aSun * aRig : 0, sa ? polar(sa.sh.mid, rAt(sa.sh.mid) + U * 0.3) : null);
    const la = animals.find((a) => a.ph === 'rig' || a.ph === 'grig') || animals.find((a) => a.ph === 'belt' || a.ph === 'make');
    put('evorig+anigroom', la ? aRig * aFur : 0, la ? [la.x + la.nx * U * 1.4 * la.zk, la.y + la.ny * U * 1.4 * la.zk] : null);
    for (const c of CROSSINGS) {
      c.live = reduce ? c.want : ease(c.live, c.want, dt, 5);
      const show = c.live > 0.1 ? 1 : 0;
      c.shown = reduce ? show : clamp(c.shown + (show ? dt / 0.35 : -dt / 0.25), 0, 1);
    }
  }


  /* ---------- drawing ---------- */

  const dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); };

  /* Small dots and strands are not drawn one by one: those that share a colour and a strength are collected into one path.
     Measured with the drawing on the graphics card included, that is about twice as fast as single arcs and six times as fast as sprites.
     inkOf(colour), then put(ink, strength, x, y, r) for each dot, then drawDots(). */
  const inks = new Map(), dots = [];
  function inkOf(c) {
    const key = ((c[0] >> 2) << 12) | ((c[1] >> 2) << 6) | (c[2] >> 2);
    let n = inks.get(key);
    if (!n) { if (inks.size > 600) inks.clear(); inks.set(key, n = { c, by: [] }); }
    return n;
  }
  function put(ink, a, x, y, r) {
    if (a < 0.008) return;
    const q = a >= 1 ? 32 : Math.max(1, Math.round(a * 32));
    const b = ink.by[q] || (ink.by[q] = { n: 0, p: [], css: rgba(ink.c, q / 32) });
    if (!b.n) dots.push(b);
    const p = b.p; let n = b.n;
    p[n++] = x; p[n++] = y; p[n++] = r > 0.1 ? r : 0.1; b.n = n;
  }
  function drawDots() {
    for (const b of dots) {
      const p = b.p;
      ctx.fillStyle = b.css; ctx.beginPath();
      for (let i = 0; i < b.n; i += 3) { ctx.moveTo(p[i] + p[i + 2], p[i + 1]); ctx.arc(p[i], p[i + 1], p[i + 2], 0, TAU); }
      ctx.fill();
      b.n = 0;
    }
    dots.length = 0;
  }
  // strands (grass, fur): packOf(key, colour maker), strand(pack, curve) for each, then drawPacks()
  const packs = new Map(), used = [];
  function packOf(key, css) {
    let b = packs.get(key);
    if (!b) packs.set(key, b = { n: 0, p: [], css: '' });
    if (!b.n) { b.css = css(); used.push(b); }
    return b;
  }
  function strand(b, x0, y0, x1, y1, x2, y2) { const p = b.p; let n = b.n; p[n++] = x0; p[n++] = y0; p[n++] = x1; p[n++] = y1; p[n++] = x2; p[n++] = y2; b.n = n; }
  function drawPacks() {
    for (const b of used) {
      const p = b.p;
      ctx.strokeStyle = b.css; ctx.beginPath();
      for (let i = 0; i < b.n; i += 6) { ctx.moveTo(p[i], p[i + 1]); ctx.quadraticCurveTo(p[i + 2], p[i + 3], p[i + 4], p[i + 5]); }
      ctx.stroke();
      b.n = 0;
    }
    used.length = 0;
  }
  // what is being read: a quiet ring in its own colour
  function halo(x, y, r, c) { ctx.strokeStyle = rgba(c, 0.75); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
  function brackets(x, y, s, a) {
    const g = 4;
    ctx.strokeStyle = rgba(PALE, a); ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [mx, my] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.moveTo(x + mx * s, y + my * (s - g)); ctx.lineTo(x + mx * s, y + my * s); ctx.lineTo(x + mx * (s - g), y + my * s);
    }
    ctx.stroke();
  }
  function box2(x, y, w, h) {
    ctx.fillStyle = 'rgba(9,11,14,0.9)'; ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 8); else ctx.rect(x, y, w, h);
    ctx.fill(); ctx.stroke();
  }
  // local frame on the ground: x along the direction of travel, y up
  function onGround(th, dir, fn, tilt = true) {
    const r = rAt(th), a = tilt ? th - aGnd * hillD(th) : th, nx = Math.cos(a), ny = Math.sin(a);
    ctx.save();
    ctx.transform(-ny * dir, nx * dir, nx, ny, cx + Math.cos(th) * r, cy + Math.sin(th) * r);
    fn();
    ctx.restore();
  }
  // the same frame, as a point on the screen (untilted)
  const local = (th, x, y) => { const r = rAt(th), nx = Math.cos(th), ny = Math.sin(th); return [cx + nx * (r + y) - ny * x, cy + ny * (r + y) + nx * x]; };
  const focus = () => (hover && hover.kind === 'cross' ? hover.ref : pin && clock < pin.until ? pin.ref : null);
  const hotBead = () => (!hover ? null : hover.kind === 'comet' ? cometB : hover.kind === 'bead' || hover.kind === 'sunb' ? hover.ref
    : hover.kind === 'star' ? bodies.find((q) => q.item.id === hover.ref.id) || null : null);
  function wrapText(text, maxW) {
    const words = text.split(' '), lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  let skyFall = 0;
  function drawSky() {
    // on the first screen the sky is drawn into the well, slowly and turning; at the click it closes in, and flies out again while the river pours; beside the text it only drifts. drift.js adds the many small stars
    const r2 = S * S, x0 = bx, y0 = by, near = 0.45 * Read.gather, ax = Math.max(W, H * 0.7) * 0.72, ay = H * 0.72;
    ctx.fillStyle = 'rgb(235,233,228)';
    for (const s of stars) {
      const q = s.x + (skyFall - 0.3 * Read.open) * (0.7 + 0.6 * s.y), u = q - Math.floor(q), r = (1 - u) * (1 - near * (0.7 + 0.5 * s.y)), th = s.y * TAU * 7 + 1.3 * Math.log(1.02 / (r + 0.02)), x = x0 + Math.cos(th) * ax * r, y = y0 + Math.sin(th) * ay * r;
      if (x < 0 || y < 0 || x > W || y > H || (x - cx) * (x - cx) + (y - cy) * (y - cy) < r2) continue;      // the planet is in front of them
      const tw = (reduce ? 1 : 0.62 + 0.38 * Math.sin(clock * s.f + s.ph)) * Math.min(1, u * 12);
      ctx.globalAlpha = s.o * tw; ctx.fillRect(x, y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    for (const m of meteors) {
      const a = Math.sin(PI * clamp(m.age / m.life, 0, 1)), ex = m.x - m.vx * 0.13, ey = m.y - m.vy * 0.13;
      const g = ctx.createLinearGradient(m.x, m.y, ex, ey);
      g.addColorStop(0, rgba(mix(COMC, PALE, 0.55), 0.85 * a)); g.addColorStop(1, rgba(COMC, 0));
      ctx.strokeStyle = g; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(ex, ey); ctx.stroke();
    }
  }

  function drawRing() {
    const a = 0.085 * appear;
    ctx.lineWidth = 1; ctx.strokeStyle = rgba(PALE, a);
    for (const [a0, a1] of arcs) {
      const f = Math.min(0.24, 70 / Math.max(rx, ry)), n = 7;     // the ends fade away instead of stopping in mid-air
      ctx.strokeStyle = rgba(PALE, a); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, a0, a1); ctx.stroke();
      for (let k = 0; k < n; k++) {
        ctx.strokeStyle = rgba(PALE, a * (1 - (k + 0.5) / n));
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, a1 + f * k / n, a1 + f * (k + 1) / n); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, a0 - f * (k + 1) / n, a0 - f * k / n); ctx.stroke();
      }
    }
    ctx.strokeStyle = rgba(PALE, a * 1.7); ctx.beginPath();
    for (const q of slots) {
      const ux = Math.cos(q.ang), uy = Math.sin(q.ang), x0 = cx + ux * rx, y0 = cy + uy * ry;
      ctx.moveTo(x0 - ux * 4, y0 - uy * 4); ctx.lineTo(x0 + ux * 4, y0 + uy * 4);
    }
    ctx.stroke();
    // open slots: room for the papers still to come
    ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
    for (const k of OPEN_SLOTS) {
      const q = slots[k];
      ctx.strokeStyle = rgba(PALE, (k === OPEN_SLOTS[0] ? 0.42 : 0.26) * appear);
      ctx.beginPath(); ctx.arc(q.x, q.y, 5.5, 0, TAU); ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // LoFT-GS: the sun everything is lit by
  function drawSun() {
    if (aSun < 0.01) return;
    const over = (hover && hover.kind === 'sunb') || (drag && drag.sun), hot = over || selected === sunB, z = PZ, k = aSun;
    const gr = (hot ? 92 : 80) * z * k;
    let g = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, gr);
    g.addColorStop(0, rgba(mix(SUNC, PALE, 0.5), 0.85 * k)); g.addColorStop(0.16, rgba(SUNC, 0.3 * k)); g.addColorStop(0.45, rgba(SUNC, 0.08 * k)); g.addColorStop(1, rgba(SUNC, 0));
    ctx.fillStyle = g; dot(sunX, sunY, gr);
    ctx.strokeStyle = rgba(SUNC, 0.5 * k); ctx.lineWidth = 1; ctx.beginPath();
    const rot = reduce ? 0 : clock * 0.15;
    for (let i = 0; i < 16; i++) {
      const a = rot + (i * TAU) / 16, r0 = 12 * z, r1 = (i % 2 ? 17 : 25) * z;
      ctx.moveTo(sunX + Math.cos(a) * r0, sunY + Math.sin(a) * r0); ctx.lineTo(sunX + Math.cos(a) * r1, sunY + Math.sin(a) * r1);
    }
    ctx.stroke();
    ctx.fillStyle = rgba(mix(SUNC, PALE, 0.72), k); dot(sunX, sunY, 8.5 * z * k);
    if (sunB && sunB.ping < 1) { const u = 1 - Math.pow(1 - sunB.ping, 2); ctx.strokeStyle = rgba(SUNC, (1 - sunB.ping) * 0.8); ctx.beginPath(); ctx.arc(sunX, sunY, 10 + u * 44, 0, TAU); ctx.stroke(); }
    if (over) brackets(sunX, sunY, 28 * z, 0.9); else if (hot) halo(sunX, sunY, 30 * z, SUNC);
  }
  let sunNameK = 0, sunNameAt = null;
  function drawSunName() {
    const hot = (hover && hover.kind === 'sunb') || (drag && drag.sun), isOff = off.has('loftgs'), nk = hot && !narrow ? 1 : nameK;
    if (!sunB || sunB.vis < 1 || aSun < 0.3 || nk < 0.02) return;
    ctx.globalAlpha = nk;
    const name = sunB.item.name, tag = isOff ? 'OFF' : 'SUN';
    ctx.font = portrait ? F_MINOR : F_NAME; const w = Math.max(ctx.measureText(name).width, portrait ? 0 : 90) + 8;
    // the moons' names and the open slot's: the sun's name goes where it touches none of them
    const busy = [];
    ctx.font = F_NAME;
    for (const e of ring) {
      if (e.vis < 1) continue;
      if (portrait) { busy.push([e.lx - e.lw / 2 - 4, e.ly - 10, e.lx + e.lw / 2 + 4, e.ly + 10]); continue; }
      const left = Math.cos(e.ang) < 0, size = (e.major ? 6.4 : 3.8) * PZ, ew = ctx.measureText(e.item.name).width + 10, x0 = e.x + (left ? -(size + 12) : size + 12);
      busy.push(left ? [x0 - ew, e.y - 17, x0, e.y + 17] : [x0, e.y - 17, x0 + ew, e.y + 17]);
    }
    const fits = (r) => r[0] > 6 && r[2] < Math.min(W, roomR) - 6 && r[1] > (portrait ? headerBottom : 6) && r[3] < H - 6 && !busy.some((b) => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1])
      && !(portrait && Math.hypot(clamp(cx, r[0], r[2]) - cx, clamp(cy, r[1], r[3]) - cy) < S * 1.16);      // on a phone not over the planet's rim either
    const d0 = 30 * PZ, yy = clamp(sunY, 20, H - 20), xc = clamp(sunX, w / 2 + 8, Math.min(W, roomR) - w / 2 - 8);
    const opts = [
      { al: 'left', x: sunX + d0, y: yy, r: [sunX + d0, yy - 16, sunX + d0 + w, yy + 16] },
      { al: 'right', x: sunX - d0, y: yy, r: [sunX - d0 - w, yy - 16, sunX - d0, yy + 16] },
      { al: 'center', x: xc, y: sunY + d0 + 14, r: [xc - w / 2, sunY + d0, xc + w / 2, sunY + d0 + 30] },
      { al: 'center', x: xc, y: sunY - d0 - 14, r: [xc - w / 2, sunY - d0 - 30, xc + w / 2, sunY - d0] },
    ];
    if (sunX < cx) opts.unshift(opts.splice(1, 1)[0]);
    let pick0 = opts.find((o) => fits(o.r));
    if (portrait) {                                                // on a phone it is often close to the planet: then its name waits until there is room
      const right = sunX > cx, ex = right ? W - 16 : 16;
      if (!pick0) pick0 = [-1, 1].map((s) => ({ al: right ? 'right' : 'left', x: ex, y: sunY + s * (d0 + 10), r: [right ? ex - w : ex, sunY + s * (d0 + 10) - 10, right ? ex : ex + w, sunY + s * (d0 + 10) + 10] })).find((o) => fits(o.r));
      sunNameK = ease(sunNameK, pick0 ? 1 : 0, 1 / 60, 5);
      if (pick0) sunNameAt = { al: pick0.al, x: pick0.x - sunX, y: pick0.y - sunY, r: pick0.r };
      if (sunNameK < 0.02 || !sunNameAt) { ctx.globalAlpha = 1; return; }
      if (!pick0) pick0 = { ...sunNameAt, x: sunNameAt.x + sunX, y: sunNameAt.y + sunY };
      ctx.globalAlpha = nk * sunNameK;
    }
    if (!pick0) pick0 = opts.find((o) => o.r[0] > 6 && o.r[2] < W - 6) || opts[0];
    sunLab = pick0.r;
    const x = pick0.x, y = pick0.y;
    ctx.textAlign = pick0.al; ctx.textBaseline = 'middle';
    if (portrait) { ctx.font = F_MINOR; ctx.fillStyle = `rgba(235,233,228,${(isOff ? 0.4 : hot ? 1 : 0.8) * aSun})`; ctx.fillText(name, x, y); ctx.globalAlpha = 1; return; }
    ctx.font = F_NAME; ctx.fillStyle = `rgba(235,233,228,${(hot ? 1 : 0.86) * aSun})`; ctx.fillText(name, x, y - (hot || isOff ? 7 : 0));
    if (hot || isOff) { ctx.font = F_MONO; spaced(0.6); ctx.fillStyle = isOff ? `rgba(141,145,152,${0.86 * aSun})` : rgba(SUNC, 1); ctx.fillText(tag, x, y + 9); spaced(0); }
    ctx.globalAlpha = 1;
  }

  // the ground hardly changes from one frame to the next, so it is kept as a picture; it is painted again when it moves, and otherwise
  // often enough for the shadows on it to glide
  function drawPlanet() {
    const moved = Math.abs(cx - land.cx) + Math.abs(cy - land.cy) + Math.abs(S - land.S) > 0.03;
    const k = S / land.S, going = open > 0 && open < 1 && k > 0.86 && k < 1.16;
    if ((moved && !going) || frameN - land.at >= (going ? 5 : Q.land)) {
      const R = S * 1.24, x0 = Math.max(0, Math.floor((cx - R) * DPR)), y0 = Math.max(0, Math.floor((cy - R) * DPR));
      const w = Math.max(1, Math.min(canvas.width, Math.ceil((cx + R) * DPR)) - x0), h = Math.max(1, Math.min(canvas.height, Math.ceil((cy + R) * DPR)) - y0);
      if (land.cv.width < w || land.cv.height < h || land.cv.width > w * 1.6 + 64) { land.cv.width = w; land.cv.height = h; }
      ctx = land.c2;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, land.cv.width, land.cv.height);
      ctx.setTransform(DPR, 0, 0, DPR, -x0, -y0);
      paintLand();
      ctx = main;
      Object.assign(land, { at: frameN, cx, cy, S, x: x0, y: y0, w, h });
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (going && moved && land.at !== frameN) ctx.drawImage(land.cv, 0, 0, land.w, land.h, cx * DPR + (land.x - land.cx * DPR) * k, cy * DPR + (land.y - land.cy * DPR) * k, land.w * k, land.h * k);
    else ctx.drawImage(land.cv, 0, 0, land.w, land.h, land.x, land.y, land.w, land.h);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (hover && hover.kind === 'core') { const m = G && G.byId.me; if (m && m.sx > -1e3) brackets(m.sx, m.sy, 12 * PZ, 0.8); else brackets(cx, cy, 16 * PZ, 0.8); }
    // craters, still warm
    for (const m of embers) {
      const p = polar(m.th, rAt(m.th)), a = 1 - smooth(5, 9, m.t);
      const eg = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], U * 0.9);
      eg.addColorStop(0, rgba(mix(COMC, EMBER, 0.6), 0.6 * a)); eg.addColorStop(1, rgba(COMC, 0));
      ctx.fillStyle = eg; dot(p[0], p[1], U * 0.9);
    }
  }
  function paintLand() {
    // air: a halo, and a glow where the sun reaches it
    if (aAirV > 0.01) {
      const g = ctx.createRadialGradient(cx, cy, S * 0.96, cx, cy, S * 1.22);
      g.addColorStop(0, rgba(SKY, 0)); g.addColorStop(0.16, rgba(SKY, 0.13 * aAirV)); g.addColorStop(1, rgba(SKY, 0));
      ctx.fillStyle = g; dot(cx, cy, S * 1.22);
    }
    // the body is a thin shell: the river fills everything inside it
    const body = () => { ctx.beginPath(); for (let k = 0; k <= 200; k++) { const th = (k / 200) * TAU, r = rAt(th); ctx.lineTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r); } ctx.closePath(); };
    body();
    let g = ctx.createRadialGradient(cx, cy, S * 0.88, cx, cy, S);
    g.addColorStop(0, 'rgba(6,8,11,0)'); g.addColorStop(0.6, 'rgba(6,8,11,0.42)'); g.addColorStop(1, 'rgba(6,8,11,0.88)');
    ctx.fillStyle = g; ctx.fill();
    if (aSun > 0.01) {                                             // the sunlit side of the shell reads as a sphere
      ctx.save(); body(); ctx.moveTo(cx + S * 0.92, cy); ctx.arc(cx, cy, S * 0.92, 0, TAU, true); ctx.clip();
      const gx = cx + lx * S * 0.85, gy = cy + ly * S * 0.85;
      g = ctx.createRadialGradient(gx, gy, 0, gx, gy, S * 1.2);
      g.addColorStop(0, rgba([40, 58, 64], 0.5 * aSun)); g.addColorStop(0.5, rgba([22, 32, 38], 0.16 * aSun)); g.addColorStop(1, rgba([22, 32, 38], 0));
      ctx.fillStyle = g; ctx.fillRect(cx - S * 1.2, cy - S * 1.2, S * 2.4, S * 2.4);
      if (aAirV > 0.01) {
        const hx = cx + lx * S * 0.55, hy = cy + ly * S * 0.55;
        g = ctx.createRadialGradient(hx, hy, S * 0.3, hx, hy, S * 0.82);
        g.addColorStop(0, rgba(SUNC, 0)); g.addColorStop(0.7, rgba(SUNC, 0.12 * aAirV * aSun)); g.addColorStop(1, rgba(SUNC, 0));
        ctx.fillStyle = g; ctx.fillRect(cx - S * 1.2, cy - S * 1.2, S * 2.4, S * 2.4);
      }
      ctx.restore();
    }
    // without the river (no WebGL, no canvas) the middle still glows
    if (!G || G.mode === 'none') {
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 0.3);
      cg.addColorStop(0, `rgba(255,226,186,${0.36 * appear})`); cg.addColorStop(0.2, `rgba(255,214,160,${0.13 * appear})`); cg.addColorStop(1, 'rgba(255,214,160,0)');
      ctx.fillStyle = cg; dot(cx, cy, S * 0.3);
    }
    if (aGnd < 0.99) {                                             // the bare polygon, before there is ground
      ctx.strokeStyle = rgba(PALE, 0.12 * (1 - aGnd) * appear); ctx.beginPath();
      for (let k = 0; k < POLY; k++) { const th = k * SEG, r = rAt(th); ctx.moveTo(cx + Math.cos(th) * S * 0.9, cy + Math.sin(th) * S * 0.9); ctx.lineTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r); }
      ctx.stroke();
    }
    // the crust: Gaussians
    if (aGnd > 0.01) {
      const ink = [PALE, GND].map((c) => [inkOf(c), inkOf(mix(c, EMBER, 0.4))]);
      for (const c of crust) {
        const r = rAt(c.th) - c.d * S, sc = wreck ? scorch(c.th) : 0;
        put(ink[c.g ? 1 : 0][sc ? 1 : 0], c.a * aGnd * lit(c.th) * (1 - (c.d / 0.1) * 0.6) * (1 - 0.6 * sc), cx + c.cos * r, cy + c.sin * r, c.s * PZ);
      }
      drawDots();
    }
    // the surface: one line for as long as the light on it stays the same
    const N = 160, at = (k) => { const th = (k / N) * TAU, r = rAt(th); return [cx + Math.cos(th) * r, cy + Math.sin(th) * r]; };
    let was = -1;
    ctx.lineWidth = 1; ctx.beginPath();
    for (let k = 0; k <= N; k++) {
      let now = -1;
      if (k < N) { const th = ((k + 0.5) / N) * TAU, sc = wreck ? scorch(th) : 0; now = Math.round((0.16 + 0.8 * lit(th)) * appear * (1 - 0.45 * sc) * 40) * 2 + (sc ? 1 : 0); }
      if (now !== was) {
        const p = at(k);
        if (was >= 0) { ctx.lineTo(p[0], p[1]); ctx.strokeStyle = rgba(was & 1 ? mix(PALE, EMBER, 0.55) : PALE, (was >> 1) / 40); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); was = now;
      } else { const p = at(k); ctx.lineTo(p[0], p[1]); }
    }
  }

  // the river is drawn on its own canvas, under this one
  const mouth = [0, 0];
  function drawGalaxy() {
    if (!G) return;
    // wound up on the first screen; at the click it unwinds on the way, while the river runs out of the planet
    const now = performance.now(), dl = Math.min(0.1, (now - lens.at) / 1000), home = Read.place === 'home'; lens.at = now;
    lens.k = home ? Math.min(1, lens.k + dl * 0.9) : Math.max(0, lens.k - dl * 1.15);
    if (!home && lens.k > 0) { lens.x = cx; lens.y = cy; lens.w = S * 2; } else if (home && lens.home) { lens.x = lens.home[0]; lens.y = lens.home[1]; lens.w = lens.home[2]; }
    if (!reduce) lens.turn += dl * (0.09 + 0.16 * lens.hot);
    lens.hot += ((home && moreHot ? 1 : 0) - lens.hot) * (1 - Math.exp(-dl * 4.5));
    // the stars on their way to the text: out of the planet through one mouth, to where the river runs beside the text
    let m = Read.pour > 0 && Read.pour < 1 ? Read.rows : null;
    if (m) {
      const th = m.bow ? Read.bed.th : lerp(-1.05, narrow ? 0.1 : -0.7, Read.open);
      mouth[0] = cx + Math.cos(th) * S * 1.1; mouth[1] = cy + Math.sin(th) * S * 1.1;
      if (m.bow) {                                                 // the planet is on its way itself: the river starts where it is now, and is soon in its own course
        let s0 = 0; while (s0 < Read.bed.long * 0.6 && Read.stream(s0)[0] < mouth[0] + S * 0.04) s0 += 12;
        const q = Read.stream(s0), ox = mouth[0] - q[0], oy = mouth[1] - q[1], n = 16, all = m.reach; m = [];
        for (let i = 0; i < n; i++) { const l = (all - s0) * i / (n - 1), e = Math.exp(-l / (S * 0.8)), t = Read.stream(s0 + l); m.push([t[0] + ox * e, t[1] + oy * e, t[2]]); }
      } else {                                                     // over in an arch, and down
        const x = m[15][0], y = m[15][1], w = m[15][2], a = Math.max(40, Math.abs(x - mouth[0]) * 0.55), up = a * 1.5, n = 16; m = m.slice();
        for (let i = 0; i < n; i++) { const f = i / (n - 1), l = (y + up - mouth[1]) * f * (0.45 + 0.55 * f), e = Math.exp(-l / a); m[i] = [x + (mouth[0] - x) * e, mouth[1] + l - up * (1 - e), w * (1 - 0.6 * e)]; }
      }
    }
    G.draw({ away: window.Drift && Drift.ok ? Read.open : 0, gather: Read.gather, pour: m ? Read.pour : 0, rows: m, mouth, lens, cx, cy, R: S * 0.92, clip0: S * 0.8, clip1: S * 0.97, roll: portrait ? -0.14 : -0.32, time: reduce ? 0 : clock, flow, grown: galGrown,
      wake, rip: rips, hot: galHotK > 0.01 ? galHot : null, hotK: galHotK, sel: galSelK > 0.01 ? galSel : null, selK: galSelK, sun: [lx, ly], light: aSun });
  }
  // a star on the river and the body it belongs to are the same paper
  function drawLinks() {
    if (!G || galHotK < 0.02 || !galHot || galHot.me) return;
    const e = bodies.find((q) => q.item.id === galHot.id);
    if (!e || e.vis < 0.5 || (e.comet && !cometB.rep)) return;
    const a = galHotK;
    ctx.strokeStyle = rgba(e.rgb, 0.4 * a); ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(galHot.sx, galHot.sy); ctx.lineTo(e.x, e.y); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = rgba(e.rgb, 0.85 * a); ctx.beginPath(); ctx.arc(galHot.sx, galHot.sy, 8 * PZ, 0, TAU); ctx.stroke();
  }

  // a thread from a moon to the place where its paper meets another: around the world first, then down to it
  function threadPath(e, c, side) {
    const n = 26, pts = [];
    if (e.sunb) {                                                  // from the sun it is a ray of light
      for (let k = 0; k <= n; k++) pts.push([lerp(sunX, c.x, k / n), lerp(sunY, c.y, k / n)]);
      return pts;
    }
    const a0 = e.ang, kx = c.x - cx, ky = c.y - cy, kr = Math.hypot(kx, ky), a1 = Math.atan2(ky, kx), da = wrap(a1 - a0);
    const lane = S * (1.08 + 0.12 * ((((c.i || 0) * 7 + side * 4) % 11) / 10));
    const ox = e.x - (cx + rx * Math.cos(a0)), oy = e.y - (cy + ry * Math.sin(a0));
    for (let k = 0; k <= n; k++) {
      const t = k / n, a = a0 + da * t, f1 = smooth(0, 0.32, t), f2 = smooth(0.5, 1, t), fo = 1 - f1;
      const ex = lerp(lerp(rx, lane, f1), kr, f2), ey = lerp(lerp(ry, lane, f1), kr, f2);
      pts.push([cx + Math.cos(a) * ex + ox * fo, cy + Math.sin(a) * ey + oy * fo]);
    }
    return pts;
  }
  // a point at u (0..1) of a path, between its points too: stepping from one to the next is seen as a stutter
  function along(pts, u) { const k = clamp(u, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), f = k - i; return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f)]; }
  // 1 outside the planet and on its rim, 0 over the river; and whether a path comes over it
  const clearOf = (x, y) => { const r = Math.hypot(x - cx, y - cy); return smooth(S * 0.72, S * 0.94, r); };
  const over = (pts) => pts.some((p) => Math.hypot(p[0] - cx, p[1] - cy) < S * 0.94);
  function drawThreads() {
    const fc = focus(), hb = hotBead();
    for (const c of CROSSINGS) {
      const va = Math.min(c.A.s, c.B.s);
      if (va < 0.02 || (c.live < 0.02 && c.shown < 0.02)) continue;     // only to places where the two are meeting now
      const hot = fc === c || (hb && (hb === c.A.bead || hb === c.B.bead)) || (selected && (selected === c.A.bead || selected === c.B.bead));
      [c.A, c.B].forEach((L, side) => {
        const e = L.bead;
        if (!e || e.vis < 0.05 || e.comet) return;
        // the sun's rays do not cross the river, unless one asks for them
        if (e.sunb && !hot) { const dx = c.x - sunX, dy = c.y - sunY, u = clamp(((cx - sunX) * dx + (cy - sunY) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (Math.hypot(sunX + dx * u - cx, sunY + dy * u - cy) < S * 0.86) return; }
        if (c.x > roomR) return;                                    // beside the text nothing reaches over to it
        const pts = threadPath(e, c, side);
        const al = va * e.vis * appear * (0.03 + 0.1 * c.live + (hot ? 0.55 : 0) + (c.found ? 0.02 : 0)) * (e.sunb ? 0.7 : 1);
        const g = ctx.createLinearGradient(pts[0][0], pts[0][1], c.x, c.y);
        g.addColorStop(0, rgba(L.rgb, al)); g.addColorStop(1, rgba(L.rgb, al * 0.5));
        ctx.strokeStyle = g; ctx.lineWidth = hot ? 1.4 : 1;
        if (!over(pts)) {
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
          ctx.stroke();
        } else {                                                   // what would cross the river goes out just inside the rim and is back at the other side
          for (let k = 1; k < pts.length; k++) for (let j = 0; j < 3; j++) {
            const x0 = lerp(pts[k - 1][0], pts[k][0], j / 3), y0 = lerp(pts[k - 1][1], pts[k][1], j / 3), x1 = lerp(pts[k - 1][0], pts[k][0], (j + 1) / 3), y1 = lerp(pts[k - 1][1], pts[k][1], (j + 1) / 3), f = clearOf((x0 + x1) / 2, (y0 + y1) / 2);
            if (f < 0.02) continue;
            ctx.globalAlpha = f; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        // something travels down it while the two papers are at work
        if (c.live > 0.15 && !reduce) {
          const u = (clock * 0.26 + c.i * 0.137 + side * 0.5) % 1, p = along(pts, u), k = va * c.live * (hot ? 1 : 0.7) * clearOf(p[0], p[1]) * smooth(0, 0.07, u) * smooth(1, 0.94, u);
          // it leaves the moon, draws a short light behind it, and goes out where it arrives
          if (k > 0.02) {
            const rgb = mix(L.rgb, PALE, 0.4), q = along(pts, u - 0.035), q2 = along(pts, u - 0.07);
            ctx.lineWidth = hot ? 1.8 : 1.3; ctx.strokeStyle = rgba(rgb, k * 0.45); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
            ctx.strokeStyle = rgba(rgb, k * 0.18); ctx.beginPath(); ctx.moveTo(q2[0], q2[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
            ctx.fillStyle = rgba(rgb, k); dot(p[0], p[1], hot ? 2.1 : 1.5);
          }
        }
      });
    }
  }

  // the moons at work: a car coming down, and the animal line between AniGroom and EvoRig
  function drawBeams() {
    const i2v = law.i2vfocal && law.i2vfocal.bead, er = law.evorig && law.evorig.bead, ag = law.anigroom && law.anigroom.bead;
    const beam = (x0, y0, x1, y1, color, k) => {
      const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, wx = (-dy / m) * 7 * PZ, wy = (dx / m) * 7 * PZ;
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, rgba(color, 0.02 * k)); g.addColorStop(1, rgba(color, 0.12 * k));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 + wx, y1 + wy); ctx.lineTo(x1 - wx, y1 - wy); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(color, 0.4 * k); ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.lineDashOffset = reduce ? 0 : -clock * 22;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    };
    for (const c of cars) if (c.ph === 'drop' && i2v) { const p = polar(c.th, rAt(c.th) + U * 0.6); beam(i2v.x, i2v.y, p[0], p[1], CARC, aCar); }
    for (const a of animals) {
      // AniGroom combs the fur onto the animal at the first station
      if (a.ph === 'make' && ag && ag.vis > 0.5) {
        const fc = mix(FURC, a.sp.c, 0.5);
        ctx.lineWidth = 1;
        for (let j = 0; j < 5; j++) {
          const o = (j - 2) * 4 * PZ, mx = (ag.x + a.x) / 2 + o, my = (ag.y + a.y) / 2 - o;
          ctx.strokeStyle = rgba(fc, 0.35 * aFur * (1 - 0.6 * a.furP));
          ctx.beginPath(); ctx.moveTo(ag.x, ag.y); ctx.quadraticCurveTo(mx, my, a.x + o * 0.5, a.y); ctx.stroke();
        }
        ctx.fillStyle = rgba(mix(fc, PALE, 0.4), aFur);
        for (let j = 0; j < 4; j++) { const u = ((reduce ? 0 : clock * 1.3) + j / 4) % 1; dot(lerp(ag.x, a.x, u), lerp(ag.y, a.y, u), 1.5 * PZ); }
      // EvoRig sends the bones in at the second station
      } else if (a.ph === 'rig' && er && er.vis > 0.5 && aRig > 0.6 && a.rigP < 1) {
        ctx.strokeStyle = rgba(BONE, 0.5 * aRig); ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]); ctx.lineDashOffset = reduce ? 0 : -clock * 30;
        ctx.beginPath(); ctx.moveTo(er.x, er.y); ctx.lineTo(a.x, a.y); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.fillStyle = rgba(mix(BONE, PALE, 0.4), aRig);
        for (let j = 0; j < 3; j++) { const u = ((reduce ? 0 : clock * 0.9) + j / 3) % 1; dot(lerp(er.x, a.x, u), lerp(er.y, a.y, u), 1.8 * PZ); }
      } else if (a.ph === 'grig' && er && er.vis > 0.5 && aRig > 0.6) {
        // one that landed before EvoRig came: it reaches round the world to it
        const pts = threadPath(er, { x: a.x, y: a.y, i: 3 }, 0);
        ctx.strokeStyle = rgba(BONE, 0.5 * aRig); ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]); ctx.lineDashOffset = reduce ? 0 : -clock * 30;
        ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        ctx.fillStyle = rgba(mix(BONE, PALE, 0.4), aRig);
        for (let j = 0; j < 3; j++) { const u = ((reduce ? 0 : clock * 0.7) + j / 3) % 1, p = along(pts, u); dot(p[0], p[1], 1.8 * PZ); }
      }
    }
  }

  // the belt between the two stations: fur goes on at one end, bones at the other
  function drawLine() {
    const A = law.anigroom && law.anigroom.bead, E = law.evorig && law.evorig.bead;
    if (!A || !E) return;
    const va = Math.max(A.vis * aFur, E.vis * aRig) * Math.min(1, A.vis + E.vis) * appear;
    if (va < 0.02) return;
    const n = 32, P = [];
    for (let k = 0; k <= n; k++) P.push(beltAt(-0.06 + (1.12 * k) / n));
    const p0 = P[0], p1 = P[n], g = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
    g.addColorStop(0, rgba(FURC, 0.55 * va)); g.addColorStop(1, rgba(BONE, 0.55 * va));
    // two rails
    ctx.strokeStyle = g; ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      P.forEach((q, k) => {
        const qa = P[Math.max(0, k - 1)], qb = P[Math.min(n, k + 1)], dx = qb[0] - qa[0], dy = qb[1] - qa[1], m = Math.hypot(dx, dy) || 1;
        const x = q[0] - (dy / m) * 2.6 * PZ * side, y = q[1] + (dx / m) * 2.6 * PZ * side;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.stroke();
    }
    // the slats, moving from AniGroom to EvoRig
    const run = animals.some((a) => a.ph === 'belt'), off0 = reduce ? 0 : (clock * (run ? 0.42 : 0.08)) % (1 / 14);
    ctx.strokeStyle = g; ctx.lineWidth = 1.2;
    for (let k = 0; k < 15; k++) {
      const u = -0.04 + off0 + k / 14;
      if (u > 1.04) continue;
      const q = beltAt(u), qb = beltAt(u + 0.01), dx = qb[0] - q[0], dy = qb[1] - q[1], m = Math.hypot(dx, dy) || 1;
      ctx.beginPath(); ctx.moveTo(q[0] - (dy / m) * 2.6 * PZ, q[1] + (dx / m) * 2.6 * PZ); ctx.lineTo(q[0] + (dy / m) * 2.6 * PZ, q[1] - (dx / m) * 2.6 * PZ); ctx.stroke();
    }
    // the stations: an arm from each moon down to its end of the belt
    for (const [e, u, c, amt] of [[A, 0, FURC, aFur], [E, 1, BONE, aRig]]) {
      if (e.vis < 0.05) continue;
      const q = beltAt(u), busy = animals.some((a) => (u === 0 ? a.ph === 'make' : a.ph === 'rig'));
      ctx.strokeStyle = rgba(c, (busy ? 0.6 : 0.3) * e.vis * amt * appear); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(q[0], q[1]); ctx.stroke();
      ctx.beginPath(); ctx.arc(q[0], q[1], (busy ? 7 : 5) * PZ, 0, TAU); ctx.stroke();
    }
  }

  const leafC = Array.from({ length: 21 }, (_, q) => mix(mix(LEAF, GND, 0.22 + 0.036 * q), PALE, 0.008 * q));
  function drawTrees() {
    for (const t of TREES) {
      if (t.g < 0.01) { t.sx = -1e4; t.pts = null; continue; }
      const k = lit(t.th), r = rAt(t.th), nx = Math.cos(t.th), ny = Math.sin(t.th), tx = -ny, ty = nx;
      const ox = cx + nx * r, oy = cy + ny * r;
      const L = (x, y) => [ox + tx * x + nx * y, oy + ty * x + ny * y];
      if (t.state === 'down') {
        // what a comet leaves: a burnt stump
        const top = L(t.lean * U * 0.3, U * 0.42 * t.g);
        ctx.strokeStyle = rgba(mix(INK, mix(WOOD, EMBER, 0.3), 0.5), 0.95); ctx.lineWidth = Math.max(1, U * 0.2 * t.g); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(top[0], top[1]); ctx.stroke(); ctx.lineCap = 'butt';
        t.sx = top[0]; t.sy = top[1]; t.top = top; t.pts = null;
        if (hover && hover.kind === 'ruin' && hover.ref === t) brackets(t.sx, t.sy, U * 0.8, 0.6);
        continue;
      }
      const grow = t.state === 'grow' ? t.rg : 1, tg = t.g * smooth(0, 0.45, grow) * (t.state === 'grow' ? 0.999 : 1);
      // the trunk: three bones that bend
      const seg = (t.h * U * Math.max(0.15, tg)) / 3.2, pts = [[0, 0]];
      let x = 0, y = 0, a = t.lean;
      for (let i = 0; i < 3; i++) { a += t.sw * (0.4 + i * 0.35); x += Math.sin(a) * seg; y += Math.cos(a) * seg; pts.push([x, y]); }
      t.pts = pts.map(([px, py]) => L(px, py));
      t.top = L(pts[3][0], pts[3][1] + 0.35 * U * tg);
      const crown = L(pts[3][0] * 0.9, pts[3][1] - 0.1 * U);
      t.sx = crown[0]; t.sy = crown[1];
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(mix(INK, WOOD, 0.3 + 0.7 * k), 0.95);
      for (let i = 0; i < 3; i++) {
        const p = t.pts[i], q = t.pts[i + 1];
        ctx.lineWidth = Math.max(1, U * (0.2 - i * 0.05) * t.g);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      }
      ctx.lineWidth = Math.max(0.8, U * 0.06);
      for (const [i, s] of [[1, -1], [2, 1]]) {
        const p = pts[i], P0 = t.pts[i], Q0 = L(p[0] + (s * 0.55 + t.sw * 0.5) * U * tg, p[1] + 0.45 * U * tg);
        ctx.beginPath(); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(Q0[0], Q0[1]); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      // the crown: Gaussians, lit from the sun's side, over a faint body; when it grows back, one Gaussian at a time
      const n = t.leaves.length, shown = t.state === 'grow' ? n * smooth(0.25, 1, grow) : n, cs = t.g;
      const cc = L(pts[3][0] * 0.9, t.h * 0.88 * U * cs), gk = ctx.createRadialGradient(cc[0], cc[1], 0, cc[0], cc[1], U * 0.95 * cs);
      gk.addColorStop(0, rgba(mix(LEAF, GND, 0.3 + 0.4 * k), 0.22 * cs * (shown / n))); gk.addColorStop(1, rgba(LEAF, 0));
      ctx.fillStyle = gk; dot(cc[0], cc[1], U * 0.95 * cs);
      const lxL = lx * tx + ly * ty, lyL = lx * nx + ly * ny, fresh = t.state === 'grow' ? (t.by === 'air' ? CLEAN : mix(GND, PALE, 0.5)) : null;
      for (let j = 0; j < Math.floor(shown); j++) {
        const f = t.leaves[j], fy = f.y * cs, fx = f.x + t.sw * fy * 0.55, ax = fx * U, ay = fy * U;
        const side = clamp((f.x * lxL + (f.y - t.h * 0.8) * lyL) * 0.9, -1, 1);
        const kk = clamp(k * (0.72 + 0.3 * side * aSun), 0, 1), q = Math.round(kk * 20);
        const ink = fresh && j > shown - 8 ? inkOf(mix(leafC[q], fresh, 0.6)) : inkOf(leafC[q]);
        put(ink, f.a * cs * (0.35 + 0.65 * kk), ox + tx * ax + nx * ay, oy + ty * ax + ny * ay, (0.45 + f.r * 2.4) * PZ * cs);
      }
      drawDots();
      // the builder throws the next Gaussian into place
      const tw = t.who;
      if (t.state === 'grow' && t.by === 'builder' && shown < n && tw && tw.hx > -1e3) {
        const j = Math.floor(shown), f = t.leaves[j], P0 = L(f.x * U, f.y * U), u = shown - j;
        const qx = lerp(tw.hx, P0[0], u), qy = lerp(tw.hy, P0[1], u) - Math.sin(PI * u) * U * 0.8;
        const gg = ctx.createRadialGradient(qx, qy, 0, qx, qy, 6 * PZ);
        gg.addColorStop(0, rgba(mix(GND, PALE, 0.6), 0.9)); gg.addColorStop(1, rgba(GND, 0));
        ctx.fillStyle = gg; dot(qx, qy, 6 * PZ);
      }
      if (hover && (hover.kind === 'tree' || hover.kind === 'ruin') && hover.ref === t) brackets(t.sx, t.sy, U * 1.1, 0.6);
    }
  }

  function drawHouses() {
    if (aGnd < 0.01) { for (const h of HOUSES) h.sx = -1e4; return; }
    for (const h of HOUSES) {
      const k = lit(h.th), g = aGnd, nt = Math.max(night(h.th), h.lamp), r = rAt(h.th);
      [h.sx, h.sy] = polar(h.th, r + h.h * U * 0.6 * g);
      [h.wx, h.wy] = polar(h.th, r + h.h * U * 0.45 * g);
      const tri = (q, ex, ey) => { ctx.beginPath(); ctx.moveTo(q[0] * U + ex, q[1] * U * g + ey); ctx.lineTo(q[2] * U + ex, q[3] * U * g + ey); ctx.lineTo(q[4] * U + ex, q[5] * U * g + ey); ctx.closePath(); };
      onGround(h.th, 1, () => {
        const w = h.w * U, hh = h.h * U * g, rf = h.roof * U * g;
        const outline = () => {
          ctx.beginPath();
          ctx.moveTo(-w / 2, -U * 0.1); ctx.lineTo(w / 2, -U * 0.1); ctx.lineTo(w / 2, hh); ctx.lineTo(w * 0.6, hh);
          ctx.lineTo(0, hh + rf); ctx.lineTo(-w * 0.6, hh); ctx.lineTo(-w / 2, hh); ctx.closePath();
        };
        const done = h.state === 'up' ? 1 : h.state === 'build' ? h.b : 0;
        if (h.state !== 'up') {
          // the mesh it comes back as: what was there, dashed, then triangle after triangle
          outline(); ctx.setLineDash([2, 3]); ctx.strokeStyle = rgba(GND, 0.28 * g); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
          const mc = h.by === 'air' ? CLEAN : GND, n = h.tris.length, m = Math.floor(done * n);
          for (let i = 0; i < m; i++) { tri(h.tris[i], 0, 0); ctx.fillStyle = rgba(mc, 0.1 * g); ctx.fill(); ctx.strokeStyle = rgba(mc, 0.75 * g); ctx.stroke(); }
          if (h.state === 'ruin') {                                // rubble
            ctx.fillStyle = rgba(mix(INK, GND, 0.25), 0.9);
            for (const [x0, s] of [[-0.45, 0.32], [0.1, 0.26], [0.42, 0.2]]) { ctx.beginPath(); ctx.moveTo((x0 - s) * U, 0); ctx.lineTo((x0 + s) * U, 0); ctx.lineTo((x0 + s * 0.2) * U, s * 0.9 * U); ctx.closePath(); ctx.fill(); }
          }
        }
        if (done >= 0.85) {
          const f = smooth(0.85, 1, done);
          outline();
          ctx.fillStyle = rgba(mix(INK, mix(GND, PALE, 0.55), 0.05 + 0.12 * k), f); ctx.fill();
          ctx.strokeStyle = rgba(PALE, (0.16 + 0.5 * k) * g * f); ctx.lineWidth = 1; ctx.stroke();
          const ww = U * 0.26, gy = hh * 0.48;
          for (const wx of h.w > 1.2 ? [-w * 0.22, w * 0.22] : [0]) {
            if (nt > 0.08) {
              const gl = ctx.createRadialGradient(wx, gy, 0, wx, gy, U * 0.95);
              gl.addColorStop(0, rgba(WARM, 0.32 * nt * g * f)); gl.addColorStop(1, rgba(WARM, 0));
              ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(wx, gy, U * 0.95, 0, TAU); ctx.fill();
            }
            ctx.fillStyle = nt > 0.05 ? rgba(WARM, (0.3 + 0.7 * nt) * g * f) : rgba(PALE, 0.12 * g * f);
            ctx.fillRect(wx - ww / 2, gy - ww / 2, ww, ww);
          }
        }
      }, false);
      // the panel in the builder's hands goes into place
      const hw = h.who;
      if (h.state === 'build' && h.by === 'builder' && hw && hw.hx > -1e3) {
        const n = h.tris.length, i = Math.floor(h.b * n), u = h.b * n - i;
        if (i < n) {
          const q = h.tris[i], P = [local(h.th, q[0] * U, q[1] * U * g), local(h.th, q[2] * U, q[3] * U * g), local(h.th, q[4] * U, q[5] * U * g)];
          const mx = (P[0][0] + P[1][0] + P[2][0]) / 3, my = (P[0][1] + P[1][1] + P[2][1]) / 3, e = smooth(0, 1, u);
          const ex = (hw.hx - mx) * (1 - e), ey = (hw.hy - my) * (1 - e) - Math.sin(PI * e) * U * 0.5;
          ctx.beginPath(); P.forEach((p, j) => (j ? ctx.lineTo(p[0] + ex, p[1] + ey) : ctx.moveTo(p[0] + ex, p[1] + ey))); ctx.closePath();
          ctx.fillStyle = rgba(GND, 0.25); ctx.fill(); ctx.strokeStyle = rgba(mix(GND, PALE, 0.4), 0.95); ctx.lineWidth = 1; ctx.stroke();
        }
      }
      if (hover && (hover.kind === 'house' || hover.kind === 'ruin') && hover.ref === h) brackets(h.sx, h.sy, U * 1.0, 0.6);
    }
  }

  function wheel(x, y, r, al) {
    ctx.fillStyle = '#07090c'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(PALE, al * 0.5); ctx.lineWidth = 1; ctx.stroke();
  }

  function drawCar(c) {
    const th = c.th, r = rAt(th), base = polar(th, r);
    let ox = 0, oy = 0, sc = 1;
    if (c.ph === 'drop' && c.src) { const e = c.t * c.t, gp = polar(th, r + U * 0.1); ox = (c.src.x - gp[0]) * (1 - e); oy = (c.src.y - gp[1]) * (1 - e); }
    else if (c.ph === 'eaten' && c.eater && c.eater.J.sn) { const e = smooth(0, 1, c.t); ox = (c.eater.J.sn[0] - base[0]) * e; oy = (c.eater.J.sn[1] - base[1]) * e; sc = 1 - 0.85 * e; }
    const up = c.jump > 0 ? Math.sin(PI * (1 - c.jump)) * 1.5 : 0, sq = c.land > 0 ? Math.sin(PI * c.land) * 0.2 : 0;
    const d = day(th), nt = night(th), beam = c.ph === 'drive' ? Math.max(nt, c.flash) : 0, al = aCar;
    c.sx = base[0] + ox + Math.cos(th) * U * (0.55 + up); c.sy = base[1] + oy + Math.sin(th) * U * (0.55 + up);
    const a = th - aGnd * hillD(th), nx = Math.cos(a), ny = Math.sin(a);
    ctx.save();
    ctx.transform(-ny * c.dir, nx * c.dir, nx, ny, base[0] + ox, base[1] + oy);
    if (c.dir > 0) sc *= 0.88;                                    // the far lane: a little smaller, a little higher
    ctx.translate(0, up * U + (c.dir > 0 ? U * 0.17 : 0)); ctx.scale(sc * (1 + sq * 0.6), sc * (1 - sq));
    if (beam > 0.02) {                                           // headlights, once it is dark
      const g = ctx.createLinearGradient(U * 0.9, 0, U * 4.8, 0);
      g.addColorStop(0, rgba(mix(CARC, PALE, 0.6), 0.5 * beam * al)); g.addColorStop(1, rgba(CARC, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(U * 0.92, U * 0.46); ctx.lineTo(U * 4.8, U * 1.5); ctx.lineTo(U * 4.8, -U * 0.2); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-U * 0.92, U * 0.26); ctx.lineTo(U * 0.94, U * 0.26); ctx.lineTo(U * 0.98, U * 0.54); ctx.lineTo(U * 0.52, U * 0.64);
    ctx.lineTo(U * 0.28, U * 0.98); ctx.lineTo(-U * 0.5, U * 0.98); ctx.lineTo(-U * 0.78, U * 0.64); ctx.lineTo(-U * 0.96, U * 0.58); ctx.closePath();
    ctx.fillStyle = rgba(mix(INK, CARC, 0.1 + 0.25 * d), al); ctx.fill();
    ctx.strokeStyle = rgba(CARC, al * (0.4 + 0.6 * d)); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-U * 0.44, U * 0.66); ctx.lineTo(U * 0.42, U * 0.66); ctx.lineTo(U * 0.24, U * 0.9); ctx.lineTo(-U * 0.42, U * 0.9); ctx.closePath();
    ctx.fillStyle = rgba(mix(PALE, CARC, 0.3), al * (0.12 + 0.22 * d)); ctx.fill();
    wheel(-U * 0.52, U * 0.22, U * 0.2, al);
    wheel(U * 0.52, U * 0.22, U * 0.2, al);
    ctx.fillStyle = rgba(mix(CARC, PALE, 0.7), al * (0.5 + 0.5 * beam)); dot(U * 0.9, U * 0.45, 1.4 * PZ);
    ctx.fillStyle = rgba(RED, al * (0.3 + 0.7 * c.brake)); dot(-U * 0.9, U * 0.45, (1.2 + c.brake) * PZ);
    ctx.restore();
    if (hover && hover.kind === 'car' && hover.ref === c) brackets(c.sx, c.sy, U * 1.25, 0.6);
  }

  function drawRoad() {
    if (aCar < 0.01) return;
    // roadside eyes
    for (const b of BEACONS) {
      const r = rAt(b.th), nx = Math.cos(b.th), ny = Math.sin(b.th);
      const x0 = cx + nx * r, y0 = cy + ny * r, hx = cx + nx * (r + U * 1.55), hy = cy + ny * (r + U * 1.55);
      b.hx = hx; b.hy = hy;
      const d = day(b.th), A = b.ani;
      ctx.strokeStyle = rgba(CARC, aCar * (0.3 + 0.5 * d)); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(hx, hy); ctx.stroke();
      const look = b.see > 0.05 && A ? Math.atan2(A.y - hy, A.x - hx) : b.th + (reduce ? 0.9 : Math.sin(clock * 0.6 + b.i * 2.1) * 1.3);
      const reachR = U * (2.2 + 1.2 * b.see), sp = 0.22;
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, reachR);
      g.addColorStop(0, rgba(CARC, aCar * (0.1 + 0.22 * b.see))); g.addColorStop(1, rgba(CARC, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.arc(hx, hy, reachR, look - sp, look + sp); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(mix(CARC, PALE, 0.35 + 0.5 * b.see), aCar * (0.75 + 0.25 * b.see)); dot(hx, hy, (2.4 + b.see) * PZ);
    }
    // the eye that sees an animal tells the car behind it, over the horizon
    for (const c of cars) {
      if (c.ph !== 'drive' || c.warn < 0.03 || !c.eye) continue;
      const a0 = c.eye.th, d = wrap(c.th - a0), n = 28;
      ctx.strokeStyle = rgba(CARC, aCar * c.warn * 0.8); ctx.lineWidth = 1.2; ctx.setLineDash([3, 4]); ctx.lineDashOffset = reduce ? 0 : -clock * 26;
      ctx.beginPath();
      for (let k = 0; k <= n; k++) { const th = a0 + (d * k) / n, r = rAt(th) + U * (1.55 + 0.9 * Math.sin((PI * k) / n)); ctx.lineTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r); }
      ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    }
    for (const way of [1, -1]) for (const c of cars) if (c.ph !== 'dead' && c.dir === way) drawCar(c);
  }

  function drawAnimal(a) {
    if (!a.J.hip || a.k < 0.01) return;
    const sp = a.sp, z = a.zk || 1, Us = U * sp.sc * z, d = grounded(a) ? day(a.th) : 1, glow = 0.34 + 0.66 * d, J = a.J, k0 = a.k;
    const bk = a.rigP * aRig, fk = a.furP * aFur;
    // the skeleton grows bone by bone: spine, head, tail, legs; the body comes with the fur, or last of all
    const gS = smooth(0, 0.3, bk), gH = smooth(0.18, 0.48, bk), gT = smooth(0.3, 0.58, bk), gL = smooth(0.45, 0.8, bk);
    const gK = Math.max(smooth(0.6, 1, bk), smooth(0, 0.4, fk));
    const bone = (p, q, g, al, w) => {
      if (g <= 0.001) return;
      ctx.strokeStyle = rgba(BONE, al * k0); ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(lerp(p[0], q[0], g), lerp(p[1], q[1], g)); ctx.stroke();
    };
    const leg = (g, al) => {
      bone(g.J, g.K, clamp(gL * 2, 0, 1), al, 1.3);
      bone(g.K, g.F, clamp(gL * 2 - 1, 0, 1), al, 1.3);
      if (gL > 0.5) { ctx.fillStyle = rgba(BONE, al * k0); dot(g.K[0], g.K[1], 1.4 * PZ * z); }
    };
    for (const g of a.legs) if (!g.near) leg(g, 0.42 * glow);
    const frames = SEGS.map((sg) => {
      const A = J[sg[0]], B = J[sg[1]];
      let ex = B[0] - A[0], ey = B[1] - A[1];
      const len = Math.hypot(ex, ey) || 1; ex /= len; ey /= len;
      let px = -ey, py = ex; if (px * a.nx + py * a.ny < 0) { px = -px; py = -py; }
      return [A, B, ex, ey, px, py];
    });
    const skinC = mix(BONE, PALE, 0.62), furC = sp.c;
    if (gK > 0.01) {
      // the volume those Gaussians add up to: a rim, then the body inside it, then a little light on top
      ctx.lineCap = 'round';
      const rim = bk > 0.5 ? skinC : mix(furC, PALE, 0.3);
      for (const [col2, al2, grow] of [[rim, 0.22 + 0.4 * d, 2.4], [[7, 9, 12], 0.94, 0], [rim, 0.07 + 0.12 * d, 0]]) {
        ctx.strokeStyle = rgba(col2, gK * al2 * k0);
        for (const [p, q, w] of VOLUME) {
          const fat = p === 'hip' || p === 'mid' ? 1 + 0.3 * a.fat : 1;
          ctx.lineWidth = w * Us * sp.bulk * fat + grow; ctx.beginPath();
          ctx.moveTo(J[p][0] - a.nx * Us * 0.1, J[p][1] - a.ny * Us * 0.1); ctx.lineTo(J[q][0] - a.nx * Us * 0.1, J[q][1] - a.ny * Us * 0.1); ctx.stroke();
        }
      }
      ctx.lineCap = 'butt';
      const skinI = inkOf(skinC);
      for (const s of skin) {
        const [A, B, , , px, py] = frames[s.si];
        const side = s.off >= 0 ? 1 : -1, sh = lerp(1, 0.55 + 0.45 * side * (px * lx + py * ly), aSun);
        put(skinI, s.a * gK * (0.14 + 0.86 * d) * sh * (1 - 0.3 * fk) * k0 * (0.4 + 0.6 * bk),
          A[0] + (B[0] - A[0]) * s.t + px * s.off * Us * sp.bulk, A[1] + (B[1] - A[1]) * s.t + py * s.off * Us * sp.bulk, s.s * PZ * z * Math.sqrt(sp.sc));
      }
      drawDots();
    }
    for (const [p, q, g] of [['hip', 'mid', gS], ['mid', 'sh', gS], ['sh', 'hb', gH], ['hb', 'sn', gH], ['hb', 'ear', gH], ['hip', 't1', gT], ['t1', 't2', gT], ['t2', 't3', gT]]) bone(J[p], J[q], g, 0.9 * glow, 1.4);
    ctx.fillStyle = rgba(mix(BONE, PALE, 0.4), glow * k0);
    const gj = { hip: gS, mid: gS, sh: gS, hb: gH, t1: gT, t2: gT };
    for (const key of Object.keys(gj)) if (gj[key] > 0.4) dot(J[key][0], J[key][1], 1.7 * PZ * z);
    for (const g of a.legs) if (g.near) leg(g, 0.95 * glow);
    // fur: strands rooted on the bones, so they go where the skeleton goes
    if (fk > 0.01 && gK > 0.01) {
      const mv = clamp(Math.abs(a.speed) / 0.07, 0, 1), grow = smooth(0, 0.5, Math.min(aFurLin, a.furP)) * gK;
      ctx.lineWidth = 1;
      for (const f of fur) {
        const [A, B, ex, ey, px, py] = frames[f.si];
        const root = f.root * sp.bulk;
        const fx = A[0] + (B[0] - A[0]) * f.t + px * root * Us, fy = A[1] + (B[1] - A[1]) * f.t + py * root * Us;
        const vx = px * f.side * Math.cos(f.lean) - ex * Math.sin(f.lean), vy = py * f.side * Math.cos(f.lean) - ey * Math.sin(f.lean);
        const w = reduce ? 0 : 0.24 * Math.sin(2 * a.phase + f.ph) * mv + aAirV * 0.1 * Math.sin(clock * 1.3 + f.ph) + a.pet * 0.5 * Math.sin(clock * 17 + f.ph);
        const cw = Math.cos(w), sw = Math.sin(w), qx = vx * cw - vy * sw, qy = vx * sw + vy * cw;
        const l = f.len * Us * sp.fur * (f.si >= 4 ? sp.bush : 1) * grow, kk = lerp(1, 0.5 + 0.5 * (px * f.side * lx + py * f.side * ly), aSun) * (0.16 + 0.84 * d);
        const kq = Math.round(kk * 10), b = packOf(-1 - kq, () => rgba(mix(furC, SUNC, 0.04 * kq * aSun), fk * (0.3 + 0.07 * kq) * k0));
        strand(b, fx, fy, fx + vx * l * 0.5, fy + vy * l * 0.5, fx + qx * l, fy + qy * l);
      }
      drawPacks();
    }
    if (hover && hover.kind === 'animal' && hover.ref === a) brackets(a.x, a.y, Us * 2.0, 0.6);
    if (a.mark > 0) {                                             // where it was asked to go
      const p = polar(a.goal, rAt(a.goal)), u = 1 - a.mark;
      ctx.strokeStyle = rgba(BONE, a.mark * 0.9); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], 3 + u * 16, 0, TAU); ctx.stroke();
    }
  }

  // where a builder stands: on the ground; or on his way down from Origin; or rising back into the air
  function builderBase(b) {
    const th = b.th, nx = Math.cos(th), ny = Math.sin(th);
    if (b.ph === 'born') {
      const e = smooth(0, 1, b.t), v = 1 - e, G = polar(th, rAt(th));
      const mx = (b.fx + G[0]) / 2, my = (b.fy + G[1]) / 2, om = Math.hypot(mx - cx, my - cy) || 1;
      const Cx = mx + ((mx - cx) / om) * S * 0.22, Cy = my + ((my - cy) / om) * S * 0.22;
      return [v * v * b.fx + 2 * v * e * Cx + e * e * G[0], v * v * b.fy + 2 * v * e * Cy + e * e * G[1], nx, ny];
    }
    const r = rAt(th) + (b.ph === 'leave' ? smooth(0, 1, b.t) * U * 5 : b.hop ? Math.sin(PI * b.hop.t) * b.hop.h * S : 0);
    return [cx + nx * r, cy + ny * r, nx, ny];
  }

  // Origin carries the next builders before they are born: small lights round the moon, with the air drawn into them
  function drawEggs() {
    const org = law.origin && law.origin.bead;
    if (!org || !eggs.length) return;
    const toC = Math.atan2(cy - org.y, cx - org.x), n = eggs.length, oc = mix(org.rgb || AIR, PALE, 0.35);
    eggs.forEach((g, i) => {
      const a = toC + (i - (n - 1) / 2) * Math.min(0.55, 2.6 / Math.max(n, 1)), d = (17 + 5 * (i % 2)) * PZ;
      g.x = org.x + Math.cos(a) * d; g.y = org.y + Math.sin(a) * d;
      const e = smooth(0, 1, g.t), r = (2 + 5 * e) * PZ, beat = reduce ? 0 : 0.15 * Math.sin(clock * 9 + i) * e;
      // the air, drawn in
      for (let j = 0; j < 6; j++) {
        const u = ((reduce ? 0.5 : clock * 0.9 + j / 6 + i * 0.37) % 1), aa = a + j * 1.05 + u * 1.4, rr = (1 - u) * 26 * PZ + r;
        ctx.fillStyle = rgba(AIR, 0.6 * u * (1 - e * 0.3)); dot(g.x + Math.cos(aa) * rr, g.y + Math.sin(aa) * rr, 1.1 * PZ);
      }
      const gg = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, r * 2.6);
      gg.addColorStop(0, rgba(mix(oc, PALE, 0.5), 0.55 * e + 0.2)); gg.addColorStop(0.45, rgba(oc, 0.22 + 0.2 * e)); gg.addColorStop(1, rgba(oc, 0));
      ctx.fillStyle = gg; dot(g.x, g.y, r * 2.6 * (1 + beat));
      ctx.strokeStyle = rgba(mix(oc, PALE, 0.5), 0.5 + 0.4 * e); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(g.x, g.y, r * 0.8, r, a + PI / 2, 0, TAU); ctx.stroke();
      // the builder inside, curled up, then less curled
      if (e > 0.35) {
        const f = smooth(0.35, 1, e), uu = r * 0.55;
        ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(a - PI / 2);
        ctx.strokeStyle = rgba(PALE, 0.8 * f); ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(-0.3 * uu, -0.8 * uu); ctx.lineTo(0, -0.1 * uu); ctx.lineTo(0.3 * uu, -0.8 * uu); ctx.moveTo(0, -0.1 * uu); ctx.lineTo(0, 0.5 * uu); ctx.stroke();
        ctx.fillStyle = rgba(GND, 0.9 * f); ctx.beginPath(); ctx.arc(0, 0.78 * uu, 0.3 * uu, 0, TAU); ctx.fill();
        ctx.restore();
      }
    });
  }

  // Gaussians Can Subtract works them like puppets: a string from the moon to every builder
  function drawStrings() {
    const gs = law.gaussolve && law.gaussolve.bead;
    if (!gs || gs.vis < 0.05 || aGnd < 0.05) return;
    let any = false;
    for (const b of builders) {
      if (b.k < 0.05 || b.headX < -1e3) continue;
      any = true;
      const mx = (gs.x + b.headX) / 2, my = (gs.y + b.headY) / 2, om = Math.hypot(mx - cx, my - cy) || 1, need = Math.max(om, S * 1.22);
      const qx = cx + ((mx - cx) / om) * need, qy = cy + ((my - cy) / om) * need;
      const work = b.mode === 'work' && b.job;
      ctx.strokeStyle = rgba(GND, (work ? 0.42 : 0.26) * b.k * gs.vis * aGnd); ctx.lineWidth = 0.8;
      // to the far side of the planet the string goes round it
      const hx = b.headX - gs.x, hy = b.headY - gs.y, near = clamp(((cx - gs.x) * hx + (cy - gs.y) * hy) / (hx * hx + hy * hy || 1), 0, 1);
      const round = Math.hypot(gs.x + hx * near - cx, gs.y + hy * near - cy) < S * 0.8 ? threadPath(gs, { x: b.headX, y: b.headY, i: 4 }, 0) : null;
      ctx.beginPath(); ctx.moveTo(gs.x, gs.y);
      if (round) for (const p of round) ctx.lineTo(p[0], p[1]); else ctx.quadraticCurveTo(qx, qy, b.headX, b.headY);
      ctx.stroke();
      // a pulse runs down the string while he works, or while he is being lowered
      if ((work || b.ph === 'born') && !reduce) {
        const u = (clock * 0.8 + b.sc * 3) % 1, v = 1 - u;
        ctx.fillStyle = rgba(mix(GND, PALE, 0.5), 0.85 * b.k * gs.vis);
        if (round) { const p = along(round, u); dot(p[0], p[1], 1.5 * PZ); }
        else dot(v * v * gs.x + 2 * v * u * qx + u * u * b.headX, v * v * gs.y + 2 * v * u * qy + u * u * b.headY, 1.5 * PZ);
      }
    }
    // the control bar the strings hang from
    if (any) {
      const ang = Math.atan2(gs.y - cy, gs.x - cx) + PI / 2, l = 9 * PZ;
      ctx.strokeStyle = rgba(GND, 0.55 * gs.vis * aGnd); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(gs.x - Math.cos(ang) * l, gs.y - Math.sin(ang) * l); ctx.lineTo(gs.x + Math.cos(ang) * l, gs.y + Math.sin(ang) * l); ctx.stroke();
    }
  }

  function drawBuilders() {
    for (const b of builders) drawBuilder(b);
  }
  function drawBuilder(b) {
    if (b.k < 0.01) { b.x = -1e4; b.hx = -1e4; b.headX = -1e4; return; }
    const [bx, by, nx, ny] = builderBase(b), dir = b.dir, tx = -ny * dir, ty = nx * dir, Ub = U * b.sc;
    const L = (x, y) => [bx + nx * y * Ub + tx * x * Ub, by + ny * y * Ub + ty * x * Ub];
    const al = b.k, d = b.ph === 'live' ? day(b.th) : 1, body = rgba(mix(PALE, GND, 0.2), (0.55 + 0.45 * d) * al);
    const mv = clamp(Math.abs(b.speed) / 0.05, 0, 1), sw = Math.sin(b.phase) * 0.2 * mv, hang = b.ph !== 'live';
    const working = b.mode === 'work' && !!b.job && !hang, carry = b.job && !hang ? (b.job.house ? 'panel' : 'gauss') : null;
    [b.x, b.y] = L(0, 0.75);
    [b.headX, b.headY] = L(0, 1.32);
    const hand = hang ? [0.32, 1.25] : working ? [0.42, 1.62 + (reduce ? 0 : 0.06 * Math.sin(clock * 7))] : carry ? [0.3, 1.42] : [0.14 + 0.2 * Math.sin(b.phase + 1) * mv, 0.55];
    [b.hx, b.hy] = carry ? L(hand[0] + 0.05, hand[1] + 0.22) : L(hand[0], hand[1]);
    // the hop: a dashed arc where he went
    if (b.hop && !hang) {
      ctx.strokeStyle = rgba(GND, 0.35 * al); ctx.setLineDash([2, 4]); ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 0; k <= 20; k++) { const u = (k / 20) * b.hop.t, a2 = lerp(b.hop.from, b.hop.to, smooth(0, 1, u)), r2 = rAt(a2) + Math.sin(PI * u) * b.hop.h * S + U * 0.6; ctx.lineTo(cx + Math.cos(a2) * r2, cy + Math.sin(a2) * r2); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    // on his way down from Origin: a little glow of the air he was made of
    if (b.ph === 'born') {
      const gg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, Ub * 1.6);
      gg.addColorStop(0, rgba(AIR, 0.3 * (1 - b.t))); gg.addColorStop(1, rgba(AIR, 0));
      ctx.fillStyle = gg; dot(b.x, b.y, Ub * 1.6);
    }
    ctx.save();
    ctx.transform(tx, ty, nx, ny, bx, by);                         // x: the way he faces, y: up
    ctx.strokeStyle = body; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
    const dang = hang ? Math.sin(clock * 5 + b.sc * 9) * 0.1 : 0;
    const f1 = hang ? [0.1 + dang, -0.05] : b.hop ? [0.18, 0.2] : [0.15 + sw, 0], f2 = hang ? [-0.1 + dang, -0.02] : b.hop ? [-0.12, 0.14] : [-0.15 - sw, 0];
    ctx.beginPath();
    ctx.moveTo(f1[0] * Ub, f1[1] * Ub); ctx.lineTo(0, 0.5 * Ub); ctx.lineTo(f2[0] * Ub, f2[1] * Ub);
    ctx.moveTo(0, 0.5 * Ub); ctx.lineTo(0, 0.95 * Ub);
    const other = hang ? [-0.32, 1.25] : b.wave > 0 ? [-0.32, 1.45 + 0.12 * Math.sin(clock * 16)] : carry ? [0.16, 1.5] : [-0.14 - 0.2 * Math.sin(b.phase + 1) * mv, 0.55];
    ctx.moveTo(hand[0] * Ub, hand[1] * Ub); ctx.lineTo(0, 0.86 * Ub); ctx.lineTo(other[0] * Ub, other[1] * Ub);
    ctx.stroke();
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 1.1 * Ub, 0.13 * Ub, 0, TAU); ctx.fill();
    // the hard hat, in his paper's colour
    ctx.fillStyle = rgba(GND, al); ctx.beginPath(); ctx.arc(0, 1.16 * Ub, 0.17 * Ub, 0, PI); ctx.fill();
    ctx.strokeStyle = rgba(GND, al); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-0.22 * Ub, 1.16 * Ub); ctx.lineTo(0.27 * Ub, 1.16 * Ub); ctx.stroke();
    // what he carries: a flat panel for a house, a Gaussian for a tree
    if (carry === 'panel') {
      const px = hand[0] * Ub + 0.05 * Ub, py = hand[1] * Ub + 0.22 * Ub, w = 0.62 * Ub, hgt = 0.42 * Ub;
      ctx.save(); ctx.translate(px, py); ctx.rotate(working ? 0.25 * Math.sin(clock * 3) : 0.15);
      ctx.fillStyle = rgba(GND, 0.18 * al); ctx.fillRect(-w / 2, -hgt / 2, w, hgt);
      ctx.strokeStyle = rgba(mix(GND, PALE, 0.3), 0.95 * al); ctx.lineWidth = 1; ctx.strokeRect(-w / 2, -hgt / 2, w, hgt);
      ctx.beginPath(); ctx.moveTo(0, -hgt / 2); ctx.lineTo(0, hgt / 2); ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0); ctx.moveTo(-w / 2, -hgt / 2); ctx.lineTo(w / 2, hgt / 2); ctx.stroke();
      ctx.restore();
    } else if (carry === 'gauss') {
      const px = hand[0] * Ub + 0.05 * Ub, py = hand[1] * Ub + 0.22 * Ub, rr = 0.2 * Ub * (1 + (reduce ? 0 : 0.12 * Math.sin(clock * 5)));
      const g = ctx.createRadialGradient(px, py, 0, px, py, rr * 2.2);
      g.addColorStop(0, rgba(mix(GND, PALE, 0.65), 0.95 * al)); g.addColorStop(0.4, rgba(GND, 0.45 * al)); g.addColorStop(1, rgba(GND, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rr * 2.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.lineCap = 'butt';
    if (hover && hover.kind === 'builder' && hover.ref === b) brackets(b.x, b.y, Ub * 0.9, 0.6);
  }

  function drawMeadow() {
    const amt0 = aFur * aGnd;
    if (amt0 < 0.01) return;
    ctx.lineWidth = 1;
    const dark = [104, 62, 46], straw = mix(FURC, PALE, 0.45);
    for (const s of meadow) {
      const g = smooth(s.o * 0.68, s.o * 0.68 + 0.32, aFurLin) * aGnd * (1 - 0.85 * s.burn);
      if (g < 0.02) continue;
      const k = lit(s.th), r = rAt(s.th), nx = Math.cos(s.th), ny = Math.sin(s.th), l = s.len * S * g * (1 + 0.45 * s.wet);
      const x = cx + nx * r, y = cy + ny * r, a = s.th + s.b + s.lean;
      const kq = Math.round(k * 12), wq = Math.round(s.wet * 4), bq = Math.round(s.burn * 4), gq = Math.round(g * 10), pale = s.c > 0.72 ? 1 : 0;
      const b = packOf(pale + 2 * (kq + 13 * (wq + 5 * (bq + 5 * gq))), () => {
        let base = mix(mix(dark, pale ? straw : FURC, kq / 12), GND, 0.075 * wq);
        if (bq) base = mix(base, [40, 30, 28], bq / 4);
        return rgba(mix(base, SUNC, 0.35 * (kq / 12) * aSun), (0.26 + 0.74 * (kq / 12)) * (gq / 10));
      });
      strand(b, x, y, x + nx * l * 0.55, y + ny * l * 0.55, x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    drawPacks();
  }

  function drawRain() {
    if (!drops.length) return;
    ctx.strokeStyle = rgba(RAIN, 0.55); ctx.lineWidth = 1; ctx.beginPath();
    for (const d of drops) {
      const r = d.r * S, x = Math.cos(d.th), y = Math.sin(d.th);
      ctx.moveTo(cx + x * r, cy + y * r); ctx.lineTo(cx + x * (r + U * 0.32), cy + y * (r + U * 0.32));
    }
    ctx.stroke();
  }

  // a VOC: a small ring molecule
  function hexagon(x, y, r, rot) {
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) { const a = rot + (k * TAU) / 6; if (k) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.stroke();
  }
  function drawExhaust() {
    const org = law.origin ? law.origin.bead : null, car0 = cars.find((c) => c.ph === 'drive');
    // the way the air carries them: from the cars, around the world, into Origin
    if (org && car0 && aAirV > 0.05 && aCar > 0.05 && org.vis > 0.3 && !off.has('origin')) {
      const th0 = car0.th - car0.dir * 1.0 * UK, r0 = rAt(th0) / S + 0.1, a = 0.26 * aCar * aAirV * org.vis;
      ctx.save(); ctx.setLineDash([1.5, 7]); ctx.lineDashOffset = reduce ? 0 : -clock * 16;
      ctx.strokeStyle = rgba(AIR, a); ctx.lineWidth = 1.2; ctx.beginPath();
      for (let j = 0; j <= 48; j++) { const q = toMoon(org, th0, r0, j / 48, 1.135); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
      ctx.stroke(); ctx.restore();
    }
    ctx.lineWidth = 1;
    for (const p of vocs) {
      let x, y, al, c = SMOG, r = 3 * PZ;
      if (p.ph < 2 || !org) {
        const rr = rAt(p.th) + p.h * S; x = cx + Math.cos(p.th) * rr; y = cy + Math.sin(p.th) * rr;
        al = 0.6 * Math.min(1, p.age / 0.3) * (p.age > 80 ? (90 - p.age) / 10 : 1) * (p.ph === 1 ? 0.8 : 1);
        if (p.ph === 1) r *= 1.15;
      } else {
        [x, y] = toMoon(org, p.th0, p.r0, p.t, p.lane);
        al = 0.95 * (1 - smooth(0.92, 1, p.t)); c = mix(mix(SMOG, PALE, 0.35), AIR, 0.2 + 0.4 * p.t); r *= 1.1 - 0.35 * p.t;
      }
      p.x = x; p.y = y;
      ctx.strokeStyle = rgba(c, al); hexagon(x, y, r, p.rot);
      ctx.fillStyle = rgba(c, al * 0.8); dot(x, y, 0.8);
    }
    // what comes back out of the catalyst: clean air, drifting home
    for (const q of cleanAir) {
      const u = 1 - Math.pow(1 - q.t, 2), to = polar(q.th, rAt(q.th) + q.h * S);
      const x = lerp(q.x0, to[0], u), y = lerp(q.y0, to[1], u) - Math.sin(PI * u) * 10 * (q.k ? 1 : -1);
      ctx.fillStyle = rgba(CLEAN, 0.9 * Math.sin(PI * Math.min(1, q.t * 1.15))); dot(x, y, 1.5 * PZ);
    }
  }

  function drawAir() {
    if (aAirV < 0.01) return;
    const ink = inkOf(AIR);
    for (const m of motes) {
      const th = m.th + (reduce ? 0 : clock * m.sp), r = rAt(th) + m.h * S;
      if (wreck && !restored(th)) continue;
      put(ink, m.o * aAirV * (0.35 + 0.65 * day(th)), cx + Math.cos(th) * r, cy + Math.sin(th) * r, m.s * PZ);
    }
    drawDots();
  }

  const cloudC = Array.from({ length: 21 }, (_, q) => mix(DUSK, PALE, 0.2 + 0.0375 * q));
  function drawClouds() {
    if (aCloud < 0.01) { for (const c of CLOUDS) c.sx = -1e4; return; }
    for (const c of CLOUDS) {
      if (c.k < 0.01) { c.sx = -1e4; continue; }
      const r = rAt(c.th) + c.alt * S, nx = Math.cos(c.th), ny = Math.sin(c.th), tx = -ny, ty = nx;
      const ox = cx + nx * r, oy = cy + ny * r, ck = aCloud * c.k;
      c.sx = ox; c.sy = oy;
      const d = day(c.th), lxL = lx * tx + ly * ty, lyL = lx * nx + ly * ny;
      // a faint body, then the Gaussians it is made of
      const bg = ctx.createRadialGradient(ox, oy, 0, ox, oy, U * c.wd * 1.1);
      bg.addColorStop(0, rgba(mix(DUSK, PALE, d * 0.7), 0.1 * ck)); bg.addColorStop(1, rgba(DUSK, 0));
      ctx.fillStyle = bg; dot(ox + nx * U * 0.2, oy + ny * U * 0.2, U * c.wd * 1.1);
      const spread = 1 + (1 - c.k) * 1.5;                         // a cloud gathers from scattered Gaussians
      for (const b of c.pts) {
        const px = ox + tx * b.x * U * spread + nx * b.y * U * spread, py = oy + ty * b.x * U * spread + ny * b.y * U * spread;
        const side = clamp((b.x * lxL + (b.y - 0.25) * lyL) / c.wd, -1, 1);
        const k = clamp(d * (0.7 + 0.45 * side * aSun) + 0.25 * b.y, 0, 1);
        put(inkOf(cloudC[Math.round(k * 20)]), b.a * (0.45 + 0.55 * k) * ck, px, py, b.s * PZ);
      }
      drawDots();
      if (hover && hover.kind === 'cloud' && hover.ref === c) brackets(ox, oy, U * (c.wd * 0.8 + 0.4), 0.5);
    }
  }

  function drawBirds() {
    if (aBird < 0.01) { for (const b of BIRDS) b.sx = -1e4; return; }
    for (const b of BIRDS) {
      if (b.k < 0.01) { b.sx = -1e4; continue; }
      const alt = (b.alt + (reduce ? 0 : 0.012 * Math.sin(clock * 0.9 + b.bob))) * S;
      const r = rAt(b.th) + alt, nx = Math.cos(b.th), ny = Math.sin(b.th), tx = -ny, ty = nx;
      const ox = cx + nx * r, oy = cy + ny * r;
      b.sx = ox; b.sy = oy;
      // they flap, then glide
      const amp = reduce ? 0.3 : 0.35 + 0.65 * smooth(-0.2, 0.4, Math.sin(clock * 0.45 + b.bob)) + b.burst;
      const f = Math.sin(b.ph) * Math.min(1.25, amp), z = U * 0.4;
      const L = (x, y) => [ox + tx * x * z + nx * y * z, oy + ty * x * z + ny * y * z];
      const k = day(b.th), al = aBird * 0.75 * b.k, c0 = mix(DUSK, PALE, 0.25 + 0.4 * k);
      const tip = 0.42 * f - 0.05, elbow = 0.5 * f + 0.28;
      const A = L(-1, tip), B = L(-0.5, elbow), O = L(0, 0), D = L(0.5, elbow), E = L(1, tip);
      ctx.strokeStyle = rgba(c0, 0.92 * al); ctx.lineWidth = 1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(B[0], B[1], O[0], O[1]); ctx.quadraticCurveTo(D[0], D[1], E[0], E[1]); ctx.stroke();
      if (aFur > 0.05) {                                           // a few feathers at the wing tips: the same strands as the fur
        ctx.strokeStyle = rgba(mix(FURC, PALE, 0.35), al * aFur * 0.7); ctx.lineWidth = 1; ctx.beginPath();
        for (const [P0, sx] of [[A, -1], [E, 1]]) for (let j = 0; j < 2; j++) { const q = L(sx * (1.12 + j * 0.06), tip - 0.12 - j * 0.1); ctx.moveTo(P0[0], P0[1]); ctx.lineTo(q[0], q[1]); }
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      ctx.fillStyle = rgba(c0, al); dot(O[0], O[1], 1.1);
      if (hover && hover.kind === 'bird' && hover.ref === b) brackets(ox, oy, U * 1.0, 0.6);
    }
  }

  function drawDebris() {
    for (const p of debris) {
      const a = 1 - smooth(p.life * 0.6, p.life, p.age), r = rAt(p.th) + p.h * S, x = cx + Math.cos(p.th) * r, y = cy + Math.sin(p.th) * r, s = p.s * U * 0.22;
      if (p.shape === 'dot') { ctx.fillStyle = rgba(p.col, 0.85 * a); dot(x, y, p.s * 1.3 * PZ); continue; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot);
      ctx.strokeStyle = rgba(p.col, 0.9 * a); ctx.fillStyle = rgba(p.col, 0.25 * a); ctx.lineWidth = 1;
      if (p.shape === 'line') { ctx.beginPath(); ctx.moveTo(-s * 1.4, 0); ctx.lineTo(s * 1.4, 0); ctx.stroke(); }
      else if (p.shape === 'rect') { ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2); ctx.strokeRect(-s, -s * 0.6, s * 2, s * 1.2); }
      else { ctx.beginPath(); ctx.moveTo(-s * 1.3, s); ctx.lineTo(s * 1.3, s); ctx.lineTo(0, -s * 1.2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
  }

  // the atmosphere coming back: two fronts of air running round the world from Origin, and the world growing behind them
  function drawRestore() {
    if (!wreck) return;
    if (wreck.ph === 'ruin') {
      const a = 1 - smooth(1.6, 2.8, wreck.t);
      const g = ctx.createRadialGradient(cx, cy, S * 0.9, cx, cy, S * 1.4);
      g.addColorStop(0, rgba(EMBER, 0.12 * a)); g.addColorStop(1, rgba(EMBER, 0));
      ctx.fillStyle = g; dot(cx, cy, S * 1.4);
      return;
    }
    const k = 1 - smooth(PI - 0.2, PI + 0.06, wreck.front);
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      const th = wreck.th0 + s * wreck.front, p = polar(th, rAt(th) + S * 0.08);
      const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], S * 0.22);
      g.addColorStop(0, rgba(CLEAN, 0.35 * k)); g.addColorStop(1, rgba(CLEAN, 0));
      ctx.fillStyle = g; dot(p[0], p[1], S * 0.22);
      // the air condenses into the world: dots falling to the ground just behind the front
      ctx.fillStyle = rgba(mix(CLEAN, AIR, 0.3), 0.8 * k);
      for (let j = 0; j < 8; j++) {
        const u = ((reduce ? 0.5 : clock * 0.9) + j / 8) % 1, a = th - s * (0.04 + 0.05 * ((j * 37) % 7) / 7), rr = rAt(a) + S * (0.16 - 0.15 * u);
        dot(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.4 * PZ);
      }
    }
    // the new air, as an arc of light over the part of the world that is back
    ctx.strokeStyle = rgba(CLEAN, 0.18 * k); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, S * 1.06, wreck.th0 - wreck.front, wreck.th0 + wreck.front); ctx.stroke();
  }

  function drawImpacts() {
    for (const q of rings) {
      if (q.t < 0) continue;                                      // the second front, a moment later
      const u = 1 - Math.pow(1 - q.t, 2), r = q.big ? S * (0.2 + 2.6 * u) : (6 + 46 * u) * PZ;
      ctx.strokeStyle = rgba(q.big ? mix(PALE, EMBER, 0.4) : mix(COMC, PALE, 0.4), (1 - q.t) * (q.big ? 0.7 : 0.8)); ctx.lineWidth = q.big ? 2.5 : 1.4;
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.stroke();
    }
    for (const p of sparks) { const u = p.age / p.life; ctx.fillStyle = rgba(mix(PALE, mix(COMC, WARM, 0.5), u), 1 - u); dot(p.x, p.y, (1.4 - u) * PZ); }
  }

  // a point of the tail: where the comet was, pushed a little away from the sun the longer ago it was
  function tailPoint(c, h) {
    let x = cx + h.rx * S, y = cy + h.ry * S;
    if (aSun > 0.01) {
      const age = clock - h.t, ax = x - sunX, ay = y - sunY, m = Math.hypot(ax, ay) || 1, push = age * age * 22 * PZ * aSun * (c.big ? 1.4 : 1);
      x += (ax / m) * push; y += (ay / m) * push;
    }
    return [x, y];
  }

  const dustC = [COMC, mix(BIGC, WARM, 0.2)].map((c) => Array.from({ length: 9 }, (_, q) => mix(c, PALE, 0.05625 * q)));
  function drawComets() {
    // the dust it sheds, which outlives the head
    const ls = cometB ? cometB.law.s : 1;
    for (const p of tailP) {
      const u = p.age / p.life;
      put(inkOf(dustC[p.big ? 1 : 0][Math.round((1 - u) * 8)]), (1 - u) * (1 - u) * 0.6 * ls, p.x, p.y, p.s * PZ * (1 + u));
    }
    drawDots();
    for (const c of comets) drawComet(c);
  }
  // the big one: a burning rock that pushes a front of glowing air before it and tears flames backwards
  function fireball(c, x, y, k, a) {
    const dir = Math.atan2(c.vy, c.vx), e = c.ph === 'fly' ? smooth(0.25, 1, c.t) : 0.6;
    ctx.save(); ctx.translate(x, y); ctx.rotate(dir);              // it flies along +x
    ctx.lineCap = 'round';
    for (let i = 0; i < 13; i++) {                                 // flames, each with its own flicker
      const o = (i / 12 - 0.5) * 2, f = 0.55 + 0.45 * Math.sin(clock * (31 + i * 5.3) + i * 2.4), len = (24 + 46 * (1 - o * o)) * k * (0.55 + 0.6 * f);
      ctx.strokeStyle = rgba(mix(BIGC, WARM, 0.1 + 0.65 * (1 - Math.abs(o)) * f), (0.2 + 0.3 * f) * a); ctx.lineWidth = (1.1 + 1.9 * (1 - Math.abs(o))) * k;
      ctx.beginPath(); ctx.moveTo(-2 * k, o * 6.4 * k); ctx.quadraticCurveTo(-len * 0.5, o * 9 * k, -len, o * (3 + 3 * f) * k); ctx.stroke();
    }
    for (const [wide, al] of [[9, 0.1], [5, 0.16], [2.2, 0.3], [0.8, 0.6]]) {      // the front: one soft bow of light, not lines
      ctx.strokeStyle = rgba(mix(WARM, PALE, 0.55), al * e * a); ctx.lineWidth = wide * k;
      ctx.beginPath(); ctx.arc(-2 * k, 0, 11.5 * k, -1 + wide * 0.035, 1 - wide * 0.035); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    const g = ctx.createRadialGradient(2 * k, 0, 0, 0, 0, 8.5 * k);
    g.addColorStop(0, rgba(PALE, a)); g.addColorStop(0.4, rgba(mix(WARM, PALE, 0.5), a)); g.addColorStop(0.75, rgba(mix(BIGC, WARM, 0.3), 0.9 * a)); g.addColorStop(1, rgba(BIGC, 0));
    ctx.fillStyle = g; dot(0, 0, 8.5 * k);
    ctx.restore();
  }
  function drawComet(c) {
    if (c.shown < 0.01 && c.ph !== 'gone') return;
    const big = c.big, cc = big ? BIGC : COMC, a = c.shown, k = c.k * PZ;
    // the light it throws on the ground before it lands
    if (c.ph === 'fly' && c.end && c.t > (big ? 0.1 : 0.45)) {
      const e = smooth(big ? 0.1 : 0.45, 1, c.t), gx = cx + c.end[0] * S, gy = cy + c.end[1] * S, gr = (big ? S * 0.9 : 30 * PZ) * (0.6 + 0.4 * e);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, rgba(mix(cc, PALE, 0.5), (big ? 0.55 : 0.22) * e * a)); g.addColorStop(1, rgba(cc, 0));
      ctx.fillStyle = g; dot(gx, gy, gr);
      if (big && open < 1) { ctx.fillStyle = rgba(BIGC, 0.1 * e * a * (1 - open)); ctx.fillRect(0, 0, W, H); }
    }
    // the tail is the way it came: a ribbon along its own path, widening and fading behind it
    const P = c.hist.map((h) => tailPoint(c, h));
    if (c.ph !== 'gone' && c.x > -1e3) P.push([c.x, c.y]);
    const n = P.length, fade = c.ph === 'gone' ? Math.max(0, 1 - c.t / (big ? 0.7 : 1.4)) : 1, ta = (c.ph === 'gone' ? (cometB ? cometB.vis : 1) * aCom : a) * fade;
    if (n > 2 && ta > 0.01) {
      const head = P[n - 1], tailEnd = P[0];
      for (const [wid, al, core] of [[big ? 17 : 15, big ? 0.2 : 0.12, false], [big ? 8 : 5.5, big ? 0.42 : 0.3, false], [big ? 3.2 : 1.2, 0.85, true]]) {
        const L = [], Rr = [];
        for (let i = 0; i < n; i++) {
          const q = P[i], qa = P[Math.max(0, i - 1)], qb = P[Math.min(n - 1, i + 1)], dx = qb[0] - qa[0], dy = qb[1] - qa[1], m = Math.hypot(dx, dy) || 1;
          const f = i / (n - 1), w = core ? wid * k * (0.25 + 0.75 * f) : wid * k * (0.35 + 0.9 * (1 - f)) * smooth(0, 0.12, 1 - f + 0.02) * (0.4 + 0.6 * smooth(0, 0.25, f));
          L.push([q[0] - (dy / m) * w, q[1] + (dx / m) * w]); Rr.push([q[0] + (dy / m) * w, q[1] - (dx / m) * w]);
        }
        const g = ctx.createLinearGradient(head[0], head[1], tailEnd[0], tailEnd[1]);
        g.addColorStop(0, rgba(mix(cc, PALE, core ? 0.8 : 0.35), al * ta)); g.addColorStop(core ? 0.5 : 0.35, rgba(cc, al * 0.45 * ta)); g.addColorStop(1, rgba(cc, 0));
        ctx.fillStyle = g; ctx.beginPath();
        L.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
        for (let i = n - 1; i >= 0; i--) ctx.lineTo(Rr[i][0], Rr[i][1]);
        ctx.closePath(); ctx.fill();
      }
    }
    if (c.ph === 'gone' || c.x < -1e3) return;
    const x = c.x, y = c.y, hot = (hover && hover.kind === 'comet' && hover.ref === c) || c.held;
    // the head: a soft coma round a small bright nucleus
    let g = ctx.createRadialGradient(x, y, 0, x, y, 28 * k);
    g.addColorStop(0, rgba(mix(cc, PALE, 0.75), 0.75 * a)); g.addColorStop(0.18, rgba(mix(cc, PALE, 0.3), 0.34 * a)); g.addColorStop(0.5, rgba(cc, 0.08 * a)); g.addColorStop(1, rgba(cc, 0));
    ctx.fillStyle = g; dot(x, y, 28 * k);
    if (big) fireball(c, x, y, k, a); else { ctx.fillStyle = rgba(mix(cc, PALE, 0.92), a); dot(x, y, 2.6 * k); }
    if (cometB && cometB.rep === c && cometB.ping < 1) { const u = 1 - Math.pow(1 - cometB.ping, 2); ctx.strokeStyle = rgba(cc, (1 - cometB.ping) * 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 8 + u * 40, 0, TAU); ctx.stroke(); }
    if (hot) brackets(x, y, 14 * k, 0.9); else if (selected === cometB && c.ph === 'fly') halo(x, y, 13 * k, cc);
    // the paper's name rides with one of them, unless it is passing over a moon's
    if (!cometB || cometB.rep !== c) return;
    let crowd = hot ? 1 : ring.reduce((m, e) => Math.min(m, e.vis > 0.5 ? smooth(40, 80, dist(x, y, e.x, e.y)) : 1), 1);
    const near = c.ph === 'fly' && c.t > 0.8;
    crowd *= hot && !narrow ? 1 : nameK;
    if (cometB.vis >= 1 && crowd > 0.05 && !near) {
      // beside the head, square to the way it flies, on the side away from the world: never on its own tail
      const vm = Math.hypot(c.vx, c.vy) || 1;
      let px = -c.vy / vm, py = c.vx / vm;
      if (px * (x - cx) + py * (y - cy) < 0) { px = -px; py = -py; }
      ctx.font = F_MINOR; const tw = ctx.measureText(cometB.item.name).width + 6, o = 18 * k + 6;
      let side = Math.abs(px) < 0.35 ? 0 : px > 0 ? 1 : -1;
      if (side < 0 && x - o - tw < 8) side = 1;
      if (side > 0 && x + o + tw > W - 8) side = -1;
      const lx0 = x + (side ? side * o : 0), ly0 = y + (side ? py * o * 0.6 : (py < 0 ? -1 : 1) * o), off2 = side ? 0 : py < 0 ? -8 : 8;
      const under = (ly0 < headerBottom + 14 && lx0 < headRect.r + 40) || ly0 < 30 || ly0 > H - 30;
      // and not over a moon's name either
      const lcx = lx0 + (side > 0 ? tw / 2 : side < 0 ? -tw / 2 : 0);
      const onName = ring.some((e) => e.vis > 0.5 && (Math.abs(e.x - lcx) < tw / 2 + 34 && Math.abs(e.y - ly0) < 30 || (portrait && e.lx != null && Math.abs(e.lx - lcx) < tw / 2 + 30 && Math.abs(e.ly - ly0) < 24)));
      cometB.nameK = ease(cometB.nameK == null ? 1 : cometB.nameK, under || (onName && !hot) ? 0 : 1, 1 / 60, 10);
      crowd *= cometB.nameK;
      ctx.textAlign = side === 0 ? 'center' : side < 0 ? 'right' : 'left'; ctx.textBaseline = 'middle';
      { ctx.font = F_MINOR; ctx.fillStyle = `rgba(235,233,228,${(hot ? 1 : 0.78) * a * crowd})`; ctx.fillText(cometB.item.name, lx0, ly0 + off2); }
    }
  }

  const beadName = (e) => e.item.label || e.item.name;
  const beadTag = (e) => (off.has(e.law.id) ? 'off' : e.item.law.name).toUpperCase();
  // on a phone the names sit above and below the moons: push apart any that would touch
  function placeLabels() {
    ctx.font = F_MINOR;
    const placed = [];
    for (const e of ring) {
      if (e.vis <= 0) continue;
      const up = Math.sin(e.ang) < 0, size = (e.major ? 6.4 : 3.8) * PZ, w = ctx.measureText(beadName(e)).width;
      let x = clamp(e.x, w / 2 + 6, W - w / 2 - 6), y = e.y + (up ? -(size + 12) : size + 13);
      // two moons side by side: one name ends at its moon, the other begins at its own
      const beside = placed.find((q) => Math.abs(q.x - x) < (q.w + w) / 2 + 8 && Math.abs(q.y - y) < 26);
      if (beside) {
        const q = beside, right = e.x > q.e.x, sg = right ? 1 : -1;
        q.x = clamp(q.e.x - sg * (q.w / 2 - 8), q.w / 2 + 16, W - q.w / 2 - 16); q.e.lx = q.x;
        x = clamp(e.x + sg * (w / 2 - 8), w / 2 + 16, W - w / 2 - 16);
      }
      for (let k = 0; k < 4; k++) {
        const hit = placed.find((q) => Math.abs(q.x - x) < (q.w + w) / 2 + 8 && Math.abs(q.y - y) < 15);
        if (!hit) break;
        y = hit.y + (up ? -16 : 16);
      }
      placed.push({ x, y, w, e });
      e.lx = x; e.ly = y; e.lw = w;
    }
  }

  function drawBeads() {
    const hb = hotBead(), fc = focus();
    if (portrait) placeLabels();
    ctx.textBaseline = 'middle';
    for (const e of ring) {
      if (e.vis <= 0) continue;
      const it = e.item, isOff = off.has(e.law.id);
      const hot = hb === e || selected === e || (fc && (fc.A.bead === e || fc.B.bead === e));
      const size = (e.major ? 6.4 : 3.8) * (e.vis >= 1 ? 1 : outBack(e.vis)) * (hot ? 1.2 : 1) * PZ;
      // the planet's shadow reaches the ring: moons are eclipsed too
      const qx = e.x - cx, qy = e.y - cy, along = qx * lx + qy * ly, across = Math.abs(qx * ly - qy * lx);
      const dim = 1 - 0.42 * aSun * (along < 0 ? 1 - smooth(S * 0.85, S * 1.1, across) : 0);
      if (e.ping < 1) {
        const u = 1 - Math.pow(1 - e.ping, 2);
        ctx.strokeStyle = rgba(e.rgb, (1 - e.ping) * 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(e.x, e.y, size + u * 38, 0, TAU); ctx.stroke();
      }
      if (isOff) {
        ctx.strokeStyle = rgba(PALE, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(e.x, e.y, size, 0, TAU); ctx.stroke();
      } else {
        const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, size * 4);
        g.addColorStop(0, rgba(e.rgb, (e.major ? 0.26 : 0.16) * dim)); g.addColorStop(1, rgba(e.rgb, 0));
        ctx.fillStyle = g; dot(e.x, e.y, size * 4);
        if (it.status === 'forming') {
          for (const d of e.dust) {                               // still gathering itself
            const u = reduce ? d.ph : (clock / d.per + d.ph) % 1, a = d.a + u * 2.2, r = size + 4 + (1 - u) * 16;
            ctx.fillStyle = rgba(e.rgb, Math.sin(u * PI) * 0.7 * dim * e.vis); dot(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, d.s * PZ);
          }
          ctx.fillStyle = rgba(e.rgb, 0.3 * dim); dot(e.x, e.y, size);
          ctx.strokeStyle = rgba(e.rgb, dim); ctx.lineWidth = 1.4; ctx.setLineDash([3, 2.4]);
          ctx.beginPath(); ctx.arc(e.x, e.y, size, clock * 0.25, clock * 0.25 + TAU); ctx.stroke(); ctx.setLineDash([]);
        } else {
          ctx.fillStyle = rgba(e.rgb, (e.major ? 1 : 0.8) * dim);
          ctx.beginPath(); ctx.arc(e.x, e.y, size, 0, TAU); ctx.fill();
          if (aSun > 0.01) {                                      // lit by the same sun as everything else
            const away = Math.atan2(e.y - sunY, e.x - sunX);
            ctx.save(); ctx.clip();
            ctx.fillStyle = rgba(INK, 0.55 * aSun); dot(e.x + Math.cos(away) * size * 0.75, e.y + Math.sin(away) * size * 0.75, size);
            ctx.restore();
          }
        }
      }
      if (it.id === 'origin' && !isOff && aCar > 0.05 && e.vis > 0.5) {
        // the catalyst: VOCs go in, clean air comes out
        const f = e.flash || 0, hr = size + (6 + 2 * f) * PZ;
        ctx.strokeStyle = rgba(AIR, (0.3 + 0.6 * f) * aCar * dim); ctx.lineWidth = 1; hexagon(e.x, e.y, hr, (reduce ? 0 : clock * 0.2) + PI / 6);
        ctx.fillStyle = rgba(mix(AIR, PALE, f), (0.5 + 0.5 * f) * aCar * dim);
        for (let k = 0; k < 6; k++) { const a = (reduce ? 0 : clock * 0.2) + PI / 6 + (k * TAU) / 6; dot(e.x + Math.cos(a) * hr, e.y + Math.sin(a) * hr, 1.2 * PZ); }
        if (f > 0.01) { ctx.strokeStyle = rgba(CLEAN, 0.5 * f); ctx.beginPath(); ctx.arc(e.x, e.y, hr + (1 - f) * 14, 0, TAU); ctx.stroke(); }
      }
      if (hb === e) brackets(e.x, e.y, size + 8, 0.9); else if (selected === e) halo(e.x, e.y, size + 7, e.rgb);
      // its name and its job
      if (e.vis < 1) continue;
      if (nameK < 1 && hb === e && !narrow) {                     // beside the text only the one under the pointer says its name, wherever there is room
        ctx.font = F_NAME; ctx.textAlign = 'center'; const nw = ctx.measureText(it.label || it.name).width / 2 + 10;
        ctx.fillStyle = rgba(PALE, 1); ctx.fillText(it.label || it.name, clamp(e.x, nw, roomR - nw), e.y + (e.y < cy ? -(size + 20) : size + 21));
        continue;
      }
      if (nameK < 0.02) continue;
      ctx.globalAlpha = nameK;
      const al = (hot ? 1 : 0.86) * (isOff ? 0.5 : 1);
      const tag = beadTag(e);
      if (portrait) {
        ctx.textAlign = 'center'; ctx.font = F_MINOR;
        ctx.fillStyle = hot && !isOff ? rgba(e.rgb, 1) : `rgba(235,233,228,${al * 0.92})`; ctx.fillText(beadName(e), e.lx, e.ly);
      } else {
        const left = Math.cos(e.ang) < 0, two = hot || isOff;
        ctx.font = e.major ? F_NAME : F_MINOR;
        // where the name would run out of the window it moves in, over or under its moon
        const nw = ctx.measureText(it.label || it.name).width, out = left ? e.x - size - 12 - nw < 10 : e.x + size + 12 + nw > W - 10;
        const x0 = out ? (left ? 10 : W - 10) : e.x + (left ? -(size + 12) : size + 12), ny = out ? e.y + (e.y < cy ? -(size + 16) : size + 17) : e.y;
        ctx.textAlign = left !== out ? 'right' : 'left';
        ctx.fillStyle = `rgba(235,233,228,${al * (e.major ? 1 : 0.8)})`; ctx.fillText(it.label || it.name, x0, ny - (two ? 7 : 0));
        if (two) { ctx.font = F_MONO; spaced(0.6); ctx.fillStyle = isOff ? `rgba(141,145,152,${al})` : rgba(e.rgb, 1); ctx.fillText(it.label && !isOff ? it.name.toUpperCase() : tag, x0, ny + 9); spaced(0); }
      }
      ctx.globalAlpha = 1;
    }
  }

  // knots: the places where two papers are meeting right now
  function drawKnots() {
    const fc = focus();
    for (const c of CROSSINGS) {
      if (c.shown < 0.03) continue;
      const near = 1 - smooth(34, 110, dist(ptr.x, ptr.y, c.x, c.y));
      const hot = fc === c, r = (hot ? 6.4 : 2.6 + 2.2 * near) * PZ, al = c.shown * (hot ? 1 : (c.found ? 0.5 : 0.82) + 0.18 * near), rot = (reduce ? 0 : clock * 0.6) + c.i;
      if (hot || near > 0.3) { ctx.fillStyle = rgba(INK, 0.6 * c.shown * (hot ? 1 : near)); dot(c.x, c.y, r + 2); }
      ctx.lineWidth = hot ? 1.9 : 1.3;
      ctx.strokeStyle = rgba(c.A.rgb, al); ctx.beginPath(); ctx.arc(c.x, c.y, r, rot, rot + PI * 0.84); ctx.stroke();
      ctx.strokeStyle = rgba(c.B.rgb, al); ctx.beginPath(); ctx.arc(c.x, c.y, r, rot + PI, rot + PI * 1.84); ctx.stroke();
      if (!c.found && !reduce) {                                  // not read yet
        const u = (clock * 0.55 + c.i * 0.37) % 1;
        ctx.strokeStyle = rgba(PALE, (1 - u) * 0.22 * c.shown); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(c.x, c.y, r + u * 7, 0, TAU); ctx.stroke();
      }
    }
  }


  function readout(h) {
    switch (h.kind) {
      case 'cross': return { title: h.ref.name, ids: [h.ref.A.id, h.ref.B.id] };
      case 'animal': return { ids: ['anigroom', 'evorig'] };
      case 'car': case 'eye': return { ids: ['i2vfocal'] };
      case 'comet': return h.ref === cometB.rep ? null : { ids: ['geofield'] };
      case 'star': return { ids: [h.ref.id] };
      case 'house': case 'tree': return { ids: ['gaussolve'] };
      case 'ruin': return { ids: ['geofield', h.ref.by === 'air' ? 'origin' : 'gaussolve'] };
      case 'builder': return { ids: ['gaussolve', 'origin'] };
      case 'cloud': return { ids: ['origin'] };
      case 'bird': return { ids: ['evorig'] };
      case 'meadow': return { ids: ['anigroom'], slow: true };
      default: return null;                                        // the sun and the moons carry their names already
    }
  }

  function drawReadout() {
    let h = hover;
    if ((!h || h.kind !== 'cross') && pin && clock < pin.until) h = { kind: 'cross', ref: pin.ref, pinned: true };
    if (!h || (narrow && open > 0.3)) return;
    const info = readout(h), right = Math.min(W, roomR) - 10;
    if (!info || (info.slow && hoverStill < 0.45)) return;
    const ids = info.ids.filter((id) => law[id] && law[id].s > 0.5);
    if (!ids.length) return;
    const ax = h.pinned ? h.ref.x : ptr.x, ay = h.pinned ? h.ref.y : ptr.y;
    const title = info.title || '', sep = ' × ', top = title ? 34 : 14;
    ctx.font = F_BODY;
    const wt = title ? ctx.measureText(title).width : 0;
    // paper names in rows, with their colours
    ctx.font = F_PAPER;
    const ws = ctx.measureText(sep).width, rows = [[]], rowW = [0], MAXW = 320;
    for (const id of ids) {
      const w = 11 + ctx.measureText(law[id].item.name).width;
      const r = rows.length - 1, add = rows[r].length ? ws + w : w;
      if (rowW[r] + add > MAXW && rows[r].length) { rows.push([id]); rowW.push(w); } else { rows[r].push(id); rowW[r] += add; }
    }
    const w = Math.max(wt, ...rowW) + 26, hgt = top + rows.length * 19 - 5;
    let x = ax + 16, y = ay - hgt - 12;
    if (x + w > right) x = Math.min(ax - 16 - w, right - w);
    if (x < 10) x = 10;
    if (y < 10) y = ay + 18;
    box2(x, y, w, hgt);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    if (title) { ctx.font = F_BODY; ctx.fillStyle = 'rgba(235,233,228,1)'; ctx.fillText(title, x + 13, y + 16); }
    ctx.font = F_PAPER;
    rows.forEach((row, ri) => {
      let tx = x + 13; const ty = y + top + ri * 19;
      row.forEach((id, j) => {
        if (j) { ctx.fillStyle = 'rgba(141,145,152,1)'; ctx.fillText(sep, tx, ty); tx += ws; }
        ctx.fillStyle = rgba(law[id].rgb, 1); dot(tx + 3, ty, 3); tx += 11;
        ctx.fillStyle = 'rgba(235,233,228,1)'; ctx.fillText(law[id].item.name, tx, ty); tx += ctx.measureText(law[id].item.name).width;
      });
    });
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawGalaxy();
    drawSky();
    drawRing();
    drawSun();
    drawPlanet();
    drawThreads();
    drawTrees();
    drawHouses();
    drawRoad();
    drawLine();
    drawStrings();
    for (const a of animals) if (a.ph !== 'dead') drawAnimal(a);
    drawBuilders();
    drawEggs();
    drawMeadow();
    drawRain();
    drawExhaust();
    drawAir();
    drawClouds();
    drawBirds();
    drawDebris();
    drawRestore();
    drawBeams();
    drawImpacts();
    drawComets();
    drawLinks();
    drawBeads();
    drawKnots();
    drawSunName();
    drawReadout();
    if (flashK > 0.005) { ctx.fillStyle = `rgba(255,232,214,${(flashK * 0.85 * (1 - open)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- frame ---------- */

  function step(dt) {
    clock += dt; if (!reduce) skyFall += dt * (0.011 - 0.0145 * Read.open + 0.012 * lens.hot + 0.1 * Read.gather);      // toward the well, and once it is open away from it
    if (intro) {
      intro.t += dt;
      setTime(introTime(intro.t)); appear = clamp(intro.t / 0.7, 0, 1);
      if (intro.t >= INTRO) { intro = null; setTime(T1); }
    } else appear = 1;
    shakeK = Math.max(0, shakeK - dt / 0.7); flashK = Math.max(0, flashK - dt * (flashK > 0.35 ? 3.4 : 0.9));      // short and bright, then what it has thrown up is seen
    { const q = reduce ? 0 : 16 * shakeK * shakeK * zoom * Math.min(1, S / 230); shakeX = (rnd() - 0.5) * q; shakeY = (rnd() - 0.5) * q; }
    if (showIn > 0 && (showIn -= dt) <= 0 && selected && !reduce) perform(selected);

    updateLaws(dt);
    layout(dt);
    if (!reduce && !(drag && drag.sun)) {
      // the sun waits when a hand comes near, so it is easy to take hold of
      sunHold = ease(sunHold, dist(ptr.x, ptr.y, sunX, sunY) < 80 ? 0 : 1, dt, 8);
      sunQuick = ease(sunQuick, selected === sunB && sunB ? 1 : 0, dt, 2);
      sunA += dt * (0.05 + 0.5 * sunQuick) * sunHold;             // while its paper is being read the light sweeps round
    }
    // the sun goes round, but never over the name: it comes in closer there
    let sk = 1;
    const inHead = () => !portrait && open < 0.3 && sunX < headRect.r + 60 && sunY < headRect.b + 30;
    for (let i = 0; i < 14; i++) {
      sunX = cx + Math.cos(sunA) * sunRx * sk; sunY = cy + Math.sin(sunA) * sunRy * sk;
      if (!inHead() || Math.hypot(sunX - cx, sunY - cy) < S * 1.3) break;
      sk *= 0.94;
    }
    sunK = ease(sunK, sk, dt, 4);
    sunX = cx + Math.cos(sunA) * sunRx * sunK; sunY = cy + Math.sin(sunA) * sunRy * sunK;
    sunAng = Math.atan2(sunY - cy, sunX - cx); lx = Math.cos(sunAng); ly = Math.sin(sunAng);
    if (sunB) { sunB.x = sunX; sunB.y = sunY; sunB.ang = sunAng; }
    placeSlots();

    updateWreck(dt);
    updateAnimals(dt);
    updateCars(dt);
    updateBuilders(dt);
    updateTrees(dt);
    updateSky(dt);
    updateVOCs(dt);
    updateComets(dt);
    updateDebris(dt);
    updateGalaxy(dt);
    castAll();
    updateMeadow(dt);
    updateCrossings(dt);
    const decay = Math.exp(-dt * 7); ptr.vx *= decay; ptr.vy *= decay;

    if (!drag) {
      const prev = hover && hover.kind;
      hover = pick(ptr.x, ptr.y);
      hoverStill = hover && hover.kind === prev && Math.hypot(ptr.vx, ptr.vy) < 60 ? hoverStill + dt : 0;
      if (hover && hover.kind === 'cross') find(hover.ref);
    }
    const k = hover && hover.kind;
    canvas.classList.toggle('is-grab', k === 'sunb' || k === 'comet');
    canvas.classList.toggle('is-hot', ['bead', 'star', 'core', 'cross', 'animal', 'bird', 'car', 'tree', 'cloud', 'house', 'builder', 'ruin', 'water'].includes(k));
    canvas.classList.toggle('is-aim', ['ground', 'meadow'].includes(k) && aRig > 0.9 && animals.some((a) => a.ph === 'live'));

    draw();
    frameN++;
  }

  let prev = performance.now(), frozen = false;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || frozen) { prev = lastRaf = now; paceReset(); return; }
    const beat = Math.min(50, now - lastRaf);                     // how often this screen asks for a picture
    watchPace(now);
    // about 60 pictures a second, whatever the screen can show; 30 when nobody has touched the page for a minute and a picture is hard work here:
    // who only watches sees every step of the small things that move
    const quiet = now - lastTouch > 60000 && !intro && (stepMs > 6 || now - lastTouch > 600000);
    // while the planet travels or the page scrolls: every picture the screen can show, if this machine draws one in half the time there is
    const swift = Q.fps >= 60 && (Read.place === 'in' || Read.place === 'out' || Math.abs(Read.speed) > 40) && stepMs < beat * 0.55;
    if (!swift && now - prev + beat / 2 < (quiet || Q.fps < 60 ? 27.7 : 14.5)) return;     // the beat nearest to the wanted moment
    const dt = clamp((now - prev) / 1000, 0, 0.05), t0 = performance.now(); prev = now;      // right after loading the browser's clock can step back a little
    step(dt);
    const ms = performance.now() - t0; paceWork += ms; paceSteps++; stepMs += (ms - stepMs) * 0.1;
  }
  // the machine is asked for less when it keeps falling behind
  let stepMs = 4, lastRaf = 0, paceN = 0, paceLate = 0, paceSum = 0, paceWork = 0, paceSteps = 0, paceDone = false, lastTouch = performance.now();
  function paceReset() { paceN = paceLate = paceSum = paceWork = paceSteps = 0; }
  function watchPace(now) {
    const gap = now - lastRaf; lastRaf = now;
    if (paceDone) return;
    if (gap > 250) { paceReset(); paceN = -10; return; }          // a covered window or a pause, not a slow machine
    if (++paceN <= 0) return;
    paceSum += gap; if (gap > 23) paceLate++;
    if (paceN < 40 && !(paceN >= 10 && paceSum > 1000)) return;
    const mean = paceSum / paceN, late = paceLate > paceN * 0.6, work = paceWork / Math.max(1, paceSteps);
    paceReset();
    if (!late) return;
    if (level < LEVELS.length - 1) { level = Math.min(LEVELS.length - 1, level + (mean > 45 ? 2 : 1)); Q = LEVELS[level]; sizeCanvas(); paceN = -10; return; }
    // still 30 a second although there is hardly any work left: the screen is held at 30 (a phone saving power), so the sharp picture costs nothing
    paceDone = true;
    if (Math.abs(mean - 33.3) < 1.5 && work < 8) { Q = LEVELS[level = 1]; sizeCanvas(); }
  }
  for (const type of ['pointermove', 'pointerdown', 'wheel', 'scroll', 'keydown', 'touchstart']) window.addEventListener(type, () => { lastTouch = performance.now(); }, { passive: true, capture: true });

  /* ---------- go ---------- */

  window.addEventListener('resize', resize);
  resize();
  showFound();
  if (Read.open > 0) follow(); else startIntro();                // coming back to the middle of the page: no opening
  requestAnimationFrame(frame);

  // lets the page be driven by hand when the tab is in the background
  const R = Math.round;
  window.__cosmos = {
    step(seconds) { let left = seconds; while (left > 0) { const d = Math.min(1 / 60, left); step(d); left -= d; } },
    goto(id) { skipIntro(); if (id === 'top') Read.leave(); else Read.goTo(id, true); Read.measure(); },
    setTime(y) { intro = null; setTime(y); },
    sun(a) { sunA = a; },
    toggle(id) { return toggle(id); },
    send(th) { const a = nearestAnimal(th); if (a) { a.mode = 'goto'; a.goal = th; a.mark = 1; } },
    comet(kind) { if (cometB) launch(false, kind || null, true); },
    big() { if (cometB) launch(true, null, true); },
    land() { for (const c of comets) if (c.ph === 'fly') c.t = Math.max(c.t, 0.97); },
    hungry() { for (const a of animals) if (a.sp.bold) a.hungry = 0; },
    probe() { return { sunLab: sunLab && sunLab.map(R), belt: [0, 0.5, 1].map((u) => (beltAt(u) || []).map(R)), line: animals.map((a) => ({ kind: a.kind, ph: a.ph, u: +a.u.toFixed(2), at: [R(a.x), R(a.y)], xf: a.xf && [R(a.xf.ax), R(a.xf.ay), +a.xf.phi.toFixed(2)], hip: a.J.hip && a.J.hip.map(R) })) }; },
    point(x, y) { ptr.x = x; ptr.y = y; },
    freeze(v) { frozen = v !== false; },
    level(n) { level = n; Q = LEVELS[n]; sizeCanvas(); },
    state() {
      return {
        T, place: Read.place, open: +open.toFixed(3), reading: selected && selected.item.id, quality: { level, dpr: +DPR.toFixed(2) }, S: R(S), cx: R(cx), cy: R(cy), rx: R(rx), ry: R(ry), sun: [R(sunX), R(sunY)],
        laws: items.map((it) => it.id + ':' + law[it.id].a.toFixed(2)),
        knots: CROSSINGS.filter((c) => c.shown > 0.5).map((c) => ({ key: c.key, x: R(c.x), y: R(c.y) })),
        moons: ring.map((e) => ({ id: e.item.id, x: R(e.x), y: R(e.y) })),
        cars: cars.map((c) => ({ n: c.n, ph: c.ph, dir: c.dir, v: +c.v.toFixed(3), th: +c.th.toFixed(2), x: R(c.sx), y: R(c.sy), warn: +c.warn.toFixed(2) })),
        animals: animals.map((a) => ({ kind: a.kind, ph: a.ph, mode: a.mode, th: +a.th.toFixed(2), x: R(a.x), y: R(a.y), rig: +a.rigP.toFixed(2) })),
        builders: builders.map((b) => ({ ph: b.ph, mode: b.mode, th: +b.th.toFixed(2), x: R(b.x), y: R(b.y), job: b.job ? (b.job.house ? 'house' : 'tree') : null })), eggs: eggs.length,
        houses: HOUSES.map((h) => h.state + (h.state === 'build' ? ':' + h.b.toFixed(2) : '')), trees: TREES.map((t) => t.state + (t.state === 'grow' ? ':' + t.rg.toFixed(2) : '')),
        comets: comets.map((c) => ({ ph: c.ph, x: R(c.x), y: R(c.y), big: c.big, t: +c.t.toFixed(2), tgt: c.tgt ? c.tgt.name : null, shown: +c.shown.toFixed(2), burn: c.burn, tail: c.hist.length })),
        wreck: wreck ? { ph: wreck.ph, front: +wreck.front.toFixed(2) } : null, air: +airK.toFixed(2),
        vocs: vocs.length, cleaned, events: events.slice(-8), hover: hover && hover.kind, galaxy: G ? G.mode : 'none',
        stars: G ? G.bodies.map((b) => ({ id: b.id, x: R(b.sx), y: R(b.sy) })) : [],
      };
    },
  };
})();
