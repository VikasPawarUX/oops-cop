// The kit every country is built from: ground, walls, roofs, trees, street furniture and signs.
// A country file (see places/) picks from these and adds what only it has.
import * as T from 'three';
import { Kit, MATS, paint, shape, facet, signFace, lampGlow, flat } from './models.js';
import { SECTION, rng } from './logic.js';

const DARK = '#24262c', STEEL = '#767c85', WHITE = '#efede8', GLASS = '#1f3f49';
export const pick = (r, list) => list[Math.floor(r() * list.length)];

// ---------- Ground: tiles of paving, asphalt, sand and water. Every tile repeats without a seam. ----------
const S = 512, wrap = (g, fn) => { for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { g.save(); g.translate(x, y); fn(); g.restore(); } };
const grain = (g, r, n, a, size = 1.6) => { a *= 0.12; n *= 0.3; for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * a})` : `rgba(255,255,255,${r() * a})`; g.fillRect(r() * S, r() * S, r() * size + 0.6, r() * size + 0.6); } };
const tone = (r, color, by) => { const c = new T.Color(color), h = {}; c.getHSL(h); return `#${c.setHSL(h.h, h.s, Math.max(0, Math.min(1, h.l + (r() - 0.5) * by))).getHexString()}`; };
const blotches = (g, r, n, colors, a, lo, hi) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, q = lo + r() * (hi - lo), c = pick(r, colors), sq = 0.5 + r() * 0.5; wrap(g, () => { g.globalAlpha = Math.min(a, 0.6); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, q, q * sq, 0, 0, 7); g.fill(); }); } g.globalAlpha = 1; };
const calmer = (joint, base, by = 0.6) => `#${new T.Color(joint).lerp(new T.Color(base), by).getHexString()}`; // seen from high up, strong joints only flicker
const DRAW = {
  asphalt(g, r, { base, wear = 0.05, cracks = 0, patches = 0 }) { g.fillStyle = calmer(base, '#a3a8b8', 0.38); g.fillRect(0, 0, S, S); blotches(g, r, 12, ['#000', '#fff'], wear * 0.18, 50, 120); cracks = 0; grain(g, r, 16000, 0.16); for (let i = 0; i < patches; i++) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(40 + r() * 300, 40 + r() * 300, 50 + r() * 90, 40 + r() * 110); } g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.4; for (let i = 0; i < cracks; i++) { let x = 40 + r() * 430, y = 30 + r() * 200; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 8; j++) g.lineTo((x += (r() - 0.5) * 34), (y += r() * 32)); g.stroke(); } },
  // Rows of blocks: cobbles, setts, slabs and bricks, by size.
  blocks(g, r, { base, joint, cols = 8, rows = 8, by = 0.1, round = 3, gap = 2, colors }) { by *= 0.5; g.fillStyle = calmer(joint, colors ? colors[0] : base); g.fillRect(0, 0, S, S); const w = S / cols, h = S / rows; for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) { const x = (i - (j % 2) / 2) * w, c = colors ? pick(r, colors) : base; g.fillStyle = tone(rng((i % cols) * 97 + j * 13 + 5), c, by); g.beginPath(); g.roundRect(x + gap / 2, j * h + gap / 2, w - gap, h - gap, round); g.fill(); } grain(g, r, 9000, 0.12); },
  brick(g, r, { base, joint, by = 0.1 }) { by *= 0.5; g.fillStyle = calmer(joint, base); g.fillRect(0, 0, S, S); const q = 32; for (let y = -1; y < 17; y++) for (let x = -2; x < 17; x++) { const u = (((x - y) % 4) + 4) % 4; if (u === 0 || u === 2) { g.fillStyle = tone(rng(((x + 32) % 16) * 31 + ((y + 32) % 16) * 7), base, by); if (u === 0) g.fillRect(x * q + 1, y * q + 1, q * 2 - 2, q - 2); else g.fillRect(x * q + 1, y * q + 1, q - 2, q * 2 - 2); } } grain(g, r, 9000, 0.12); },
  planks(g, r, { base, n = 16 }) { const h = S / n; for (let i = 0; i < n; i++) { g.fillStyle = tone(r, base, 0.1); g.fillRect(0, i * h, S, h - 2); g.fillStyle = 'rgba(30,18,8,.75)'; g.fillRect(0, i * h + h - 2, S, 2); g.strokeStyle = 'rgba(60,36,18,.2)'; for (let j = 0; j < 3; j++) { const y = i * h + 4 + r() * (h - 8); g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); } } grain(g, r, 6000, 0.12); },
  ground(g, r, { base, spots, n = 90, a = 0.3, lo = 8, hi = 46, fine = 0.16 }) { g.fillStyle = base; g.fillRect(0, 0, S, S); blotches(g, r, n, spots, a, lo, hi); grain(g, r, 14000, fine, 2.4); },
  water(g, r, { base, light }) { g.fillStyle = base; g.fillRect(0, 0, S, S); blotches(g, r, 24, ['#000814', light], 0.1, 40, 130); for (let i = 0; i < 230; i++) { const x = r() * S, y = r() * S, w = 14 + r() * 60; wrap(g, () => { g.strokeStyle = light; g.globalAlpha = 0.1 + (w / 74) * 0.3; g.lineWidth = 1 + w / 40; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 6, x + w, y); g.stroke(); }); } g.globalAlpha = 1; },
  // The black and white stone waves of Rio's beachfront.
  waves(g, r, { base, dark }) { g.fillStyle = base; g.fillRect(0, 0, S, S); g.fillStyle = dark; for (let n = -1; n < 5; n++) { g.beginPath(); for (let y = 0; y <= S; y += 8) g.lineTo(n * 128 + 40 * Math.sin((y / S) * 12.566), y); for (let y = S; y >= 0; y -= 8) g.lineTo(n * 128 + 58 + 40 * Math.sin((y / S) * 12.566), y); g.fill(); } g.strokeStyle = 'rgba(120,115,105,.3)'; g.lineWidth = 1; for (let i = 0; i < 64; i++) { g.beginPath(); g.moveTo(0, i * 8); g.lineTo(S, i * 8); g.moveTo(i * 8, 0); g.lineTo(i * 8, S); g.stroke(); } },
};
let grounds = new Map(), waters = [];
// spec: [pattern, options, metres one tile covers, roughness]
export function groundMat(spec, wet) {
  const key = JSON.stringify(spec) + wet; if (grounds.has(key)) return grounds.get(key);
  const [name, o, , rough = 0.92] = spec, map = paint(S, S, (g) => DRAW[name](g, rng(7), o)); map.wrapS = map.wrapT = T.RepeatWrapping;
  const m = new T.MeshStandardMaterial({ map, roughness: name === 'water' ? 0.16 : wet ? 0.24 : rough, metalness: name === 'water' ? 0.25 : 0, color: wet && name !== 'water' ? '#a4a9b2' : '#ffffff' }); if (name === 'water') waters.push(map); grounds.set(key, m); return m;
}
export function freeGrounds() { for (const m of grounds.values()) { m.map.dispose(); m.dispose(); } grounds = new Map(); waters = []; }
export const flow = (t) => { for (const w of waters) w.offset.set(Math.sin(t * 0.3) * 0.03, t * 0.018); };
const planes = new Map();
export function tile(spec, wet, w, d, x, y, z) {
  const m = spec[2] || 7.5, key = `${w},${d},${m}`; if (!planes.has(key)) { const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * w / m, uv.getY(i) * d / m); planes.set(key, g); }
  const q = new T.Mesh(planes.get(key), groundMat(spec, wet)); q.position.set(x, y, z); q.receiveShadow = true; return q;
}

