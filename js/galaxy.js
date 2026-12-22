/* The water inside the World's planet: a river of stars across a dark lake, fitted into the planet and driven by world.js.
   The river is the timeline. It rises far off in 2022 and reaches the near shore now; every paper is a star floating on it.
   Stars drift with the current, spray off the banks and ripple where they are touched; the sun (LoFT-GS) lays a path of
   glitter across the water. The edge is loose, not a clean circle.
   WebGL on its own canvas under the 2D stage; a light 2D fallback without WebGL. The wide soft light on the water is most of
   the pixels and none of the detail, so it is drawn small, now and then, and stretched over the lake.
   API: window.WorldGalaxy.create(canvas) -> { mode, bodies, byId, slotOf, resize(W, H, dpr, stars), draw(view) }
   stars: how many of the stars to draw, 0..1 */
(() => {
  'use strict';

  const C = window.COSMOS;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const STRIDE = 12;

  /* the river's middle line, in the window's own units (the unit disc): from its source (s = 0, far) to its mouth (s = 1, near) */
  function river(s, out) {
    const y = -0.8 + 1.95 * Math.pow(Math.max(s, 0), 1.25), near = clamp((y + 1) / 2, 0, 1);
    out[0] = (0.36 * Math.sin(s * 7.4 + 0.5) + 0.11 * Math.sin(s * 16 + 1.4)) * (0.35 + 0.65 * near) + 0.08 * (s - 0.5);
    out[1] = y;
    return out;
  }
  const rwidth = (s) => 0.05 + 0.3 * Math.pow(Math.max(s, 0), 1.15);

  // years to places on the river: 2026 holds most of the work, so it gets most of the river
  const T0 = C.span[0], NOW = C.now;
  const SLOT = {};                                  // every paper with a job gets its place, evenly along the lower river, the newest nearest
  C.works.concat(C.minor).filter((w) => w.law).sort((p, q) => p.born - q.born).forEach((w, i, all) => { SLOT[w.id] = all.length > 1 ? lerp(0.42, 0.94, i / (all.length - 1)) : 0.7; });
  const knots = (() => {
    const k = [[T0, 0], [T0 + 1, 0.09], [T0 + 2, 0.17], [T0 + 3, 0.25], [T0 + 4, 0.36]];
    for (const it of C.works.concat(C.minor)) if (SLOT[it.id] != null && it.law) k.push([it.born, SLOT[it.id]]);
    k.sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const p of k) {
      const last = out[out.length - 1];
      if (p[0] >= NOW || p[1] >= 1) continue;
      if (last && (p[0] <= last[0] || p[1] <= last[1])) continue;
      out.push(p);
    }
    out.push([NOW, 1]);
    return out;
  })();
  function slotOf(t) {
    if (t <= knots[0][0]) return 0;
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i - 1], b = knots[i];
      if (t <= b[0]) return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
    }
    return 1;
  }

  const COOL = [0.5, 0.66, 1], PALE = [0.84, 0.9, 1], DEEP = [0.26, 0.36, 0.78], WARM = [1, 0.78, 0.52];
  const AMBER = mix3(hex(C.origin.color), [1, 0.68, 0.34], 0.4);

  /* ---------- the stars that stand for papers, floating on the river ---------- */

  const bodies = [], byId = {};
  function body(item, o) {
    const b = Object.assign({ item, id: item.id, glint: 0, pulse: 0.05, alpha: 0.85, sx: -1e4, sy: -1e4 }, o);
    b.idx = bodies.length;
    bodies.push(b); byId[b.id] = b;
    return b;
  }
  body(C.me, { at: 0.012, bornS: -1, sprite: 46, alpha: 1, pulse: 0.03, col: [1, 0.88, 0.7], me: true });
  body(C.origin, { at: slotOf((C.origin.born + (C.origin.until || C.origin.born)) / 2), bornS: slotOf(C.origin.born), sprite: 30, col: AMBER });
  const inRiver = C.works.concat(C.minor).filter((w) => SLOT[w.id] != null && w.law).sort((a, b) => a.born - b.born);
  for (const w of inRiver) {
    const forming = w.status === 'forming';
    body(w, { at: slotOf(w.born), bornS: slotOf(w.born), forming, sprite: forming ? 40 : 96, glint: forming ? 0 : 1, pulse: forming ? 0.12 : 0.03, alpha: forming ? 0.85 : 1, col: hex(w.color) });
  }

  /* ---------- particles ---------- */

  const small = Math.min(screen.width || 9999, screen.height || 9999) < 700 || (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  const q = small ? 0.6 : 1;
  let data = null, count = 0;
  const range = {};                                 // where each kind of particle sits in the buffer: [first, how many]
  (function build() {
    let st = 20261218;
    const rnd = () => {
      st = st + 0x6D2B79F5 | 0;
      let t = Math.imul(st ^ st >>> 15, 1 | st);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    const g = () => { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * rnd()); };
    const n = { water: 12000 * q | 0, river: 13000 * q | 0, spray: 6000 * q | 0, fog: 1100 * q | 0, sheen: 700 * q | 0 };
    const cap = n.water + n.river + n.spray + n.fog + n.sheen + bodies.length * 400;
    data = new Float32Array(cap * STRIDE);
    const put = (a0, a1, a2, a3, born, seed, size, kind, c, a) => {
      if (count >= cap) return;
      const o = count++ * STRIDE;
      data[o] = a0; data[o + 1] = a1; data[o + 2] = a2; data[o + 3] = a3;
      data[o + 4] = born; data[o + 5] = seed; data[o + 6] = size; data[o + 7] = kind;
      data[o + 8] = c[0]; data[o + 9] = c[1]; data[o + 10] = c[2]; data[o + 11] = a;
    };
    const mark = (name, first) => { range[name] = [first, count - first]; };
    let first = count;
    // the lake: loose stars over all of it, a little denser near the river
    for (let i = 0; i < n.water; i++) {
      let x, y;
      do { x = rnd() * 2.3 - 1.15; y = rnd() * 2.16 - 1.08; } while (x * x + y * y > 1.25);
      put(x, y, 0.006 + 0.02 * rnd(), 0.01 + 0.03 * rnd(), -1, rnd(), 1.1 + Math.pow(rnd(), 3) * 2.2, 0, mix3(mix3(DEEP, COOL, rnd()), PALE, rnd() * 0.45), (0.16 + 0.4 * rnd()));
    }
    mark('water', first); first = count;
    // the sheen: wide, faint light lying on the water everywhere, so the lake reads as a surface and not as empty space
    for (let i = 0; i < n.sheen; i++) {
      let x, y;
      do { x = rnd() * 2.3 - 1.15; y = rnd() * 2.16 - 1.08; } while (x * x + y * y > 1.25);
      put(x, y, 0.004 + 0.01 * rnd(), 0.02 + 0.05 * rnd(), -1, rnd(), 26 + rnd() * 40, 0, mix3(DEEP, COOL, 0.25 + 0.5 * rnd()), 0.012 + 0.016 * rnd());
    }
    // a soft glow along the river
    for (let i = 0; i < n.fog; i++) put(rnd(), g() * 0.9, 0, 0, -1, rnd(), 22 + rnd() * 30, 4, mix3(COOL, DEEP, rnd()), 0.022 + 0.028 * rnd());
    mark('soft', first); first = count;
    // the river: dense in the middle, frayed at the banks
    for (let i = 0; i < n.river; i++) {
      const off = g() * (rnd() < 0.3 ? 0.35 : 0.7);
      put(rnd(), off, 0.7 + 0.6 * rnd(), g(), -1, rnd(), 1.3 + Math.pow(rnd(), 3) * 2.6, 1, mix3(mix3(COOL, PALE, rnd()), WARM, rnd() < 0.14 ? 0.6 : 0), (0.32 + 0.6 * rnd()) * (1 - 0.35 * Math.min(1, Math.abs(off))));
    }
    mark('river', first); first = count;
    // spray: stars that leave the banks and drift off, like spray over water
    for (let i = 0; i < n.spray; i++) put(rnd(), rnd() < 0.5 ? -1 : 1, rnd(), 0.2 + 0.75 * Math.pow(rnd(), 1.5), -1, rnd(), 1.1 + rnd() * 1.4, 2, mix3(PALE, COOL, rnd()), 0.3 + 0.5 * rnd());
    mark('spray', first); first = count;
    // each paper's star gathers a little cluster
    for (const b of bodies) {
      const m = b.me ? 260 : b.forming ? 260 : 180;
      for (let i = 0; i < m; i++) put(b.at, (b.forming ? 0.05 : 0.025) * Math.abs(g()), rnd() * TAU, (rnd() < 0.5 ? -1 : 1) * (0.1 + 0.25 * rnd()), b.bornS + rnd() * 0.01, rnd(), 1.2 + Math.pow(rnd(), 3) * 1.8, 5, mix3(b.col, [1, 1, 1], rnd() * 0.3), 0.3 + 0.45 * rnd());
    }
    for (const b of bodies) put(b.at, b.idx, b.glint, b.pulse, b.bornS, rnd(), b.sprite, 3, b.col, b.alpha);
    mark('papers', first);
  })();

  /* ---------- shaders ---------- */

  const RIVER = `
vec2 river(float s) {
  float y = -0.8 + 1.95 * pow(max(s, 0.0), 1.25);
  float near = clamp((y + 1.0) * 0.5, 0.0, 1.0);
  return vec2((0.36 * sin(s * 7.4 + 0.5) + 0.11 * sin(s * 16.0 + 1.4)) * (0.35 + 0.65 * near) + 0.08 * (s - 0.5), y);
}
float rwidth(float s) { return 0.05 + 0.3 * pow(max(s, 0.0), 1.15); }
vec2 rnorm(float s) { vec2 t = normalize(river(s + 0.004) - river(s - 0.004)); return vec2(-t.y, t.x); }
` + window.RIVER_TONE;
  const VS = `
attribute vec4 aA;
attribute vec4 aB;
attribute vec4 aCol;
uniform vec2 uCentre;
uniform vec2 uRes;
uniform vec4 uView;
uniform vec2 uRoll;
uniform vec4 uClock;
uniform vec3 uWake[6];
uniform vec2 uStir;
uniform vec4 uRip[4];
uniform vec4 uHot;
uniform vec4 uPick;
uniform vec4 uClip;
uniform vec4 uSun;
uniform vec4 uPour;
uniform vec2 uMouth;
uniform vec4 uRow[16];                               // points of the way out: where, how wide it is there, which way it goes
uniform vec4 uLens;
uniform vec3 uEye;                                  // the eye of the river: half its width in parts of the window's, 1 while the pointer is on it, how far its ring has turned
varying mediump vec4 vCol;
varying mediump float vKind;
${RIVER}
void main() {
  float born = aB.x, seed = aB.y, size = aB.z, kind = aB.w;
  float t = uClock.x, grown = uClock.y, ft = uClock.w, dpr = uView.y;
  vec3 col = aCol.rgb;
  float alpha = aCol.a, soft = 1.0, wet = 1.0;
  vKind = 0.0;
  vec2 p;
  if (kind < 0.5) {
    // the lake: its stars turn slowly toward the middle, denser the nearer they are
    float q = fract(1.0 - dot(aA.xy, aA.xy) / 1.25 + ft * aA.z * 0.8), r = 1.12 * pow(1.0 - q, 0.62), a = atan(aA.y, aA.x) + 0.9 * log(1.16 / (r + 0.04));
    p = vec2(cos(a), sin(a)) * r + aA.w * vec2(sin(t * 0.25 + seed * 40.0 + r * 2.5), cos(t * 0.21 + seed * 23.0));
    alpha *= smoothstep(0.0, 0.06, q) * (1.0 - smoothstep(0.9, 1.0, q)) * (0.8 + 0.5 * q);
  } else if (kind < 1.5) {
    // both its arms run to the middle: whatever is in the sky is drawn in here
    float u = fract(aA.x * 2.0 + ft * 0.032 * aA.z), s = aA.x < 0.5 ? 0.5 * u : 1.0 - 0.5 * u;
    p = river(s) + rnorm(s) * (aA.y + 0.12 * aA.w * sin(t * 0.7 + seed * 30.0)) * rwidth(s);
    alpha *= smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.95, 1.0, u)) * smoothstep(s, s + 0.03, grown);
    col = mix(col, vec3(1.0, 0.74, 0.44), (1.0 - smoothstep(0.0, 0.3, s)) * 0.65);
    wet = 0.5;
    float mid = aA.y * rwidth(s) / 0.045; alpha *= 1.0 + 1.5 * exp(-mid * mid) * uLens.w;       // on the first screen a bright thread runs down its middle
  } else if (kind < 2.5) {
    float s = aA.x, u = fract(aA.z + ft * 0.05 * (0.6 + fract(seed * 7.0)));
    vec2 n = rnorm(s), tg = vec2(n.y, -n.x);
    p = river(s) + n * aA.y * (rwidth(s) * 0.8 + u * aA.w) - tg * u * aA.w * 0.5 + vec2(sin(u * 5.0 + seed * 20.0), cos(u * 4.0 + seed * 11.0)) * 0.04 * u;
    alpha *= sin(3.14159 * u) * smoothstep(s, s + 0.03, grown);
  } else if (kind < 3.5) {
    p = river(aA.x) + vec2(0.0, 0.012 * sin(t * 0.9 + aA.y * 1.7));
    soft = 0.0; wet = 0.0;
    vKind = 1.0 + aA.z;
    float vis = smoothstep(born, born + 0.025, grown);
    float hov = uPick.y * (1.0 - step(0.5, abs(aA.y - uPick.x)));
    float sel = uPick.w * (1.0 - step(0.5, abs(aA.y - uPick.z)));
    size *= (0.5 + 0.5 * vis) * (1.0 + aA.w * sin(t * 1.4 + seed * 30.0)) * (1.0 + 0.45 * hov + 0.3 * sel);
    alpha *= vis * (1.0 + 0.5 * hov + 0.3 * sel);
  } else if (kind < 4.5) {
    float s = fract(aA.x + ft * 0.006);
    p = river(s) + rnorm(s) * aA.y * rwidth(s);
    alpha *= smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.9, 1.0, s)) * smoothstep(s, s + 0.05, grown);
  } else {
    float a = aA.z + t * aA.w;
    p = river(aA.x) + vec2(0.0, 0.012 * sin(t * 0.9)) + aA.y * vec2(cos(a), sin(a) * 0.6);
    alpha *= smoothstep(born, born + 0.025, grown);
    wet = 0.4;
  }
  float near = clamp((p.y + 1.0) * 0.5, 0.0, 1.0);
  // the water moves: slow bands of light run toward the near shore
  if (wet > 0.0) alpha *= mix(1.0, 0.5 + 0.5 * (0.5 + 0.5 * sin(p.y * 24.0 - t * 1.3 + 2.0 * sin(p.x * 4.0 + t * 0.3) + seed * 3.0)), wet);
  // into the planet, turned a little
  vec2 q = vec2(p.x * uRoll.x - p.y * uRoll.y, p.x * uRoll.y + p.y * uRoll.x);
  // the sun lays a path of glitter on the water
  if (soft > 0.5) {
    float along = dot(q, uSun.xy), perp = abs(q.x * uSun.y - q.y * uSun.x);
    float gl = exp(-perp * perp / (0.004 + 0.022 * near)) * smoothstep(-0.95, 0.9, along) * uSun.z;
    float flick = step(0.55, fract(sin(seed * 91.7 + floor(t * 6.0 + seed * 17.0)) * 43758.5));
    alpha *= 1.0 + gl * (0.5 + 2.6 * flick);
    col = mix(col, vec3(1.0, 0.86, 0.6), clamp(gl * 0.8 + 0.16 * uSun.z * smoothstep(0.2, 1.0, along), 0.0, 1.0));
  }
  vec2 px = uCentre + q * uView.x;
  // before they pour out the stars draw together and turn around the middle
  if (uPour.y > 0.0) {
    float rl = length(q), tn = uPour.y * (1.5 - 0.8 * min(rl, 1.0)), k = 1.0 - uPour.y * 0.3 * rl;
    px = uCentre + vec2(q.x * cos(tn) - q.y * sin(tn), q.x * sin(tn) + q.y * cos(tn)) * uView.x * k;
    alpha *= 1.0 + 0.9 * uPour.y;
  }
  if (soft > 0.5 && uView.w > 0.5) {               // only while the water is being touched
    for (int i = 0; i < 4; i++) {
      vec2 d = px - uRip[i].xy;
      float dl = length(d) + 0.001, rr = uRip[i].z * 210.0 * dpr;
      float bq = (dl - rr) / (26.0 * dpr);
      float band = exp(-bq * bq) * uRip[i].w * exp(-uRip[i].z * 0.9);
      px += d / dl * band * 10.0 * dpr;
      alpha *= 1.0 + band * 2.0;
    }
    for (int i = 0; i < 6; i++) {
      vec2 d = px - uWake[i].xy;
      float g = exp(-dot(d, d) * uStir.x) * uWake[i].z;
      px += normalize(d + vec2(0.001, 0.0)) * (g * uStir.y);
    }
    vec2 h = uHot.xy - px;
    px += h * (exp(-dot(h, h) * uHot.w) * 0.3 * uHot.z);
  }
  // in the middle the river parts around its eye, the way light bends around something heavy: that is the way in
  if (uLens.w > 0.0) {
    float k = uLens.w * uLens.w * (3.0 - 2.0 * uLens.w);
    vec2 d = (px - uLens.xy) / uLens.z;
    float hot = uEye.y, R = uEye.x, l = length(d) + 0.0001;
    float h1 = fract(seed * 43.7 + aA.x * 5.3), h2 = fract(seed * 17.9 + aA.y * 8.1), h3 = fract(seed * 71.3 + aA.z * 3.7), h4 = fract(h1 * 91.7 + h3 * 13.1);
    float grain = step(0.5, soft) * (1.0 - step(6.0, size));
    vec3 ice = vec3(0.62, 0.76, 1.0);
    // two arms, and the river comes in along both; the nearer the middle, the narrower they are
    float arm = d.y < 0.0 ? -1.0 : 1.0, axis = arm * 1.5708 + (arm > 0.0 ? 0.22 : 0.0), o = sqrt(l * l + R * R * 0.02);
    float off = mod(atan(d.y, d.x) - axis + 3.14159, 6.28318) - 3.14159;
    off *= mix(1.0, h4 < 0.62 ? 0.46 : 1.0, exp(-l * l / (R * R * 1.6)));      // not all of them: between the arms it is never quite empty
    if (grain * step(h1, 0.2) > 0.5) {
      arm = h3 < 0.5 ? -1.0 : 1.0; axis = arm * 1.5708 + (arm > 0.0 ? 0.22 : 0.0);
      float u = fract(h2 + uEye.z * (0.16 + 0.1 * h4));
      o = R * 1.75 * exp(-u * 2.2); l = o;
      float g = h4 * 2.0 - 1.0; off = g * (0.16 + 0.75 * g * g);
      alpha = mix(alpha, (0.35 + 0.55 * fract(h1 * 137.0)) * smoothstep(0.0, 0.14, u) * smoothstep(0.0, 0.1, 1.0 - u), k); size = mix(size, min(size, 2.0 * uView.y), k);
      col = mix(col, h4 < 0.88 ? ice : vec3(1.0, 0.85, 0.62), 0.55 * k);
    }
    float x = 1.3 * R / o, a = axis + off + (2.1 + 0.2 * hot) * log(1.0 + x * x), n = o / R;
    // brightest where the arms begin to wind, and from there fading into the middle; quietest behind the word
    vec2 to = vec2(cos(a), sin(a)) * o, q = to / (R * vec2(0.62, 0.2));
    float ridge = (n - 1.15) / 0.55;
    alpha *= mix(1.0, (1.0 + grain * 1.7 * exp(-ridge * ridge)) * smoothstep(0.0, 1.0 - 0.2 * hot, n) * (1.0 - 0.7 * exp(-dot(q, q))), k);
    if (soft > 0.5 && size > 6.0) alpha *= mix(1.0, smoothstep(0.4, 2.0, n), k);
    size *= mix(1.0, 0.55 + 0.45 * smoothstep(0.1, 1.1, n), k * grain);
    col = mix(col, ice, 0.4 * exp(-ridge * ridge) * grain * k);
    px = mix(px, uLens.xy + to * uLens.z, k);
  }
  // a loose edge, not a clean circle
  vec2 dc = px - uClip.xy;
  float ang = atan(dc.y, dc.x);
  float edge = uClip.z + uView.x * (0.035 * sin(3.0 * ang + t * 0.15) + 0.025 * sin(7.0 * ang - t * 0.11 + 1.3) + 0.012 * sin(13.0 * ang + t * 0.2 + seed));
  float inside = 1.0 - smoothstep(edge, edge + uClip.w - uClip.z, length(dc));
  // the river is unrolled beside the papers: nothing of it stays behind but the stars of the papers
  bool leaves = uPour.x > 0.0 && size < 6.0 && fract(seed * 13.73 + aA.x * 3.1) < 0.72;
  if (soft > 0.5 && !leaves) alpha *= 1.0 - smoothstep(0.0, 0.75, uPour.z);
  // most of the small stars run out, in three strands, through the mouth to where the text comes up, burn out there, and are back in the river
  if (uPour.x > 0.0 && soft > 0.5 && size < 6.0) {
    float h = fract(seed * 13.73 + aA.x * 3.1), h2 = fract(seed * 71.3 + aA.y * 5.7), h3 = fract(h * 97.1 + h2 * 3.7);
    if (h < 0.72) {
      float u = uPour.x * 1.9 - h * 0.72;
      if (u >= 1.0) alpha *= uPour.w > 0.5 ? 0.0 : smoothstep(1.0, 1.35, u);
      else if (u > 0.0) {
        // out through the mouth, and then along the bed, each to its own place in it, so that nothing flies across the words
        float w = h3 * 15.0 * smoothstep(0.24, 1.0, u), f = min(floor(w), 14.0), q1 = w - f, q2 = q1 * q1, q3 = q2 * q1, hump = u * (1.0 - u) * 4.0, off = fract(h2 * 2.999) - 0.5;
        vec4 a = uRow[int(f)], b = uRow[int(f) + 1];
        float leg = distance(a.xy, b.xy);
        vec2 ta = vec2(cos(a.w), sin(a.w)), tb = vec2(cos(b.w), sin(b.w)), on = normalize(mix(ta, tb, q1) + 0.0001);
        vec2 to = (2.0 * q3 - 3.0 * q2 + 1.0) * a.xy + (q3 - 2.0 * q2 + q1) * leg * ta + (3.0 * q2 - 2.0 * q3) * b.xy + (q3 - q2) * leg * tb;
        to += vec2(on.y, -on.x) * (off * 0.32 + off * off * off * 3.2) * mix(a.z, b.z, q1) * mix(0.6, 1.0, u) + on * (fract(h * 173.3) - 0.5) * leg * 0.5;
        vec2 ax = normalize(uMouth - uCentre + vec2(0.001)), side = vec2(-ax.y, ax.x), c = uMouth + side * (off * 0.24 + off * off * off * 1.1) * uView.x + ax * (h3 - 0.5) * uView.x * 0.3;
        float go = smoothstep(0.16, 0.56, u);
        px = mix(mix(px, c, smoothstep(0.0, 0.42, u)), to, go) - vec2(0.0, 1.0) * go * (1.0 - go) * 0.7 * max(0.0, c.y - to.y) + side * sin(u * 6.5 + h2 * 6.0) * hump * (1.0 - u) * uView.x * 0.08;
        inside = max(inside, smoothstep(0.0, 0.12, u));
        alpha = min(1.0, alpha * (1.0 + 2.0 * hump) + 0.1 * hump) * (1.0 - smoothstep(0.66, 1.0, u));
        vec3 ice = mix(vec3(0.5, 0.66, 1.0), vec3(0.84, 0.9, 1.0), h3); ice = mix(ice, vec3(1.0, 0.78, 0.52), step(0.88, fract(h * 531.7)) * 0.6);
        col = mix(col, tone(ice, 0.2 + 0.053 * w), smoothstep(0.0, 0.62, u));      // on the way it takes the colours of the river, little by little
        size *= 1.0 + (0.7 + 1.1 * step(0.9, h3)) * hump;
      }
    }
  }
  alpha *= inside;
  vCol = vec4(col, alpha);
  if (alpha < 0.003) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
  gl_Position = vec4(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0, 0.0, 1.0);
  gl_PointSize = clamp(size * dpr * uClock.z * (vKind > 0.5 ? 1.0 : mix(0.55, 1.3, near)), 1.0, uView.z);
}`;

  const FS = `
precision mediump float;
varying mediump vec4 vCol;
varying mediump float vKind;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (vKind < 0.5) {
    float a = max(0.0, 1.0 - r2);
    gl_FragColor = vec4(vCol.rgb * (vCol.a * a * a), 1.0);
    return;
  }
  float r = sqrt(r2);
  float core = exp(-r2 * 260.0);
  float halo = exp(-r * 7.0) * 0.5;
  float g = 0.0;
  if (vKind > 1.5) {
    vec2 ac = abs(c);
    core = exp(-r2 * 520.0);
    halo = exp(-r * 11.0) * 0.6;
    g = (exp(-ac.y * 120.0 - ac.x * 2.8) + exp(-ac.x * 120.0 - ac.y * 2.8)) * 0.9;
  }
  float edge = 1.0 - smoothstep(0.6, 1.0, r);
  float a = min(1.0, (core + halo + g) * edge * vCol.a);
  vec3 col = mix(vCol.rgb, vec3(1.0), clamp(core * 1.4 + g * 0.5, 0.0, 1.0));
  gl_FragColor = vec4(col * a, 1.0);
}`;

  // the soft light, stretched from its small picture onto the lake
  const VQ = 'attribute vec2 aP; varying vec2 vT; void main() { vT = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }';
  const FQ = 'precision mediump float; varying vec2 vT; uniform sampler2D uT; void main() { gl_FragColor = vec4(texture2D(uT, vT).rgb, 1.0); }';
  const SMALL = 4, SOFT_EVERY = 3;

  const BG = [5 / 255, 6 / 255, 8 / 255];
  function create(canvas) {
    let gl = null, U = null, maxPt = 64, ctx = null, mode = 'none', dpr = 1, W = 1, H = 1, stars = 1;
    const ATTR = [['aA', 0, -1], ['aB', 4, -1], ['aCol', 8, -1]];     // name, offset, location
    let locP = -1, prog = null, progQ = null, bufP = null, bufQ = null, soft = null, softAge = 99, softKey = '';
    const wakeArr = new Float32Array(18), ripArr = new Float32Array(16), rowArr = new Float32Array(64);
    try { gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    // everything the graphics card has to be given; again if it forgets (a phone does that to a page left in the background)
    function setup() {
      if (gl.isContextLost()) return;                             // not ready yet: the restored event brings us back here
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
        return s;
      };
      const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
      prog = vs && fs ? gl.createProgram() : null;
      if (prog) {
        gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          bufP = gl.createBuffer(); bufQ = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, bufQ); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
          gl.bindBuffer(gl.ARRAY_BUFFER, bufP); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STRIDE), gl.STATIC_DRAW);
          const vq = sh(gl.VERTEX_SHADER, VQ), fq = sh(gl.FRAGMENT_SHADER, FQ);
          progQ = gl.createProgram(); gl.attachShader(progQ, vq); gl.attachShader(progQ, fq); gl.linkProgram(progQ);
          for (const a of ATTR) a[2] = gl.getAttribLocation(prog, a[0]);
          locP = gl.getAttribLocation(progQ, 'aP');
          soft = { tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0 };
          U = {};
          for (const nm of ['uRes', 'uCentre', 'uView', 'uRoll', 'uClock', 'uWake', 'uStir', 'uRip', 'uHot', 'uPick', 'uClip', 'uSun', 'uPour', 'uMouth', 'uRow', 'uLens', 'uEye']) U[nm] = gl.getUniformLocation(prog, nm);
          gl.disable(gl.DEPTH_TEST);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);       // screen: bright where dense, never blown out
          gl.clearColor(BG[0], BG[1], BG[2], 1);
          maxPt = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) || [1, 64])[1];
          mode = 'gl';
        } else console.error(gl.getProgramInfoLog(prog));
      }
    }
    if (gl) {
      setup();
      canvas.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
      canvas.addEventListener('webglcontextrestored', () => { softKey = ''; softAge = 99; setup(); });
    }
    // without WebGL: a sample of the lake and the river, drawn in 2D
    let sample = null;
    if (mode !== 'gl' && !(gl && gl.isContextLost())) {
      ctx = canvas.getContext('2d');
      if (ctx) {
        mode = '2d';
        sample = [];
        for (let i = 0; i < count; i++) {
          const o = i * STRIDE, kind = data[o + 7];
          if (kind > 1.5 || data[o + 6] > 20 || i % 4) continue;
          sample.push({ o, css: 'rgba(' + Math.round(data[o + 8] * 255) + ',' + Math.round(data[o + 9] * 255) + ',' + Math.round(data[o + 10] * 255) + ',' + Math.min(1, data[o + 11] * 1.6).toFixed(3) + ')' });
        }
      }
    }

    // where a point of the window lands on screen, in CSS pixels
    const pt = [0, 0];
    function toScreen(v, x, y, out) {
      const c = Math.cos(v.roll), s = Math.sin(v.roll);
      out.sx = v.cx + (x * c - y * s) * v.R; out.sy = v.cy + (x * s + y * c) * v.R;
      return out;
    }

    function bindParticles() {
      gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, bufP);
      for (const [, off, loc] of ATTR) { if (loc < 0) continue; gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, STRIDE * 4, off * 4); }
    }
    // the view, for a picture of w by h pixels at d pixels per CSS pixel
    function setView(v, w, h, d) {
      gl.viewport(0, 0, w, h);
      gl.uniform2f(U.uRes, w, h);
      gl.uniform2f(U.uCentre, v.cx * d, v.cy * d);
      let touched = v.rip.length || (v.hot && v.hotK > 0.005) ? 1 : 0;
      for (let i = 0; i < 6; i++) { const q0 = v.wake[i]; if (q0.k > 0.004) touched = 1; wakeArr[i * 3] = q0.x * d; wakeArr[i * 3 + 1] = q0.y * d; wakeArr[i * 3 + 2] = q0.k; }
      gl.uniform4f(U.uView, v.R * d, d, maxPt, touched);
      gl.uniform2f(U.uRoll, Math.cos(v.roll), Math.sin(v.roll));
      gl.uniform4f(U.uClock, v.time, v.grown, clamp(v.R / 330, 0.45, 1.25), v.flow);
      if (touched) {
        gl.uniform3fv(U.uWake, wakeArr);
        for (let i = 0; i < 4; i++) { const r = v.rip[i]; ripArr[i * 4] = r ? r.x * d : -1e5; ripArr[i * 4 + 1] = r ? r.y * d : -1e5; ripArr[i * 4 + 2] = r ? r.age : 9; ripArr[i * 4 + 3] = r ? r.k : 0; }
        gl.uniform4fv(U.uRip, ripArr);
        const sig = 46 * d, hs = 60 * d;
        gl.uniform2f(U.uStir, 1 / (sig * sig), 18 * d);
        gl.uniform4f(U.uHot, v.hot ? v.hot.sx * d : 0, v.hot ? v.hot.sy * d : 0, v.hot ? v.hotK : 0, 1 / (hs * hs));
      }
      gl.uniform4f(U.uPick, v.hot ? v.hot.idx : -9, v.hotK, v.sel ? v.sel.idx : -9, v.selK);
      gl.uniform4f(U.uClip, v.cx * d, v.cy * d, v.clip0 * d, v.clip1 * d);
      gl.uniform4f(U.uSun, v.sun[0], v.sun[1], v.light, 0);
      gl.uniform4f(U.uPour, v.pour, v.gather, v.away, v.away > 0 ? 1 : 0);
      gl.uniform4f(U.uLens, v.lens.x * d, v.lens.y * d, v.lens.w * d, v.lens.k);
      if (v.lens.k > 0) gl.uniform3f(U.uEye, v.lens.narrow ? 0.205 : 0.145, v.lens.hot, v.lens.turn);
      if (v.pour > 0) {
        gl.uniform2f(U.uMouth, v.mouth[0] * d, v.mouth[1] * d);
        for (let i = 0; i < 16; i++) { const r = v.rows[i], a = v.rows[Math.max(0, i - 1)], b = v.rows[Math.min(15, i + 1)]; rowArr[i * 4] = r[0] * d; rowArr[i * 4 + 1] = r[1] * d; rowArr[i * 4 + 2] = r[2] * d; rowArr[i * 4 + 3] = Math.atan2(b[1] - a[1], b[0] - a[0]); }
        gl.uniform4fv(U.uRow, rowArr);
      }
    }
    function some(name, k) { const [first, n] = range[name]; gl.drawArrays(gl.POINTS, first, Math.floor(n * k)); }

    function drawGL(v) {
      const w = canvas.width, h = canvas.height, sw = Math.max(1, Math.ceil(w / SMALL)), sh2 = Math.max(1, Math.ceil(h / SMALL));
      bindParticles();
      // the soft light first, into its own small picture: again when the planet moves, or every few frames
      const key = v.cx.toFixed(1) + ',' + v.cy.toFixed(1) + ',' + v.R.toFixed(1);
      if (soft.w !== sw || soft.h !== sh2) {
        soft.w = sw; soft.h = sh2; softAge = 99;
        gl.bindTexture(gl.TEXTURE_2D, soft.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        for (const [p, q0] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, q0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, soft.fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, soft.tex, 0);
      }
      const empty = v.away >= 1 && !v.pour;
      if (!empty && (key !== softKey || ++softAge >= SOFT_EVERY)) {
        softKey = key; softAge = 0;
        gl.bindFramebuffer(gl.FRAMEBUFFER, soft.fb);
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        setView(v, sw, sh2, dpr / SMALL);
        some('soft', 1);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(BG[0], BG[1], BG[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
      setView(v, w, h, dpr);
      if (empty) { some('papers', 1); softAge = 99; return; }
      some('water', stars); some('river', stars); some('spray', stars);
      // the soft light, over the planet's part of the screen only
      const r = v.clip1 * 1.12 * dpr, x0 = Math.max(0, Math.floor(v.cx * dpr - r)), y0 = Math.max(0, Math.floor(h - v.cy * dpr - r));
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, Math.min(w - x0, Math.ceil(r * 2)), Math.min(h - y0, Math.ceil(r * 2)));
      gl.useProgram(progQ); gl.bindBuffer(gl.ARRAY_BUFFER, bufQ);
      for (const [, , loc] of ATTR) { if (loc >= 0 && loc !== locP) gl.disableVertexAttribArray(loc); }
      gl.enableVertexAttribArray(locP); gl.vertexAttribPointer(locP, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, soft.tex); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      bindParticles();
      some('papers', 1);
    }

    const o2 = {};
    function draw2D(v) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'screen';
      const c2 = v.clip1 * v.clip1;
      for (const sp of sample) {
        const o = sp.o, kind = data[o + 7];
        let x, y;
        if (kind < 0.5) { x = data[o]; y = data[o + 1] + 1.08 + v.flow * data[o + 2]; y -= Math.floor(y / 2.16) * 2.16 + 1.08; }
        else {
          let s = data[o] + v.flow * 0.016 * data[o + 2]; s -= Math.floor(s);
          if (s > v.grown) continue;
          river(s, pt); const w = rwidth(s) * data[o + 1]; x = pt[0] + w * 0.7; y = pt[1] + w * 0.7;
        }
        toScreen(v, x, y, o2);
        const dx = o2.sx - v.cx, dy = o2.sy - v.cy;
        if (dx * dx + dy * dy > c2) continue;
        ctx.fillStyle = sp.css; ctx.fillRect(o2.sx - 0.8, o2.sy - 0.8, 1.6, 1.6);
      }
      for (const b of bodies) {
        if (b.bornS > v.grown) continue;
        const r = b.sprite * 0.25 * clamp(v.R / 330, 0.5, 1.2);
        const c = Math.round(b.col[0] * 255) + ',' + Math.round(b.col[1] * 255) + ',' + Math.round(b.col[2] * 255);
        const gr = ctx.createRadialGradient(b.sx, b.sy, 0, b.sx, b.sy, r);
        gr.addColorStop(0, 'rgba(255,255,255,' + b.alpha + ')'); gr.addColorStop(0.12, 'rgba(' + c + ',' + (0.55 * b.alpha) + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(b.sx, b.sy, r, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    return {
      get mode() { return mode; }, bodies, byId, slotOf,
      resize(w, h, d, k) { W = w; H = h; dpr = d; stars = k == null ? 1 : k; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); },
      draw(v) {
        for (const b of bodies) { river(b.at, pt); toScreen(v, pt[0], pt[1] + 0.012 * Math.sin(v.time * 0.9 + b.idx * 1.7), b); }
        if (mode === 'gl') drawGL(v); else if (mode === '2d') draw2D(v);
      },
    };
  }

  window.WorldGalaxy = { create };
})();
