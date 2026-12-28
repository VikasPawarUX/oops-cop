// The music: one tune, with an easy version for the menu and a fast one for the chase, which plays on through a win.
// The instruments are worked out once as short recordings (a plucked string, a drum skin, a bell) and then played back, so they sound real and cost next to nothing.
export const SONG = 'surf';

const TAU = Math.PI * 2, hz = (n) => 261.63 * 2 ** (n / 12); // notes are half steps from middle C
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };

// ---------- Instruments: each fills in a recording, sample by sample ----------
// A plucked string: a burst of noise going round and round, losing its edge on every lap.
function string(sr, f, { secs = 1.5, bright = 0.5, ring = 1.4, pick = 0.14, damp = 0.5 } = {}) {
  const y = new Float32Array(Math.floor(sr * secs)), d = sr / f - damp, N = Math.floor(d), k = d - N, g = 0.001 ** (1 / (f * ring)), burst = new Float32Array(N); let low = 0, sum = 0;
  for (let i = 0; i < N; i++) { low += bright * (rnd() - low); burst[i] = low; sum += low; } const P = Math.max(1, Math.floor(N * pick));
  for (let i = 0; i < y.length; i++) {
    const at = (j) => (j >= 0 ? y[j] : 0), a = at(i - N), b = at(i - N - 1), c = at(i - N - 2), u = a * (1 - k) + b * k, v = b * (1 - k) + c * k;
    y[i] = (i < N ? burst[i] - sum / N - (i >= P ? burst[i - P] - sum / N : 0) : 0) + g * ((1 - damp) * u + damp * v);
  }
  return y;
}
const paint = (sr, secs, fn) => { const y = new Float32Array(Math.floor(sr * secs)); for (let i = 0; i < y.length; i++) y[i] = fn(i / sr); return y; };
// Root, fifth and octave struck together.
const chug = (sr, n, how) => { const y = string(sr, hz(n), how); [[7, 0.8], [12, 0.6]].forEach(([up, vol]) => { const x = string(sr, hz(n + up) * 1.0015, how); for (let i = 0; i < y.length; i++) y[i] += x[i] * vol; }); return y; };
// An amplifier and its speaker: drives the sound until it flattens, then takes off the fizz on top and the mud below.
function amp(sr, x, drive, top, bottom = 95) {
  let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); const a = 1 - Math.exp((-TAU * top) / sr), b = 1 - Math.exp((-TAU * bottom) / sr), y = new Float32Array(x.length); let p = 0, q = 0, r = 0, low = 0;
  for (let i = 0; i < x.length; i++) { const v = (x[i] / m) * drive, w = Math.tanh(v + 0.25) - 0.245; p += a * (w - p); q += a * (p - q); r += a * (q - r); low += b * (r - low); y[i] = r - low; } return y;
}
const MAKE = {
  twang: (sr, n) => string(sr, hz(n), { bright: 0.75, ring: 2.2, pick: 0.09, damp: 0.42 }),
  clean: (sr, n) => string(sr, hz(n), { bright: 0.4, ring: 1.8, pick: 0.24 }),
  bass: (sr, n) => { const y = string(sr, hz(n), { secs: 1.1, bright: 0.22, ring: 1.5, pick: 0.2 }); let m = 0; for (const v of y) m = Math.max(m, Math.abs(v)); for (let i = 0; i < y.length; i++) y[i] = y[i] / m + 0.7 * Math.sin((TAU * hz(n) * i) / sr) * Math.exp((-3 * i) / sr); return y; },
  // Guitars through an amplifier turned up too far: 'power' rings, 'mute' is choked with the side of the hand, 'lead' sings.
  power: (sr, n) => amp(sr, chug(sr, n, { secs: 1.9, ring: 3.2, bright: 0.6, pick: 0.13 }), 5, 3300), mute: (sr, n) => amp(sr, chug(sr, n, { secs: 0.26, ring: 0.3, bright: 0.5, pick: 0.1 }), 5, 2500),
  lead: (sr, n) => amp(sr, string(sr, hz(n), { secs: 1.6, bright: 0.7, ring: 4, pick: 0.12, damp: 0.4 }), 7, 4200),
  grit: (sr, n) => amp(sr, MAKE.bass(sr, n), 2.2, 1900, 30), // the bass, dug into with a pick
  drum: (sr) => paint(sr, 0.36, (t) => Math.tanh(2.2 * Math.sin(TAU * (50 * t + 4.6 * (1 - Math.exp(-t * 42)))) * Math.exp(-t * 12)) + rnd() * 0.5 * Math.exp(-t * 330)), // a kick with a hard beater
  crack: (sr) => { let low = 0; return paint(sr, 0.42, (t) => { const v = rnd(); low += 0.5 * (v - low); return Math.tanh(1.7 * ((v - low * 0.6) * (0.85 * Math.exp(-t * 24) + 0.16 * Math.exp(-t * 8)) + (Math.sin(TAU * 196 * t) + 0.6 * Math.sin(TAU * 338 * t)) * 0.9 * Math.exp(-t * 24))); }); }, // a snare hit through the skin, with the room behind it
  pulse: (sr, n) => paint(sr, 0.2, (t) => { const w = TAU * hz(n) * t; let y = 0; for (let k = 1; k < 14; k++) y += (Math.sin(w * k) / k) * Math.exp(-t * (9 + k * 5)); return y * Math.min(1, t * 400); }), // the nervous ticking of a synth
  kick: (sr) => paint(sr, 0.32, (t) => Math.sin(TAU * (48 * t + 5.2 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 11) + rnd() * 0.25 * Math.exp(-t * 420)),
  snare: (sr) => { let low = 0; return paint(sr, 0.3, (t) => { const v = rnd(); low += 0.55 * (v - low); return (v - low * 0.55) * 0.75 * Math.exp(-t * 19) + (Math.sin(TAU * 188 * t) + 0.5 * Math.sin(TAU * 331 * t)) * 0.65 * Math.exp(-t * 26); }); },
  hat: (sr) => { let a = 0; return paint(sr, 0.07, (t) => { const v = rnd(), y = v - a; a = v; return y * Math.exp(-t * 75); }); },
  ride: (sr) => { let a = 0; return paint(sr, 0.4, (t) => { const v = rnd(), y = v - a; a = v; return (y * 0.35 * Math.exp(-t * 26) + (Math.sin(TAU * 5230 * t) + Math.sin(TAU * 6870 * t) + Math.sin(TAU * 8110 * t)) * 0.12 * Math.exp(-t * 10)); }); },
  crash: (sr) => { let a = 0; return paint(sr, 1.6, (t) => { const v = rnd(), y = v - a * 0.8; a = v; return y * Math.exp(-t * 3.4); }); },
  shake: (sr) => { let a = 0; return paint(sr, 0.09, (t) => { const v = rnd(), y = v - a; a = v; return y * Math.min(1, t * 60) * Math.exp(-t * 48); }); },
  tom: (sr, n) => paint(sr, 0.4, (t) => Math.sin(TAU * (hz(n) * t + 1.6 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 9) + rnd() * 0.12 * Math.exp(-t * 160)),
};
export const make = (name, sr, n) => MAKE[name](sr, n); // for checks
// The balance: the tune in front, drums and bass behind it.
const BALANCE = { kick: 0.78, bass: 0.8, twang: 2.1, clean: 1.4, power: 1, mute: 1, lead: 1, grit: 0.9, drum: 0.95, crack: 0.9, pulse: 1 }, EASY = 1.5, LOUDLY = 0.72; // LOUDLY: the amplified band, turned down to match.  EASY: the menu versions, turned up to match
const shelf = new Map(); // recordings already made
function recording(ctx, name, n) {
  const sr = ctx.sampleRate, key = `${sr}${name}${n ?? ''}`; if (shelf.has(key)) return shelf.get(key);
  const y = MAKE[name](sr, n), end = Math.min(400, y.length); let top = 1e-6; for (const v of y) top = Math.max(top, Math.abs(v)); for (let i = 0; i < y.length; i++) y[i] /= top; for (let i = 0; i < end; i++) y[y.length - 1 - i] *= i / end;
  const b = ctx.createBuffer(1, y.length, sr); b.getChannelData(0).set(y); shelf.set(key, b); return b;
}

// ---------- The band ----------
export function makeBand(ctx, out) {
  let dry = false, level = 1; const room = ctx.createConvolver(), send = ctx.createGain(), sr = ctx.sampleRate, hall = ctx.createBuffer(2, Math.floor(sr * 1.3), sr);
  for (let c = 0; c < 2; c++) { const d = hall.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) { low += (0.6 - 0.45 * (i / d.length)) * (rnd() - low); d[i] = low * Math.exp((-5.2 * i) / d.length); } } room.buffer = hall; send.connect(room).connect(out);
  const pump = ctx.createGain(); pump.connect(out);
  // Play one recording. len: when to let go of it. wet: how much of the room is heard. cut: a wah, from one tone to another.
  function hit(name, n, t, vol, { len, pan = 0, wet = 0.12, bus = out, cut } = {}) {
    const buffer = recording(ctx, name, n); if (dry) return; vol *= (BALANCE[name] || 1) * level; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buffer; let end = g; g.gain.setValueAtTime(vol, t); if (len) { g.gain.setValueAtTime(vol, t + len); g.gain.setTargetAtTime(0, t + len, 0.025); }
    if (cut) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(cut[0], t); f.frequency.exponentialRampToValueAtTime(cut[1], t + (cut[2] || 0.12)); s.connect(f).connect(g); } else s.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); end = p; } end.connect(bus); if (wet) { const w = ctx.createGain(); w.gain.value = wet; end.connect(w).connect(send); } s.start(t); if (len) s.stop(t + len + 0.2);
  }
  // A warm held chord.
  function pad(notes, t, len, vol, bright = 900) {
    if (dry) return; const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = bright; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.06); g.gain.setValueAtTime(vol, t + len); g.gain.linearRampToValueAtTime(0, t + len + 0.15); f.connect(g).connect(pump); g.connect(send);
    for (const n of notes) for (const d of [-8, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.value = hz(n); o.connect(f); o.start(t); o.stop(t + len + 0.2); }
  }
  const duck = (t, six) => { if (dry) return; pump.gain.setValueAtTime(0.3, t); pump.gain.linearRampToValueAtTime(1, t + six * 3); };
  const I = { hit, pad, duck };
  return {
    strum: (n, t, len, vol, bus) => { hit('power', n, t, vol, { len, bus, wet: 0.2 }); hit('power', n - 12, t, vol * 0.6, { len, bus, wet: 0 }); }, // one chord outside the tune, for a big moment
    tempo: (song, part, drive, wild) => { const b = SONGS[song].bpm; return part === 'chase' ? b.chase + (b.fever - b.chase) * (wild ? 1 : 0.6 * drive) : b[part]; },
    play: (song, part, n, t, six, drive, wild, heat = 0) => { const s = n % 16, bar = Math.floor(n / 16) % 16; level = part === 'menu' ? EASY : LOUDLY; SONGS[song][part](I, { n, s, bar, t, six, drive, wild, heat, soft: 1 - 0.12 * ((n * 7) % 3) }); },
    // Make every recording a song needs ahead of time, one bar at a time, so that nothing stutters later.
    warm: (song, later) => { const jobs = []; for (const part of ['menu', 'chase']) for (let b = 0; b < 16; b++) jobs.push([part, b]); const next = () => { const j = jobs.shift(); if (!j) return; dry = true; for (let s = 0; s < 16; s++) SONGS[song][j[0]](I, { n: j[1] * 16 + s, s, bar: j[1], t: 0, six: 0.1, drive: 1, wild: true, heat: 1, soft: 1 }); dry = false; later(next); }; later(next); },
  };
}
// A tune is written bar by bar as [step, note, how many steps it lasts].
const sing = (line, s, fn) => { for (const [at, n, len] of line || []) if (at === s) fn(n, len); };

