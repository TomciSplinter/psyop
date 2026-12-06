// The plateau: an endless mirror-polished checkerboard above the cloud line, ringed by snow peaks,
// with a white megastructure in the haze. Sky, light "moods", mist, mountains, the mirror floor.
import * as THREE from 'three';
import { TEX, SHARED, makeNoise, rng, clamp, lerp, smooth, ctex } from './fx.js';

const C = (h) => new THREE.Color(h);
export const TILE = 2.0;
// where the megastructure stands
export const MEGA = new THREE.Vector3(0, 0, -2100);

/* ---------- light moods: one per section ---------- */
export const MOODS = {
  // dreamcore noon: hard blue sky, puffy clouds
  day: { zen: C('#0b2cd0'), hor: C('#86b2ff'), band: C('#ffffff'), bandK: .25, sunDir: new THREE.Vector3(-.2, .78, -.6).normalize(), sunCol: C('#fff2d8'), sunI: 3.4, hemiSky: C('#8fb6ff'), hemiGnd: C('#cfc8be'), hemiI: 1.25, fillI: .9,
    cloudA: C('#ffffff'), cloudB: C('#6f8fe6'), cover: .62, cloudK: 1, stars: 0, fogD: .0011, expo: .8, envI: .6, tileA: C('#dfe2ea'), tileB: C('#07080d'), sprite: C('#ffffff') },
  // the pastel hour: peach horizon, long light
  dusk: { zen: C('#3d4fae'), hor: C('#ffd2b8'), band: C('#ff8fb0'), bandK: .85, sunDir: new THREE.Vector3(-.55, .26, -.79).normalize(), sunCol: C('#ffb27a'), sunI: 3.0, hemiSky: C('#b9a4f0'), hemiGnd: C('#e8b9a4'), hemiI: 1.15, fillI: .8,
    cloudA: C('#ffe3cf'), cloudB: C('#b46fb8'), cover: .62, cloudK: .95, stars: .15, fogD: .0014, expo: .98, envI: .9, tileA: C('#f3e9e8'), tileB: C('#0b0710'), sprite: C('#ffd9cf') },
  // deep signal: violet night, stars, everything lit by the fractal glow
  night: { zen: C('#05031a'), hor: C('#3a1c7a'), band: C('#ff3fd0'), bandK: .55, sunDir: new THREE.Vector3(.35, .55, -.76).normalize(), sunCol: C('#b9a6ff'), sunI: 1.9, hemiSky: C('#5a3fd8'), hemiGnd: C('#2a1640'), hemiI: 1.3, fillI: .9,
    cloudA: C('#a58cff'), cloudB: C('#1c0f4a'), cover: .68, cloudK: .8, stars: 1, fogD: .001, expo: 1.08, envI: 1.0, tileA: C('#d9d2f6'), tileB: C('#05030c'), sprite: C('#8f78e8') },
};
const MOOD_KEYS_C = ['zen', 'hor', 'band', 'sunCol', 'hemiSky', 'hemiGnd', 'cloudA', 'cloudB', 'tileA', 'tileB', 'sprite'];
const MOOD_KEYS_N = ['bandK', 'sunI', 'hemiI', 'fillI', 'cover', 'cloudK', 'stars', 'fogD', 'expo', 'envI'];

