// Everything heard in the game, and how loud it is. The recordings it plays are made in foley.js, the music in music.js. No sound files.
import { SONG, makeBand } from './music.js';
import { RATE, recorded, prepare as cook } from './foley.js';
let ctx, out, sfx, tune, veil, lid, duck, noise, muted = false, music = true, hushed = false;
const LOUD = 0.85, UNDER = 0.36, LIFT = { seen: 2.2, fill: 1.8, good: 1.6, hair: 1.4, whoosh: 1.2 }, hz = (n) => 261.63 * 2 ** (n / 12);

// ---------- The desk ----------
// How loud the music is under the effects, and how much each effect is turned up. Then it all goes through one limiter, so a crash on top of the music never distorts.
function wire(c) {
  ctx = c; wail = blades = engine = null; tapes.clear(); out = gain(muted ? 0 : LOUD); const cap = ctx.createDynamicsCompressor(); cap.threshold.value = -10; cap.knee.value = 6; cap.ratio.value = 12; cap.attack.value = 0.002; cap.release.value = 0.16; const trim = gain(0.8); out.connect(cap).connect(trim).connect(ctx.destination);
  sfx = gain(1); sfx.connect(out); veil = ctx.createBiquadFilter(); veil.type = 'lowpass'; veil.frequency.value = 18000; lid = gain(1); duck = gain(1); tune = gain(music ? UNDER : 0); tune.connect(veil).connect(lid).connect(duck).connect(out); band = makeBand(ctx, tune);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
const filter = (type, f, q = 0.8) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
// Silence everything, music included, while an ad plays.
export function quiet(on) { hushed = on; if (ctx) { if (on) ctx.suspend(); else ctx.resume(); } }
export function unlock() {
  if (hushed) return; if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  wire(new AC()); band.warm(song, later); next = ctx.currentTime + 0.1; setInterval(() => { if (document.hidden || ctx.state !== 'running') next = ctx.currentTime + 0.1; else compose(ctx.currentTime + 0.22); }, 60);
}
export function setMuted(m) { muted = m; if (ctx) out.gain.setTargetAtTime(m ? 0 : LOUD, ctx.currentTime, 0.02); }
export function setMusic(on) { music = on; if (ctx) tune.gain.setTargetAtTime(on ? UNDER : 0, ctx.currentTime, 0.05); }
// The music steps back for a moment, so that something big is heard.
function dip(t, to, secs) { duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(to, t, 0.02); duck.gain.setTargetAtTime(1, t + secs, 0.25); }

// ---------- Recordings ----------
const tapes = new Map(), last = {};
export const prepare = () => cook(later);
function tape(name) { if (!tapes.has(name)) { const y = recorded(name), b = ctx.createBuffer(1, y.length, RATE); b.getChannelData(0).set(y); tapes.set(name, b); } return tapes.get(name); }
// Play one. rate: higher and shorter, or lower and longer. cut: how dull it is. pan: from where to where. len: let go early.
function shot(name, at, vol, { rate = 1, cut, pan, len } = {}) {
  const s = ctx.createBufferSource(), g = gain(vol * lift); s.buffer = tape(name); s.playbackRate.value = rate; let end = s; if (cut) { const f = filter('lowpass', cut, 0.7); end.connect(f); end = f; } end.connect(g); end = g;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.setValueAtTime(pan[0], at); p.pan.linearRampToValueAtTime(pan[1], at + s.buffer.duration / rate); g.connect(p); end = p; } if (len) { g.gain.setValueAtTime(vol * lift, at + len); g.gain.setTargetAtTime(0, at + len, 0.03); } end.connect(sfx); s.start(at); if (len) s.stop(at + len + 0.3);
}
// One of several takes, never the same one twice running, and never at quite the same speed.
const any = (name, takes, at, vol, how = {}) => { let k = Math.floor(Math.random() * takes); if (k === last[name]) k = (k + 1) % takes; last[name] = k; shot(name + k, at, vol, { ...how, rate: (how.rate || 1) * (0.94 + Math.random() * 0.12) }); };
// One that goes round and round.
function loop(name, to) { const s = ctx.createBufferSource(), g = gain(0); s.buffer = tape(name); s.loop = true; s.connect(g).connect(to); s.start(); return { s, g }; }

