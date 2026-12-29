// Everything visible is made here. Shapes are baked into single vertex-coloured
// meshes so a full street stays cheap enough for phones.
import { CARS } from './unlocks.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SECTION, SLOT, tierOf, rng } from './logic.js';


export const PAINT = ['#ff6f61', '#ffc94d', '#7c9cf5', '#f79ac0', '#5fc58f', '#ff9d5c'];
const GLASS = '#2a3a5c', TYRE = '#2b2c3d', CREAM = '#fff6e2', WOOD = '#b5763c', CHROME = '#eef1f6';

// Pip is free; the other ten are bought with what you earn.
export const VEHICLES = [
  { id: 'pip', name: 'Pip', paint: '#ff3b3f' },
  { id: 'scoop', name: 'Scoop', paint: '#ff7fb5' },
  { id: 'loaf', name: 'Loaf', paint: '#ff9a3c' },
  { id: 'posy', name: 'Posy', paint: '#37c763' },
  { id: 'nook', name: 'Nook', paint: '#17b9c9' },
  { id: 'tubby', name: 'Tubby', paint: '#3f7bff' },
  { id: 'clod', name: 'Clod', paint: '#ff7a1f' },
  { id: 'marlin', name: 'Marlin', paint: '#1f8fff' },
  { id: 'kettle', name: 'Kettle', paint: '#6a55e8' },
  { id: 'zip', name: 'Zip', paint: '#ffc414' },
  { id: 'duchess', name: 'Duchess', paint: '#a63df0' },
].map((v) => ({ ...v, ...CARS[v.id] })); // prices and unlock speeds live in unlocks.js

// Physically based: each part catches the sky and the sun the way its real material would.
const pbr = (roughness, metalness = 0, o) => new T.MeshStandardMaterial({ vertexColors: true, roughness, metalness, ...o });
export const MATS = { solid: pbr(0.86), paint: pbr(0.62), glass: pbr(0.25, 0.1), chrome: pbr(0.55, 0.1), trim: pbr(0.8), leaf: pbr(0.85, 0, { side: T.DoubleSide }), glow: new T.MeshBasicMaterial({ vertexColors: true }) };

// Colour deepens towards the ground, as if brushed on. Leaves also sway.
export const wind = { value: 0 };
function brushed(mat, { low = 0.82, high = 3.2, sway = false } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = 'varying vec3 vW; uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vW = (modelMatrix * vec4(transformed, 1.)).xyz;
      ${sway ? 'float lift = max(0., vW.y - .4); transformed.x += sin(uWind*1.3 + vW.x*.5 + vW.z*.7)*.012*lift; transformed.z += sin(uWind*1.7 + vW.x*.9)*.009*lift;' : ''}`);
    s.fragmentShader = 'varying vec3 vW;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb * vec3(${low}, ${(low * 0.97).toFixed(3)}, ${(low * 1.12).toFixed(3)}), diffuseColor.rgb, smoothstep(0., ${high.toFixed(1)}, vW.y));`);
  };
  mat.customProgramCacheKey = () => `${low},${high},${sway}`; return mat;
}
brushed(MATS.solid); brushed(MATS.leaf, { low: 0.7, high: 4, sway: true });

const shapes = new Map();
export const shape = (key, make) => {
  if (!shapes.has(key)) { const g = make(); shapes.set(key, g.index ? g.toNonIndexed() : g); }
  return shapes.get(key);
};

// Splits every face so each one catches the light on its own.
export function facet(geo) { const g = geo.index ? geo.toNonIndexed() : geo; if (!g.attributes.uv) g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.computeVertexNormals(); return g; }
export const LEAF = ['#1f5a4e', '#28685a', '#184a45', '#6f8a35', '#8da03c', '#54742f', '#e08a24', '#f0a92e', '#c9601f', '#c99a3a'];

export class Kit {
  parts = { solid: [], paint: [], glass: [], chrome: [], glow: [], trim: [], leaf: [] }; car = false; row = false;
  kind(color, glow, m) { return glow ? 'glow' : m ? m : !this.car ? (LEAF.includes(color) ? 'leaf' : 'solid') : color === GLASS ? 'glass' : color === CHROME ? 'chrome' : color === TYRE || color === WOOD || (this.row && color !== '#ffffff') ? 'trim' : 'paint'; }
  add(geo, color, x, y, z, { rx = 0, ry = 0, rz = 0, s = 1, glow = false, m = '' } = {}) {
    const g = geo.clone(), n = g.attributes.position.count, c = new T.Color(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    const scale = Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s);
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), scale));
    this.parts[this.kind(color, glow, m)].push(g);
    return this;
  }
  box(w, h, d, color, x, y, z, r = 0.25, o) {
    r = Math.min(r, w / 2.05, h / 2.05, d / 2.05);
    return this.add(shape(`b${w},${h},${d},${r}`, () => (r <= 0.03 ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r))), color, x, y, z, o);
  }
  cyl(r1, r2, h, color, x, y, z, o) { return this.add(shape(`c${r1},${r2},${h}`, () => new T.CylinderGeometry(r1, r2, h, 14)), color, x, y, z, o); }
  ball(r, color, x, y, z, o) { return this.add(shape(`s${r}`, () => new T.SphereGeometry(r, 12, 8)), color, x, y, z, o); }
  // Everything added inside fn is moved, turned and scaled together.
  at(x, y, z, ry, scale, fn) {
    const from = Object.fromEntries(Object.entries(this.parts).map(([k, v]) => [k, v.length])); fn(this);
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(scale, scale, scale));
    for (const k in from) for (let i = from[k]; i < this.parts[k].length; i++) this.parts[k][i].applyMatrix4(m);
    return this;
  }
  build() {
    const group = new T.Group();
    for (const [k, mat] of Object.entries(MATS)) {
      if (!this.parts[k].length) continue;
      const m = new T.Mesh(mergeGeometries(this.parts[k]), mat);
      m.castShadow = k !== 'glow'; m.receiveShadow = true; group.add(m);
      this.parts[k].forEach((g) => g.dispose());
    }
    return group;
  }
}

