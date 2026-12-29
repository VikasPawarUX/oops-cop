import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { VIEW, TALL, TILT, TURN, FOV, PULL, highOf } from '../src/view.js';
import { SIGHT, LANE } from '../src/road.js';

// How many metres of a lane are on screen ahead of the car and behind it.
function seen(aspect, pull, lane) {
  const tall = aspect < 1, { ahead, x } = tall ? TALL : VIEW, k = tall ? 'tall' : 'wide', rad = T.MathUtils.degToRad, high = highOf(aspect), d = (high / (2 * Math.tan(rad(FOV / 2)))) * pull, t = rad(TILT[k]), o = rad(TURN[k]), cam = new T.PerspectiveCamera(FOV, aspect, 4, 420), z = -high * ahead;
  cam.position.set(x + d * Math.cos(t) * Math.sin(o), d * Math.sin(t), z + d * Math.cos(t) * Math.cos(o)); cam.lookAt(x, 0, z); cam.updateMatrixWorld();
  const on = (s) => { const p = new T.Vector3(lane, 0.6, -s).project(cam); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1; }, reach = (way) => { let s = 0; while (s < 200 && on(way * s)) s += 0.25; return s; }; return { ahead: reach(1), behind: reach(-1) };
}
test('every screen shape shows enough road ahead to react to, even at its closest, and the police behind', () => {
  for (const aspect of [16 / 9, 1.6, 4 / 3, 2.1, 0.46, 0.5, 0.56, 0.6, 0.647, 0.7, 0.8]) for (const lane of [-LANE, LANE]) {
    const least = seen(aspect, aspect < 1 ? 1 : PULL.near, lane).ahead; assert.ok(least >= SIGHT, `${aspect} at its closest: ${least} m`); assert.ok(seen(aspect, 1, -LANE).behind >= (aspect === 4 / 3 ? 6.5 : 9), `${aspect}: ${seen(aspect, 1, -LANE).behind} m behind`);
  }
});
