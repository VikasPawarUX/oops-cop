// Only what is on the screen is lit and drawn. The sun's shadows cover just the part of the world in view, so a map with about a third
// of the dots looks as sharp as the big one, and cars further off are left out altogether. Measured first: shadows were the dearest thing on the screen.
import * as T from 'three';

export const FIT = { map: [1536, 1024], wide: [1792, 1280], roof: 12, step: 2, spare: 1.5, most: 52, cars: 7 }; // dots across the map and up it, on a phone and on a computer; how high up shadows still matter, in metres; the box grows in steps this big; metres to spare around it; never bigger than this; metres of road beyond the screen where cars are still drawn
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]], ORIGIN = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
export function makeFit() {
  let was = '', box = null; const turn = new T.Matrix4(), dir = new T.Vector3(), p = new T.Vector3(), g = new T.Vector3(), seen = { from: -1e9, to: 1e9 };
  return {
    seen, // the stretch of road on the screen, in metres from the start
    // around: where the sun is aimed, along z. key: when it changes, the box starts afresh; until then it only grows, so that shadows never shimmer.
    // Returns the box as [left, right, bottom, top], or null while it still fits.
    fit(cam, sun, around, key) {
      cam.updateMatrixWorld(); turn.lookAt(dir.fromArray(sun), ORIGIN, UP).invert(); const need = [1e9, -1e9, 1e9, -1e9]; let near = -1e9, far = 1e9, sky = false;
      for (const [x, y] of CORNERS) {
        p.set(x, y, 0.5).unproject(cam).sub(cam.position).normalize(); if (p.y > -0.05) { sky = true; break; }
        for (const h of [0, FIT.roof]) {
          g.copy(cam.position).addScaledVector(p, (h - cam.position.y) / p.y); if (!h) { near = Math.max(near, g.z); far = Math.min(far, g.z); } g.z -= around; g.applyMatrix4(turn);
          need[0] = Math.min(need[0], g.x); need[1] = Math.max(need[1], g.x); need[2] = Math.min(need[2], g.y); need[3] = Math.max(need[3], g.y);
        }
      }
      if (sky) { seen.from = -1e9; seen.to = 1e9; } else { seen.from = -near - FIT.cars; seen.to = -far + FIT.cars; }
      if (key !== was) { was = key; box = null; } const last = box || [0, 0, 0, 0], { step, spare, most } = FIT;
      const next = last.map((q, i) => { if (sky) return i % 2 ? most : -most; const o = i % 2 ? 1 : -1; return o * Math.min(most, Math.max(o * q, Math.ceil((o * need[i] + spare) / step) * step)); });
      if (box && next.every((q, i) => q === box[i])) return null; return (box = next);
    },
  };
}
