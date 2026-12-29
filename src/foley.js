// The sounds of the road, worked out sample by sample the way the real things make them: panels that crumple and ring, glass that scatters, rubber that sticks and slips, an engine that fires.
// Each is made once, while the menu is up, and then played back like a recording. No sound files.
export const RATE = 44100;
const TAU = Math.PI * 2; let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; }, chance = () => (rnd() + 1) / 2, between = (a, b) => a + (b - a) * chance(), pitchIn = (a, b) => a * (b / a) ** chance();
const blank = (secs) => new Float32Array(Math.floor(RATE * secs)), decay = (tau) => Math.exp(-1 / (RATE * tau));
const mix = (y, x, vol = 1, at = 0) => { const from = Math.floor(at * RATE), n = Math.min(x.length, y.length - from); for (let i = 0; i < n; i++) y[from + i] += x[i] * vol; return y; };
const level = (y, top = 1) => { let m = 1e-6; for (const v of y) m = Math.max(m, Math.abs(v)); for (let i = 0; i < y.length; i++) y[i] *= top / m; return y; };
const push = (y, k) => { for (let i = 0; i < y.length; i++) y[i] = Math.tanh(y[i] * k); return y; }; // overload it, as a loud thing overloads a microphone

// ---------- Building blocks ----------
// A sweeping filter. kind: low, band or high. f: its frequency, a number or a function of time.
function sieve(x, kind, f, q = 0.8) {
  const y = new Float32Array(x.length), moves = typeof f === 'function'; let lo = 0, bd = 0, g = 0; const k = 1 / q;
  for (let i = 0; i < x.length; i++) { if (i % 16 === 0 && (moves || !i)) g = Math.tan((Math.PI * Math.min(18000, moves ? f(i / RATE) : f)) / RATE); const hi = (x[i] - (k + g) * bd - lo) / (1 + g * (g + k)), b = g * hi + bd, l = g * b + lo; bd = g * hi + b; lo = g * b + l; y[i] = kind === 'low' ? l : kind === 'high' ? hi : b * k; }
  return y;
}
const hiss = (secs, env) => { const y = blank(secs); for (let i = 0; i < y.length; i++) y[i] = rnd() * env(i / RATE); return y; };
const gust = (secs, kind, f, q, env) => sieve(hiss(secs, env), kind, f, q);
// A deep blow whose pitch drops as it dies.
const blow = (secs, f0, f1, tau) => { const y = blank(secs); let p = 0; for (let i = 0; i < y.length; i++) { const t = i / RATE; p += (f1 + (f0 - f1) * Math.exp(-t * 28)) / RATE; y[i] = Math.sin(TAU * p) * Math.exp(-t / tau) * Math.min(1, t * 900); } return y; };
// Something solid with its own ringing notes, set off by whatever hits it. modes: [frequency, how long it rings, how loud].
function ring(x, modes) {
  const y = new Float32Array(x.length);
  for (const [f, tau, amp] of modes) { const r = decay(tau), a = 2 * r * Math.cos((TAU * f) / RATE), b = -r * r, g = amp * Math.sin((TAU * f) / RATE); let p = 0, q = 0; for (let i = 0; i < x.length; i++) { const v = g * x[i] + a * p + b * q; q = p; p = v; y[i] += v; } }
  return y;
}
// Sheet metal: many notes that do not belong together, the high ones dying first.
const panel = (n, lo, hi, tau) => Array.from({ length: n }, () => { const f = pitchIn(lo, hi); return [f, tau * (lo / f) ** 0.45 * between(0.6, 1.4), between(0.4, 1) * (lo / f) ** 0.25]; });
// Many small knocks, crowded together at first and then thinning out.
function knocks(secs, n, spread, { bend = 2, tau = [0.001, 0.005], from = 0 } = {}) { const y = blank(secs); for (let k = 0; k < n; k++) { const u = chance() ** bend, i0 = Math.floor((from + u * spread) * RATE), r = decay(between(...tau)); let e = between(0.25, 1) * (1 - 0.75 * u); for (let i = i0; e > 0.004 && i < y.length; i++) { y[i] += rnd() * e; e *= r; } } return y; }
// Glass: a sharp burst, then splinters landing one by one.
function glass(secs, n, spread) {
  const y = gust(secs, 'high', 4200, 0.7, (t) => 0.5 * Math.exp(-t / 0.028));
  for (let k = 0; k < n; k++) { const u = chance() ** 1.7, at = Math.floor((0.004 + u * spread) * RATE), vol = between(0.05, 0.3) * (1 - 0.7 * u); for (let m = 0; m < 3; m++) { const f = between(2600, 9800), tau = between(0.006, 0.045), w = (TAU * f) / RATE, r = decay(tau), len = Math.min(y.length - at, Math.floor(tau * 6 * RATE)); let e = vol / (m + 1); for (let i = 0; i < len; i++) { y[at + i] += Math.sin(w * i) * e; e *= r; } } }
  return y;
}
// The street answering back: walls near and far, each duller than the last.
function street(y, wet = 0.3) { const dull = sieve(y, 'low', 1900, 0.6), out = y.slice(); for (const [d, v] of [[0.019, 0.5], [0.037, 0.42], [0.061, 0.36], [0.097, 0.3], [0.143, 0.22], [0.211, 0.16], [0.307, 0.1]]) mix(out, dull, v * wet, d); return out; }
const fade = (y, secs = 0.06) => { const n = Math.min(y.length, Math.floor(secs * RATE)); for (let i = 0; i < n; i++) y[y.length - 1 - i] *= i / n; return y; };
const done = (y, secs) => level(fade(y, secs));
// Runs the end of a long sound into its beginning, so that it can go round for ever.
const seam = (y, secs) => { const n = Math.floor(secs * RATE), out = y.slice(0, y.length - n); for (let i = 0; i < n; i++) { const u = i / n; out[i] = out[i] * Math.sqrt(u) + y[out.length + i] * Math.sqrt(1 - u); } return level(out); };
// Something that repeats exactly, heard once it has settled.
const settled = (x, fn) => { const twice = new Float32Array(x.length * 2); twice.set(x); twice.set(x, x.length); return level(fn(twice).slice(x.length)); };

