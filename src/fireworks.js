// Fireworks behind the words of a win: shells climb, burst in time with the stars, and fall in glowing trails.
export const SHOW = { rise: 0.42, more: 1.5, until: 14, most: 900 }; // rise: seconds from launch to burst; more: about how often another goes up afterwards; until: when the show ends
const INKS = [['#ffd23f', '#fff6c8'], ['#ff5fa2', '#ffd6e8'], ['#4fd8ff', '#e2faff'], ['#7dff8a', '#efffe8'], ['#ff8a3c', '#ffe9b0'], ['#c79bff', '#ffffff']];
const calm = matchMedia('(prefers-reduced-motion: reduce)'), any = (a, b) => a + Math.random() * (b - a);
let canvas, g, r = 1, shells = [], sparks = [], glows = [], going = 0, then = 0, clock = 0, plan = null, last = -1;

// How far out each spark flies, for every kind of burst, as [angle, reach].
const SHAPES = {
  ball: (n) => Array.from({ length: n }, () => [any(0, 6.28), Math.sqrt(any(0.05, 1))]),
  ring: (n) => Array.from({ length: n }, (_, i) => (i % 3 ? [(i / n) * 6.28, 1] : [any(0, 6.28), any(0.1, 0.45)])),
  star: (n) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 10, k = Math.floor(a), u = a - k, p = k % 2 ? 0.45 : 1, q = k % 2 ? 1 : 0.45, a0 = k * 0.6283 - 1.5708, a1 = a0 + 0.6283, x = Math.cos(a0) * p * (1 - u) + Math.cos(a1) * q * u, y = Math.sin(a0) * p * (1 - u) + Math.sin(a1) * q * u; return [Math.atan2(y, x), Math.hypot(x, y)]; }),
  willow: (n) => Array.from({ length: n }, () => [any(0, 6.28), any(0.45, 0.9)]),
};
function launch({ x, y, big = 1, kind }) {
  let ink; do ink = Math.floor(Math.random() * INKS.length); while (ink === last); last = ink; kind ||= ['ball', 'ring', 'ball', 'star', 'willow'][Math.floor(Math.random() * 5)];
  shells.push({ t: 0, x0: innerWidth * (x + (0.5 - x) * 0.25), x: innerWidth * x, y: innerHeight * y, big, kind, ink: INKS[kind === 'willow' ? 0 : ink] }); plan?.sound('launch', shells.length);
}
function burst(s) {
  const size = Math.min(innerWidth, innerHeight * 1.2) * 0.38 * s.big, n = Math.min(SHOW.most - sparks.length, Math.round((s.kind === 'star' ? 80 : 96) * Math.sqrt(s.big))); if (n > 0) for (const [a, reach] of SHAPES[s.kind](n)) { const v = size * reach * 3.1; sparks.push({ t: 0, x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: s.kind === 'willow' ? any(1.7, 2.4) : any(1.05, 1.6), drop: s.kind === 'willow' ? 190 : 110, ink: s.ink[Math.random() < 0.72 ? 0 : 1], w: any(3.6, 6) * Math.max(0.75, Math.min(1.2, innerHeight / 760)), wink: any(18, 34) }); }
  glows.push({ t: 0, x: s.x, y: s.y, size: size * 0.95, ink: s.ink[0] }); plan?.sound('burst', s.big);
}
function draw(now) {
  const dt = Math.min(0.04, (now - then) / 1000); then = now; clock += dt; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  if (plan && !plan.on()) return stop(); while (plan?.queue.length && plan.queue[0].at <= clock) launch(plan.queue.shift());
  if (plan && !plan.queue.length && clock < SHOW.until) { const side = (plan.side = -plan.side); plan.queue.push({ at: clock + any(0.7, 1.3) * SHOW.more, x: 0.5 + side * any(0.2, 0.4), y: any(0.14, 0.42), big: any(0.65, 1) }); }
  shells = shells.filter((s) => { s.t += dt; const k = Math.min(1, s.t / SHOW.rise), at = (u) => { const e = 1 - (1 - u) ** 2; return [s.x0 + (s.x - s.x0) * e, innerHeight + 10 + (s.y - innerHeight - 10) * e]; }, [x, y] = at(k), [px, py] = at(Math.max(0, k - 0.16)); g.globalAlpha = 0.95; g.strokeStyle = s.ink[1]; g.lineWidth = 6; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); if (k < 1) return true; burst(s); return false; });
  glows = glows.filter((q) => { q.t += dt; const k = q.t / 0.45; if (k >= 1) return false; const R = q.size * (0.35 + 0.65 * k), f = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R); f.addColorStop(0, '#ffffff'); f.addColorStop(0.25, q.ink); f.addColorStop(1, q.ink + '00'); g.globalAlpha = (1 - k) * 0.75; g.fillStyle = f; g.fillRect(q.x - R, q.y - R, R * 2, R * 2); return true; });
  const drag = Math.exp(-3.1 * dt); let n = 0;
  for (const p of sparks) { p.t += dt; const k = p.t / p.life; if (k >= 1) continue; sparks[n++] = p; p.vx *= drag; p.vy = p.vy * drag + p.drop * dt; p.x += p.vx * dt; p.y += p.vy * dt; const tail = 0.12; g.globalAlpha = (k < 0.55 ? 1 : (1 - k) / 0.45) * (k > 0.5 ? 0.65 + 0.35 * Math.sin(p.t * p.wink) : 1); g.strokeStyle = p.ink; g.lineWidth = p.w * (1 - 0.5 * k); g.beginPath(); g.moveTo(p.x - p.vx * tail, p.y - p.vy * tail); g.lineTo(p.x, p.y); g.stroke(); if (k < 0.7) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(p.x, p.y, p.w * 0.42, 0, 6.3); g.fill(); } }
  sparks.length = n; if (n || shells.length || glows.length || plan?.queue.length) going = requestAnimationFrame(draw); else stop();
}
export function stop() { cancelAnimationFrame(going); going = 0; shells = []; sparks = []; glows = []; plan = null; if (canvas) canvas.hidden = true; }
// beats: when the first ones should burst, in seconds. finale: a volley to end the opening. on: whether the win is still on the screen.
export function fireworks({ beats, finale, on, sound }) {
  if (calm.matches) return; stop(); canvas ||= document.getElementById('sky'); g ||= canvas.getContext('2d'); r = Math.min(devicePixelRatio || 1, 1.5); canvas.width = innerWidth * r; canvas.height = innerHeight * r; canvas.hidden = false; clock = 0;
  const spots = [[0.2, 0.3], [0.8, 0.26], [0.5, 0.16]], queue = beats.map((b, i) => ({ at: Math.max(0, b - SHOW.rise), x: spots[i % 3][0], y: spots[i % 3][1], big: 0.85 + 0.1 * i, kind: ['ball', 'ring', 'star'][i % 3] }));
  if (finale) for (const [d, x, y, big, kind] of [[0, 0.14, 0.4, 0.9, 'ring'], [0.1, 0.86, 0.38, 0.9, 'ring'], [0.32, 0.3, 0.2, 1, 'ball'], [0.42, 0.7, 0.18, 1, 'ball'], [0.8, 0.5, 0.24, 1.5, 'willow']]) queue.push({ at: finale - SHOW.rise + d, x, y, big, kind }); queue.sort((a, b) => a.at - b.at);
  plan = { queue, on, sound, side: 1 }; then = performance.now(); going = requestAnimationFrame(draw);
}
addEventListener('resize', stop);
