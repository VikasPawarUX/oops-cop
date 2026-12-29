// The toy stage behind the menus, plus still pictures for the cards.
import * as T from 'three';
import * as M from './models.js';
import { warmUp, inkRender } from './ink.js';
import { themeOf, reflections } from './sky.js';

let shine; const studio = (r) => (shine ||= reflections(r, themeOf({ time: 'day', weather: 'clear' })).texture);

// Each menu screen has its own bright backdrop: top colour, bottom colour, and a paler pool of light behind the car.
const TONES = { home: ['#ff6fae', '#ffb15c', '#ffc98a'], garage: ['#6a5cff', '#3f8dff', '#8fb6ff'], upgrades: ['#ff9d52', '#ffb765', '#ffd59a'], passport: ['#9a52ff', '#6a4dff', '#b58cff'], daily: ['#9a52ff', '#6a4dff', '#b58cff'], settings: ['#22b6f2', '#3f7dff', '#8fd6ff'], help: ['#22b6f2', '#3f7dff', '#8fd6ff'], unlock: ['#ffb52e', '#ff6a3d', '#fff0a8'] };
function backdrop([top, low, pool]) {
  return M.paint(512, 512, (g) => { const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, top); q.addColorStop(1, low); g.fillStyle = q; g.fillRect(0, 0, 512, 512);
    const c = g.createRadialGradient(256, 270, 10, 256, 270, 230); c.addColorStop(0, `${pool}cc`); c.addColorStop(1, `${pool}00`); g.fillStyle = c; g.fillRect(0, 0, 512, 512); });
}
// Broad slanted bands, barely there, gliding across behind the car. Drawn first and as far away as can be.
function bands() {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { at: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: 'uniform float at; varying vec2 p; void main(){ float a = dFdy(p.y) / dFdx(p.x), u = (p.x * a - p.y * .52) / (.42 * clamp(a, .55, 1.)) - at, /* the same slant on every shape of screen */ d = abs(fract(u) - .5), w = fwidth(u); gl_FragColor = vec4(1., 1., 1., .06 * (1. - smoothstep(.25 - w, .25 + w, d))); }' })); m.frustumCulled = false; m.renderOrder = -1; return m;
}
const GLIDE = 0.11; // bands a second
function lights(scene, shadow) {
  const key = new T.DirectionalLight('#fff6e6', 2.9), fill = new T.DirectionalLight('#cfd4ff', 0.9); key.position.set(-4, 8, 6); fill.position.set(6, 3, 5); scene.add(key, fill, new T.HemisphereLight('#ffffff', '#a79ad0', 1.7));
  if (shadow) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 3; key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, far: 24 }); }
}

