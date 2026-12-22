/* Only with ?check in the address: a small panel that says what this browser does with the page, for a photograph of it when something is missing. */
(() => {
  'use strict';
  const said = {}, note = (m) => { said[m] = (said[m] || 0) + 1; };
  window.addEventListener('error', (e) => note(`${e.message || 'could not load ' + ((e.target && (e.target.src || e.target.href)) || '?').split('/').pop()} ${(e.filename || '').split('/').pop()}:${e.lineno || ''}`), true);
  window.addEventListener('unhandledrejection', (e) => note(String(e.reason)));
  const tell = console.error; console.error = (...a) => { note(a.map(String).join(' ').slice(0, 300)); tell.apply(console, a); };
  let n = 0, fps = 0, at = performance.now();
  (function beat(now) { n++; if (now - at > 1000) { fps = Math.round(n * 1000 / (now - at)); n = 0; at = now; } requestAnimationFrame(beat); })(at);
  function card() {
    try { const g = document.createElement('canvas').getContext('webgl'); if (!g) return 'no WebGL'; const d = g.getExtension('WEBGL_debug_renderer_info'), r = g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER), v = g.getParameter(g.MAX_VERTEX_UNIFORM_VECTORS), x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return `${r}, uniforms ${v}`; } catch (e) { return 'WebGL: ' + e; }
  }
  window.addEventListener('load', () => {
    const box = document.createElement('pre'), gpu = card();
    box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;margin:0;padding:12px 14px;max-width:min(560px,calc(100vw - 24px));white-space:pre-wrap;word-break:break-word;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#dfe4ff;background:rgba(10,12,20,.92);border:1px solid rgba(235,238,255,.25);border-radius:8px;pointer-events:none';
    document.body.appendChild(box);
    setInterval(() => {
      const d = window.Drift && Drift.state(), c = window.__cosmos && __cosmos.state().quality, files = [...document.scripts].map((s) => (s.src.match(/v=(\w+)/) || [])[1]).filter(Boolean);
      box.textContent = [navigator.userAgent, `window ${innerWidth} x ${innerHeight}, ${devicePixelRatio}x, ${fps} pictures a second`, `graphics ${gpu}`,
        `stars ${d ? `${d.ok ? 'ok' : 'NOT RUNNING'}, drawn ${d.running}, amount ${d.share}, light ${d.light}, sky ${d.sky}` : 'MISSING'}`, `world ${c ? `level ${c.level}, ${c.dpr}x` : 'MISSING'}, place ${window.Read ? Read.place : 'MISSING'}`,
        `version ${[...new Set(files)].join(' + ') || 'none'}`, `reduced motion ${matchMedia('(prefers-reduced-motion: reduce)').matches}`, ...Object.entries(said).slice(0, 5).map(([m, k]) => `ERROR ${k}x ${m}`)].join('\n');
    }, 500);
  });
})();
