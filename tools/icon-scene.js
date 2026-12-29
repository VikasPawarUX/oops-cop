// The close-up chase behind the icon and the start of the animated thumbnail: two cars modelled only for this, in one 3D scene with tyre smoke.
// pose(0) is exactly the icon; pose(t) is the same scene t seconds later. Cars face +z here.
import * as T from 'three'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'; import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'; import { inkRender } from '../src/ink.js'; import '@fontsource/exo-2/latin-900-italic.css';
await document.fonts.load('italic 900 100px "Exo 2"');
export const N = 2048, THICK = 5, R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.toneMapping = T.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(THICK); R.setSize(N / THICK, N / THICK, false);
const pm = new T.PMREMGenerator(R), env = pm.fromScene(new RoomEnvironment(), 0.03).texture;
const paint = (color, o) => new T.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.18, ...o }), matt = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...o }), lit = (color) => new T.MeshBasicMaterial({ color });
const RUBBER = matt('#23253a'), DARK = matt('#1b1d30', { roughness: 0.5 }), RIM = paint('#eef1fa', { roughness: 0.3 }), CHROME = paint('#dfe5f2', { roughness: 0.2 }), GLASS = new T.MeshPhysicalMaterial({ color: '#25346b', roughness: 0.12, clearcoat: 1 }), WHITE = paint('#ffffff');
const sheen = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t; };