// ---------- Rubber ----------
// A tyre at its limit grips and lets go hundreds of times a second: a rough, wavering howl, not a whistle.
function squeal(secs, f0, env) {
  const y = blank(secs), voices = [[1, 1], [1.073, 0.55], [1.52, 0.3]].map(([r, v]) => ({ r, v, p: chance() })); let drift = 0, shake = 0;
  for (let i = 0; i < y.length; i++) { drift += 0.0006 * (rnd() - drift); shake += 0.03 * (rnd() - shake); const f = f0 * (1 + drift * 2.2 + shake * 0.35); let v = 0; for (const o of voices) { o.p += (f * o.r) / RATE; const w = o.p % 1; v += o.v * (Math.sin(TAU * w) + 0.5 * Math.sin(TAU * 2 * w) + 0.28 * Math.sin(TAU * 3 * w)); } y[i] = v * (0.55 + 2.4 * Math.abs(shake)) * env(i / RATE); }
  const rough = gust(secs, 'band', f0 * 2.1, 1.1, (t) => 0.9 * env(t)); return sieve(mix(y, rough, 0.9), 'high', 420, 0.7);
}
// ---------- Engine ----------
// Four cylinders, none quite like the others, each a bang down an exhaust pipe.
function engine(fires, rough) {
  const per = Math.round(RATE / fires), x = new Float32Array(per * 32), odd = [1, 0.82, 0.94, 0.76];
  for (let k = 0; k < 32; k++) { const at = k * per + Math.floor(chance() * per * 0.03), v = odd[k % 4] * between(0.92, 1.05), wide = per * 0.3; for (let i = 0; i < per; i++) { const u = i / wide; x[(at + i) % x.length] += v * (u * Math.exp(1 - u * 2.6) * 1.5 + rnd() * rough * Math.exp(-u * 2.2)); } }
  let mean = 0; for (const v of x) mean += v / x.length; for (let i = 0; i < x.length; i++) x[i] -= mean;
  return settled(x, (z) => { const y = sieve(z, 'low', 700, 0.7); for (const [f, q, v] of [[96, 2, 0.9], [210, 2.4, 0.9], [430, 2.6, 0.6], [860, 2, 0.34], [1750, 1.6, 0.2]]) mix(y, sieve(z, 'band', f, q), v); return push(level(y), 1.9); });
}
// ---------- Siren ----------
// One oscillator swept up fast and down slowly, forced through a horn on a car roof. sweep: where in the sweep it is, 0 to 1, over one turn.
function siren(secs, turns, sweep) {
  const x = blank(secs), f = (t) => 620 * (1480 / 620) ** sweep((t * turns) / secs % 1); let sum = 0; for (let i = 0; i < x.length; i++) sum += f(i / RATE) / RATE; const fit = Math.round(sum) / sum; let p = 0;
  for (let i = 0; i < x.length; i++) { p += (f(i / RATE) * fit) / RATE; x[i] = Math.tanh(3 * Math.sin(TAU * p) + 0.8 * Math.sin(TAU * 2 * p)); }
  return settled(x, (z) => { const y = sieve(z, 'band', 1150, 0.8); mix(y, sieve(z, 'band', 2500, 1.6), 0.4); return street(y, 0.55); });
}
const crash = (s) => () => {
  seed = 101 + s * 977; const secs = 2.1, hits = mix(knocks(secs, 70, 0.34), knocks(secs, 5, 0.03, { tau: [0.006, 0.016] }), 2), y = blank(secs);
  mix(y, blow(secs, 118, 41 + s * 3, 0.13), 1.5); mix(y, level(gust(secs, 'low', (t) => 260 + 2600 * Math.exp(-t * 16), 0.7, (t) => Math.exp(-t / 0.085))), 1.5);
  mix(y, level(ring(hits, panel(26, 170 + s * 20, 3400, 0.042))), 1.25); mix(y, level(sieve(hits, 'band', 1500, 0.5)), 0.75); push(y, 1.5);
  mix(y, level(glass(secs, 60, 0.8)), 0.3, 0.02); mix(y, level(ring(knocks(secs, 13, 1.1, { from: 0.32, bend: 1.4 }), panel(9, 900, 5200, 0.05))), 0.16); mix(y, level(gust(secs, 'band', 700, 0.6, (t) => (t > 0.12 ? Math.exp(-(t - 0.12) / 0.3) : 0) * (0.6 + 0.4 * Math.abs(rnd())))), 0.1); // splinters, loose parts, and a slide to a stop
  return done(street(y, 0.42), 0.3);
};
const smash = (s) => () => { seed = 311 + s * 613; const secs = 0.95, hits = mix(knocks(secs, 30, 0.13), knocks(secs, 3, 0.015, { tau: [0.005, 0.012] }), 2), y = blank(secs); mix(y, blow(secs, 135, 52, 0.09), 1.5); mix(y, level(gust(secs, 'low', (t) => 300 + 3000 * Math.exp(-t * 26), 0.7, (t) => Math.exp(-t / 0.05))), 1.4); mix(y, level(ring(hits, panel(20, 230, 3800, 0.035))), 1.15); push(y, 1.6); mix(y, level(glass(secs, 22, 0.4)), 0.2, 0.01); return done(street(y, 0.32), 0.15); };
const scrape = (s) => () => { seed = 523 + s * 419; const secs = 0.75, x = mix(hiss(secs, (t) => (0.35 + 0.65 * Math.abs(Math.sin(t * 61 + Math.sin(t * 23) * 2))) * Math.min(1, t * 80) * Math.exp(-t / 0.13) * 0.5), knocks(secs, 26, 0.24)), y = level(ring(x, panel(22, 420, 5200, 0.03))); mix(y, blow(secs, 125, 60, 0.07), 1.1); mix(y, level(gust(secs, 'low', 700, 0.7, (t) => Math.exp(-t / 0.045))), 0.8); return done(street(push(y, 1.4), 0.25), 0.15); };

