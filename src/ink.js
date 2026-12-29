// Toy finish: every 3D picture is drawn once, then its colours are brightened and a thin dark outline is added
// wherever one thing stands in front of another. far > 0 lets the outline fade with distance, for postcards.
import * as T from 'three';

let kit, smooth = 4, compact = false;
// Phones keep the picture in half the memory: colours in 32 bits instead of 64, still finer than any screen shows. Only where the graphics card can do it.
export function light(renderer) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return; const gl = renderer.getContext(), f = gl.createFramebuffer(), b = gl.createRenderbuffer(); // tried out first: a phone that only says it can would show nothing at all
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 2, gl.R11F_G11F_B10F, 4, 4); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, b);
  compact = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && gl.getError() === gl.NO_ERROR; gl.deleteFramebuffer(f); gl.deleteRenderbuffer(b); renderer.resetState();
}
// How finely edges are smoothed: 4 is best, 2 is lighter work.
export function smoothing(n) { smooth = n; if (kit && kit.target.samples !== n) { kit.target.dispose(); kit.target.samples = n; } }
function setup() {
  const target = new T.WebGLRenderTarget(1, 1, { ...(compact ? { type: T.UnsignedInt101111Type, format: T.RGBFormat } : { type: T.HalfFloatType }), samples: smooth, depthTexture: new T.DepthTexture(1, 1) });
  const mat = new T.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { pic: { value: target.texture }, deep: { value: target.depthTexture }, size: { value: new T.Vector2() }, near: { value: 1 }, far: { value: 100 }, unit: { value: 1 }, fade: { value: 0 } },
    vertexShader: 'varying vec2 at; void main(){ at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D pic, deep; uniform vec2 size; uniform float near, far, unit, fade; varying vec2 at;
      // One over distance: changes evenly across any flat surface, so only real edges stand out.
      float inv(vec2 o){ return (far - (far - near) * texture2D(deep, at + o / size).x) / (near * far); }
      void main(){
        gl_FragColor = vec4(texture2D(pic, at).rgb, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(.3, .59, .11)), hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
        c = mix(vec3(l), c, 1.42 - .3 * (hi - lo)); c = pow(clamp(c, 0., 1.), vec3(.9)); c = mix(c, vec3(.2, .16, .42), .1 * (1. - smoothstep(0., .5, l))); // brighter colours, violet shadows
        float w = 1.05 * unit, m = inv(vec2(0.)), e = max(abs(inv(vec2(w, 0.)) + inv(vec2(-w, 0.)) - 2. * m), abs(inv(vec2(0., w)) + inv(vec2(0., -w)) - 2. * m)), dist = 1. / m;
        float ink = smoothstep(.22, .6, e * dist * dist) * (1. - fade * smoothstep(12., 60., dist)); // the jump in metres
        gl_FragColor = vec4(mix(c, vec3(.11, .11, .23), ink * .88), 1.);
      }`,
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const page = new T.Mesh(g, mat); page.frustumCulled = false; const scene = new T.Scene(); scene.add(page); return { target, mat, scene, cam: new T.Camera() };
}

// Has everything a scene needs prepared on the graphics card, side by side and without holding up the page; a scene drawn cold prepares one thing after another.
// Browsers that cannot say when they are done count as done at once: then the first picture waits for the rest, as it always did.
const LONGEST = 6000; // ms: a device that never says it is done must not keep the game waiting
export function warmUp(renderer, scene, cam) {
  kit ||= setup(); renderer.setRenderTarget(kit.target); const done = renderer.compileAsync(scene, cam); renderer.setRenderTarget(null); renderer.compile(kit.scene, kit.cam); return Promise.race([done, new Promise((ok) => setTimeout(ok, LONGEST))]);
}

const size = new T.Vector2();
export function inkRender(renderer, scene, cam, fade = 0) {
  kit ||= setup(); renderer.getDrawingBufferSize(size); const { target, mat } = kit, u = mat.uniforms;
  if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
  u.size.value.copy(size); u.fade.value = fade; u.near.value = cam.near; u.far.value = cam.far; u.unit.value = renderer.getPixelRatio();
  renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.render(kit.scene, kit.cam);
}
