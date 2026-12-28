// Money on screen: coins fly from wherever they were earned to a counter, which ticks up as they land.
import { number as money } from './lang.js';
const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)');
export { money };
let shown = 0, target = 0, run = 0, busy = false;
const write = (n) => { shown = n; $('shells').textContent = money(n); };

export function clearCoins() { run++; for (const c of document.querySelectorAll('.coin')) c.remove(); }
export function setCoins(n) { clearCoins(); busy = false; target = n; write(n); }

// Sends n coins from a point on screen to an element. landed(k) runs as each one arrives.
export function throwCoins(x, y, n, to, landed) {
  const mine = run, end = to.getBoundingClientRect(), ex = end.left + end.width / 2, ey = end.top + end.height / 2; let k = 0;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div'), a = (i / n) * 6.28 + Math.random(), r = 30 + Math.random() * 30, mx = x + Math.cos(a) * r, my = y + Math.sin(a) * r * 0.7 - 20; c.className = 'coin'; c.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-coin"/></svg>'; document.body.append(c);
    const at = (px, py, s, spin = 0) => `translate(${px}px, ${py}px) scale(${s}) rotateY(${spin}deg)`;
    c.animate([{ transform: at(x, y, 0.2), easing: 'cubic-bezier(.1,.8,.3,1)' }, { transform: at(mx, my, 1, 360), offset: 0.36, easing: 'cubic-bezier(.6,0,.8,.5)' }, { transform: at(ex, ey, 0.7, 720) }], { duration: 560, delay: i * 34, fill: 'both' }).onfinish = () => { c.remove(); if (mine !== run) return; to.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 160 }); landed(++k); };
  }
}
// Into the lifetime balance.
export function flyCoins(x, y, paid, total, sound) {
  if (calm.matches || !paid) { setCoins(total); return; }
  if (!busy) write(total - paid); busy = true; target = total; const n = Math.max(6, Math.min(12, Math.round(paid / 6)));
  throwCoins(x, y, n, $('purse').querySelector('.ico'), (k) => { if (k % 2) sound(k); write(k === n ? target : shown + (target - shown) / (n - k + 1)); if (k === n) busy = false; });
}
export const still = () => calm.matches;
