// How a helicopter carries weight. It is pushed sideways, never placed: it leans into a move, gathers speed, eases off and settles.
// What hangs below it is a pendulum: it stays behind when the helicopter sets off and swings on past when it stops.
export const FLIGHT = {
  calm: 3.4, keen: 6.5, damp: 0.86, push: 26, // how eagerly it follows when just flying along, and once it has picked its lane; how little it overshoots; the most it can speed up by, in metres a second, every second
  bank: { push: 0.013, speed: 0.022, most: 0.32, quick: 7 }, // how far it leans for its push and its speed, the most it ever leans, and how fast it gets there
  swing: { pull: 15, damp: 1.7, arm: 0.17, most: 0.42 }, // the pendulum: how hard it is pulled back to the middle, how soon it dies down, how much the helicopter's push moves it, and the furthest it swings
  lift: { kick: 3.2, pull: 26, damp: 5.5 }, // it bobs up when it lets go of the weight
};
const clamp = (x, a) => Math.max(-a, Math.min(a, x)), LONGEST = 1 / 120;
export const newFlight = (x = 0) => ({ x, v: 0, push: 0, bank: 0, swing: 0, swingV: 0, nod: 0, lift: 0, liftV: 0, time: 0 });
export const letGo = (f) => { f.liftV += FLIGHT.lift.kick; };
// to: where it wants to be. keen: it has picked its lane. extra: sideways speed it has for other reasons, like flying in.
export function fly(f, to, dt, { keen = false, extra = 0 } = {}) {
  const c = FLIGHT, w = keen ? c.keen : c.calm;
  for (let left = Math.min(dt, 0.25); left > 1e-6; left -= LONGEST) {
    const t = Math.min(left, LONGEST); f.time += t; f.push = clamp(w * w * (to - f.x) - 2 * c.damp * w * f.v, c.push); f.v += f.push * t; f.x += f.v * t;
    const lean = clamp(-c.bank.push * f.push - c.bank.speed * (f.v + extra), c.bank.most); f.bank += (lean - f.bank) * Math.min(1, c.bank.quick * t);
    f.swingV -= (c.swing.pull * f.swing + c.swing.damp * f.swingV + c.swing.arm * f.push) * t; f.swing = clamp(f.swing + f.swingV * t, c.swing.most); f.nod = 0.05 * Math.sin(f.time * 2.3);
    f.liftV -= (c.lift.pull * f.lift + c.lift.damp * f.liftV) * t; f.lift += f.liftV * t;
  }
  return f;
}
