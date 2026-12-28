// Party confetti over the whole screen: cannons from both lower corners, pops in the air and paper drifting down.
// It draws on its own canvas and stops by itself. Calling it again adds to what is already in the air.
const calm = matchMedia('(prefers-reduced-motion: reduce)'), MOST = 420;
const INKS = [['#ff4f8b', '#c22a63'], ['#ffd23f', '#e09a10'], ['#35c8ff', '#1588cc'], ['#5fdc6a', '#2c9c46'], ['#9a6bff', '#6a3fd0'], ['#ff8a3d', '#cc5a18'], ['#ffffff', '#c8d2ee']]; // front and back of the paper
const STAR = Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? 0.46 : 1; return [Math.cos(a) * q, Math.sin(a) * q]; });
let canvas, g, bits = [], going = 0, then = 0, r = 1;
const any = (a, b) => a + Math.random() * (b - a);
function draw(now) {
  const dt = Math.min(0.04, Math.max(0, now - then) / 1000), h = innerHeight; then = now; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, innerWidth, h); let n = 0;
  for (const b of bits) {
    b.t += dt; if (b.t < 0) { bits[n++] = b; continue; } if (b.y > h + 60 && b.vy > 0) continue; bits[n++] = b;
    const drag = Math.exp(-dt * b.drag); b.vx *= drag; b.vy = b.vy * drag + (1 - drag) * b.fall; b.x += (b.vx + Math.sin(b.t * b.sway + b.a0) * 52) * dt; b.y += b.vy * dt; b.a += b.spin * dt;
    const grow = Math.min(1, b.t * 9), turn = Math.cos(b.t * b.flip + b.a0), c = Math.cos(b.a) * r * grow, s = Math.sin(b.a) * r * grow; g.fillStyle = b.ink[turn < 0 ? 1 : 0];
    if (b.kind === 'curl') { // a paper streamer, rippling as it falls
      g.setTransform(c, s, -s, c, b.x * r, b.y * r); g.strokeStyle = b.ink[0]; g.lineWidth = b.w * 0.42; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 30; i++) { const x = Math.sin(i * 0.38 + b.t * 7) * b.w * 0.6, y = (i - 15) * b.h * 0.42; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); continue;
    }
    g.setTransform(c, s, -s * turn, c * turn, b.x * r, b.y * r); // turning over as it goes
    if (b.kind === 'paper') g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); else { g.beginPath(); if (b.kind === 'dot') g.arc(0, 0, b.w * 0.5, 0, 6.3); else for (const [x, y] of STAR) g.lineTo(x * b.w * 0.85, y * b.w * 0.85); g.fill(); }
  }
  bits.length = n; if (n) going = requestAnimationFrame(draw); else stop();
}
export function stop() { cancelAnimationFrame(going); going = 0; bits = []; if (canvas) canvas.hidden = true; }
// rain: how much of it also falls gently from above, from 0 to 1.
export function confetti(strength = 1, rain = 1) {
  if (calm.matches) return; canvas ||= document.getElementById('confetti'); g ||= canvas.getContext('2d'); const w = innerWidth, h = innerHeight;
  if (!going) { r = Math.min(devicePixelRatio || 1, 1.5); canvas.width = w * r; canvas.height = h * r; canvas.hidden = false; }
  const k = Math.max(0.8, Math.min(1.25, h / 760)), full = Math.min(1, 0.55 + (w * h) / 1.6e6) * strength;
  const add = (wait, x, y, vx, vy, drag = 2.2) => {
    if (bits.length >= MOST) return; const q = Math.random(), kind = q < 0.62 ? 'paper' : q < 0.76 ? 'dot' : q < 0.9 ? 'star' : 'curl';
    bits.push({ kind, t: -wait, x, y, vx, vy, drag, fall: h * any(0.2, 0.42), a: any(0, 6.3), a0: any(0, 6.3), spin: any(-4, 4), sway: any(2, 5), flip: any(5, 12), w: any(8, 15) * k, h: (kind === 'curl' ? any(3, 4.6) : any(6, 14)) * k, ink: INKS[Math.floor(Math.random() * INKS.length)] });
  };
  for (const [wait, share] of [[0, 1], [0.32, 0.7], [0.7, 0.55]]) for (const side of [1, -1]) for (let i = 0; i < 36 * full * share; i++) { const a = any(0.95, 1.4), v = h * any(1.3, 3); add(wait + any(0, 0.09), side > 0 ? -8 : w + 8, h * 0.96, side * Math.cos(a) * v * Math.max(0.8, w / h), -Math.sin(a) * v); }
  for (const [wait, x, y] of [[0.45, 0.24, 0.26], [0.85, 0.76, 0.2]]) for (let i = 0; i < 26 * full; i++) { const a = any(0, 6.3), v = Math.min(w, h) * any(0.4, 1.5); add(wait, w * x, h * y, Math.cos(a) * v, Math.sin(a) * v, 3.4); }
  for (let i = 0; i < 70 * full * rain; i++) add(any(0.5, 2.6), any(0, w), -30, 0, h * 0.4);
  if (!going) { then = performance.now(); going = requestAnimationFrame(draw); }
}
addEventListener('resize', stop); // turning a phone would smear what is already falling
