import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { VIEW, TILT, TURN, FOV, PULL } from '../src/view.js';
import { SIGHT, LANE } from '../src/road.js';

// How many metres of a lane are on screen ahead of the car and behind it.
function seen(aspect, pull, lane) {
  const rad = T.MathUtils.degToRad, high = Math.max(VIEW.high, VIEW.wide / aspect), d = (high / (2 * Math.tan(rad(FOV / 2)))) * pull, t = rad(TILT.wide), o = rad(TURN.wide), cam = new T.PerspectiveCamera(FOV, aspect, 4, 420), z = -high * VIEW.ahead;
  cam.position.set(VIEW.x + d * Math.cos(t) * Math.sin(o), d * Math.sin(t), z + d * Math.cos(t) * Math.cos(o)); cam.lookAt(VIEW.x, 0, z); cam.updateMatrixWorld();
  const on = (s) => { const p = new T.Vector3(lane, 0.6, -s).project(cam); return Math.abs(p.x) < 1 && Math.abs(p.y) < 1; }, reach = (way) => { let s = 0; while (s < 200 && on(way * s)) s += 0.25; return s; }; return { ahead: reach(1), behind: reach(-1) };
}
test('wide screens show enough road ahead to react to, and the police behind', () => {
  for (const aspect of [16 / 9, 1.6, 4 / 3, 2.1]) for (const lane of [-LANE, LANE]) {
    assert.ok(seen(aspect, 1, lane).ahead >= 44, `${aspect}: ${seen(aspect, 1, lane).ahead} m`); assert.ok(seen(aspect, PULL.near, lane).ahead >= SIGHT, `${aspect} at its closest: ${seen(aspect, PULL.near, lane).ahead} m`); assert.ok(seen(aspect, 1, -LANE).behind >= 10.5);
  }
});
