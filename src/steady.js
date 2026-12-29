// How long each picture lasts. Some browsers round the time to whole milliseconds, or are a hair early or late, though the screen itself is
// as regular as a clock. Left as it is, everything would speed up and slow down a little all the time. So small differences are evened out,
// without ever losing time, and a picture that really was late still counts in full.
export const EVEN = { near: 2.5, learn: 0.08, back: 0.1, lost: 6 }; // ms that still count as the same; how fast it learns the usual length; how quickly time owed is paid back; different ones in a row before that is the new usual
export function makeSteady() {
  let usual = 0, owed = 0, odd = 0;
  return (ms) => {
    if (!usual || Math.abs(ms - usual) > EVEN.near) { if (!usual || ++odd >= EVEN.lost) { usual = ms; odd = 0; } const all = Math.max(0, ms + owed); owed = 0; return all; }
    odd = 0; usual += (ms - usual) * EVEN.learn; owed += ms - usual; const back = owed * EVEN.back; owed -= back; return usual + back;
  };
}
// Moves from x0 towards something that itself went from a to b in the meantime: q is time times how eager it is. Ends up in the same place however many pictures it took.
export const chaseTo = (x0, a, b, q) => { const e = Math.exp(-q); return b + (x0 - a) * e - (b - a) * (q < 1e-4 ? 1 - q / 2 : (1 - e) / q); };
