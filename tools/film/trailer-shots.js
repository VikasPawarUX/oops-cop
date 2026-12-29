// Films the real game for the trailer, one exact picture at a time, with an autopilot at the wheel. In the game's own page on the dev server, 1280 x 720:
// const f = await import('/tools/film/trailer-shots.js'); await f.film('chase')   (pictures and sounds go to serve.mjs)
import { inkRender } from '/src/ink.js'; import * as A from '/src/audio.js';
const G = window.__drive, { R, C, M } = G, FPS = 60, SQUARE = innerWidth === innerHeight, W = SQUARE ? 1080 : 1920, H = 1080; window.requestAnimationFrame = () => 0; // the game no longer runs by itself
export const BEAT = 60 / 170, BAR = BEAT * 4;
let dice = 1; Math.random = () => { dice = (dice * 16807) % 2147483647; return dice / 2147483647; }; // the same film every time
let sounds = null, clock = 0; A.unlock(); for (const k of Object.keys(A.SFX)) A.SFX[k] = (t, n = 0) => sounds?.push([k, n, +clock.toFixed(4)]); // what is heard is written down here and played later, by trailer-sound.js
export const SHOTS = {
  chase: { car: 'pip', level: 2, bars: 2, from: 11.2, gap: 5.6, mates: true, cold: true, view: (t) => ({ tilt: 25 + t * 3, turn: 42 - t * 3, wide: 12.5 + t * 0.5, ahead: -1.6 }) },
  dodge: { car: 'scoop', level: 4, bars: 2, from: 23.1, gap: 9, view: () => ({ tilt: 24, turn: 40, wide: 14.5, ahead: 2.5, up: 1.6 }) },
  jump: { car: 'nook', level: 140, bars: 2, from: 5.75, gap: 9, pace: (t, run) => (run.air ? 0.5 : 1), view: () => ({ tilt: 27, turn: 44, wide: 12, ahead: 2 }) },
  fever: { car: 'zip', level: 23, bars: 3, from: 6, fever: 5.6, gap: 9, view: (t) => ({ tilt: 36, turn: 38, wide: 15.5, ahead: 3 }) },
  drop: { car: 'marlin', level: 46, bars: 1.5, from: 9.15, gap: 9, heli: true, view: () => ({ tilt: 21, turn: 44, wide: 20, ahead: 7, up: 4.2 }) },
  light: { car: 'duchess', level: 124, bars: 1.5, from: 27.9, gap: 7, heli: true, mates: true, cold: true, view: () => ({ tilt: 22, turn: 42, wide: 19, ahead: 3.5, up: 4 }) },
  ...Object.fromEntries([['loaf', 8], ['posy', 89], ['tubby', 18], ['clod', 64], ['marlin', 56], ['kettle', 106], ['duchess', 81], ['zip', 37]].map(([car, level], i) => [`car${i}`, { car, level, bars: 0.25, from: 7, gap: 20, view: () => ({ tilt: 24, turn: 44, wide: 8.6, ahead: 0.4 }) }])),
};
// The social version: the car near the middle of the picture. film('rome', 'sq') in a 720 x 720 window, film('rome', 'wd') in 1280 x 720.
const MID = [-0.08, -0.12], HELI = SQUARE ? [-0.08, -0.27, 1.1] : [-0.08, -0.42, 0.86], PIP = { car: 'pip', gap: 5.6, mates: true };
export const FOCUS = {
  rome: { ...PIP, level: 32, bars: 2, from: 15.35, cold: true, mid: MID }, dodge: { ...SHOTS.dodge, gap: 6.5, mid: MID }, jump: { ...SHOTS.jump, gap: 6.5, mid: MID }, fever: { ...SHOTS.fever, mid: MID },
  drop: { ...SHOTS.drop, mid: HELI }, light: { ...SHOTS.light, mid: HELI }, isle: { ...PIP, level: 96, bars: 1, from: 2.8, cold: true, mid: MID }, canal: { ...PIP, level: 76, bars: 1, from: 10.5, mates: false, mid: MID },
};
const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
let plan = [], k = 0;
function steer() {
  const run = G.run, v = run.cfg.v, P = run.cfg.window * 0.25; if (run.over) return; if (run.hot) { const e = run.list.find((q) => !q.hit && !q.toss && q.type !== 'boost' && R.along(q, run.D) - run.D > 5 && R.along(q, run.D) - run.D < 24); if (e && run.p === run.lane && !run.air && (e.to ?? e.lane) !== run.lane) G.press(); return; } // on fire: straight at them
  if (++k % 2 === 0 && run.p === run.lane && !run.air) { const near = [...run.list.filter((e) => !e.hit && e.m > run.D - 60 && e.m < run.D + 5.5 * v), ...run.rams.filter((q) => !q.done).map(C.ramWall), ...run.drops.filter((q) => !q.done && q.lane !== null).map((q) => C.dropWall(q))]; plan = []; for (const pad of [P, P * 0.5, 0]) { const w = R.solve(near, run.D, Math.min(run.cfg.goal, run.D + 3.4 * v), v, { lanes: [run.lane === 0, run.lane === 1], pad }); if (w) { plan = w.taps; break; } } }
  if (plan.length && run.D >= plan[0] - 0.02 * v) { G.press(); plan = []; }
}
let at = null; function shoot({ tilt, turn, wide, ahead = 1.5, x = 0, up = 0.6 }) {
  const { car } = G.info(), rad = Math.PI / 180, cam = G.cam, d = wide / (2 * Math.tan((cam.fov / 2) * rad)), to = { x: x + car.x * 0.35, y: up + G.run.y * 0.5, z: -(car.s + ahead) }; at = at ? { x: at.x + (to.x - at.x) * 0.12, y: at.y + (to.y - at.y) * 0.2, z: to.z } : to;
  cam.position.set(at.x + d * Math.cos(tilt * rad) * Math.sin(turn * rad), at.y + d * Math.sin(tilt * rad), at.z + d * Math.cos(tilt * rad) * Math.cos(turn * rad)); cam.lookAt(at.x, at.y, at.z); inkRender(G.renderer, G.scene, cam); g.drawImage(G.renderer.domElement, 0, 0, W, H);
}
// The game's own angle and distance, moved sideways so that the car sits at (px, py) of the picture: 0, 0 is the middle, 1 is the edge.
function middle([px, py, near = 1.22]) { // near: how much closer than in the game
  const { car } = G.info(), cam = G.cam, keep = cam.position.clone(); cam.updateMatrixWorld(); const p = keep.clone().set(car.x * 0.4, 0.5 + G.run.y * 0.45, -car.s).applyMatrix4(cam.matrixWorldInverse), h = Math.tan(cam.fov * Math.PI / 360) * -p.z / near / cam.zoom; cam.translateZ(p.z * (1 - 1 / near));
  cam.translateX(p.x - px * h * cam.aspect); cam.translateY(p.y - py * h); cam.updateMatrixWorld(); inkRender(G.renderer, G.scene, cam); g.drawImage(G.renderer.domElement, 0, 0, W, H); cam.position.copy(keep); cam.updateMatrixWorld();
}
export async function scan(car, level, secs = 34, o = {}) { try { const h = await play({ car, level, from: 0, bars: 1, blind: true, gap: 6, ...o }, async () => {}, secs); return h.fx.filter((f) => !['heart', 'coin', 'near'].includes(f[0])).map((f) => `${f[0]}@${f[2].toFixed(1)}`).join(' ') + (h.over ? ` OVER ${h.over}` : ''); } catch (e) { G.renderer.render = Object.getPrototypeOf(G.renderer).render || G.renderer.render; return 'ERR ' + e.message; } }
async function travel(level) { let done = false; G.travel(level, () => { done = true; }); for (let i = 0; i < 600 && !done; i++) await new Promise((r) => setTimeout(r, 20)); if (!done) throw new Error('did not arrive'); }
// Plays a shot. each(picture, seconds since it began); gives back what was heard. Before s.from nothing is drawn, the car only drives there.
export async function play(s, each, secs = s.bars * BAR) {
  await travel(s.level); dice = s.seed || 7; plan = []; k = 0; at = null; sounds = null; G.save.ride = s.car; G.save.met = { ram: 9, ramp: 9 }; G.save.level = 200; G.begin(s.level); if (s.mates) for (const q of G.cop.mates) q.from = 0; const run = () => G.run, heard = { fx: [], drive: [] }, n = Math.round(secs * FPS); let t = 0; const show = G.renderer.render;
  for (let i = -Math.round(s.from * FPS); i < n; i++) {
    const pace = i >= 0 && s.pace ? s.pace(i / FPS, run()) : 1, dt = pace / FPS; t += dt; if (s.fever !== undefined && !run().hot && t >= s.fever && t - dt < s.fever) run().fever = 0.999 + 0.01;
    if (s.stop?.(run())) break; steer(); if (s.gap && t > 1) run().gap = Math.min(run().gap, s.gap); if (s.cold) run().fever = 0; if (run().beam && s.cool) run().beam.meter = Math.min(run().beam.meter, s.cool);
    if (i === 0) sounds = heard.fx; clock = Math.max(0, i) / FPS; if (i < 0 || s.blind) G.renderer.render = () => {}; else G.renderer.render = show; G.frame(dt); if (run().over) { heard.over = [run().over, i / FPS]; if (i < 0) { G.renderer.render = show; throw new Error(`over too soon: ${run().over} at ${t.toFixed(1)}`); } }
    // game: exactly what a player sees
    if (i < 0) continue; if (s.blind) { await 0; } else if (s.mid) middle(s.mid); else if (s.game) g.drawImage(G.renderer.domElement, 0, 0, W, H); else shoot(s.view(i / FPS, run())); const { car } = G.info(); heard.drive.push([+(car.speed * pace).toFixed(1), +Math.min(0.55, Math.abs(run().side) / 45).toFixed(2), +run().gap.toFixed(1), s.heli ? 1 : 0]); await each(out, i);
  }
  G.renderer.render = show; sounds = null; return heard;
}
export async function sheet(name, o = {}, cols = 4, rows = 5) { const s = { ...SHOTS[name], ...o }, w = document.getElementById('w') || document.createElement('canvas'); w.id = 'w'; w.width = 1600; w.height = 1600 / cols * 9 / 16 * rows; w.style = 'position:fixed;inset:0;z-index:999;width:100%;height:100%;object-fit:contain;background:#111'; document.body.append(w); const q = w.getContext('2d'), cw = 1600 / cols, ch = cw * 9 / 16, secs = o.secs || s.bars * BAR, step = Math.max(1, Math.floor(secs * FPS / (cols * rows))); let m = 0; const heard = await play(s, (c, i) => { if (i % step || m >= cols * rows) return; const x = (m % cols) * cw, y = Math.floor(m / cols) * ch; q.drawImage(c, x, y, cw - 3, ch - 3); q.fillStyle = '#fff'; q.font = '700 24px sans-serif'; q.fillText((i / FPS).toFixed(2), x + 8, y + 26); m++; }, secs); return { fx: heard.fx.map((f) => `${f[0]}@${f[2].toFixed(1)}`).join(' '), over: heard.over }; }
const post = (path, body) => fetch(`http://127.0.0.1:5196/${path}`, { method: 'POST', body });
const hands = Array.from({ length: 3 }, () => new Worker('/tools/film/keep.js')); let busy = 0, free = null; for (const w of hands) w.onmessage = () => { busy--; free?.(); };
export async function film(name, game = false) { const dir = typeof game === 'string' ? game : '', s = dir ? FOCUS[name] : { ...SHOTS[name], game, ...(game && name === 'chase' && { gap: 2.6 }) }; /* closer behind, so that the police are in the player's picture */ if (game) name = `${dir || 'g'}${name}`; const heard = await play(s, async (c, i) => { while (busy > 5) await new Promise((r) => { free = r; }); busy++; const img = await createImageBitmap(c); hands[i % 3].postMessage({ img, url: `http://127.0.0.1:5196/${name}/${String(i).padStart(4, '0')}.jpg` }, [img]); }); while (busy) await new Promise((r) => { free = r; }); await post(`${name}/heard.json`, JSON.stringify(heard)); return heard.drive.length; }
