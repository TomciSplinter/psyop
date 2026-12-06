// PSYOP rendering helpers: maths, noise, canvas textures, height fog, and the tape-camera post pipeline
// (bloom, wide-angle lens, colour fringes, grade, grain, tracking glitches, the fractal "signal" overlay).
import * as THREE from 'three';

export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => t * t * (3 - 2 * t);
export const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
// repeatable random numbers, so the world is the same on every visit
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Half-float render targets overflow to Inf on razor-sharp highlights (the sun on chrome), and one Inf pixel
// becomes NaN under blending. Cap the direct specular terms and the final colour of every built-in material.
THREE.ShaderChunk.lights_fragment_end += `
reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(12.));
#ifdef USE_CLEARCOAT
clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(12.));
#endif
#ifdef USE_SHEEN
sheenSpecularDirect = min(sheenSpecularDirect, vec3(12.));
#endif
`;
THREE.ShaderChunk.opaque_fragment = 'outgoingLight = clamp(outgoingLight, 0., 64.);\n' + THREE.ShaderChunk.opaque_fragment;

/* ---------- ground mist: fog that thins out with height, so peaks and the megastructure stand clear of it ---------- */
export const FOG_FALL = 0.05;
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying vec3 vFogV;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z; vFogV = mvPosition.xyz * mat3( viewMatrix );
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogV;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
  float psyFog( vec3 v, float camY, float dens ) {
    float d = length( v ); float ry = v.y / max( d, 1e-3 ); if ( abs( ry ) < 1e-3 ) ry = 1e-3;
    const float b = ${FOG_FALL.toFixed(4)};
    float e = clamp( d * ry * b, -20., 20. );
    float amt = dens * exp( - clamp( camY, 0., 3000. ) * b ) * ( 1.0 - exp( - e ) ) / ( ry * b );
    return 1.0 - exp( - max( amt, 0. ) );
  }
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = psyFog( vFogV, cameraPosition.y, fogDensity );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  #ifdef PSY_FOG_K
    fogFactor *= PSY_FOG_K;
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

/* ---------- noise ---------- */
// classic 2D gradient noise, seeded
export function makeNoise(seed = 1) {
  const R = rng(seed), p = new Uint8Array(512), perm = new Uint8Array(256);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = (R() * (i + 1)) | 0; const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const g = (h, x, y) => { switch (h & 7) { case 0: return x + y; case 1: return x - y; case 2: return -x + y; case 3: return -x - y; case 4: return x; case 5: return -x; case 6: return y; default: return -y; } };
  const f = t => t * t * t * (t * (t * 6 - 15) + 10);
  const n = (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255, u = f(xf), v = f(yf);
    const a = p[xi] + yi, b = p[xi + 1] + yi;
    return lerp(lerp(g(p[a], xf, yf), g(p[b], xf - 1, yf), u), lerp(g(p[a + 1], xf, yf - 1), g(p[b + 1], xf - 1, yf - 1), u), v) * .7071 * 1.4;
  };
  n.fbm = (x, y, oct = 5, gain = .5, lac = 2.03) => { let a = .5, s = 0, m = 0; for (let i = 0; i < oct; i++) { s += a * n(x, y); m += a; x = x * lac + 17.3; y = y * lac - 9.1; a *= gain; } return s / m; };
  // sharp alpine ridges
  n.ridge = (x, y, oct = 6) => { let a = .5, s = 0, m = 0, w = 1; for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(n(x, y)); v *= v; s += a * v * w; m += a; w = clamp(v * 1.6, 0, 1); x = x * 2.07 + 31.7; y = y * 2.07 + 11.3; a *= .5; } return s / m; };
  return n;
}

/* ---------- canvas textures ---------- */
export function ctex(w, h, draw, { repeat = false, srgb = true, mips = true, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h, c);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.userData.canvas = c;
  return t;
}