// Angular car bodies: six-sided slices [z, half width, half width on top, bottom, top, depth of the shoulder], nose to tail.
const hull = (key, rows) => shape(`hull${key}`, () => {
  const pos = [], ring = ([z, b, t, y0, y1, c]) => [[b, y0, z], [b, y1 - c, z], [t, y1, z], [-t, y1, z], [-b, y1 - c, z], [-b, y0, z]], tri = (...p) => p.forEach((q) => pos.push(...q)), all = rows.map(ring);
  for (let i = 0; i + 1 < all.length; i++) for (let a = 0; a < 6; a++) { const b = (a + 1) % 6, p = all[i], q = all[i + 1]; tri(p[a], p[b], q[a]); tri(p[b], q[b], q[a]); }
  const p = all[0], q = all.at(-1); for (let a = 1; a < 5; a++) { tri(p[0], p[a + 1], p[a]); tri(q[0], q[a], q[a + 1]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); return facet(g);
});
function bar(k, a, b, r, color) {
  const p = new T.Vector3(...a), q = new T.Vector3(...b), g = new T.CylinderGeometry(r, r, p.distanceTo(q), 8).toNonIndexed();
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), q.clone().sub(p).normalize())); k.add(g, color, (p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
}
// Player cars are toys: their wheels are remembered here and put on big, after the body has been lifted.
function wheels(k, x = 0.76, front = -1.16, back = 1.14, r = 0.37, hub = CHROME) {
  if (k.toy) { k.toy.push([x, front, back, r, hub]); return; }
  for (const sx of [-x, x]) for (const z of [front, back]) {
    const o = Math.sign(sx); const wide = r > 0.45 ? 0.38 : 0.27; if (r < 0.45) k.cyl(r + 0.07, r + 0.07, 0.2, TYRE, sx - o * 0.01, r + 0.02, z, { rz: Math.PI / 2 }); k.cyl(r, r, wide, TYRE, sx, r, z, { rz: Math.PI / 2 }).cyl(r * 0.86, r * 0.86, wide + 0.05, TYRE, sx, r, z, { rz: Math.PI / 2 }).cyl(r * 0.56, r * 0.56, wide + 0.09, hub, sx, r, z, { rz: Math.PI / 2 }).cyl(r * 0.2, r * 0.2, wide + 0.13, TYRE, sx, r, z, { rz: Math.PI / 2 });
  }
}
function chassis(k, color, { hub, rolling = true, arches = true } = {}) {
  k.add(hull('body', [[-1.92, 0.8, 0.76, 0.34, 0.64, 0.05], [-1.84, 0.86, 0.79, 0.24, 0.72, 0.08], [-0.86, 0.89, 0.79, 0.2, 0.9, 0.1], [1.5, 0.89, 0.8, 0.2, 0.98, 0.1], [1.84, 0.86, 0.79, 0.26, 0.95, 0.09], [1.92, 0.82, 0.77, 0.36, 0.86, 0.05]]), color, 0, 0, 0); if (rolling) wheels(k, 0.79, -1.16, 1.14, 0.37, hub);
  for (const x of [-1, 1]) {
    k.box(0.4, 0.17, 0.06, '#fff3cf', x * 0.52, 0.55, -1.92, 0.01, { glow: true }).box(0.16, 0.1, 0.06, '#f08a24', x * 0.62, 0.38, -1.93, 0.01).box(0.42, 0.17, 0.05, '#d92b22', x * 0.54, 0.7, 1.92, 0.01).box(0.1, 0.17, 0.055, '#f08a24', x * 0.27, 0.7, 1.92, 0.01);
    k.box(0.03, 0.15, 2.0, TYRE, x * 0.89, 0.36, 0, 0.005).box(0.3, 0.13, 0.12, TYRE, x * 0.87, 0.95, -0.62, 0.02); for (const z of [-0.5, 0.45]) k.box(0.012, 0.42, 0.022, TYRE, x * 0.888, 0.65, z, 0.003); k.box(0.02, 0.04, 0.17, TYRE, x * 0.89, 0.76, 0.28, 0.004);
    if (arches) for (const z of [-1.16, 1.14]) k.box(0.03, 0.12, 1.02, TYRE, x * 0.885, 0.8, z, 0.005);
  }
  k.box(0.6, 0.13, 0.05, TYRE, 0, 0.55, -1.92, 0.01).box(1.66, 0.13, 0.14, TYRE, 0, 0.33, -1.92, 0.02).box(1.66, 0.14, 0.14, TYRE, 0, 0.4, 1.92, 0.02).box(1.5, 0.25, 0.03, TYRE, 0, 0.7, 1.905, 0.01).box(0.4, 0.13, 0.04, '#f4f4ee', 0, 0.7, 1.935, 0.01);
}
// Glasshouse with a flat roof. y is roof height; the numbers are where glass meets body and roof, front and back.
function greenhouse(k, key, color, [z1, z2, z3, z4], y = 1.44) {
  k.add(hull(`${key}G`, [[z1, 0.74, 0.71, 0.84, 0.9, 0.03], [z2, 0.74, 0.59, 0.84, y - 0.03, y - 0.95], [z3, 0.74, 0.59, 0.84, y - 0.03, y - 0.95], [z4, 0.74, 0.71, 0.84, 0.96, 0.03]]), GLASS, 0, 0, 0).add(hull(`${key}R`, [[z2 - 0.05, 0.6, 0.55, y - 0.05, y + 0.02, 0.05], [z3 + 0.05, 0.6, 0.55, y - 0.05, y + 0.02, 0.05]]), color, 0, 0, 0);
  for (const x of [-1, 1]) { bar(k, [x * 0.73, 0.9, z1], [x * 0.6, y - 0.03, z2], 0.045, color); bar(k, [x * 0.745, 0.92, (z2 + z3) / 2 + 0.1], [x * 0.6, y - 0.03, (z2 + z3) / 2 + 0.1], 0.045, color); bar(k, [x * 0.73, 0.95, z4], [x * 0.6, y - 0.03, z3], 0.07, color); }
  bar(k, [-0.5, 0.96, z1 + 0.13], [0.1, 1.0, z1 + 0.17], 0.012, TYRE);
}
const cabin = (k, color, z = 0.2) => greenhouse(k, `cabin${z}`, color, [-1.0 + z, -0.36 + z, 0.72 + z, 1.3 + z]);

// Tall one-box van, painted in two colours. Returns a helper that sets glass or panels into its leaning sides.
function onebox(k, key, low, up, y = 2.0) {
  k.add(hull('boxLow', [[-1.92, 0.84, 0.82, 0.3, 0.8, 0.05], [-1.84, 0.88, 0.86, 0.22, 1.06, 0.06], [1.86, 0.89, 0.86, 0.22, 1.08, 0.06], [1.92, 0.86, 0.84, 0.34, 1.04, 0.05]]), low, 0, 0, 0);
  k.add(hull(`${key}Up`, [[-1.8, 0.85, 0.84, 1.02, 1.1, 0.03], [-1.36, 0.85, 0.74, 1.02, y, y - 1.15], [1.84, 0.85, 0.74, 1.02, y + 0.02, y - 1.15], [1.9, 0.83, 0.73, 1.02, y - 0.04, y - 1.15]]), up, 0, 0, 0); wheels(k, 0.8);
  const run = Math.hypot(0.44, y - 1.1), tip = Math.atan2(y - 1.1, 0.44), tilt = Math.atan2(0.11, y - 1.15);
  k.box(1.42, 0.04, run * 0.76, GLASS, 0, (y + 1.1) / 2 + 0.03, -1.6, 0.01, { rx: -tip }).box(1.68, 0.14, 0.14, TYRE, 0, 0.36, -1.92, 0.02).box(1.68, 0.14, 0.14, TYRE, 0, 0.38, 1.92, 0.02).box(0.4, 0.13, 0.03, '#f4f4ee', 0, 0.6, 1.93, 0.01).box(1.2, (y - 1.15) * 0.6, 0.04, GLASS, 0, (y + 1.15) / 2, 1.89, 0.01).box(0.02, 0.8, 0.03, TYRE, 0, 0.8, 1.91, 0.004);
  for (const x of [-1, 1]) k.box(0.3, 0.2, 0.06, '#fff3cf', x * 0.6, 0.66, -1.91, 0.01, { glow: true }).box(0.14, 0.1, 0.06, '#f08a24', x * 0.66, 0.5, -1.92, 0.01).box(0.16, 0.36, 0.05, '#d92b22', x * 0.74, 0.8, 1.91, 0.01).box(0.26, 0.24, 0.1, TYRE, x * 0.94, 1.32, -1.42, 0.02).box(0.02, 0.7, 0.022, TYRE, x * 0.885, 0.72, -0.35, 0.003).box(0.02, 0.05, 0.17, TYRE, x * 0.89, 0.92, -0.55, 0.004);
  return (z, w, h, yc, color = GLASS, out = 0.01) => { for (const x of [-1, 1]) k.box(0.04, h, w, color, x * (0.85 - (0.11 * (yc - 1.15)) / (y - 1.15) + out), yc, z, 0.008, { rz: x * tilt }); };
}
const stripe = (k, color, y, h, z = 0, l = 3.6, x = 0.893) => { for (const e of [-1, 1]) k.box(0.014, h, l, color, e * x, y, z, 0.003); };
const lampRow = (k, xs, y, z, r = 0.11) => { for (const x of xs) k.cyl(r * 1.25, r * 1.25, 0.1, TYRE, x, y, z, { rx: Math.PI / 2 }).cyl(r, r, 0.08, '#fff3cf', x, y, z - 0.03, { rx: Math.PI / 2, glow: true }); };
const flares = (k, color, r = 0.37) => { for (const x of [-1, 1]) for (const z of [-1.16, 1.14]) k.box(0.12, 0.13, r * 2.5, color, x * 0.91, r * 2 + 0.08, z, 0.02).box(0.12, 0.3, 0.12, color, x * 0.91, r * 2 - 0.1, z - r * 1.22, 0.02).box(0.12, 0.3, 0.12, color, x * 0.91, r * 2 - 0.1, z + r * 1.22, 0.02); };

const BODIES = {
  pip: (k, c) => { // a small wedge with rally stripes
    chassis(k, c); greenhouse(k, 'pip', c, [-0.78, -0.12, 1.0, 1.72], 1.42);
    for (const x of [-0.2, 0.2]) k.box(0.2, 0.012, 0.99, '#f4efe2', x, 0.818, -1.35, 0.004, { rx: -0.183 }).box(0.2, 0.012, 1.1, '#f4efe2', x, 1.447, 0.44, 0.004);
    k.box(1.3, 0.05, 0.26, TYRE, 0, 1.45, 1.13, 0.01, { rx: -0.12 }).box(1.5, 0.05, 0.22, TYRE, 0, 1.03, 1.8, 0.01); for (const x of [-0.6, 0.6]) k.box(0.06, 0.1, 0.12, TYRE, x, 0.98, 1.8, 0.01);
    stripe(k, '#f4efe2', 0.55, 0.1, 0, 2.5);
  },
  scoop: (k, c) => { // ice cream van: serving hatch, awning, cone on the roof
    const side = onebox(k, 'scoop', c, CREAM, 2.05); side(-0.85, 0.6, 0.48, 1.55); side(0.6, 1.7, 0.6, 1.5, TYRE); side(0.6, 1.56, 0.46, 1.52, '#ffd98a', 0.02); stripe(k, '#ffffff', 0.86, 0.1);
    for (const x of [-1, 1]) { k.box(0.24, 0.05, 1.8, '#ffffff', x * 0.96, 1.16, 0.6, 0.01); for (let i = 0; i < 7; i++) k.box(0.44, 0.05, 0.27, i % 2 ? '#ffffff' : c, x * 0.98, 1.88, -0.21 + i * 0.27, 0.01, { rz: -x * 0.45 }); }
    k.box(1.0, 0.1, 1.0, c, 0, 2.1, 0.5, 0.02).add(shape('cone6', () => facet(new T.CylinderGeometry(0.34, 0.06, 0.62, 8))), '#d99a4e', 0, 2.44, 0.5).ball(0.36, '#f7a9c4', 0, 2.86, 0.5).ball(0.25, '#fff6e6', 0, 3.18, 0.5).ball(0.08, '#d92b22', 0, 3.45, 0.5);
  },
  loaf: (k, c) => { // bakery estate: wood sides, crates of bread on the roof
    chassis(k, c, { arches: false }); greenhouse(k, 'loaf', c, [-0.8, -0.2, 1.55, 1.86], 1.46); stripe(k, '#d9a869', 0.68, 0.28, 0.02, 3.3); stripe(k, '#f0d9ae', 0.83, 0.04, 0.02, 3.3, 0.896); stripe(k, '#f0d9ae', 0.53, 0.04, 0.02, 3.3, 0.896);
    for (const x of [-0.5, 0.5]) k.box(0.05, 0.07, 1.75, TYRE, x, 1.52, 0.68, 0.01); for (const z of [0.2, 1.12]) { k.box(1.1, 0.24, 0.8, WOOD, 0, 1.66, z, 0.01).box(0.98, 0.06, 0.68, '#5b3f2a', 0, 1.77, z, 0.01); for (let i = 0; i < 3; i++) k.box(0.26, 0.24, 0.6, ['#e3a45c', '#d18a43', '#eab56e'][i], -0.32 + i * 0.32, 1.86, z, 0.1).box(0.2, 0.03, 0.06, '#f6dba8', -0.32 + i * 0.32, 1.975, z - 0.12, 0.01).box(0.2, 0.03, 0.06, '#f6dba8', -0.32 + i * 0.32, 1.975, z + 0.1, 0.01); }
  },
  posy: (k, c) => { // flower market flatbed
    k.add(hull('posyCab', [[-1.92, 0.84, 0.82, 0.3, 0.8, 0.05], [-1.84, 0.88, 0.85, 0.22, 1.04, 0.06], [-1.4, 0.88, 0.74, 0.22, 1.84, 0.76], [-0.62, 0.88, 0.74, 0.22, 1.88, 0.8], [-0.56, 0.86, 0.73, 0.24, 1.84, 0.78]]), c, 0, 0, 0); wheels(k, 0.8);
    k.box(1.4, 0.04, 0.68, GLASS, 0, 1.46, -1.64, 0.01, { rx: -1.07 }).box(1.3, 0.44, 0.04, GLASS, 0, 1.52, -0.56, 0.01).box(1.68, 0.14, 0.14, TYRE, 0, 0.36, -1.92, 0.02).box(1.5, 0.22, 2.6, TYRE, 0, 0.5, 0.6, 0.02).box(1.68, 0.12, 0.1, TYRE, 0, 0.42, 1.9, 0.02).box(0.4, 0.13, 0.03, '#f4f4ee', 0, 0.56, 1.95, 0.01).box(1.3, 0.1, 0.04, CREAM, 0, 0.86, -1.89, 0.01);
    for (const x of [-1, 1]) k.box(0.3, 0.2, 0.06, '#fff3cf', x * 0.6, 0.62, -1.91, 0.01, { glow: true }).box(0.04, 0.42, 0.56, GLASS, x * 0.82, 1.46, -1.02, 0.01, { rz: x * 0.18 }).box(0.26, 0.24, 0.1, TYRE, x * 0.94, 1.3, -1.45, 0.02).box(0.3, 0.12, 0.05, '#d92b22', x * 0.62, 0.62, 1.93, 0.01).box(0.05, 0.32, 2.4, WOOD, x * 0.87, 0.94, 0.7, 0.01).box(0.06, 0.05, 2.4, CREAM, x * 0.87, 1.12, 0.7, 0.01);
    k.box(1.78, 0.12, 2.42, '#6b4a35', 0, 0.74, 0.7, 0.01).box(1.7, 0.32, 0.05, WOOD, 0, 0.94, 1.88, 0.01);
    const pots = ['#e8553f', '#f5bd3b', '#f29ab8', '#f7f1e4', '#9b78c9', '#f08a24'];
    for (let i = 0; i < 15; i++) { const x = ((i % 3) - 1) * 0.54, z = -0.2 + Math.floor(i / 3) * 0.45, y = 1.3 + ((i * 7) % 4) * 0.07; k.box(0.36, 0.24, 0.34, '#a9603a', x, 0.92, z, 0.02).add(boulder(i % 5), LEAF[3 + (i % 3)], x, 1.12, z, { s: [0.27, 0.2, 0.24], ry: i }); for (let j = 0; j < 4; j++) k.add(boulder(j), pots[(i * 5 + (i % 2)) % 6], x + Math.cos(j * 1.6 + i) * 0.13, y + (j % 2) * 0.06, z + Math.sin(j * 1.6 + i) * 0.12, { s: 0.1 }); }
  },
  nook: (k, c) => { // camper with a pop-up roof
    const side = onebox(k, 'nook', c, CREAM, 1.92); side(-0.92, 0.56, 0.44, 1.5); side(0.1, 0.95, 0.44, 1.5); side(1.2, 0.9, 0.44, 1.5); for (const z of [-0.26, 0.46, 0.86, 1.54]) side(z, 0.14, 0.42, 1.5, '#e8a03a', 0.022); stripe(k, '#f0a92e', 0.98, 0.07); stripe(k, CREAM, 0.86, 0.05);
    k.box(1.24, 0.3, 1.7, '#e8a03a', 0, 2.04, 0.65, 0.02).box(1.36, 0.1, 1.95, CREAM, 0, 2.26, 0.62, 0.02, { rx: 0.09 }).box(0.9, 0.24, 0.66, '#8f4a34', 0, 2.06, -0.75, 0.03).box(0.94, 0.05, 0.08, TYRE, 0, 2.1, -0.75, 0.01).cyl(0.34, 0.34, 0.16, TYRE, 0, 0.86, 1.98, { rx: Math.PI / 2 }).cyl(0.25, 0.25, 0.18, CREAM, 0, 0.86, 1.98, { rx: Math.PI / 2 });
  },
  tubby: (k, c) => { // short, wide city car wrapped in bumpers
    chassis(k, c, { hub: '#f7f1e4' }); greenhouse(k, 'tubby', '#f7f1e4', [-1.02, -0.55, 1.2, 1.72], 1.66); flares(k, '#f7f1e4'); stripe(k, '#f7f1e4', 0.62, 0.12, 0, 1.4);
    for (const z of [-1.98, 1.98]) { k.box(1.86, 0.22, 0.2, TYRE, 0, 0.44, z, 0.06); for (const x of [-0.42, 0.42]) k.box(0.1, 0.5, 0.1, '#8c909a', x, 0.66, z, 0.02); k.box(1.1, 0.08, 0.1, '#8c909a', 0, 0.9, z, 0.02); }
    lampRow(k, [-0.22, 0.22], 0.76, -2.02); k.box(0.9, 0.2, 1.1, c, 0, 1.78, 0.4, 0.05).box(0.92, 0.03, 1.12, TYRE, 0, 1.76, 0.4, 0.01);
  },
  clod: (k, c) => { // lifted farm pickup on huge muddy tyres
    k.at(0, 0.36, 0, 0, 1, () => {
      chassis(k, c, { rolling: false }); greenhouse(k, 'clod', c, [-0.78, -0.28, 0.32, 0.5], 1.5); flares(k, TYRE); stripe(k, '#6b4a35', 0.34, 0.16, 0, 3.5); stripe(k, '#f7e3b8', 0.7, 0.1, 0, 1.4);
      k.box(1.44, 0.06, 1.16, '#2b2832', 0, 0.99, 1.22, 0.01); for (const x of [-1, 1]) k.box(0.1, 0.12, 1.24, c, x * 0.76, 1.03, 1.22, 0.01).cyl(0.045, 0.045, 0.62, TYRE, x * 0.62, 1.28, 0.74); k.box(1.5, 0.12, 0.08, c, 0, 1.03, 1.84, 0.01).box(1.34, 0.09, 0.09, TYRE, 0, 1.6, 0.74, 0.02);
      lampRow(k, [-0.45, -0.15, 0.15, 0.45], 1.72, 0.7, 0.1); for (let i = 0; i < 2; i++) k.box(0.62, 0.36, 0.84, ['#d9b04c', '#c99a3a'][i], -0.33 + i * 0.66, 1.16, 1.3, 0.02).box(0.64, 0.38, 0.05, '#8c6a2c', -0.33 + i * 0.66, 1.16, 1.3, 0.005);
      k.box(1.3, 0.34, 0.08, '#55505f', 0, 0.62, -2.0, 0.02);
    }); wheels(k, 0.83, -1.16, 1.14, 0.56, '#f0b63c'); k.box(1.2, 0.2, 2.9, TYRE, 0, 0.56, 0, 0.02);
  },
  marlin: (k, c) => { // long-nosed fastback with tail fins
    chassis(k, c, { arches: false }); greenhouse(k, 'marlin', c, [-0.36, 0.2, 0.8, 1.78], 1.34); stripe(k, '#f4efe2', 0.72, 0.07, 0, 3.5); stripe(k, '#f08a24', 0.62, 0.06, 0, 3.5);
    k.box(0.5, 0.07, 1.1, TYRE, 0, 0.88, -1.05, 0.02, { rx: -0.12 }).box(0.6, 0.012, 0.62, '#f4efe2', 0, 1.366, 0.5, 0.004).box(1.76, 0.2, 0.18, '#cfcdd2', 0, 0.4, -1.98, 0.03).box(1.76, 0.2, 0.18, '#cfcdd2', 0, 0.42, 1.98, 0.03);
    for (const x of [-1, 1]) { k.box(0.07, 0.3, 0.85, c, x * 0.78, 1.08, 1.45, 0.01, { rx: -0.2 }).box(0.08, 0.05, 0.9, '#f4efe2', x * 0.78, 1.23, 1.43, 0.01, { rx: -0.2 }); for (let i = 0; i < 3; i++) k.box(0.02, 0.2, 0.05, TYRE, x * 0.89, 0.66, -0.66 + i * 0.1, 0.004, { rx: 0.3 }); } lampRow(k, [-0.2, 0.2], 0.56, -1.95, 0.09);
  },
  kettle: (k, c) => { // boxy rally hatch that boils over: big scoop, copper trim, tall pipes
    const CU = '#d9773a'; chassis(k, c, { hub: CU }); greenhouse(k, 'kettle', c, [-0.74, -0.16, 1.36, 1.74], 1.46); flares(k, c); stripe(k, CU, 0.64, 0.14, 0, 1.4);
    k.box(0.66, 0.2, 0.62, CU, 0, 0.93, -1.2, 0.03, { rx: -0.1 }).box(0.54, 0.11, 0.04, TYRE, 0, 0.93, -1.52, 0.01).box(1.4, 0.07, 0.4, CU, 0, 1.56, 1.4, 0.01, { rx: -0.16 }); lampRow(k, [-0.57, -0.19, 0.19, 0.57], 0.78, -1.98, 0.13);
    for (const x of [-1, 1]) k.box(0.06, 0.18, 0.2, TYRE, x * 0.5, 1.47, 1.36, 0.01).cyl(0.075, 0.075, 0.8, CU, x * 0.92, 1.22, 0.42).cyl(0.1, 0.1, 0.14, '#e4e2dc', x * 0.92, 1.66, 0.42).cyl(0.06, 0.06, 0.01, TYRE, x * 0.92, 1.736, 0.42); k.box(0.24, 0.012, 1.4, CU, 0, 1.487, 0.55, 0.004);
  },
  zip: (k, c) => { // low wedge with a big wing
    k.add(hull('zip', [[-1.96, 0.8, 0.76, 0.26, 0.42, 0.04], [-1.84, 0.88, 0.8, 0.2, 0.5, 0.06], [-0.5, 0.9, 0.78, 0.18, 0.86, 0.12], [1.3, 0.92, 0.8, 0.18, 0.96, 0.12], [1.86, 0.88, 0.8, 0.26, 0.94, 0.08], [1.93, 0.84, 0.78, 0.36, 0.88, 0.05]]), c, 0, 0, 0); wheels(k, 0.8, -1.16, 1.14, 0.37); greenhouse(k, 'zip', c, [-0.72, 0.1, 0.62, 1.3], 1.22);
    for (let i = 0; i < 5; i++) k.box(1.0, 0.05, 0.1, TYRE, 0, 1.17 - i * 0.045, 0.86 + i * 0.16, 0.01, { rx: 0.2 }); k.box(1.86, 0.06, 0.42, c, 0, 1.36, 1.72, 0.01, { rx: -0.1 }).box(1.7, 0.1, 0.16, TYRE, 0, 0.27, -1.92, 0.02).box(1.5, 0.2, 0.03, TYRE, 0, 0.72, 1.92, 0.01).box(0.4, 0.13, 0.04, '#f4f4ee', 0, 0.5, 1.93, 0.01);
    for (const x of [-1, 1]) { k.box(0.07, 0.42, 0.3, TYRE, x * 0.62, 1.15, 1.72, 0.01).box(0.05, 0.22, 0.46, c, x * 0.93, 1.36, 1.72, 0.01).box(0.36, 0.16, 0.2, c, x * 0.55, 0.72, -1.42, 0.02).box(0.3, 0.11, 0.05, '#fff3cf', x * 0.55, 0.73, -1.53, 0.01, { glow: true }).box(0.4, 0.13, 0.05, '#d92b22', x * 0.52, 0.74, 1.93, 0.01).box(0.03, 0.2, 0.42, TYRE, x * 0.905, 0.66, 0.42, 0.005).cyl(0.08, 0.08, 0.16, '#cfcdd2', x * 0.24, 0.32, 1.95, { rx: Math.PI / 2 }); } stripe(k, TYRE, 0.36, 0.14, 0, 2.0, 0.905);
  },
  duchess: (k, c) => { // stately saloon: upright grille, gold trim, cream roof
    const G = '#e6b34a'; chassis(k, c, { hub: '#f7f1e4', arches: false }); greenhouse(k, 'duchess', CREAM, [-0.5, -0.12, 1.16, 1.44], 1.52); stripe(k, G, 0.84, 0.045, 0, 3.6); stripe(k, G, 0.45, 0.05, 0, 3.4);
    k.box(0.72, 0.5, 0.2, G, 0, 0.74, -1.95, 0.02).box(0.6, 0.38, 0.03, TYRE, 0, 0.74, -2.05, 0.01); for (let i = 0; i < 5; i++) k.box(0.035, 0.38, 0.04, G, -0.24 + i * 0.12, 0.74, -2.06, 0.005); k.box(0.16, 0.16, 1.2, c, 0, 0.86, -1.3, 0.03, { rx: -0.06 }).box(0.06, 0.18, 0.1, G, 0, 1.04, -1.88, 0.01);
    k.box(1.8, 0.14, 0.18, G, 0, 0.36, -1.98, 0.03).box(1.8, 0.14, 0.18, G, 0, 0.42, 1.98, 0.03).box(1.0, 0.16, 0.5, c, 0, 1.02, 1.62, 0.05); for (const x of [-1, 1]) { k.box(0.2, 0.12, 3.3, c, x * 0.72, 0.95, 0.05, 0.03).cyl(0.012, 0.012, 0.4, G, x * 0.7, 1.1, -1.5).box(0.02, 0.13, 0.2, '#f7f1e4', x * 0.7, 1.24, -1.4, 0.004); }
  },
};

// Ordinary traffic for the parked rows. White parts take each car's own paint colour.
const TRAFFIC = [
  (k) => { chassis(k, '#ffffff'); cabin(k, '#ffffff', 0.12); },
  (k) => { chassis(k, '#ffffff'); greenhouse(k, 'hatch', '#ffffff', [-0.72, -0.12, 1.4, 1.8], 1.5); }, // hatchback
  (k) => { chassis(k, '#ffffff'); greenhouse(k, 'suv', '#ffffff', [-0.82, -0.36, 1.6, 1.82], 1.68); for (const x of [-0.5, 0.5]) k.box(0.06, 0.07, 1.8, TYRE, x, 1.74, 0.62, 0.01); k.cyl(0.33, 0.33, 0.16, TYRE, 0, 0.98, 1.98, { rx: Math.PI / 2 }); }, // 4x4
  (k) => { // panel van
    k.add(hull('van', [[-1.92, 0.82, 0.78, 0.32, 0.82, 0.06], [-1.84, 0.88, 0.82, 0.22, 0.98, 0.1], [-1.5, 0.89, 0.8, 0.2, 1.12, 0.12], [-0.95, 0.89, 0.74, 0.2, 1.96, 0.7], [1.86, 0.89, 0.76, 0.22, 2.0, 0.7], [1.92, 0.86, 0.74, 0.34, 1.94, 0.7]]), '#ffffff', 0, 0, 0); wheels(k, 0.8);
    k.box(1.4, 0.04, 0.86, GLASS, 0, 1.56, -1.24, 0.01, { rx: -0.99 }).box(1.66, 0.14, 0.12, TYRE, 0, 0.36, -1.92, 0.02).box(1.66, 0.14, 0.12, TYRE, 0, 0.38, 1.94, 0.02).box(0.7, 0.12, 0.05, TYRE, 0, 0.66, -1.92, 0.01).box(0.42, 0.13, 0.03, '#f4f4ee', 0, 0.62, 1.94, 0.01).box(0.02, 1.3, 0.03, TYRE, 0, 1.15, 1.93, 0.004);
    for (const x of [-1, 1]) k.box(0.04, 0.42, 0.66, GLASS, x * 0.855, 1.42, -0.52, 0.01).box(0.02, 1.0, 0.025, TYRE, x * 0.89, 0.8, 0, 0.004).box(0.02, 0.1, 3.0, TYRE, x * 0.89, 0.42, 0, 0.004).box(0.34, 0.18, 0.06, '#fff3cf', x * 0.56, 0.66, -1.92, 0.01, { glow: true }).box(0.16, 0.36, 0.05, '#d92b22', x * 0.74, 0.92, 1.92, 0.01).box(0.14, 0.24, 0.1, TYRE, x * 1.0, 1.28, -1.0, 0.02).box(0.5, 0.4, 0.03, GLASS, x * 0.36, 1.5, 1.93, 0.01);
  },
  (k) => { // box truck: long, tall and good at hiding a space
    const by = 2.6; k.box(2.0, 0.24, 5.1, '#2b2d30', 0, 0.62, 0, 0.04);
    k.add(hull('cab', [[-2.6, 1.0, 0.96, 0.42, 1.42, 0.06], [-2.22, 1.03, 0.92, 0.4, 2.4, 0.4], [-1.05, 1.03, 0.92, 0.4, 2.46, 0.4]]), '#ffffff', 0, 0, 0);
    k.box(1.72, 0.05, 0.92, GLASS, 0, 1.86, -2.4, 0.02, { rx: -1.24 }); for (const x of [-1, 1]) k.box(0.03, 0.6, 0.72, GLASS, x * 1.03, 1.85, -1.65, 0.014).box(0.3, 0.17, 0.06, '#fff7dc', x * 0.7, 0.86, -2.6, 0.02, { glow: true }).box(0.1, 0.42, 0.18, '#1d1f22', x * 1.2, 1.85, -2.25, 0.03).box(0.24, 0.16, 0.05, '#a81c18', x * 0.86, 0.72, by, 0.02);
    k.box(2.2, 2.35, 3.55, '#e8e6df', 0, 2.05, 0.82, 0.02); for (let i = 0; i < 7; i++) for (const x of [-1, 1]) k.box(0.03, 2.2, 0.04, '#c4c2ba', x * 1.11, 2.05, -0.8 + i * 0.53, 0.004);
    for (const x of [-1, 1]) k.box(0.05, 0.36, 3.5, '#ffffff', x * 1.115, 2.55, 0.82, 0.01).box(0.05, 2.3, 0.05, '#8d8f92', x * 1.09, 2.05, 2.6, 0.01); k.box(0.03, 2.2, 0.03, '#55585c', 0, 2.05, 2.61, 0.005).box(2.25, 0.05, 3.6, '#d5d3cb', 0, 3.24, 0.82, 0.02).box(2.1, 0.12, 0.1, '#2b2d30', 0, 0.5, 2.6, 0.02);
    for (const x of [-0.92, 0.92]) for (const z of [-1.75, 0.95, 1.8]) k.cyl(0.46, 0.46, 0.3, TYRE, x, 0.46, z, { rz: Math.PI / 2 }).cyl(0.25, 0.25, 0.32, '#b9bdc0', x, 0.46, z, { rz: Math.PI / 2 });
  },
];
// An open truck with crates standing loose on its bed, the same in every country. The ones it is about to lose are drawn on top, one by one.
export const BED = 1.02; // how high its load stands
const openTruck = (k) => {
  const W = '#c98a45', D = '#8a5a2a'; k.box(2.0, 0.24, 5.1, '#2b2d30', 0, 0.62, 0, 0.04).add(hull('opencab', [[-2.6, 1.0, 0.96, 0.42, 1.42, 0.06], [-2.22, 1.03, 0.92, 0.4, 2.4, 0.4], [-1.25, 1.03, 0.92, 0.4, 2.46, 0.4]]), '#ffffff', 0, 0, 0);
  k.box(1.72, 0.05, 0.92, GLASS, 0, 1.86, -2.4, 0.02, { rx: -1.24 }).box(2.2, 0.2, 3.7, '#a9744a', 0, 0.9, 0.75, 0.02).box(2.2, 0.95, 0.12, '#ffffff', 0, 1.45, -1.04, 0.02).box(1.5, 0.5, 0.04, GLASS, 0, 2.05, -1.2, 0.01);
  for (const x of [-1, 1]) { k.box(0.03, 0.6, 0.72, GLASS, x * 1.03, 1.85, -1.75, 0.014).box(0.3, 0.17, 0.06, '#fff7dc', x * 0.7, 0.86, -2.6, 0.02, { glow: true }).box(0.1, 0.42, 0.18, '#1d1f22', x * 1.2, 1.85, -2.25, 0.03).box(0.3, 0.2, 0.06, '#e0301f', x * 0.8, 0.68, 2.6, 0.02).box(0.09, 0.34, 3.6, '#ffffff', x * 1.07, 1.16, 0.76, 0.02); for (const z of [-0.9, 0.75, 2.4]) k.box(0.1, 0.46, 0.12, '#2b2d30', x * 1.09, 1.12, z, 0.01); }
  k.box(1.3, 1.16, 0.95, W, 0, BED + 0.58, -0.45, 0.04); for (const y of [0.09, 1.08]) k.box(1.4, 0.15, 1.05, D, 0, BED + y, -0.45, 0.02);
  for (const x of [-0.92, 0.92]) for (const z of [-1.75, 0.95, 1.8]) k.cyl(0.46, 0.46, 0.3, TYRE, x, 0.46, z, { rz: Math.PI / 2 }).cyl(0.25, 0.25, 0.32, '#b9bdc0', x, 0.46, z, { rz: Math.PI / 2 });
};
// Vehicles seen in only some countries. All face up the road (-z) and fill the space logic.js gives their size.
const wheel = (k, x, z, q) => k.cyl(q, q, 0.26, TYRE, x, q, z, { rz: Math.PI / 2 }).cyl(q * 0.55, q * 0.55, 0.28, '#b9bdc0', x, q, z, { rz: Math.PI / 2 });
function coach(k, low, high, h, band) { // a flat-fronted bus, one or two decks
  k.box(2.2, h - 0.35, 5.15, low, 0, 0.35 + (h - 0.35) / 2, 0, 0.12).box(2.05, 0.1, 4.9, high, 0, h + 0.03, 0, 0.04); const decks = h > 3.4 ? [1.75, 3.35] : [1.95];
  for (const y of decks) { for (const x of [-1, 1]) for (let i = 0; i < 5; i++) k.box(0.05, 0.78, 0.82, GLASS, x * 1.095, y, -1.95 + i * 0.96, 0.01); k.box(1.9, 0.95, 0.05, GLASS, 0, y + 0.02, -2.575, 0.01).box(1.7, 0.72, 0.05, GLASS, 0, y + 0.05, 2.575, 0.01); }
  if (band) for (const x of [-1, 1]) k.box(0.03, 0.16, 5.0, band, x * 1.105, h > 3.4 ? 2.5 : 1.25, 0, 0.005);
  for (const x of [-1, 1]) k.box(0.34, 0.18, 0.06, '#fff7dc', x * 0.76, 0.75, -2.58, 0.02, { glow: true }).box(0.16, 0.36, 0.05, '#b3211b', x * 0.9, 0.9, 2.58, 0.01).box(0.08, 0.36, 0.16, TYRE, x * 1.2, 2.0, -2.45, 0.02); k.box(2.2, 0.2, 0.1, TYRE, 0, 0.42, -2.56, 0.02).box(2.2, 0.2, 0.1, TYRE, 0, 0.42, 2.56, 0.02); for (const x of [-0.98, 0.98]) for (const z of [-1.6, 1.6]) wheel(k, x, z, 0.46);
}
const SKINS = {
  doubledecker: (k) => coach(k, '#b3161b', '#c9c6be', 4.3, '#e6dcc6'), citybus: (k) => coach(k, '#e9ecec', '#cfd4d6', 2.95, '#2a7d6a'), bluebus: (k) => coach(k, '#2459a6', '#dfe4e6', 2.95, '#f0c22e'),
  lorry: (k) => { // a hand-painted Indian goods carrier
    k.box(2.0, 0.24, 5.1, '#2b2d30', 0, 0.62, 0, 0.04).box(2.1, 1.95, 1.35, '#d9791e', 0, 1.6, -1.9, 0.08).box(2.24, 0.5, 1.1, '#1f7a55', 0, 2.75, -1.95, 0.08).box(1.8, 0.72, 0.05, GLASS, 0, 1.95, -2.59, 0.02).box(1.7, 0.34, 0.05, '#f0c22e', 0, 2.76, -2.52, 0.01);
    k.box(2.2, 1.25, 3.6, '#a8432b', 0, 1.45, 0.78, 0.03).box(2.05, 0.6, 3.4, '#a88f63', 0, 2.2, 0.78, 0.25); for (let i = 0; i < 5; i++) for (const x of [-1, 1]) k.box(0.05, 1.05, 0.52, ['#f0c22e', '#1d6a9c', '#1f7a55'][i % 3], x * 1.11, 1.45, -0.7 + i * 0.74, 0.01);
    k.box(2.1, 0.9, 0.05, '#f0c22e', 0, 1.45, 2.59, 0.01).box(1.5, 0.4, 0.06, '#1d6a9c', 0, 1.45, 2.6, 0.01); for (const x of [-1, 1]) { k.box(0.3, 0.2, 0.06, '#fff7dc', x * 0.7, 0.95, -2.59, 0.02, { glow: true }).box(0.03, 0.55, 0.7, GLASS, x * 1.05, 1.95, -1.9, 0.01).box(0.24, 0.16, 0.05, '#a81c18', x * 0.86, 0.75, 2.59, 0.02); for (const z of [-1.8, 0.9, 1.75]) wheel(k, x * 0.92, z, 0.46); } },
  camper: (k) => { k.box(2.1, 0.24, 5.1, '#2b2d30', 0, 0.55, 0, 0.04).add(hull('camp', [[-2.58, 0.98, 0.94, 0.4, 1.05, 0.06], [-1.95, 1.02, 0.9, 0.38, 2.1, 0.5], [-1.4, 1.04, 0.95, 0.38, 2.2, 0.4]]), '#ffffff', 0, 0, 0).box(2.18, 2.3, 3.95, '#f1efe9', 0, 1.75, 0.6, 0.12).box(2.12, 0.62, 1.1, '#f1efe9', 0, 2.55, -1.6, 0.12).box(1.7, 0.05, 0.95, GLASS, 0, 1.62, -2.3, 0.02, { rx: -1.03 }); for (const x of [-1, 1]) { k.box(0.04, 0.2, 3.9, '#c98a3c', x * 1.09, 1.2, 0.6, 0.01).box(0.04, 0.09, 3.9, '#2f6f8f', x * 1.09, 1.42, 0.6, 0.01).box(0.05, 0.6, 1.0, GLASS, x * 1.09, 2.05, 0.3, 0.01).box(0.05, 0.5, 0.6, GLASS, x * 1.09, 2.1, 1.7, 0.01).box(0.3, 0.18, 0.06, '#fff7dc', x * 0.68, 0.8, -2.57, 0.02, { glow: true }).box(0.16, 0.36, 0.05, '#b3211b', x * 0.88, 0.95, 2.58, 0.01); for (const z of [-1.7, 1.5]) wheel(k, x * 0.95, z, 0.42); } k.box(1.1, 0.8, 0.05, GLASS, 0, 2.1, 2.57, 0.01).box(1.2, 0.16, 0.7, '#d9d7d0', 0, 2.98, 0.9, 0.04); },
  micro: (k) => k.at(0, 0, 0, 0, 0.78, () => { chassis(k, '#ffffff'); greenhouse(k, 'micro', '#ffffff', [-0.95, -0.35, 1.25, 1.74], 1.62); }),
  kei: (k) => k.at(0, 0, 0, 0, 0.78, () => { chassis(k, '#ffffff'); greenhouse(k, 'kei', '#ffffff', [-1.35, -0.98, 1.72, 1.84], 2.02); }),
  roadster: (k) => k.at(0, 0, 0, 0, 0.78, () => { chassis(k, '#ffffff'); k.box(1.4, 0.1, 1.5, '#6b4a34', 0, 0.96, 0.45, 0.04).box(1.36, 0.36, 0.05, GLASS, 0, 1.14, -0.42, 0.01, { rx: -0.5 }); for (const x of [-0.36, 0.36]) k.box(0.56, 0.5, 0.18, '#8a6244', x, 1.15, 0.72, 0.06); }),
  rickshaw: (k) => { const Y = '#e8b820', G = '#1f6a45'; k.box(1.3, 0.5, 2.2, G, 0, 0.62, 0.3, 0.12).add(hull('rick', [[-1.46, 0.28, 0.22, 0.3, 0.8, 0.05], [-1.0, 0.6, 0.55, 0.3, 1.1, 0.08], [-0.7, 0.66, 0.62, 0.3, 1.12, 0.06]]), G, 0, 0, 0).box(1.34, 0.12, 2.1, Y, 0, 1.92, 0.25, 0.05).box(1.3, 0.6, 0.1, Y, 0, 1.6, 1.28, 0.03).box(1.05, 0.62, 0.04, GLASS, 0, 1.48, -0.84, 0.01, { rx: -0.2 }).box(1.1, 0.35, 0.5, '#2b2b2f', 0, 1.0, 0.8, 0.05); for (const x of [-1, 1]) { k.box(0.06, 1.0, 0.06, Y, x * 0.62, 1.42, -0.7, 0.01).box(0.06, 1.0, 0.06, Y, x * 0.62, 1.42, 0.35, 0.01).box(0.12, 0.12, 0.05, '#d92b22', x * 0.5, 0.75, 1.42, 0.01); wheel(k, x * 0.6, 0.85, 0.27); } wheel(k, 0, -1.1, 0.27); k.cyl(0.11, 0.11, 0.06, '#fff3cf', 0, 0.86, -1.48, { rx: Math.PI / 2, glow: true }); },
  cab: (k) => { chassis(k, '#15161a'); greenhouse(k, 'cab', '#15161a', [-0.86, -0.42, 1.3, 1.76], 1.72); k.box(0.5, 0.15, 0.16, '#f2a922', 0, 1.8, -0.2, 0.03, { glow: true }); stripe(k, CHROME, 0.56, 0.05); },
  supercar: (k) => { k.add(hull('sup', [[-1.92, 0.84, 0.8, 0.24, 0.5, 0.04], [-1.0, 0.89, 0.8, 0.18, 0.78, 0.12], [0.2, 0.89, 0.8, 0.18, 0.86, 0.12], [1.6, 0.89, 0.8, 0.2, 0.94, 0.12], [1.92, 0.86, 0.8, 0.34, 0.9, 0.08]]), '#ffffff', 0, 0, 0).add(hull('supG', [[-0.95, 0.7, 0.66, 0.74, 0.8, 0.03], [-0.05, 0.7, 0.52, 0.76, 1.14, 0.3], [0.75, 0.7, 0.52, 0.8, 1.14, 0.3], [1.5, 0.66, 0.6, 0.84, 0.94, 0.04]]), GLASS, 0, 0, 0).box(1.6, 0.05, 0.3, TYRE, 0, 1.12, 1.78, 0.02).box(1.5, 0.12, 0.05, TYRE, 0, 0.5, 1.93, 0.01); wheels(k, 0.8, -1.16, 1.14, 0.38); for (const x of [-1, 1]) k.box(0.42, 0.07, 0.05, '#f4f8ff', x * 0.55, 0.52, -1.86, 0.01, { glow: true }).box(0.5, 0.06, 0.05, '#ff3326', x * 0.52, 0.76, 1.93, 0.01).box(0.06, 0.2, 0.05, TYRE, x * 0.6, 1.02, 1.78, 0.01); },
};
const COATS = ['#f4f6fb', '#ffd34d', '#5b6b9a', '#58b7f0', '#ff6b5e', '#8ad06a', '#fff', '#b48cf0', '#ff9f4a', '#7fd8d2', '#4f86d9', '#f49ac2'];
// skin: which local vehicles stand in for the everyday ones, and the paint colours seen there.
export function makeTraffic({ big, small = 'micro', extra = {}, coats = COATS, line = '#f2efe6' } = {}, room = 80) {
  coats = coats.map((q) => { const p = new T.Color(q), h = p.getHSL({}); return h.s < 0.14 ? (h.l < 0.4 ? p.setHSL(0.65, 0.22, 0.4) : p) : p.setHSL(h.h, Math.min(0.92, h.s + 0.25), T.MathUtils.clamp(h.l + 0.08, 0.42, 0.72)); }); // toy colours: brighter than the real cars a country is known for
  const list = [...TRAFFIC, SKINS[small], openTruck]; if (SKINS[big]) list[4] = SKINS[big]; for (const at in extra) list[at] = SKINS[extra[at]];
  const group = new T.Group(), kinds = list.map((make) => { const k = new Kit(); k.car = k.row = true; make(k); return k.build().children.map((m) => { const q = new T.InstancedMesh(m.geometry, m.material, room); q.castShadow = m.castShadow; q.receiveShadow = true; q.frustumCulled = false; q.count = 0; if (m.material === MATS.paint) q.setColorAt(0, new T.Color('#fff')); group.add(q); return q; }); });
  const blobs = new T.InstancedMesh(plane, blobMat(), room * 2), lines = new T.InstancedMesh(plane, new T.MeshLambertMaterial({ map: slotPaint(), color: line, transparent: true, depthWrite: false }), room * 2), d = new T.Object3D(), c = new T.Color();
  for (const q of [blobs, lines]) { q.frustumCulled = false; q.count = 0; group.add(q); } lines.receiveShadow = true; lines.renderOrder = 1; blobs.renderOrder = 2;
  return { group, dispose() { kinds.flat().forEach((m) => { m.geometry.dispose(); m.dispose(); }); blobs.dispose(); lines.dispose(); lines.material.dispose(); }, set(slots) {
    const n = kinds.map(() => 0); let b = 0, l = 0; d.scale.set(1, 1, 1);
    for (const q of slots) {
      if (l < room * 2 && q.type !== 'clear') { d.position.set(q.x, 0.028, -q.s); d.rotation.set(0, 0, 0); d.scale.set(4.5, 1, SLOT + 0.16); d.updateMatrix(); lines.setMatrixAt(l++, d.matrix); }
      const v = q.car; if (!v || n[v.kind] >= room) continue; d.rotation.set(0, -v.yaw, 0);
      d.position.set(v.x, 0.045, -v.s); d.scale.set(v.w * 3.3, 1, v.l * 2.65); d.updateMatrix(); blobs.setMatrixAt(b++, d.matrix); d.position.y = v.y || 0; if (v.roll) d.rotation.set(v.roll * 0.6, -v.yaw, v.roll); d.scale.set(1, 1, 1); d.updateMatrix(); c.set(coats[v.paint % coats.length]);
      for (const m of kinds[v.kind]) { m.setMatrixAt(n[v.kind], d.matrix); if (m.instanceColor) m.setColorAt(n[v.kind], c); } n[v.kind]++;
    }
    kinds.forEach((list, i) => list.forEach((m) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }));
    blobs.count = b; lines.count = l; blobs.instanceMatrix.needsUpdate = lines.instanceMatrix.needsUpdate = true;
  } };
}
// Soft dark contact shadow that seats a car on the deck.
let blobM;
const blobMat = () => (blobM ||= new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: paint(128, 128, (g) => { g.filter = 'blur(9px)'; g.fillStyle = 'rgba(10,10,14,.62)'; g.beginPath(); g.roundRect(30, 22, 68, 84, 16); g.fill(); }) }));