function hero({ body, doors, roof, police }) {
  const car = new T.Group(), spins = car.userData.spins = [], lamps = car.userData.lamps = [], add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; car.add(m); return m; };
  const box = (w, h, d, r, mat, ...at) => add(new RoundedBoxGeometry(w, h, d, 5, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, ...at);
  // side view [z, y], pushed out to a width; slim narrows it towards the top
  const slab = (draw, w, bevel, mat, slim = 0, y0 = 0) => { const s = new T.Shape(); draw(s); const g = new T.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 6, curveSegments: 28 }); g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(-Math.PI / 2); const p = g.attributes.position; if (slim) for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - slim * Math.max(0, p.getY(i) - y0))); g.computeVertexNormals(); return add(g, mat); };
  const WX = 0.86, ARCH = 0.6, F = 1.12, B = -1.12;
  slab((s) => { s.moveTo(-1.86, 0.5); s.lineTo(-1.9, 0.98); s.quadraticCurveTo(-1.9, 1.14, -1.7, 1.16); s.lineTo(0.72, 1.14); s.quadraticCurveTo(1.5, 1.08, 1.8, 0.94); s.quadraticCurveTo(1.94, 0.86, 1.93, 0.68); s.lineTo(1.9, 0.42); s.lineTo(F + ARCH, 0.42); s.absarc(F, 0.5, ARCH, -0.13, Math.PI + 0.13, false); s.lineTo(B + ARCH, 0.42); s.absarc(B, 0.5, ARCH, -0.13, Math.PI + 0.13, false); s.lineTo(-1.86, 0.42); }, 1.86, 0.09, body);
  box(1.5, 0.5, 3.4, 0.1, DARK, 0, 0.62, 0); // the dark inside of the arches
  // cabin: dark glass all round, then roof and pillars in paint
  const G0 = 1.1, G1 = 1.72; slab((s) => { s.moveTo(-1.42, G0); s.lineTo(-0.98, G1); s.lineTo(0.12, G1); s.lineTo(0.86, G0); }, 1.62, 0.05, GLASS, 0.24, G0);
  const top = 1.62 / 2 * (1 - 0.24 * 0.62) - 0.02, low = 0.785, rod = (a, b, r, mat = roof) => { const p = new T.Vector3(...a), q = new T.Vector3(...b), m = add(new T.CapsuleGeometry(r, p.distanceTo(q), 6, 14), mat); m.position.copy(p).add(q).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize()); };
  box(1.46, 0.13, 1.3, 0.06, roof, 0, G1 + 0.02, -0.43); for (const x of [-1, 1]) { rod([x * low, G0 + 0.02, 0.84], [x * top, G1, 0.12], 0.055); rod([x * low, G0, -0.3], [x * top, G1, -0.38], 0.05); rod([x * low, G0, -1.36], [x * top, G1, -0.98], 0.08); }
  const glint = new T.MeshBasicMaterial({ map: sheen(512, 256, (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(330, 0); g.lineTo(420, 0); g.lineTo(300, 256); g.lineTo(210, 256); g.fill(); g.beginPath(); g.moveTo(446, 0); g.lineTo(474, 0); g.lineTo(354, 256); g.lineTo(326, 256); g.fill(); }), transparent: true, opacity: 0.3, depthWrite: false });
  const slope = Math.atan2(0.74, 0.62), pane = add(new T.PlaneGeometry(1.34, 0.86), glint, 0, (G0 + G1) / 2 + 0.03, 0.525, -slope); pane.castShadow = false;
  // doors
  for (const x of [-1, 1]) { box(0.05, 0.52, 1.04, 0.05, doors, x * 0.92, 0.82, -0.02); box(0.03, 0.05, 0.2, 0.015, DARK, x * 0.955, 0.98, -0.32); box(0.09, 0.12, 1.1, 0.04, DARK, x * 0.9, 0.44, 0); box(0.26, 0.17, 0.14, 0.06, body, x * 1.02, 1.2, 0.6); }
  // face: headlights in dark sockets, grille with bars, bumper, plate
  for (const x of [-1, 1]) { const tilt = police ? x * 0.2 : x * -0.04; box(0.52, 0.31, 0.12, 0.08, DARK, x * 0.58, 0.77, 1.9, -0.04, x * 0.05, tilt); box(0.43, 0.22, 0.12, 0.07, lit('#fff6c2'), x * 0.58, 0.77, 1.935, -0.04, x * 0.05, tilt); box(0.13, 0.13, 0.05, 0.03, lit('#ffffff'), x * 0.58 - 0.09, 0.8, 1.985, 0, 0, tilt); box(0.24, 0.08, 0.08, 0.03, lit('#ff9a2e'), x * 0.64, 0.555, 1.93); }
  box(0.6, 0.27, 0.1, 0.05, DARK, 0, 0.76, 1.91); for (const y of [0.685, 0.76, 0.835]) box(0.54, 0.032, 0.05, 0.015, CHROME, 0, y, 1.965);
  box(1.9, 0.2, 0.26, 0.09, police ? DARK : matt('#2c2f49'), 0, 0.42, 1.9); if (!police) box(0.42, 0.14, 0.03, 0.03, WHITE, 0, 0.43, 2.035); box(1.86, 0.22, 0.24, 0.09, DARK, 0, 0.5, -1.86);
  for (const x of [-1, 1]) for (const z of [F, B]) { // chunky tyres and five-spoke rims
    const w = new T.Group(), roll = new T.Group(); w.add(roll); spins.push(roll); w.position.set(x * WX, 0.5, z); if (z === F) w.rotation.y = police ? -0.15 : 0.3; car.add(w); const put = (geo, mat, px, rx = 0) => { const m = new T.Mesh(geo, mat); m.rotation.set(rx, 0, 0); m.position.x = px; m.castShadow = m.receiveShadow = true; roll.add(m); return m; };
    const prof = [[0.3, -0.21], [0.45, -0.21], [0.5, -0.17], [0.525, -0.08], [0.525, 0.08], [0.5, 0.17], [0.45, 0.21], [0.3, 0.21]].map(([a, b]) => new T.Vector2(a, b)), tyre = new T.LatheGeometry(prof, 44); tyre.rotateZ(Math.PI / 2); put(tyre, RUBBER, 0); const disc = new T.CylinderGeometry(0.32, 0.32, 0.3, 36); disc.rotateZ(Math.PI / 2); put(disc, DARK, 0);
    const ring = new T.TorusGeometry(0.31, 0.035, 10, 40); ring.rotateY(Math.PI / 2); put(ring, RIM, x * 0.19); const hub = new T.CylinderGeometry(0.09, 0.09, 0.08, 20); hub.rotateZ(Math.PI / 2); put(hub, police ? CHROME : paint('#ffc727'), x * 0.2);
    for (let i = 0; i < 5; i++) { const g = new RoundedBoxGeometry(0.06, 0.26, 0.1, 3, 0.025); g.translate(0, 0.17, 0); put(g, RIM, x * 0.175, (i / 5) * Math.PI * 2 + 0.3); }
  }
  const decal = (w, h, map, x, y, z, rx, ry = 0) => { const m = add(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.castShadow = false; return m; };
  if (police) {
    decal(1.5, 0.74, sheen(1024, 375, (g, w, h) => { g.fillStyle = '#ffffff'; g.font = 'italic 900 300px "Exo 2"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', w / 2 - 10, h / 2 + 14, w - 30); }), 0, 1.135, 1.27, -Math.PI / 2 + 0.125);
    const star = sheen(256, 256, (g) => { g.translate(128, 128); g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 54 : 118, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 16; g.fillStyle = g.strokeStyle = '#ffb81f'; g.stroke(); g.fill(); }); for (const x of [-1, 1]) decal(0.4, 0.4, star, x * 0.949, 0.8, 0.12, 0, x * Math.PI / 2);
    for (const x of [-0.42, 0.42]) box(0.11, 0.6, 0.13, 0.05, DARK, x, 0.66, 2.1); for (const y of [0.5, 0.86]) box(1.1, 0.1, 0.12, 0.05, DARK, 0, y, 2.12); // push bar
    box(1.34, 0.1, 0.42, 0.05, DARK, 0, G1 + 0.13, -0.32); box(0.16, 0.24, 0.36, 0.05, CHROME, 0, G1 + 0.28, -0.32); lamps.push(box(0.56, 0.3, 0.4, 0.12, lit('#ff2440'), -0.36, G1 + 0.31, -0.32), box(0.56, 0.3, 0.4, 0.12, lit('#1f86ff'), 0.36, G1 + 0.31, -0.32)); for (const [x, c] of [[-0.44, '#ffb3b9'], [0.28, '#b5dcff']]) box(0.24, 0.07, 0.04, 0.02, lit(c), x, G1 + 0.38, -0.115);
  } else {
    for (const x of [-0.2, 0.2]) { decal(0.22, 1.1, sheen(8, 8, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); }), x, 1.13, 1.23, -Math.PI / 2 + 0.115); box(0.22, 0.02, 1.2, 0.01, WHITE, x, G1 + 0.085, -0.43); }
    box(1.8, 0.08, 0.42, 0.04, body, 0, 1.56, -1.72, 0.12); for (const x of [-0.62, 0.62]) box(0.08, 0.42, 0.24, 0.03, DARK, x, 1.36, -1.68);
  }
  return car;
}

