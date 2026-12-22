/* The sky, and the river unrolled.
   On the first screen the sky falls into the planet: two far arms of stars and what is loose between them turn slowly toward the well, hardly
   there far out, clearer the nearer they come; inside, galaxy.js takes them over. The pointer on "See more" draws them a little faster.
   Whoever goes in sees it turned round: now everything comes out of the well. In its middle there is hardly anything; stars turn outward from
   there, gather on their way, leave over the rim as the river, run along the top of the page and down beside the papers. The river always flows
   outward, whatever is done to the page: scrolling only shifts it with the page, the near stars more than the far ones, and makes it a little
   livelier for a while. Nothing in it flashes or falls.
   While a film runs, the river beside it takes on a little of the paper's colour.
   One light rests on the rim of the frame around the picture next to the reading line, and slides along it when the page is scrolled.
   Behind the page a far arm of the river lies across the window, so faint that its stars come and go, one after the other.
   All of it is drawn by the graphics card on a canvas of its own; the script only hands over the places of the pictures.
   Needs window.Read (read.js); without WebGL, or with ?calm, the pictures simply keep their frames. */
(() => {
  'use strict';

  // the colour of the river: the same ice white from end to end, only where it rises (f = 0) a little warmer. galaxy.js uses it too
  window.RIVER_TONE = `
vec3 tone(vec3 c, float f) { return mix(c, vec3(1.0, 0.86, 0.68), 0.4 * (1.0 - smoothstep(0.0, 0.34, f))); }
`;

  const canvas = document.getElementById('drift'), Read = window.Read;
  if (!canvas || !Read || /[?&]calm\b/.test(location.search)) return;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const phone = () => window.innerWidth <= 720;

  const VS = `
attribute vec4 aS;                                  // four seeds
attribute vec4 aC;                                  // along -1..1, across -1..1, kind (0 star, 1 light of the frame, 2 haze, -1 star of the sky, 3 haze of the sky, -2 star where the river rises, 4 haze there), a fifth seed
uniform vec4 uView;                                 // width, height, time, light
uniform vec4 uGo;                                   // way drifted, speed, px of a pixel, light over the words
uniform vec4 uBed;                                  // the bed of the river: middle, width; the words: from, to
uniform vec4 uBend;                                 // the sweep at the top of the page: how high it is (0: none), the height it ends at, where the river leaves the planet, how far down
uniform vec4 uWay;                                  // how long the sweep is, how long the part of it where the river gathers; the writing: the height of its first line, how far to the right it goes
uniform vec2 uLead;                                 // the first lines: how far to the right they go, where they end
uniform vec2 uBand[40];                             // how wide and how bright it is at these points
uniform vec4 uCurve[40];                            // points of the sweep from its lower end back to the planet, for a page that is not scrolled: where, and which way the river goes
uniform float uDraw;                                // how far the whole sky is drawn together at the click
uniform float uSpan;                                // the length of the river that is kept
uniform vec3 uGap[3];                               // where nothing is written: from, to, how bright the river may be there
uniform float uSmall;                               // 1 on a phone, where the river runs behind the words
uniform vec4 uBox[4];                               // the pictures on the screen: middle, half the size
uniform vec4 uFrame;                                // the frame: middle, half the size of the picture in it
uniform vec2 uRing;                                 // its light, how far the light is pushed along the rim
uniform vec3 uTint;
uniform vec4 uPlanet;                               // the planet: middle, radius; the light of the sky
uniform vec4 uFall;                                 // how far the sky has fallen, 1 on the first screen, how hard the well draws, how far the top of the page is scrolled away
uniform vec4 uGlow;                                 // the colour of the paper whose film runs, and how much of it there is
uniform vec3 uGlowY;                                // the height of its picture; where the turn of the river ends while the page is not scrolled; how far the river has flowed, without what scrolling adds
uniform vec4 uName;                                 // what is written under the planet: middle, half the size
varying mediump vec4 vC;
varying mediump vec3 vP;
${window.RIVER_TONE}// the middle of the river at a height; its bends move with it
float bed(float y) {
  float q = y - uGo.x * 0.6, k = uBend.x > 0.0 ? smoothstep(uBend.y, uBend.y + 320.0, y) : 1.0;
  return uBed.x + k * uBed.y * (0.24 * sin(q * 3.93 / uView.y + 0.6 + uView.z * 0.021) + 0.06 * sin(q * 0.0097 + 2.0 - uView.z * 0.034));
}
// the sweep, e back from its lower end; and which way the river goes there
vec2 sweep(float e, out vec2 dir, out vec2 band) {
  float q = clamp(e / uWay.x, 0.0, 1.0) * 39.0, i = min(floor(q), 38.0);
  vec4 c = mix(uCurve[int(i)], uCurve[int(i) + 1], q - i);
  dir = normalize(c.zw); band = mix(uBand[int(i)], uBand[int(i) + 1], q - i);
  return c.xy + vec2(0.0, uBend.y - uGlowY.y);
}
// a place in the river: s along it, n across; below the sweep s is the height on the screen
vec2 path(float s, float n) {
  float e = uBend.y - s;
  if (uBend.x < 1.0 || e <= 0.0) return vec2(bed(s) + n, s);
  vec2 dir, band, p = sweep(e, dir, band);
  return p + vec2(dir.y, -dir.x) * n * band.x;
}
// how bright it is at s, 1 below the sweep
float shine(float s) { vec2 dir, band; sweep(uBend.y - s, dir, band); return band.y; }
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
// the far arm: its middle at x (0..1 across the window), and how much of it can be seen there just now
float arm(float x) { return uView.y * (0.8 - 0.62 * x + 0.09 * sin(x * 5.2 + 0.6) + 0.02 * sin(x * 13.0)); }
float seen(float x) { return 0.55 + 0.45 * sin(x * 8.3 + uView.z * 0.075) * sin(x * 3.7 - uView.z * 0.047 + 1.9); }
// falling into the well: u from 0, far out, to 1, inside it; th its arm. The way is as wide as the window
float radius(float u) { return mix(0.5 * uPlanet.z, uView.y * 0.74, pow(1.0 - u, 0.86)); }
vec2 fall(float u, float th) {
  // each arm comes in from one side of the window and goes round the planet before it is over the rim
  float r = radius(u), k = r / uPlanet.z - 1.0, a = th - (k > 0.0 ? 2.0 * (1.0 - exp(-2.2 * k)) + 0.3 * k : 2.4 * k), wide = clamp(uView.x / uView.y, 0.8, 2.6);
  return uPlanet.xy + r * vec2(cos(a) * mix(1.0, wide, smoothstep(uPlanet.z * 1.15, uView.y * 0.7, r)), sin(a));
}
// where the river rises: l along it from the middle of the well, n across, fan (-1..1) its place in the loose turning cloud it gathers from; r0 is where it leaves the rim, at the angle th.
// It turns the same way as everything that fell in before, and so it already leans to the right when it comes over the rim
vec2 rise(float l, float n, float fan, float r0, float th) {
  vec2 dir, band;
  if (l > r0) { vec2 p = sweep(uWay.x - l + r0, dir, band); return p + vec2(dir.y, -dir.x) * n; }
  float S = uPlanet.z, k = 0.2 * S * S, a = th - 1.6 * (log(1.0 + k / (l * l + 0.004 * S * S)) - log(1.0 + k / (r0 * r0)));
  a += fan * 1.35 * (1.0 - smoothstep(0.05 * S, r0, l));
  sweep(uWay.x, dir, band);
  vec2 e = vec2(cos(a), sin(a)), p = uPlanet.xy + e * l + normalize(mix(vec2(e.y, -e.x), vec2(dir.y, -dir.x), smoothstep(0.5 * r0, r0, l))) * n;
  p.y -= uFall.w * smoothstep(S * 0.85, r0, l);                      // the page goes up and takes the river with it, the planet stays
  return p;
}
// a place of the open sky beside the page
vec2 around(float x, float g, float inArm, float m) { return vec2(x * uView.x, mix(fract(aS.y * 7.31 + m) * uView.y, arm(x) + uView.y * (g * 0.05 + g * g * g * 0.09 + g * g * g * g * g * 0.2), inArm)); }
void main() {
  float z = aS.z, m = aC.w, al, px = uGo.z;
  vec3 col = mix(vec3(0.5, 0.66, 1.0), vec3(0.84, 0.9, 1.0), z);        // the colours of the river in the planet
  vec2 p;
  vP = vec3(aC.xy, aC.z);
  if (aC.z < -0.5 && aC.z > -1.5) {
    // every star has a slow breath of its own, and most of them are nearly out most of the time
    float g = aS.y * 2.0 - 1.0, breath = 0.5 + 0.5 * sin(uView.z * (0.16 + 0.34 * z) + m * 43.0), big = step(0.975, m), inArm = step(aS.w, 0.8);
    vec2 at, dir = vec2(1.0, 0.0);
    float len = 1.0, opened = 1.0 - uFall.y, late = 0.25 * fract(m * 5.3), k = smoothstep(late, 0.75 + late, opened), a0 = 0.0, a1 = 0.0;
    vec2 p0, p1;
    col = mix(col, vec3(1.0, 0.8, 0.58), step(0.9, fract(m * 17.3)) * 0.55);
    // closed: it falls into the well, and at the click all of it closes in
    if (k < 1.0) {
      float u = 1.0 - (1.0 - fract(aS.x + uFall.x * (0.7 + 0.6 * z))) * (1.0 - uDraw * (0.4 + 0.24 * z)), r = radius(u), c = 1.0 - smoothstep(uPlanet.z, uView.y * 0.74, r);
      float th = inArm > 0.5 ? (fract(m * 7.7) < 0.5 ? -1.2 : 1.94) + g * 0.2 + g * g * g * 0.5 : aS.y * 6.2832;
      p0 = fall(u, th); dir = normalize(fall(u + 0.004, th) - p0 + 0.0001);
      len = 1.0 + (0.5 + 1.4 * uFall.z) * c * c + 2.6 * uDraw * (0.4 + 0.6 * z);                    // near the well one sees that they are drawn
      a0 = (0.3 + 0.8 * breath * breath) * (0.4 + 0.6 * z) * mix(0.36, 1.35, c) * mix(0.5, 1.2, inArm) * (1.0 + 0.6 * big) * (1.0 + 0.7 * uDraw);
      a0 *= smoothstep(0.0, 0.05, u) * smoothstep(uPlanet.z * 0.52, uPlanet.z * 0.8, r);
      a0 *= 1.0 - 0.72 * smoothstep(uPlanet.z * 0.92, uPlanet.z, r) * (1.0 - smoothstep(uPlanet.z * 1.12, uPlanet.z * 1.34, r));      // over the land and what stands on it only a breath of them
      at = p0;
    }
    // open: a far arm across the window
    if (k > 0.0) {
      float x = fract(aS.x + uView.z * 0.0014), q = seen(x);
      p1 = around(x, g, inArm, m);
      a1 = (0.16 + 0.95 * breath * breath * breath) * (0.4 + 0.6 * z) * mix(0.7, 0.3 + 1.1 * q, inArm) * (1.0 + 0.7 * big);
      a1 *= smoothstep(0.0, 0.02, x) * (1.0 - smoothstep(0.98, 1.0, x)) * smoothstep(uPlanet.z * 1.02, uPlanet.z * 1.3, distance(p1, uPlanet.xy));
      at = p1;
    }
    al = mix(a0, a1, k);
    // and from the one to the other each flies out from the planet, turning on the way it was turning already
    if (k > 0.0 && k < 1.0) {
      vec2 d0 = p0 - uPlanet.xy, d1 = p1 - uPlanet.xy;
      float r0 = length(d0), r1 = length(d1), t0 = atan(d0.y, d0.x), turn = mod(atan(d1.y, d1.x) - t0 + 2.2, 6.28318) - 2.2, a = t0 + turn * k, r = mix(r0, r1, k), go = 4.0 * k * (1.0 - k);
      vec2 e = vec2(cos(a), sin(a)), way = e * (r1 - r0) + vec2(-e.y, e.x) * r * turn;
      at = uPlanet.xy + e * r; dir = normalize(mix(dir, way / max(length(way), 1.0), min(1.0, k * 8.0)) + 0.0001);
      len = mix(len, 1.0, k) + go * min(4.5, length(way) * 0.006); al = al * (1.0 + 0.5 * go) + 0.1 * go * z;
      al *= smoothstep(uPlanet.z * 0.6, uPlanet.z * 1.1, r);
    }
    al /= sqrt(len);
    // behind the words it is hardly there, behind the pictures not at all
    al *= 1.0 - 0.62 * uView.w * smoothstep(uBed.z - 30.0, uBed.z + 10.0, at.x) * (1.0 - smoothstep(uBed.w, uBed.w + 90.0, at.x));
    for (int i = 0; i < 4; i++) { vec2 d = abs(at - uBox[i].xy) - uBox[i].zw; al *= smoothstep(9.0, 26.0, max(d.x, d.y)); }
    vec2 o = abs(at - uName.xy) - uName.zw; al *= 1.0 - 0.9 * uView.w * (1.0 - smoothstep(0.0, 70.0, max(o.x, o.y)));
    float wide = 0.95 + 0.75 * z * z + 1.3 * big, w = max(wide, px * 1.6);
    p = at + dir * aC.x * w * len + vec2(-dir.y, dir.x) * aC.y * w; al *= min(1.0, wide / w) * uPlanet.w; vP.z = big * 0.2;
    vC = vec4(col, al); gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
    return;
  }
  if (aC.z > 2.5 && aC.z < 3.5) {
    float o = smoothstep(0.0, 1.0, 1.0 - uFall.y), u = fract(aS.w + uFall.x * 0.7), v = 1.0 - (1.0 - u) * (1.0 - 0.45 * uDraw), rr = radius(v), c0 = 1.0 - smoothstep(uPlanet.z * 0.9, uView.y * 0.74, rr);
    float x = fract(aS.w + uView.z * 0.0014) * 1.2 - 0.1, r = uView.y * mix((0.13 + 0.1 * z) * mix(1.5, 0.9, c0), 0.17 + 0.16 * z, o), c = mix(mix(0.35, 1.5, c0) * smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.86, 1.0, u)), 0.2 + seen(x), o);
    vec2 at = mix(fall(v, (aS.y < 0.5 ? -1.2 : 1.94) + (aS.x - 0.5) * 0.5), vec2(x * uView.x, arm(x) + (aS.y - 0.5) * uView.y * 0.1), o);
    p = at + aC.xy * vec2(r * mix(1.7, 1.25, uFall.y), r);
    vC = vec4(mix(vec3(0.24, 0.36, 0.86), vec3(0.42, 0.5, 0.95), aS.x), (0.038 + 0.046 * aS.y) * c * uPlanet.w * (1.0 - 0.45 * uView.w));
    vP.z = 2.0; gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
    return;
  }
  if (aC.z < -1.5 || aC.z > 3.5) {
    // where the river rises
    vec2 o = vec2(uBend.z, uGlowY.y - uBend.x + uBend.w) - uPlanet.xy;
    float r0 = length(o), th = atan(o.y, o.x), all = r0 + 0.85 * uWay.y, depth = 0.32 + 0.86 * z * z, S = uPlanet.z, g = aS.y * 2.0 - 1.0, fan = fract(m * 31.7) * 2.0 - 1.0;
    fan *= 0.3 + 0.7 * fan * fan;
    float l = pow(fract(aS.w + uGlowY.z * depth / (all * 1.4)), 1.4) * all,      // slow and close together in the middle, then faster
       f = 0.22 * l / r0;
    float n = (g * 0.12 + g * g * g * 0.16 + g * g * g * g * g * 0.4) * mix(10.0 + 0.75 * l, uBed.y * 0.34, smoothstep(r0 * 0.55, all, l));
    float lit = smoothstep(f * 0.75, f * 0.75 + 0.25, uView.w) * (1.0 - 0.45 * clamp(uFall.w / 300.0, 0.0, 1.0));
    if (aC.z > 3.5) {
      p = rise(l * 0.86, n * 0.5, fan * 0.5, r0, th); r0 = S * (0.42 + 0.3 * z) * (0.7 + 0.5 * l / all);
      vC = vec4(mix(vec3(0.24, 0.36, 0.8), vec3(0.42, 0.54, 0.95), aS.x), (0.01 + 0.011 * aS.y) * lit * smoothstep(0.0, 0.3, l / all) * (1.0 - smoothstep(0.8, 1.0, l / all)));
      p += aC.xy * r0; vP.z = 2.6;
    } else {
      p = rise(l, n, fan, r0, th); col = mix(col, vec3(1.0, 0.78, 0.52), step(0.88, fract(m * 17.3)) * 0.6);
      float d = distance(p, uPlanet.xy), w = max(1.0 + 0.75 * z * z * z + 0.9 * step(0.96, m), px * 1.6);
      al = 1.6 * (0.2 + 0.5 * z * z * z + 0.3 * step(0.95, m)) * (0.8 + 0.2 * sin(uView.z * (0.4 + 0.7 * z) + aS.w * 90.0));
      al *= mix(0.3, 0.5, smoothstep(0.5 * S, r0, l)) * smoothstep(0.02 * S, 0.6 * S, l) *      // a breath of the river: hardly there in the middle, a little more on the way out
         (1.0 - smoothstep(r0 + 0.15 * uWay.y, all, l));
      al *= 1.0 - 0.12 * smoothstep(S * 0.9, S, d) * (1.0 - smoothstep(S * 1.2, S * 1.42, d));
      vC = vec4(tone(col, f), al * lit); p += aC.xy * w; vP.z = 0.0;
    }
    gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
    return;
  }
  float f = 0.6;                                    // where along the river: 0 in the well, 1 at the foot of the page
  if (aC.z > 1.5) {
    // the haze: large, soft, and so faint that it is only seen as depth
    float h0 = mod(aS.w * uSpan + uGo.x * 0.6, uSpan) - uSpan + uView.y + 300.0, r = (0.3 + 0.35 * z) * uBed.y + 40.0;
    p = path(h0, (aS.y - 0.5) * uBed.y * 0.4) + aC.xy * vec2(r, r * 1.5);
    al = (0.018 + 0.024 * aS.x) * (1.0 + 1.6 * uSmall * free(h0)) * smoothstep(0.0, 200.0, h0 - uView.y - 300.0 + uSpan); col = mix(vec3(0.26, 0.36, 0.78), vec3(0.5, 0.66, 1.0), aS.x * 0.6);
    if (h0 < uBend.y) al *= 0.8 * shine(h0);
    f = h0 < uBend.y ? mix(0.55, 0.22, clamp((uBend.y - h0) / uWay.x, 0.0, 1.0)) : 0.55 + 0.45 * clamp((h0 - uBend.y) / uView.y, 0.0, 1.0); al *= smoothstep(f * 0.75, f * 0.75 + 0.25, uView.w) / max(uView.w, 0.01);
  } else if (aC.z < 0.5) {
    float depth = 0.32 + 0.86 * z * z, s = mod(aS.w * uSpan + uGo.x * depth, uSpan) - uSpan + uView.y + 60.0, g = aS.y * 2.0 - 1.0;
    // nearly all of them in the river, dense in the middle; a few anywhere
    float n = uBed.y * mix(g * 0.1 + g * g * g * 0.1 + g * g * g * g * g * 0.24, g * 0.1 + g * g * g * g * g * 0.32, uSmall);
    // like the band of a galaxy it swells and narrows, is closer in one place than in another, and here and there a dark lane runs along its middle; all of that goes with the flow
    float q = s - uGo.x * 0.6, lane = smoothstep(0.0, 0.9, sin(q * 0.0046 + 0.7)) * (1.0 - uSmall);
    n *= mix(1.0 + 0.24 * sin(q * 0.0057 + 1.9) + 0.14 * sin(q * 0.0131), 1.0, uSmall);
    n += uBed.y * 0.055 * lane * g / (abs(g) + 0.16);
    n += sin(uView.z * 0.19 + aS.w * 41.0) * 5.0 * depth + uGo.y * 0.05 * depth * sin((s - uGo.x * 0.6) * 0.0052 + z * 2.0);
    vec2 at = aS.x < 0.95 ? path(s, n) : vec2(aS.y * uView.x, s);
    float x = at.x, y = at.y + cos(uView.z * 0.16 + aS.x * 37.0) * 4.0 * depth;
    f = uBend.x < 1.0 ? 0.6 : s < uBend.y ? mix(0.55, 0.22, clamp((uBend.y - s) / uWay.x, 0.0, 1.0)) : 0.55 + 0.45 * clamp((s - uBend.y) / uView.y, 0.0, 1.0);
    col = tone(mix(col, vec3(1.0, 0.78, 0.52), step(0.88, fract(m * 17.3)) * 0.6), f);
    float by = (at.y - uGlowY.x) / (0.24 * uView.y); col = mix(col, uGlow.rgb, 0.72 * uGlow.w * exp(-by * by));
    float big = step(0.993, m), wide = 1.05 + 0.85 * z * z * z + 1.1 * step(0.95, m) + 6.0 * big;
    al = 1.6 * (0.2 + 0.5 * z * z * z + 0.3 * step(0.95, m)) * (0.8 + 0.2 * sin(uView.z * (0.4 + 0.7 * z) + aS.w * 90.0));
    al *= mix(1.0 + 0.34 * sin(q * 0.0083 + 0.4) * sin(q * 0.0031 + 1.2) + 0.12 * sin(q * 0.021 + g), 1.0, uSmall);
    // over the words nothing bright and nothing large
    float words = smoothstep(uBed.z - 30.0, uBed.z + 10.0, x) * (1.0 - (uBend.x > 0.0 ? mix(smoothstep(uLead.x + 2.0, uLead.x + 26.0, x), smoothstep(uWay.w, uWay.w + 50.0, x), smoothstep(uLead.y, uLead.y + 60.0, y)) : smoothstep(uBed.w, uBed.w + 90.0, x))) * (1.0 - free(y));
    if (uBend.x > 0.0) words *= smoothstep(uWay.z - 22.0, uWay.z + 4.0, y);
    al = mix(al, min(al * uGo.w, uGo.w * 0.5), words); wide = mix(wide, min(wide, 1.3), words); big *= 1.0 - step(0.5, words);
    al *= smoothstep(f * 0.75, f * 0.75 + 0.25, uView.w) / max(uView.w, 0.01);      // on entering it is lit from the well on, not everywhere at once
    // it comes out of the planet, thin and faint at first
    if (uBend.x > 0.0) al *= mix(1.0, shine(s), step(s, uBend.y));
    // the pictures lie in front of it
    for (int i = 0; i < 4; i++) { vec2 d = abs(vec2(x, y) - uBox[i].xy) - uBox[i].zw; al *= smoothstep(9.0, 26.0, max(d.x, d.y)); }
    float w = max(wide, px * 1.6);
    p = vec2(x, y) + aC.xy * vec2(w, w * min(1.6, 1.0 + abs(uGo.y) * depth * 0.004));
    al *= min(1.0, wide / w);
    vP.z = big * 0.4;
  } else {
    // the light on the rim of the frame
    float s = 0.012 + uRing.y * 0.25 + aC.x * 60.0 / (4.0 * (uFrame.z + uFrame.w + 21.0));
    vec2 c = edge(uFrame, s, 10.0), d = edge(uFrame, s + 0.0006, 10.0) - c, dir = d / max(length(d), 0.0001);
    float w = max(1.3, px * 1.6);
    p = c + vec2(-dir.y, dir.x) * aC.y * w;
    col = mix(uTint, vec3(1.0), 0.72);
    al = uRing.x * 0.95 * min(1.0, 1.3 / w);
    vP.z = 1.0;
  }
  al *= uView.w;
  vC = vec4(col, al);
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}`;
  // places in pixels are too large for the short numbers some graphics chips use (Macs, phones)
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying mediump vec4 vC;
varying mediump vec3 vP;
uniform vec4 uDisc;                         // the planet in pixels: there is no haze in it, but on the first screen (w = 1) it goes on into the well
void main() {
  float d = dot(vP.xy, vP.xy), a;
  if (vP.z > 1.5) a = max(0.0, exp(-d * 3.2) - 0.0408) * (uDisc.z > 0.0 && vP.z < 2.5 ? max(uDisc.w * 0.6, smoothstep(uDisc.z * 0.85, uDisc.z * 1.9, distance(gl_FragCoord.xy, uDisc.xy))) : 1.0);        // haze
  else if (vP.z > 0.9) { float k = 1.0 - vP.x * vP.x; a = (1.0 - vP.y * vP.y) * k * k; }      // the light on the rim
  else if (vP.z > 0.1) a = max(0.0, exp(-d * 34.0) + 0.16 * (exp(-d * 4.5) - 0.0111));       // a bright star and its glow
  else a = max(0.0, exp(-d * 3.4) - 0.0334);                    // a star is a small Gaussian
  // a little noise, or the haze would show steps
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  vec3 c = max(vec3(0.0), vC.rgb * min(1.0, a * vC.a) + (vP.z > 1.5 ? n / 255.0 : 0.0));
  gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));                    // light only: it covers what is behind it no more than it shines (light without any cover is not shown alike by every browser)
}`;

  // a light of the frame bends around the corners, so it is made of pieces; everything else is one square
  const small = phone(), N = small ? 1500 : 8000, M = 1, FOG = small ? 7 : 18, SKY = small ? 0 : 3200, FAR = small ? 0 : 9, RISE = small ? 0 : 3000, MIST = small ? 0 : 7, ALL = FAR + SKY + MIST + RISE + M + FOG + N, SEG = 14;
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
    const v = new Float32Array((M * (SEG + 1) + (FAR + SKY + MIST + RISE + FOG + N) * 2) * 16), ix = new Uint16Array((M * SEG + FAR + SKY + MIST + RISE + FOG + N) * 6);
    let q = 0, n = 0;
    for (let i = 0; i < ALL; i++) {
      // the sky first, then where the river rises, then the frame, the haze and the stars, so that a slow machine can leave out the last of them
      const o = i - FAR - SKY - MIST - RISE, kind = i < FAR ? 3 : i < FAR + SKY ? -1 : i < FAR + SKY + MIST ? 4 : o < 0 ? -2 : o < M ? 1 : o < M + FOG ? 2 : 0, seg = kind === 1 ? SEG : 1, s = [rnd(), rnd(), rnd(), rnd()], c = rnd();
      for (let k = 0; k <= seg; k++) for (const across of [-1, 1]) { v.set([s[0], s[1], s[2], s[3], k / seg * 2 - 1, across, kind, c], q * 8); q++; }
      for (let k = seg; k > 0; k--) { const e = q - k * 2; ix.set([e - 2, e - 1, e, e, e - 1, e + 1], n); n += 6; }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gl.useProgram(p);
    for (const [name, off] of [['aS', 0], ['aC', 16]]) { const l = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, off); }
    U = {};
    for (const n of ['uView', 'uGo', 'uBed', 'uBend', 'uSpan', 'uBox', 'uGap', 'uSmall', 'uDisc', 'uPlanet', 'uFall', 'uWay', 'uCurve', 'uBand', 'uLead', 'uDraw', 'uGlow', 'uGlowY', 'uName', 'uFrame', 'uRing', 'uTint']) U[n] = gl.getUniformLocation(p, n);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
    ok = true;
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

  const boxes = new Float32Array(16), spots = new Float32Array(9), nodes = new Float32Array(160), NOWHERE = [-1e4, -1e4, 1, 1];
  const calm = 14;
  let running = false, last = 0, time = 0, way = 0, v = 0, flow = 0, lean = 0, out = 0, light = 0, sky = 0, late = 0, seen = 0, share = 1, slide = 0, fallen = 0, pull = 0, near = false, glow = 0, lamp = null;
  const more = document.querySelector('.more');
  if (more) { more.addEventListener('pointerenter', (e) => { near = e.pointerType !== 'touch'; }); more.addEventListener('pointerleave', () => { near = false; }); }
  function size() {
    const strip = phone();
    left = 0; top = strip ? Read.dock.h : 0;
    w = Math.max(1, document.documentElement.clientWidth - left); h = Math.max(1, window.innerHeight - top);
    ratio = Math.min(1.5, window.devicePixelRatio || 1, Math.sqrt(2.6e6 / (w * h)));      // on a very large window soft stars need no more than this
    const pw = Math.round(w * ratio), ph = Math.round(h * ratio);
    canvas.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px;display:block`;
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  }
  // the picture on the canvas right now
  const place = (f, y0) => (f ? [f.x + f.w / 2 - left, f.y + f.h / 2 - y0 - top, f.w / 2, f.h / 2] : NOWHERE);

  function frame(now) {
    const home = Read.place === 'home';
    if (home && light < 0.01 && small) { stop(); return; }
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const gap = now - last, dt = Math.min(0.05, Math.max(0.001, gap / 1000));
    if (home && light < 0.01) {                                     // only the sky, which needs no more than 30 pictures a second
      if (gap < 30) return;
      light = 0;
    }
    const inside = Read.place === 'text' || (Read.place === 'in' && Read.open > 0.6);
    if (!home && !inside && light < 0.01 && gap < 40) return;       // the planet is on its way: the graphics card is needed there
    if (Read.place === 'in' && gap < 14) return;                    // and 60 pictures a second are enough for the river until it has arrived
    const rest = !home && Math.abs(v - calm) < 5 && Read.speed === 0 && !Read.frame.v && light > 0.99;
    if (rest && gap < 30) return;                                   // at rest 30 pictures a second are plenty
    last = now;
    if (!home && !rest && gap < 250) { seen++; if (gap > 38) late++; if (seen >= 50) { if (late > 28) share = Math.max(0.3, share * 0.6); seen = late = 0; } }
    time += Math.min(0.1, gap / 1000);
    light += ((inside ? 1 : 0) - light) * (1 - Math.exp(-dt * (inside ? 1.8 : 4.5))); sky += (1 - sky) * (1 - Math.exp(-dt * 0.9));
    if (inside && light > 0.99) light = 1;
    // it always flows outward, away from the planet; on entering much faster, and a little while the page is being scrolled
    const up = Read.place === 'in' ? 150 : calm + (Read.place === 'text' ? Math.min(46, Math.abs(Read.speed) * 0.05) : 0);
    flow += (up - flow) * (1 - Math.exp(-dt * (up > flow ? 3.6 : 0.8)));
    // and it is shifted with the page, only while that moves, and only when its turn at the top is out of sight: there it would be seen to run back
    const far = Read.bed.r ? clamp((window.scrollY - Read.bed.r * 0.7) / 260, 0, 1) : 1, by = Read.place === 'text' ? clamp(-Read.speed * 0.2, -300, 300) * far : 0;
    lean += (by - lean) * (1 - Math.exp(-dt * 5)); if (Math.abs(lean) < 0.5) lean = 0;
    v = flow + lean; way += v * dt; out += flow * dt;
    const to = clamp(-lean / 200, -1, 1) * (Math.abs(lean) > 14 ? 1 : 0); slide += (to - slide) * (1 - Math.exp(-dt * (Math.abs(to) > Math.abs(slide) ? 4 : 1.6)));
    // the well draws harder under the pointer, and once more before the river comes out of it
    pull += ((home && near ? 1 : 0) - pull) * (1 - Math.exp(-dt * 3)); fallen = (fallen + Math.min(0.1, gap / 1000) * (0.0095 + 0.02 * pull + 0.14 * Read.gather)) % 1000;
    const playing = Read.playing && Read.figs.find((f) => f.id === Read.playing); if (playing) lamp = playing;
    glow += ((playing ? 1 : 0) - glow) * (1 - Math.exp(-dt * 2.2));
    if (!ok) return;

    const y0 = window.scrollY, F = Read.frame, P = Read.planet, words = !home && light > 0;
    let n = 0;
    boxes.fill(-1e4);
    if (words) for (const f of Read.figs) {
      const b = place(f, y0);
      if (n < 4 && b[1] - b[3] < h + 40 && b[1] + b[3] > -40) boxes.set(b, n++ * 4);
    }
    const bed = Read.bed, turn = bed.y + bed.r - y0;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(U.uView, w, h, time, light);
    gl.uniform4f(U.uGo, way, v, 1 / ratio, bed.words ? 0.3 : 0.6);
    gl.uniform4f(U.uPlanet, P.x, P.y, P.r, small ? 0 : sky); gl.uniform4f(U.uDisc, P.x * ratio, (h - P.y) * ratio, small ? 0 : P.r * ratio, clamp(1 - Read.open * 2, 0, 1));
    gl.uniform4f(U.uFall, fallen, 1 - Read.open, pull, bed.r ? Math.min(y0, 460) : 0);
    gl.uniform4f(U.uGlow, lamp ? lamp.c[0] : 0, lamp ? lamp.c[1] : 0, lamp ? lamp.c[2] : 0, glow); gl.uniform3f(U.uGlowY, lamp ? lamp.y + lamp.h / 2 - y0 - top : 0, bed.y + bed.r, out);
    const D = Read.dock, half = D.name / 2; gl.uniform4f(U.uName, D.x, D.y + D.r * 0.97 + 32 * Read.size + half, 190 * Read.size, half);
    gl.uniform4f(U.uBed, bed.x - left, bed.w, bed.words ? bed.left - left : -1e4, bed.words ? bed.words - left : 1e4);
    gl.uniform4f(U.uBend, bed.r, turn, bed.from - left, bed.dip); gl.uniform4f(U.uWay, bed.long || 1, bed.near || 1, (bed.top || 0) - y0, (bed.edge || 0) - left); if (bed.r) { for (let i = 0; i < bed.curve.length; i++) nodes[i] = bed.curve[i] - (i % 4 ? 0 : left); gl.uniform4fv(U.uCurve, nodes); gl.uniform2fv(U.uBand, bed.band); gl.uniform2f(U.uLead, bed.lead[0] - left, bed.lead[1] - y0); } gl.uniform1f(U.uDraw, Read.gather); gl.uniform1f(U.uSpan, h + 120 + (bed.r ? bed.long : 0));
    let k = 0; spots.fill(0);
    for (const [a0, a1] of Read.gaps) if (k < 3 && a1 - y0 - top > 0 && a0 - y0 - top < h && a1 - a0 > 60) spots.set([a0 - y0 - top, Math.min(a1 - y0 - top, h + 400), a1 > 9e5 ? 1 : 0.6], k++ * 3);
    gl.uniform3fv(U.uGap, spots); gl.uniform1f(U.uSmall, bed.words ? 0 : 1); gl.uniform4fv(U.uBox, boxes);
    const a = place(F.on && F, y0); gl.uniform4f(U.uFrame, a[0], a[1], a[2], a[3]); gl.uniform2f(U.uRing, F.on && Read.place === 'text' ? 1 : 0, slide); gl.uniform3f(U.uTint, F.c[0], F.c[1], F.c[2]);
    gl.drawElements(gl.TRIANGLES, (FAR + SKY + (home && !light ? 0 : MIST + RISE + M * SEG + FOG + Math.round(N * share))) * 6, gl.UNSIGNED_SHORT, 0);
  }
  function start() {
    if (running) return;
    running = true; open(); size();
    last = performance.now(); v = flow = calm; lean = 0; light = 0;
    requestAnimationFrame(frame);
  }
  function stop() {
    running = false; canvas.style.display = 'none';
  }
  Read.onChange(() => { if (!running && (Read.place === 'text' || (Read.place === 'in' && Read.open > 0.5))) start(); });
  window.addEventListener('resize', () => { if (running) size(); });
  // the graphics card gets its program in a quiet moment after the first picture, and then the sky comes up
  const early = () => { if (small) { if (!gl) open(); } else start(); };
  if (window.requestIdleCallback) requestIdleCallback(early, { timeout: 4000 }); else setTimeout(early, 1500);
  if (Read.place === 'text') start();
  // the middle of the river at a height of the screen (as in the shader)
  function middle(y) {
    const b = Read.bed, turn = b.y + b.r - window.scrollY, q = y - way * 0.6, t = clamp((y - turn) / 320, 0, 1);
    return b.x + (b.r ? t * t * (3 - 2 * t) : 1) * b.w * (0.24 * Math.sin(q * 3.93 / h + 0.6 + time * 0.021) + 0.06 * Math.sin(q * 0.0097 + 2 - time * 0.034));
  }
  window.Drift = { bed: middle, get ok() { return ok; }, state: () => ({ v: Math.round(v), way: Math.round(way), light: +light.toFixed(2), sky: +sky.toFixed(2), on: Read.frame.on && Read.frame.on.id, share, ok, running }) };
})();
