// The sky, the sun, the clouds and the weather.
import * as THREE from 'three';
import { fbm, U } from './materials.js';

// top, horizon and ground colours, the sun (colour, power, height, direction), soft light (colour, ground colour, power), clouds (how many, bright side, dark side), extras
const SKY = {
  day: { c: ['#1f78f0', '#bfe6ff', '#94c6ea'], sun: ['#fff0d0', 3.1, 52, 40], soft: ['#d6e8ff', '#bdb596', 1.55], clouds: [0.5, '#ffffff', '#a9c4e8'], disc: 1, fog: [170, 760] },
  morning: { c: ['#5a8df0', '#ffe0c2', '#e8c3b4'], sun: ['#ffd9a0', 2.9, 24, 60], soft: ['#ffe9d8', '#9aa77e', 1.45], clouds: [0.46, '#fff4e6', '#e7a9a0'], disc: 1, fog: [130, 640] },
  sunset: { c: ['#4a3fa8', '#ff9d5c', '#8a5a6a'], sun: ['#ffa45e', 3.2, 16, -35], soft: ['#ffc9a8', '#6d5a86', 1.35], clouds: [0.52, '#ffc27a', '#8a4d92'], disc: 1.2, fog: [130, 620] },
  night: { c: ['#050a24', '#22356e', '#141d3a'], sun: ['#a9c4ff', 1.35, 48, 130], soft: ['#7f9bff', '#26304f', 1.15], clouds: [0.36, '#41548f', '#141d42'], stars: 1, disc: 0.5, fog: [120, 600] },
  storm: { c: ['#39465c', '#8796a8', '#5d6b7c'], sun: ['#cfdcec', 1.3, 58, 20], soft: ['#b9c7d8', '#5c6a66', 1.7], clouds: [0.86, '#a7b4c4', '#38445a'], disc: 0, storm: 1, fog: [70, 420] },
  space: { c: ['#020108', '#160a30', '#07040f'], sun: ['#ffffff', 2.9, 40, 30], soft: ['#8d7bd8', '#1b1238', 0.95], clouds: [0, '#fff', '#fff'], stars: 1, haze: 1, disc: 1.4, fog: [220, 900] },
  candy: { c: ['#ff7fcf', '#fff0cf', '#ffc6de'], sun: ['#fff4e8', 2.6, 50, 45], soft: ['#ffe3f4', '#e8a8cc', 1.7], clouds: [0.58, '#ffffff', '#ffa9d8'], disc: 0.7, fog: [170, 720] },
  aurora: { c: ['#04101f', '#123b52', '#0c2230'], sun: ['#b9f4e2', 1.35, 44, 150], soft: ['#79d6c8', '#1c3a48', 1.2], clouds: [0.2, '#2f6a74', '#0c2432'], stars: 1, aurora: 1, disc: 0.4, fog: [130, 640] },
};
export const skyColors = name => (SKY[name] || SKY.day).c;
let noiseTex;
const cloudNoise = () => {
  if (noiseTex) return noiseTex; const n = 256, a = fbm(4, 4, 6, 301), b = fbm(7, 7, 5, 302), d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([a(x / n, y / n) * 255, b(x / n, y / n) * 255, 0, 255], (y * n + x) * 4);
  noiseTex = new THREE.DataTexture(d, n, n); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true; return noiseTex;
};
const V3 = () => ({ value: new THREE.Color() }), F1 = v => ({ value: v });
export class Sky {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.sun = new THREE.DirectionalLight(); this.soft = new THREE.HemisphereLight(); this.sun.castShadow = true; scene.add(this.sun, this.sun.target, this.soft); this.dir = new THREE.Vector3(0, 1, 0);
    this.u = { uTop: V3(), uMid: V3(), uLow: V3(), uSun: V3(), uCA: V3(), uCB: V3(), uDir: { value: this.dir }, uCover: F1(0), uAurora: F1(0), uHaze: F1(0), uDisc: F1(1), uFlash: F1(0), uTime: U.uTime, tN: { value: cloudNoise() } };
    const mat = this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u, defines: { CLOUDS: '' },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop, uMid, uLow, uSun, uCA, uCB, uDir; uniform float uCover, uAurora, uHaze, uDisc, uFlash, uTime; uniform sampler2D tN;
      float dens(vec2 p) { return texture2D(tN, p).r * .62 + texture2D(tN, p * 2.6 + .31).g * .26 + texture2D(tN, p * 6.3 + .7).r * .12; }
      void main() {
        vec3 d = normalize(vD); float h = d.y, s = max(dot(d, uDir), 0.);
        vec3 c = mix(uMid, uTop, pow(smoothstep(-.02, .8, h), .62)); c = mix(c, uLow, smoothstep(-.015, -.16, h));
        c += uSun * (pow(s, 5.) * .1 + pow(s, 48.) * .22) * min(uDisc, 1.) * smoothstep(-.12, .06, h);
        #ifdef CLOUDS
        if (uHaze > 0.) { float a = texture2D(tN, d.xz * .5 + d.y * .3).r, b = texture2D(tN, d.zy * .6 + .3).g; c += (vec3(.5, .12, .8) * smoothstep(.45, .85, a) + vec3(.06, .3, .75) * smoothstep(.5, .9, b)) * .32 * uHaze; }
        if (uAurora > 0. && h > .02) { vec2 p = d.xz / (h + .35); float w = 0.; for (float i = 0.; i < 3.; i++) { float x = p.x * .9 + i * .7 + texture2D(tN, vec2(p.y * .12 + i * .3, uTime * .004)).r * 2.2, r = abs(fract(x * .5 + uTime * .004 * (i + 1.)) - .5) * 2.; w += pow(1. - r, 7.) * texture2D(tN, vec2(p.y * .7, x * .02 + i * .4)).g; } c += mix(vec3(.1, .95, .55), vec3(.55, .25, 1.), smoothstep(.15, .8, h)) * w * .85 * smoothstep(.02, .22, h) * uAurora; }
        #endif
        c += uSun * smoothstep(.99885, .9993, s) * uDisc * 5.;
        #ifdef CLOUDS
        if (uCover > 0. && h > .008) { vec2 p = d.xz / (h + .16) * .115 + uTime * vec2(.0011, .0005); float a = dens(p), e = 1. - uCover, k = smoothstep(e - .06, e + .16, a), l = clamp((a - dens(p + uDir.xz * .018)) * 5.5 + .62, 0., 1.); c = mix(c, mix(uCB, uCA, l) * (1. + uFlash * 1.5), k * smoothstep(.008, .16, h) * .96); }
        #endif
        c += uFlash * .22; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const g = new THREE.SphereGeometry(900, 32, 20); this.dome = new THREE.Mesh(g, mat); this.dome.renderOrder = -10; this.dome.frustumCulled = false; this.group.add(this.dome);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(g, mat));
    const sp = [], sc = [], col = new THREE.Color(); for (let i = 0; i < 1500; i++) { const a = Math.random() * 6.283, y = Math.random() * 1.15 - 0.15, r = Math.sqrt(1 - y * y), b = 0.35 + Math.random() ** 3 * 1.6; sp.push(Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800); col.setHSL(Math.random() < 0.5 ? 0.6 : 0.1, 0.5, 0.85); sc.push(col.r * b, col.g * b, col.b * b); }
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)).setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)), new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, fog: false, depthWrite: false, vertexColors: true, transparent: true })); this.stars.renderOrder = -9; this.group.add(this.stars);
    this.rain = new Weather(scene); this.set('day');
  }
  set(name) {
    const k = SKY[name] || SKY.day, u = this.u, [el, az] = [k.sun[2], k.sun[3]].map(THREE.MathUtils.degToRad); this.name = name; this.k = k;
    u.uTop.value.set(k.c[0]); u.uMid.value.set(k.c[1]); u.uLow.value.set(k.c[2]); u.uSun.value.set(k.sun[0]); u.uCA.value.set(k.clouds[1]); u.uCB.value.set(k.clouds[2]); u.uCover.value = k.clouds[0]; u.uAurora.value = k.aurora || 0; u.uHaze.value = k.haze || 0; u.uDisc.value = k.disc;
    this.dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)); this.sun.color.set(k.sun[0]); this.soft.color.set(k.soft[0]); this.soft.groundColor.set(k.soft[1]); this.stars.visible = !!k.stars; this.scene.fog = new THREE.Fog(k.c[1], ...k.fog); this.flashAt = 0; this.envOld = true; this.level();
  }
  // q = graphics level: 0 simple, 1 good, 2 best
  setQuality(q, renderer) {
    this.q = q; this.renderer = renderer; const s = this.sun.shadow, size = [0, 1536, 3072][q], r = [40, 55, 72][q]; this.sun.castShadow = q > 0;
    if (size && s.mapSize.x !== size) { s.mapSize.set(size, size); s.map?.dispose(); s.map = null; } Object.assign(s.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 420 }); s.camera.updateProjectionMatrix(); s.bias = -0.0002; s.normalBias = 0.07; s.radius = q > 1 ? 2 : 1.4; this.reach = r;
    const c = q > 0; if (c !== 'CLOUDS' in this.mat.defines) { if (c) this.mat.defines.CLOUDS = ''; else delete this.mat.defines.CLOUDS; this.mat.needsUpdate = true; } this.envOld = true; this.level(); this.rain.density = [0.35, 0.7, 1][q];
  }
  level() { const k = this.k, rich = this.q > 0; this.sun.intensity = k.sun[1] * (rich ? 1 : 0.92); this.softI = k.soft[2] * (rich ? 0.62 : 1.25); this.soft.intensity = this.softI; this.scene.environmentIntensity = 0.62; }
  // shiny things mirror this sky
  mirror() {
    this.envOld = false; this.env?.dispose(); this.env = null; this.scene.environment = null; if (!this.q || !this.renderer) return;
    const d = this.u.uDisc.value; this.u.uDisc.value = 0; const p = new THREE.PMREMGenerator(this.renderer); this.env = p.fromScene(this.envScene, 0, 1, 2000, { size: this.q > 1 ? 256 : 128 }); p.dispose(); this.u.uDisc.value = d; this.scene.environment = this.env.texture;
  }
  frame(dt, at, camera, covered) {
    if (this.envOld) this.mirror(); this.group.position.copy(camera.position);
    // the shadow picture moves in whole pixels, so shadow edges don't shimmer
    const px = this.reach * 2 / (this.sun.shadow.mapSize.x || 1024), z = this.dir, x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), t = this.sun.target.position, a = Math.round(at.dot(x) / px) * px, b = Math.round(at.dot(y) / px) * px, c = at.dot(z);
    t.set(0, 0, 0).addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, c); this.sun.position.copy(t).addScaledVector(z, 200);
    if (this.k.storm && !calm()) { this.flashAt -= dt; if (this.flashAt < 0) this.flashAt = 6 + Math.random() * 12; const f = this.flashAt < 0.55 ? Math.sin(this.flashAt / 0.55 * Math.PI) ** 2 * 0.8 : 0; this.u.uFlash.value = f; this.soft.intensity = this.softI * (1 + f); } else this.u.uFlash.value = 0;
    this.rain.frame(dt, camera, covered);
  }
  dispose() { this.env?.dispose(); this.rain.dispose(); this.dome.geometry.dispose(); this.mat.dispose(); this.stars.geometry.dispose(); this.stars.material.dispose(); this.sun.shadow.map?.dispose(); }
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- weather: a box of flakes, drops or leaves that follows the camera ----------
// how many, speed x y z, width, height, picture, colour, sway, glow, tumble
const FALL = {
  rain: [1500, [3, -58, 1], 0.045, 2.1, 0, '#bfd8ff', 0, 0, 0], snow: [1100, [1.6, -4.5, 0.8], 0.2, 0.2, 1, '#ffffff', 1.3, 0, 0.6], leaves: [150, [3.4, -3.4, 1], 0.5, 0.5, 2, '#ffffff', 2.2, 0, 2.2],
  petals: [230, [2.6, -2.6, 0.7], 0.32, 0.32, 3, '#ffffff', 2, 0, 1.8], fireflies: [150, [0.4, 0.15, 0.3], 0.34, 0.34, 1, '#d8ff6a', 3.2, 1, 0], embers: [280, [1.2, 3.2, 0.6], 0.16, 0.16, 1, '#ff8a3d', 1.6, 1, 0],
};
class Weather {
  constructor(scene) {
    const n = 1500, base = new Float32Array(n * 4); for (let i = 0; i < base.length; i++) base[i] = Math.random();
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(base, 4));
    this.u = { uTime: U.uTime, uVel: { value: new THREE.Vector3() }, uSize: { value: new THREE.Vector2() }, uC: V3(), uSway: F1(0), uAdd: F1(0), uTumble: F1(0), uKind: F1(0), uFade: F1(1), uCam: { value: new THREE.Vector3() } }; this.density = 1;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 seed; uniform vec3 uVel, uCam; uniform vec2 uSize; uniform float uTime, uSway, uTumble; varying vec2 vU; varying float vS, vA;
      void main() { vec3 B = vec3(70., 44., 70.), p = seed.xyz * B + uVel * uTime * (.8 + seed.w * .4) + vec3(sin(uTime * (.6 + seed.w) + seed.x * 40.), cos(uTime * (.5 + seed.y) + seed.z * 30.) * .4, cos(uTime * (.7 + seed.w) + seed.y * 50.)) * uSway;
        p = mod(p - uCam + B * .5, B) - B * .5; float d = length(p.xz) / 35.; vA = smoothstep(1., .7, d) * smoothstep(.02, .09, d + abs(p.y) * .02); p += uCam; float r = uTumble * uTime * (seed.w - .5) * 3. + seed.x * 6.283 * step(.001, uTumble); vec2 q = position.xy * uSize; q = vec2(q.x * cos(r) - q.y * sin(r), q.x * sin(r) + q.y * cos(r)); q.x *= uTumble > 0. ? .45 + .55 * abs(sin(uTime * uTumble * (seed.y + .4) + seed.z * 9.)) : 1.;
        vec4 mv = viewMatrix * vec4(p, 1.); if (uSize.y > uSize.x * 9.) { vec3 up = normalize((viewMatrix * vec4(uVel, 0.)).xyz); vec2 a = length(up.xy) > .001 ? normalize(up.xy) : vec2(0., 1.); mv.xyz += up * q.y + vec3(-a.y, a.x, 0.) * q.x; } else mv.xy += q; gl_Position = projectionMatrix * mv; vU = position.xy + .5; vS = seed.w; }`,
      fragmentShader: `uniform vec3 uC; uniform float uAdd, uKind, uFade, uTime; varying vec2 vU; varying float vS, vA; void main() { vec2 p = vU * 2. - 1.; float a; vec3 c = uC;
        if (uKind < .5) a = (1. - abs(p.x)) * smoothstep(1., .2, abs(p.y)) * .42;
        else if (uKind < 1.5) { a = smoothstep(1., .15, length(p)); if (uAdd > 0.) { a *= .55 + .45 * sin(uTime * (1.5 + vS * 2.) + vS * 40.); c *= 2.2; } }
        else if (uKind < 2.5) { float w = sqrt(max(0., 1. - p.y * p.y)) * .62; a = smoothstep(w, w - .12, abs(p.x)); c = vS < .35 ? vec3(.86, .3, .08) : vS < .7 ? vec3(.95, .62, .12) : vec3(.6, .7, .16); c *= 1. - .3 * smoothstep(.09, .0, abs(p.x)); }
        else { float w = sqrt(max(0., 1. - p.y * p.y)) * (.55 + .25 * p.y); a = smoothstep(w, w - .15, abs(p.x)); c = mix(vec3(1., .55, .75), vec3(1., .86, .92), vS); }
        a *= vA * uFade; if (a < .01) discard; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - uAdd)); }` }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
  }
  set(name) { const f = FALL[name]; this.kind = f && name; if (!f) return void (this.mesh.visible = false); const [, v, w, h, k, c, s, a, t] = f, u = this.u; u.uVel.value.set(...v); u.uSize.value.set(w, h); u.uKind.value = k; u.uC.value.set(c); u.uSway.value = s; u.uAdd.value = a; u.uTumble.value = t; }
  frame(dt, camera, covered) { if (!this.kind) return; const u = this.u; u.uFade.value += ((covered && this.kind !== 'fireflies' ? 0 : 1) - u.uFade.value) * (1 - Math.exp(-dt * 5)); this.mesh.visible = u.uFade.value > 0.02; this.geo.instanceCount = Math.round(FALL[this.kind][0] * this.density); u.uCam.value.copy(camera.position); }
  dispose() { this.geo.dispose(); this.mesh.material.dispose(); }
}
