// A picture of a destination, drawn with the game's own models: its street, its landmark and its sky.
import * as T from 'three';
import { Kit, paint, vehicle, VEHICLES } from './models.js';
import { buildSection, disposeSection } from './scenery.js';
import { inkRender } from './ink.js';
import { themeOf, reflections } from './sky.js';

const drawn = new Map();
export function postcard(renderer, plan, place, ride = 'pip', w = 900, h = 420) {
  const key = `${plan.place.id} ${plan.time} ${plan.weather} ${ride}`; if (drawn.has(key)) return drawn.get(key);
  const th = themeOf(plan, place.sky), scene = new T.Scene(), cam = new T.PerspectiveCamera(36, w / h, 1, 420), sky = new T.Color(th.sky), up = sky.clone().lerp(new T.Color(th.night === 1 ? '#05070f' : '#4f94c8'), th.weather === 'clear' ? 0.5 : 0.15);
  scene.background = paint(8, 256, (g) => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, `#${up.getHexString()}`); q.addColorStop(0.62, `#${sky.getHexString()}`); g.fillStyle = q; g.fillRect(0, 0, 8, 256); });
  scene.fog = new T.Fog(sky, 70, 260); const env = reflections(renderer, th); scene.environment = env.texture; scene.environmentIntensity = 0.55;
  const sun = new T.DirectionalLight(th.sun, th.sunI), hemi = new T.HemisphereLight(th.fill, th.shade, th.amb); sun.position.set(-26, 26, 14); sun.target.position.set(0, 0, -22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.06; Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 55, bottom: -55, near: 1, far: 120 }); scene.add(sun, sun.target, hemi);
  const parts = [0, 1, 2].map((i) => buildSection(i, place, th, plan.seed)); scene.add(...parts); const k = new Kit(); place.landmark(k); const mark = k.build(); mark.position.set(0, 0, -122); mark.traverse((o) => { o.castShadow = false; }); parts.push(mark); scene.add(mark);
  const v = VEHICLES.find((q) => q.id === ride) || VEHICLES[0], hero = vehicle(v.id, v.paint); hero.position.set(1.5, 0, -15); hero.rotation.y = -0.12; scene.add(hero);
  cam.position.set(-1.4, 4.4, 5); cam.lookAt(0.6, 7.6, -46);
  const size = renderer.getSize(new T.Vector2()), ratio = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false); inkRender(renderer, scene, cam, 1); const url = renderer.domElement.toDataURL('image/jpeg', 0.85);
  renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false); parts.forEach(disposeSection); scene.background.dispose(); env.dispose(); sun.shadow.map?.dispose(); if (drawn.size > 6) drawn.delete(drawn.keys().next().value); drawn.set(key, url); return url;
}