// A firework high overhead: a soft, round boom rolling off the buildings, then a shower of dry little snaps. Powder and paper, so nothing in it rings.
const firework = (s) => () => {
  seed = 401 + s * 733; const secs = 2.2, y = blow(secs, 84 + s * 9, 40, 0.17); mix(y, level(gust(secs, 'low', (t) => 130 + 1500 * Math.exp(-t * 13), 0.6, (t) => Math.min(1, t * 260) * (Math.exp(-t / 0.1) + 0.22 * Math.exp(-t / 0.45)))), 1.3); push(y, 1.3);
  const snaps = blank(secs); for (let k = 0; k < 110; k++) { const u = chance(), at = Math.floor((0.28 + u * 1.25) * RATE), r = decay(between(0.0007, 0.0028)); let e = between(0.15, 1) ** 2 * Math.sin(Math.PI * (0.12 + 0.88 * u)); for (let i = at; e > 0.003 && i < snaps.length; i++) { snaps[i] += rnd() * e; e *= r; } }
  mix(y, level(sieve(sieve(snaps, 'high', 900, 0.6), 'low', 6500, 0.6)), 0.36); return done(street(y, 0.6), 0.35);
};

export const RECIPES = {
  // Impacts, a few of each so that no two in a row are the same
  crash0: crash(0), crash1: crash(1), crash2: crash(2), smash0: smash(0), smash1: smash(1), smash2: smash(2), scrape0: scrape(0), scrape1: scrape(1),
  glass: () => { seed = 71; return done(glass(1.3, 80, 0.75), 0.2); },
  // A steel box dropped on the road: a hollow boom, then its doors rattle.
  steel: () => { seed = 91; const secs = 1.9, hits = mix(knocks(secs, 6, 0.02, { tau: [0.004, 0.012] }), knocks(secs, 9, 0.35, { from: 0.16 }), 0.45), y = level(ring(hits, panel(24, 74, 1500, 0.24))); mix(y, blow(secs, 92, 36, 0.2), 1.3); mix(y, level(gust(secs, 'low', 900, 0.7, (t) => Math.exp(-t / 0.07))), 0.9); return done(street(push(y, 1.5), 0.45), 0.4); },
  // An explosion: a crack, a wall of air, and a long roll with things falling out of it.
  blast: () => { seed = 131; const secs = 3, y = blow(secs, 105, 31, 0.36); mix(y, level(gust(secs, 'low', (t) => 90 + 5200 * Math.exp(-t * 7), 0.6, (t) => Math.min(1, t * 400) * (Math.exp(-t / 0.16) + 0.42 * Math.exp(-t / 0.75)))), 2); mix(y, level(gust(secs, 'low', (t) => 150 + 60 * Math.sin(t * 9), 0.8, (t) => Math.exp(-t / 0.8) * (0.6 + 0.4 * Math.sin(t * 17 + Math.sin(t * 5))))), 0.8); push(y, 2.1); mix(y, level(ring(knocks(secs, 34, 1.7, { from: 0.25, bend: 1.3 }), panel(12, 500, 4600, 0.04))), 0.14); return done(street(y, 0.5), 0.8); },
  // Down on its springs: a dull blow, the body rattles, the tyres catch.
  land: () => { seed = 151; const secs = 0.75, y = blow(secs, 96, 47, 0.11); mix(y, level(gust(secs, 'low', 420, 0.8, (t) => Math.exp(-t / 0.06))), 0.7); mix(y, level(ring(knocks(secs, 12, 0.16), panel(12, 240, 2200, 0.022))), 0.35); mix(y, level(squeal(0.2, 760, (t) => Math.min(1, t * 90) * Math.exp(-t / 0.055))), 0.28, 0.02); return done(push(y, 1.4), 0.15); },
  // A short bass blow, for moments that matter
  hit: () => { seed = 171; const secs = 1.7, y = blow(secs, 88, 38, 0.34); mix(y, level(gust(secs, 'low', (t) => 120 + 1500 * Math.exp(-t * 20), 0.7, (t) => Math.exp(-t / 0.09))), 0.7); return done(street(push(y, 1.5), 0.5), 0.5); },
  // Rubber
  chirp0: () => { seed = 191; return done(squeal(0.2, 830, (t) => Math.min(1, t * 120) * Math.exp(-t / 0.05)), 0.05); }, chirp1: () => { seed = 197; return done(squeal(0.2, 960, (t) => Math.min(1, t * 120) * Math.exp(-t / 0.045)), 0.05); },
  skid: () => { seed = 211; return done(squeal(1.05, 790, (t) => Math.min(1, t * 25) * (1 - t / 1.05) ** 0.8 * (0.8 + 0.2 * Math.sin(t * 31))), 0.15); }, skidding: () => { seed = 223; return seam(squeal(1.7, 860, () => 1), 0.3); },
  // Engine and air
  low: () => { seed = 241; return engine(62, 0.3); }, high: () => { seed = 251; return engine(128, 0.42); },
  tyres: () => { seed = 261; return seam(mix(gust(2.2, 'low', 520, 0.6, () => 1), gust(2.2, 'band', 1300, 0.5, () => 0.5)), 0.4); }, // the road under the wheels
  turbo: () => { seed = 271; const secs = 1.15, y = gust(secs, 'band', (t) => 500 + 2900 * Math.min(1, t * 2.6), 1.1, (t) => Math.min(1, t * 22) * Math.exp(-t / 0.42)); level(y); mix(y, level(gust(secs, 'low', (t) => 240 + 500 * Math.exp(-t * 4), 0.9, (t) => Math.min(1, t * 60) * Math.exp(-t / 0.24))), 0.9); mix(y, blow(secs, 105, 48, 0.12), 0.8); return done(push(y, 1.3), 0.3); },
  // A car going by: its tyres and engine rise, pass, and drop in pitch.
  pass: () => { seed = 281; const secs = 0.5, mid = 0.17, env = (t) => 1 / (1 + ((t - mid) / 0.055) ** 2), bend = (t) => 1.22 - 0.4 / (1 + Math.exp(-(t - mid) * 38)), y = level(gust(secs, 'band', (t) => 1050 * bend(t) ** 2, 0.7, env)); mix(y, level(gust(secs, 'low', 380, 0.8, env)), 0.6); const hum = blank(secs); let p = 0; for (let i = 0; i < hum.length; i++) { const t = i / RATE; p += (118 * bend(t)) / RATE; hum[i] = Math.tanh(2 * Math.sin(TAU * p) + Math.sin(TAU * 2 * p + 1)) * env(t); } mix(y, hum, 0.34); return done(y, 0.12); },
  blades: () => { seed = 291; const secs = 0.576, x = blank(secs); for (let k = 0; k < 6; k++) mix(x, mix(level(gust(0.095, 'low', 540, 1, (t) => Math.min(1, t * 160) * Math.exp(-t / 0.018))), blow(0.095, 92, 58, 0.03), 0.9), between(0.85, 1), k * 0.096); mix(x, gust(secs, 'band', 2900, 5, () => 0.12)); return level(x); }, // the slap of each blade, and a turbine over it
  // Police
  wail: () => siren(4.4, 1, (u) => (u < 0.34 ? 1 - (1 - u / 0.34) ** 2 : (1 - (u - 0.34) / 0.66) ** 1.25)), yelp: () => siren(1.2, 4, (u) => (u < 0.42 ? u / 0.42 : 1 - (u - 0.42) / 0.58)),
  airhorn: () => { const secs = 0.34, y = blank(secs); let p = 0, q = 0; for (let i = 0; i < y.length; i++) { const t = i / RATE, up = 1 - 0.12 * Math.exp(-t * 60); p += (233 * up) / RATE; q += (294 * up) / RATE; y[i] = (2 * (p % 1) - 1 + (2 * (q % 1) - 1)) * Math.min(1, t * 70) * Math.min(1, (secs - t) * 24); } return done(street(push(mix(sieve(y, 'band', 620, 0.7), sieve(y, 'band', 1900, 1.2), 0.6), 2.4), 0.4), 0.03); },
  // A police radio opening and closing: a click, a rush of static, two pips.
  radio: () => { seed = 311; const secs = 0.95, y = gust(secs, 'band', 1500, 0.7, (t) => (t < 0.3 ? Math.min(1, t * 200) : t > 0.55 && t < 0.72 ? 0.8 : 0.02) * (0.7 + 0.3 * Math.sin(t * 130))); level(y); for (const at of [0.34, 0.44]) { const pip = blank(0.07); for (let i = 0; i < pip.length; i++) pip[i] = Math.sin((TAU * 1180 * i) / RATE) * Math.min(1, i / 90, (pip.length - i) / 90); mix(y, pip, 0.4, at); } return done(push(y, 1.5), 0.05); },
  firework0: firework(0), firework1: firework(1),
  // Small things
  clink: () => { seed = 331; const x = blank(0.42); x[0] = 1; x[Math.floor(0.034 * RATE)] = 0.6; const y = ring(x, [[3140, 0.05, 0.8], [4420, 0.07, 1], [6510, 0.05, 0.7], [8230, 0.035, 0.5], [10400, 0.02, 0.3]]); return done(mix(level(y), gust(0.42, 'high', 5000, 0.7, (t) => Math.exp(-t / 0.002)), 0.4), 0.1); }, // two coins touching
  crate: () => { seed = 371; const x = blank(0.75); for (const [at, k] of [[0, 1], [0.29, 0.5], [0.52, 0.18]]) mix(x, knocks(0.2, 4, 0.02, { tau: [0.001, 0.003] }), k, at); const y = level(ring(x, [[165, 0.05, 1], [272, 0.04, 0.9], [430, 0.03, 0.7], [690, 0.02, 0.45], [1040, 0.012, 0.25]])); mix(y, blow(0.75, 105, 55, 0.06), 0.5); return done(street(y, 0.2), 0.2); }, // planks on tarmac: a knock and two smaller ones, over before they ring
  latch: () => { seed = 341; const x = blank(0.12); mix(x, knocks(0.12, 1, 0.001, { tau: [0.001, 0.0012] })); mix(x, knocks(0.12, 1, 0.001, { tau: [0.001, 0.0012] }), 0.55, 0.022); return done(level(ring(x, [[1150, 0.006, 1], [2300, 0.005, 0.8], [3700, 0.004, 0.6], [320, 0.012, 0.7]])), 0.02); }, // a switch on a dashboard
  bolt: () => { seed = 351; const x = knocks(0.6, 3, 0.012, { tau: [0.001, 0.003] }), y = level(ring(x, [[410, 0.05, 0.7], [1130, 0.06, 0.8], [1870, 0.07, 1], [2960, 0.06, 0.7], [4610, 0.05, 0.5]])); mix(y, blow(0.6, 120, 55, 0.07), 0.9); return done(street(y, 0.25), 0.15); }, // steel driven home
};
const shelf = new Map();
export function recorded(name) { if (!shelf.has(name)) shelf.set(name, RECIPES[name]()); return shelf.get(name); }
// Make them all ahead of time, one after another, leaving the screen room to breathe. The ones a drive starts with come first.
const FIRST = ['latch', 'low', 'high', 'tyres', 'wail', 'yelp', 'chirp0', 'chirp1', 'skidding', 'pass', 'clink', 'crash0'];
export function prepare(later) { const jobs = [...new Set([...FIRST, ...Object.keys(RECIPES)])]; const go = () => { const n = jobs.shift(); if (!n) return; recorded(n); later(go); }; later(go); }
