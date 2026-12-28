// How sharp the picture is. A device that cannot keep up gets a slightly softer picture, but only when that truly makes it faster,
// and it gets the sharp one back once there is room. One stutter changes nothing, and a phone saving battery (30 pictures a second,
// however easy they are) keeps its sharp picture. Pure rules: main.js tells it how long each picture took while driving.
export const PACE = { window: 60, slow: 21, helped: 0.88, calm: 900, most: 8 }; // pictures looked at together; ms that count as too slow; how much shorter they must get for the softer picture to be worth it; good pictures before trying sharper again, and how many times longer that wait may grow

// The looks a screen can have, best first: dots per point, and how finely edges are smoothed. Never blocky on a fine screen.
export function looksFor(dots, touch) {
  const best = Math.min(dots, 2); return [[best, touch && dots >= 2 ? 2 : 4], ...(best > 1.5 ? [[1.75, 2], [1.5, 2]] : [[best, 2]])].filter(([r, s], i, all) => !i || r !== all[i - 1][0] || s !== all[i - 1][1]);
}

const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
export function makePace(count) {
  let at = 0, seen = [], before = 0, trying = '', good = 0, wait = PACE.calm, stuck = false;
  const go = (n) => { const was = at; at = n; seen = []; good = 0; return was !== n; };
  return {
    get at() { return at; },
    rest() { seen = []; }, // paused, hidden or not driving: what was measured so far says nothing
    // One picture took this long. True when the look has changed.
    feel(ms) {
      if (stuck || count < 2) return false; seen.push(ms); if (seen.length < PACE.window) return false;
      const m = middle(seen), slow = m > PACE.slow; seen = [];
      if (trying === 'soft') { trying = ''; if (m > before * PACE.helped) { stuck = true; return go(0); } } // no faster: something else sets the speed, so be sharp
      if (trying === 'sharp') { trying = ''; if (slow) { wait = Math.min(wait * 2, PACE.calm * PACE.most); return go(at + 1); } }
      if (slow) { good = 0; if (at === count - 1) return false; before = m; trying = 'soft'; return go(count - 1); }
      good += PACE.window; if (at && good >= wait) { trying = 'sharp'; return go(at - 1); }
      return false;
    },
  };
}