// ---------- Shapes ----------
export const cone = (r, h, n) => shape(`cone${r},${h},${n}`, () => facet(new T.ConeGeometry(r, h, n)));
export const clump = (n) => shape(`clump${n}`, () => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + 0.17 * Math.sin(x * 5 + n * 2.1) * Math.cos(z * 4 + n) + 0.09 * Math.sin(y * 9 + n) + 0.05 * Math.sin(x * 13 + z * 11); p.setXYZ(i, x * q, y * q, z * q); } return facet(g); });
export const dome = (n = 18) => shape(`dome${n}`, () => { const g = new T.SphereGeometry(1, n, 9, 0, 6.2832, 0, 1.5708).toNonIndexed(); return g; });
export const gable = (w, h, d) => shape(`gable${w},${h},${d}`, () => facet(new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2)));
// A roof that slopes in on all four sides, with a flat or pointed top.
export const hip = (w, d, h, tw, td) => shape(`hip${w},${d},${h},${tw},${td}`, () => { const a = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [x / 2, 0, z / 2]), b = [[-tw, -td], [tw, -td], [tw, td], [-tw, td]].map(([x, z]) => [x / 2, h, z / 2]), p = [], quad = (q, e, f, g) => p.push(...q, ...f, ...e, ...q, ...g, ...f); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(a[i], a[j], b[j], b[i]); } quad(b[0], b[1], b[2], b[3]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return facet(g); });
export const arch = (w, h, t, d) => shape(`arch${w},${h},${t},${d}`, () => { const s = new T.Shape(); s.moveTo(-w / 2 - t, 0); s.lineTo(-w / 2 - t, h + t); s.lineTo(w / 2 + t, h + t); s.lineTo(w / 2 + t, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return facet(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -d / 2)); });
export const rod = (k, a, b, r, color, o = {}) => { const p = new T.Vector3(...a), q = new T.Vector3(...b), g = new T.CylinderGeometry(r * (o.taper || 1), r, p.distanceTo(q), 6).toNonIndexed(); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize())); k.add(g, color, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2, o); };
const frond = shape('frond', () => { const p = [], n = 6, at = (i, e) => { const u = i / n, w = Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI) * 0.3; return [u * 2.6, 0.55 * Math.sin(u * 2.2) - u * u * 1.35 - (e ? 0.14 : 0), e * w]; }; for (let i = 0; i < n; i++) for (const e of [-1, 1]) p.push(...at(i, 0), ...at(i + 1, 0), ...at(i, e), ...at(i + 1, 0), ...at(i + 1, e), ...at(i, e)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return facet(g); });
const BLOOM = facet(new T.OctahedronGeometry(1, 0)), leafy = { m: 'leaf' }, GREENS = ['#3f6b34', '#4f7d3c', '#335a2e'], TROPIC = ['#2f7a3c', '#3f9148', '#22622f'];