// ---------- the scene ----------
const scene = new T.Scene(); scene.environment = env; scene.environmentIntensity = 0.3;
const sun = new T.DirectionalLight('#fff4e0', 1.75); sun.position.set(-5, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 5; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 30 }); scene.add(sun, new T.HemisphereLight('#ffffff', '#7a78e6', 0.95));
export const cam = new T.PerspectiveCamera(37.4, 1, 1, 60); cam.position.set(-2.3, 2.35, 8.0); cam.lookAt(0.31, 1.4, 0);
const RED = paint('#ff2136'), INKY = paint('#20264a'), me = hero({ body: RED, doors: RED, roof: RED }), cop = hero({ body: INKY, doors: WHITE, roof: WHITE, police: true });
me.position.set(-0.42, 0, 1.2); me.rotation.set(-0.03, 0.42, 0.05); me.scale.setScalar(1.12); cop.position.set(1.72, 1.15, -2.3); cop.rotation.set(0.13, -0.2, -0.1); cop.scale.setScalar(1.36); scene.add(me, cop);
const road = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ color: '#0b2f86', opacity: 0.6, depthWrite: false })); road.rotation.x = -Math.PI / 2; road.receiveShadow = true; scene.add(road);
// smoke: chunky cut-stone puffs, big and thick at the back tyres, thinning into small ones further away
const puffs = []; let seed2 = 77; const rnd2 = () => (seed2 = (seed2 * 16807) % 2147483647) / 2147483647; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rock = new T.IcosahedronGeometry(1, 1), smokeM = new T.MeshStandardMaterial({ color: '#eef1ff', emissive: '#dfe6ff', emissiveIntensity: 0.16, roughness: 1, flatShading: true, envMapIntensity: 0.5 });
const smoke = (x, y, z, q) => { const m = new T.Mesh(rock, smokeM); m.position.set(x, y, z); m.scale.set(q, q * (0.86 + rnd() * 0.2), q); m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); m.castShadow = m.receiveShadow = true; scene.add(m); puffs.push({ m, at: m.position.clone(), size: m.scale.clone(), turn: rnd2() - 0.5 }); };
const trail = (from, to, r0, r1, r2, n, spread) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), base = t < 0.35 ? r0 + (r1 - r0) * (t / 0.35) : r1 + (r2 - r1) * ((t - 0.35) / 0.65), q = base * (0.55 + rnd() * 0.75), w = spread * (0.35 + t); smoke(from[0] + (to[0] - from[0]) * t + (rnd() - 0.5) * w, Math.max(q * 0.6, from[1] + (to[1] - from[1]) * t + (rnd() - 0.35) * w), from[2] + (to[2] - from[2]) * t + (rnd() - 0.5) * w, q); } };
for (const [x, z, q] of [[-1.62, 0.62, 0.2], [-1.95, 0.35, 0.32], [-0.75, 1.55, 0.13], [-1.0, 1.35, 0.18], [-1.28, 1.15, 0.15]]) smoke(x, q * 0.7, z, q);
trail([-2.15, 0.15, 0.1], [-4.6, 1.5, -4.2], 0.26, 0.56, 0.62, 90, 1.7); trail([0.3, 0.2, -0.7], [-1.2, 1.9, -5], 0.3, 0.6, 0.72, 60, 1.9); trail([1.9, 0.3, -1.6], [5.2, 1.7, -4.8], 0.34, 0.56, 0.66, 80, 1.8);
for (let i = 0; i < 80; i++) { const x = -5.6 + (i / 79) * 12.4; smoke(x, 0.5 + rnd() * (2.7 + 0.9 * Math.sin(x * 1.1 + 1)), -5.6 - rnd() * 1.4, 0.45 + rnd() * 0.5); }
scene.background = sheen(512, 512, (g) => { const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#1c86f5'); q.addColorStop(0.55, '#56b9ff'); q.addColorStop(1, '#2f7ff0'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); });

// ---------- movement ----------
const start = { me: [me.position.clone(), me.rotation.clone()], cop: [cop.position.clone(), cop.rotation.clone()], eye: cam.position.clone() };
const ease = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
// Fresh smoke leaving the back tyres, and streaks on the road rushing by. None of it can be seen at t = 0.
const fresh = Array.from({ length: 90 }, (_, i) => { const m = new T.Mesh(rock, smokeM); m.castShadow = m.receiveShadow = true; m.visible = false; m.rotation.set(rnd2() * 6, rnd2() * 6, rnd2() * 6); scene.add(m); return { m, born: 0.02 + (i / 90) * 1.6, side: i % 2, out: rnd2(), up: rnd2(), size: 0.2 + rnd2() * 0.26 }; });
const streaks = Array.from({ length: 22 }, () => { const m = new T.Mesh(new T.PlaneGeometry(0.09, 2.6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); m.rotation.y = 0.34; scene.add(m); return { m, x: -5 + rnd2() * 11, z: rnd2() * 16, v: 26 + rnd2() * 10 }; });
export const RUSH = 1.15, END = 1.55; // when my car starts to burst past the camera, and when it has filled the picture
export function pose(t) {
  const go = ease(0, 0.18, t), rush = Math.max(0, t - RUSH) / (END - RUSH), dash = rush * rush, hop = Math.abs(Math.sin(t * 9.5)) * 0.07 * go, lunge = Math.sin(Math.min(1, t / 0.95) * Math.PI) ** 2;
  me.position.copy(start.me[0]); me.rotation.copy(start.me[1]); me.position.x += Math.sin(t * 5) * 0.24 * go + dash * 1.1; me.position.y += hop; me.position.z += dash * 6.6; me.rotation.y += Math.sin(t * 5) * 0.15 - dash * 0.35; me.rotation.z += Math.sin(t * 10) * 0.04; me.rotation.x += Math.sin(t * 13) * 0.012 - dash * 0.12;
  cop.position.copy(start.cop[0]); cop.rotation.copy(start.cop[1]); cop.position.x += -0.12 * lunge + Math.sin(t * 6) * 0.08; cop.position.y += Math.sin(t * 7) * 0.2 - 0.1 * lunge; cop.position.z += 1.05 * lunge + dash * 1.6; cop.rotation.x += Math.sin(t * 7) * 0.06; cop.rotation.z += Math.sin(t * 8) * 0.07; cop.rotation.y += Math.sin(t * 6) * 0.05;
  for (const c of [me, cop]) for (const s of c.userData.spins) s.rotation.x = t * 17;
  const beat = Math.floor(t / 0.13) % 2, [red, blue] = cop.userData.lamps; red.material.color.set(t > 0.1 && beat ? '#8c1030' : t > 0.1 ? '#ff5266' : '#ff2440'); blue.material.color.set(t > 0.1 && !beat ? '#123f96' : t > 0.1 ? '#55b4ff' : '#1f86ff');
  for (const p of puffs) { const near = Math.max(0, 1 - Math.hypot(p.at.x + 1.8, p.at.z - 0.4) / 7), v = 0.5 + near * 1.6; p.m.position.set(p.at.x - t * v * 0.55 * (p.at.x > 1.6 ? -1 : 1), p.at.y + t * (0.12 + 0.35 * near), p.at.z - t * v); p.m.scale.copy(p.size).multiplyScalar(1 + t * 0.16); p.m.rotation.z += 0; p.m.rotation.x = p.m.userData.rx ??= p.m.rotation.x; p.m.rotation.x += t * p.turn * 1.4; p.m.position.y = Math.max(p.m.position.y, p.size.x * 0.5); }
  for (const f of fresh) { const a = t - f.born; f.m.visible = a > 0; if (a <= 0) continue; const s = f.size * Math.min(1, a / 0.16) * (1 + a * 1.1); f.m.position.set((f.side ? 0.35 : -1.75) - a * (1.5 + f.out * 1.6) + Math.sin(f.out * 9) * 0.15, s * 0.7 + a * (0.5 + f.up * 1.3), (f.side ? -0.55 : 0.45) - a * 3.4 + dash * 6.2); f.m.scale.setScalar(s * (1 + dash * 0.9)); }
  for (const s of streaks) { s.m.position.set(s.x, 0.02, ((s.z - t * s.v) % 16 + 16) % 16 - 8); s.m.material.opacity = 0.5 * go; }
  cam.position.copy(start.eye); cam.position.x += Math.sin(t * 3.2) * 0.16 * go; cam.position.y += Math.sin(t * 23) * 0.018 * go; cam.lookAt(0.31 + Math.sin(t * 27) * 0.012 * go, 1.4, 0);
}
export function shoot() { inkRender(R, scene, cam); return R.domElement; }