// ---------- Surf: a getaway by the sea. Twanging guitar on the menu; on the run the same tune through a loud amplifier, over hard, racing drums ----------
const Em = [4, 7, 11], G = [2, 7, 11], Am = [4, 9, 12], AM = [4, 9, 13], C = [4, 7, 12], D = [2, 6, 9], B7 = [3, 9, 11];
const SURF = { chords: [Em, Em, G, AM, Em, Em, C, B7, Am, Am, Em, Em, C, D, B7, B7], roots: [4, 4, 7, 9, 4, 4, 0, -1, 9, 9, 4, 4, 0, 2, -1, -1],
  lead: [
    [[0, -8, 3], [3, -5, 3], [6, -3, 2], [8, -1, 4], [12, -3, 2], [14, -5, 2]], [[0, -8, 6], [8, -10, 2], [10, -8, 6]], [[0, -5, 3], [3, -1, 3], [6, 2, 2], [8, -1, 4], [12, -5, 2], [14, -1, 2]], [[0, -3, 6], [8, 1, 2], [10, -3, 4], [14, -5, 2]],
    [[0, -8, 3], [3, -5, 3], [6, -3, 2], [8, -1, 4], [12, -3, 2], [14, -5, 2]], [[0, 4, 6], [8, 2, 2], [10, -1, 6]], [[0, 0, 3], [3, -1, 3], [6, -3, 2], [8, -5, 4], [12, -8, 2], [14, -5, 2]], [[0, -1, 6], [8, -9, 2], [10, -6, 2], [12, -1, 4]],
  ],
  // the second half is picked fast on one note, the way surf guitars do
  roll: [[[0, 9, 8], [8, 12, 8]], [[0, 12, 4], [4, 9, 4], [8, 4, 4], [12, 4, 4]], [[0, 7, 8], [8, 11, 8]], [[0, 9, 4], [4, 7, 4], [8, 4, 8]], [[0, 4, 8], [8, 7, 8]], [[0, 6, 8], [8, 9, 8]], [[0, 11, 8], [8, 15, 8]], [[0, 11, 12]]],
};
const surf = { bpm: { menu: 104, chase: 152, fever: 170 },
  // Always there: drums, bass, choked guitar and the tune. Open chords come in as the run builds up, and a ticking pulse as the police close in.
  chase({ hit }, { n, s, bar, t, six, drive, wild, heat, soft }) {
    const r = SURF.roots[bar], low = r > 4 ? r - 24 : r - 12, big = wild || drive > 0.45, fill = bar % 8 === 7 && s >= 12, mid = bar % 4 === 3 && s >= 14;
    if (n === 0 || (s === 0 && bar % (big ? 4 : 8) === 0)) hit('crash', undefined, t, 0.17); if (s === 0 || s === 8 || s === 10 || (big && s === 3)) hit('drum', undefined, t, s === 3 ? 0.42 : 0.62, { wet: 0 });
    if (fill) hit('tom', [-12, -12, -17, -20][s - 12], t, 0.46); else if (s === 4 || s === 12) hit('crack', undefined, t, 0.42, { wet: 0.2 }); else if (s === 7 || mid) hit('crack', undefined, t, 0.1, { wet: 0.05 });
    if (s % 2 === 0) hit(big ? 'ride' : 'hat', undefined, t, (s % 4 ? 0.13 : 0.17) * soft, { pan: 0.25, wet: 0.04 }); else if (wild) hit('hat', undefined, t, 0.07, { pan: 0.25, wet: 0 });
    if (s % 2 === 0) hit('grit', r - 24 + [0, 0, 0, 0, 0, 0, 7, 10][s / 2] * (big || s < 12 ? 1 : 0), t, 0.3 * soft, { len: six * 1.75, wet: 0 });
    if (big && (s === 0 || s === 6 || s === 12)) for (const side of [-0.55, 0.55]) hit('power', low, t + (side > 0 ? 0.011 : 0), s ? 0.1 : 0.12, { len: six * (s === 12 ? 3 : 5), pan: side, wet: 0.08 });
    else if (s % 4 !== 1 && !(big && s % 6 < 3)) hit('mute', low, t, (s % 4 ? 0.1 : 0.15) * soft, { pan: s % 4 === 3 ? 0.45 : -0.45, wet: 0.04 }); // the gallop
    if (heat > 0.6 || wild) hit('pulse', 4 + (s % 8 === 6 ? 3 : s % 8 === 3 ? 12 : 0), t, 0.09 * Math.min(1, wild ? 0.8 : (heat - 0.6) * 4) * soft, { pan: s % 2 ? 0.6 : -0.6, wet: 0.1 });
    const say = (x, len, vol) => { hit('lead', x, t, 0.17 * vol, { len: six * len, wet: 0.3, pan: 0.08 }); hit('twang', x, t, 0.12 * vol, { len: six * len, wet: 0.3, pan: -0.15 }); if (wild) hit('lead', x + 12, t, 0.09 * vol, { len: six * len, wet: 0.3, pan: -0.3 }); };
    if (bar < 8) sing(SURF.lead[bar], s, (x, len) => say(x, len, 1)); else for (const [at, x, len] of SURF.roll[bar - 8]) if (s >= at && s < at + len) say(x, 1.1, s % 2 ? 0.5 : s === at ? 0.9 : 0.68);
  },
  menu({ hit }, { s, bar, t, six, soft }) {
    const c = SURF.chords[bar], r = SURF.roots[bar] - 24, late = s % 4 === 2 ? six * 0.3 : 0; if (s === 0 || s === 10) hit('kick', undefined, t, 0.28, { wet: 0 }); if (s === 4 || s === 12) hit('snare', undefined, t, 0.08); if (s % 2 === 0) hit('shake', undefined, t + late, 0.08 * soft, { pan: 0.3 });
    if (s === 0 || s === 6 || s === 8 || s === 14) hit('bass', r + { 0: 0, 6: 7, 8: 0, 14: 7 }[s], t, 0.2, { len: six * 3, wet: 0 });
    if (s === 0 || s === 8) c.forEach((x, i) => hit('clean', x, t + i * 0.035, 0.085, { wet: 0.25, pan: -0.3, len: six * 7 })); if (bar < 8) sing(SURF.lead[bar], s, (x, len) => hit('twang', x + 12, t, 0.12, { len: six * len, wet: 0.45, pan: 0.15 }));
    else for (const [at, x, len] of SURF.roll[bar - 8]) if (s === at) hit('clean', x, t, 0.15, { len: six * len, wet: 0.45, pan: 0.15 });
  },
};

export const SONGS = { surf };
export const SHEETS = { surf: { chords: SURF.chords, lines: [...SURF.lead, ...SURF.roll] } };
