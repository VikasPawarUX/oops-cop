// The trailer's running order. Every cut falls on a beat of the game's own tune at its fastest: 170 beats a minute.
export const FPS = 60, BEAT = 60 / 170, BAR = BEAT * 4, SECS = 24.7;
let at = 0; const put = (shot, bars, more) => { const s = { shot, bars, from: at * BAR, to: (at + bars) * BAR, ...more }; at += bars; return s; };
export const FOCUS = new URLSearchParams(location.search).get('focus'); // ?focus=sq or ?focus=wd: the version for social media, square or wide
export const CUTS = FOCUS ? [
  put('rome', 2), put('dodge', 2), put('jump', 2), put('fever', 3, { hot: true }), put('drop', 1.5), put('light', 1.5), put('isle', 1), put('canal', 1, { hot: true }), put('close', 1), put('title', 3),
] : [
  put('chase', 2, { say: 'OUTRUN THE COPS!', size: 150 }), put('dodge', 2, { say: 'DODGE!', x: 1270 }), put('jump', 2, { say: 'JUMP!', wait: 0.72 }), put('fever', 3, { say: 'FEVER MODE!', hot: true }),
  put('drop', 1.5, { say: 'LOOK OUT!', x: 1370 }), put('light', 1.5, { say: 'ESCAPE!', x: 1270 }),
  ...Array.from({ length: 8 }, (_, i) => put(`car${i}`, 0.25, { quick: true, ...(i === 0 ? { say: '11 CARS', long: 1 } : i === 4 ? { say: '15 COUNTRIES', long: 1 } : {}) })),
  put('close', 1), put('title', 3),
];
export const TITLE = CUTS.at(-1).from, CLOSE = CUTS.at(-2).from, SECOND = 0.68; // when the title lands, when the close-up starts, and how long after "Oops," comes "Cops!"
