import * as T from 'three';
import '@fontsource/overpass/latin-900.css'; // painted on signs and stamps
import '@fontsource/exo-2/latin-700-italic.css';
import '@fontsource/exo-2/latin-900-italic.css';
import '@fontsource/exo-2/latin-ext-700-italic.css';
import '@fontsource/exo-2/latin-ext-900-italic.css';
import '@fontsource/exo-2/cyrillic-700-italic.css';
import '@fontsource/exo-2/cyrillic-900-italic.css';
import '@fontsource/exo-2/vietnamese-700-italic.css';
import '@fontsource/exo-2/vietnamese-900-italic.css'; // only fetched when a language needs them
import './style.css';
import { SECTION, SLOT, rng } from './logic.js';
import * as M from './models.js';
import * as W from './tour.js';
import * as R from './road.js';
import { newFlight, fly, letGo as bob } from './flight.js';
import * as C from './chase.js';
import { characterOf } from './characters.js';
import { load } from './places/index.js';
import { buildSection, disposeSection, flow } from './scenery.js';
import { themeOf, reflections, makeWeather } from './sky.js';
import { warmUp, inkRender, smoothing, light as lightPicture } from './ink.js';
import { looksFor, makePace } from './pace.js';
import { makeSteady, chaseTo } from './steady.js';
import { makeFit, FIT } from './light.js';
import { rollers } from './roll.js';
import { snug } from './snug.js';
import { VIEW, TALL, TILT, TURN, FOV, PULL, highOf } from './view.js';
import { flag } from './flags.js';
import { stamp } from './stamps.js';
import * as A from './audio.js';
import * as Poki from './poki.js';
import { makeStage, carPictures, silhouette } from './stage.js';
import { advance, target, buy, catchUp } from './unlocks.js';
import { confetti, stop as sweepUp } from './confetti.js';
import { fireworks, stop as skyClear } from './fireworks.js';
import { trip, goals, makeUI } from './ui.js';
import { t, speak, pick, city, toCountry, country, rows, letters } from './lang.js';
import * as E from './endless.js';
import * as L from './lesson.js';
import { setCoins, clearCoins, throwCoins, flyCoins, money, still as noMotion } from './coins.js';

const $ = (id) => document.getElementById(id), planOf = R.planOf, loaded = (n) => window.loaded?.(n); loaded(60); // the % on the loading screen: see index.html
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchy = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
document.body.classList.toggle('touch', touchy);
// Playing with a finger: the hand and "Tap" are shown instead of the mouse and the keys. A laptop with a touch screen changes over at the first touch.
const byFinger = () => document.documentElement.classList.add('finger'); if (matchMedia('(pointer: coarse)').matches) byFinger(); addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') byFinger(); }, true);

// ---------- Save ----------
const KEY = 'park-it-escape', EARLIER = ['park-it-chase', 'pier-pressure']; // the parking versions of the game keep their own saves, untouched
// progress: how much of the next car is revealed, in percent.
// level: where the journey has got to. shells: coins to spend. lifetime: everything ever earned. stamps: countries discovered. gen: which layouts the level was made with.
const save = { level: 1, shells: 0, lifetime: 0, stamps: [], owned: ['pip'], open: [], ride: 'pip', muted: false, music: true, daily: null, parts: {}, progress: {}, stars: {}, best: {}, endless: 0, fevers: 0, met: null, gen: R.GEN };
// stars: which of the three are won, by level (see chase.js). best: how far the best failed try got, in metres, by level.
const starsAt = (n) => save.stars[n] | (n < save.level ? 1 : 0);
try {
  const mine = JSON.parse(localStorage.getItem(KEY)); if (mine && typeof mine === 'object') Object.assign(save, mine);
  else for (const k of EARLIER) { const was = JSON.parse(localStorage.getItem(k)); if (!was || typeof was !== 'object') continue; for (const q of ['shells', 'lifetime', 'owned', 'ride', 'muted', 'music']) if (was[q] !== undefined) save[q] = was[q]; break; } // cars and coins come along from the parking game
} catch { /* start fresh */ }
if (!(Number.isInteger(save.level) && save.level > 0)) save.level = 1; for (const q of ['stamps', 'owned', 'open']) if (!Array.isArray(save[q])) save[q] = q === 'owned' ? ['pip'] : []; if (!save.progress || typeof save.progress !== 'object') save.progress = {}; if (!save.owned.includes('pip')) save.owned.unshift('pip'); if (!save.owned.includes(save.ride)) save.ride = 'pip'; if (!save.parts || typeof save.parts !== 'object') save.parts = {}; for (const q of ['shells', 'endless', 'fevers']) if (!Number.isFinite(save[q])) save[q] = 0; for (const q of ['stars', 'best']) if (!save[q] || typeof save[q] !== 'object') save[q] = {}; catchUp(save); save.gen = R.GEN;
save.stamps = W.COUNTRIES.filter((_, i) => W.firstOf(i + 2) <= save.level).map((c) => c.id); // a stamp for every country finished. Worked out from the level, so it stays right even if the lengths of the countries change
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };

// The language picked in the settings, or else the one the browser asks for. ?lang=fr shows another without saving it.
speak(pick([new URLSearchParams(location.search).get('lang'), save.lang, ...(navigator.languages || [navigator.language])]));

// ---------- Scene ----------
const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' });
renderer.debug.checkShaderErrors = import.meta.env.DEV; /* asking costs a wait every time */ renderer.shadowMap.enabled = true; renderer.toneMapping = T.NeutralToneMapping; // keeps colours true and rolls off the brightest highlights
const phone = matchMedia('(pointer: coarse)').matches, lit = makeFit(); if (phone) lightPicture(renderer); // nothing is lit or drawn that nobody sees: see light.js. Phones also keep the picture in less memory and mix the police lights into one
const scene = new T.Scene(), cam = new T.PerspectiveCamera(18, 1, 4, 420);
scene.background = new T.Color(); scene.fog = new T.Fog('#fff', 60, 130);
const hemi = new T.HemisphereLight(), sun = new T.DirectionalLight();
sun.castShadow = true; sun.shadow.mapSize.set(...(phone ? FIT.map : FIT.wide)); sun.shadow.normalBias = 0.05; sun.shadow.radius = 1;
Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 130 });
scene.environmentIntensity = 0.5; const stage = makeStage(renderer), weather = makeWeather(); let traffic = null; scene.add(hemi, sun, sun.target, weather.group);

const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dummy = new T.Object3D(), tint = new T.Color();
const SKIDS = 1800, skids = new T.InstancedMesh(flat, new T.MeshBasicMaterial({ color: '#15121d', transparent: true, opacity: 0.6, depthWrite: false }), SKIDS);
skids.frustumCulled = false; skids.renderOrder = 2; scene.add(skids); let skidAt = 0; const tread = [null, null];
const BITS = 420, bits = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 }), BITS);
bits.frustumCulled = false; bits.castShadow = true; bits.setColorAt(0, tint.set('#ffffff')); scene.add(bits);
// Smoke is soft and fades: flat pictures that always face the view, each with its own strength.
const fade = new T.InstancedBufferAttribute(new Float32Array(BITS), 1), puffM = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: M.paint(128, 128, (g) => { const blob = (c, list) => { g.fillStyle = c; for (const [x, y, r] of list) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }; // a cartoon cloud: shaded underneath, white on top
  g.filter = 'blur(1.5px)'; blob('#c9cfe6', [[64, 70, 40], [34, 74, 25], [94, 74, 25], [50, 44, 27], [82, 46, 25]]); blob('#ffffff', [[62, 62, 37], [36, 68, 21], [90, 66, 21], [50, 42, 23], [80, 44, 21]]); }) });
puffM.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nattribute float fade; varying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFade;'); };
const puffs = new T.InstancedMesh(new T.PlaneGeometry(1, 1), puffM, BITS); puffs.geometry.setAttribute('fade', fade); puffs.frustumCulled = false; puffs.renderOrder = 5; puffs.setColorAt(0, tint); scene.add(puffs); bits.count = puffs.count = 1; // only the live ones are drawn
const parts = Array.from({ length: BITS }, () => ({ life: 0 })); let partAt = 0;
// Two real lamps ride on whichever police car is nearest, so paint, walls, road and water all catch the colour.
const RED = '#ff2418', BLUE = '#2458ff', blues = (phone ? ['#fff'] : [RED, BLUE]).map((c) => new T.PointLight(c, 0, 46, 1.55)), wash = [RED, BLUE].map((c) => new T.Color(c)); scene.add(...blues); // a phone mixes both colours into one lamp: the same light for half the work
const sheen = [RED, BLUE].map((c) => { const m = M.flat(new T.MeshBasicMaterial({ color: c, map: M.lampGlow().map, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 }), 22, 13, 0, 0.07, 0, false); m.renderOrder = 4; m.material.color.multiplyScalar(1.8); scene.add(m); return m; }); // their long glitter on the sea, on the stretch of water the camera can see
const beam = new T.SpotLight('#ffe2a0', 0, 26, 0.5, 0.7, 1.2); scene.add(beam, beam.target);

function emit(n, o) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, k = Math.random(), at = partAt; partAt = (partAt + 1) % BITS; const life = o.life * (0.6 + k * 0.5);
    parts[at] = { x: o.x + Math.cos(a) * k * (o.spread || 0.3), y: o.y, z: o.z + Math.sin(a) * k * (o.spread || 0.3), vx: Math.cos(a) * o.out * k + (o.vx || 0), vy: o.up * (0.5 + k), vz: Math.sin(a) * o.out * k + (o.vz || 0), g: o.g, life, full: life, size: o.size * (0.6 + Math.random() * 0.6), grow: !!o.grow, dye: new T.Color(o.grow && !o.dye ? '#ffffff' : Array.isArray(o.color) ? o.color[i % o.color.length] : o.color) }; // smoke is white unless it is asked to be fire
  }
}

// ---------- State ----------
let state = 'menu', clock = 0, shake = 0, paused = false, theme;
let level = 1, plan, run = null, section = 0, camS = 0, crash = null, cop = null;
let hero, ride, taps = 0; // taps: how many lane changes have been made since the page opened, for the first hint
const car = { x: -R.LANE, s: 0, yaw: 0, speed: 0 }, lean = { roll: 0, pitch: 0, nose: 0 }, body = { yawV: 0, rollV: 0, out: 0, outV: 0, side: 0 }; // what the camera, lights and sound follow

// Fever, flying wrecks, rams, the finale and the best mark.
let soul = characterOf('pip'), fire = null, heatUp = 0, flying = [], best = 0, passed = false, heli = null;
const chargers = [], beamer = M.searchlight(), mark = M.bestMark(), warn = M.flat(new T.MeshBasicMaterial({ color: '#ff2a3c', transparent: true, depthWrite: false, opacity: 0 }), 3.1, 12, 0, 0.055, 0, false); warn.renderOrder = 2; const landing = M.landing(), rocket = M.rocket(), sling = M.sling(), trail = M.path(), flyover = () => run?.finale === 'searchlight' || run?.finale === 'airdrop'; let tick2 = 0; for (const m of [beamer, mark, warn, landing, rocket, sling, trail]) { m.visible = false; scene.add(m); }

// ---------- Places ----------
// Scenery files arrive when needed. Losing the connection only means waiting: it keeps asking.
const ready = new Map(), pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function bring(n) {
  const id = planOf(n).place.id; while (!ready.has(id)) { try { ready.set(id, await load(id)); } catch { await pause(1500); } } return ready.get(id);
}
// A handful of street sections is built once per level and leapfrogs ahead of the car, so nothing is built while driving.
const POOL = 6; let pool = [], built = 0, env = null;
function dressPlace() {
  if (built === level) return; built = level; const place = ready.get(plan.place.id); theme = themeOf(plan, place.sky);
  for (const g of pool) { scene.remove(g); disposeSection(g); } if (traffic) { scene.remove(traffic.group); traffic.dispose(); }
  scene.background.set(theme.sky); scene.fog.color.set(theme.sky); sun.color.set(theme.sun); sun.intensity = theme.sunI; hemi.color.set(theme.fill); hemi.groundColor.set(theme.shade); hemi.intensity = theme.amb; beam.intensity = theme.night * 70; puffM.color.set('#ffffff').lerp(tint.set('#8f9cc8'), theme.night * 0.6); weather.set(theme.weather);
  env?.dispose(); env = reflections(renderer, theme); scene.environment = env.texture;
  traffic = M.makeTraffic({ ...place.traffic, line: place.road.line }); scene.add(traffic.group);
  pool = Array.from({ length: POOL }, (_, i) => buildSection(i, place, theme, plan.seed)); scene.add(...pool);
}
function lay() {
  for (let i = section - 1; i < section - 1 + POOL; i++) { const at = ((i % POOL) + POOL) % POOL; pool[at].position.z = -(i - at) * SECTION; }
}
// Moving to another country happens behind a short fade.
let moving = false, arrived; const roadReady = new Promise((ok) => { arrived = ok; }), sideBySide = !!renderer.getContext().getExtension('KHR_parallel_shader_compile'); // roadReady: settled once the graphics card is ready for the road
async function travel(n, then) {
  if (moving) return; moving = true; const v = $('veil'), to = planOf(n).place; $('veilText').textContent = ''; v.classList.add('on'); const slow = setTimeout(() => { $('veilText').textContent = t('travel', { to: city(to) }); }, 900);
  await Promise.all([bring(n), roadReady, pause(calm ? 0 : 280)]); clearTimeout(slow); then(); frame(0); moving = false; requestAnimationFrame(() => v.classList.remove('on')); bring(n + 1);
}
function clearRoad() {
  run = null; tread[0] = tread[1] = null; dummy.scale.setScalar(0); dummy.updateMatrix(); for (let i = 0; i < SKIDS; i++) skids.setMatrixAt(i, dummy.matrix); skids.instanceMatrix.clearUpdateRanges(); skids.instanceMatrix.addUpdateRange(0, SKIDS * 16); skids.instanceMatrix.needsUpdate = true;
  flying = []; heatUp = 0; A.hurry(false); document.body.classList.remove('hot', 'ebb'); for (const m of [beamer, mark, warn, landing, rocket, sling, trail, ...chargers]) m.visible = false; $('seen').hidden = true; if (heli) heli.visible = false;
  for (const list of Object.values(props)) for (const m of list) m.visible = false; coinage.count = reds.count = 0; traffic?.set([]); signals.count = 0;
}
function setHero(v) { if (hero) scene.remove(hero); hero = M.vehicle(v.id, v.paint); hero.rotation.order = 'YXZ'; scene.add(hero); soul = characterOf(v.id); fire = M.flames(soul.fever.flames); fire.visible = false; hero.add(fire); document.documentElement.style.setProperty('--fire-out', soul.fever.flames[0]); document.documentElement.style.setProperty('--fire', soul.fever.flames[1]); tread[0] = tread[1] = null; }