export const TREE = {
  palm(k, h, r, { trunk = '#8d7458', tones = TROPIC, n = 11, size = 1 } = {}) {
    const bend = (r() - 0.5) * 1.6; let a = [0, 0, 0]; for (let i = 1; i <= 6; i++) { const u = i / 6, b = [bend * u * u, h * u, bend * 0.4 * u * u]; rod(k, a, b, 0.2 - u * 0.08, i % 2 ? trunk : '#7d664d'); a = b; }
    for (let i = 0; i < n; i++) k.add(frond, tones[i % tones.length], a[0], a[1] - 0.05, a[2], { ry: i * 2.4, rz: (i % 3) * 0.2 - 0.12, s: size * (0.85 + r() * 0.3), ...leafy }); for (let i = 0; i < 3; i++) k.ball(0.14, '#7a5a2e', a[0] + Math.cos(i * 2) * 0.22, a[1] - 0.25, a[2] + Math.sin(i * 2) * 0.22);
  },
  round(k, h, r, { trunk = '#5d4a3b', tones = GREENS, wide = 1, n = 11 } = {}) { rod(k, [0, 0, 0], [0.1, h * 0.55, 0], 0.17, trunk, { taper: 0.7 }); for (let i = 0; i < 3; i++) rod(k, [0.08, h * 0.45, 0], [Math.cos(i * 2.1) * wide, h * 0.72, Math.sin(i * 2.1) * wide], 0.08, trunk); for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * 1.5 * wide; k.add(clump(i % 6), tones[i % tones.length], Math.cos(a) * d, h * (0.72 + 0.16 * (1 - i / n)) + (i % 3) * 0.16, Math.sin(a) * d, { s: (0.62 + r() * 0.34) * Math.max(0.8, wide * 0.85), ry: r() * 6, ...leafy }); } },
  // Spread flat and high: the umbrella pines of Rome, the rain trees of Singapore.
  umbrella(k, h, r, { trunk = '#7a5a44', tones = ['#3b6236', '#4a743d', '#2f5230'], wide = 2.4 } = {}) { rod(k, [0, 0, 0], [0.25, h * 0.7, 0], 0.2, trunk, { taper: 0.7 }); for (let i = 0; i < 5; i++) rod(k, [0.22, h * 0.62, 0], [Math.cos(i * 1.26) * wide * 0.7, h * 0.9, Math.sin(i * 1.26) * wide * 0.7], 0.07, trunk); for (let i = 0; i < 14; i++) { const a = i * 2.4, d = Math.sqrt(i / 14) * wide; k.add(clump(i % 6), tones[i % 3], Math.cos(a) * d, h * 0.95 + (r() - 0.5) * 0.25, Math.sin(a) * d, { s: [0.95, 0.48, 0.95], ry: r() * 6, ...leafy }); } },
  cypress(k, h, r) { k.cyl(0.1, 0.14, 0.6, '#5d4a3b', 0, 0.3, 0); for (let i = 0; i < 7; i++) { const u = i / 7; k.add(clump(i % 6), ['#2c4d32', '#365a39', '#244229'][i % 3], 0, 0.7 + h * u * 0.92, 0, { s: [0.62 * Math.sin((u * 0.8 + 0.22) * Math.PI) + 0.08, h * 0.13, 0.62 * Math.sin((u * 0.8 + 0.22) * Math.PI) + 0.08], ry: i + r(), ...leafy }); } },
  pine(k, h, i, { snow = false, tones = ['#27503f', '#2f5d47', '#1f4336'], wide = 1 } = {}) { k.cyl(0.12, 0.2, h * 0.3, '#5b4638', 0, h * 0.13, 0); for (let j = 0; j < 7; j++) { const u = j / 7, q = h * 0.24 * (1.06 - u) * wide; k.add(cone(1, 1, 9), tones[(i + j) % 3], Math.sin(j * 2 + i) * 0.08, h * (0.26 + u * 0.68), 0, { ry: j * 0.9 + i, s: [q, h * 0.24, q], ...leafy }); if (snow) k.add(cone(1, 1, 9), '#f2f6fa', Math.sin(j * 2 + i) * 0.08, h * (0.26 + u * 0.68) + h * 0.045, 0, { ry: j * 0.9 + i, s: [q * 0.8, h * 0.19, q * 0.8] }); } },
  bush(k, r, tones = GREENS, n = 5, q = 1) { for (let i = 0; i < n; i++) k.add(clump(i % 6), tones[i % tones.length], (r() - 0.5) * 1.7 * q, (0.3 + r() * 0.3) * q, (r() - 0.5) * 1.7 * q, { s: [(0.5 + r() * 0.35) * q, (0.42 + r() * 0.28) * q, (0.5 + r() * 0.35) * q], ry: r() * 6, ...leafy }); },
  // Big arching leaves from the ground: banana plants, ferns, traveller palms.
  fern(k, r, { tones = TROPIC, size = 1, n = 8 } = {}) { for (let i = 0; i < n; i++) k.add(frond, tones[i % tones.length], 0, 0.2, 0, { ry: i * 2.4 + r(), rz: 0.5 + r() * 0.3, s: size * (0.55 + r() * 0.25), ...leafy }); },
  hedge(k, l, tones = GREENS, h = 0.9, w = 0.9) { const n = Math.ceil(l / 0.6); k.box(w * 0.9, h * 0.8, l, tones[2], 0, h * 0.4, 0, 0.1, leafy); for (let i = 0; i < n; i++) for (const x of [-0.24, 0.24]) k.add(clump((i + (x > 0 ? 2 : 0)) % 6), tones[(i * 2 + (x > 0 ? 1 : 0)) % tones.length], x * w, h * 0.72, -l / 2 + (i + 0.5) * (l / n), { s: [w * 0.46, h * 0.42, 0.42], ry: i, ...leafy }); },
  flowers(k, r, colors, n = 26, w = 1.4, l = 1.4, y = 0.5) { for (let i = 0; i < n; i++) k.add(BLOOM, pick(r, colors), (r() - 0.5) * w, y + (r() - 0.5) * 0.35, (r() - 0.5) * l, { s: 0.09 + r() * 0.09, ...leafy }); },
  rock(k, r, tones = ['#77757a', '#8a878b', '#646267'], q = 1) { k.add(clump(Math.floor(r() * 6)), pick(r, tones), 0, 0.08 * q, 0, { s: [(0.5 + r() * 0.5) * q, (0.35 + r() * 0.35) * q, (0.5 + r() * 0.5) * q], ry: r() * 6 }); },
};

