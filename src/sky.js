// Light and weather. A look is a time of day plus weather; each country can nudge the colours.
import * as T from 'three';

const TIMES = {
  day: { sky: '#a5cfe6', sun: '#fff2dc', sunI: 3, fill: '#d3e4f0', shade: '#8d86a8', amb: 1.55, dir: [-11, 27, 15], night: 0 },
  sunset: { sky: '#eab48c', sun: '#ffd09a', sunI: 3.3, fill: '#efd6e6', shade: '#a583b4', amb: 1.95, dir: [-19, 20, 12], night: 0.35 },
  night: { sky: '#2c3f68', sun: '#d3d8f2', sunI: 1.9, fill: '#a9b9e4', shade: '#7672a6', amb: 2.3, dir: [-11, 26, 14], night: 1 },
};
const blend = (a, b, t) => `#${new T.Color(a).lerp(new T.Color(b), t).getHexString()}`;
export function themeOf({ time, weather }, tint = {}) {
  const t = { ...TIMES[time], time, weather, lit: time === 'night', far: 1, wet: weather === 'rain' }; t.sky = tint[time] || t.sky; if (t.lit) t.sky = blend(t.sky, '#5870a8', 0.35);
  const dim = time === 'night' ? '#334264' : time === 'sunset' ? '#b79c93' : '#a9b3ba';
  if (weather === 'rain') Object.assign(t, { sky: blend(t.sky, dim, 0.75), sun: blend(t.sun, '#cfd8e0', 0.6), sunI: t.sunI * 0.42, amb: t.amb * 1.3, far: 0.88 });
  if (weather === 'snow') Object.assign(t, { sky: blend(t.sky, time === 'night' ? '#46577c' : '#dbe4ea', 0.6), sunI: t.sunI * 0.7, amb: t.amb * 1.1, far: 0.92 });
  if (weather === 'haze') Object.assign(t, { sky: blend(t.sky, tint.haze || '#d3d3cb', 0.6), sunI: t.sunI * 0.8, amb: t.amb * 1.1, far: 0.84 });
  return t;
}

// What shiny things reflect: a plain sky with a bright patch where the sun is.
export function reflections(renderer, th) {
  const s = new T.Scene(), g = new T.SphereGeometry(10, 24, 16), p = g.attributes.position, c = [], sky = new T.Color(th.sky), low = new T.Color(th.shade).multiplyScalar(0.6), top = sky.clone().lerp(new T.Color('#ffffff'), th.night === 1 ? 0.05 : 0.35), q = new T.Color(), sun = new T.Vector3(...th.dir).normalize(), v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); q.copy(v.y > 0 ? top : low).lerp(sky, 1 - Math.min(1, Math.abs(v.y) * 2.2)); const d = Math.max(0, v.dot(sun)) ** 24; q.lerp(new T.Color(th.sun).multiplyScalar(1 + th.sunI), d * 0.8); q.toArray(c, i * 3); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }); s.add(new T.Mesh(g, m));
  const pm = new T.PMREMGenerator(renderer), out = pm.fromScene(s, 0.04); pm.dispose(); g.dispose(); m.dispose(); return out;
}

// Rain and snow fall in a box that follows the view; the movement is worked out on the graphics card.
export function makeWeather() {
  const N = 900, box = new T.Vector3(56, 26, 70), clock = { value: 0 }, at = { value: new T.Vector3() };
  const make = (rain) => {
    const pos = [], end = []; for (let i = 0; i < N; i++) { const p = [Math.random() * box.x, Math.random() * box.y, Math.random() * box.z]; for (const e of rain ? [0, 1] : [0]) { pos.push(...p); end.push(e); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('end', new T.Float32BufferAttribute(end, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: clock, at, box: { value: box }, px: { value: 1 } },
      vertexShader: `attribute float end; uniform float t, px; uniform vec3 at, box; void main(){ vec3 p = position; p.y -= t * ${rain ? '34.' : '3.2'}; ${rain ? 'p.x += t * 3.;' : 'p.x += sin(t * .7 + position.z) * 1.4; p.z += cos(t * .5 + position.x) * 1.1;'} p = mod(p - at, box) + at; p.x -= box.x * .5; p.z -= box.z * .5; p.y = mod(position.y - t * ${rain ? '34.' : '3.2'}, box.y); ${rain ? 'p.y += end * 1.1; p.x -= end * .1;' : ''} gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); ${rain ? '' : 'gl_PointSize = px * (70. + 50. * fract(position.x * 7.)) / gl_Position.w;'} }`,
      fragmentShader: rain ? 'void main(){ gl_FragColor = vec4(.82, .88, .95, .3); }' : 'void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., 1., 1., .85 * smoothstep(.5, .2, d)); }' });
    const o = rain ? new T.LineSegments(g, m) : new T.Points(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; return o;
  };
  const rain = make(true), snow = make(false), group = new T.Group(); group.add(rain, snow);
  return { group, set(kind) { rain.visible = kind === 'rain'; snow.visible = kind === 'snow'; }, update(dt, x, z, px) { clock.value += dt; at.value.set(x, 0, z); snow.material.uniforms.px.value = px; } };
}
