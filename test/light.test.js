import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeFit, FIT } from '../src/light.js';
import { VIEW, TALL, TILT, TURN, FOV, PULL, highOf } from '../src/view.js';

const SUNS = [[-11, 27, 15], [-19, 20, 12], [-11, 26, 14]], rad = T.MathUtils.degToRad;
function eye(aspect, pull, along) {
  const tall = aspect < 1, q = tall ? TALL : VIEW, k = tall ? 'tall' : 'wide', high = highOf(aspect), d = (high / (2 * Math.tan(rad(FOV / 2)))) * pull, t = rad(TILT[k]), o = rad(TURN[k]), cam = new T.PerspectiveCamera(FOV, aspect, 4, 420), z = -along - high * q.ahead;
  cam.position.set(q.x + d * Math.cos(t) * Math.sin(o), d * Math.sin(t), z + d * Math.cos(t) * Math.cos(o)); cam.lookAt(q.x, 0, z); cam.updateMatrixWorld(); return { cam, around: Math.round(z / 2) * 2 };
}
test('on every phone and computer, everything on the screen lies inside the shadow box, however the view moves', () => {
  for (const aspect of [0.46, 0.5, 0.56, 0.647, 0.75, 1, 4 / 3, 1.5, 1.6, 1.78, 2.16, 2.4]) for (const sun of SUNS) {
    const f = makeFit(); let box = null, changes = 0;
    for (let i = 0; i < 300; i++) {
      const pull = 1 + (PULL.far - 1) * Math.sin(i / 20) - (aspect < 1 ? 0 : 0.03), { cam, around } = eye(aspect, pull, i * 0.7), b = f.fit(cam, sun, around, 'a'); if (b) { box = b; changes++; }
      const turn = new T.Matrix4().lookAt(new T.Vector3(...sun), new T.Vector3(), new T.Vector3(0, 1, 0)).invert();
      for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) { const p = new T.Vector3(x, y, 0.5).unproject(cam).sub(cam.position).normalize(), g = cam.position.clone().addScaledVector(p, -cam.position.y / p.y); assert.ok(-g.z > f.seen.from + 5 && -g.z < f.seen.to - 5); g.z -= around; g.applyMatrix4(turn); assert.ok(g.x >= box[0] && g.x <= box[1] && g.y >= box[2] && g.y <= box[3], `${aspect}: ${g.x}, ${g.y} outside ${box}`); }
    }
    assert.ok(changes <= 6, `${aspect}: changed ${changes} times`); const sharp = (m) => Math.min(m[0] / (box[1] - box[0]), m[1] / (box[3] - box[2])); assert.ok(sharp(FIT.wide) >= 2048 / 104, `computer ${aspect}: ${box}`); if (aspect < 2.3) assert.ok(sharp(FIT.map) > 17, `phone ${aspect}: ${box}`); // about as sharp as a computer's
  }
});
test('looking up at the sky falls back to the whole box', () => { const cam = new T.PerspectiveCamera(60, 1, 1, 100); cam.position.set(0, 5, 0); cam.lookAt(0, 6, -10); assert.deepEqual(makeFit().fit(cam, SUNS[0], 0, 'a'), [-FIT.most, FIT.most, -FIT.most, FIT.most]); });