// ---------- Buildings. Local +x faces the road; cam is which end (+1/-1 along z) faces the camera. ----------
const LIT = ['#ffd48a', '#ffe2ae', '#f7bf70'];
export function building(k, r, o) {
  const { w = 7, d = 7, h = 9, wall = '#ddd', trim = WHITE, floors = 3, cols = 3, roof = 'flat', tiles = '#7a4a3a', lit = false, cam = 1, ground = null, base = 0, ww = 0.9, wh = 1.35, sill = true, balcony = null, shutters = null, awning = null, door = null, win = GLASS, arched = false, rise = 1.9, rail = DARK } = o;
  k.box(w, h, d, wall, 0, h / 2, 0, 0.01); const f = w / 2, fh = h / floors, end = (cam * d) / 2;
  if (base) k.box(w + 0.1, base, d + 0.1, o.baseColor || '#8e8a84', 0, base / 2, 0, 0.01);
  const pane = (x, y, z, face) => { const on = lit && r() < 0.62, c = on ? pick(r, LIT) : win, q = on ? { glow: true } : { m: 'glass' }, side = face === 'end'; const b = (a, hh, l, col, dx, dy, opt) => (side ? k.box(l, hh, a, col, x, y + dy, z + cam * dx, 0.01, opt) : k.box(a, hh, l, col, x + dx, y + dy, z, 0.01, opt)); b(0.08, wh + 0.22, ww + 0.22, trim, 0.02, 0); b(0.08, wh, ww, c, 0.05, 0, q); b(0.1, 0.05, ww, trim, 0.055, 0.1); if (sill) b(0.24, 0.08, ww + 0.36, trim, 0.09, -wh / 2 - 0.12); if (arched) b(0.09, 0.2, ww * 0.6, trim, 0.03, wh / 2 + 0.16); if (shutters) for (const e of [-1, 1]) (side ? k.box(0.34, wh, 0.07, shutters, x + e * (ww / 2 + 0.26), y, z + cam * 0.05, 0.01) : k.box(0.07, wh, 0.34, shutters, x + 0.05, y, z + e * (ww / 2 + 0.26), 0.01)); };
  const gap = d / cols; for (let i = ground ? 1 : 0; i < floors; i++) { const y = fh * (i + 0.52); for (let c = 0; c < cols; c++) { const z = -d / 2 + gap * (c + 0.5); if (!i && door && c === Math.floor(cols / 2)) { k.box(0.1, 2.15, 1.05, trim, f + 0.03, 1.08, z, 0.01).box(0.12, 1.95, 0.85, door, f + 0.05, 0.98, z, 0.01).box(0.7, 0.16, 1.3, '#a9a5a0', f + 0.35, 0.08, z, 0.01); continue; } pane(f, y, z);
      if (balcony && i >= (balcony.from ?? 1) && (balcony.every || c % 2 === 0)) { k.box(0.85, 0.1, balcony.every ? gap : ww + 0.7, balcony.slab || trim, f + 0.42, y - wh / 2 - 0.2, z, 0.01); const l = balcony.every ? gap : ww + 0.7; if (balcony.glass) k.box(0.05, 0.75, l, '#9fc4c8', f + 0.82, y - wh / 2 + 0.2, z, 0.01, { m: 'glass' }); else { k.box(0.05, 0.05, l, rail, f + 0.82, y - wh / 2 + 0.55, z, 0.01); for (let b = 0; b < 6; b++) k.box(0.035, 0.68, 0.035, rail, f + 0.82, y - wh / 2 + 0.2, z - l / 2 + (b + 0.5) * (l / 6), 0.005); } } }
    for (let c = 0; c < Math.max(1, Math.round(w / 3)); c++) pane(-w / 2 + (w / Math.max(1, Math.round(w / 3))) * (c + 0.5), y, end, 'end'); }
  if (ground) { // a shop: glazing, a fascia and often an awning
    k.box(0.1, fh * 0.82, d * 0.92, ground, f + 0.02, fh * 0.45, 0, 0.01).box(0.1, fh * 0.55, d * 0.8, lit ? '#ffdf9c' : win, f + 0.06, fh * 0.42, 0, 0.01, lit ? { glow: true } : { m: 'glass' }).box(0.24, 0.42, d * 0.96, ground, f + 0.08, fh * 0.9, 0, 0.01); for (const z of [-0.18, 0.18]) k.box(0.13, fh * 0.6, 0.08, ground, f + 0.07, fh * 0.42, z * d, 0.01);
    if (awning) { const n = Math.round(d / 0.7); for (let i = 0; i < n; i++) k.box(1.35, 0.06, d * 0.92 / n, awning[i % awning.length], f + 0.72, fh * 0.76, -d * 0.46 + (i + 0.5) * (d * 0.92 / n), 0.01, { rz: -0.34 }); } }
  if (roof === 'flat') k.box(w + 0.3, 0.42, d + 0.3, trim, 0, h + 0.1, 0, 0.02).box(w - 0.3, 0.06, d - 0.3, o.top || '#8f8d8a', 0, h + 0.33, 0, 0.01);
  else if (roof === 'gable') { const t = Math.atan2(rise, d / 2 + 0.4), l = Math.hypot(rise, d / 2 + 0.55); k.add(gable(d, rise, w - 0.02), wall, 0, h, 0, { ry: Math.PI / 2 }); for (const e of [-1, 1]) k.box(w + 0.9, 0.18, l, tiles, 0.05, h + rise / 2 - 0.02, e * (d / 4 + 0.14), 0.01, { rx: e * t }); }
  else if (roof === 'hip') k.box(w + 0.7, 0.16, d + 0.7, trim, 0, h + 0.05, 0, 0.01).add(hip(w + 0.8, d + 0.8, rise, w * 0.35, d * 0.12), tiles, 0, h + 0.12, 0);
  else if (roof === 'mansard') { k.box(w + 0.4, 0.22, d + 0.3, trim, 0, h + 0.05, 0, 0.02).add(hip(w, d, 1.9, w - 1.3, d - 0.9), tiles, 0, h + 0.14, 0).add(hip(w - 1.3, d - 0.9, 0.5, w - 3.6, d - 2.6), '#6c757e', 0, h + 2.04, 0); for (let c = 0; c < cols; c++) { const z = -d / 2 + gap * (c + 0.5), on = lit && r() < 0.5; k.box(0.75, 1.2, 0.95, trim, f - 0.38, h + 0.98, z, 0.02).box(0.08, 0.85, 0.62, on ? LIT[0] : win, f + 0.01, h + 0.95, z, 0.01, on ? { glow: true } : { m: 'glass' }); } for (const e of [-1, 1]) k.box(0.7, 1.3, 1.1, '#b9a68b', -0.6, h + 2.9, e * (d / 2 - 0.7), 0.02); }
}
// Curtain-wall tower. Offices light up in bands at night.
export function tower(k, r, { w = 9, d = 9, h = 26, glass = '#4c7684', frame = '#dfe3e4', lit = false, cam = 1, step = 2.4, fins = true }) {
  k.box(w, h, d, glass, 0, h / 2, 0, 0.02, { m: 'glass' }); const n = Math.floor(h / step); for (let i = 1; i <= n; i++) { k.box(w + 0.16, 0.16, d + 0.16, frame, 0, i * step, 0, 0.01); if (lit) for (let j = 0; j < 4; j++) { if (r() < 0.45) k.box(0.05, step * 0.6, d / 4 - 0.35, pick(r, LIT), w / 2 + 0.03, (i - 0.5) * step, -d / 2 + (j + 0.5) * (d / 4), 0.01, { glow: true }); if (r() < 0.4) k.box(w / 4 - 0.35, step * 0.6, 0.05, pick(r, LIT), -w / 2 + (j + 0.5) * (w / 4), (i - 0.5) * step, cam * (d / 2 + 0.03), 0.01, { glow: true }); } }
  if (fins) for (let j = 0; j <= 4; j++) { k.box(0.12, h, 0.1, frame, w / 2 + 0.05, h / 2, -d / 2 + (j * d) / 4, 0.01).box(0.1, h, 0.12, frame, -w / 2 + (j * w) / 4, h / 2, cam * (d / 2 + 0.05), 0.01); } k.box(w + 0.5, 3.1, d + 0.5, lit ? '#ffe3b0' : '#33454c', 0, 1.6, 0, 0.02, lit ? { glow: true } : { m: 'glass' }).box(w + 1.6, 0.22, d + 1.2, frame, 0.3, 3.25, 0, 0.03);
}

