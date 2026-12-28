import { building, TREE, PROP, rod, pick } from '../scenery.js';
const WALL = ['#8f8d8c', '#a89a8b', '#6d7076', '#bdb6aa', '#7c6a62', '#d0ccc4'], SIGNS = ['ラーメン', '寿司', '居酒屋', '珈琲', 'カラオケ', '薬', '酒場', '本屋', '焼鳥', 'そば'], INK = [['#d0231c', '#fff'], ['#f4f1e8', '#c4211a'], ['#12449a', '#fff'], ['#f3c318', '#1b1b1b'], ['#0f8a5f', '#fff'], ['#d9267c', '#fff'], ['#1a1b22', '#5fe3ff']];
// Tokyo: narrow blocks pressed up to the kerb, stacked signs, wires, vending machines and lanterns.
export default {
  road: { lane: ['asphalt', { base: '#3f4146', wear: 0.05, patches: 2 }, 7.5], bay: ['asphalt', { base: '#4b4d53', patches: 1 }, 7.5], walk: ['blocks', { base: '#8c8a86', joint: '#66645f', cols: 10, rows: 10, by: 0.08 }, 5], left: ['asphalt', { base: '#55565a', cracks: 2 }, 7.5], right: ['asphalt', { base: '#55565a', cracks: 2 }, 7.5], line: '#f1f0ea', kerb: '#c8c5bd' },
  sky: { night: '#1a1d38', day: '#b5cddc', sunset: '#eaa793' }, rail: 'guard', railColor: '#e9e7e0', lamp: 'modern', lampColor: '#6d7278',
  traffic: { big: 'truck', small: 'kei', coats: ['#f2f2ef', '#e6e6e2', '#1d1f24', '#9aa1a8', '#c5c9cc', '#2d4a78', '#7a1f24', '#d8d2c2'] },
  build(s) {
    const { r } = s; let at = 0.4;
    while (at < 28) { const d = Math.min(29.6 - at, 5 + r() * 2.6); if (d < 4) break; const fl = 3 + Math.floor(r() * 4), h = fl * 2.9, dz = at + d / 2, q = Math.floor(r() * 50);
      s.put(17.6 + r() * 0.4, dz, (k) => { building(k, r, { w: 8.5, d: d - 0.35, h, wall: pick(r, WALL), trim: '#c9c6bf', floors: fl, cols: 2, ww: 1.5, wh: 1.25, ground: '#3a3432', awning: r() < 0.5 ? ['#7d2420', '#e9e2d2'] : null, lit: s.lit, cam: s.cam, balcony: r() < 0.5 ? { every: true, slab: '#b9b5ac' } : null }); for (let i = 0; i < 3; i++) k.box(0.5, 0.55, 0.8, '#dcdad4', 4.5, 3.8 + i * 2.9, -d / 2 + 0.9, 0.04); k.box(1.4, 1.2, 1.4, '#8b8f94', -1, h + 0.8, 0.5, 0.05).cyl(0.7, 0.7, 1.3, '#a7adb1', 1.6, h + 0.9, -0.8); for (const z of [-0.8, 0, 0.8]) if (q % 3 === 0) k.ball(0.24, s.lit ? '#ff6a3c' : '#c8382a', 4.75, 2.2, z, { s: [1, 1.3, 1], glow: s.lit }); });
      for (let i = 0; i < 2 + (q % 2); i++) { const [bg, fg] = INK[(q + i * 3) % 7], tall = (q + i) % 3 !== 0; s.sign(SIGNS[(q + i * 7) % 10], 12.75, tall ? 4.4 + i * 1.6 : 3.1, dz + d * 0.5 - 0.5 - i * 1.4, tall ? 0.85 : 2.1, tall ? 2.9 : 0.7, { bg, fg }); }
      if (q % 2) { const [bg, fg] = INK[(q + 2) % 7]; s.sign(SIGNS[(q + 4) % 10], 13.25, h - 1.2, dz, 3.4, 1.05, { bg, fg, road: true }); }
      at += d; }
    s.put(10.7, 14.8, (k) => PROP.mast(k, 8.4, 4)); for (const dz of [5, 18.5]) s.put(12.7, dz + r() * 3, (k) => PROP.vending(k, s.lit, pick(r, ['#d8dde0', '#c33a30', '#2c5fa8']))); for (let i = 0; i < 3; i++) s.put(12.4, 10 + i * 0.7, (k) => PROP.bike(k, pick(r, ['#c9ccd0', '#2f5e8a', '#a3302a'])), 1.3);
    if (s.index % 2) s.put(12.2, 25, (k) => TREE.round(k, 4.2, r, { tones: ['#f0bccb', '#f7d3dc', '#e59fb5'], wide: 0.8, n: 9 })); else s.put(12.6, 24, (k) => PROP.planter(k, r, 1.8, ['#3e6a42', '#53804a', '#2f5537'], '#8d8a84'));
  },
  landmark(k) { const O = '#d9482b', W = '#f4f1ea', at = (y) => 7.5 * (1 - y / 46) ** 1.7 + 0.55; for (let i = 0; i < 12; i++) { const a = i * 3.6, b = a + 3.6, c = i % 4 === 3 ? W : O; for (const x of [-1, 1]) for (const z of [-1, 1]) { rod(k, [x * at(a), a, z * at(a)], [x * at(b), b, z * at(b)], 0.42, c); rod(k, [x * at(a), a, z * at(a)], [-x * at(b), b, z * at(b)], 0.16, c); } } k.box(9, 2.6, 9, W, 0, 15.5, 0, 0.1).box(5, 2.2, 5, W, 0, 29.5, 0, 0.1).cyl(0.15, 0.5, 9, O, 0, 47, 0); for (const [x, h] of [[-24, 22], [-14, 15], [16, 18], [27, 25]]) k.box(9, h, 8, '#565b68', x, h / 2, 5, 0.05).box(7.6, h * 0.8, 0.2, '#ffd48a', x, h / 2, 9.1, 0.02, { glow: x % 4 === 0 }); },
};