const FACE = Math.PI - 0.85, UNKNOWN = '#1f2340', shade1 = (car, mat) => car.traverse((q) => { if (q.isMesh && !q.material.transparent) q.material = mat; });
export function makeStage(renderer) {
  const scene = new T.Scene(), spot = new T.Group(), shade = M.flat(new T.ShadowMaterial({ color: '#3a1f5c', opacity: 0.34, depthWrite: false }), 30, 30, 0, 0.002, 0); lights(scene, true); scene.add(spot, shade); scene.environment = studio(renderer); scene.environmentIntensity = 0.5;
  const lines = bands(); scene.add(lines); const drops = {}, dark = new T.MeshBasicMaterial({ color: UNKNOWN }); let turn = 0, shown = '', high = 1.7, gone = false;
  let reach = null; const fill = (v, locked) => { reach = null; spot.clear(); const car = M.vehicle(v.id, v.paint); if (locked) shade1(car, dark); high = new T.Box3().setFromObject(car).max.y; spot.add(car); };
  return {
    scene, high: () => high,
    // How far off the camera stands, and what height it looks at, for the car to fill h of the screen's height round mid at most, wherever it is in its sway.
    // Worked out from the car's own points, as its near wheels look bigger and hang lower than its far ones; done once for each car and screen.
    frame(h, mid, least, lens) {
      const key = [h, mid, least].map((n) => n.toFixed(3)).join(); if (reach?.key === key) return reach; const car = spot.children[0]; let d = least, y = 0.8; if (!car) return { d, y };
      const p = new T.Vector3(), to = new T.Matrix4(), root = new T.Matrix4(), pts = []; car.updateMatrixWorld(true); root.copy(car.matrixWorld).invert();
      car.traverse((o) => { if (!o.isMesh) return; const at = o.geometry.attributes.position; to.multiplyMatrices(root, o.matrixWorld); for (let i = 0; i < at.count; i += 4) { p.fromBufferAttribute(at, i).applyMatrix4(to); for (const w of [-0.3, 0, 0.3]) pts.push(p.y, p.z * Math.cos(FACE + w) - p.x * Math.sin(FACE + w)); } });
      for (let k = 0; k < 7; k++) { let low = 9, top = -9; for (let i = 0; i < pts.length; i += 2) { const v = pts[i] - y, near = pts[i + 1], q = (v * 0.9707 - near * 0.2402) / (d - near * 0.9707 - v * 0.2402) / lens; if (q < low) low = q; if (q > top) top = q; } d = Math.max(least, (d * (top - low)) / h); y += ((top + low) / 2 - mid) * lens * d; }
      return reach = { key, d, y };
    },
    hide(yes) { gone = yes; }, // a picture stands in for the car in the garage
    // A car not owned yet is only a dark shape.
    show(v, again, locked = false) { const key = v.id + locked; if (shown !== key || again) { shown = key; fill(v, locked); turn = 0; } },
    // A slow sway round its best side, and a little bounce when a car arrives; a new car spins into it.
    update(dt, still, at) { turn += still ? 0 : dt; const u = lines.material.uniforms.at; u.value = (u.value + (still ? 0 : dt * GLIDE)) % 1; spot.visible = shade.visible = !(gone && at === 'garage') && ['home', 'garage', 'upgrades', 'unlock'].includes(at); scene.background = drops[at] ||= backdrop(TONES[at]); spot.rotation.y = FACE + Math.sin(turn * 0.5) * 0.3 - (at === 'unlock' && !still ? 5 * Math.exp(-turn * 3.2) : 0); const b = still ? 0 : Math.exp(-turn * 5) * Math.cos(turn * 16) * 0.12; spot.scale.set(1 + b * 0.6, 1 - b, 1 + b * 0.6); },
  };
}

