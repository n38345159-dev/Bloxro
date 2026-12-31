// The screen a 3D world is drawn on. It picks how fancy to draw, adds the glow, and slows down gracefully on weak devices.
import * as THREE from 'three';
import { settings, onChange } from './settings.js';
import { U, setSharp } from './materials.js';

const LEVELS = ['low', 'medium', 'high'], tiny = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); vU = position.xy * .5 + .5; }', HEAD = 'varying vec2 vU; ';
// what Auto starts with: what worked last time, or a guess (no real graphics card: simple; phone: medium)
const slowCard = gl => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|software|basic render/i.test(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''); };
const auto = { get: r => { const v = localStorage.getItem('bloxro.auto'); return v !== null ? Math.min(2, Math.max(0, +v || 0)) : slowCard(r.getContext()) ? 0 : matchMedia('(pointer: coarse)').matches ? 1 : 2; }, set: v => localStorage.setItem('bloxro.auto', v) };
const full = (fragmentShader, uniforms, more) => new THREE.ShaderMaterial({ vertexShader: HEAD + tiny, fragmentShader: HEAD + fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...more });

// Glow: bright spots are shrunk and blurred a few times, then added back on top.
class Glow {
  constructor(r) {
    this.r = r; const half = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.mips = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(4, 4, half)); this.cam = new THREE.Camera();
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad);
    const v = () => ({ value: null }), px = () => ({ value: new THREE.Vector2() });
    this.down = full('uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o) { vec3 c = texture2D(t, vU + o * px).rgb; if (first > .5) { float b = max(c.r, max(c.g, c.b)); c *= max(0., b - 1.) / max(b, .0001); c = min(c, vec3(6.)); c /= 1. + max(c.r, max(c.g, c.b)) * .25; } return c; } void main() { gl_FragColor = vec4(s(vec2(0.)) * .25 + (s(vec2(-1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .0625, 1.); }', { t: v(), px: px(), first: { value: 0 } });
    this.up = full('uniform sampler2D t; uniform vec2 px; void main() { vec3 c = texture2D(t, vU).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 d = vec2(i < 2 ? -1. : 1., i % 2 == 0 ? -1. : 1.); c += texture2D(t, vU + d * px).rgb; c += texture2D(t, vU + (i < 2 ? vec2(d.y, 0.) : vec2(0., d.y)) * px).rgb * 2.; } gl_FragColor = vec4(c / 16., 1.); }', { t: v(), px: px() }, { blending: THREE.AdditiveBlending, transparent: true });
    this.out = full(`uniform sampler2D t, b; uniform float power, soft; void main() { vec4 a = texture2D(t, vU); vec3 c = a.rgb + texture2D(b, vU).rgb * power; vec2 q = vU - .5; c *= 1. - dot(q, q) * soft; gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255.; }`, { t: v(), b: v(), power: { value: 0.75 }, soft: { value: 0.42 } }, { toneMapped: true });
  }
  size(w, h) { this.main.setSize(w, h); this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
  draw(mat, to) { this.quad.material = mat; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    const r = this.r, keep = r.autoClear, info = r.info.autoReset; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera); r.info.autoReset = false; r.autoClear = false; const { down, up, out, mips } = this; let from = this.main;
    mips.forEach((m, i) => { down.uniforms.t.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); down.uniforms.first.value = i ? 0 : 1; this.draw(down, m); from = m; });
    for (let i = mips.length - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); this.draw(up, mips[i - 1]); }
    out.uniforms.t.value = this.main.texture; out.uniforms.b.value = mips[0].texture; this.draw(out, null); r.autoClear = keep; r.info.autoReset = info;
  }
  dispose() { for (const t of [this.main, ...this.mips]) t.dispose(); for (const m of [this.down, this.up, this.out]) m.dispose(); this.quad.geometry.dispose(); }
}

