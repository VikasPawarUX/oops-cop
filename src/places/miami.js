import { building, TREE, PROP, hip, pick } from '../scenery.js';
const PASTEL = ['#f3c9c2', '#bfe0d6', '#f5e3b3', '#cfd9ee', '#f2ede2', '#f4b9a0'], NAMES = ['HOTEL', 'OCEAN', 'CAFE', 'PALMS', 'SURF'];
// Miami: a boardwalk and beach on the left, pastel Art Deco hotels on the right.
export default {
  road: { lane: ['asphalt', { base: '#6b6a6c', wear: 0.07 }, 7.5], bay: ['asphalt', { base: '#8b8784', wear: 0.06 }, 7.5], walk: ['planks', { base: '#b08a62' }, 5], left: ['ground', { base: '#e6d3a8', spots: ['#f1e2bd', '#d8c291', '#ecd9b0'], n: 70 }, 15], right: ['blocks', { base: '#d9b7a4', joint: '#b89885', cols: 4, rows: 4, by: 0.05 }, 6], line: '#f2efe4', kerb: '#d6d1c6' },
  sky: { day: '#8fd0ea', sunset: '#f3a98f' }, rail: 'rope', seaRail: 'rope', lamp: 'globe', lamps: [6, 21], sea: -1,
  traffic: { big: 'citybus', small: 'roadster', coats: ['#f4f3ef', '#e8857a', '#7fc4c0', '#f0c75e', '#2f3138', '#c23b34', '#a9b4bd', '#d9e4ea'] },
  build(s) {
    const { r } = s;
    if (s.sea) {
      s.ground(['water', { base: '#2aa3b4', light: '#d8fbf6' }, 15], 25, 72, 0.03); s.ground(['ground', { base: '#cdb88a', spots: ['#bfa979'], n: 40 }, 15], 23.6, 25.4, 0.025);
      for (let i = 0; i < 3; i++) s.put(13.6 + r() * 1.6, 4 + i * 10 + r() * 3, (k) => TREE.palm(k, 7 + r() * 2.5, r), r() * 6);
      for (let i = 0; i < 4; i++) s.put(17 + r() * 5, 3 + i * 7.4 + r() * 2, (k) => { PROP.parasol(k, pick(r, ['#d8483c', '#2f8fb0', '#f0b437', '#2f9c86']), '#f7f3ea', 2.1, 1.35); PROP.lounger(k, '#f4efe4'); });
      if (s.index % 3 === 1) s.put(20.5, 16, (k) => { const c = pick(r, ['#ef7f9c', '#f2c23f', '#4fb7b2']); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.16, 1.7, 0.16, '#efe9dc', x, 0.85, z, 0.02); k.box(3.2, 0.14, 3.2, '#efe9dc', 0, 1.7, 0, 0.02).box(2.1, 1.7, 2.1, c, -0.2, 2.6, 0, 0.04).box(2.9, 0.16, 2.9, '#f7f3ea', 0, 3.6, 0, 0.03).add(hip(2.6, 2.6, 0.7, 0.5, 0.5), c, 0, 3.66, 0).box(0.06, 0.8, 1.2, '#1f3f49', 0.87, 2.75, 0, 0.01, { m: 'glass' }).box(2.2, 0.08, 0.7, '#efe9dc', 2, 0.85, 0, 0.02, { rz: -0.7 }); });
      for (let i = 0; i < 3; i++) s.put(13.4, r() * 30, (k) => TREE.fern(k, r, { size: 0.7, tones: ['#7f9b52', '#8fa95e', '#6b8a47'] })); s.put(13.3, 13, (k) => PROP.bench(k, '#e9e2d3'));
      return;
    }
    for (let i = 0; i < 2; i++) { const wall = PASTEL[Math.floor(r() * 6)], h = 9 + Math.floor(r() * 3) * 2.4, dz = 7.5 + i * 15, trim = '#fbf8f1';
      s.put(20, dz, (k) => { building(k, r, { w: 9, d: 12.4, h, wall, trim, floors: Math.round(h / 3), cols: 5, ww: 1.3, wh: 1.2, ground: trim, awning: i ? ['#2f9c98'] : ['#e8857a'], lit: s.lit, cam: s.cam }); for (let f = 1; f < Math.round(h / 3); f++) k.box(1, 0.14, 12.6, trim, 4.85, f * 3 + 2.35, 0, 0.04); k.box(0.9, h + 2.4, 1.5, trim, 4.8, h / 2 + 1.2, 0, 0.05).box(0.5, 1.8, 0.5, wall, 4.8, h + 3, 0, 0.05); for (const z of [-0.35, 0, 0.35]) k.box(0.1, h * 0.8, 0.1, s.lit ? '#ff7bb0' : '#e8857a', 5.27, h * 0.55, z, 0.02, { glow: s.lit }); });
      s.sign(NAMES[(s.index * 2 + i) % 5], 14.2, h * 0.62, dz + 5.4, 0.9, 3.4, { bg: '#1f6f78', fg: '#fff4d8' });
      s.put(13.5, dz + 7.2, (k) => TREE.palm(k, 7.5 + r() * 2, r), r() * 6); for (const z of [-4, -1.4]) s.put(13.8, dz + z, (k) => { PROP.table(k, '#f3efe6'); PROP.parasol(k, '#fbf8f1', '#7fc4c0'); }); s.put(13.6, dz + 3.4, (k) => PROP.planter(k, r, 2.4, ['#4f8f4a', '#6aa552', '#3d7a40'], '#f3efe6')); }
  },
  landmark(k) { for (const [x, h, c] of [[-13, 30, '#f3c9c2'], [2, 40, '#f2ede2'], [17, 26, '#bfe0d6']]) { k.box(11, h, 9, c, x, h / 2, 0, 0.05); for (let i = 1; i < h / 3; i++) k.box(11.6, 0.4, 9.6, '#fff', x, i * 3, 0, 0.05).box(10, 1.4, 0.2, '#3c7f90', x, i * 3 + 1.4, 4.55, 0.02, { m: 'glass' }); k.box(2.2, h + 7, 1.6, '#fbf8f1', x, h / 2 + 3.5, 5, 0.1); } },
};