// Upgrade parts, built from simple shapes and centred on the origin.
const steel = { m: 'chrome' }, dark = { m: 'trim' }, coat = { m: 'paint' }, flatTo = Math.PI / 2;
const PIECES = {
  engine(k) {
    k.box(1.1, 0.9, 1.7, '#7c7f86', 0, -0.35, 0, 0.06, steel).box(0.8, 0.3, 1.5, '#3a3b40', 0, -0.9, 0, 0.05, dark);
    for (const s of [-1, 1]) { k.box(0.46, 0.62, 1.6, '#8f9299', s * 0.5, 0.18, 0, 0.05, { rz: -s * 0.6, ...steel }).box(0.4, 0.2, 1.66, '#c23a2c', s * 0.74, 0.5, 0, 0.06, { rz: -s * 0.6, ...coat }); for (let i = 0; i < 4; i++) k.cyl(0.09, 0.09, 0.62, '#b9bcc2', s * 0.92, -0.12, -0.6 + i * 0.4, { rz: s * 0.9, ...steel }); }
    k.box(0.5, 0.26, 1.1, '#a5a8ae', 0, 0.5, 0, 0.05, steel).cyl(0.52, 0.52, 0.24, '#d5d7db', 0, 0.8, 0, steel).cyl(0.12, 0.12, 0.34, '#2a2b2f', 0, 0.84, 0, dark);
    for (const [x, y, r] of [[0, -0.55, 0.34], [-0.42, 0, 0.22], [0.42, 0.02, 0.2]]) k.cyl(r, r, 0.14, '#2a2b2f', x, y, 0.95, { rx: flatTo, ...dark }).cyl(r * 0.6, r * 0.6, 0.18, '#c9ccd1', x, y, 0.96, { rx: flatTo, ...steel });
  },
  turbo(k) {
    const ring = new T.TorusGeometry(0.62, 0.32, 12, 28).toNonIndexed();
    k.add(ring, '#c3c6cc', 0, 0, 0.35, steel).add(ring, '#8a6a52', 0, 0, -0.55, { s: [0.92, 0.92, 0.92], ...steel }).cyl(0.4, 0.4, 0.9, '#55575d', 0, 0, -0.1, { rx: flatTo, ...steel });
    k.cyl(0.46, 0.4, 0.5, '#d5d7db', 0, 0, 0.72, { rx: flatTo, ...steel }).cyl(0.36, 0.36, 0.04, '#1c1d21', 0, 0, 0.97, { rx: flatTo, ...dark }); for (let i = 0; i < 8; i++) k.box(0.05, 0.3, 0.05, '#aeb1b7', Math.cos(i * 0.785) * 0.19, Math.sin(i * 0.785) * 0.19, 0.99, 0.01, { rz: i * 0.785 - flatTo, ...steel });
    k.cyl(0.27, 0.27, 1, '#c3c6cc', 0.68, 0.5, 0.35, steel).cyl(0.34, 0.34, 0.12, '#9a9da3', 0.68, 0.98, 0.35, steel).cyl(0.25, 0.25, 0.9, '#8a6a52', -0.62, -0.4, -0.55, steel).cyl(0.33, 0.33, 0.12, '#6f5542', -0.62, -0.84, -0.55, steel);
  },
  tyres(k) {
    const wheel = (x, y, z, turn) => k.at(x, y, z, turn, 1, (q) => { q.cyl(0.88, 0.88, 0.56, '#1d1e22', 0, 0, 0, { rx: flatTo, ...dark }).cyl(0.6, 0.6, 0.6, '#c6c9ce', 0, 0, 0, { rx: flatTo, ...steel }).cyl(0.5, 0.5, 0.62, '#2a2b2f', 0, 0, 0, { rx: flatTo, ...dark });
      for (let i = 0; i < 5; i++) q.box(0.13, 0.52, 0.08, '#d9dbdf', Math.cos(i * 1.257) * 0.28, Math.sin(i * 1.257) * 0.28, 0.31, 0.02, { rz: i * 1.257 - flatTo, ...steel }); q.cyl(0.14, 0.14, 0.7, '#e3b432', 0, 0, 0.01, { rx: flatTo, ...coat }); for (let i = 0; i < 26; i++) q.box(0.12, 0.08, 0.58, '#2b2c31', Math.cos(i * 0.2417) * 0.89, Math.sin(i * 0.2417) * 0.89, 0, 0.01, { rz: i * 0.2417 + flatTo, ...dark }); });
    wheel(-0.62, 0, -0.35, 0.5); wheel(0.6, 0, 0.35, 0.95);
  },
  bumper(k) {
    k.box(3, 0.34, 0.26, '#c9ccd1', 0, -0.35, 0, 0.08, steel).box(2.5, 0.12, 0.3, '#2a2b2f', 0, -0.35, 0.03, 0.02, dark); for (const s of [-1, 1]) k.box(0.5, 0.34, 0.26, '#c9ccd1', s * 1.62, -0.35, -0.16, 0.08, { ry: s * 0.6, ...steel }).box(0.16, 0.18, 0.9, '#55575d', s * 0.8, -0.35, -0.5, 0.03, steel).cyl(0.08, 0.08, 0.95, '#e3b432', s * 0.75, 0.15, 0.02, coat).cyl(0.24, 0.24, 0.2, '#2a2b2f', s * 0.42, 0.12, 0.1, { rx: flatTo, ...dark }).cyl(0.2, 0.2, 0.22, '#f3e6bd', s * 0.42, 0.12, 0.11, { rx: flatTo, ...coat });
    k.cyl(0.08, 0.08, 1.6, '#e3b432', 0, 0.6, 0.02, { rz: flatTo, ...coat });
  },
};

// Draws one picture with the game's own renderer. The caller puts the size back afterwards.
function shoot(renderer, scene, cam, w, h, raw) { renderer.setPixelRatio(1); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); inkRender(renderer, scene, cam); return raw ? null : renderer.domElement.toDataURL('image/jpeg', 0.86); }