export const TEX = {};
export function makeTextures() {
  const R = rng(7);
  // tiling smooth value noise in 4 channels (a 32x32 lattice): clouds, mist, floor polish
  {
    const S = 256, L = 32, d = new Uint8Array(S * S * 4), lat = [0, 1, 2, 3].map(() => { const a = new Float32Array(L * L); for (let i = 0; i < L * L; i++) a[i] = R(); return a; });
    const sm = t => t * t * (3 - 2 * t);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = x / S * L, fy = y / S * L, x0 = Math.floor(fx), y0 = Math.floor(fy), u = sm(fx - x0), v = sm(fy - y0), x1 = (x0 + 1) % L, y1 = (y0 + 1) % L;
      for (let c = 0; c < 4; c++) { const a = lat[c]; d[(y * S + x) * 4 + c] = 255 * lerp(lerp(a[y0 * L + x0], a[y0 * L + x1], u), lerp(a[y1 * L + x0], a[y1 * L + x1], u), v); }
    }
    const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    TEX.noise = t;
  }
  TEX.glow = ctex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.22, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, { mips: false });
  // soft blob shadow
  TEX.blob = ctex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(.5, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }, { mips: false });
  // puffy cloud sprites: lumps of soft discs, lit from above
  TEX.puffs = [11, 23, 37].map(seed => ctex(256, 256, (g, w, h) => {
    const Q = rng(seed);
    for (let i = 0; i < 46; i++) {
      const a = Q() * 6.283, rad = Math.pow(Q(), .7) * 70, x = 128 + Math.cos(a) * rad * 1.25, y = 136 + Math.sin(a) * rad * .62, r0 = 22 + Q() * 44 * (1 - rad / 110);
      const r = g.createRadialGradient(x, y, 0, x, y, r0); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(.55, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.beginPath(); g.arc(x, y, r0, 0, 7); g.fill();
    }
    // a cooler underside
    const sh = g.createLinearGradient(0, 80, 0, 220); sh.addColorStop(0, 'rgba(120,150,235,0)'); sh.addColorStop(1, 'rgba(120,150,235,.55)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = sh; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  }, { mips: true }));
  // four-point sparkle
  TEX.star = ctex(128, 128, (g) => {
    g.translate(64, 64);
    const ray = (len, wid) => { const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -wid); g.quadraticCurveTo(len * .25, -wid * .25, len, 0); g.quadraticCurveTo(len * .25, wid * .25, 0, wid); g.fill(); };
    for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); ray(62, 6); g.restore(); }
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 14); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-14, -14, 28, 28);
  }, { mips: false });
  TEX.ring = ctex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 40, 64, 64, 62); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.6, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }, { mips: false });
  return TEX;
}

/* ---------- shared uniforms ---------- */
export const SHARED = { uTime: { value: 0 } };

/* ---------- the fractal "signal": circle-packing inversion fractal, like deep-zoom conspiracy edits ---------- */
export const FRACTAL = `
vec3 psyFractal(vec2 p, float t) {
  float s = 1.; float orb = 1e9; vec2 z = p;
  for (int i = 0; i < 7; i++) {
    z = -1. + 2. * fract(.5 * z + .5);
    float r2 = max(dot(z, z), 1e-4);
    float k = (1.18 + .1 * sin(t * .23)) / r2;
    z *= k; s *= k; orb = min(orb, r2);
  }
  float d = .25 * abs(z.y) / s;
  float e = smoothstep(.0, .012, d);
  float h = fract(.5 * log(orb + 1e-4) + t * .06);
  vec3 a = mix(vec3(.05, .95, .45), vec3(1., .2, .95), smoothstep(.2, .8, h));
  a = mix(a, vec3(.75, 1., .2), smoothstep(.75, 1., fract(h * 2. + .3)) * .6);
  return a * (.25 + .9 * e) * (.5 + .7 * sqrt(clamp(orb, 0., 1.)));
}
`;