// ---------- Street furniture ----------
export const PROP = {
  table(k, top = '#8a6a48', cloth) { k.cyl(0.42, 0.42, 0.05, cloth || top, 0, 0.74, 0).cyl(0.04, 0.05, 0.72, DARK, 0, 0.37, 0).cyl(0.24, 0.26, 0.04, DARK, 0, 0.03, 0); for (const z of [-0.72, 0.72]) k.box(0.4, 0.05, 0.4, top, 0, 0.45, z, 0.01).box(0.4, 0.45, 0.05, top, 0, 0.7, z * 1.26, 0.01).box(0.32, 0.43, 0.32, DARK, 0, 0.22, z, 0.01); },
  parasol(k, color, color2 = color, h = 2.3, q = 1.25) { k.cyl(0.035, 0.035, h, '#cfc9bd', 0, h / 2, 0); for (let i = 0; i < 8; i++) k.add(shape(`para${q}`, () => { const a = 0.3927, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0.42, 0, q * Math.cos(-a), 0, q * Math.sin(-a) * -1, q * Math.cos(a), 0, -q * Math.sin(a)], 3)); return facet(g); }), i % 2 ? color2 : color, 0, h, 0, { ry: i * 0.7854, m: 'leaf' }); },
  lounger(k, c) { k.box(1.7, 0.08, 0.6, c, 0, 0.3, 0, 0.02).box(0.65, 0.08, 0.6, c, -0.95, 0.5, 0, 0.02, { rz: -0.7 }); for (const x of [-0.7, 0.7]) k.box(0.05, 0.28, 0.5, '#d8d2c6', x, 0.14, 0, 0.01); },
  bike(k, c) { const ring = shape('ring', () => new T.TorusGeometry(0.33, 0.028, 5, 14).toNonIndexed()); for (const z of [-0.52, 0.52]) k.add(ring, DARK, 0, 0.35, z, { ry: Math.PI / 2 }); rod(k, [0, 0.35, 0.52], [0, 0.8, 0.28], 0.025, c); rod(k, [0, 0.35, 0.52], [0, 0.38, 0.05], 0.025, c); rod(k, [0, 0.38, 0.05], [0, 0.8, 0.28], 0.025, c); rod(k, [0, 0.38, 0.05], [0, 0.82, -0.36], 0.025, c); rod(k, [0, 0.35, -0.52], [0, 1.0, -0.34], 0.025, c); k.box(0.5, 0.04, 0.05, DARK, 0, 1.02, -0.32, 0.01).box(0.13, 0.06, 0.26, DARK, 0, 0.88, 0.3, 0.02); },
  bench(k, c = '#7d5c3e') { for (let i = 0; i < 3; i++) k.box(0.13, 0.05, 1.7, c, -0.17 + i * 0.17, 0.46, 0, 0.01).box(0.05, 0.13, 1.7, c, -0.32 - i * 0.03, 0.62 + i * 0.16, 0, 0.01); for (const z of [-0.65, 0.65]) k.box(0.5, 0.45, 0.07, DARK, 0, 0.22, z, 0.01).box(0.06, 0.6, 0.07, DARK, -0.36, 0.72, z, 0.01); },
  boat(k, hullc, deck = '#c9b08a', cabin = null, l = 5) { k.add(shape(`boat${l}`, () => { const s = new T.Shape(); s.moveTo(-0.9, -l / 2); s.lineTo(0.9, -l / 2); s.lineTo(1.05, l * 0.1); s.quadraticCurveTo(0.8, l * 0.38, 0, l / 2); s.quadraticCurveTo(-0.8, l * 0.38, -1.05, l * 0.1); return facet(new T.ExtrudeGeometry(s, { depth: 0.75, bevelEnabled: false }).rotateX(-Math.PI / 2)); }), hullc, 0, -0.1, 0).box(1.5, 0.05, l * 0.62, deck, 0, 0.66, l * 0.14, 0.01); if (cabin) k.box(1.2, 0.85, l * 0.28, cabin, 0, 1.05, l * 0.12, 0.05).box(1.22, 0.3, l * 0.24, GLASS, 0, 1.2, l * 0.12, 0.02, { m: 'glass' }).box(1.4, 0.08, l * 0.34, WHITE, 0, 1.5, l * 0.12, 0.02); },
  bin: (k, c = '#3c5a4a') => k.cyl(0.26, 0.23, 0.85, c, 0, 0.45, 0).cyl(0.28, 0.28, 0.07, DARK, 0, 0.9, 0),
  planter(k, r, l = 1.6, tones = GREENS, pot = '#a08d7a') { k.box(0.7, 0.5, l, pot, 0, 0.25, 0, 0.03); TREE.hedge(k, l - 0.15, tones, 1.0, 0.7); },
  vending(k, lit, c = '#d8dde0') { k.box(0.8, 1.95, 1.1, c, 0, 0.98, 0, 0.04).box(0.06, 0.95, 0.92, lit ? '#f2fbff' : '#c4d8de', 0.4, 1.3, 0, 0.01, lit ? { glow: true } : { m: 'glass' }); for (let i = 0; i < 10; i++) k.box(0.05, 0.22, 0.1, ['#c93a2b', '#2b66b0', '#3a8a55', '#e0a52a', '#efefef'][i % 5], 0.44, i < 5 ? 1.5 : 1.12, -0.34 + (i % 5) * 0.17, 0.01); k.box(0.06, 0.18, 0.7, DARK, 0.4, 0.42, 0, 0.01); },
  mast(k, h, wires = 0) { k.cyl(0.13, 0.17, h, '#77746f', 0, h / 2, 0).box(0.12, 0.12, 1.9, '#5c5a58', 0, h - 0.6, 0, 0.01).box(0.12, 0.12, 1.4, '#5c5a58', 0, h - 1.3, 0, 0.01).cyl(0.24, 0.24, 0.8, '#8b9092', 0.32, h - 2.2, 0); for (let i = 0; i < wires; i++) k.box(0.022, 0.022, 15, '#1e1e22', 0, h - 0.55 - (i % 2) * 0.7, 0, 0.004); },
};