const wall = (a, b) => M.paint(64, 200, (g) => { const q = g.createLinearGradient(0, 0, 0, 200); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, 64, 200); });
const WALLS = { common: ['#c9f2ff', '#8fdcff'], rare: ['#e6d4ff', '#c39bff'], premium: ['#ffeaa6', '#ffcf4d'] };
// The next car, cut out of its background: as a dark shape with a white edge, and as it really is.
const shots = new Map(), SHADE = new T.MeshBasicMaterial({ color: '#000000' }), EDGE = 7;
export function silhouette(renderer, v) {
  if (shots.has(v.id)) return shots.get(v.id);
  const W = 760, H = 600, scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 60), m = M.vehicle(v.id, v.paint); scene.environment = studio(renderer); scene.environmentIntensity = 0.5; scene.background = new T.Color('#1f2340'); lights(scene); m.rotation.y = Math.PI - 0.85; scene.add(m);
  m.traverse((q) => { if (q.isMesh && q.material.transparent) q.visible = false; }); // no ground shadow
  const box = new T.Box3().setFromObject(m), tall = box.max.y; cam.position.set(0, 3.6, 13.4 + Math.max(0, tall - 1.7) * 3); cam.lookAt(0, tall * 0.46, 0);
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const snap = () => { shoot(renderer, scene, cam, W, H, true); const c = sheet(W, H); c.getContext('2d').drawImage(renderer.domElement, 0, 0, W, H); return c; };
  const real = snap(); m.traverse((q) => { if (q.isMesh) q.material = SHADE; }); scene.background = new T.Color('#ffffff'); const cut = snap(), g = cut.getContext('2d'), px = g.getImageData(0, 0, W, H), d = px.data, paper = d[0];
  // Dark on white becomes solid on clear; the soft edge is kept. Finds the car's own box and the middle of its body on the way.
  let x0 = W, x1 = 0, y0 = H, y1 = 0, sx = 0, sy = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { const a = Math.max(0, Math.min(1, (paper - d[i]) / (paper - 70))); d[i] = 31; d[i + 1] = 35; d[i + 2] = 64; d[i + 3] = a * 255; if (a > 0.5) { const x = (i / 4) % W, y = Math.floor(i / 4 / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x; sy += y; n++; } }
  g.putImageData(px, 0, 0); const r = real.getContext('2d'); r.globalCompositeOperation = 'destination-in'; r.drawImage(cut, 0, 0);
  const pad = EDGE + 3, w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2, ox = pad - x0, oy = pad - y0, white = sheet(W, H), q = white.getContext('2d'); q.drawImage(cut, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, W, H);
  const dark = sheet(w, h), c = dark.getContext('2d'); for (let i = 0; i < 32; i++) c.drawImage(white, ox + Math.cos(i * Math.PI / 16) * EDGE, oy + Math.sin(i * Math.PI / 16) * EDGE); c.drawImage(cut, ox, oy);
  const full = sheet(w, h); full.getContext('2d').drawImage(real, ox, oy); const mask = sheet(w, h); mask.getContext('2d').drawImage(cut, ox, oy);
  const out = { dark: dark.toDataURL(), full: full.toDataURL(), mask: mask.toDataURL(), ratio: w / h, x: ((sx / n + ox) / w) * 100, y: ((sy / n + oy) / h) * 100, low: (pad / h) * 100, high: 100 - (pad / h) * 100 }; shots.set(v.id, out); return out;
}

// One picture for every step, so that they can be made a few at a time while the menu is up. The first step gives a promise: nothing need be drawn before it is kept. The last step returns them all.
export function* carPictures(renderer) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 1, 60), out = {}, holder = new T.Group(); scene.environment = studio(renderer); scene.environmentIntensity = 0.5; scene.add(holder); lights(scene);
  const dark = new T.MeshBasicMaterial({ color: UNKNOWN });
  // Each price group has its own colour behind the car.
  const walls = Object.fromEntries(Object.entries(WALLS).map(([k, c]) => [k, wall(...c)]));
  holder.add(M.vehicle(M.VEHICLES[0].id, M.VEHICLES[0].paint)); yield warmUp(renderer, scene, cam);
  for (const v of M.VEHICLES) { holder.clear(); const m = M.vehicle(v.id, v.paint); m.rotation.y = Math.PI - 0.85; holder.add(m); scene.background = walls[v.tier]; const tall = new T.Box3().setFromObject(m).max.y; cam.position.set(0, 3.6, 12.6 + Math.max(0, tall - 1.7) * 3); cam.lookAt(0, tall * 0.46, 0); out[v.id] = shoot(renderer, scene, cam, 320, 260); yield; shade1(m, dark); out[`${v.id}?`] = shoot(renderer, scene, cam, 320, 260); yield; } dark.dispose();
  // The parts on the Upgrades screen.
  const bench = wall('#ffffff', '#dfe9f7'); scene.background = bench; cam.position.set(0, 2.6, 8.4); cam.lookAt(0, 0.05, 0);
  for (const [id, make] of Object.entries(PIECES)) { holder.clear(); const k = new M.Kit(); make(k); const m = k.build(); m.rotation.set(0, -0.6, 0); holder.add(m); out[id] = shoot(renderer, scene, cam, 320, 260); yield; }
  bench.dispose(); Object.values(walls).forEach((t) => t.dispose()); return out;
}