// Town police: a plain white and navy car with a flashing light bar.
let patrolBody, lampGeo;
export function patrol() {
  if (!patrolBody) {
  const k = new Kit(); k.car = true; const navy = '#1c2f52'; chassis(k, '#f2f3f3'); cabin(k, '#f2f3f3', 0.12);
  for (const x of [-1, 1]) k.box(0.03, 0.2, 2.5, navy, x * 0.89, 0.72, 0.05, 0.01).box(0.034, 0.07, 2.5, '#e2b63a', x * 0.89, 0.56, 0.05, 0.01);
  k.box(1.2, 0.05, 0.75, navy, 0, 0.965, -1.2, 0.02).box(1.12, 0.07, 0.24, '#202327', 0, 1.56, 0.3, 0.03).box(1.3, 0.3, 0.07, '#202327', 0, 0.6, -1.98, 0.03);
  patrolBody = k.build(); lampGeo = new RoundedBoxGeometry(0.46, 0.16, 0.24, 2, 0.05);
  }
  return beacons(patrolBody.clone(), 1.66, 0.3);
}
// A red and a blue lamp, their light on the road (only while the chase is on), and a shadow.
export const lampLight = { on: true };
function beacons(g, up, back) {
  const lamp = (color, x) => { const m = new T.Mesh(lampGeo, new T.MeshBasicMaterial({ color })), pool = flat(new T.MeshBasicMaterial({ color, map: lampGlow().map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, opacity: 0.7 }), 13, 13, x * 6, 0.09, back, false); m.position.set(x, up, back); pool.renderOrder = 4; g.add(m, pool); return [m, pool]; };
  const red = lamp('#ff2a1f', -0.3), blue = lamp('#2f66ff', 0.3), blob = flat(blobMat(), 3, 5, 0, 0.045, 0, false); blob.renderOrder = 2; g.add(blob);
  g.userData.flash = (on) => { for (const [list, lit] of [[red, on], [blue, !on]]) { list[0].material.color.setScalar(1).set(list === red ? '#ff2a1f' : '#2f66ff').multiplyScalar(lit ? 1 : 0.22); list[1].visible = lit && lampLight.on; } }; g.userData.dim = (q) => { red[1].material.opacity = blue[1].material.opacity = q; }; g.userData.flash(true); return g;
}