// Edge of the road, 30 m of it. x is towards the road.
export const RAIL = {
  guard(k, l, c = '#b9bfc3') { k.box(0.07, 0.3, l, c, 0, 0.62, 0, 0.01, { m: 'trim' }).box(0.1, 0.07, l, '#dfe3e5', 0.02, 0.7, 0, 0.01, { m: 'trim' }); for (let z = -l / 2 + 1; z < l / 2; z += 2) k.box(0.1, 0.7, 0.12, '#8b9195', -0.07, 0.35, z, 0.01); },
  timber(k, l, c = '#7a5a3e', snow) { for (const y of [0.42, 0.82]) k.box(0.1, 0.17, l, c, 0, y, 0, 0.01); for (let z = -l / 2 + 1; z < l / 2; z += 2) k.box(0.18, 1.02, 0.18, '#694c34', 0, 0.51, z, 0.01); if (snow) k.box(0.18, 0.09, l, '#f4f8fb', 0, 0.94, 0, 0.03); },
  rope(k, l) { for (let z = -l / 2 + 1; z < l / 2; z += 2) k.cyl(0.1, 0.12, 0.95, '#a98b66', 0, 0.47, z).cyl(0.12, 0.12, 0.06, '#efe7d8', 0, 0.96, z); for (const y of [0.5, 0.8]) k.box(0.06, 0.06, l, '#d8c7a4', 0, y, 0, 0.02); },
  iron(k, l, c = '#1d2023') { for (const y of [0.18, 0.92]) k.box(0.05, 0.05, l, c, 0, y, 0, 0.01, { m: 'trim' }); for (let z = -l / 2 + 0.25; z < l / 2; z += 0.5) k.box(0.035, 0.98, 0.035, c, 0, 0.52, z, 0.005, { m: 'trim' }); for (let z = -l / 2 + 1; z < l / 2; z += 3) k.box(0.1, 1.08, 0.1, c, 0, 0.54, z, 0.01).ball(0.08, c, 0, 1.12, z); },
  stone(k, l, c = '#c9b796', cap = '#ddd0b6') { k.box(0.34, 0.72, l, c, 0, 0.36, 0, 0.02).box(0.46, 0.12, l, cap, 0, 0.78, 0, 0.02); for (let z = -l / 2 + 1; z < l / 2; z += 3) k.box(0.48, 0.96, 0.48, cap, 0, 0.48, z, 0.03); },
  plaster(k, l) { k.box(0.42, 0.74, l, '#f7f5f0', 0, 0.37, 0, 0.12); },
  glass(k, l) { k.box(0.16, 0.14, l, '#cfd4d6', 0, 0.07, 0, 0.02).box(0.07, 0.06, l, '#d9dee0', 0, 1.0, 0, 0.02, { m: 'chrome' }); for (let z = -l / 2 + 1; z < l / 2; z += 2) k.box(0.035, 0.72, 1.86, '#a9cdd2', 0, 0.55, z, 0.008, { m: 'glass' }); },
  striped(k, l, a = '#e6b422', b = '#26272b') { for (let i = 0, n = l / 1.5; i < n; i++) k.box(0.3, 0.52, 1.5, i % 2 ? a : b, 0, 0.26, -l / 2 + (i + 0.5) * 1.5, 0.03); },
  bollards(k, l, c = '#3b4a50') { for (let z = -l / 2 + 0.75; z < l / 2; z += 1.5) k.cyl(0.09, 0.11, 0.9, c, 0, 0.45, z).cyl(0.1, 0.1, 0.08, '#e8e4da', 0, 0.76, z); k.box(0.05, 0.05, l, c, 0, 0.6, 0, 0.01); },
};
// Lamps lean over the parking bays. Local +x is the road.
export const LAMP = {
  modern(k, lit, c = '#8d949a') { rod(k, [0, 0, 0], [0, 7.2, 0], 0.1, c); rod(k, [0, 7.1, 0], [2.3, 7.6, 0], 0.06, c); k.box(1.1, 0.09, 0.3, c, 2.5, 7.62, 0, 0.03).box(0.9, 0.04, 0.22, lit ? '#fff0cc' : '#e3e8e8', 2.5, 7.56, 0, 0.01, { glow: lit }); },
  lantern(k, lit, c = '#1e2124', arms = 1) { k.cyl(0.16, 0.2, 0.7, c, 0, 0.35, 0).cyl(0.07, 0.09, 4.2, c, 0, 2.6, 0).cyl(0.12, 0.12, 0.1, c, 0, 3.6, 0); const head = (x) => k.cyl(0.24, 0.14, 0.5, lit ? '#ffdd97' : '#d6dcd6', x, 4.95, 0, { glow: lit }).add(cone(0.32, 0.3, 6), c, x, 5.36, 0).box(0.34, 0.05, 0.34, c, x, 4.68, 0, 0.01); if (arms > 1) { k.box(1.5, 0.06, 0.06, c, 0, 4.5, 0, 0.01); head(-0.7); head(0.7); } else head(0); },
  globe(k, lit, c = '#d9dcda') { k.cyl(0.07, 0.1, 4.4, c, 0, 2.2, 0).ball(0.34, lit ? '#ffeec4' : '#f3f3ee', 0, 4.65, 0, { glow: lit }); },
  timber(k, lit) { k.box(0.2, 4.6, 0.2, '#6b4e36', 0, 2.3, 0, 0.02).box(1.0, 0.14, 0.14, '#6b4e36', 0.4, 4.4, 0, 0.02).box(0.34, 0.5, 0.34, lit ? '#ffd690' : '#e2dccb', 0.8, 4.0, 0, 0.02, { glow: lit }).box(0.44, 0.08, 0.44, '#2c2a28', 0.8, 4.3, 0, 0.01); },
};