// ---------- Two instruments for the rest ----------
// tone: one note. to: where its pitch slides. cut: how bright it starts and ends. up: how long it swells. hold: how long it stays at full strength.
function tone(f, at, len, vol, { type = 'sine', to, cut, q, up = 0.004, hold = 0, bus = sfx, twin = 0, pan } = {}) {
  if (bus === sfx) vol *= lift;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + up); if (hold > up) g.gain.setValueAtTime(vol, at + hold); g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(len, up + 0.02));
  let end = g; if (cut) { const b = filter('lowpass', cut[0], q); b.frequency.setValueAtTime(cut[0], at); b.frequency.exponentialRampToValueAtTime(cut[1], at + len); g.connect(b); end = b; } if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; end.connect(p); end = p; } end.connect(bus);
  for (const d of twin ? [-twin, twin] : [0]) { const o = ctx.createOscillator(); o.type = type; o.detune.value = d; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + len); o.connect(g); o.start(at); o.stop(at + len + 0.03); }
}
// air: a puff of noise, from a tick to an explosion. to: where the sound of it moves.
function air(f, at, len, vol, { type = 'bandpass', to, q = 0.8, up = 0.002, bus = sfx, pan } = {}) {
  if (bus === sfx) vol *= lift;
  const s = ctx.createBufferSource(), b = filter(type, f, q), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.frequency.setValueAtTime(f, at); if (to) b.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + up); g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(len, up + 0.02)); s.connect(b).connect(g); let end = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); end = p; } end.connect(bus); s.start(at, Math.random() * 0.8); s.stop(at + len + 0.03);
}

// ---------- Music ----------
// The tunes themselves are in music.js.
let band, song = SONG, step = 0, next = 0, part = 'menu', drive = 0, wild = false, now = '';
const tempo = () => band.tempo(song, part, drive, wild); // beats a minute
function compose(until) { while (next < until) { const six = 60 / tempo() / 4; band.play(song, part, step, next, six, drive, wild, heat); step++; next += six; } }
export function setSong(name) { song = name; step = 0; if (band) band.warm(song, later); }
const later = (fn) => setTimeout(fn, 15);
// What is going on: menu, learn (the slow-motion lesson), chase, won (the chase music plays on, at half the volume), bust or paused. Pausing, slow motion and being caught put a lid on the music.
export function mood(to) {
  if (!ctx || to === now) return; const t = ctx.currentTime, run = to === 'chase' || to === 'won' || to === 'learn' || (to === 'paused' && part === 'chase') ? 'chase' : 'menu'; now = to; if (run !== part) { part = run; step = 0; next = Math.max(next, t + (to === 'bust' ? 1.6 : 0.02)); }
  veil.frequency.cancelScheduledValues(t); veil.frequency.setTargetAtTime({ paused: 420, bust: 520, learn: 750 }[to] || 18000, t, to === 'chase' ? 0.35 : 0.12); lid.gain.cancelScheduledValues(t); lid.gain.setTargetAtTime({ paused: 0.4, bust: 0.6, won: 0.5 }[to] || 1, t, to === 'won' ? 0.4 : 0.15);
}
export const hurry = (on) => { wild = on; };
// How far the run has built up, 0 to 1.
export const build = (k) => { drive = k; };