// The big one: an armoured police truck with a ram on the front.
const flatHalf = Math.PI / 2; let truckBody; export function policeTruck() {
  patrol(); if (!truckBody) {
    const k = new Kit(), navy = '#20407c', W = '#f2f5fb', D = '#23283a'; k.car = true; for (const x of [-1, 1]) for (const z of [-1.45, 0.3, 1.5]) k.cyl(0.56, 0.56, 0.42, '#23252e', x * 0.92, 0.56, z, { rz: flatHalf, m: 'trim' }).cyl(0.28, 0.28, 0.46, '#ffffff', x * 0.92, 0.56, z, { rz: flatHalf, m: 'chrome' });
    k.box(1.9, 0.4, 4.6, D, 0, 0.72, 0, 0.06, { m: 'trim' }).box(2.1, 1.75, 3, navy, 0, 1.75, 0.75, 0.16).box(2.14, 0.34, 3.04, W, 0, 1.62, 0.75, 0.05).box(2.02, 1.25, 1.45, W, 0, 1.45, -1.5, 0.2).box(1.8, 0.5, 0.1, '#27385c', 0, 1.7, -2.21, 0.04, { rx: -0.1, m: 'glass' });
    for (const x of [-1, 1]) k.box(0.06, 0.46, 0.75, '#27385c', x * 1.0, 1.7, -1.55, 0.02, { m: 'glass' }).box(0.34, 0.2, 0.06, '#fff3cf', x * 0.66, 0.98, -2.26, 0.01, { glow: true }).box(0.2, 0.9, 0.2, '#ffc414', x * 0.7, 0.8, -2.5, 0.04);
    k.box(2.3, 0.34, 0.24, '#ffc414', 0, 0.62, -2.66, 0.08).box(2.3, 0.2, 0.2, '#ffc414', 0, 1.12, -2.62, 0.06).box(1.24, 0.1, 0.34, D, 0, 2.13, -1.35, 0.03); truckBody = k.build();
  }
  const g = beacons(truckBody.clone(), 2.26, -1.35); return g;
}
// A chunky toy helicopter. Its nose points up the road; the rotors are turned from outside.
let heliBody, bladeGeo; export function helicopter() {
  patrol(); if (!heliBody) {
    const k = new Kit(), W = '#f4f7ff', navy = '#24519e', D = '#2a2f45'; k.car = true; k.ball(1.25, W, 0, 0, 0, { s: [0.95, 0.95, 1.35], m: 'paint' }).ball(1.12, '#79d4ff', 0, 0.12, -0.62, { s: [0.92, 0.86, 1.1], m: 'glass' }).box(2.42, 0.34, 2.1, navy, 0, -0.3, 0.3, 0.16);
    k.cyl(0.2, 0.42, 3.2, W, 0, 0.25, 2.9, { rx: flatHalf, m: 'paint' }).box(0.16, 1.5, 0.8, navy, 0, 0.85, 4.35, 0.07).box(1.5, 0.12, 0.5, navy, 0, 0.3, 4.1, 0.05).cyl(0.2, 0.26, 0.6, D, 0, 1.35, 0.1, { m: 'trim' });
    for (const x of [-1, 1]) { k.cyl(0.09, 0.09, 3, D, x * 0.95, -1.55, 0, { rx: flatHalf, m: 'trim' }); for (const z of [-0.7, 0.8]) k.cyl(0.07, 0.07, 0.8, D, x * 0.82, -1.2, z, { rz: x * 0.3, m: 'trim' }); } heliBody = k.build(); bladeGeo = new T.BoxGeometry(7.6, 0.07, 0.42);
  }
  const g = heliBody.clone(), dark = new T.MeshLambertMaterial({ color: '#2a2f45' }), rotor = new T.Group(), tail = new T.Mesh(bladeGeo, dark); for (const a of [0, Math.PI / 2]) { const b = new T.Mesh(bladeGeo, dark); b.rotation.y = a; b.castShadow = true; rotor.add(b); } rotor.position.set(0, 1.72, 0.1); tail.scale.set(0.24, 0.8, 0.5); tail.position.set(0.2, 0.95, 4.4); g.add(rotor, tail);
  g.userData.spin = (a) => { rotor.rotation.y = a; tail.rotation.set(a * 1.4, 0, Math.PI / 2); }; return g;
}
// Its light: a soft beam and the pool it makes on the road. Two metres and a bit across, like the rule that uses it.
export function searchlight() {
  const g = new T.Group(), cone = new T.CylinderGeometry(0.18, 1.9, 1, 28, 1, true).translate(0, -0.5, 0), fall = paint(4, 128, (c) => { const q = c.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#444444'); c.fillStyle = q; c.fillRect(0, 0, 4, 128); });
  const ray = new T.Mesh(cone, new T.MeshBasicMaterial({ map: fall, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })), spot = flat(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: paint(256, 256, (c) => { c.beginPath(); c.arc(128, 128, 118, 0, 7); c.fillStyle = '#ffffff70'; c.fill(); c.lineWidth = 12; c.strokeStyle = '#ffffff'; c.stroke(); }) }), 4.2, 5.4, 0, 0.1, 0, false);
  ray.renderOrder = 6; spot.renderOrder = 3; g.add(ray, spot); g.userData = { ray, spot }; return g;
}
// Fever: three tongues of flame behind the car, one inside the other, and a glow on the road around it.
export function flames([outer, mid, core]) {
  const g = new T.Group(), tongues = [], cone = shape('flame', () => { const c = new T.SphereGeometry(0.5, 12, 10); const p = c.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 0) { p.setXYZ(i, p.getX(i) * (1 - z * 1.5), p.getY(i) * (1 - z * 1.5), z * 4.4); } } c.computeVertexNormals(); return c; });
  for (const x of [-0.5, 0.5]) [[outer, 1, 1], [mid, 0.72, 0.8], [core, 0.42, 0.56]].forEach(([c, w, l], i) => { const m = new T.Mesh(cone, new T.MeshBasicMaterial({ color: c, fog: false, transparent: true, depthWrite: false, opacity: [0.62, 0.85, 1][i] })); m.position.set(x, 0.72 + i * 0.05, 1.95 + i * 0.05); m.renderOrder = 7 + i; g.add(m); tongues.push({ m, w, l, at: x * 3 + i * 1.7 }); });
  const glow = flat(new T.MeshBasicMaterial({ color: mid, map: lampGlow().map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 9, 13, 0, 0.08, 0.6, false); glow.renderOrder = 4; glow.material.color.multiplyScalar(1.6); g.add(glow);
  g.userData.burn = (t, k) => { for (const q of tongues) { const f = 0.86 + 0.14 * Math.sin(t * 31 + q.at * 5) + 0.12 * Math.sin(t * 47 + q.at); q.m.scale.set(q.w * k * 1.25, q.w * k * 1.2, q.l * k * f * 1.6); q.m.rotation.y = 0.07 * Math.sin(t * 23 + q.at); } glow.material.opacity = k * 0.9; }; g.userData.burn(0, 1); return g;
}
// A flag on each side of the road and a line across, where the best try so far ended.
export function bestMark() {
  const k = new Kit(); for (const x of [-1, 1]) { k.cyl(0.07, 0.07, 3.1, '#ffffff', x * 4.75, 1.55, 0, { glow: true }).ball(0.16, '#ffc414', x * 4.75, 3.15, 0, { glow: true }).box(1.5, 0.92, 0.07, '#ff3b6b', x * 4.75 + 0.8, 2.58, 0, 0.03, { glow: true }).box(1.52, 0.2, 0.09, '#ffffff', x * 4.75 + 0.8, 2.58, 0, 0.02, { glow: true }); }
  const g = k.build(), line = flat(new T.MeshBasicMaterial({ color: '#ff3b6b', transparent: true, opacity: 0.85, depthWrite: false }), 8.4, 0.5, 0, 0.05, 0, false); line.renderOrder = 1; g.add(line); return g;
}

const garage = new Map();
export function vehicle(type, color) {
  const key = type + color;
  if (!garage.has(key)) { const k = new Kit(); k.car = true; k.toy = []; k.at(0, 0, 0, 0, 1, () => BODIES[type](k, color)); const big = k.toy.map(([x, a, b, r, hub]) => [x + 0.09, a, b, Math.max(0.5, r), hub === CHROME ? '#ffffff' : hub]); k.toy = null;
    const up = type === 'clod' ? 0 : 0.2; for (const list of Object.values(k.parts)) for (const q of list) q.translate(0, up, 0); for (const w of big) wheels(k, ...w); k.box(1.1, 0.16, 2.8, '#4a4f6a', 0, 0.42, 0, 0.03, { m: 'trim' }); const g = k.build(), blob = flat(blobMat(), 3, 5, 0, 0.045, 0, false); blob.renderOrder = 2; g.add(blob); garage.set(key, g); }
  return garage.get(key).clone();
}

// ---------- Painted textures ----------
export function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
let signM2, glowM;
export const signFace = () => (signM2 ||= new T.MeshLambertMaterial({ map: paint(128, 128, (g) => { g.fillStyle = '#eceae4'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#2b62a8'; g.fillRect(9, 9, 110, 110); g.fillStyle = '#eef2f4'; g.font = '900 104px "Overpass", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 64, 70); }) }));
export const lampGlow = () => (glowM ||= new T.MeshBasicMaterial({ color: '#b4b9cc', transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, map: paint(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#a08560'); r.addColorStop(0.4, '#4a3d2e'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }) }));
const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export const flat = (mat, w, d, x, y, z, shadow = true) => { const m = new T.Mesh(plane, mat); m.scale.set(w, 1, d); m.position.set(x, y, z); m.receiveShadow = shadow; return m; };

const boulder = (n) => shape(`rock${n}`, () => {
  const g = new T.SphereGeometry(1, 14, 9), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + 0.17 * Math.sin(x * 3.1 + n * 2) * Math.cos(z * 2.7 + n) + 0.1 * Math.sin(y * 5 + n * 3 + x * 4) + 0.06 * Math.cos(z * 9 + x * 7); p.setXYZ(i, Math.round(x * q * 9) / 9 * 0.35 + x * q * 0.65, y * q * 0.78, Math.round(z * q * 9) / 9 * 0.35 + z * q * 0.65); }
  g.computeVertexNormals(); return g;
});
// Bay markings are road paint with the odd chip and scuff.
let slotArt;
// Plain white lines for every other space.
const slotPaint = () => (slotArt ||= worn((g, W, H) => { g.strokeStyle = '#ffffff'; g.lineWidth = 19; g.strokeRect(10, 10, W - 20, H - 20); }, 13, 0.16));
function worn(draw, seed, wear) {
  const W = 512, H = 896; return paint(W, H, (g) => {
    const r = rng(seed); draw(g, W, H); g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900 * wear; i++) { g.strokeStyle = `rgba(0,0,0,${0.12 + r() * 0.5})`; g.lineWidth = 0.6 + r() * 1.7; const x = r() * W, y = r() * H, l = 14 + r() * 110; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y + l); g.stroke(); }
    for (let i = 0; i < 46 * wear; i++) { const x = r() * W, y = r() * H, q = 10 + r() * 46; for (let n = 0; n < 34; n++) { const a = r() * 6.3, d = r() * q; g.fillStyle = `rgba(0,0,0,${r() * 0.6})`; g.beginPath(); g.ellipse(x + Math.cos(a) * d * 1.6, y + Math.sin(a) * d * 0.6, 1 + r() * 5, 0.8 + r() * 2, 0, 0, 7); g.fill(); } }
    g.globalCompositeOperation = 'source-over';
  });
}
// ---------- What an empty space shows: its colour says how risky it is ----------
const TIER = { easy: ['rgba(48,200,84,1)', '#3fe06a'], mid: ['rgba(255,178,28,1)', '#ffc43a'], hard: ['rgba(246,66,62,1)', '#ff5a50'], gold: ['rgba(160,74,246,1)', '#b57bff'] };
let art;
function bayArt() {
  if (art) return art; const W = 512, H = 896, pads = {};
  Object.keys(TIER).forEach((t, i) => { pads[t] = worn((g) => { g.fillStyle = TIER[t][0]; g.fillRect(0, 0, W, H);
    // Stretched along the road, like real road lettering, so it reads as a normal P from behind the car.
    g.save(); g.translate(W / 2, H / 2); g.scale(W / H, 1); g.fillStyle = '#f7f4ea'; g.font = '900 620px "Overpass"'; g.textAlign = 'center'; const m = g.measureText('P'); g.fillText('P', 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); g.restore(); }, 5 + i, 0.14); });
  return (art = { pads, edge: worn((g) => { g.strokeStyle = '#fff'; g.lineWidth = 34; g.strokeRect(17, 17, W - 34, H - 34); }, 3, 0.1),
    clear: worn((g) => { g.strokeStyle = 'rgba(236,232,220,.9)'; g.lineWidth = 15; g.strokeRect(8, 8, W - 16, H - 16); g.lineWidth = 22; for (let i = -4; i < 14; i++) { g.beginPath(); g.moveTo(0, i * 82); g.lineTo(W, i * 82 + 170); g.stroke(); } }, 17, 0.2) });
}
function openMarker(slot) {
  const a = bayArt(), tier = tierOf(slot), g = new T.Group(); g.position.set(slot.x, 0, -slot.s);
  const fill = new T.MeshLambertMaterial({ map: a.pads[tier], emissive: TIER[tier][1], emissiveMap: a.pads[tier], transparent: true, depthWrite: false }), line = new T.MeshLambertMaterial({ map: a.edge, emissive: '#ffffff', emissiveMap: a.edge, transparent: true, depthWrite: false });
  const p = flat(fill, slot.wid - 0.3, slot.len - 0.3, 0, 0.03, 0), e = flat(line, slot.wid + 0.2, slot.len + 0.1, 0, 0.036, 0); p.renderOrder = e.renderOrder = 1; g.add(p, e);
  g.userData = { line, glow: (time) => { const beat = 0.5 + 0.5 * Math.sin(time * 4 + slot.s); fill.emissiveIntensity = 0.16 + 0.14 * beat; line.emissiveIntensity = 0.12; }, dispose: () => { fill.dispose(); line.dispose(); } }; return g;
}
// Closed for repairs: barriers, cones, a hole in the deck and a sign.
let worksKit, postKit, signM;
export function worksite() {
  if (!worksKit) {
    const k = new Kit(), O = '#d2601f', Wt = '#e9e6dd', stripe = (z, x0, x1) => { const n = 7, w = (x1 - x0) / n; for (const y of [0.55, 0.98]) for (let i = 0; i < n; i++) k.box(w, 0.24, 0.07, i % 2 ? Wt : '#b3271d', x0 + w * (i + 0.5), y, z, 0.01); for (const x of [x0 + 0.15, x1 - 0.15]) k.box(0.09, 1.25, 0.09, '#6d7072', x, 0.62, z, 0.01).box(0.3, 0.1, 0.8, '#33363a', x, 0.05, z, 0.02); };
    stripe(2.45, -1.15, 1.15); stripe(-2.45, -1.15, 1.15);
    k.box(1.7, 0.02, 2.3, '#15110e', 0, 0.035, 0.1, 0.004); for (let i = 0; i < 4; i++) k.box(0.32, 0.08, 1.9, ['#9b8468', '#8a7359', '#a99275', '#7f6a53'][i], 0.55 + (i % 2) * 0.12, 0.1 + i * 0.085, -1.15, 0.01, { ry: 1.45 + i * 0.07 });
    for (let i = 0; i < 9; i++) k.add(boulder(i % 5), ['#a08d72', '#8d7b62'][i % 2], -0.75 + (i % 3) * 0.2, 0.08 + (i % 2) * 0.1, 1.35 + Math.floor(i / 3) * 0.2, { s: 0.24 });
    for (const [x, z] of [[-1.05, 1.5], [-1.05, -0.2], [-1.05, -1.7], [1.05, 1.1], [1.05, -0.6]]) k.box(0.46, 0.05, 0.46, '#2b2b2c', x, 0.03, z, 0.02).cyl(0.045, 0.19, 0.68, O, x, 0.38, z).cyl(0.09, 0.125, 0.15, Wt, x, 0.44, z);
    worksKit = k.build();
    signM = new T.MeshLambertMaterial({ map: paint(384, 288, (g) => { g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, 384, 288); g.fillStyle = '#f0a81c'; g.beginPath(); g.roundRect(9, 9, 366, 270, 14); g.fill(); g.fillStyle = '#161616'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 98px "Overpass", Arial'; g.fillText('WORK IN', 192, 96, 330); g.fillText('PROGRESS', 192, 204, 330); }) });
    const m = new T.Mesh(new T.BoxGeometry(2.3, 1.7, 0.06), signM); m.position.set(0, 1.7, 2.3); m.rotation.x = -0.6; m.castShadow = true; worksKit.add(m);
  }
  return worksKit.clone();
}
// A stunt ramp, 5.2 m long, rising away from the player. Bright chevrons show the way up.
let rampKit; export function ramp() {
  if (!rampKit) {
    const k = new Kit(), side = new T.Shape(), tilt = Math.atan(0.95 / 5.2), on = (z, up = 0) => (0.95 * (2.6 - z)) / 5.2 + up; side.moveTo(0, 0); side.lineTo(5.2, 0); side.lineTo(5.2, 0.95); side.lineTo(0, 0);
    const wedge = new T.ExtrudeGeometry(side, { depth: 3.3, bevelEnabled: false }); wedge.translate(-2.6, 0, -1.65); wedge.rotateY(Math.PI / 2); k.add(wedge, '#ffb81f', 0, 0.01, 0);
    for (const x of [-1, 1]) for (let i = 0; i < 6; i++) k.box(0.3, 0.05, 0.84, i % 2 ? '#f7f4ea' : '#e23b2e', x * 1.52, on(2.1 - i * 0.85, 0.035), 2.1 - i * 0.85, 0.01, { rx: tilt });
    for (let i = 0; i < 3; i++) for (const x of [-1, 1]) k.box(1.15, 0.05, 0.36, '#ffffff', x * 0.44, on(1.5 - i * 1.45, 0.045), 1.5 - i * 1.45, 0.01, { rx: tilt, ry: -x * 0.62, glow: true });
    rampKit = k.build();
  } return rampKit.clone();
}
// What the helicopter drops: a ribbed steel container, long side along the road.
let boxKit; export function container() {
  if (!boxKit) { const k = new Kit(), C = '#ff7a2f', D = '#c94f12', W = '#fff3d6', N = '#2a2f45'; k.box(2.5, 2.2, 4.4, C, 0, 1.15, 0, 0.06); for (let z = -1.7; z <= 1.71; z += 0.68) k.box(2.62, 1.7, 0.26, D, 0, 1.15, z, 0.03); for (const y of [0.12, 2.2]) for (const x of [-1.22, 1.22]) k.box(0.2, 0.2, 4.5, N, x, y, 0, 0.03); for (const x of [-1.2, 1.2]) for (const z of [-2.17, 2.17]) k.box(0.22, 2.25, 0.2, N, x, 1.15, z, 0.03); k.box(1.5, 0.05, 2.6, W, 0, 2.27, 0, 0.02).box(0.42, 0.06, 1.9, C, 0, 2.29, 0, 0.02); boxKit = k.build(); }
  return boxKit.clone();
}
// The four cables it hangs from, meeting at the hook. One long at first; the container is stretched away from it as it is winched down.
let slingKit; export const SLING = 1.4, TALL = 2.25; export function sling() {
  if (!slingKit) { const m = new T.MeshLambertMaterial({ color: '#2a2f45' }), up = new T.Vector3(0, 1, 0); slingKit = new T.Group(); for (const x of [-1.1, 1.1]) for (const z of [-2, 2]) { const to = new T.Vector3(x, -SLING, z), long = to.length(), rope = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, long, 5), m); rope.position.copy(to).multiplyScalar(0.5); rope.quaternion.setFromUnitVectors(up, to.normalize().negate()); slingKit.add(rope); } const hook = new T.Mesh(new T.BoxGeometry(0.34, 0.34, 0.34), m); slingKit.add(hook); }
  return slingKit.clone();
}
// Where it is going to land: a red frame with a cross, and a shadow that closes in as it falls.
export function landing() {
  const g = new T.Group(), frame = flat(new T.MeshBasicMaterial({ color: '#ff2a3c', transparent: true, depthWrite: false, fog: false, map: paint(192, 288, (c) => { c.fillStyle = '#ffffff55'; c.beginPath(); c.roundRect(8, 8, 176, 272, 22); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 15; c.stroke(); c.lineCap = 'round'; c.beginPath(); c.moveTo(56, 92); c.lineTo(136, 196); c.moveTo(136, 92); c.lineTo(56, 196); c.stroke(); }) }), 3.6, 6, 0, 0.06, 0, false), shade = flat(new T.MeshBasicMaterial({ color: '#0d0f1f', transparent: true, depthWrite: false, fog: false, opacity: 0 }), 2.6, 4.5, 0, 0.07, 0, false);
  frame.renderOrder = 3; shade.renderOrder = 4; g.add(shade, frame); g.userData = { frame, shade }; return g;
}
export function rocket() { const k = new Kit(); k.cyl(0.17, 0.17, 1.5, '#f4f7ff', 0, 0, 0, { rx: Math.PI / 2 }).ball(0.2, '#ff3b4a', 0, 0, -0.8, { s: [0.9, 0.9, 1.5] }).box(0.8, 0.06, 0.4, '#ff3b4a', 0, 0, 0.6, 0.02).box(0.06, 0.8, 0.4, '#ff3b4a', 0, 0, 0.6, 0.02); return k.build(); }
let crateKit; export function crate() {
  if (!crateKit) { const k = new Kit(), W = '#c98a45', D = '#8a5a2a'; k.box(1.35, 1.2, 1.35, W, 0, 0.62, 0, 0.04); for (const y of [0.1, 1.14]) for (const q of [-0.66, 0.66]) k.box(1.46, 0.17, 0.12, D, 0, y, q, 0.02).box(0.12, 0.17, 1.46, D, q, y, 0, 0.02); for (const q of [-0.7, 0.7]) k.box(0.14, 1.36, 0.06, D, 0, 0.62, q, 0.01, { rz: 0.72 }).box(0.06, 1.36, 0.14, D, q, 0.62, 0, 0.01, { rx: 0.72 }); crateKit = k.build(); }
  return crateKit.clone();
}
// Three arrows on the road; the material is shared so that they can all pulse together.
// A green light along the lane that leads to a ramp, with soft waves running towards it. One metre long: stretched to fit, see drawPath.
export function path() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 128); for (let i = 0; i <= 12; i++) f.addColorStop(i / 12, `rgba(255,255,255,${(0.42 + 0.26 * Math.cos((i / 6) * Math.PI)).toFixed(3)})`); g.fillStyle = f; g.fillRect(0, 0, 64, 128); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 5, 128); g.fillRect(59, 0, 5, 128);
  const map = new T.CanvasTexture(c); map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; const m = flat(new T.MeshBasicMaterial({ color: '#3dff7c', map, transparent: true, depthWrite: false, fog: false, opacity: 0 }), 3.3, 1, 0, 0.05, 0, false); m.renderOrder = 2; return m;
}
let boostM; export const boostGlow = () => (boostM ||= new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: paint(192, 288, (g) => { g.fillStyle = '#12b8ff66'; g.beginPath(); g.roundRect(4, 4, 184, 280, 26); g.fill(); g.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const y = 92 + i * 82; g.beginPath(); g.moveTo(30, y); g.lineTo(96, y - 62); g.lineTo(162, y); g.lineTo(162, y + 26); g.lineTo(96, y - 34); g.lineTo(30, y + 26); g.closePath(); g.fillStyle = '#eaffff'; g.fill(); } }) }));
export function boost() { const g = new T.Group(), m = flat(boostGlow(), 3.1, 4.9, 0, 0.05, 0, false); m.renderOrder = 3; g.add(m); return g; }
// Thick gold coins standing on their edge, ready to be spun. Flat colours like the cars: a yellow rim, a plain sunken middle and a
// darker side. The rim is really raised, so it gets the same dark outline as everything else. The counter shows the same coin.
export function coins(most) {
  const R = 0.72, D = 0.17, r = 0.47, dip = 0.06, geo = new T.LatheGeometry([[0, -D + dip], [r, -D + dip], [r, -D], [R, -D], [R, D], [r, D], [r, D - dip], [0, D - dip]].flatMap(([x, y], i, all) => (i && i < all.length - 1 ? [new T.Vector2(x, y), new T.Vector2(x, y)] : [new T.Vector2(x, y)])), 40).toNonIndexed().rotateX(Math.PI / 2); geo.computeVertexNormals();
  const at = geo.attributes.position, tones = new Float32Array(at.count * 3), c = new T.Color(); for (let i = 0; i < at.count; i += 3) { const flatFace = Math.abs(geo.attributes.normal.getZ(i)) > 0.5, far = Math.max(...[0, 1, 2].map((k) => Math.hypot(at.getX(i + k), at.getY(i + k)))); c.set(!flatFace ? '#e8961f' : far > r + 0.02 ? '#ffe04a' : '#ffbe2b'); for (let k = 0; k < 3; k++) c.toArray(tones, (i + k) * 3); }
  geo.setAttribute('color', new T.BufferAttribute(tones, 3));
  // The outline: a slightly larger dark coin turned inside out, so only its rim shows from any side.
  const ring = new T.CylinderGeometry(R + 0.075, R + 0.075, D * 2 + 0.13, 40).toNonIndexed().rotateX(Math.PI / 2), both = new T.BufferGeometry(), n = at.count, m = ring.attributes.position.count;
  for (const k of ['position', 'normal', 'color']) { const all = new Float32Array((n + m) * 3); all.set(geo.attributes[k].array); if (ring.attributes[k]) all.set(ring.attributes[k].array, n * 3); both.setAttribute(k, new T.BufferAttribute(all, 3)); } both.addGroup(0, n, 0); both.addGroup(n, m, 1);
  const q = new T.InstancedMesh(both, [new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ffc414', emissiveIntensity: 0.3, side: T.DoubleSide }), new T.MeshBasicMaterial({ color: '#1f2340', side: T.BackSide })], most); q.castShadow = true; q.frustumCulled = false; q.count = 0; return q;
}
function barrier(l) {
  // Plastic road blocks, orange and white, so the narrow way in is easy to see.
  postKit ||= (() => { const k = new Kit(); for (let i = 0; i < 4; i++) { const c = i % 2 ? '#f1efe8' : '#e2571b', z = -0.375 + i * 0.25; k.box(0.52, 0.5, 0.25, c, 0, 0.25, z, 0.02).box(0.34, 0.45, 0.25, c, 0, 0.7, z, 0.02); } return k.build(); })();
  const g = postKit.clone(); g.scale.z = l * 2; return g;
}
// Everything in one stretch that is not a parked car.
export function dressStretch(st) {
  const g = new T.Group(), a = bayArt(); st.marks = [];
  for (const c of st.slots) {
    if (c.type === 'open') { c.marker = openMarker(c); g.add(c.marker); st.marks.push(c.marker); for (const q of c.posts || []) { const b = barrier(q.l); b.position.set(q.x, 0, -q.s); g.add(b); } }
    if (c.type === 'works') { const w = worksite(); w.position.set(c.x, 0, -c.s); g.add(w); }
    if (c.type === 'wait') { const h = flat(clearMat(a), c.wid + 0.2, SLOT * 2, c.x, 0.028, -(c.s + SLOT * 1.5)); h.renderOrder = 1; g.add(h); }
  }
  g.userData.dispose = () => st.marks.forEach((m) => m.userData.dispose()); return g;
}
let clearM; const clearMat = (a) => (clearM ||= new T.MeshLambertMaterial({ map: a.clear, transparent: true, depthWrite: false, opacity: 0.6 }));