// ---------- Signs. Drawn once and shared. ----------
const boards = new Map(), boardGeo = new T.BoxGeometry(1, 1, 1);
export function signMat(text, { bg = '#b5281e', fg = '#fff', tall = false, lit = false, edge = '' } = {}) {
  const key = `${text}|${bg}|${fg}|${tall}|${lit}`; if (boards.has(key)) return boards.get(key);
  const W = tall ? 96 : 320, H = tall ? 320 : 96, map = paint(W, H, (g) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = edge || fg; g.lineWidth = 4; g.strokeRect(6, 6, W - 12, H - 12); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; if (tall) { const c = [...text], q = Math.min(72, 280 / c.length); g.font = `900 ${q * 0.92}px "Overpass", sans-serif`; c.forEach((ch, i) => g.fillText(ch, W / 2, H / 2 + (i - (c.length - 1) / 2) * q)); } else { g.font = '900 56px "Overpass", sans-serif'; g.fillText(text, W / 2, H / 2 + 5, W - 34); } });
  const m = lit ? new T.MeshBasicMaterial({ map }) : new T.MeshStandardMaterial({ map, roughness: 0.6 }); boards.set(key, m); return m;
}

// The camera looks across the road from the right, so whatever stands on that side is kept low enough to see the parking
// spaces over it: buildings get shorter, trees smaller. Buildings also turn their front to the camera.
const REACH = 0.93; // how far a metre of height hides the ground behind it, measured across the road
function near(k, x, z, ry, q, fn) {
  const from = Object.fromEntries(Object.entries(k.parts).map(([n, v]) => [n, v.length])); k.at(x, 0, z, ry, q, () => fn(k)); const mine = Object.entries(k.parts).flatMap(([n, v]) => v.slice(from[n])), all = new T.Box3();
  for (const g of mine) { g.computeBoundingBox(); all.union(g.boundingBox); } const block = x >= 17 && all.max.x - all.min.x > 4, most = Math.max(2.4, ((block ? all.min.x : x) - 9.7) / REACH), s = most / all.max.y; if (s >= 1) return;
  const m = new T.Matrix4().makeTranslation(x, 0, z).multiply(new T.Matrix4().makeScale(block ? 1 : s, s, block ? 1 : s)).multiply(new T.Matrix4().makeTranslation(-x, 0, -z)); for (const g of mine) g.applyMatrix4(m);
}