/* ---------- sky dome ---------- */
function makeSky() {
  const U = { tNoise: { value: TEX.noise }, uTime: SHARED.uTime, uZen: { value: C(0) }, uHor: { value: C(0) }, uBand: { value: C(0) }, uBandK: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: C(0) },
    uCloudA: { value: C(0) }, uCloudB: { value: C(0) }, uCover: { value: .5 }, uCloudK: { value: 1 }, uStars: { value: 0 }, uSunK: { value: 1 }, uClear: { value: new THREE.Vector2(MEGA.x, MEGA.z).normalize() } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_Position.z = gl_Position.w * .999995; }',
    fragmentShader: `uniform sampler2D tNoise; uniform float uTime, uBandK, uCover, uCloudK, uStars, uSunK; uniform vec3 uZen, uHor, uBand, uSunDir, uSunCol, uCloudA, uCloudB; uniform vec2 uClear; varying vec3 vD;
      float n1(vec2 p){ return texture2D(tNoise, p / 32.).r; }
      float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n1(p); p = p * 2.03 + vec2(13.1, 7.7); a *= .5; } return s / .97; }
      float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      void main(){
        vec3 d = normalize(vD); float h = max(d.y, 0.);
        vec3 col = mix(uHor, uZen, pow(h, .36));
        col = mix(col, uBand, exp(-h * 6.5) * uBandK);
        float sd = max(dot(d, uSunDir), 0.);
        if (uStars > .001) {
          vec2 g = vec2(atan(d.z, d.x), asin(clamp(d.y, -1., 1.))) * 70.; vec2 id = floor(g), f = fract(g) - .5; float r = h2(id);
          float st = smoothstep(.09, .0, length(f + (vec2(h2(id + 3.1), h2(id + 7.7)) - .5) * .6)) * step(.72, r);
          col += vec3(.9, .95, 1.2) * st * uStars * (1.2 + sin(uTime * (1. + r * 4.) + r * 40.)) * smoothstep(.02, .3, d.y) * 1.6;
        }
        if (d.y > -.03) {
          vec2 uv = d.xz / (d.y + .2) * 2.1 + vec2(uTime * .012, uTime * .004);
          float big = texture2D(tNoise, uv / 64. + .37).g;
          float n = big * .5 + fbm(uv) * .62, n2 = big * .5 + fbm(uv + normalize(uSunDir.xz + 1e-4) * .11) * .62;
          float clr = smoothstep(.62, .95, dot(normalize(d.xz + 1e-5), uClear)) * smoothstep(.9, .4, d.y);
          float cov = smoothstep(uCover, uCover + .055, n - clr * .5);
          float shade = clamp(.42 + (n - n2) * 9. + (n - uCover) * 2.2, 0., 1.);
          vec3 cc = mix(uCloudB, uCloudA, shade) + uSunCol * pow(sd, 5.) * .2;
          col = mix(col, cc, cov * smoothstep(.03, .3, d.y) * uCloudK);
        }
        col += uSunCol * (pow(sd, 1400.) * 34. + pow(sd, 60.) * .7 + pow(sd, 7.) * .14) * uSunK;
        col = mix(col, uHor, smoothstep(.0, -.06, d.y));
        gl_FragColor = vec4(col, 1.);
      }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 20), mat); m.frustumCulled = false; m.renderOrder = -10; m.matrixAutoUpdate = true;
  return m;
}

/* ---------- the mirror floor ---------- */
// Planar reflection (after three.js' Reflector): the scene is drawn once more from a camera mirrored in the floor.
class MirrorFloor extends THREE.Mesh {
  constructor(size = 12000, hf = true) {
    // rings of small triangles near the middle: one giant quad makes the depth buffer too coarse for anything lying on the floor
    const rad = [0, 4, 10, 22, 45, 90, 180, 360, 720, 1500, 3000, 6000, size], NS = 40, pos = [], idx = [];
    for (let j = 0; j < rad.length; j++) for (let i = 0; i < NS; i++) { const a = i / NS * Math.PI * 2; pos.push(Math.sin(a) * rad[j], 0, Math.cos(a) * rad[j]); }
    for (let j = 0; j < rad.length - 1; j++) for (let i = 0; i < NS; i++) { const a = j * NS + i, b = j * NS + (i + 1) % NS, c = a + NS, d = b + NS; if (j === 0) idx.push(a, c, d); else idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    super(geo);
    this.vcam = new THREE.PerspectiveCamera(); this.rt = new THREE.WebGLRenderTarget(256, 256, hf ? { type: THREE.HalfFloatType, depthBuffer: true } : { depthBuffer: true });
    this.texM = new THREE.Matrix4(); this.enabled = true; this.frustumCulled = false;
    this.material = new THREE.ShaderMaterial({ fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tRefl: { value: null }, tNoise: { value: null }, uTexM: { value: null }, uTileA: { value: C('#fff') }, uTileB: { value: C('#000') }, uLit: { value: C('#fff') }, uRefl: { value: 1 }, uReflC: { value: C('#fff') } }]),
      vertexShader: `uniform mat4 uTexM; varying vec4 vUvP; varying vec3 vW;
        #include <common>
        #include <fog_pars_vertex>
        void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vUvP = uTexM * wp; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform sampler2D tRefl, tNoise; uniform vec3 uTileA, uTileB, uLit, uReflC; uniform float uRefl; varying vec4 vUvP; varying vec3 vW;
        #include <common>
        #include <fog_pars_fragment>
        float checker(vec2 p){ vec2 w = fwidth(p) + .0015; vec2 i = 2. * (abs(fract((p - .5 * w) * .5) - .5) - abs(fract((p + .5 * w) * .5) - .5)) / w; return .5 - .5 * i.x * i.y; }
        void main(){
          vec2 tp = vW.xz / ${TILE.toFixed(2)};
          float ck = clamp(checker(tp), 0., 1.);
          vec3 V = normalize(cameraPosition - vW); float fres = pow(1. - clamp(V.y, 0., 1.), 4.);
          // faint joints between the slabs, close up only
          vec2 jf = abs(fract(tp) - .5); float jw = fwidth(tp.x) + fwidth(tp.y); float joint = smoothstep(.5 - .012 - jw, .5 - jw * .5, max(jf.x, jf.y)) * smoothstep(.12, .0, jw);
          vec2 dn = (texture2D(tNoise, vW.xz * .011).rg - .5) * .006 + (texture2D(tNoise, vW.xz * .09).ba - .5) * .0012;
          vec4 uvp = vUvP; uvp.xy += dn * uvp.w;
          vec3 refl = min(texture2DProj(tRefl, uvp).rgb, vec3(24.));
          vec3 tile = mix(uTileB, uTileA, ck) * (1. - joint * .35);
          float k = clamp(mix(.3, .1, ck) + fres * .7, 0., 1.);
          vec3 col = tile * uLit * (1. - k * .5) + mix(uReflC, refl, uRefl) * k;
          gl_FragColor = vec4(col, 1.);
          #include <fog_fragment>
        }` });
    this.material.uniforms.tRefl.value = this.rt.texture; this.material.uniforms.uTexM.value = this.texM;
    const plane = new THREE.Plane(), normal = new THREE.Vector3(), mpos = new THREE.Vector3(), cpos = new THREE.Vector3(), rot = new THREE.Matrix4(), look = new THREE.Vector3(), clip = new THREE.Vector4(), view = new THREE.Vector3(), target = new THREE.Vector3(), q = new THREE.Vector4();
    this.onBeforeRender = (renderer, scene, camera) => {
      if (!this.enabled || camera === this.vcam || camera.isCubeCamera || camera.userData.noMirror) return;
      const vc = this.vcam;
      mpos.setFromMatrixPosition(this.matrixWorld); cpos.setFromMatrixPosition(camera.matrixWorld);
      normal.set(0, 1, 0);
      view.subVectors(mpos, cpos); if (view.dot(normal) > 0) return;
      view.reflect(normal).negate(); view.add(mpos);
      rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(cpos);
      target.subVectors(mpos, look); target.reflect(normal).negate(); target.add(mpos);
      vc.position.copy(view); vc.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal); vc.lookAt(target);
      vc.far = camera.far; vc.near = camera.near; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix);
      this.texM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.texM.multiply(vc.projectionMatrix); this.texM.multiply(vc.matrixWorldInverse);
      // oblique near plane: nothing under the floor gets into the reflection
      plane.setFromNormalAndCoplanarPoint(normal, mpos); plane.applyMatrix4(vc.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const pm = vc.projectionMatrix.elements;
      q.x = (Math.sign(clip.x) + pm[8]) / pm[0]; q.y = (Math.sign(clip.y) + pm[9]) / pm[5]; q.z = -1; q.w = (1 + pm[10]) / pm[14];
      clip.multiplyScalar(2 / clip.dot(q));
      pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1 - .003; pm[14] = clip.w;
      this.visible = false;
      const crt = renderer.getRenderTarget(), sau = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rt); renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      this.inMirror = true; this.onMirror && this.onMirror(true);
      renderer.render(scene, vc);
      this.inMirror = false; this.onMirror && this.onMirror(false);
      renderer.shadowMap.autoUpdate = sau; renderer.setRenderTarget(crt);
      this.visible = true;
    };
  }
  setSize(w, h) { const k = Math.min(1, 1100 / Math.max(w, h)) * .6; this.rt.setSize(Math.max(64, Math.round(w * k)), Math.max(64, Math.round(h * k))); }
}

/* ---------- mountains ---------- */
function buildMountains() {
  const N = makeNoise(41), NA = 340, NR = 120, R0 = 760, R1 = 11500;
  const height = (x, z) => {
    const r = Math.hypot(x, z); let m = smooth(clamp((r - 780) / 2300, 0, 1));
    // a wide valley toward the megastructure, peaks again behind it
    const ang = Math.atan2(x, -z); const v = Math.exp(-((ang / .42) ** 2)) * (1 - smooth(clamp((r - 3700) / 1100, 0, 1)));
    m *= 1 - .97 * v;
    const wx = x + N(x / 900, z / 900) * 260, wz = z + N(x / 900 + 7, z / 900 + 3) * 260;
    const base = N.ridge(wx / 2300 + 4.2, wz / 2300 - 1.3, 7), big = N.fbm(x / 6500 + 3, z / 6500 - 1, 3) * .5 + .5;
    const far = smooth(clamp((r - 3500) / 5000, 0, 1));
    return m * (60 + (760 + far * 1500) * Math.pow(base, 1.55) * (.35 + 1.2 * big)) - 8;
  };
  const nv = (NA + 1) * (NR + 1), pos = new Float32Array(nv * 3), idx = [];
  for (let j = 0; j <= NR; j++) {
    const r = R0 * Math.pow(R1 / R0, j / NR);
    for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2, x = Math.sin(a) * r, z = Math.cos(a) * r, k = (j * (NA + 1) + i) * 3; pos[k] = x; pos[k + 1] = height(x, z); pos[k + 2] = z; }
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tNoise = { value: TEX.noise };
    sh.vertexShader = 'varying vec3 vWp; varying vec3 vWn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = position; vWn = normal;');
    sh.fragmentShader = 'uniform sampler2D tNoise; varying vec3 vWp; varying vec3 vWn;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wn = normalize(vWn);
        float n0 = texture2D(tNoise, vWp.xz / 5200.).r, m1 = texture2D(tNoise, vWp.xz / 1500.).g, m2 = texture2D(tNoise, vWp.xz / 520.).b, m3 = texture2D(tNoise, vWp.xz / 210.).a;
        float det = m1 * .45 + m2 * .33 + m3 * .22;
        float strata = texture2D(tNoise, vec2(vWp.y / 170. + m1 * .5, (vWp.x + vWp.z) / 2600.)).r;
        vec3 rock = mix(vec3(.13, .125, .15), vec3(.34, .33, .35), clamp(det * .5 + strata * .4, 0., 1.));
        vec3 pine = mix(vec3(.018, .06, .035), vec3(.07, .14, .06), m2);
        vec3 grass = mix(vec3(.16, .2, .07), vec3(.3, .3, .14), m3);
        float slope = wn.y + (m3 - .5) * .22;
        float forest = smoothstep(360., 170., vWp.y + (m1 - .5) * 120.) * smoothstep(.5, .74, slope);
        vec3 gcol = mix(rock, mix(grass, pine, smoothstep(.38, .58, m1 * .6 + m2 * .4)), forest);
        float snowline = 400. + (n0 - .5) * 200. + (m1 - .5) * 80.;
        float snow = smoothstep(snowline - 30., snowline + 70., vWp.y) * smoothstep(.36, .6, slope + (det - .5) * .4);
        gcol = mix(gcol, vec3(.9, .93, 1.), snow);
        diffuseColor.rgb = gcol;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 o = vec2(22., 0.);
          float hC = texture2D(tNoise, vWp.xz / 1100.).b + texture2D(tNoise, vWp.xz / 380.).a * .45;
          float hX = texture2D(tNoise, (vWp.xz + o.xy) / 1100.).b + texture2D(tNoise, (vWp.xz + o.xy) / 380.).a * .45;
          float hZ = texture2D(tNoise, (vWp.xz + o.yx) / 1100.).b + texture2D(tNoise, (vWp.xz + o.yx) / 380.).a * .45;
          vec3 dW = vec3(hC - hX, 0., hC - hZ) * 1.4;
          normal = normalize(normal + (viewMatrix * vec4(dW, 0.)).xyz); }`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  return mesh;
}
const _tc = new THREE.Color();