export class Stage {
  constructor(box, { onLevel } = {}) {
    this.box = box; this.stop = new AbortController(); this.onLevel = onLevel; this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); const r = this.renderer;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; box.append(r.domElement); this.canvas = r.domElement; this.n = 0; this.scale = 1; this.ready = true;
    onChange(k => { if (k === 'gfx') this.pick(); }, this.stop.signal); this.pick();
  }
  pick() { this.scale = 1; this.setLevel(settings.gfx === 'auto' ? auto.get(this.renderer) : Math.max(0, LEVELS.indexOf(settings.gfx))); }
  setLevel(q) {
    if (q === this.q) return; this.q = q; this.n = this.t = 0; this.skip = 30; U.uGlow.value = q > 1 ? 1.5 : 0.7; setSharp(q); if (q > 1) this.glow ||= new Glow(this.renderer); else { this.glow?.dispose(); this.glow = null; } this.renderer.shadowMap.needsUpdate = true;
    if (this.w) this.size(this.w, this.h, true); this.onLevel?.(q);
  }
  size(w, h, force) {
    const pr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.q]) * this.scale; if (!force && w === this.w && h === this.h && pr === this.pr) return; Object.assign(this, { w, h, pr });
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.glow?.size(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr)));
  }
  render(scene, camera) { if (this.glow) this.glow.render(scene, camera); else { this.renderer.setRenderTarget(null); this.renderer.render(scene, camera); } }
  // load everything onto the graphics card before the first picture
  async warm(scene, camera) { const r = this.renderer; if (!r.extensions.has('KHR_parallel_shader_compile')) return; this.ready = false; r.setRenderTarget(this.glow?.main || null); const p = r.compileAsync(scene, camera); r.setRenderTarget(null); await Promise.race([p.catch(() => {}), new Promise(f => setTimeout(f, 5000))]); this.ready = true; }
  // take a picture. plain = without the glow
  photo(scene, camera, w, h, { plain, type = 'image/jpeg', quality = 0.84 } = {}) {
    const { w: W, h: H, renderer: r } = this, a = camera.aspect; r.setPixelRatio(1); r.setSize(w, h, false); if (!plain) this.glow?.size(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); if (plain) { r.setRenderTarget(null); r.render(scene, camera); } else this.render(scene, camera);
    const u = this.canvas.toDataURL(type, quality); camera.aspect = a; camera.updateProjectionMatrix(); if (W) this.size(W, H, true); return u;
  }
  // a small square picture, drawn in a corner so the big view keeps its size
  stamp(scene, camera, size) {
    const r = this.renderer, v = size / r.getPixelRatio(), c = this.little ||= document.createElement('canvas'); c.width = c.height = size; r.setRenderTarget(null); r.setViewport(0, 0, v, v); r.setScissor(0, 0, v, v); r.setScissorTest(true); r.render(scene, camera); r.setScissorTest(false); if (this.w) r.setViewport(0, 0, this.w, this.h);
    c.getContext('2d').drawImage(this.canvas, 0, this.canvas.height - size, size, size, 0, 0, size, size); return c.toDataURL('image/webp', 0.88);
  }
  // on Auto: too slow for a while? draw simpler. ms = how long the last frame took
  watch(ms) {
    if (document.hidden || ms > 1500) return; if (this.skip > 0) return void (this.skip -= ms > 100 ? 10 : 1); this.n++; this.t = (this.t || 0) + ms; if (this.t < 1500) return; const f = this.n * 1000 / this.t; this.n = this.t = 0; this.fps = Math.round(f);
    if (settings.gfx !== 'auto' || f > 38) { this.slow = 0; return; } if (f > 20 && (this.slow = (this.slow || 0) + 1) < 3) return; this.slow = 0;
    if (this.q > 0) { const q = f < 9 ? 0 : this.q - 1; auto.set(q); this.setLevel(q); } else if (this.scale > 0.6) { this.scale -= 0.15; this.size(this.w, this.h); }
  }
  dispose() { this.stop.abort(); this.glow?.dispose(); this.renderer.setAnimationLoop(null); this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove(); }
}
