// Films the real game for the animated thumbnail, one exact frame at a time, with an autopilot at the wheel and nothing but the road in view.
// In the game's own page on the dev server: const rec = await import('/tools/record-game.js'); rec.play(5) ...
import { inkRender } from '/src/ink.js';
const G = window.__drive, { R, C } = G, dt = 1 / 60;
window.requestAnimationFrame = () => 0; // the game no longer runs by itself
const out = document.createElement('canvas'); out.width = out.height = 1280; const g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
let plan = [], k = 0, dice = 1; Math.random = () => { dice = (dice * 16807) % 2147483647; return dice / 2147483647; }; // the same film every time
function steer(early) {
  const run = G.run, v = run.cfg.v, P = run.cfg.window * 0.25; if (!run || run.over) return;
  if (++k % 2 === 0 && run.p === run.lane && !run.air) { const near = [...run.list.filter((e) => !e.hit && e.m > run.D - 60 && e.m < run.D + 5.5 * v), ...run.rams.filter((q) => !q.done).map(C.ramWall)]; plan = []; for (const pad of [P, P * 0.5, 0]) { const w = R.solve(near, run.D, Math.min(run.cfg.goal, run.D + 3.4 * v), v, { lanes: [run.lane === 0, run.lane === 1], pad }); if (w) { plan = w.taps; break; } } }
  if (plan.length && run.D >= plan[0] - early * v) { G.press(); plan = []; }
}
// The game's own diagonal view, moved in close. tilt and turn in degrees, wide in metres across the picture, ahead: metres up the road that the picture is centred on.
let at = null; function shot({ tilt = 38, turn = 34, wide = 17, ahead = 1.5, x = 0 }) {
  const { car } = G.info(), rad = Math.PI / 180, cam = G.cam, d = wide / (2 * Math.tan((cam.fov / 2) * rad)), to = { x: x + car.x * 0.35, y: 0.6 + G.run.y * 0.5, z: -(car.s + ahead) }; at = at ? { x: at.x + (to.x - at.x) * 0.12, y: at.y + (to.y - at.y) * 0.2, z: to.z } : to;
  cam.position.set(at.x + d * Math.cos(tilt * rad) * Math.sin(turn * rad), at.y + d * Math.sin(tilt * rad), at.z + d * Math.cos(tilt * rad) * Math.cos(turn * rad)); cam.lookAt(at.x, at.y, at.z); inkRender(G.renderer, G.scene, cam);
}
// Plays a level from its start; every(frame, time) is called with each finished picture. fever: seconds at which fever is lit.
export function play(level, { secs = 12, from = 0, view = {}, gap = 0, fever = null, seed = 1, early = 0.02, every = () => {} } = {}) {
  dice = seed; plan = []; k = 0; G.save.ride = 'pip'; G.begin(level); at = null; const log = [];
  for (let i = 0; i < secs * 60; i++) { const t = i * dt; if (fever !== null && Math.abs(t - fever) < dt / 2) G.run.fever = 0.999; steer(early); const lane = G.run.lane; if (gap && t > 1) G.run.gap = Math.min(G.run.gap, gap); G.frame(dt); if (view) shot(typeof view === 'function' ? view(t) : view); if (G.run.over) { log.push(['over', G.run.over, +t.toFixed(2)]); break; } if (t >= from - 1e-6) { g.drawImage(G.renderer.domElement, 0, 0, 1280, 1280); every(out, t); } }
  return log;
}
export async function travel(level) { let done = false; G.travel(level, () => { done = true; }); for (let i = 0; i < 400 && !done; i++) { G.frame(dt); await new Promise((r) => setTimeout(r, 20)); } return done; }
export function sheet(level, o, n = 16) { const w = document.getElementById('w') || document.createElement('canvas'); w.id = 'w'; w.width = w.height = 1240; w.style = 'position:fixed;inset:0;z-index:999;width:100vmin;height:100vmin'; document.body.append(w); const q = w.getContext('2d'); let i = 0, m = 0; const step = Math.floor(((o.secs - o.from) * 60) / n), log = play(level, { ...o, every: (c, t) => { if (i++ % step === 0 && m < n) { q.drawImage(c, (m % 4) * 310, Math.floor(m / 4) * 310, 308, 308); q.fillStyle = '#fff'; q.font = '700 22px sans-serif'; q.fillText(t.toFixed(1), (m % 4) * 310 + 8, Math.floor(m / 4) * 310 + 26); m++; } } }); return log; }
const post = (scene, n, blob) => blob.arrayBuffer().then((b) => fetch(`http://127.0.0.1:5196/${scene}/${n}`, { method: 'POST', body: b }));
export async function film(scene, level, o) { const list = []; play(level, { ...o, every: (c) => { const d = document.createElement('canvas'); d.width = d.height = 1280; d.getContext('2d').drawImage(c, 0, 0); list.push(d); } }); let n = 0; for (const c of list) await post(scene, n++, await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.97))); return n; }