// ---------- One 30 m piece of road ----------
export function buildSection(index, place, th, seed = 1) {
  const g = new T.Group(), k = new Kit(), lit = th.lit, wet = th.wet, z0 = -index * SECTION, mid = z0 - SECTION / 2, R = place.road, r0 = rng(seed * 31 + index * 7 + 303), snow = th.weather === 'snow' || !!place.snow;
  const lay = (spec, w, x, y) => g.add(tile(spec, wet, w, SECTION, x, y, mid)); lay(R.lane, 8.4, 0, 0.012); for (const side of [-1, 1]) lay(R.bay, 5.4, side * 6.9, 0.012);
  const line = R.line || '#e9e7e2', kerb = R.kerb || '#bdbab4';
  if (R.dash !== false) for (let i = 0; i < 5; i++) k.box(0.15, 0.02, 2.7, line, 0, 0.018, z0 - 3 - i * 6, 0.004);
  for (const side of [-1, 1]) {
    const r = rng(seed * 131 + index * 17 + (side > 0 ? 5 : 2)), flip = side > 0 ? Math.PI : 0;
    const s = { k, r, side, lit, wet, snow, cam: 1, index: index + 60, sea: side === (place.sea || 0),
      // x metres from the middle of the road, dz metres up the road; local +x faces the road.
      put: (x, dz, fn, ry = 0, q = 1) => { if (side < 0) k.at(-x, 0, z0 - dz, ry, q, () => fn(k)); else near(k, x, z0 - dz, x >= 17 ? ry : flip + ry, q, fn); },
      ground: (spec, x0, x1, y = 0.02) => lay(spec, x1 - x0, side * (x0 + x1) / 2, y),
      sign: (text, x, y, dz, w, h, o = {}) => { const m = new T.Mesh(boardGeo, signMat(text, { ...o, tall: h > w, lit: lit && o.neon !== false })); const low = side > 0 && y > 2 ? 0.58 : 1; m.scale.set(w * (h > w ? low : 1), h * low, 0.12); m.position.set(side > 0 && x > 14 ? 40 - x : side * x, y * low, z0 - dz); if (o.road) m.rotation.y = Math.PI / 2; m.castShadow = true; g.add(m); } };
    k.box(0.16, 0.02, SECTION, line, side * 4.25, 0.018, mid, 0.004).box(0.32, 0.2, SECTION, kerb, side * 9.75, 0.06, mid, 0.02);
    lay(R.walk, 2.6, side * 11.2, 0.09); lay(s.snow && R.snowy ? R.snowy : (side < 0 ? R.left : R.right), 60, side * 42.4, -0.02);
    k.at(side * 9.88, 0.1, mid, flip, 1, () => RAIL[(s.sea && place.seaRail) || place.rail](k, SECTION, place.railColor, s.snow));
    for (const dz of place.lamps || (lit ? [7, 22] : [side < 0 ? 7 : 22])) { k.at(side * 10.5, 0, z0 - dz, flip, side < 0 ? 1 : 0.8, () => LAMP[place.lamp](k, lit, place.lampColor)); if (lit) { const m = flat(lampGlow(), 16, 20, side * 7.4, 0.06, z0 - dz, false); g.add(m); } }
    place.build(s);
  }
  const e = r0() < 0.5 ? -1 : 1, z = z0 - SECTION * 0.44; k.cyl(0.05, 0.05, 2.7, STEEL, e * 10.7, 1.3, z); const sign = new T.Mesh(boardGeo, signFace()); sign.scale.set(0.95, 0.95, 0.06); sign.position.set(e * 10.7, 2.6, z); sign.castShadow = true; g.add(sign);
  g.add(k.build()); return g;
}
export function disposeSection(g) { const own = new Set(Object.values(MATS)); g.traverse((o) => { if (o.isMesh && own.has(o.material)) o.geometry.dispose(); }); }