/* ---------- the megastructure: a white ring on stilts, far off in the haze ---------- */
function buildMega() {
  const g = new THREE.Group(); g.position.copy(MEGA);
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, metalness: .0, emissive: 0xc4d4ff, emissiveIntensity: .1 });
  // undersides fall into deep blue shade, so the white tops and the lit rims read against a pale sky
  white.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 wn = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz); diffuseColor.rgb *= mix(vec3(.16, .24, .6), vec3(1.), smoothstep(-.45, .4, wn.y)); }`); };
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd4ff, roughness: .2, metalness: .1, emissive: 0x58b8ff, emissiveIntensity: 2.2 });
  white.defines = { ...(white.defines || {}), PSY_FOG_K: '.6' }; glass.defines = { ...(glass.defines || {}), PSY_FOG_K: '.6' };
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  // main ring: a broad flat band, seen from underneath
  const R = 820, ring = add(new THREE.TorusGeometry(R, 115, 10, 140), white, 0, 610, 0); ring.rotation.x = Math.PI / 2; ring.scale.z = .2;
  const lip = add(new THREE.TorusGeometry(R - 128, 10, 6, 140), glass, 0, 596, 0); lip.rotation.x = Math.PI / 2; lip.scale.z = .5;
  const lip2 = add(new THREE.TorusGeometry(R + 128, 8, 6, 140), glass, 0, 596, 0); lip2.rotation.x = Math.PI / 2; lip2.scale.z = .5;
  // second, tilted ring riding above
  const up = new THREE.Group(); up.position.set(60, 900, -80); up.rotation.set(.16, 0, -.2); g.add(up);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(470, 60, 8, 96), white); r2.rotation.x = Math.PI / 2; r2.scale.z = .22; up.add(r2);
  // stilts with glass strips
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + .22, x = Math.sin(a) * R, z = Math.cos(a) * R;
    const leg = add(new THREE.BoxGeometry(62, 640, 30), white, x, 300, z); leg.rotation.y = a;
    const strip = add(new THREE.BoxGeometry(16, 600, 34), glass, x, 300, z); strip.rotation.y = a;
    const foot = add(new THREE.CylinderGeometry(44, 100, 70, 8), white, x, 25, z); foot.rotation.y = a;
  }
  // spire and its collars
  add(new THREE.CylinderGeometry(4, 40, 1500, 8), white, 0, 750, 0);
  for (const [y, r] of [[420, 60], [610, 90], [900, 44], [1180, 22]]) { const c = add(new THREE.TorusGeometry(r, r * .14, 6, 32), white, 0, y, 0); c.rotation.x = Math.PI / 2; }
  // spokes from spire to ring
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + .22; const s = add(new THREE.BoxGeometry(14, 10, R), white, Math.sin(a) * R / 2, 612, Math.cos(a) * R / 2); s.rotation.y = a; }
  // the beam
  const beam = add(new THREE.CylinderGeometry(9, 9, 5200, 8, 1, true), new THREE.MeshBasicMaterial({ color: C('#bfe6ff').multiplyScalar(2.2), transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 0, 2600, 0);
  // rainbow orbit, from the old screensavers
  const rb = new THREE.Mesh(new THREE.TorusGeometry(1120, 5.5, 6, 160), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: SHARED.uTime, uK: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float uTime, uK; varying vec2 vUv; void main(){ float h = fract(vUv.x * 3. - uTime * .03); vec3 c = clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); gl_FragColor = vec4(c * 1.8 * uK, .9); }' }));
  rb.rotation.set(Math.PI / 2 - .5, .3, 0); rb.position.y = 700; g.add(rb);
  const rb2 = rb.clone(); rb2.scale.setScalar(.86); rb2.rotation.set(Math.PI / 2 + .35, -.5, 0); g.add(rb2);
  g.userData = { up, rb, rb2, beam, glass, white };
  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return g;
}

/* ---------- drifting cloud banks and floor mist ---------- */
function buildClouds(scene) {
  const R = rng(99), list = [];
  const mk = (x, y, z, s, op, drift) => {
    const mat = new THREE.SpriteMaterial({ map: TEX.puffs[(R() * 3) | 0], transparent: true, opacity: op, depthWrite: false, rotation: (R() - .5) * .3 });
    const sp = new THREE.Sprite(mat); sp.position.set(x, y, z); sp.scale.set(s * (1.5 + R() * .5), s, 1); sp.userData = { x0: x, drift, span: 0, op }; sp.layers.set(1); scene.add(sp); list.push(sp); return sp;
  };
  list.mk = mk;
  // the bank the megastructure stands in
  for (let i = 0; i < 14; i++) { const a = R() * 6.283, r = 420 + R() * 1100; mk(MEGA.x + Math.sin(a) * r, 12 + R() * 50, MEGA.z + Math.cos(a) * r * .7 + 300, 240 + R() * 220, .35 + R() * .25, 2 + R() * 4); }
  // mid-distance mist rolling over the tiles
  for (let i = 0; i < 12; i++) { const a = R() * 6.283, r = 220 + R() * 620; mk(Math.sin(a) * r, 7 + R() * 22, Math.cos(a) * r, 110 + R() * 170, .07 + R() * .1, 1 + R() * 2.5); }
  // lone clouds near the peaks
  for (let i = 0; i < 12; i++) { const a = .75 + R() * 4.78, r = 1700 + R() * 2600; mk(Math.sin(a + Math.PI) * r, 420 + R() * 700, Math.cos(a + Math.PI) * r, 500 + R() * 800, .5 + R() * .3, 3 + R() * 5); }   // none straight behind the megastructure
  return list;
}

export class World {
  constructor(renderer) {
    this.r = renderer;
    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xffffff, .003);
    this.cam = new THREE.PerspectiveCamera(50, 1, .12, 16000); this.cam.layers.enable(1);   // layer 1: cloud sprites, left out of the floor's reflection
    this.sky = makeSky(); scene.add(this.sky);
    // light
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = -34; sh.camera.right = 34; sh.camera.top = 34; sh.camera.bottom = -34; sh.camera.near = 20; sh.camera.far = 260; sh.bias = -.0006; sh.normalBias = .04; sh.radius = 3; sh.camera.updateProjectionMatrix();
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(this.hemi);
    this.fill = new THREE.DirectionalLight(0xfff4ea, .8); scene.add(this.fill, this.fill.target);
    // ground
    const hf = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.floor = new MirrorFloor(12000, hf); this.floor.material.uniforms.tNoise.value = TEX.noise; scene.add(this.floor);
    this.shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(90, 90, 12, 12).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: 0x050a3a, opacity: .6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    this.shadowCatcher.position.y = .02; this.shadowCatcher.receiveShadow = true; this.shadowCatcher.renderOrder = 1; scene.add(this.shadowCatcher);
    this.mountains = buildMountains(); this.mountains.layers.set(1); scene.add(this.mountains);   // kept out of the floor's reflection: cleaner tiles, half the triangles
    this.mega = buildMega(); scene.add(this.mega);
    this.clouds = buildClouds(scene);
    // moods
    this.mood = {}; this.moodFrom = null; this.moodTo = 'day'; this.moodK = 1; this.moodDur = 1;
    for (const k of MOOD_KEYS_C) this.mood[k] = MOODS.day[k].clone();
    for (const k of MOOD_KEYS_N) this.mood[k] = MOODS.day[k];
    this.mood.sunDir = MOODS.day.sunDir.clone();
    this.envs = {}; this.focus = new THREE.Vector3(0, 0, -4);
    this.applyMood();
  }
  // pre-render one reflection map per mood (sky + a hint of the chequered ground)
  bakeEnvs() {
    const pm = new THREE.PMREMGenerator(this.r), s = new THREE.Scene();
    const sky = makeSky(); s.add(sky);
    const ck = ctex(256, 256, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#e9ebf2' : '#0a0b10'; g.fillRect(x * 32, y * 32, 32, 32); } }, { repeat: true }); ck.repeat.set(10, 10);
    const gm = new THREE.MeshBasicMaterial({ map: ck }); const gr = new THREE.Mesh(new THREE.CircleGeometry(60, 32).rotateX(-Math.PI / 2), gm); gr.position.y = -1.4; s.add(gr);
    const U = sky.material.uniforms;
    for (const [name, m] of Object.entries(MOODS)) {
      U.uZen.value.copy(m.zen); U.uHor.value.copy(m.hor); U.uBand.value.copy(m.band); U.uBandK.value = m.bandK; U.uSunDir.value.copy(m.sunDir); U.uSunCol.value.copy(m.sunCol); U.uCloudA.value.copy(m.cloudA); U.uCloudB.value.copy(m.cloudB); U.uCover.value = m.cover; U.uCloudK.value = m.cloudK; U.uStars.value = m.stars; U.uSunK.value = .25;
      gm.color.copy(m.hemiSky).lerp(C('#ffffff'), .5);
      this.envs[name] = pm.fromScene(s, 0, .1, 300).texture;
    }
    pm.dispose(); sky.geometry.dispose(); sky.material.dispose(); gm.dispose(); ck.dispose();
    this.scene.environment = this.envs[this.moodTo];
  }
  setMood(name, dur = 2.2) {
    if (!MOODS[name] || name === this.moodTo) return;
    this.moodFrom = { ...this.mood, sunDir: this.mood.sunDir.clone() }; for (const k of MOOD_KEYS_C) this.moodFrom[k] = this.mood[k].clone();
    this.moodTo = name; this.moodK = 0; this.moodDur = dur; this.envSwapped = false;
  }
  applyMood() {
    const m = this.mood, U = this.sky.material.uniforms, F = this.floor.material.uniforms;
    U.uZen.value.copy(m.zen); U.uHor.value.copy(m.hor); U.uBand.value.copy(m.band); U.uBandK.value = m.bandK; U.uSunDir.value.copy(m.sunDir); U.uSunCol.value.copy(m.sunCol);
    U.uCloudA.value.copy(m.cloudA); U.uCloudB.value.copy(m.cloudB); U.uCover.value = m.cover; U.uCloudK.value = m.cloudK; U.uStars.value = m.stars;
    this.scene.fog.color.copy(m.hor); this.scene.fog.density = m.fogD;
    this.sun.color.copy(m.sunCol); this.sun.intensity = m.sunI; this.hemi.color.copy(m.hemiSky); this.hemi.groundColor.copy(m.hemiGnd); this.hemi.intensity = m.hemiI; this.fill.intensity = m.fillI; this.fill.color.copy(m.hemiSky).lerp(_w, .6);
    F.uTileA.value.copy(m.tileA); F.uTileB.value.copy(m.tileB);
    // light on the tiles: sun (Lambert) + sky
    F.uLit.value.copy(m.sunCol).multiplyScalar(m.sunI * Math.max(0, m.sunDir.y) / Math.PI).add(_tc.copy(m.hemiSky).multiplyScalar(m.hemiI / Math.PI * 1.4));
    F.uReflC.value.copy(m.hor).lerp(m.zen, .35);
    this.scene.environmentIntensity = m.envI;
    for (const sp of this.clouds) sp.material.color.copy(m.sprite);
  }
  resize(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.floor.setSize(w, h); }
  update(dt, t) {
    if (this.moodK < 1) {
      this.moodK = Math.min(1, this.moodK + dt / this.moodDur); const k = smooth(this.moodK), a = this.moodFrom, b = MOODS[this.moodTo], m = this.mood;
      for (const key of MOOD_KEYS_C) m[key].copy(a[key]).lerp(b[key], k);
      for (const key of MOOD_KEYS_N) m[key] = lerp(a[key], b[key], k);
      m.sunDir.copy(a.sunDir).lerp(b.sunDir, k).normalize();
      if (!this.envSwapped && k > .5 && this.envs[this.moodTo]) { this.scene.environment = this.envs[this.moodTo]; this.envSwapped = true; }
      this.applyMood();
    }
    const cp = this.cam.position; this.sky.position.copy(cp);
    // the sun's shadow box follows the action
    const f = this.focus, d = this.mood.sunDir;
    this.sun.target.position.copy(f); this.sun.position.copy(f).addScaledVector(d, 120);
    this.fill.target.position.copy(f); this.fill.position.set(cp.x, cp.y + 6, cp.z).add(_v.subVectors(cp, f).setY(0).normalize().multiplyScalar(10));
    for (const sp of this.clouds) { const u = sp.userData; u.span += dt * u.drift; sp.position.x = u.x0 + ((u.span + 4000) % 8000 - 4000) * .12; }
    const M = this.mega.userData; M.up.rotation.y += dt * .02; M.rb.rotation.z += dt * .035; M.rb2.rotation.z -= dt * .028;
    M.beam.material.opacity = .42 + .12 * Math.sin(t * 1.7);
  }
}
const _v = new THREE.Vector3(), _w = new THREE.Color(1, 1, 1);