// ---------- Sounds that go on ----------
let engine;
const GEARS = [9, 17, 26, 42]; // the speed at which each gear runs out
export function motor(speed, slide) {
  if (!ctx) return; const t = ctx.currentTime;
  if (!engine) { const tone = filter('lowpass', 900, 0.8), all = gain(0); tone.connect(all).connect(sfx); engine = { tone, all, low: loop('low', tone), high: loop('high', tone), road: loop('tyres', sfx), skid: loop('skidding', sfx), gear: 0, shift: 0 }; }
  const e = engine, g = GEARS; let k = e.gear; while (k < 3 && speed > g[k]) k++; while (k > 0 && speed < g[k - 1] * 0.8) k--; if (k !== e.gear) { if (k > e.gear) e.shift = t + 0.11; e.gear = k; } // it changes up at the top of a gear, and lets go of the throttle while it does
  const revs = Math.min(1.25, speed / g[k]), fires = 52 + 108 * revs, up = Math.min(1, Math.max(0, (fires - 70) / 60)), off = t < e.shift ? 0.35 : 1, on = speed > 0 ? 1 : 0;
  e.low.s.playbackRate.setTargetAtTime(fires / 62, t, 0.05); e.high.s.playbackRate.setTargetAtTime(fires / 128, t, 0.05); e.low.g.gain.setTargetAtTime(Math.cos(up * 1.45) * 0.9, t, 0.05); e.high.g.gain.setTargetAtTime(Math.sin(up * 1.45) * 0.8, t, 0.05);
  e.tone.frequency.setTargetAtTime(420 + 1500 * revs * off, t, 0.04); e.all.gain.setTargetAtTime(on * off * (0.15 + 0.08 * revs), t, 0.035); e.road.g.gain.setTargetAtTime(on * Math.min(1, speed / 40) * 0.07, t, 0.1); e.skid.s.playbackRate.setTargetAtTime(0.92 + slide * 0.3, t, 0.04); e.skid.g.gain.setTargetAtTime(slide > 0.05 ? slide * 0.14 : 0, t, 0.025);
}
// The siren behind: a slow wail, dull and far off, then a clear and frantic yelp on the bumper.
let wail, heat = 0;
export function chase(level, pitch = 1) {
  heat = level; if (!ctx || (!level && !wail)) return; const t = ctx.currentTime;
  if (!wail) { const far = filter('lowpass', 600, 0.6), all = gain(0); far.connect(all).connect(sfx); wail = { far, all, slow: loop('wail', far), fast: loop('yelp', far) }; }
  const near = level > 0.72 ? 1 : 0; wail.all.gain.setTargetAtTime(level * level * 0.15, t, 0.12); wail.far.frequency.setTargetAtTime(500 + 5200 * level * level, t, 0.15); wail.slow.g.gain.setTargetAtTime(1 - near, t, 0.06); wail.fast.g.gain.setTargetAtTime(near, t, 0.06); for (const q of [wail.slow, wail.fast]) q.s.playbackRate.setTargetAtTime(pitch, t, 0.15);
}
// Caught: the siren goes on beside the wreck.
let caught = null;
export function siren(on) {
  if (!ctx || on === !!caught) return; const t = ctx.currentTime; if (!on) { caught.g.gain.setTargetAtTime(0, t, 0.15); caught.s.stop(t + 1); caught = null; return; }
  caught = loop('wail', sfx); caught.g.gain.setTargetAtTime(0.07, t, 0.4);
}
// Rotor blades: a thud and a rush of air with every turn.
let blades;
export function rotor(level) {
  if (!ctx || (!level && !blades)) return; if (!blades) blades = loop('blades', sfx); blades.g.gain.setTargetAtTime(level * 0.42, ctx.currentTime, 0.15);
}
// A car's own horn: two reeds blaring together, short or long. See characters.js.
export function horn({ hz: reeds, beeps }) {
  if (!ctx) return; let t = ctx.currentTime + 0.001; for (const len of beeps) { for (const f of reeds) blare(f, t, len, 0.07); t += len + 0.07; }
}
const blare = (f, t, len, vol, pan, to = f) => { tone(f, t, len + 0.05, vol, { type: 'sawtooth', to, twin: 5, up: 0.012, hold: len, cut: [3000, 2600], pan }); tone(f * 2, t, len + 0.05, vol * 0.4, { type: 'square', to: to * 2, up: 0.012, hold: len, cut: [2600, 2200], pan }); };