// The road behind the menu is the one about to be driven, so Start pulls away at once.
let laid = '', reveal = false; // reveal: a newly unlocked car is on the stage
const world = (n) => `${n} ${save.ride}`, onRoad = () => state !== 'menu' && !reveal; // every menu screen is in the workshop
function showMenu() {
  endless = false; state = 'menu'; paused = false; dropCrash(); dropCop(); laid = ''; reveal = false; sweep(); endLesson(); for (const id of ['card', 'done', 'unlock', 'hud', 'arrive']) $(id).hidden = true; document.body.classList.remove('playing'); hush(); setCoins(save.shells); ui.show('home');
}
function wait(n) { if (laid === world(n)) return; setUp(n); laid = world(n); }
// Back to the very beginning. Only the sound settings stay.
function startOver() { moved = false; Object.assign(save, { level: 1, shells: 0, lifetime: 0, stamps: [], owned: ['pip'], open: [], ride: 'pip', daily: null, parts: {}, progress: {}, stars: {}, best: {}, endless: 0, fevers: 0, met: null }); taps = 0; store(); travel(1, showMenu); }
// The endless road: in any country already driven through. The next stretches are laid out by a worker; without one, the game does it itself.
let endless = false, layer, asked = 0;
function goEndless() { if (moving) return; const n = 1 + Math.floor(Math.random() * (save.level - 1)), go = () => { endless = true; laid = ''; travel(n, () => start(n)); }; if (runs) Poki.adBreak(A.quiet, go); else go(); }
function supply() {
  const n = E.wanted(run); if (!n || asked === n) return; asked = n;
  if (layer === undefined) { try { layer = new Worker(new URL('./layer.js', import.meta.url), { type: 'module' }); layer.onmessage = (e) => { asked = 0; if (run?.endless && !run.over) E.extend(run, e.data); }; layer.onerror = () => { layer = null; }; } catch { layer = null; } } layer?.postMessage(n);
}
const dress = () => run.list.forEach((e) => { e.show ||= { type: 'clear', car: { x: 0, s: 0, yaw: 0, kind: e.kind, paint: e.paint, l: e.l, w: e.w } }; e.jolt ??= 0; }); let dressed = 0, part = null;
// Every step of an endless run: more road, a new section, and a reward for every kilometre.
function roll() {
  if (run.endless.made !== dressed) { dressed = run.endless.made; dress(); } supply();
  if (run.part !== part) { part = run.part; plan.v = run.cfg.v; told = false; }
  const k = Math.floor(run.D / E.ENDLESS.mark); if (k > miles) { miles = k; pay(E.ENDLESS.bonus); say(`${money(k * E.ENDLESS.mark)} ${t('m').toUpperCase()}!`, 'best'); A.play('good'); plus(E.ENDLESS.bonus, 1); }
}
let miles = 0;
const ui = makeUI({ speak: (k) => { save.lang = k; store(); speak(k); }, reset: startOver, save, coins: setCoins, cheer: () => confetti(0.8), fly: (x, y, paid) => flyCoins(x, y, paid, save.shells, coinSound), plan: planOf, store, stage, sound: (n) => { A.unlock(); A.play(n); }, audio: () => { A.setMuted(save.muted); A.setMusic(save.music); }, endless: goEndless, play: (n) => { if (moving) return; endless = false; const off = moved && n === save.level ? arrive : start, go = () => (warm && n === level && built === n ? off(n) : travel(n, () => off(n))); /* going home first does not cost the welcome */ if (runs) Poki.adBreak(A.quiet, go); else go(); }, stars: starsAt, shape: (v) => { const was = renderer.domElement.width, p = silhouette(renderer, v); if (renderer.domElement.width !== was) { resize(); frame(0); } return p; }, horn: (id) => { A.unlock(); A.horn(characterOf(id).horn); }, home: (n) => wait(n), pictures: () => { while (!photos(1e9)); return album; } });
// Pictures of the cars for the garage, made a few at a time while the menu is up; opening the garage first finishes them there and then.
let studio = null, album = null, developing = false;
function photos(ms) {
  if (album) return true; if (developing && ms < 1e9) return false; studio ||= carPictures(renderer); const end = performance.now() + ms; let s; do { s = studio.next(); if (s.value?.then && ms < 1e9) { developing = true; s.value.then(() => { developing = false; }); return false; } } while (!s.done && performance.now() < end); if (s.done) album = s.value; resize(); frame(0); return s.done;
}

// Everything that only turns up in the middle of a drive is drawn once beforehand, so that nothing has to be prepared on the road.
const primed = new Set(); let warm = false; // warm: the graphics card has everything for the road
function prime() {
  chargerFor(0); chargerFor(1); if ((endless || flyover()) && !heli) { heli = M.helicopter(); heli.visible = false; scene.add(heli); } if (!warm) return; const extra = [beamer, mark, warn, landing, rocket, sling, ...chargers, ...(heli ? [heli] : []), ...Object.values(props).map((q) => q[0])], fresh = [...extra, fire].filter((m) => !primed.has(m)); if (!fresh.length) return;
  const were = fresh.map((m) => [m, m.visible, m.position.clone()]); for (const m of fresh) { m.visible = true; if (m !== fire) m.position.set(0, 0, -6); primed.add(m); } for (const g of chargers) g.children.forEach((q) => { q.visible = true; }); warn.material.opacity = 0.01; snap = true; view(0); inkRender(renderer, scene, cam); for (const [m, v, at] of were) { m.visible = v; m.position.copy(at); } snap = true;
}
function setUp(n) {
  level = n; plan = { ...planOf(n) }; ride = M.VEHICLES.find((v) => v.id === save.ride) || M.VEHICLES[0]; paused = false; laid = ''; dropCop(); dropCrash(); clearRoad();
  camS = section = 0; snap = true; dressPlace(); lay(); run = endless ? E.newEndless(1 + Math.floor(Math.random() * 1e6)) : R.newRun(n); if (endless) { plan.goal = Infinity; plan.v = run.cfg.v; dressed = run.endless.made; part = run.part; miles = 0; } heliOut = 9; dress();
  finish.position.z = endless ? 1e4 : -(plan.goal + 2); Object.assign(car, { x: run.x, s: 0, yaw: 0, speed: 0 }); lean.roll = lean.pitch = lean.nose = thud = haul0 = slowmo = breath = beatAt = 0; hunted = false; hairAt = -9; zoom = 1; A.build(0); for (const k in body) body[k] = 0; setHero(ride); hero.position.set(car.x, 0, 0); kerbs.at = null; drawTraffic(); prime();
  best = (endless ? save.endless : Math.min(save.best[n] || 0, plan.goal - 1)) || 0; /* some levels are shorter than they once were */ passed = false; mark.visible = best > 80; mark.position.z = -best;
}
const big = () => run.finale === 'truck'; let told = false; // told: whether the big chase has been announced
let runs = 0; // no ad before the very first drive
function toRoad() { runs++; reveal = false; sweep(); $('unlock').hidden = true; clearCoins(); setCoins(save.shells); $('menu').hidden = $('card').hidden = $('done').hidden = $('arrive').hidden = true; $('hud').hidden = false; document.body.classList.add('playing'); hush(); drawPlace(); }
function start(n) {
  wait(n); laid = ''; toRoad(); state = 'drive'; clock = knock = 0; glide = 1; cop = { model: big() ? M.policeTruck() : M.patrol(), x: car.x, s: -run.gap, lean: 0, mates: C.CHASE.crowd.slice(1).map((from, i) => { const m = M.patrol(); m.userData.dim(0.25); m.visible = false; scene.add(m); return { m, from, x: i ? R.LANE : -R.LANE, rel: -26, back: 5.6 + i * 5.2 }; }) }; cop.model.userData.dim(0.35); scene.add(cop.model); placeCop(); told = false; A.play('start'); A.horn(soul.horn);
  endLesson(); tutor = L.newCoach(save.met || (save.level > 9 ? L.COACH : {})); /* whoever is well past them has met them already */ if (level === L.LESSON.level && !endless) teach(); else { showAim(); if (level === L.LESSON.again && !endless) guided = L.newGuide(true); } // from level 3 on there is no pointer at all
}
// A level opens without a word: getting away is always the aim, and the two extra goals are ticked off under the bar.
const showAim = () => { if (endless) say(t('free'), 'best'); };
// Level 1: a pointer taps on the screen every time it is time to change lane, and the game waits for it at first. No words at all.
let guided = null, tutor = null, told1 = false; // told1: whether the level has been opened, after the first change
function teach() { guided = L.newGuide(); told1 = false; document.body.classList.add('learning'); }
function endLesson() { guided = tutor = null; $('lesson').hidden = true; document.body.classList.remove('learning'); }
function learn(dt) {
  const was = guided.lesson?.done, k = L.guide(guided, run, dt); if (guided.lesson?.done && !was) { A.play('good'); if (!told1) { told1 = true; document.body.classList.remove('learning'); showAim(); } } return k;
}
function drawPointer() { const g = guided || tutor, b = $('lesson'), on = !!g && state === 'drive' && g.to !== null; if (b.hidden === on) b.hidden = !on; $('say').classList.toggle('hold', tutor?.on === 'ram' && state === 'drive' && performance.now() - saidAt > 600); } // the words stay for as long as the lesson does
// Later on, the first police from behind and the first ramps are met in slow motion (see coach). They only count once the player has come through.
const slowed = (dt) => (guided ? learn(dt) : tutor ? L.coach(tutor, run, dt) : 1), learnt = () => { if (!tutor) return; const { ram, ramp } = tutor; if (save.met?.ram === ram && save.met?.ramp === ramp) return; save.met = { ram, ramp }; store(); };
// The lane to be in for a ramp lights up, from the car to the foot of it.
function drawPath(dt) {
  const e = tutor?.what, on = state === 'drive' && tutor?.on === 'ramp' && e.type === 'ramp' && !run.hot; trail.material.opacity += ((on ? 0.8 : 0) - trail.material.opacity) * (1 - Math.exp(-dt * 7)); trail.visible = trail.material.opacity > 0.02 && !!e && e.type === 'ramp'; if (!trail.visible) return;
  const foot = e.m - e.l, from = Math.min(foot - 0.5, run.D - 1), long = foot - from; trail.position.set(R.xOf(e.lane), 0.05, -(from + foot) / 2); trail.scale.z = long; trail.material.map.repeat.y = long / 7; trail.material.map.offset.y = calm ? 0 : -(performance.now() / 900) % 1;
}
const begin = (n) => { laid = ''; start(n); }; // the same level again, laid out exactly as before

