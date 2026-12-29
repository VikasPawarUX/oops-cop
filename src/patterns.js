// Handcrafted traffic patterns: the building blocks of every level. No rendering, so it all runs in Node tests.
//
// How to read a pattern. Each letter is one thing on the road, in the order the player meets them:
//   a b   a car in the first lane / the second lane        A B   a truck or bus
//   x y   roadworks closing the first / second lane        c d   a car that signals and moves over: first to second / second to first
//   e f   a car that brakes hard, brake lights first       m n   a car that pulls out from the kerb
//   h i   roadworks hidden behind a car that moves away    u t   an open truck that loses a crate or two on the road
//   r s   both lanes blocked, and a stunt ramp over it     !     a speed boost: what follows is met faster
//   .     a little extra room
// Nothing may follow roadworks in the same lane for about 75 metres: that traffic would have had to drive through them.
// "First" and "second" swap at random when a pattern is used, so each one comes in two mirrored versions.
// Things in opposite lanes are always placed one fair reaction window apart (see TUNING in road.js), so the same pattern
// gets tighter as levels climb without being redrawn.
//
// d: difficulty, 1 to 10.  from: first level it may appear on.  pace: how fast its traffic drives, as a share of the player's speed.
const P = (id, road, d, from, pace = 0.67, more = {}) => ({ id, road, d, from, pace, ...more }), CONVOY = { convoy: true }, BARRIER = { barrier: true };

