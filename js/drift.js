/* The river, unrolled. On the first screen it is wound up in the planet; whoever goes in unwinds it: it leaves the planet, runs along the top of
   the page and down beside the papers, and the planet keeps only the stars of the papers. It drifts on by itself. Scrolling gives it a push:
   it moves with the page, the near stars more than the far ones, and glides on for a while. Nothing in it flashes or falls.
   The picture of the paper being read lies behind two panes of glass; one light rests on the outer rim and slides along it when the page
   is scrolled.
   All of it is drawn by the graphics card on a canvas of its own; the script only hands over the places of the pictures.
   Needs window.Read (read.js); without WebGL, or with ?calm, the pictures simply keep their frames. */
(() => {
  'use strict';

  const canvas = document.getElementById('drift'), Read = window.Read;
  if (!canvas || !Read || /[?&]calm\b/.test(location.search)) return;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const phone = () => window.innerWidth <= 720;

  const VS = `
attribute vec4 aS;                                  // four seeds
attribute vec4 aC;                                  // along -1..1, across -1..1, kind (0 star, 1 star of the frame, 2 haze), a fifth seed
uniform vec4 uView;                                 // width, height, time, light
uniform vec4 uGo;                                   // way drifted, speed, px of a pixel, light over the words
uniform vec4 uBed;                                  // the bed of the river: middle, width; the words: from, to
uniform vec4 uBend;                                 // the turn at the top of the page: its radius (0: none), the height it ends at, where the river leaves the planet, how far down
uniform float uSpan;                                // the length of the river that is kept
uniform vec3 uGap[3];                               // where nothing is written: from, to, how bright the river may be there
uniform float uSmall;                               // 1 on a phone, where the river runs behind the words
uniform vec4 uBox[4];                               // the pictures on the screen: middle, half the size
uniform vec4 uFrom;
uniform vec4 uTo;
uniform vec4 uRing;                                 // the way from one frame to the next 0..1, light of the first, light of the second, how far the light is pushed along the rim
uniform vec3 uTint[2];
varying mediump vec4 vC;
varying mediump vec3 vP;
// the middle of the river at a height; its bends move with it
float bed(float y) {
  float q = y - uGo.x * 0.6, k = uBend.x > 0.0 ? smoothstep(uBend.y, uBend.y + 320.0, y) : 1.0;
  return uBed.x + k * uBed.y * (0.24 * sin(q * 3.93 / uView.y + 0.6 + uView.z * 0.021) + 0.06 * sin(q * 0.0097 + 2.0 - uView.z * 0.034));
}
// a place in the river: s along it, n across; below the turn s is the height on the screen
vec2 path(float s, float n) {
  float e = uBend.y - s, r = uBend.x, arc = r * 1.5708;
  if (r < 1.0 || e <= 0.0) return vec2(bed(s) + n, s);
  n *= mix(1.0, 0.34, smoothstep(0.0, arc + 500.0, e));
  if (e < arc) return vec2(uBed.x - r, uBend.y) + (r + n) * vec2(cos(e / r), -sin(e / r));
  float x = uBed.x - r - (e - arc), d = clamp((uBend.z + 250.0 - x) / 250.0, 0.0, 1.2);
  return vec2(x, uBend.y - r - n + uBend.w * d * d);
}
// how bright the river may be at a height, where nothing is written
float free(float y) {
  float k = 0.0;
  for (int i = 0; i < 3; i++) k = max(k, uGap[i].z * smoothstep(uGap[i].x, uGap[i].x + 46.0, y) * (1.0 - smoothstep(uGap[i].y - 46.0, uGap[i].y, y)));
  return k;
}
// a point on the outline of a picture, out1 outside of it
vec2 edge(vec4 b, float s, float out1) {
  vec2 h = b.zw + out1;
  float l = fract(s) * 4.0 * (h.x + h.y), r = 9.0 + out1;
  vec2 p = l < 2.0 * h.x ? vec2(l - h.x, -h.y) : l < 2.0 * h.x + 2.0 * h.y ? vec2(h.x, l - 2.0 * h.x - h.y) : l < 4.0 * h.x + 2.0 * h.y ? vec2(3.0 * h.x + 2.0 * h.y - l, h.y) : vec2(-h.x, 4.0 * h.x + 3.0 * h.y - l);
  vec2 c = h - r, q = abs(p) - c;                   // round corners
  if (q.x > 0.0 && q.y > 0.0) p = sign(p) * (c + normalize(q) * r);
  return b.xy + p;
}
void main() {
  float z = aS.z, m = aC.w, al, px = uGo.z;
  vec3 col = mix(vec3(0.5, 0.66, 1.0), vec3(0.84, 0.9, 1.0), z);        // the colours of the river in the planet
  vec2 p;
  vP = vec3(aC.xy, aC.z);
  if (aC.z > 1.5) {
    // the haze: large, soft, and so faint that it is only seen as depth
    float h0 = mod(aS.w * uSpan + uGo.x * 0.6, uSpan) - uSpan + uView.y + 300.0, r = (0.3 + 0.35 * z) * uBed.y + 40.0;
    p = path(h0, (aS.y - 0.5) * uBed.y * 0.4) + aC.xy * vec2(r, r * 1.5);
    al = (0.018 + 0.024 * aS.x) * (1.0 + 1.6 * uSmall * free(h0)) * smoothstep(0.0, 200.0, h0 - uView.y - 300.0 + uSpan); col = mix(vec3(0.26, 0.36, 0.78), vec3(0.5, 0.66, 1.0), aS.x * 0.6);
    if (h0 < uBend.y) al *= 0.45;
  } else if (aC.z < 0.5) {
    float depth = 0.32 + 0.86 * z * z, s = mod(aS.w * uSpan + uGo.x * depth, uSpan) - uSpan + uView.y + 60.0, g = aS.y * 2.0 - 1.0;
    // nearly all of them in the river, dense in the middle; a few anywhere
    float n = uBed.y * mix(g * 0.1 + g * g * g * 0.1 + g * g * g * g * g * 0.24, g * 0.1 + g * g * g * g * g * 0.32, uSmall);
    n += sin(uView.z * 0.19 + aS.w * 41.0) * 5.0 * depth + uGo.y * 0.05 * depth * sin((s - uGo.x * 0.6) * 0.0052 + z * 2.0);
    vec2 at = aS.x < 0.95 ? path(s, n) : vec2(aS.y * uView.x, s);
    float x = at.x, y = at.y + cos(uView.z * 0.16 + aS.x * 37.0) * 4.0 * depth;
    col = mix(col, vec3(1.0, 0.78, 0.52), step(0.88, fract(m * 17.3)) * 0.6);
    float big = step(0.993, m), wide = 1.05 + 0.85 * z * z * z + 1.1 * step(0.95, m) + 6.0 * big;
    al = 1.6 * (0.2 + 0.5 * z * z * z + 0.3 * step(0.95, m)) * (0.8 + 0.2 * sin(uView.z * (0.4 + 0.7 * z) + aS.w * 90.0));
    // over the words nothing bright and nothing large
    float words = smoothstep(uBed.z - 30.0, uBed.z + 10.0, x) * (1.0 - smoothstep(uBed.w, uBed.w + 90.0, x)) * (1.0 - free(y));
    if (uBend.x > 0.0) words *= smoothstep(uBend.y - uBend.x + 34.0, uBend.y - uBend.x + 60.0, y);
    al = mix(al, min(al * uGo.w, uGo.w * 0.5), words); wide = mix(wide, min(wide, 1.3), words); big *= 1.0 - step(0.5, words);
    // it comes out of the planet, thin and faint at first
    if (uBend.x > 0.0) al *= mix(1.0, smoothstep(uBend.z, uBend.z + 190.0, x), step(s, uBend.y));
    // the pictures lie in front of it
    for (int i = 0; i < 4; i++) { vec2 d = abs(vec2(x, y) - uBox[i].xy) - uBox[i].zw; al *= smoothstep(9.0, 26.0, max(d.x, d.y)); }
    float w = max(wide, px * 1.6);
    p = vec2(x, y) + aC.xy * vec2(w, w * min(1.6, 1.0 + abs(uGo.y) * depth * 0.004));
    al *= min(1.0, wide / w);
    vP.z = big * 0.4;
  } else {
    // the frame: one light on the rim of the outer pane
    float u = uRing.x, gone = u < 0.5 ? u * 2.0 : 2.0 - u * 2.0;
    vec4 b = u < 0.5 ? uFrom : uTo;
    float s = 0.012 + uRing.w * 0.25 + aC.x * 60.0 / (4.0 * (b.z + b.w + 21.0));
    vec2 c = edge(b, s, 10.0), d = edge(b, s + 0.0006, 10.0) - c, dir = d / max(length(d), 0.0001);
    float w = max(1.3, px * 1.6);
    p = c + vec2(-dir.y, dir.x) * aC.y * w;
    col = mix(u < 0.5 ? uTint[0] : uTint[1], vec3(1.0), 0.72);
    al = (u < 0.5 ? uRing.y : uRing.z) * (1.0 - gone) * 0.95 * min(1.0, 1.3 / w);
    vP.z = 1.0;
  }
  al *= uView.w;
  vC = vec4(col, al);
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}`;
  const FS = `
precision mediump float;
varying mediump vec4 vC;
varying mediump vec3 vP;
uniform mediump float uEdge;                        // how far in from the left edge of the canvas the haze has faded in
void main() {
  float d = dot(vP.xy, vP.xy), a;
  if (vP.z > 1.5) a = max(0.0, exp(-d * 3.2) - 0.0408) * smoothstep(0.0, uEdge, gl_FragCoord.x);        // haze
  else if (vP.z > 0.9) { float k = 1.0 - vP.x * vP.x; a = (1.0 - vP.y * vP.y) * k * k; }      // the light on the rim
  else if (vP.z > 0.1) a = max(0.0, exp(-d * 34.0) + 0.16 * (exp(-d * 4.5) - 0.0111));       // a bright star and its glow
  else a = max(0.0, exp(-d * 3.4) - 0.0334);                    // a star is a small Gaussian
  // a little noise, or the haze would show steps
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  gl_FragColor = vec4(max(vec3(0.0), vC.rgb * min(1.0, a * vC.a) + (vP.z > 1.5 ? n / 255.0 : 0.0)), 0.0);      // light only: it is added to what is behind it
}`;

  // a light of the frame bends around the corners, so it is made of pieces; everything else is one square
  const small = phone(), N = small ? 1500 : 8000, M = 1, FOG = small ? 7 : 18, ALL = M + FOG + N, SEG = 14;
  let gl = null, U = null, ok = false, w = 1, h = 1, left = 0, top = 0, ratio = 1;
  function setup() {
    if (gl.isContextLost()) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; } return s; };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS), p = gl.createProgram();
    if (!vs || !fs) return;
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); return; }
    let st = 20261222;
    const rnd = () => { st = Math.imul(st ^ st >>> 15, 1 | st) + 0x6D2B79F5 | 0; let t = st ^ st >>> 7; t = Math.imul(t ^ t >>> 14, 61 | t); return ((t ^ t >>> 12) >>> 0) / 4294967296; };
    const v = new Float32Array((M * (SEG + 1) + (FOG + N) * 2) * 16), ix = new Uint16Array((M * SEG + FOG + N) * 6);
    let q = 0, n = 0;
    for (let i = 0; i < ALL; i++) {
      // the frame first, then the haze, then the stars, so that a slow machine can leave out the last of them
      const kind = i < M ? 1 : i < M + FOG ? 2 : 0, seg = kind === 1 ? SEG : 1, s = [rnd(), rnd(), rnd(), rnd()], c = rnd();
      for (let k = 0; k <= seg; k++) for (const across of [-1, 1]) { v.set([s[0], s[1], s[2], s[3], k / seg * 2 - 1, across, kind, c], q * 8); q++; }
      for (let k = seg; k > 0; k--) { const e = q - k * 2; ix.set([e - 2, e - 1, e, e, e - 1, e + 1], n); n += 6; }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gl.useProgram(p);
    for (const [name, off] of [['aS', 0], ['aC', 16]]) { const l = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, off); }
    U = {};
    for (const n of ['uView', 'uGo', 'uBed', 'uBend', 'uSpan', 'uBox', 'uGap', 'uSmall', 'uEdge', 'uFrom', 'uTo', 'uRing', 'uTint']) U[n] = gl.getUniformLocation(p, n);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
    ok = true; document.documentElement.classList.add('has-drift');
  }
  function open() {
    if (gl) return;
    try { gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) { gl = {}; return; }
    setup();
    canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); ok = false; });
    canvas.addEventListener('webglcontextrestored', setup);
  }

  /* ---------- the state of things ---------- */

  const boxes = new Float32Array(16), spots = new Float32Array(9), tints = new Float32Array(6), NOWHERE = [-1e4, -1e4, 1, 1];
  const calm = 9;
  let running = false, last = 0, time = 0, way = 0, v = 0, light = 0, late = 0, seen = 0, share = 1, slide = 0;
  let from = null, to = null, ringT = 1;
  function size() {
    const strip = phone();
    left = strip ? 0 : Math.round(Read.bed.r ? Read.bed.from : Math.max(0, Read.dock.w - 40)); top = strip ? Read.dock.h : 0;
    w = Math.max(1, document.documentElement.clientWidth - left); h = Math.max(1, window.innerHeight - top);
    ratio = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(3.2e6 / (w * h)));      // on a very large window soft stars need no more than this
    const pw = Math.round(w * ratio), ph = Math.round(h * ratio);
    canvas.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px;display:block`;
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  }
  // the picture on the canvas right now
  const place = (f, y0) => (f ? [f.x + f.w / 2 - left, f.y + f.h / 2 - y0 - top, f.w / 2, f.h / 2] : NOWHERE);

  function frame(now) {
    if (Read.place === 'home' && light < 0.01) { stop(); return; }
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const gap = now - last, dt = Math.min(0.05, Math.max(0.001, gap / 1000));
    const rest = Math.abs(v) < 12 && Read.speed === 0 && ringT >= 1 && light > 0.99;
    if (rest && gap < 30) return;                                   // at rest 30 pictures a second are plenty
    last = now;
    if (!rest && gap < 250) { seen++; if (gap > 27) late++; if (seen >= 50) { if (late > 28) share = Math.max(0.3, share * 0.6); seen = late = 0; } }
    time += dt;
    const inside = Read.place === 'text' || (Read.place === 'in' && Read.open > 0.6);
    light += ((inside ? 1 : 0) - light) * (1 - Math.exp(-dt * (inside ? 1.8 : 9)));
    if (inside && light > 0.99) light = 1;
    // the push: it takes up some of the speed of the page, softly, and loses it slowly; then it drifts on, away from the planet
    const push = Read.place === 'text' ? clamp(-Read.speed * 0.2, -300, 300) : Read.place === 'in' ? 150 : 0, more = Math.abs(push) > Math.abs(v) || push * v < 0;
    v += ((more && push ? push : calm) - v) * (1 - Math.exp(-dt * (more && push ? 3.6 : 0.8)));
    way += v * dt;
    const to2 = clamp(-v / 200, -1, 1) * (Math.abs(v) > 14 ? 1 : 0); slide += (to2 - slide) * (1 - Math.exp(-dt * (Math.abs(to2) > Math.abs(slide) ? 4 : 1.6)));
    const y0 = window.scrollY, figs = Read.figs;

    // the frame of the next picture gathers once the page is slow enough to see it
    const on = Read.place === 'text' ? figs.find((f) => f.el.parentNode === Read.row) || null : Read.place === 'in' ? undefined : null;
    if (on !== undefined && on !== to && Math.abs(Read.speed) < 500) { from = ringT > 0.5 ? to : from; to = on; ringT = from ? 0 : 0.42; if (from === to) { from = null; ringT = 1; } }
    if (ringT < 1) ringT = Math.min(1, ringT + dt / 2.1);
    for (const f of figs) { const lit = f === to && ringT > 0.5; if (lit !== f.lit) { f.lit = lit; f.el.classList.toggle('is-lit', lit); } }

    if (!ok) return;
    let n = 0, side = null;
    boxes.fill(-1e4);
    for (const f of figs) {
      const b = place(f, y0);
      if (n < 4 && b[1] - b[3] < h + 40 && b[1] + b[3] > -40) boxes.set(b, n++ * 4);
      if (f.side) side = f;
    }
    const bed = Read.bed, turn = bed.y + bed.r - y0;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(U.uView, w, h, time, light);
    gl.uniform4f(U.uGo, way, v, 1 / ratio, bed.words ? 0.3 : 0.6);
    gl.uniform4f(U.uBed, bed.x - left, bed.w, bed.words ? side.x - left : -1e4, bed.words ? bed.words - left : 1e4);
    gl.uniform4f(U.uBend, bed.r, turn, bed.from - left, bed.dip); gl.uniform1f(U.uSpan, h + 120 + (bed.r ? bed.x + bed.r : 0));
    let k = 0; spots.fill(0);
    for (const [a0, a1] of Read.gaps) if (k < 3 && a1 - y0 - top > 0 && a0 - y0 - top < h && a1 - a0 > 60) spots.set([a0 - y0 - top, Math.min(a1 - y0 - top, h + 400), a1 > 9e5 ? 1 : 0.6], k++ * 3);
    gl.uniform3fv(U.uGap, spots); gl.uniform1f(U.uSmall, bed.words ? 0 : 1); gl.uniform1f(U.uEdge, left ? 260 * ratio : 1); gl.uniform4fv(U.uBox, boxes);
    const a = place(from, y0), b = place(to, y0), white = [1, 1, 1];
    gl.uniform4f(U.uFrom, a[0], a[1], a[2], a[3]); gl.uniform4f(U.uTo, b[0], b[1], b[2], b[3]);
    gl.uniform4f(U.uRing, ringT, from ? 1 : 0, to ? 1 : 0, slide);
    tints.set(from ? from.c : white, 0); tints.set(to ? to.c : white, 3); gl.uniform3fv(U.uTint, tints);
    gl.drawElements(gl.TRIANGLES, (M * SEG + FOG + Math.round(N * share)) * 6, gl.UNSIGNED_SHORT, 0);
  }
  function start() {
    if (running) return;
    running = true; open(); size();
    last = performance.now(); from = to = null; ringT = 1; v = calm; light = 0;
    requestAnimationFrame(frame);
  }
  function stop() {
    running = false; canvas.style.display = 'none';
    for (const f of Read.figs) { f.lit = false; f.el.classList.remove('is-lit'); }
  }
  Read.onChange(() => { if (!running && (Read.place === 'text' || (Read.place === 'in' && Read.open > 0.5))) start(); });
  window.addEventListener('resize', () => { if (running) size(); });
  // the graphics card gets its program in a quiet moment, not in the middle of the motion
  const early = () => { if (!gl) open(); };
  if (window.requestIdleCallback) requestIdleCallback(early, { timeout: 4000 }); else setTimeout(early, 1500);
  if (Read.place === 'text') start();
  window.Drift = { get ok() { return ok; }, state: () => ({ v: Math.round(v), way: Math.round(way), light: +light.toFixed(2), ring: +ringT.toFixed(2), on: to && to.id, share, ok, running }) };
})();