// ---------- Effects ----------
// t: when. k: which one of a row it is, or how strong.
const run = (notes, t, gap, len, vol, how) => notes.forEach((n, i) => tone(hz(n), t + i * gap, len, vol, how)), chord = (t, root, len, vol) => band.strum(root, t, len, vol * lift, sfx), SOFT = { type: 'triangle' };
export const SFX = {
  // Menu
  click: (t) => shot('latch', t, 0.5),
  wonky: (t) => { shot('latch', t, 0.4, { rate: 0.6 }); shot('latch', t + 0.09, 0.35, { rate: 0.5 }); }, // a door that will not open
  good: (t) => run([14, 21], t, 0.07, 0.3, 0.1, SOFT),
  perfect: (t) => { shot('bolt', t, 0.5); run([14, 21, 26], t + 0.04, 0.06, 0.4, 0.09, SOFT); },
  fill: (t, k) => shot('latch', t, 0.16, { rate: 1 + k * 0.05 }),
  star: (t, k) => { shot('hit', t, 0.45, { rate: 1.3 }); run([[14, 19, 26], [14, 23, 31], [19, 26, 35]][k % 3], t + 0.02, 0.035, 0.45, 0.09, SOFT); },
  unlock: (t) => { dip(t, 0.45, 1.5); air(300, t, 0.5, 0.2, { to: 2600, up: 0.42 }); shot('hit', t + 0.5, 0.42); shot('bolt', t + 0.5, 0.25); chord(t + 0.5, -20, 0.28, 0.2); chord(t + 0.82, -17, 1.3, 0.24); run([26, 31, 35, 38], t + 0.95, 0.06, 0.5, 0.045, SOFT); },
  // Driving
  start: (t) => { shot('skid', t, 0.2, { rate: 1.08, len: 0.42 }); shot('turbo', t + 0.05, 0.14, { rate: 0.85 }); },
  turn: (t) => { any('chirp', 2, t, 0.15); air(700, t, 0.16, 0.3, { to: 1900, q: 1 }); }, // rubber, and the car leaning on the wind
  near: (t, k) => { const n = Math.min(k, 8), side = k % 2 ? -1 : 1; shot('pass', t, 0.27 + n * 0.018, { rate: 0.96 + n * 0.045, pan: [side * 0.7, side * 0.35] }); shot('hit', t + 0.02, 0.05 + n * 0.008, { rate: 1.7, len: 0.12 }); },
  hair: (t) => { dip(t, 0.45, 0.25); shot('pass', t, 0.7, { rate: 0.6, pan: [-0.5, 0.5] }); shot('hit', t, 0.25, { rate: 0.85 }); },
  honk: (t, k) => { const f = 392 + (k % 4) * 23, pan = k % 2 ? 0.45 : -0.45; for (const m of [1, 1.22]) blare(f * m, t, 0.38, 0.042, pan, f * m * 0.84); }, // dropping in pitch as it falls behind
  coin: (t, k) => shot('clink', t, 0.3, { rate: 0.9 + (k % 12) * 0.022 }),
  jump: (t) => { shot('turbo', t, 0.22, { rate: 1.1 }); shot('land', t, 0.24, { rate: 1.25 }); air(350, t, 0.8, 0.4, { to: 1500, up: 0.2, q: 0.6 }); },
  land: (t) => { shot('land', t, 0.6); shot('chirp0', t + 0.04, 0.16, { rate: 0.9 }); },
  boost: (t) => shot('turbo', t, 0.42),
  // Trouble
  crash: (t) => { dip(t, 0.12, 1); any('crash', 3, t, 0.8); },
  scrape: (t) => { dip(t, 0.45, 0.25); any('scrape', 2, t, 0.7); },
  slam: (t) => { dip(t, 0.3, 0.5); any('smash', 3, t, 0.9, { rate: 0.86 }); shot('chirp1', t + 0.05, 0.2, { rate: 0.85 }); }, // shoved from behind
  glass: (t) => shot('glass', t + 0.02, 0.3),
  smash: (t, k) => any('smash', 3, t, 0.5, { rate: 1 + Math.min(k, 8) * 0.012 }),
  box: (t, k) => shot('crate', t, k ? 0.42 : 0.55, { rate: k ? 1.14 : 1 }), // a wooden box off the back of a truck
  thunk: (t) => { dip(t, 0.35, 0.5); shot('steel', t, 0.95); },
  blast: (t) => { dip(t, 0.08, 1.6); shot('blast', t, 1); },
  skid: (t) => { dip(t, 0.25, 0.8); shot('skid', t, 0.42); shot('land', t + 0.62, 0.4, { rate: 0.9 }); }, // brakes locked, then still
  radio: (t) => shot('radio', t + 0.95, 0.22),
  ram: (t) => { shot('airhorn', t, 0.17, { len: 0.12 }); shot('airhorn', t + 0.2, 0.19); }, // the police air horn: get out of the way
  seen: (t, k) => tone(1050 + k * 500, t, 0.05, 0.04 + k * 0.04),
  locked: (t) => { [0, 0.1, 0.2].forEach((d) => tone(1180, t + d, 0.06, 0.13)); air(1900, t + 0.3, 0.85, 0.5, { to: 320, up: 0.55, q: 1.2 }); }, // a warning, then something heavy coming down through the air
  heart: (t, k) => { tone(74, t, 0.14, 0.6 * k, { to: 42 }); tone(62, t + 0.17, 0.18, 0.5 * k, { to: 38 }); },
  // Glory
  whoosh: (t) => { dip(t, 0.5, 0.3); shot('pass', t, 0.65, { rate: 0.7, pan: [0.5, -0.5] }); shot('hit', t + 0.1, 0.4, { rate: 1.1 }); },
  sprint: (t) => { air(400, t, 0.95, 0.4, { to: 5000, up: 0.85 }); shot('hit', t + 0.95, 0.75); shot('turbo', t + 0.95, 0.35); },
  fever: (t) => { dip(t, 0.35, 0.5); air(300, t, 0.35, 0.5, { to: 4000, up: 0.3 }); shot('hit', t + 0.33, 0.9); shot('turbo', t + 0.33, 0.6, { rate: 0.85 }); chord(t + 0.33, -20, 0.9, 0.16); },
  cool: (t) => { air(2400, t, 0.6, 0.35, { to: 260 }); shot('chirp1', t + 0.1, 0.08, { rate: 0.8 }); }, // the turbo letting go
  win: (t) => { dip(t, 0.2, 1.6); [[0, -17, 0.13], [0.17, -17, 0.13], [0.34, -15, 0.3], [0.68, -12, 1.4]].forEach(([d, n, len]) => { chord(t + d, n, len, 0.24); shot('bolt', t + d, 0.22); }); shot('hit', t + 0.68, 0.7); air(5200, t + 0.68, 1.3, 0.16, { type: 'highpass' }); },
  cheer: (t) => { shot('hit', t, 0.85); air(400, t, 0.5, 0.35, { to: 5000, up: 0.3 }); air(5200, t, 1.6, 0.2, { type: 'highpass' }); },
  launch: (t, k) => air(900, t, 0.45, 0.32, { to: 3200, up: 0.12, q: 1.6, pan: k % 2 ? 0.4 : -0.4 }), // a rush of sparks going up
  burst: (t, k) => any('firework', 2, t, 0.32 * k, { rate: 1.12 - 0.12 * k }), // the bigger it is, the deeper
  lose: (t) => { shot('hit', t, 0.42, { rate: 0.8 }); chord(t + 0.02, -20, 1.9, 0.1); }, // one low chord, left to die
};
let lift = 1;
export function play(name, k = 0, at) { if (!ctx) return; lift = LIFT[name] || 1; SFX[name]?.(at ?? ctx.currentTime + 0.001, k); lift = 1; }

// What the music is doing, for checks.
export const report = () => ({ on: ctx?.state, mood: now, step, bpm: band && Math.round(tempo()), lid: veil && Math.round(veil.frequency.value), loud: lid && +lid.gain.value.toFixed(2) });
// For checking the sound without hearing it: everything above, played into any audio context.
export function rehearse(c, fn) { const was = [band, ctx, out, sfx, tune, veil, lid, duck, noise, step, next, part, drive, wild, now, engine, wail, caught, blades, muted, music, heat]; const kept = new Map(tapes); muted = false; music = true; wire(c); step = 0; next = 0.02; now = ''; part = 'menu'; drive = 0; wild = false; fn({ compose, mood, build, hurry, chase, motor, play, horn }); [band, ctx, out, sfx, tune, veil, lid, duck, noise, step, next, part, drive, wild, now, engine, wail, caught, blades, muted, music, heat] = was; tapes.clear(); for (const [k, v] of kept) tapes.set(k, v); }