/* ---------- post: scene -> bloom (two sizes) -> lens + tape composite ---------- */
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
// guard against NaN / Inf pixels from the scene (one bad pixel would spread through the blur and the frame history)
const SAFE = 'vec3 safe(vec3 c){ bvec3 n = isnan(c); if (n.x || n.y || n.z) return vec3(0.); return clamp(c, vec3(0.), vec3(60.)); }\n';
export class Post {
  constructor(renderer, { msaa = 0 } = {}) {
    this.r = renderer;
    const hf = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.hf = hf;
    const mk = (depth, samples = 0) => new THREE.WebGLRenderTarget(4, 4, hf ? { depthBuffer: depth, type: THREE.HalfFloatType, samples } : { depthBuffer: depth, samples });
    this.rtScene = mk(true, msaa);
    this.b4a = mk(false); this.b4b = mk(false); this.b8a = mk(false); this.b8b = mk(false);
    this.hist = [new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })]; this.hi = 0;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const sm = (frag, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: frag, depthTest: false, depthWrite: false });
    this.mBright = sm(SAFE + 'uniform sampler2D tSrc; uniform float uThr, uSoft; uniform vec2 uTx; varying vec2 vUv; void main(){ vec3 c = (safe(texture2D(tSrc, vUv + uTx * vec2(-1.,-1.)).rgb) + safe(texture2D(tSrc, vUv + uTx * vec2(1.,-1.)).rgb) + safe(texture2D(tSrc, vUv + uTx * vec2(-1.,1.)).rgb) + safe(texture2D(tSrc, vUv + uTx).rgb)) * .25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uThr, uThr + uSoft, l), 1.); }',
      { tSrc: { value: null }, uThr: { value: .85 }, uSoft: { value: .9 }, uTx: { value: new THREE.Vector2() } });
    this.mBlur = sm('uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; void main(){ vec3 c = texture2D(tSrc, vUv).rgb * .227; c += (texture2D(tSrc, vUv + uDir * 1.385).rgb + texture2D(tSrc, vUv - uDir * 1.385).rgb) * .316; c += (texture2D(tSrc, vUv + uDir * 3.231).rgb + texture2D(tSrc, vUv - uDir * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.); }',
      { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mComp = sm(SAFE + FRACTAL + `uniform sampler2D tScene, tB4, tB8, tPrev; uniform float uTime, uGhost, uGlitch, uBloom, uFade, uWhite, uFish, uAspect, uExpo, uCA, uVig, uGrain, uTrip, uTape, uSat, uH;
      varying vec2 vUv;
      float h1(float n){ return fract(sin(n) * 43758.5453); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      vec3 toSRGB(vec3 c){ c = max(c, 1e-6); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main(){
        vec2 uv0 = vUv;
        // tape: a tracking band that drifts down the frame, and hard row tears on cuts
        float band = smoothstep(.028, .0, abs(fract(uv0.y * .5 + uTime * .045) - .5)) * uTape;
        uv0.x += (h1(floor(uv0.y * 240.) + floor(uTime * 30.) * 3.1) - .5) * .006 * band;
        if (uGlitch > .001) { float row = floor(uv0.y * 42.); float n = h1(row * 12.99 + floor(uTime * 24.) * 7.7); if (n > 1. - uGlitch * .7) uv0.x += (h1(row + uTime) - .5) * .22 * uGlitch; }
        // wide-angle lens: barrel distortion, zoomed so the frame stays filled
        vec2 p = uv0 - .5; p.x *= uAspect; float r2 = dot(p, p);
        if (uTrip > .001) { float a = atan(p.y, p.x), l = length(p); p += normalize(p + 1e-5) * sin(l * 26. - uTime * 9. + sin(a * 6.) * 1.5) * .03 * uTrip; }
        vec2 q = p * (1. + uFish * r2) / (1. + uFish * (.25 * uAspect * uAspect + .25) * .72);
        q.x /= uAspect; vec2 uv = q + .5;
        float ca = uCA * (.35 + r2 * 2.2) + uGlitch * .012 + band * .003 + uTrip * .02;
        vec2 dir = q * ca;
        vec3 c = safe(vec3(texture2D(tScene, uv + dir).r, texture2D(tScene, uv).g, texture2D(tScene, uv - dir).b));
        vec3 bl = safe(texture2D(tB4, uv).rgb * .8 + texture2D(tB8, uv).rgb * 1.1);
        c += bl * uBloom;
        c = aces(c * uExpo);
        c = toSRGB(c);
        // grade: cool lift in the shadows, rich colour
        c += vec3(.012, .02, .05) * (1. - c);
        float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, uSat);
        c = mix(c, c * c * (3. - 2. * c), .45);
        // the signal breaking through
        if (uTrip > .001) { vec3 f = psyFractal(p * (2.2 - uTrip) + vec2(sin(uTime * .3), cos(uTime * .23)) * .4, uTime); c = mix(c, f + c * f * 1.5, smoothstep(0., 1., uTrip) * .92); }
        // lens edge
        vec2 e = max(abs(vUv - .5) * 2., 1e-3); float sq = pow(pow(e.x, 4.) + pow(e.y, 4.), .25);
        c *= mix(1., smoothstep(1.5, .72, sq), uVig) * (1. - r2 * .1);
        c = mix(c, texture2D(tPrev, vUv).rgb, uGhost);
        // scanlines + grain + tape noise in the tracking band
        c *= 1. - .045 * uTape * (.5 + .5 * sin(vUv.y * uH * 1.5708));
        float g = h2(vUv * 913.7 + fract(uTime) * 71.) - .5;
        c += g * (uGrain + band * .12);
        c = mix(c, vec3(0.), uFade); c = mix(c, vec3(1.), uWhite);
        gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
      }`, { tScene: { value: null }, tB4: { value: null }, tB8: { value: null }, tPrev: { value: null },
      uTime: { value: 0 }, uGhost: { value: .08 }, uGlitch: { value: 0 }, uBloom: { value: .3 }, uFade: { value: 0 }, uWhite: { value: 0 },
      uFish: { value: .14 }, uAspect: { value: 1 }, uExpo: { value: .95 }, uCA: { value: .003 }, uVig: { value: 1 }, uGrain: { value: .032 }, uTrip: { value: 0 }, uTape: { value: 1 }, uSat: { value: 1.32 }, uH: { value: 720 } });
    this.mCopy = sm('uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }', { tSrc: { value: null } });
    this.U = this.mComp.uniforms; this.thr = 2.4; this.soft = 3.;
  }
  setSize(w, h) {
    this.w = w; this.h = h; this.rtScene.setSize(w, h); this.hist[0].setSize(w, h); this.hist[1].setSize(w, h);
    const w4 = Math.max(2, w >> 2), h4 = Math.max(2, h >> 2), w8 = Math.max(2, w >> 3), h8 = Math.max(2, h >> 3);
    for (const t of [this.b4a, this.b4b]) t.setSize(w4, h4);
    this.b8a.setSize(w8, h8); this.b8b.setSize(w8, h8);
    this.w4 = w4; this.h4 = h4; this.w8 = w8; this.h8 = h8; this.U.uAspect.value = w / h; this.U.uH.value = Math.min(h, 900);
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  blur(src, tmp, dst, w, h) {
    const B = this.mBlur.uniforms; B.tSrc.value = src.texture; B.uDir.value.set(1 / w, 0); this.pass(this.mBlur, tmp);
    B.tSrc.value = tmp.texture; B.uDir.value.set(0, 1 / h); this.pass(this.mBlur, dst);
  }
  render(scene, camera, t) {
    const r = this.r, Bu = this.mBright.uniforms;
    r.setRenderTarget(this.rtScene); r.render(scene, camera);
    // bloom: bright pass at quarter size, blurred, then again at eighth size for the wide halo
    Bu.tSrc.value = this.rtScene.texture; Bu.uTx.value.set(1 / this.w, 1 / this.h); Bu.uThr.value = this.thr; Bu.uSoft.value = this.soft; this.pass(this.mBright, this.b4a);
    this.blur(this.b4a, this.b4b, this.b4a, this.w4, this.h4);
    this.mCopy.uniforms.tSrc.value = this.b4a.texture; this.pass(this.mCopy, this.b8a);
    this.blur(this.b8a, this.b8b, this.b8a, this.w8, this.h8); this.blur(this.b8a, this.b8b, this.b8a, this.w8, this.h8);
    const cur = this.hist[this.hi], prev = this.hist[1 - this.hi], U = this.U;
    U.tScene.value = this.rtScene.texture; U.tB4.value = this.b4a.texture; U.tB8.value = this.b8a.texture; U.tPrev.value = prev.texture; U.uTime.value = t;
    this.pass(this.mComp, cur);
    this.mCopy.uniforms.tSrc.value = cur.texture; this.pass(this.mCopy, null);
    this.hi = 1 - this.hi;
  }
}