// ---------- Traffic ----------
// Parked cars line both kerbs, worked out from the level's own number, so they are the same on every try.
const kerbs = { at: null, list: [] }, shown = [];
function parked(i, side) {
  const r = rng(plan.seed * 131 + i * 977 + (side > 0 ? 5 : 2)), empty = r() < 0.1, small = r() < 0.2, big = side < 0 && r() < 0.07, size = big ? R.SIZE.big : small ? R.SIZE.small : R.SIZE.car, x = side * 6.95, s = (i + 0.5) * SLOT;
  return { type: 'car', x, s, car: empty ? null : { x: x + (r() - 0.5) * 0.2, s: s + (r() - 0.5) * 0.4, yaw: side < 0 ? Math.PI : 0, kind: big ? 4 : small ? 5 : Math.floor(r() * 4), paint: Math.floor(r() * 12), ...size } };
}
const placeOf = (e) => (e.toss ? e.toss.s : e.free ? e.free.s : R.along(e, run.D)), sideOf = (e) => (e.toss ? e.toss.x : e.free ? e.free.x : R.across(e, run.D, plan.v)) + e.jolt;
// Everything else on the road comes from small pools, drawn again wherever it is needed next.
const stock = (n, make) => Array.from({ length: n }, () => { const m = make(); m.visible = false; scene.add(m); return m; });
const props = { works: stock(8, M.worksite), ramp: stock(3, M.ramp), boost: stock(3, M.boost), cargo: stock(6, M.crate), container: stock(2, M.container), police: stock(6, () => { const m = M.patrol(); m.userData.dim(0.3); return m; }), rollers: stock(7, () => { const m = M.patrol(); m.userData.dim(0.22); return m; }) }, used = {};
const coinage = M.coins(60); scene.add(coinage);
// Lamps have a solid middle, so that they show in bright sun as well as at night.
const lamps = (inner, outer) => new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: M.paint(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, inner); r.addColorStop(0.3, outer); r.addColorStop(0.46, outer + 'aa'); r.addColorStop(1, outer + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }) }), 24);
const signals = lamps('#fff0b0', '#ff9a00'); signals.frustumCulled = false; signals.renderOrder = 5; scene.add(signals);
const reds = lamps('#ffd0c0', '#ff1a08'); reds.frustumCulled = false; reds.renderOrder = 5; scene.add(reds);
const paceNow = (e) => (e.r0 === undefined ? e.r : (R.along(e, run.D + 0.2) - R.along(e, run.D)) * 5); // speed right now, as a share of the player's
const finish = M.flat(new T.MeshLambertMaterial({ transparent: true, depthWrite: false, map: M.paint(256, 96, (g) => { for (let y = 0; y < 3; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#f6f4ee' : '#23263a'; g.fillRect(x * 32, y * 32, 32, 32); } }) }), 8.4, 3.2, 0, 0.034, 0); finish.renderOrder = 1; scene.add(finish);
// Coins keep the picture calm: they swing gently, all together, always showing their round face, grow into view one short row at a time, and make way for any vehicle that comes over them.
const COIN = { size: 0.86, far: 38, near: 28 }; // how big; how many metres ahead they start to show, and from where they are at full size
let coinTurn = 0;
function coinSize(q) {
  let k = 1 - T.MathUtils.smoothstep(q.m - run.D, COIN.near, COIN.far); if (!q.y) for (const e of run.list) { if (e.type === 'boost' || e.type === 'ramp' || e.toss || Math.abs(e.m - run.D) > 160) continue; const off = Math.abs(placeOf(e) - q.m) - e.l; if (off < 2.4 && Math.abs(sideOf(e) - q.x) < e.w + 0.75) k *= T.MathUtils.smoothstep(off, 0.7, 2.4); } return k * COIN.size;
}
function drawTraffic() {
  coinTurn = T.MathUtils.degToRad(cam.aspect < 1 ? TURN.tall : TURN.wide) + (calm ? 0 : 0.65 * Math.sin(clock * 3));
  if (!run || !traffic) return; const at = Math.floor(camS / SLOT); if (kerbs.at !== at) { kerbs.at = at; kerbs.list = []; for (let i = at - 5; i < at + 14; i++) kerbs.list.push(parked(i, -1), parked(i, 1));
    for (const e of run.list) if (e.kerb) { const from = R.along(e, e.db - 20), side = e.lane ? 1 : -1; for (const q of kerbs.list) if (Math.sign(q.x) === side && q.s > from - 5.6 && q.s < from + 13) q.car = null; } } // room for the ones about to pull out
  shown.length = 0; for (const q of kerbs.list) if (q.s > lit.seen.from && q.s < lit.seen.to) shown.push(q); let b = 0, z = 0, c = 0; for (const k in props) used[k] = 0; const D = run.D, v = plan.v, blink = calm || (clock * 2.6) % 1 < 0.55; M.boostGlow().opacity = calm ? 0.95 : 0.75 + 0.25 * Math.sin(clock * 12);
  const glow = (mesh, n, x, y, s, size) => { if (n > 23) return n; dummy.position.set(x, y, -s); dummy.rotation.set(0.7, 0, 0); dummy.scale.setScalar(size); dummy.updateMatrix(); mesh.setMatrixAt(n, dummy.matrix); return n + 1; };
  for (let i = 0; i < run.list.length; i++) {
    const e = run.list[i], s = placeOf(e.off > D ? run.list[i + e.truck] : e); if (s < camS - 30 || s > camS + 88 || s < lit.seen.from - 4 || s > lit.seen.to + 4) continue; const x = sideOf(e);
    if (props[e.type]) {
      const m = props[e.type][used[e.type]++]; if (!m) continue; m.visible = true; m.position.set(x, 0, -s); m.rotation.set(0, 0, 0); if (e.toss) { m.position.y = e.toss.y; m.rotation.set(e.toss.roll * 0.6, -e.toss.yaw, e.toss.roll); continue; }
      if (e.type === 'police') { m.rotation.y = e.lane ? 1.95 : 1.2; m.userData.flash(calm ? !!e.lane : (clock * 1.7 + e.lane * 0.5) % 1 < 0.5); } else if (e.type === 'cargo') haul(m, e, run.list[i + e.truck]); continue;
    }
    if (e.cop && used.rollers < props.rollers.length) { const m = props.rollers[used.rollers++], o = e.toss; m.visible = true; m.position.set(x, o ? o.y : 0, -s); m.rotation.set(o ? o.roll * 0.6 : 0, -(o ? o.yaw : e.free ? e.free.yaw : 0), o ? o.roll : 0); m.userData.flash(calm ? !!e.lane : (clock * 1.7 + e.id * 0.37) % 1 < 0.5); continue; } // one of the police cars ahead
    const q = e.show.car, turning = e.cs === undefined || e.free ? 0 : Math.atan2(R.across(e, D + 1) - R.across(e, D), Math.max(0.35, paceNow(e))); q.x = x + (cop && !e.free ? Math.sign(x) * 0.95 * T.MathUtils.smoothstep(D - s, 4.5, 9) : 0); q.s = s; q.y = e.toss?.y || 0; q.roll = e.toss?.roll || 0; if (e.toss) { q.x = x; q.yaw = e.toss.yaw; shown.push(e.show); continue; } q.yaw = e.free ? e.free.yaw : turning * 0.8 + e.jolt * 0.12; shown.push(e.show); if (e.free) continue;
    // Indicators, front and back, on the side it is about to move to. Brake lights just before it slows.
    if (e.cs !== undefined && blink && D > e.sg && D < e.ce) { const d = e.kerb ? (e.lane ? -1 : 1) : e.to > e.lane ? 1 : -1; for (const f of [-1, 1]) b = glow(signals, b, x + d * 1.02, 1.05, s + f * e.l * 0.92, 2.1); }
    if (e.r0 && D > e.db - 0.4 * v) for (const f of [-1, 1]) z = glow(reds, z, x + f * 0.62, 0.95, s - e.l * 1.02, 2);
  }
  for (const k in props) for (let i = used[k]; i < props[k].length; i++) props[k][i].visible = false;
  for (let i = run.coinAt; i < run.coins.length && c < 60; i++) { const q = run.coins[i]; if (q.m > D + COIN.far) break; if (q.got) continue; const k = coinSize(q); if (k < 0.05) continue; dummy.position.set(q.x, 0.8 + q.y, -q.m); dummy.rotation.set(0, coinTurn, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); coinage.setMatrixAt(c++, dummy.matrix); }
  coinage.count = c; signals.count = b; reds.count = z; coinage.instanceMatrix.needsUpdate = signals.instanceMatrix.needsUpdate = reds.instanceMatrix.needsUpdate = true; traffic.set(shown);
}
// A crate on an open truck: it rocks loose, goes over the tail, hits the road at the truck's speed, and bounces and slides until it lies still.
function haul(m, e, truck) {
  const D = run.D, v = plan.v, p = R.SPILL, u = (D - e.off) / v, turn = (e.nth ? -0.42 : 0.3) * (e.lane ? 1 : -1), aside = (e.nth ? 0.16 : -0.1), bed = p.bed[e.nth || 0];
  if (u < 0) { const x = sideOf(truck), rock = calm ? 0 : T.MathUtils.smoothstep(u, -1.5, -0.2), w = Math.sin(clock * 16 + (e.nth || 0) * 2) * rock; m.position.set(x + w * 0.09, M.BED + Math.abs(w) * 0.05, -(placeOf(truck) - bed)); m.rotation.set(0, turn * 0.25 * rock, w * 0.12); return; }
  if (D >= e.drop) { m.position.x += aside; m.rotation.y = turn; return; }
  const from = e.m - R.spillRun(v), go = p.quick * v, k = Math.min(1, u / p.fall), t = Math.min(Math.max(0, u - p.fall), p.slide), hop = t / p.slide, x = R.xOf(e.lane) + aside * Math.min(1, u / (p.fall + p.slide));
  const s = from + go * (Math.min(u, p.fall) + t - (t * t) / (2 * p.slide)), y = k < 1 ? M.BED * (1 - k * k) + Math.sin(k * Math.PI) * 0.5 : calm ? 0 : hop < 0.56 ? Math.sin((hop / 0.56) * Math.PI) * 0.62 : hop < 1 ? Math.sin(((hop - 0.56) / 0.44) * Math.PI) * 0.17 : 0; // two bounces, the second much smaller
  m.position.set(x, y, -s); const roll = calm ? 1 : k < 1 ? 0.55 * k * k : 0.55 + 0.45 * Math.min(1, hop / 0.56); m.rotation.set(-roll * Math.PI, turn * Math.min(1, u / (p.fall + p.slide)), k < 1 || hop >= 1 ? 0 : Math.sin(hop * 9) * 0.12 * (1 - hop)); if (roll > 0) m.position.y += 0.62 * (1 - Math.cos(roll * Math.PI)); m.position.z += 0.62 * Math.sin(roll * Math.PI); // turns over about its middle, not its foot
  if (e.free) { m.position.y = 0; m.rotation.set(0, turn, 0); } // everything has stopped: it is not left hanging in the air
}
// It hits the road: a knock of wood, dust and a few splinters.
function spilled(e) {
  const s = e.m - R.spillRun(plan.v) + R.SPILL.quick * plan.v * R.SPILL.fall, x = R.xOf(e.lane); A.play('box', e.nth); emit(9, { x, y: 0.25, z: -s, out: 2.6, up: 1.1, g: -1, life: 0.55, size: 0.5, grow: true, color: '#e9dcc6' }); if (!calm) emit(5, { x, y: 0.5, z: -s, out: 2.4, up: 3.2, g: -11, life: 0.6, size: 0.16, color: '#c98a45' });
}

// ---------- Police ----------
function dropCop() { if (cop) { scene.remove(cop.model); for (const q of cop.mates || []) scene.remove(q.m); } cop = null; }
// How hard the police are pressing, 0 to 1, and what that does: a heartbeat, lunges at the bumper, and relief once they are shaken off.
let breath = 0, beatAt = 0, hunted = false, hairAt = -9, zoom = 1;
function pressure(dt) {
  const want = state === 'drive' && !run.hot ? Math.max(T.MathUtils.clamp((9 - run.gap) / 4, 0, 1), run.sprint * 0.55) : 0; breath += (want - breath) * (1 - Math.exp(-dt * 6)); if (state !== 'drive') { hunted = false; return; }
  beatAt -= dt; if (breath > 0.12 && beatAt <= 0) { A.play('heart', 0.4 + 0.6 * breath); beatAt = 0.95 - 0.5 * breath; }
  if (run.gap < 7.5) hunted = true; else if (hunted && run.gap > 12.5) { hunted = false; if (!run.sprinting && (endless || level > C.CALM)) { say(t('sShook'), 'best'); A.play('good'); } }
}
function placeCop() { cop.model.position.set(cop.x, cop.y || 0, -cop.s); cop.model.rotation.set(cop.nose || 0, -(cop.lean || 0), 0); }
// The patrol car follows the player's line, and weaves around whatever the player has just passed.
function chase(dt) {
  if (!cop) return; const was = cop.x; const lunge = breath * Math.max(0, Math.sin(clock * 4.2)) ** 3 * Math.max(0, Math.min(3, run.gap - 4.6)); cop.s += (car.s - run.gap + lunge - cop.s) * Math.min(1, dt * (6 + 6 * breath));
  let left = Infinity, right = Infinity; for (const e of run.list) { const d = placeOf(e) - cop.s; if (d < -5.5 || d > 15) continue; const x = sideOf(e); if (x < 0.9) left = Math.min(left, Math.abs(d)); if (x > -0.9) right = Math.min(right, Math.abs(d)); }
  const free = [left === Infinity, right === Infinity], leap = run.list.find((e) => e.type === 'ramp' && e.done && cop.s > e.m - 24 && cop.s < e.m + e.l + e.fly), want = leap ? (leap.lane ? R.LANE : -R.LANE) : free[0] && free[1] ? (run.lane ? R.LANE : -R.LANE) : 0; // straight down the middle: traffic pulls over for the siren
  cop.x += T.MathUtils.clamp(want - cop.x, -13 * dt, 13 * dt) * 0.85; cop.lean = T.MathUtils.lerp(cop.lean, T.MathUtils.clamp((cop.x - was) / dt / Math.max(8, car.speed), -0.35, 0.35), Math.min(1, dt * 12)); cop.y = cop.nose = 0;
  if (leap) { const lip = leap.m + leap.l, u = (cop.s - lip) / leap.fly; if (u >= 0) { cop.y = R.height(u); cop.nose = 0.18 - 0.32 * u; } else if (cop.s > lip - 5.2) { cop.y = R.JUMP.lip * (1 + (cop.s - lip) / 5.2); cop.nose = 0.18; } } // it takes the ramp too
  placeCop();
  // The longer it lasts, the more of them there are.
  for (const q of cop.mates) { if (run.D < (endless ? E.ENDLESS.crowd : plan.goal) * q.from) continue; q.rel += (-q.back - q.rel) * Math.min(1, dt * 1.4); const s = cop.s + q.rel, wide = T.MathUtils.clamp((free[0] && free[1] ? -Math.sign(want || 1) : Math.sign(q.x)) * (free[0] && free[1] ? R.LANE : 0.6), -R.LANE, R.LANE); q.x += T.MathUtils.clamp(wide - q.x, -7 * dt, 7 * dt); q.m.visible = s > camS - 32; q.m.position.set(q.x, 0, -s); q.m.userData.flash(calm || (clock * 2.1 + q.back) % 1 < 0.5); }
}

// ---------- Fever, rams and the big chase ----------
// Sends something spinning off the road. at: { x, s, yaw }
function toss(o, kind) {
  const side = Math.sign(o.x - car.x) || Math.sign(o.x) || 1, k = 0.8 + Math.random() * 0.4; Object.assign(o, { y: 0.05, roll: 0, left: 2.2 }, kind === 'smash' ? { vx: side * 8 * k, vy: 9.5 * k, vs: car.speed * 1.22, w: side * 4 * k, wr: -side * 6 * k } : kind === 'hurt' ? { vx: 0, vy: 0, vs: car.speed * (run.over ? 0.15 : 0.55), w: side * 0.5, wr: 0 } : kind === 'cop' ? { vx: Math.sign(o.x) * 1.4, vy: 0, vs: car.speed * 0.6, w: Math.sign(o.x) * 1.5, wr: 0 } : { vx: Math.sign(o.x) * 3.4 * k, vy: 1.7, vs: car.speed * 0.94, w: -Math.sign(o.x) * 2.7, wr: 0 }); flying.push(o); return o;
}
function tumble() {
  for (const o of flying) {
    if (o.left <= 0) continue; o.left -= STEP; o.vy -= 24 * STEP; o.x += o.vx * STEP; o.y += o.vy * STEP; o.s += o.vs * STEP; o.yaw += o.w * STEP; o.roll += o.wr * STEP;
    if (o.y < 0) { o.y = 0; if (o.vy < -3) { o.vy *= -0.38; o.vx *= 0.75; } else { o.vy = 0; const k = Math.exp(-STEP * 4); o.vs *= k; o.w *= k; o.vx *= k; } o.wr *= 0.6; if (!o.vy) o.roll += (Math.round(o.roll / 6.283) * 6.283 - o.roll) * STEP * 9; } if (Math.abs(o.x) > 9.5) o.vx *= -0.3;
    if (odds(0.06)) emit(1, { x: o.x, y: o.y + 0.7, z: -o.s, out: 0.6, up: 1.4, g: 0, life: 0.9, size: 0.34, grow: true, color: '#ffffff' });
  }
}
function wreckBits(o, n) { emit(n, { x: o.x, y: 0.9, z: -o.s, out: 7, up: 7, g: -18, life: 0.8, size: 0.13, vz: -car.speed * 0.8, color: ['#ffffff', '#ffd23f', '#5a6078', ...soul.fever.bits] }); emit(4, { x: o.x, y: 0.7, z: -o.s, out: 2, up: 1.6, g: 0, life: 0.7, size: 0.5, grow: true, vz: -car.speed * 0.6, color: '#ffffff' }); }
const chargerFor = (i) => { if (!chargers[i]) { const m = M.patrol(), t = M.policeTruck(), g = new T.Group(); m.userData.dim(0.5); t.userData.dim(0.5); g.add(m, t); g.userData = { set: (truck) => { m.visible = !truck; t.visible = truck; }, flash: (on) => { m.userData.flash(on); t.userData.flash(on); } }; g.visible = false; scene.add(g); chargers[i] = g; } return chargers[i]; };
function thrills() {
  const D = run.D, v = plan.v; for (const e of run.list) if (e.flung && !e.toss) { e.toss = toss({ x: R.across(e, D), s: R.along(e, D), yaw: 0 }, e.flung); e.jolt = 0; wreckBits(e.toss, e.flung === 'smash' ? 16 : 20); }
  // Rams: heard and seen in the lane they are coming up.
  for (const q of run.rams) {
    if (q.off) continue; if (!q.told && q.aimed && D > q.at - 1.5 * v) { q.told = true; A.play('ram'); if (tutor && tutor.ram < L.COACH.ram && !run.hot) say(t('sBehind'), 'warn'); } // said only while it is new
    if (q.done && !q.toss) q.toss = toss({ x: q.x ?? R.xOf(q.lane), s: D + C.ramAt(q, D, v), yaw: 0 }, !q.struck ? 'cop' : run.hot ? 'smash' : 'hurt'); if (q.toss && !q.hurt) { q.hurt = true; wreckBits(q.toss, 14); }
  }
  // Best try so far.
  if (mark.visible && !passed && D > best) { passed = true; say(t('sBest'), 'best'); A.play('good'); }
  // The searchlight's meter ticks faster and higher as it fills.
  if (run.lit) { tick2 -= STEP; if (tick2 <= 0) { const k = run.beam.meter; tick2 = 0.26 - 0.19 * k; A.play('seen', k); } } else tick2 = 0;
  for (const e of run.list) if (e.type === 'cargo' && !e.spilt && D >= e.off + R.SPILL.fall * v) { e.spilt = true; if (D < e.m) spilled(e); }
  for (const q of run.drops) if (!q.thunk && D >= q.m) { q.thunk = true; if (run.hot && q.hit) { q.toss = toss({ x: R.xOf(q.lane), s: q.m, yaw: 0 }, 'smash'); wreckBits(q.toss, 24); } else thump(R.xOf(q.lane), q.m); }
  if (run.finale && !told && D > flyIn()) { told = true; say(t({ searchlight: 'sLight', airdrop: 'sAir', truck: 'sTruck', roadblock: 'sBlock' }[run.finale]), 'warn'); A.play('ram'); }
  heatUp += ((run.hot ? 1 : 0) - heatUp) * STEP * (run.hot ? 14 : 7); const wild = run.hot > 0, rate = calm ? 0 : wild ? 0.55 : 0.2; if (odds(rate)) { const c = wild ? soul.fever.bits : soul.trail.colors; emit(1, { x: car.x + (Math.random() - 0.5) * 1.3, y: 0.5 + run.y, z: -car.s + 2.1, out: 0.5, up: wild ? 2.4 : soul.trail.up || 0.8, g: wild ? 0 : -2, life: wild ? 0.55 : 0.5, size: (wild ? 1.5 : 1.15) * soul.trail.size, vz: -car.speed * (wild ? 0.25 : 0.42), color: c[Math.floor(Math.random() * c.length)] }); }
}
const flyIn = () => (run.finale === 'searchlight' ? run.beam?.from ?? plan.goal * C.CHASE.light.from : run.finale === 'airdrop' && run.drops.length ? run.drops[0].lock - 1.8 * plan.v : (run.part?.from || 0) + plan.v * 1.3); // when the big chase shows itself
let heliOut = 9; // seconds since the helicopter gave up, in an endless run
function thump(x, s) { A.play('thunk'); shake = Math.max(shake, 0.42); emit(22, { x, y: 0.3, z: -s, out: 7, up: 2, g: -3, life: 0.7, size: 0.46, grow: true, spread: 1.6, color: ['#ffffff', '#e9e2d2'] }); sparks(x, s, 16); }
// Containers: carried in under the helicopter, let go, and down onto the lane it fixed on. Returns the one being carried or falling.
const FALLS = 0.5; // seconds
const hang = new T.Euler(0, 0, 0, 'ZXY'), LEVEL = new T.Quaternion(); let flight = newFlight(), cameIn = 0; // how the helicopter is moving, and how far out it still was
const sizeOf = (m, k) => { m.userData.size ||= m.scale.clone(); m.scale.copy(m.userData.size).multiplyScalar(k); };
function drawDrops(hx, hy, hs) {
  const D = run.D, v = plan.v; let n = 0, mine = 0; landing.visible = sling.visible = false; for (const m of props.container) m.visible = false;
  for (const q of run.drops) {
    if (D < q.lock - 2 * v || q.m < camS - 32 && !q.toss || n >= props.container.length) continue; const m = props.container[n], x = R.xOf(q.lane ?? 0), f = flight, go = q.m - FALLS * v, u = T.MathUtils.clamp((D - go) / (q.m - go), 0, 1);
    sizeOf(m, 1); if (q.toss) { if (q.toss.s < camS - 32) continue; n++; m.visible = true; m.position.set(q.toss.x, q.toss.y, -q.toss.s); m.rotation.set(q.toss.roll * 0.6, -q.toss.yaw, q.toss.roll); continue; }
    n++; m.visible = true;
    if (crash?.crush === q) { m.position.set(car.x, 0.62, -car.s); m.rotation.set(0, 0.16, 0.07); continue; }
    if (D < go) { // winched down out of the belly, then hanging from the hook: the whole load turns about it
      const out = 1 - (1 - T.MathUtils.clamp((D - q.lock + 2 * v) / (0.45 * v), 0, 1)) ** 3, long = M.SLING * (0.25 + 0.75 * out); sizeOf(m, 0.3 + 0.7 * out); hang.set(calm ? 0 : f.nod, 0.35, calm ? 0 : f.swing); sling.quaternion.setFromEuler(hang); sling.position.set(hx, hy - 1.2, -hs); sling.scale.set(1, long / M.SLING, 1); sling.visible = true;
      m.quaternion.copy(sling.quaternion); m.position.set(0, -long - M.TALL * (0.3 + 0.7 * out), 0).applyQuaternion(m.quaternion).add(sling.position); q.from = { x: m.position.x, y: m.position.y, s: -m.position.z, turn: m.quaternion.clone() }; }
    else if (u < 1) { if (!q.free) { q.free = true; bob(flight); } const from = q.from ||= { x, y: 5, s: q.m, turn: LEVEL }; m.position.set(from.x + (x - from.x) * T.MathUtils.smoothstep(u, 0, 0.8), from.y * (1 - u * u), -(from.s + (q.m - from.s) * u)); m.quaternion.slerpQuaternions(from.turn, LEVEL, T.MathUtils.smoothstep(u, 0, 0.85)); }
    else { const w = (D - q.m) / v; m.position.set(x, calm ? 0 : Math.abs(Math.sin(w * 14)) * 0.35 * Math.exp(-w * 8), -q.m); m.rotation.set(0, 0, 0); }
    if (q.lane !== null && u < 1 && state === 'drive') { const k = T.MathUtils.clamp((D - q.lock) / (q.m - q.lock), 0, 1), { frame, shade } = landing.userData; landing.visible = true; landing.position.set(x, 0, -q.m); const pop = 1 + 0.5 * Math.max(0, 1 - k * 5), grow = 0.35 + 0.65 * k; sizeOf(frame, pop); frame.material.opacity = calm ? 0.9 : 0.72 + 0.28 * Math.sin(clock * (14 + 22 * k)); sizeOf(shade, grow); shade.material.opacity = 0.15 + 0.5 * k; if (run.lane === q.lane && !run.hot) mine = 0.6 + 0.4 * k; }
  }
  if (mine) { warn.visible = true; warn.position.set(R.xOf(run.lane), 0.055, -(D + 4)); warn.material.opacity = mine * (calm ? 0.35 : 0.26 + 0.18 * Math.sin(clock * 24)); }
}
// The searchlight's meter rides just behind the car, where the player is already looking.
let seenAt = -1; function drawSeen() {
  const b = $('seen'), on = !!run?.beam && state === 'drive' && run.beam.meter > 0.015; if (b.hidden === on) b.hidden = !on; if (!on) return; const p = lift.set(car.x, 0, -car.s + 3.6).project(cam); b.style.left = `${((p.x + 1) / 2) * innerWidth}px`; b.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  const k = Math.round(run.beam.meter * 100); if (k !== seenAt) { seenAt = k; $('sfill').style.transform = `scaleX(${k / 100})`; b.setAttribute('aria-valuenow', k); b.className = run.beam.meter > C.CHASE.light.alarm ? 'hot' : ''; }
}
function drawThrills(dt) {
  if (fire) { fire.visible = heatUp > 0.03; if (fire.visible) { const last = run?.hot && run.hot < 1 ? 0.75 + 0.25 * Math.sin(clock * 30) : 1; fire.userData.burn(M.wind.value, heatUp * last); } }
  let n = 0, danger = 0; if (run && state !== 'menu') { const D = run.D, v = plan.v, truck = big();
    for (const q of run.rams) {
      const o = q.toss; if (q.off || !q.aimed) continue; q.in = Math.min(1, (q.in || 0) + dt * 1.2); if (!o && (D < q.at - 1.9 * v || D > q.end + v) || o && o.s < camS - 32) continue; const m = chargerFor(n++), s = o ? o.s : D + C.ramAt(q, D, v) - 16 * (1 - q.in) ** 2, near = T.MathUtils.smoothstep(s - D, -11.5, -5.5); if (!o) q.x = R.xOf(q.lane) * near; m.userData.set(truck); m.visible = true; m.position.set(o ? o.x : q.x, o ? o.y : 0, -s); m.rotation.set(o ? o.roll * 0.6 : 0, o ? -o.yaw : 0, o ? o.roll : 0); m.userData.flash(calm || (clock * 4) % 1 < 0.5);
      if (!o && !run.hot && state === 'drive') { danger = T.MathUtils.smoothstep(D, q.at - 1.3 * v, q.at - 0.8 * v); warn.position.set(R.xOf(q.lane), 0.055, -(D - 4.5)); }
    } }
  for (let i = n; i < chargers.length; i++) chargers[i].visible = false; warn.visible = danger > 0.02; warn.material.opacity = danger * (calm ? 0.35 : 0.24 + 0.2 * Math.sin(clock * 22));
  const flies = !!run && flyover() && ['drive', 'won', 'busted', 'over'].includes(state), light = run?.beam; beamer.visible = flies && !!light; if (heli) heli.visible = flies; A.rotor(flies && ['drive', 'busted'].includes(state) ? 0.7 : 0); drawSeen(); if (!flies && endless && state === 'drive' && heli && heliOut < 1.6) { heliOut += dt; heli.visible = true; heli.position.x -= heliOut * 30 * dt; heli.position.y += heliOut * 15 * dt; heli.position.z -= car.speed * dt; heli.userData.spin(calm ? 0.4 : M.wind.value * 26); } if (!flies) return;
  const anew = heliOut > 0; heliOut = 0; if (!heli) { heli = M.helicopter(); scene.add(heli); } const v = plan.v, end = state === 'busted' || state === 'over', gone = state === 'won' ? clock : 0, come = T.MathUtils.clamp((flyIn() + 0.2 * v - run.D) / (1.5 * v), 0, 1), cx = car.x;
  // With the light it hunts from the side of the road. With a container it flies ahead, over the lane it is aiming for.
  const next = run.drops.find((q) => run.D < q.m), aimX = next && next.lane !== null ? R.xOf(next.lane) : cx, idle = next && run.D < next.lock - 2 * v ? 1 : 0, lx = light ? (end ? cx : light.x) : aimX, ls = (end ? car.s : run.D) + (light && !end ? light.ahead : 0);
  const to = light ? -5.5 + lx * 0.45 : -3.4 + lx * 0.7 - idle * 1.5, away = -come * come * 26 - gone * gone * 16; if (anew) { flight = newFlight(to); cameIn = away; } fly(flight, to, dt, { keen: !light && next?.lane !== null && !!next, extra: dt > 0 ? (away - cameIn) / dt : 0 }); cameIn = away;
  const hx = flight.x + away, hy = 8.6 + flight.lift + Math.sin(M.wind.value * 1.7) * 0.35 + gone * gone * 7 + come * come * 6, hs = ls + (light ? 5 : 10) + gone * 14; heli.position.set(hx, hy, -hs); heli.rotation.set(-0.12, 0.35 + gone * 0.8, 0.06 + (calm ? 0 : flight.bank), 'ZXY'); heli.userData.spin(calm ? 0.4 : M.wind.value * 26);
  if (!light) { drawDrops(hx, hy, hs); return; }
  const { ray, spot } = beamer.userData, k = light.meter, hunting = light.rest <= 0, hue = glare.lerpColors(PALE, HOT, T.MathUtils.smoothstep(k, 0, C.CHASE.light.alarm)), dim = (gone ? Math.max(0, 1 - gone * 2) : 1 - come) * (hunting || end ? 1 : 0.55);
  spot.position.set(lx, 0.1, -ls); spot.material.color.copy(hue); spot.material.opacity = dim * 0.95; ray.material.color.copy(hue); ray.material.opacity = dim * (0.3 + 0.16 * k); ray.position.set(hx, hy - 1, -hs); const dx = lx - hx, dy = 0.1 - (hy - 1), dz = -ls + hs, long = Math.hypot(dx, dy, dz); ray.scale.set(1, long, 1); ray.quaternion.setFromUnitVectors(DOWN, dir.set(dx / long, dy / long, dz / long));
  const shot = crash?.shot; rocket.visible = !!shot && clock < shot; if (rocket.visible) { const u = clock / shot; rocket.position.set(hx + (car.x - hx) * u, hy - 1 + (0.8 - hy + 1) * u, -(hs + (car.s - hs) * u)); rocket.lookAt(rocket.position.x * 2 - car.x, rocket.position.y * 2 - 0.8, rocket.position.z * 2 + car.s); emit(2, { x: rocket.position.x, y: rocket.position.y, z: rocket.position.z, out: 0.6, up: 0.5, g: 0, life: 0.4, size: 0.3, grow: true, dye: true, color: ['#ffffff', '#ffb347'] }); }
}
const glare = new T.Color(), PALE = new T.Color('#fff0a0'), HOT = new T.Color('#ff3b3b'); // the light is steady: it only warms from pale to red as its meter fills
const DOWN = new T.Vector3(0, -1, 0), dir = new T.Vector3();
const nextMark = () => (run.D < best ? best : (Math.floor(run.D / E.ENDLESS.mark) + 1) * E.ENDLESS.mark); let goalAt = 0; // an endless run drives towards its best, and after that towards the next kilometre
function drawPlace() { goalAt = endless ? nextMark() : plan.goal; $('hud').classList.toggle('free', endless); $('hud').classList.toggle('first', level === 1 && !endless); $('gflag').innerHTML = flag(plan.place.flag); $('goal').textContent = `/ ${money(goalAt)} ${t('m')}`; $('bar').setAttribute('aria-valuemax', goalAt); metres = coinsAt = -1; task = C.task(run); $('aneed').textContent = task.need; $('aword').textContent = t(task.kind); drawMeter(); }
// Fever's time left, as a bar all the way round the screen. It burns away clockwise from the top left corner, at the same speed along every edge.
// Four strips that only ever get shorter, which costs a phone next to nothing to draw.
const strips = [...document.querySelectorAll('#rim > *')].map((e) => [...e.children]);
function burnDown(left) {
  const sides = [innerWidth, innerHeight, innerWidth, innerHeight]; let gone = (1 - Math.min(1, left)) * 2 * (innerWidth + innerHeight);
  sides.forEach((long, i) => { const k = Math.max(0, Math.min(1, 1 - gone / long)); gone -= long; for (const layer of strips) layer[i].style.transform = i % 2 ? `scaleY(${k})` : `scaleX(${k})`; });
}
let metres = -1, coinsAt = -1, task = { kind: 'coins', need: 0 }; // task: what the second star asks for
function drawMeter() {
  const m = Math.min(plan.goal, Math.floor(run.D)); if (m !== metres) { metres = m; $('got').textContent = money(m); if (endless && m >= goalAt) { goalAt = nextMark(); $('goal').textContent = `/ ${money(goalAt)} ${t('m')}`; $('bar').setAttribute('aria-valuemax', goalAt); } $('fill').style.transform = `translateX(${(m / goalAt - 1) * 100}%)`; $('dot').style.transform = `translateX(${(m / goalAt) * 100}%)`; $('dot').hidden = m >= goalAt; if (m % 25 === 0) $('bar').setAttribute('aria-valuenow', m); }
  // The two extra goals: an empty box each, ticked once it is done. Driving clean is only done at the finish, and crossed out by the first hit.
  const had = C.taskDone(run, task.kind); if (had !== coinsAt) { coinsAt = had; $('ahave').textContent = Math.min(had, task.need); $('acoins').className = had >= task.need ? 'done' : ''; } const clean = run.bumps || (run.over && run.over !== 'won') ? 'lost' : run.over === 'won' ? 'done' : ''; if ($('aclean').className !== clean) $('aclean').className = clean;
  const end = run.over === 'won' ? 'disc there' : run.sprinting && !run.over ? 'disc near' : 'disc'; if ($('gflag').className !== end) $('gflag').className = end; // the flag hops as the car comes near, and pops when it gets there
  document.body.classList.toggle('ebb', run.hot > 0 && run.hot < 1.3); if (run.hot) burnDown(run.hot / C.CHASE.fever.secs);
}
// What a close pass paid, rising off the car: one number only.
const lift = new T.Vector3();
function plus(n, streak) { const p = lift.set(car.x, 2.6, -car.s).project(cam), b = $('plus'); b.className = ''; b.textContent = `+${n}`; b.style.setProperty('--k', streak); /* a longer run of them is bigger and hotter; the number says the rest */ b.style.left = `${((p.x + 1) / 2) * innerWidth}px`; b.style.top = `${((1 - p.y) / 2) * innerHeight}px`; void b.offsetWidth; b.className = 'go'; }
let shoutFor = 0, saidAt = 0;
// Big words shrink, if they must, to keep clear of the edges: some languages need longer ones.
function fit(e, room = innerWidth * 0.94) { e.style.fontSize = ''; const wide = Math.max(e.offsetWidth, e.scrollWidth); if (wide > room) e.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(e).fontSize) * (room / wide) * 10) / 10}px`; }
const refit = () => { for (const k of ['ctitle', 'aname', 'dcheer', 'anew']) if ($(k).offsetWidth) fit($(k)); snug($('dnext'), true); snug($('play')); snug($('utitle')); };
// Every shout sits right under the distance bar, small enough to leave the road clear.
function underBar() {
  const g = document.querySelector('.gauge').getBoundingClientRect(); $('say').style.top = g.height ? `${g.bottom + 12}px` : '';
  return innerWidth * 0.94;
}
const HINTS = 2, spell = (text) => `<b aria-label="${text}">${[...text].map((c, i) => `<i aria-hidden="true" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</i>`).join('')}</b>`; // how many times Fever explains itself
let reading = false; // the first Fever message has the place to itself
function say(text, mood = 'fine', more = '', first = false) { // more: a smaller second line, which stays up longer, and longest of all the first time
  if (reading && shoutFor > 0.5 && !['warn', 'bad', 'good'].includes(mood)) return; reading = first; // a cheer must not wipe it away before it is read
  if (tutor?.on === 'ram' && !run.hot && !run.over && text !== t('sBehind')) return; // nothing talks over the lesson
  const box = $('say').firstElementChild; box.className = ''; void box.offsetWidth;
  if (more) mood += first ? ' two first' : ' two'; box.innerHTML = spell(text) + (more ? spell(more) : ''); box.className = mood; const room = underBar(); for (const b of box.children) fit(b, room); box.className = `go ${mood}`; saidAt = performance.now(); shoutFor = first ? 5 : more ? 3.2 : 2;
}
const hush = () => { shoutFor = 0; $('say').firstElementChild.className = ''; };
const coinSound = (n) => A.play('coin', n);
function pay(n) { save.shells += n; save.lifetime += n; }

// ---------- When something happens ----------
const sparks = (x, s, n) => emit(n, { x, y: 0.6, z: -s, out: 6, up: 5, g: -18, life: 0.6, size: 0.09, color: ['#ffd98a', '#ffb347', '#fff6dc'], vz: -car.speed * 0.6 });
function happen(ev) {
  const { type, e } = ev;
  if (type === 'sprint') { say(t('sSprint'), 'fire'); A.play('sprint'); shake = Math.max(shake, 0.22); emit(18, { x: car.x, y: 0.4, z: -car.s + 1.6, out: 2.4, up: 1.6, g: 0, life: 0.6, size: 0.36, grow: true, vz: -car.speed * 0.3, color: '#ffffff' }); }
  if (type === 'close') { pay(ev.pays); if (ev.hair && run.time - hairAt > 10) { hairAt = run.time; slowmo = Math.max(slowmo, 0.24); A.play('hair'); } // by a hair: rare enough to stay special
    setCoins(save.shells); A.play('near', ev.chain); skim(e); e.jolt = (Math.sign(sideOf(e) - car.x) || 1) * 0.5; if (ev.chain % 2) A.play('honk', e.id); plus(ev.pays, R.streak(ev.chain)); if (ev.chain % 4 === 0 && !run.hot) { A.horn(soul.horn); say(t('sClose'), 'best'); } } // each one is a rush of air; only a run of them gets a shout
  if (type === 'saved') { shake = 0.45; sparks(car.x, car.s + 1.8, 26); A.play('slam'); say(t('sHit'), 'warn'); }
  if (type === 'bump') { const d = Math.sign(sideOf(e) - car.x) || 1; if (e.r) e.jolt = d * 0.42; shake = 0.35; sparks(car.x + d, car.s + 0.5, 22); A.play('scrape'); say(t('sHit'), 'warn'); }
  if (type === 'boost') { A.play('boost'); emit(14, { x: car.x, y: 0.4, z: -car.s + 1.4, out: 2, up: 1.4, g: 0, life: 0.5, size: 0.24, grow: true, color: ['#7fe6ff', '#ffffff'] }); }
  if (type === 'smash') { shake = Math.max(shake, 0.22); A.play('smash', run.smashed); }
  if (type === 'fever') { A.play('fever'); A.horn(soul.horn); A.hurry(true); document.body.classList.add('hot'); save.fevers++; store(); say(t('sFever'), 'fire', save.fevers <= HINTS && t('sAll'), save.fevers === 1); /* what to do in it is only said the first times */ shake = 0.2; emit(30, { x: car.x, y: 0.8, z: -car.s, out: 7, up: 4, g: -6, life: 0.7, size: 0.2, vz: -car.speed * 0.7, color: soul.fever.bits }); }
  if (type === 'cool') { A.play('cool'); A.hurry(false); document.body.classList.remove('hot'); emit(8, { x: car.x, y: 0.6, z: -car.s + 1.6, out: 1.4, up: 1.4, g: 0, life: 0.7, size: 0.34, grow: true, vz: -car.speed * 0.6, color: '#ffffff' }); }
  if (type === 'dodge') { learnt(); A.play('smash', 2); shake = Math.max(shake, [0.1, 0.18, 0.28][ev.grade]); if (ev.grade) say(t(ev.grade > 1 ? 'sPerfect' : 'sNice'), 'best'); if (ev.grade === 1) A.play('good'); if (ev.grade > 1) { A.play('whoosh'); slowmo = 0.34; } } // jumped at the last moment: time holds its breath
  if (type === 'rammed') { A.play('slam'); shake = 0.45; sparks(car.x, car.s - 1.8, 24); say(t('sRam'), 'warn'); knock = 1; wreckBits({ x: car.x, s: car.s - 2 }, 18); }
  if (type === 'locked') { A.play('locked'); if (!run.hot && run.drops[0] === ev.drop) say(t('sMove'), 'warn'); }
  if (type === 'missed') { if (ev.pays) { pay(ev.pays); setCoins(save.shells); plus(ev.pays, 1); } if (ev.grade) { say(t(ev.grade > 1 ? 'sPerfect' : 'sNice'), 'best'); A.play(ev.grade > 1 ? 'whoosh' : 'good'); } if (ev.grade > 1) slowmo = 0.34; }
  if (type === 'alarm') { say(t('sOut'), 'warn'); A.play('ram'); shake = Math.max(shake, 0.12); }
  if (type === 'lost') { say(t('sLost'), 'best'); A.play('good'); }
  if (type === 'crushed') crush(ev.drop);
  if (type === 'blasted') blast();
  if (type === 'wrecked') wreck();
  if (type === 'jump') { learnt(); A.play('jump'); emit(10, { x: car.x, y: 1, z: -car.s + 1, out: 2, up: 1.5, g: -4, life: 0.6, size: 0.26, grow: true, color: '#ffffff' }); }
  if (type === 'land') { A.play('land'); shake = 0.3; thud = 1; say(t('sJump'), 'best'); emit(26, { x: car.x, y: 0.3, z: -car.s, out: 6, up: 1.6, g: -2, life: 0.7, size: 0.42, grow: true, spread: 1.4, vz: -car.speed * 0.4, color: ['#ffffff', '#e9e2d2'] }); sparks(car.x, car.s - 0.8, 14); }
  if (type === 'crash') smash(e);
  if (type === 'caught') { stopTraffic(); crash = { x: car.x, s: car.s + car.speed / 5.5, roll: car.speed, siren: false, cops: null }; crash.cops = police(crash.s); lose(t('sBusted')); A.play('skid'); A.play('radio'); }
  if (type === 'won') won();
}
let knock = 0, thud = 0, haul0 = 0; // knock: how hard the car is still swaying after a ram. thud: how squashed the car is after a landing. haul0: coins picked up so far, to notice new ones
function pickUp() { const n = run.got + run.extra - haul0; haul0 = run.got + run.extra; pay(n); setCoins(save.shells); A.play('coin', run.got % 12); emit(5, { x: car.x, y: 1 + run.y, z: -car.s - 1, out: 2.6, up: 3, g: -9, life: 0.4, size: 0.1, vz: -car.speed * 0.8, color: ['#ffd23f', '#fff3b0'] }); }
// Streaks of air torn off between two cars that nearly touched.
function skim(e) { const x = (car.x + sideOf(e)) / 2, s = (car.s + placeOf(e)) / 2; if (calm) return; emit(9, { x, y: 0.9, z: -s, out: 1.2, up: 1.4, g: 0, life: 0.32, size: 0.1, color: ['#ffffff', '#fff3c4'], vz: car.speed * 0.35, spread: 1 }); }
const reached = { part: 0, best: 0, fresh: false }; // how far this try got, and the best before it, in percent
function lose(shout) { calmDown(); const at = Math.min(run.D, plan.goal - 1); Object.assign(reached, { part: Math.floor((at / plan.goal) * 100), best: (best / plan.goal) * 100, fresh: at > best + 1 }); reached.metres = Math.floor(at); if (endless) { if (reached.fresh) save.endless = reached.metres; } else if (reached.fresh) save.best[level] = Math.round(at); store(); state = 'busted'; clock = 0; endLesson(); say(shout, 'bad'); }
// From here on traffic drives by the clock: what is ahead carries on, what is behind pulls up.
function stopTraffic(hit) { for (const e of run.list) { const s = placeOf(e), x = sideOf(e), now = paceNow(e) * plan.v; e.free = { s, x, yaw: 0, v: e === hit ? 0 : s > car.s - 1 ? now : 0, stop: s <= car.s - 1 ? now : 0 }; e.jolt = 0; } }
function smash(e) {
  stopTraffic(e); const o = e.free, push = car.speed * (1 - e.r), side = Math.sign(car.x - o.x) || (e.id % 2 ? 1 : -1), hitS = car.s + R.HERO.l, solid = !e.r;
  car.yaw += side * 0.1; crash = { x: car.x, s: hitS, e: solid ? null : e, mvx: side * 1.6, mvs: solid ? 2.5 : e.r * plan.v * 0.8, mw: side * 1.5, os: e.r * plan.v + push * 0.45, ox: -side * 0.9, ow: -side * 0.8, siren: false, cops: police(car.s + 2.5) };
  lose(t('sCrashed')); shake = Math.min(0.9, 0.3 + push * 0.035); A.play('crash'); A.play('glass');
  emit(26, { x: car.x, y: 0.9, z: -hitS, out: 7, up: 6, g: -18, life: 0.9, size: 0.09, color: ['#cfe3ea', '#20262b', '#e9edf0', '#b8bdc2'] }); emit(5, { x: car.x, y: 0.7, z: -hitS, out: 1, up: 1.2, g: 0, life: 1.5, size: 0.8, grow: true, color: '#fff' }); if (solid) emit(12, { x: o.x, y: 0.8, z: -hitS, out: 6, up: 6, g: -16, life: 0.9, size: 0.15, color: ['#d2601f', '#e9e6dd', '#b3271d', '#8a7359'] }); sparks(car.x, hitS, 16);
}
// Hit from behind once too often: the car is thrown forward and spins to a stop.
function wreck() {
  stopTraffic(); const side = car.x < 0 ? 1 : -1, go = 8; crash = { x: car.x, s: car.s - R.HERO.l, e: null, mvx: side * 2.4, mvs: go, mw: side * 6.5, siren: false, cops: police(car.s + go / 4.2) };
  lose(t('sWrecked')); shake = 0.8; A.play('crash'); A.play('glass'); wreckBits({ x: car.x, s: car.s - 2 }, 28); sparks(car.x, car.s - 1.8, 30); emit(6, { x: car.x, y: 0.9, z: -car.s, out: 1.4, up: 1.6, g: 0, life: 1.6, size: 0.8, grow: true, color: '#5a6078' });
}
// Under a container: flattened, and going nowhere.
function crush(q) {
  stopTraffic(); const slide = 9; crash = { x: car.x, s: car.s + slide / 5.5, roll: slide, siren: false, cops: null, crush: q, flat: true }; crash.cops = police(crash.s); q.thunk = true; lose(t('sCrushed')); shake = 0.85; thump(car.x, car.s); A.play('glass'); wreckBits({ x: car.x, s: car.s }, 26);
}
// The searchlight's meter is full: a rocket, a ball of fire, and the car goes over.
function blast() {
  stopTraffic(); crash = { x: car.x, s: car.s + 10, e: null, mvx: 0, mvs: car.speed * 0.75, mw: 0, siren: false, cops: police(car.s + 8), shot: calm ? 0.02 : 0.2 }; lose(t('sBlasted')); A.play('hair');
}
function boom(c) {
  c.boomed = true; c.mvx = (car.x < 0 ? 1 : -1) * 3; c.mw = (car.x < 0 ? 1 : -1) * 5; c.mvs = 14; shake = 0.9; A.play('blast'); A.play('glass'); wreckBits({ x: car.x, s: car.s }, 30); sparks(car.x, car.s, 30);
  emit(34, { x: car.x, y: 0.9, z: -car.s, out: 7, up: 6, g: -4, life: 0.8, size: 0.75, grow: true, dye: true, color: ['#ffd23f', '#ff8a1c', '#ff4b2b', '#fff3b0'] }); emit(12, { x: car.x, y: 1.2, z: -car.s, out: 3, up: 4, g: 0, life: 1.6, size: 0.7, grow: true, dye: true, color: ['#5a6078', '#3b4058'] });
}
function dropCrash() { if (crash?.cops) for (const c of crash.cops) scene.remove(c.model); crash = null; }
// The car in pursuit arrives first, a second one behind it, and a third blocks the way ahead.
function police(at) {
  const side = car.x < 0 ? -1 : 1, from = cop ? cop.s : at - 46, fromX = cop ? cop.x : 0; dropCop();
  // Everyone behind pulls over to the edge; the police stop wherever there is room between them.
  const taken = [], near = (x, q) => taken.some((t) => Math.abs(t.s - q) < 4.4 && Math.abs(t.x - x) < 1.95); for (const e of run.list) { if (e.toss) continue; const f = e.free, q = f.s + f.stop / 6; if (e.type !== 'boost' && !f.v && q < at + 2 && e !== crash?.e) taken.push({ s: q, x: f.stop ? Math.sign(f.x) * 3.15 : f.x }); }
  for (const { toss: o } of run.rams) if (o && Math.abs(o.s - car.s) < 14) taken.push({ s: o.s - 1.8, x: o.x }, { s: o.s + 2, x: o.x }); // and clear of whatever rammed the player
  const spot = (x, q) => { for (let k = 0; k < 12; k++) for (const px of [x, x * 0.4, -x * 0.6]) if (!near(px, q - k)) { taken.push({ s: q - k, x: px }); return { x: px, s: q - k }; } return { x, s: q }; }, one = spot(car.x - side * 1.2, at - 6.8), two = spot(-side * 1.6, one.s - 5.4);
  const open = (x) => !run.list.some((e) => { if (e.type === 'boost' || e.toss) return false; const d = e.free.s - at; return d > 0 && d < 55 && Math.abs(e.free.x - x) < 2.4; }), third = [-side * 2.6, side * 2.6].find(open); // the third blocks the way ahead, unless traffic is in it
  return [{ ...one, from, fromX, yaw: side * 0.42, wait: 0 }, { ...two, from: at - 62, fromX: 0, yaw: -side * 0.3, wait: 0.35 }, ...(third === undefined ? [] : [{ x: third, s: at + 6.4, from: at + 58, yaw: Math.PI + Math.sign(third) * 0.45, wait: 0.5 }])].map((c) => { const model = M.patrol(); model.visible = false; scene.add(model); return { ...c, model }; });
}
function busted() {
  const c = crash, k = Math.exp(-STEP * 4.2);
  if (c.shot && !c.boomed && clock >= c.shot) boom(c);
  if (c.roll) { car.s += c.roll * STEP; c.roll *= Math.exp(-STEP * 5.5); }
  if (c.mw !== undefined) { car.x = T.MathUtils.clamp(car.x + c.mvx * STEP, -3.4, 3.4); car.s += c.mvs * STEP; car.yaw += c.mw * STEP; c.mvx *= k; c.mvs *= k; c.mw *= k; if (c.e) { const o = c.e.free; o.s += c.os * STEP; o.x = T.MathUtils.clamp(o.x + c.ox * STEP, -3.2, 3.2); o.yaw += c.ow * STEP; c.os *= k; c.ox *= k; c.ow *= k; } if (clock < 0.7 && odds(0.3)) emit(1, { x: car.x, y: 0.3, z: -car.s, out: 1, up: 1, g: 0, life: 0.9, size: 0.34, grow: true, color: '#fff' }); }
  for (const e of run.list) if (e.free) { e.free.s += (e.free.v + e.free.stop) * STEP; if (e.free.stop && !e.kerb && e !== c.e) e.free.x += (Math.sign(e.free.x) * 3.15 - e.free.x) * STEP * 5; e.free.stop *= Math.exp(-STEP * 6); }
  const up = c.boomed ? Math.min(1, (clock - c.shot) / 0.75) : 0; hero.position.set(car.x, calm ? 0 : Math.sin(up * Math.PI) * 2.4, -car.s); hero.rotation.set(0, -car.yaw, calm ? 0 : -Math.sign(c.mw || 1) * up * 6.283); if (c.flat) hero.scale.set(1.12, 0.45, 1.06);
  if (c.boomed && odds(0.3)) emit(1, { x: car.x, y: 1.1, z: -car.s, out: 0.6, up: 2, g: 0, life: 1.3, size: 0.55, grow: true, dye: true, color: Math.random() < 0.35 ? '#ff8a1c' : '#4a5068' }); if (clock > 0.1 && !c.siren) { c.siren = true; A.siren(true); }
  if (c.e && odds(0.05)) emit(1, { x: c.x, y: 0.8, z: -c.s, out: 0.4, up: 1.4, g: 0, life: 1.6, size: 0.6, grow: true, color: '#fff' });
  c.cops.forEach((p, i) => {
    const u = T.MathUtils.clamp((clock - p.wait) / 1.1, 0, 1); if (!u && p.wait) return; const e = 1 - (1 - u) ** 2.4, turn = T.MathUtils.smoothstep(u, 0.45, 1), base = Math.abs(p.yaw) > 2 ? Math.PI * Math.sign(p.yaw) : 0;
    p.model.visible = true; p.model.position.set(p.fromX === undefined ? p.x : p.fromX + (p.x - p.fromX) * e, 0, -(p.from + (p.s - p.from) * e)); p.model.rotation.set(u < 1 ? -0.05 * Math.sin(u * Math.PI) : 0, -(base + (p.yaw - base) * turn), 0); p.model.userData.flash(calm ? i % 2 === 0 : (clock * 1.7 + i * 0.5) % 1 < 0.5);
  });
  if (!c.told && clock > 1.05) { c.told = true; if (c.mw !== undefined) say(t('sBusted'), 'bad'); } if (clock > 2.1 && $('card').hidden) card(true);
}

// Distance covered: the game takes the wheel, the car bolts and the police give up. Everything earned is saved at once, so closing the page here loses nothing.
const calmDown = () => { A.hurry(false); document.body.classList.remove('hot', 'ebb'); mark.visible = false; }; let starred = null, prize = null, toured = false, found = false, moved = false, gift = null, away = null;
const sweep = () => { sweepUp(); skyClear(); };
function won() {
    state = 'won'; clock = 0; learnt(); endLesson(); slowmo = 0.55; // across the line in slow motion
  const before = starsAt(level), won3 = C.starsOf(run), first = level >= save.level; starred = { before, now: before | won3, run: won3 }; prize = R.rewards(run, { first, fresh: C.countStars(starred.now & ~before & 6) }); pay(prize.level + prize.stars); save.stars[level] = starred.now; delete save.best[level]; calmDown(); gift = first ? advance(save) : gift?.won && !save.owned.includes(gift.id) ? { ...gift, from: gift.to } : null; /* trying again does not cost the new car its screen */ // only a level never finished before counts towards a car
  found = plan.last && !save.stamps.includes(plan.place.id); /* a stamp takes the whole stay */ moved = plan.last && (first || moved && level === save.level - 1); /* on to somewhere else */ if (found) save.stamps.push(plan.place.id); toured = found && save.stamps.length === W.TOUR; save.level = Math.max(save.level, level + 1); store(); bring(level + 1);
  letGo(); away = { v: car.speed, cam: car.speed, cop: car.speed }; run.lane = Math.round(run.p); A.play('boost'); A.play('perfect'); confetti(); say(t('sWin'), 'good');
  emit(16, { x: car.x, y: 0.4, z: -car.s + 1.4, out: 2.2, up: 1.6, g: 0, life: 0.8, size: 0.42, grow: true, spread: 1.2, color: '#ffffff' });
}
// The engine and the siren are heard on the road, and never again once the win is on the screen, whatever screen comes after it.
const roaring = () => state === 'drive' || state === 'won' && !away?.shown;
function letGo() { for (const e of run.list) { e.free = { s: placeOf(e), x: sideOf(e), yaw: 0, v: paceNow(e) * plan.v, stop: 0 }; e.jolt = 0; } }
function getaway() {
  const a = away; a.v = Math.min(120, a.v + (30 + 150 * clock) * STEP); a.cam *= Math.exp(-STEP * 1.5); a.cop *= Math.exp(-STEP * 3.2); car.speed = a.v; car.s += a.v * STEP; if ($('done').hidden) camS += a.cam * STEP;
  run.p = Math.max(0, Math.min(1, run.p + (run.lane ? STEP : -STEP) / R.SWITCH)); car.x = run.x = R.heroX(run.p); car.yaw *= fade94(); lean.roll *= fade94(); lean.pitch += ((clock < 0.7 ? 0.11 : 0) - lean.pitch) * STEP * 12; hero.position.set(car.x, 0, -car.s); hero.rotation.set(lean.pitch, -car.yaw, lean.roll); hero.visible = car.s - camS < 95;
  for (const e of run.list) e.free.s += e.free.v * STEP; if (cop) { cop.s += a.cop * STEP; cop.lean *= 0.97; placeCop(); cop.model.visible = cop.s > camS - 26; }
  if (clock < 0.4 && odds(0.35)) emit(1, { x: car.x, y: 0.3, z: -car.s + 1.3, out: 1, up: 1, g: 0, life: 0.6, size: 0.3, grow: true, color: '#ffffff' }); if (clock > 1.15 && $('done').hidden && $('unlock').hidden) complete();
}
let shownAt = 0;
const STAR = { first: 250, gap: 300, hit: 170 }; let paid = 0; // the stars punch in one after another, in milliseconds; the same numbers are in the style sheet
function complete() {
  away.shown = true; const here = plan.place, soon = target(save), due = gift || (soon && { id: soon.id, from: soon.part }); /* a replay fills nothing, but still shows how far the next car is */ $('done').hidden = false; confetti(0.35, 0.3); $('done').classList.toggle('tour', toured);
  $('dtrip').innerHTML = trip(plan, planOf(level - plan.part + plan.size + 1), found ? `<span id="dstamp">${stamp(here, W.COUNTRIES.indexOf(here))}</span>` : flag(here.flag), Math.min(plan.size, save.level - 1 - level + plan.part), save.level === level + 1); /* a finished country stamps its flag */
  $('dstars').innerHTML = goals(starred.now, starred.before, C.taskDone(run, task.kind), task); [1, 2, 4].forEach((b, i) => starred.now & b && setTimeout(() => { if (!$('done').hidden) { A.play('star', i); } }, STAR.first + i * STAR.gap + STAR.hit));
  const stars = C.countStars(starred.run); slam(toured ? t('all') : t('done', { n: level }), 'dcheer'); $('done').dataset.stars = stars;
  // What was won besides the coins picked up on the way flies from the stars to the counter.
  const won = prize.level + prize.stars, mine = ++paid; setCoins(noMotion() ? save.shells : save.shells - won); if (won && !noMotion()) setTimeout(() => { if (mine !== paid || $('done').hidden) return; const b = $('dstars').getBoundingClientRect(); flyCoins(b.left + b.width / 2, b.top + b.height / 2, won, save.shells, coinSound); }, STAR.first + 3 * STAR.gap + 250);
  filling = 0; $('dnew').hidden = !due; if (due) { const v = M.VEHICLES.find((q) => q.id === due.id), p = shape = silhouette(renderer, v); resize(); frame(0); $('cdark').src = p.dark; $('cfull').src = p.full; for (const [k, x] of [['--ratio', p.ratio], ['--mask', `url(${p.mask})`], ['--x', `${p.x}%`], ['--y', `${p.y}%`]]) $('dcar').style.setProperty(k, x); fillTo(due.from); if (gift) filling = requestAnimationFrame((t) => fill(t + 420)); }
  A.play(save.music ? 'cheer' : 'win'); /* the chase music carries straight on */
  const beats = [1, 2, 4].flatMap((b, i) => (starred.now & b ? [(STAR.first + i * STAR.gap + STAR.hit) / 1000] : [])); fireworks({ beats, finale: stars === 3 ? 1.75 : 0, on: () => !$('done').hidden || !$('unlock').hidden, sound: (n, k) => { if (!document.hidden && !$('done').hidden) A.play(n, k); } }); /* a new car gets its own sound, without the bangs */
  $('nextLvl').textContent = t('lvl', { n: level + 1 }); snug($('dnext'), true); $('dnext').setAttribute('aria-label', `${t('continue')}: ${t('level', { n: level + 1 })}`); shownAt = performance.now(); $('dnext').focus({ preventScroll: true });
}
// The next car, coming out of the dark from the wheels up.
let filling = 0;
let shape = { low: 0, high: 100 }; // where the car starts and ends in its picture, in percent
function fillTo(n) { const at = shape.low + (n / 100) * (shape.high - shape.low); $('dcar').style.setProperty('--up', `${n >= 100 ? 100 : n ? at : 0}%`); $('cpct').textContent = `${Math.round(n)}%`; }
function fill(start) {
  if (!gift || $('done').hidden) return; const { from, to, won: whole } = gift, long = noMotion() ? 1 : 850; let heard = 0; // ten ticks, however much fills
  const go = (now) => {
    if ($('done').hidden || !gift) return; const u = T.MathUtils.clamp((now - start) / long, 0, 1), n = from + (to - from) * (1 - (1 - u) ** 3); fillTo(n); const beat = Math.floor((10 * (n - from)) / (to - from)); if (beat > heard) { heard = beat; A.play('fill', beat); } $('dcar').classList.toggle('busy', u > 0 && u < 1);
    if (u < 1) { filling = requestAnimationFrame(go); return; } $('dcar').classList.add('pop'); setTimeout(() => $('dcar').classList.remove('pop'), 400); if (whole) setTimeout(unveil, 380);
  }; filling = requestAnimationFrame(go);
}
// A whole car: it spins in on the stage, under the confetti, with its price. It is for sale now, and stays for sale in the garage.
function unveil() {
  if (!gift?.won || state !== 'won' || $('done').hidden) return; const v = M.VEHICLES.find((q) => q.id === gift.id); gift.won = false; cancelAnimationFrame(filling); reveal = true; setCoins(save.shells); $('done').hidden = $('hud').hidden = true; $('unlock').hidden = false; snug($('utitle')); $('uname2').textContent = v.name; $('uname2').style.setProperty('--name', v.paint); $('uprice').textContent = money(v.price); $('ubuy').disabled = v.price > save.shells; $('ulater').disabled = false; document.body.classList.remove('playing');
  stage.show(v, true); confetti(1.2); A.play('unlock'); shownAt = performance.now(); $($('ubuy').disabled ? 'ulater' : 'ubuy').focus({ preventScroll: true });
}
const onward = () => { const n = level + 1, go = moved ? () => arrive(n) : () => start(n); Poki.adBreak(A.quiet, () => travel(n, go)); };
// Somewhere new: the road ahead opens up from a point, the view sweeps down it and settles on the car, and off they go.
let landed = 0;
function arrive(n) {
  moved = false;   wait(n); toRoad(); $('hud').hidden = true; state = 'arrive'; landed = 0; snap = true; const { place, lap, stop } = plan, fresh = lap === 1, first = (stop - 1) % W.TOUR === 0;
  const key = fresh ? 'newPlace' : first ? 'tourNew' : 'tour', name = country(place), [top, main] = rows(key, { n: lap }), paint = (s) => `<b class="back">${s}</b><b class="front">${s}</b>`; $('atop').innerHTML = paint(top); $('atop').hidden = !top; $('amain').innerHTML = paint(main); $('anew').setAttribute('aria-label', `${top} ${main}`.trim());
  slam(name, 'awelcome'); $('awelcome').setAttribute('aria-label', t(fresh ? 'welcome' : 'welcomeBack', { to: toCountry(place) })); for (const [id, s] of [['anew', main], ['aname', name]]) $(id).classList.toggle('tall', /\p{Lu}\p{M}/u.test(s.toLocaleUpperCase(document.documentElement.lang).normalize('NFD'))); /* capitals with accents reach higher */ $('aflag').innerHTML = flag(place.flag, true); $('arrive').hidden = false;
  A.play('unlock'); setTimeout(() => { if (state === 'arrive') confetti(1); }, 650); shownAt = performance.now(); $('ago').focus({ preventScroll: true });
}
// Lettering that lands one letter at a time. The outline is a layer of its own, so that no letter covers its neighbour.
function slam(text, at = 'ctitle') { const row = (c) => `<span class="${c}" aria-hidden="true">${[...text].map((q, i) => `<i style="--i:${i}">${q}</i>`).join('')}</span>`; $(at).setAttribute('aria-label', text); $(at).innerHTML = row('back') + row('front'); requestAnimationFrame(refit); }
// How far it got, in metres, and how far it had to get: the number counts up as the bar fills towards the finish flag.
function drawFar() {
  const { part, best: old, fresh } = reached, box = $('cfar'); $('cflag').innerHTML = flag(plan.place.flag); box.classList.toggle('free', endless); box.style.setProperty('--at', `${part}%`); box.classList.remove('go'); void box.offsetWidth; box.classList.add('go'); $('cnote').textContent = endless ? (fresh ? t('newBest') : t('best', { n: best })) : part >= 75 ? t('soClose') : fresh && old > 3 ? t('newBest') : '';
  const t0 = performance.now(), go = (now) => { const u = noMotion() ? 1 : T.MathUtils.clamp((now - t0 - 500) / 800, 0, 1); const e = 1 - (1 - u) ** 3; $('cpart').innerHTML = `${money(Math.round(reached.metres * e))}${endless ? ` ${t('m')}` : ` <small>/ ${money(plan.goal)} ${t('m')}</small>`}`; if (u < 1 && !$('card').hidden) requestAnimationFrame(go); }; go(t0);
}
function card(over) {
  $('card').hidden = false; $('card').dataset.kind = over ? 'busted' : 'paused'; $('cfar').hidden = !over; if (over) { slam(t('busted')); drawFar(); } else slam(t('paused')); $('cmain').innerHTML = `<span>${over ? '<svg class="ico" aria-hidden="true"><use href="#i-retry"/></svg>' + t('again') : '<svg class="ico" aria-hidden="true"><use href="#i-play"/></svg>' + t('resume')}</span>`;
  if (over) { A.siren(false); state = 'over'; store(); A.play('lose'); hush(); } shownAt = performance.now(); $('cmain').focus({ preventScroll: true });
}
const resume = () => { if (state === 'busted') setPaused(false); else Poki.adBreak(A.quiet, () => setPaused(false)); };
function setPaused(on) { if (['menu', 'over', 'won', 'arrive'].includes(state) || on === paused) return; paused = on; if (state === 'busted' && crash.siren) A.siren(!on); if (on) card(false); else $('card').hidden = true; }

// ---------- Simulation ----------
let STEP = 1 / 120; // about this long: each picture is made of whole steps that fill it exactly, so everything moves on evenly at any screen speed
const odds = (p) => Math.random() < p * STEP * 120, fade94 = () => 0.94 ** (STEP * 120);
// The car has weight. It turns in hard, rolls on its springs, runs a little wide as the new lane catches it, flicks its tail back and settles.
// Only the look of it: where the car counts as being is always run.x.
function sway() {
  const T0 = T.MathUtils.clamp(run.side * 0.021, -0.5, 0.5), roll = T.MathUtils.clamp(run.side * 0.012, -0.22, 0.22), b = body;
  b.yawV += ((T0 - car.yaw) * 1200 - b.yawV * 34) * STEP; car.yaw += b.yawV * STEP;
  b.rollV += ((roll - lean.roll) * 420 - b.rollV * 13) * STEP; lean.roll += b.rollV * STEP;
  const lost = b.side - run.side; if (Math.sign(lost) === Math.sign(b.side) && Math.abs(run.side) < Math.abs(b.side)) b.outV += lost * 0.17; b.side = run.side;
  b.outV -= (b.out * 210 + b.outV * 15) * STEP; b.out = T.MathUtils.clamp(b.out + b.outV * STEP, -0.45, 0.45);
}
function tick() {
  clock += STEP; if (flying.length) tumble();
  if (state === 'drive') {
    const was = car.speed, ev = R.step(run, STEP); if (endless) roll(); car.x = run.x; car.s = run.D; car.speed = R.speedOf(run); if (run.time < 0.75 && odds(0.22)) emit(1, { x: car.x + (Math.random() < 0.5 ? -0.75 : 0.75), y: 0.25, z: -car.s + 1.35, out: 0.8, up: 0.9, g: 0, life: 0.8, size: 0.3, grow: true, vz: 2.4, color: '#ffffff' }); if (run.got + run.extra > haul0) pickUp(); thrills(); thud = Math.max(0, thud - STEP * 4.5); sway();
    lean.pitch += (T.MathUtils.clamp((car.speed - was) / STEP * 0.0035, -0.07, 0.07) - lean.pitch) * STEP * 9; const air = run.air ? (run.D - run.air.from) / (run.air.to - run.air.from) : -1, nose = air >= 0 ? 0.2 - 0.36 * air : run.y > 0 ? 0.18 : 0; lean.nose += (nose - lean.nose) * STEP * 22; hero.scale.y = 1 - 0.16 * Math.sin(Math.min(1, thud) * Math.PI);
    if (run.rush > 0.2 && odds(0.35)) emit(1, { x: car.x + (Math.random() - 0.5) * 1.8, y: 0.6, z: -car.s + 2, out: 0.3, up: 0.3, g: 0, life: 0.35, size: 0.16, color: ['#8feaff'], vz: 6 }); hero.position.set(car.x + body.out, run.y, -car.s); const reel = knock * Math.sin((1 - knock) * 15); hero.rotation.set(lean.pitch + lean.nose, -car.yaw - reel * 0.38, lean.roll + reel * 0.12); knock = Math.max(0, knock - STEP * 1.5);
    if (run.damage) { if (odds(0.3)) emit(1, { x: car.x + (Math.random() - 0.5) * 0.8, y: 1.1 + run.y, z: -car.s - 1, out: 0.5, up: 2.2, g: 0, life: 1, size: 0.42, grow: true, color: ['#4a4f66', '#6a7088'] }); if (odds(0.12)) sparks(car.x + 0.6, car.s - 1.9, 2); } // hurt: it smokes, and drags its bumper
    if (run.y) tread[0] = tread[1] = null; else marks(); if (ev) happen(ev);
  } else if (state === 'busted') { if (crash) busted(); }
  else if (state === 'won') { if (!reveal) getaway();
  } else return;
  if (state === 'drive' || state === 'won') { if (state === 'drive') camS = car.s; if (Math.floor(camS / SECTION) !== section) { section = Math.floor(camS / SECTION); lay(); } if (state === 'drive') chase(STEP); }
}

// Each lane change squeals: short marks from the back tyres and a wisp of smoke.
function marks() {
  const pull = Math.abs(run.side), on = pull > 9, fx = Math.sin(car.yaw), fs = Math.cos(car.yaw);
  [-0.78, 0.78].forEach((w, i) => {
    const x = car.x - fx * 1.15 + fs * w, s = car.s - fs * 1.15 - fx * w, p = tread[i]; if (!on) { tread[i] = null; return; } if (!p) { tread[i] = [x, s]; return; }
    const d = Math.hypot(x - p[0], s - p[1]); if (d < 0.14) return;
    dummy.position.set((x + p[0]) / 2, 0.075, -(s + p[1]) / 2); dummy.rotation.set(0, -Math.atan2(x - p[0], s - p[1]), 0); dummy.scale.set(0.24, 1, d); dummy.updateMatrix(); skids.setMatrixAt(skidAt, dummy.matrix); skids.instanceMatrix.addUpdateRange(skidAt * 16, 16); skidAt = (skidAt + 1) % SKIDS; skids.instanceMatrix.needsUpdate = true; tread[i] = [x, s];
    if (Math.random() < 0.3) emit(1, { x, y: 0.3, z: -s, out: 1.1, up: 1, g: 0, life: 0.6, size: 0.24, grow: true, vz: -car.speed * 0.3, spread: 0.2, color: '#ffffff' });
  });
}


// Where the driving view is seen from is in view.js.
const HALF = T.MathUtils.degToRad(FOV / 2);
const lockAt = new T.Vector3(), eye = new T.Vector3(), look = new T.Vector3(), wantEye = new T.Vector3(), wantLook = new T.Vector3(), wasEye = new T.Vector3(), wasLook = new T.Vector3(); let shaken = 0; let snap = true, glide = 0, road = true; // glide: 1 just after Start, while the view eases out
// A touch of sky colour far off, more of it in haze and rain.
const haze = (d) => { scene.fog.near = d * 1.05; scene.fog.far = d * (1.2 + 1.1 * theme.far ** 4); };
// The garage: how much of the screen's height the car may take, and how far above the middle it stands. Above it are the coins, below it a button and the row of cards.
// The home screen: the car stands midway between the flags and the buttons, whatever its shape. When the flags run down the side, the top of the screen takes their place.
function gap() {
  const go = $('go').getBoundingClientRect(), f = $('route').getBoundingClientRect(), side = f.height > f.width, pad = innerHeight < 541 ? 7 : 14, top = (side ? 6 : f.bottom + 25) + pad, end = go.top - 12 - pad; // room for the count under the flag and the lock over the button
  return go.height ? { h: Math.max(60, end - top) / innerHeight, mid: 0.5 - (top + end) / 2 / innerHeight } : { h: 0.4, mid: 0.08 };
}
// The new car screen: all the room between the banner and the car's name is the car's. Measured without the little hops those make as they appear.
function show() { const e = $('unlock'), b = $('utitle'), pad = innerHeight < 541 ? 10 : 20, down = (q) => { let y = 0; for (; q && q !== e; q = q.offsetParent) y += q.offsetTop; return y; }, top = down(b) + b.offsetHeight + 8 + pad, end = down($('uname2')) - pad; return { h: Math.max(60, end - top) / innerHeight, mid: 0.5 - (top + end) / 2 / innerHeight }; }
function room() { const tall = innerWidth < innerHeight, small = innerHeight < 541, top = tall ? $('purse').getBoundingClientRect().bottom + 8 : small ? 8 : 26, end = $('cars').getBoundingClientRect().top - (small ? 48 : 92); return { h: Math.max(60, end - top) / innerHeight, mid: 0.5 - (top + end) / 2 / innerHeight }; }
function view(dt) {
  const a = cam.aspect, tall = a < 1;
  if (!onRoad()) {
    // The toy on its coloured stage, sized to leave room for what each screen shows around it.
    const at = reveal ? 'unlock' : ui.screen(); stage.update(dt, calm, at); const small = innerHeight < 521 && !tall, w = tall ? (at === 'upgrades' ? 0.74 : at === 'garage' ? 0.86 : 1.08) : at === 'upgrades' ? (small ? 0.35 : 0.42) : 0.62, h = tall ? 0.34 : at === 'garage' ? (small ? 0.42 : 0.47) : 0.52, up = stage.high(), garage = at === 'garage' ? room() : null, lens = 2 * Math.tan(HALF), g = at === 'home' ? gap() : at === 'unlock' ? show() : null, home = g && stage.frame(g.h, g.mid, 5.1 / (w * a) / lens, lens);
    const d = home ? home.d : Math.max(5.1 / (w * a), garage ? (up + 0.95) / garage.h : (up + 1.3) / h) / lens, full = lens * d, shift = tall ? (at === 'upgrades' ? -0.24 : -0.08) : at === 'garage' ? -0.05 : -0.03; wantLook.set(0, home ? home.y : garage ? up / 2 - 0.12 - garage.mid * full : up * 0.42 + shift * full, 0); wantEye.set(0, wantLook.y + d * 0.24, d * 0.97);
  } else {
    const t = T.MathUtils.degToRad(tall ? TILT.tall : TILT.wide), o = T.MathUtils.degToRad(tall ? TURN.tall : TURN.wide), high = highOf(a), d = high / (2 * Math.tan(HALF)), bust = crash && (state === 'busted' || state === 'over'), up = state === 'drive' ? run.y : 0, q = bust ? d * 0.7 : d * (1 - 0.045 * up + (state === 'drive' ? 0.06 * run.rush : 0)) * zoom; // closer over a jump, wider on a boost
    const pull = calm || state !== 'drive' ? 1 : T.MathUtils.clamp(1 + T.MathUtils.clamp((car.speed / plan.v - 0.95) * 0.35, 0, PULL.far - 1) - 0.09 * breath - 0.04 * run.sprint, tall ? 1 : PULL.near, PULL.far); zoom += (pull - zoom) * (1 - Math.exp(-dt * 2.5)); // wider with speed, tighter with the police on the bumper, and never too tight to see what is coming
    const x = bust ? crash.x * 0.4 : (tall ? TALL : VIEW).x, z = bust ? 1 - crash.s : -(camS + high * (tall ? TALL : VIEW).ahead); let far = 0; if (state === 'arrive') { landed += dt; far = calm ? 0 : (1 - Math.min(1, landed / 3.2)) ** 3; snap = true; } // the first look at a new country: from further down the road and further round, back to the car
    const zf = z - far * 62, of = o + far * 0.42, qf = q * (1 + far * 0.22); wantLook.set(x, up * 0.5, zf); wantEye.set(x + qf * Math.cos(t) * Math.sin(of), up * 0.5 + qf * Math.sin(t), zf + qf * Math.cos(t) * Math.cos(of)); haze(d);
  }
  if (road !== onRoad()) { road = !road; snap = true; }
  const e = dt * (!onRoad() ? 14 : state === 'busted' || state === 'over' ? 3 : 9 + 20 - 26.2 * glide); glide = Math.max(0, glide - dt / 1.1); for (const [at, was, want] of [[eye, wasEye, wantEye], [look, wasLook, wantLook]]) { if (snap) at.copy(want); else for (const k of ['x', 'y', 'z']) at[k] = chaseTo(at[k], was[k], want[k], e); was.copy(want); } snap = false; cam.position.copy(eye); cam.lookAt(look);
  if (!onRoad() && !$('garage').hidden) { // what buys or drives the car stands right under it, and the dark shape stands where the car would
    cam.updateMatrixWorld(); const y = (p) => ((1 - p.project(cam).y) / 2) * innerHeight, top = y(lockAt.set(0, stage.high(), -0.6)), foot = y(lockAt.set(0, 0, 1.75)); $('hold').style.translate = `${innerWidth / 2}px ${foot}px`; $('garage').style.setProperty('--car', `${foot - top}px`); $('garage').style.setProperty('--mid', `${(0.5 - room().mid) * innerHeight}px`);
  }
  if (shake > 0) { shake -= dt; if (!calm) { shaken += dt; cam.position.x += shake * 0.4 * (0.6 * Math.sin(shaken * 61) + 0.4 * Math.sin(shaken * 97)); cam.position.y += shake * 0.4 * (0.6 * Math.sin(shaken * 71 + 1) + 0.4 * Math.sin(shaken * 89)); /* a quick wobble, not a random jump every picture */ } }
  const f = Math.round(look.z / 2) * 2, d = theme.dir; sun.target.position.set(0, 0, f); sun.position.set(d[0], d[1], d[2] + f);
  if (onRoad()) { const b = lit.fit(cam, d, f, `${state === 'arrive'} ${a} ${d}`); if (b) { [sun.shadow.camera.left, sun.shadow.camera.right, sun.shadow.camera.bottom, sun.shadow.camera.top] = b; sun.shadow.camera.updateProjectionMatrix(); } }
}

const NONE = new T.Matrix4().makeScale(0, 0, 0);
function animate(dt) {
  M.wind.value += dt; weather.update(dt, look.x, look.z, renderer.domElement.height / 900); flow(M.wind.value); if (run && onRoad()) { drawTraffic(); drawThrills(dt); drawMeter(); for (const e of run.list) if (e.jolt) e.jolt *= Math.exp(-dt * 5); }
  if (run) { pressure(dt); A.build(state === 'drive' ? Math.max(endless ? 0.8 * Math.min(1, run.D / 4000) : 0.65 * run.D / plan.goal, run.sprint) : state === 'won' ? 1 : 0); }
  if (shoutFor > 0) shoutFor -= dt;
  let nb = 0, np = 0; for (let i = 0; i < BITS; i++) {
    const p = parts[i]; if (!(p.life > 0)) continue; { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.g && p.y < 0.1 && p.vy < 0 && Math.abs(p.x) < 9 && p.y > -0.6) p.vy *= -0.35; }
    const q = p.life / p.full; if (q <= 0) continue; dummy.position.set(p.x, p.y, p.z);
    if (!p.grow) { dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(p.size * Math.min(1, q * 2)); dummy.updateMatrix(); bits.setMatrixAt(nb, dummy.matrix); bits.setColorAt(nb++, p.dye); continue; }
    dummy.quaternion.copy(cam.quaternion); dummy.rotateZ((i % 7 - 3) * 0.16); dummy.scale.setScalar(p.size * (2.2 + 4.4 * (1 - q * q))); dummy.updateMatrix(); puffs.setMatrixAt(np, dummy.matrix); puffs.setColorAt(np, p.dye); fade.setX(np++, Math.min(1, (1 - q) * 9) * Math.min(1, q * 1.7) * 0.72);
  }
  if (!nb) bits.setMatrixAt(0, NONE); if (!np) puffs.setMatrixAt(0, NONE); bits.count = Math.max(1, nb); puffs.count = Math.max(1, np); // one that cannot be seen keeps everything ready
  bits.instanceMatrix.needsUpdate = bits.instanceColor.needsUpdate = puffs.instanceMatrix.needsUpdate = puffs.instanceColor.needsUpdate = fade.needsUpdate = true;
  if (theme.night && hero) { beam.position.set(hero.position.x, 2.4, hero.position.z); const y = hero.rotation.y; beam.target.position.set(hero.position.x - Math.sin(y) * 9, 0, hero.position.z - Math.cos(y) * 9); }
  flashers(dt); const live = roaring(); if (state !== 'busted') A.siren(false); A.motor(live ? car.speed * (state === 'drive' ? 1 + 1.8 * Math.max(-0.08, car.speed / plan.v - 1) * Math.min(1, run.time / 3) : 1) : 0, state === 'drive' ? Math.min(0.55, Math.abs(run.side) / 45) : 0);
}

let spin = 0, heat = 0;
function flashers(dt) {
  const list = cop ? [cop] : crash ? crash.cops.filter((p) => p.model.visible) : [], one = list[0]; spin += calm ? 0 : dt * 1.7; const swing = calm ? 0.5 : (Math.sin(spin * 6.283) + 1) / 2, sharp = [swing ** 1.6, (1 - swing) ** 1.6];
  if (cop) cop.model.userData.flash(calm || swing > 0.5); const gap = cop && run ? run.gap : 99;
  M.lampLight.on = !crash; if (crash) heat = 0; // once it is over, no red and blue wash over the scene
  const strong = (one && !crash ? 1 : 0) * (0.45 + 0.55 * theme.night); blues.forEach((b, i) => { b.intensity = 135 * strong * (phone ? 1 : sharp[i]); if (phone) b.color.setRGB(0, 0, 0).add(tint.copy(wash[0]).multiplyScalar(sharp[0])).add(tint.copy(wash[1]).multiplyScalar(sharp[1])); if (one) b.position.set(one.model.position.x + (phone ? 0 : i ? 0.7 : -0.7), 2.3, one.model.position.z); });
  sheen.forEach((m, i) => { m.visible = !!one && plan.place.id === 'miami'; if (one) { m.position.set(-30.5 + Math.sin(M.wind.value * 1.3 + i) * 0.6, 0.09, -camS - 8 + T.MathUtils.clamp((one.model.position.z + camS) * 0.4, -6, 5) + (i ? 2 : -2)); m.rotation.y = -0.68; m.scale.z = 13 * (1 + 0.12 * Math.sin(M.wind.value * 5 + i * 2)); m.material.opacity = strong * sharp[i]; } });
  // How close they are: heard in the siren, and seen as a glow creeping in from the corner they are coming from.
  const chased = cop && state === 'drive', want = chased ? T.MathUtils.clamp(1 - (gap - R.TUNING.gap.caught) / 11, 0, 1) : 0; heat += (want - heat) * (1 - Math.exp(-dt * 5));
  $('heat').style.opacity = (heat * 0.9).toFixed(3); $('heat').firstElementChild.style.opacity = sharp[0].toFixed(2); $('heat').lastElementChild.style.opacity = sharp[1].toFixed(2);
  A.chase(cop && roaring() ? T.MathUtils.clamp(1.1 - gap / 34, 0.03, 1) : 0, state === 'won' ? 0.92 : 1.02);
}

let slowmo = 0, tempo = 1; // tempo: how fast time runs. It eases into slow motion and out again
const steady = makeSteady();
// What the music should be doing right now.
const waiting = () => !!guided?.lesson && !guided.lesson.done; // the game is slowed down until the player taps
const mood = () => (paused ? 'paused' : state === 'drive' ? (waiting() ? 'learn' : 'chase') : state === 'busted' || state === 'over' ? 'bust' : state === 'won' || state === 'arrive' ? 'won' : 'menu');
function frame(real) { A.mood(mood()); if (!paused) tempo += ((slowmo > 0 && state === 'won' ? 0.32 : slowmo > 0 && state === 'drive' ? 0.5 : 1) - tempo) * (1 - Math.exp(-real * 14)); const dt = paused ? real : real * ((guided || tutor) && state === 'drive' ? Math.min(tempo, slowed(real)) : tempo); if (!paused) slowmo = Math.max(0, slowmo - real); Poki.playing(!paused && state === 'drive'); if (!paused) { const n = dt > 1e-5 ? Math.max(1, Math.round(dt * 120)) : 0; if (n) STEP = dt / n; for (let i = 0; i < n; i++) tick(); animate(dt); } else { A.motor(0, 0); A.chase(0); } view(dt); drawPointer(); drawPath(real); inkRender(renderer, onRoad() ? scene : stage.scene, cam); }

let then = performance.now();
let screen0 = 0, looks, pace;
function newScreen() { if (screen0 === (devicePixelRatio || 1)) return; screen0 = devicePixelRatio || 1; looks = looksFor(screen0, matchMedia('(pointer: coarse)').matches); pace = makePace(looks.length); smoothing(looks[0][1]); }
function loop(now) {
  // Slower machines trade a little sharpness for speed: the rules are in pace.js.
  if (state !== 'drive' || paused || moving || document.hidden || clock < 1) pace.rest(); else if (pace.feel(now - then)) { const [dots, edges] = looks[pace.at]; smoothing(edges); renderer.setPixelRatio(dots); }
  frame(Math.min(0.1, steady(now - then) / 1000)); then = now; requestAnimationFrame(loop); }

// ---------- Input ----------
// One control: tap anywhere, or any driving key, to go to the other lane.
// Every tap is felt at once: a chirp, a kick of the tail, and smoke off the outside tyre.
function bite() {
  if (run.over || run.y) return; const d = run.lane ? 1 : -1; A.play('turn', taps % 3); body.yawV += d * 3.2; body.rollV += d * 1.1;
  emit(3, { x: car.x - d * 0.8, y: 0.3, z: -car.s + 1.3, out: 1.3, up: 1, g: 0, life: 0.5, size: 0.26, grow: true, vz: -car.speed * 0.25, spread: 0.3, color: '#ffffff' });
}
function press() { A.unlock(); if (paused || state !== 'drive') return; R.tap(run); taps++; bite(); }
$('view').addEventListener('pointerdown', (e) => { if (state === 'menu') return; e.preventDefault(); press(); });
document.addEventListener('contextmenu', (e) => { if (state !== 'menu') e.preventDefault(); });
const SIDE = { ArrowLeft: 0, KeyA: 0, ArrowRight: 1, KeyD: 1 }; // left means left: already there, nothing happens. Every other key simply switches
const DRIVE = /^(Arrow|Space$|Enter$|Key[WASD]$)/;
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown'].includes(e.code) || e.code === 'Space' && !e.target.closest?.('button')) e.preventDefault(); if (Poki.busy()) { e.preventDefault(); return; } // the game sits inside a page that scrolls
  if (moving) { e.preventDefault(); return; } if (state === 'won' && $('done').hidden && $('unlock').hidden) { e.preventDefault(); return; }
  if (!['menu', 'over', 'won', 'arrive'].includes(state) && !paused && DRIVE.test(e.code)) { e.preventDefault(); if (!e.repeat && (waiting() || run.lane !== SIDE[e.code])) press(); return; } if (e.repeat) return;
  if (state === 'menu') { if (ui.key(e.code)) e.preventDefault(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (paused) resume(); else setPaused(true); } if (e.code === 'KeyM') mute();
});
addEventListener('blur', () => setPaused(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });

function mute() { save.muted = !save.muted; store(); A.setMuted(save.muted); if (state === 'menu') ui.refresh(); }
const on = (id, fn) => $(id).addEventListener('click', () => { if (Poki.busy() || moving) return; A.unlock(); A.play('click'); fn(); });
// The wheel never scrolls the page around the game; it moves our own lists instead.
addEventListener('wheel', (e) => { e.preventDefault(); const strip = document.querySelector('#menu > section:not([hidden]) .strip'); if (strip) strip.scrollLeft += e.deltaY + e.deltaX; const s = e.target.closest?.('.sheet'), r = s?.querySelector('.roll') || s; if (r) r.scrollTop += e.deltaY; }, { passive: false });
on('pause', () => setPaused(true));
// A card that has only just appeared ignores presses meant for the car.
const early = () => performance.now() - shownAt < 350;
on('cmain', () => { if (early() && !paused) return; $('cmain').blur(); if (paused) resume(); else Poki.adBreak(A.quiet, () => begin(level)); }); on('cback', () => { if (paused || !early()) leave(); });
on('ago', () => { if (early() || state !== 'arrive') return; $('ago').blur(); start(level); });
on('dnext', () => { if (early()) return; $('dnext').blur(); if (gift?.won) unveil(); else onward(); }); on('ulater', () => { if (early()) return; $('ulater').blur(); onward(); }); on('ubuy', () => { if (early() || !buy(save, gift.id)) return; save.ride = gift.id; store(); setCoins(save.shells); $('ubuy').blur(); $('ubuy').disabled = $('ulater').disabled = true; A.play('win'); confetti(1); setTimeout(onward, 1100); }); on('dback', () => { if (!early()) leave(); }); on('dagain', () => { if (early()) return; $('dagain').blur(); Poki.adBreak(A.quiet, () => begin(level)); });
const leave = () => { paused = false; if (level === save.level) showMenu(); else travel(save.level, showMenu); };

function resize() { newScreen(); renderer.setPixelRatio(looks[pace.at][0]); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); snap = true; }
Poki.init(); rollers(); addEventListener('resize', resize); addEventListener('resize', refit); A.setMuted(save.muted); A.setMusic(save.music); resize();
Promise.all([bring(save.level), ...['900 92px "Overpass"', `italic 900 92px ${getComputedStyle(document.body).fontFamily}`, `italic 700 20px ${getComputedStyle(document.body).fontFamily}`].map((f) => document.fonts.load(f, letters().replace(/\s/g, '')).catch(() => {}))]).then(opening);
// The menu comes first: only what it shows is waited for. The road and the pictures of the cars are made ready behind it.
async function opening() {
  loaded(80);
  showMenu(); stage.update(0, calm, 'home'); const home = warmUp(renderer, stage.scene, cam); warmUp(renderer, scene, cam).then(() => { warm = true; if (state === 'menu') { prime(); resize(); } arrived(); }); await home; loaded(96); if (!sideBySide) await roadReady;
  $('veil').classList.remove('on'); requestAnimationFrame((t) => { then = t; loop(t); loaded(100); setTimeout(() => { Poki.finishedLoading(); $('boot').classList.add('gone'); setTimeout(() => $('boot').remove(), 400); A.prepare(); }, 60); });
  bring(save.level + 1); await roadReady; const more = () => { if (state === 'menu' && !document.hidden && !moving) { if (photos(6)) return ui.faces(album); } setTimeout(more, 60); }; setTimeout(more, 700);
}

if (import.meta.env.DEV) window.__drive = { get pace() { return pace; }, get looks() { return looks; }, TURN, TILT, VIEW, cam, R, W, M, T, travel, ui, scene, renderer, tick, frame, begin, start, press, save, setSnap: () => { snap = true; }, get run() { return run; }, get cop() { return cop; }, get crash() { return crash; }, C, get flying() { return flying; }, info: () => ({ state, level, plan, paused, camS, car, heat, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, textures: renderer.info.memory.textures, kids: scene.children.length }) };