export const PATTERNS = [
  // Staggered traffic: both lanes full, with a way through that keeps switching sides
  P('stagger', 'a.bb', 1, 1), P('pair-stagger', 'aa.bb', 1.2, 1), P('stagger-pair', 'aab.a', 1.4, 1), P('three-step', 'a.b.aa', 1.8, 1), P('pairs', 'aa.bb.aa', 1.6, 1), P('pairs-and-one', 'aa.b.aab', 2.1, 1), P('wide-zigzag', 'a.b.a.bb', 2.4, 2),
  P('quick-step', 'ab', 2.2, 2), P('swap-row', 'ab.bb', 2.6, 2), P('tight-pairs', 'aabb', 2.8, 3), P('zigzag', 'aba', 3.3, 3), P('zigzag-hold', 'ab.aab', 3.6, 4), P('pairs-chain', 'aabbaa', 3.9, 5),
  P('zigzag-four', 'abab', 4.4, 6), P('late-double', 'aab.ab', 4.1, 5), P('row-zigzag', 'aababb', 5, 8), P('zigzag-five', 'ababa', 5.6, 11), P('syncopated', 'abaabab', 6.2, 15), P('zigzag-rows', 'aabbabab', 6.8, 20), P('zigzag-seven', 'abababa', 7.6, 28), P('zigzag-nine', 'ababababa', 8.8, 50),
  // Trucks and buses
  P('truck', 'A.b', 1.7, 2, 0.57), P('truck-then-cars', 'A.bb', 2.1, 2, 0.57), P('truck-tail', 'aA.b', 2.5, 3, 0.57), P('truck-swap', 'Aba', 3.4, 4, 0.59), P('car-truck-car', 'aBa', 3.8, 5, 0.59), P('convoy', 'AA.bb', 3, 4, 0.57), P('two-trucks', 'AB', 3.6, 6, 0.57), P('truck-zigzag', 'AbAb', 5.2, 11, 0.59), P('heavy-zigzag', 'ABA', 5.8, 15, 0.57), P('long-haul', 'aAbBaAb', 7, 26, 0.59),
  // Roadworks and lane closures. The lane behind them is empty, so the other one is kept busy.
  P('roadworks', 'x.bb', 2.4, 4), P('long-closure', 'xx.bbb', 2.9, 5), P('works-after-car', 'bx.b', 3.5, 6), P('works-swap', 'xbb', 4, 8), P('works-truck', 'xBb', 4.2, 9, 0.59), P('works-weave', 'xb.x', 5, 13), P('works-chicane', 'xy', 5.7, 17), P('works-gauntlet', 'abxbbb', 6.5, 24), P('double-chicane', 'xyx', 7.7, 38),
  // Cars that change lane, always signalled first
  P('lane-changer', 'c.a', 3.2, 7, 0.6), P('changer-then-cars', 'c.aa', 3.6, 8, 0.6), P('car-then-changer', 'ab...c', 4.3, 10, 0.6), P('two-changers', 'c.d', 5, 14, 0.6), P('changer-swap', 'cab', 5.4, 16, 0.6), P('changer-row', 'bb...ca', 5.7, 18, 0.6), P('changer-truck', 'cAb', 6.1, 22, 0.6), P('changer-zigzag', 'caba', 6.9, 30, 0.6), P('changer-chain', 'cd', 7.2, 36, 0.6), P('changer-works', 'cx', 6.5, 28, 0.6),
  // Quicker traffic: closer together, and alongside for longer
  P('fast-stagger', 'a.bb', 2.7, 6, 0.7), P('fast-swap', 'aba', 4.6, 10, 0.7), P('fast-row', 'aabba', 5, 13, 0.7), P('fast-weave', 'ababa', 7.3, 32, 0.7),
  // Slow traffic: it arrives in a rush
  P('slow-stagger', 'a.b.a', 2.9, 6, 0.49), P('slow-zigzag', 'abab', 5.3, 14, 0.49), P('slow-rush', 'ababab', 7.4, 34, 0.49),
  // Convoys: one kind of car, nose to tail
  P('convoy-pass', 'aaa.b', 2.3, 3, 0.67, CONVOY), P('two-convoys', 'aaa.bbb', 3.2, 3, 0.67, CONVOY), P('convoy-weave', 'aabbaa', 5.1, 12, 0.68, CONVOY), P('convoy-gap', 'aaabaabb', 7.1, 30, 0.68, CONVOY),
  // Sudden braking
  P('braker', 'e.b', 2.6, 5), P('car-then-braker', 'be.b', 3.7, 7), P('two-brakers', 'e.f', 4.8, 11), P('braker-weave', 'beb', 5.6, 17), P('braker-rush', 'babe', 7, 30), P('all-brakes', 'efe', 8.3, 48),
  // Speed boosts
  P('boost', '!a.bb', 2.8, 6), P('boost-weave', '!aba', 4.5, 10), P('boost-rows', '!aabbab', 6.2, 22), P('boost-brake', '!abe', 7.3, 36), P('boost-rush', '!ababab', 8, 44),
  // Police roadblocks with a stunt ramp, and later one jump after another
  P('ramp', 'r', 3, 5), P('swap-ramp', 'b.r', 4, 8), P('ramp-weave', 'rab', 5.2, 15), P('barrier-ramp', 'br', 6, 20, 0.67, BARRIER), P('double-ramp', 'r.s', 5.6, 17), P('ramp-swap-ramp', 'r.sb', 6.4, 24, 0.67, BARRIER), P('stunt-run', 'rs.b', 7.4, 36), P('triple-ramp', 'r.s.r', 8.4, 50),
  // Cars pulling out from the kerb
  P('merger', 'm.b', 3.2, 9), P('car-then-merger', 'bm', 4.2, 11), P('merger-weave', 'mba', 5.3, 18), P('two-mergers', 'm.n', 6, 24), P('merger-rush', 'mbab', 7.2, 34),
  // Roadblocks behind a car
  P('hidden-works', 'h', 3.6, 10), P('hidden-then-car', 'h.a', 4.6, 13), P('car-then-hidden', 'bh', 5.4, 19), P('hidden-weave', 'hab', 6.5, 28, 0.5), P('hidden-then-merger', 'h.n', 7.6, 42),
  // Falling cargo
  P('cargo', 'u.b', 3.9, 11), P('cargo-weave', 'u.ba', 5, 16, 0.46), P('car-then-cargo', 'bu.b', 5.8, 23), P('cargo-chain', 'bb.u.b', 7.3, 38),
  // Situations on top of each other
  P('brake-then-ramp', 'e.s', 6, 27), P('merge-then-ramp', 'm.s', 6.8, 33), P('ramp-then-works', 'rb.x', 6.9, 35), P('cargo-then-changer', 'u.c', 7.5, 40, 0.46), P('merge-and-brake', 'mbe', 7.7, 45), P('ramp-then-boost', 'r!aba', 8.2, 52), P('hidden-and-brake', 'f.h', 8.4, 56), P('cargo-and-merge', 'u.n', 8.1, 54), P('everything', 'mbu.be', 9.2, 75),
  // Everything together
  P('rush-hour', 'abAbaBab', 7.8, 36, 0.61), P('gridlock', 'aAbBabAb', 8.3, 45, 0.61), P('works-rush', 'abababx', 8.5, 50), P('grand-tour', 'ab...cabab', 8.7, 60, 0.6), P('no-rest', 'ababAbabab', 9.3, 80, 0.61), P('storm', 'aBabAbabx', 9.8, 110, 0.61),
];
// What a pattern asks the player to know. New ones are introduced gently, one at a time.
export const MECHANICS = {
  trucks: { from: 2, has: /[ABut]/ }, convoys: { from: 3, has: null }, roadworks: { from: 4, has: /[xyhi]/ }, boosts: { from: 7, has: /!/ }, brakers: { from: 6, has: /[ef]/ }, changers: { from: 8, has: /[cd]/ },
  ramps: { from: 5, has: /[rs]/ }, mergers: { from: 9, has: /[mn]/ }, hidden: { from: 10, has: /[hi]/ }, cargo: { from: 11, has: /[ut]/ },
};
export const uses = (p) => Object.keys(MECHANICS).filter((k) => MECHANICS[k].has?.test(p.road));
for (const p of PATTERNS) p.from = Math.max(p.from, p.convoy ? MECHANICS.convoys.from : 0, ...uses(p).map((k) => MECHANICS[k].from)); // nothing turns up before what it is made of has been met
