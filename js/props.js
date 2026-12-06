// Things that stand on the plateau: marble columns, gold bitcoin signs, red doors to nowhere,
// the chrome sphere in its gyroscope, the old computer, the camera-headed monks, the hands in the sky and their strings.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TEX, SHARED, FRACTAL, ctex, rng, clamp, lerp, smooth } from './fx.js';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
// paint a whole geometry one colour (vertex colours), so parts with different colours can merge into one mesh
export function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo; _c.set(hex); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
export function xf(geo, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  _s.set(...(Array.isArray(s) ? s : [s, s, s])); _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s); geo.applyMatrix4(_m); return geo;
}
export const merge = (list) => { const g = mergeGeometries(list, false); list.forEach(x => x.dispose()); return g; };
const box = (w, h, d, hex, o) => xf(paint(new THREE.BoxGeometry(w, h, d), hex), o);
const rbox = (w, h, d, rad, hex, o) => xf(paint(new RoundedBoxGeometry(w, h, d, 3, rad), hex), o);
const cyl = (rt, rb, h, seg, hex, o, open = false) => xf(paint(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), hex), o);
const sph = (r, hex, o, ws = 16, hs = 12) => xf(paint(new THREE.SphereGeometry(r, ws, hs), hex), o);
const tor = (R, r, hex, o, rs = 8, ts = 28) => xf(paint(new THREE.TorusGeometry(R, r, rs, ts), hex), o);
const HP = Math.PI / 2;

/* ---------- marble columns ---------- */
export const COL_H = 8.3;
export function columnGeo() {
  const H = 7.2, sh = new THREE.CylinderGeometry(.44, .5, H, 80, 4, true), p = sh.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), t = (y + H / 2) / H;
    const k = (1 - .06 * Math.pow(.5 + .5 * Math.cos(a * 20), 1.4)) * (1 + .035 * Math.sin(t * Math.PI));
    p.setXYZ(i, Math.cos(a) * r * k, y, Math.sin(a) * r * k);
  }
  sh.computeVertexNormals(); sh.translate(0, H / 2 + .56, 0);
  const W = '#f3efe6';
  return merge([paint(sh, W), box(1.36, .3, 1.36, W, { p: [0, .15, 0] }), tor(.57, .12, W, { p: [0, .4, 0], r: [HP, 0, 0] }), tor(.52, .07, W, { p: [0, .54, 0], r: [HP, 0, 0] }),
    tor(.47, .06, W, { p: [0, H + .58, 0], r: [HP, 0, 0] }), cyl(.74, .46, .3, 32, W, { p: [0, H + .78, 0] }), box(1.42, .22, 1.42, W, { p: [0, H + 1.0, 0] })]);
}

/* ---------- the bitcoin sign, as a thick gold letter ---------- */
export function btcGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(0, 1); s.lineTo(.36, 1);
  s.bezierCurveTo(.58, 1, .65, .86, .65, .75); s.bezierCurveTo(.65, .63, .57, .56, .5, .53);
  s.bezierCurveTo(.62, .5, .71, .41, .71, .28); s.bezierCurveTo(.71, .09, .55, 0, .4, 0); s.lineTo(0, 0);
  const h1 = new THREE.Path(); h1.moveTo(.2, .6); h1.lineTo(.33, .6); h1.bezierCurveTo(.4, .6, .44, .64, .44, .71); h1.bezierCurveTo(.44, .77, .41, .82, .33, .82); h1.lineTo(.2, .82); h1.lineTo(.2, .6);
  const h2 = new THREE.Path(); h2.moveTo(.2, .18); h2.lineTo(.36, .18); h2.bezierCurveTo(.45, .18, .5, .22, .5, .31); h2.bezierCurveTo(.5, .39, .46, .44, .36, .44); h2.lineTo(.2, .44); h2.lineTo(.2, .18);
  s.holes.push(h1, h2);
  const tick = (x, y) => { const t = new THREE.Shape(); t.moveTo(x, y); t.lineTo(x + .1, y); t.lineTo(x + .1, y + .15); t.lineTo(x, y + .15); t.lineTo(x, y); return t; };
  const g = new THREE.ExtrudeGeometry([s, tick(.13, 1), tick(.34, 1), tick(.13, -.15), tick(.34, -.15)], { depth: .2, bevelEnabled: true, bevelThickness: .035, bevelSize: .028, bevelSegments: 2, curveSegments: 7 });
  g.translate(-.355, -.5, -.1);
  // the lean of the logo
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) * .12);
  g.computeVertexNormals();
  return g;
}

/* ---------- a red door standing by itself ---------- */
export function buildDoor({ portal = false } = {}) {
  const g = new THREE.Group(), W = .92, H = 2.06;
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: .5 });
  const red = new THREE.MeshPhysicalMaterial({ color: 0xc8141c, roughness: .32, clearcoat: .6, clearcoatRoughness: .2 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: .25 });
  const frame = new THREE.Mesh(merge([box(.1, H + .1, .16, '#fff', { p: [-W / 2 - .05, (H + .1) / 2, 0] }), box(.1, H + .1, .16, '#fff', { p: [W / 2 + .05, (H + .1) / 2, 0] }), box(W + .2, .1, .16, '#fff', { p: [0, H + .05, 0] }), box(W + .3, .04, .3, '#fff', { p: [0, .02, 0] })]), white);
  g.add(frame);
  const hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, 0); g.add(hinge);
  const slabG = [box(W, H, .05, '#fff', { p: [W / 2, H / 2, 0] })];
  for (const [y, h] of [[1.5, .78], [.6, .78]]) for (const x of [.25, .67]) for (const z of [.028, -.028]) slabG.push(box(.3, h, .012, '#e2e2e2', { p: [x, y, z] }));
  const slab = new THREE.Mesh(merge(slabG), red); red.vertexColors = true; hinge.add(slab);
  const knob = new THREE.Mesh(merge([sph(.04, '#fff', { p: [W - .09, 1.02, .07] }), sph(.04, '#fff', { p: [W - .09, 1.02, -.07] }), cyl(.012, .012, .14, 8, '#fff', { p: [W - .09, 1.02, 0], r: [HP, 0, 0] })]), gold); hinge.add(knob);
  let pm = null;
  if (portal) {
    pm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: SHARED.uTime, uK: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: FRACTAL + 'uniform float uTime, uK; varying vec2 vUv; void main(){ vec2 p = (vUv - .5) * vec2(.9, 2.) * (1.5 + .5 * sin(uTime * .13)) + vec2(sin(uTime * .07), uTime * .05); vec3 c = psyFractal(p, uTime); gl_FragColor = vec4(c * 2.4 * uK, 1.); }' });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(W, H), pm); pl.position.set(0, H / 2, 0); g.add(pl);
  }
  for (const m of [frame, slab, knob]) { m.castShadow = true; m.receiveShadow = true; }
  g.userData = { hinge, portal: pm };
  return g;
}

/* ---------- chrome sphere in a gold gyroscope ---------- */
export function buildSphere() {
  const g = new THREE.Group();
  const chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .02, envMapIntensity: 1.25 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: .2 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.05, 48, 32), chrome); ball.position.y = 2.0; g.add(ball);
  const rings = [];
  for (const [R, ax] of [[1.5, [1, 0, 0]], [1.72, [0, 0, 1]], [1.94, [1, 0, 1]]]) { const piv = new THREE.Group(); piv.position.y = 2.0; const r = new THREE.Mesh(new THREE.TorusGeometry(R, .04, 8, 72), gold); piv.add(r); g.add(piv); rings.push({ piv, ax: new THREE.Vector3(...ax).normalize(), r }); }
  const ped = new THREE.Mesh(merge([cyl(.5, .62, .26, 32, '#fff', { p: [0, .13, 0] }), cyl(.1, .16, .64, 16, '#fff', { p: [0, .58, 0] })]), new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: .42 })); g.add(ped);
  for (const m of [ball, ped, ...rings.map(r => r.r)]) { m.castShadow = true; m.receiveShadow = true; }
  g.userData = { ball, rings, chrome };
  return g;
}

/* ---------- the old computer ---------- */
export function buildCRT() {
  const g = new THREE.Group(), B = '#d9d2bd', D = '#b9b29c';
  const body = new THREE.Mesh(merge([
    rbox(.6, .5, .2, .03, B, { p: [0, .86, .14] }), rbox(.5, .42, .36, .05, B, { p: [0, .86, -.12] }), box(.5, .4, .012, '#1b1b22', { p: [0, .87, .243] }),
    cyl(.1, .16, .08, 20, D, { p: [0, .58, 0] }), rbox(.36, .04, .32, .015, D, { p: [0, .53, 0] }),
    // desktop case under the monitor, drive slots, keyboard
    rbox(.66, .16, .56, .02, B, { p: [0, .43, 0] }), box(.2, .012, .01, '#6a6658', { p: [-.14, .47, .281] }), box(.2, .03, .01, '#8a8674', { p: [-.14, .42, .281] }), box(.03, .03, .012, '#3ad86a', { p: [.24, .44, .281] }),
    rbox(.6, .035, .22, .012, B, { p: [0, .37, .48], r: [.09, 0, 0] }),
    // plinth
    box(1.0, .35, 1.3, '#f3efe6', { p: [0, .175, .12] }),
  ]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }));
  body.castShadow = true; body.receiveShadow = true; g.add(body);
  const keys = ctex(256, 96, (c, w, h) => { c.fillStyle = '#cfc8b3'; c.fillRect(0, 0, w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 15; x++) { c.fillStyle = (x + y * 3) % 11 === 0 ? '#9d977f' : '#efe9d6'; c.fillRect(6 + x * 16.4, 6 + y * 17.4, 13.4, 14.2); } });
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(.56, .19), new THREE.MeshStandardMaterial({ map: keys, roughness: .7 })); kb.rotation.x = -HP + .09; kb.position.set(0, .39, .48); g.add(kb);
  const tex = ctex(256, 192, () => { }, { mips: false });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.47, .37), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.7, 1.7, 1.7) })); scr.position.set(0, .87, .25); g.add(scr);
  const glow = new THREE.PointLight(0x4a6cff, 2.2, 5, 2); glow.position.set(0, .9, .7); g.add(glow);
  const cv = tex.userData.canvas, c = cv.getContext('2d'), snow = c.createImageData(256, 192); let last = -1, R = rng(5);
  const sq = []; for (let i = 0; i < 9; i++) sq.push({ x: R() * 256, y: R() * 192, a: R() * 6.28, col: ['#ff4fd8', '#6dffb5', '#ffe14a', '#ff5a3a', '#7ab6ff'][i % 5], sp: .6 + R() });
  // screensaver: a question mark and squiggles, then the ticker, then static
  g.userData = { scr, glow, mode: 'idle', text: '$PSYOP', draw(t) {
    const f = Math.floor(t * 12); if (f === last) return; last = f;
    const ph = (t % 14);
    c.fillStyle = '#1414a8'; c.fillRect(0, 0, 256, 192);
    for (const s of sq) { const x = (s.x + Math.sin(t * s.sp + s.a) * 30 + 256) % 256, y = (s.y + Math.cos(t * s.sp * .8 + s.a) * 24 + 192) % 192; c.strokeStyle = s.col; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 10, y); c.quadraticCurveTo(x - 3, y - 12 * Math.sin(t * 3 + s.a), x + 3, y); c.quadraticCurveTo(x + 8, y + 10, x + 14, y - 3); c.stroke(); }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (this.mode === 'ca' || ph > 9) {
      c.fillStyle = '#000a'; c.fillRect(0, 60, 256, 72); c.font = 'italic 700 46px Tinos, "Times New Roman", serif'; c.fillStyle = '#ffe14a'; c.fillText(this.text, 128, 92);
      c.font = '20px VT323, monospace'; c.fillStyle = '#fff'; c.fillText(f % 12 < 8 ? 'NOTHING IS REAL_' : 'NOTHING IS REAL', 128, 120);
    } else {
      c.font = '700 150px Tinos, "Times New Roman", serif'; c.fillStyle = '#0a0a55'; c.fillText('?', 134, 104 + Math.sin(t * 2) * 6); c.fillStyle = '#ffe14a'; c.fillText('?', 128, 98 + Math.sin(t * 2) * 6);
    }
    if (ph > 13.4 || this.mode === 'static') { const d = snow.data; for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = Math.random() * 255; d[i + 3] = 255; } c.putImageData(snow, 0, 0); }
    c.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < 192; y += 3) c.fillRect(0, y, 256, 1);
    tex.needsUpdate = true;
  } };
  return g;
}

/* ---------- robot monks: saffron robes, a camera for a head ---------- */
const ROBES = [{ robe: '#f58a1a', shawl: '#a23a12' }, { robe: '#e9701a', shawl: '#7c2812' }, { robe: '#8f2318', shawl: '#5e1410' }];
function robeGeo(v, seed) {
  const R = rng(seed), f1 = R() * 6.28, f2 = R() * 6.28;
  const prof = [[.37, 0], [.365, .05], [.335, .34], [.3, .74], [.265, 1.04], [.25, 1.22], [.255, 1.36], [.24, 1.47], [.17, 1.55], [.085, 1.6], [.07, 1.67]].map(([r, y]) => new THREE.Vector2(r, y));
  const shape = (g, shawl) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(x, z), r = Math.hypot(x, z);
      const amp = (shawl ? .1 : .13) * (.25 + .75 * smooth(clamp((1.45 - y) / 1.3, 0, 1)));
      const pl = Math.sin(a * 9 + f1 + Math.sin(y * 2.6 + f2) * .7), pl2 = Math.sin(a * 17 + f2 + y * 1.7);
      let k = 1 + amp * (Math.sign(pl) * Math.pow(Math.abs(pl), .6) * .62 + pl2 * .38);
      // hands folded under the cloth, in front
      if (!shawl) k += .16 * Math.exp(-((a / .55) ** 2)) * Math.exp(-(((y - 1.06) / .13) ** 2));
      const s = smooth(clamp((y - .95) / .5, 0, 1)); x = Math.sin(a) * r * k * lerp(1, 1.3, s); z = Math.cos(a) * r * k * lerp(1, .84, s);
      if (shawl) y -= (.2 * (.5 + .5 * Math.sin(a + .9)) + .04 * Math.sin(a * 5 + f1)) * (1 - smooth(clamp((y - .62) / .5, 0, 1)));
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals(); return g;
  };
  const robe = shape(new THREE.LatheGeometry(prof, 96), false);
  const sp = prof.filter(q => q.y >= .7).map(q => new THREE.Vector2(q.x + .022, q.y + .012)); sp.unshift(new THREE.Vector2(.335, .62));
  const shawl = shape(new THREE.LatheGeometry(sp, 84, .62, Math.PI * 2 - 1.24), true);
  return merge([paint(robe, v.robe), paint(shawl, v.shawl)]);
}
let HEAD = null;
function headGeos() {
  if (HEAD) return HEAD;
  const Wt = '#f1efe8', Dk = '#22232b', Or = '#f26a1b', Md = '#8d9099';
  const shell = merge([
    rbox(.25, .2, .3, .035, Wt, { p: [0, 0, 0] }), box(.012, .12, .2, Or, { p: [.127, 0, -.01] }), box(.012, .12, .2, Or, { p: [-.127, 0, -.01] }),
    box(.22, .012, .13, Wt, { p: [0, .112, .19], r: [.1, 0, 0] }),
    sph(.105, Dk, { p: [0, .09, -.03], s: [1, .62, 1.1] }), cyl(.055, .055, .03, 20, Md, { p: [.14, -.01, -.03], r: [0, 0, HP] }), cyl(.055, .055, .03, 20, Md, { p: [-.14, -.01, -.03], r: [0, 0, HP] }),
    cyl(.082, .09, .1, 28, Dk, { p: [0, -.005, .19], r: [HP, 0, 0] }), cyl(.092, .092, .028, 28, Or, { p: [0, -.005, .245], r: [HP, 0, 0] }), cyl(.07, .082, .03, 28, Dk, { p: [0, -.005, .262], r: [HP, 0, 0] }),
    cyl(.006, .006, .2, 6, Md, { p: [.07, .2, -.1] }), sph(.014, Or, { p: [.07, .3, -.1] }, 8, 6),
    // neck and cables
    cyl(.034, .04, .2, 12, Dk, { p: [0, -.19, -.02] }), cyl(.01, .01, .2, 6, Md, { p: [.05, -.19, -.05], r: [.1, 0, .12] }), cyl(.01, .01, .2, 6, Md, { p: [-.05, -.19, -.05], r: [.1, 0, -.12] }),
    // the eyelet the string ties to
    tor(.026, .007, Md, { p: [0, .168, -.03] }, 6, 16),
  ]);
  HEAD = { shell, glass: xf(new THREE.CircleGeometry(.066, 28), { p: [0, -.005, .2775] }), led: xf(new THREE.SphereGeometry(.011, 8, 6), { p: [.085, .065, .152] }) };
  return HEAD;
}
export const MONK_TOP = 2.05;
export function buildMonk(i, mats) {
  const root = new THREE.Group(), piv = new THREE.Group(), v = ROBES[i % ROBES.length];
  root.add(piv); piv.position.y = MONK_TOP;                       // swings from the string, at the top of the head
  const body = new THREE.Mesh(robeGeo(v, 100 + i * 7), mats.cloth); body.position.y = -MONK_TOP; piv.add(body);
  const head = new THREE.Group(); head.position.set(0, 1.87 - MONK_TOP, .02); piv.add(head);
  const H = headGeos();
  const shell = new THREE.Mesh(H.shell, mats.shell), glass = new THREE.Mesh(H.glass, mats.glass), led = new THREE.Mesh(H.led, mats.led);
  head.add(shell, glass, led);
  for (const m of [body, shell]) { m.castShadow = true; m.receiveShadow = true; }
  return { root, piv, body, head, led, ph: i * 1.7 + .3, yaw: 0, look: 0, hang: 0, vel: new THREE.Vector3(), sw: new THREE.Vector2() };
}
export function monkMats() {
  const cloth = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .82, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color('#ffb46a'), side: THREE.DoubleSide });
  const shell = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: .1, clearcoat: .5, clearcoatRoughness: .25 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x05060a, roughness: .04, metalness: .9, clearcoat: 1, envMapIntensity: 2.2, emissive: 0x1a3cff, emissiveIntensity: .25 });
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .3, .2) });
  return { cloth, shell, glass, led };
}

/* ---------- the hands: white machine hands, big as buildings ---------- */
// Local space: fingers point along -Z, the palm faces -Y, the thumb sits on +X (mirrored for the other hand).
export function buildHand(mirror = false) {
  const root = new THREE.Group(), Wt = '#f4f3ee', Dk = '#23242c', Or = '#f26a1b', Gy = '#b9bcc6';
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .36, metalness: .05, clearcoat: .55, clearcoatRoughness: .3 });
  const mk = (geo, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const sx = mirror ? -1 : 1;
  mk(merge([
    rbox(1.04, .27, 1.08, .09, Wt, { p: [0, 0, 0] }), rbox(.8, .06, .78, .025, Gy, { p: [0, .15, .02] }), box(.5, .02, .05, Or, { p: [0, .185, -.22] }), box(.5, .02, .05, Or, { p: [0, .185, .2] }),
    rbox(.9, .04, .9, .02, Dk, { p: [0, -.14, 0] }),
    // wrist, forearm
    cyl(.33, .36, .3, 24, Dk, { p: [0, .0, .68], r: [HP, 0, 0] }), cyl(.3, .33, .16, 24, Or, { p: [0, 0, .86], r: [HP, 0, 0] }),
    cyl(.42, .3, 3.2, 24, Wt, { p: [0, 0, 2.52], r: [HP, 0, 0] }), cyl(.435, .435, .1, 24, Gy, { p: [0, 0, 1.6], r: [HP, 0, 0] }), cyl(.455, .455, .1, 24, Gy, { p: [0, 0, 3.0], r: [HP, 0, 0] }),
    cyl(.46, .42, 5.5, 24, Wt, { p: [0, 0, 6.85], r: [HP, 0, 0] }),
  ]), root);
  const fingers = [];
  const mkFinger = (bx, bz, len, th, yaw, name) => {
    const k0 = new THREE.Group(); k0.position.set(bx * sx, -.01, bz); k0.rotation.y = yaw * sx; root.add(k0);
    const segs = [.44, .32, .26].map(f => f * len), joints = []; let parent = k0, t = th;
    for (let j = 0; j < 3; j++) {
      const jg = new THREE.Group(); if (j) jg.position.z = -segs[j - 1]; parent.add(jg); joints.push(jg);
      const L = segs[j];
      mk(merge([rbox(t, t * .92, L - .07, t * .22, Wt, { p: [0, 0, -L / 2 - .01] }), sph(t * .5, j ? Dk : Or, { p: [0, 0, 0] }, 14, 10), box(t * .7, .012, L * .5, Gy, { p: [0, t * .47, -L / 2] }),
        ...(j === 2 ? [sph(t * .46, Dk, { p: [0, -.01, -L + .01] }, 12, 8)] : [])]), jg);
      parent = jg; t *= .88;
    }
    const tip = new THREE.Object3D(); tip.position.set(0, -th * .3, -segs[2] + .02); parent.add(tip);
    fingers.push({ name, joints, tip, base: 0, ph: fingers.length * 1.37 + (mirror ? 2.1 : 0), k0 });
  };
  mkFinger(-.39, -.5, 1.18, .19, .13, 'index'); mkFinger(-.13, -.54, 1.3, .2, .04, 'middle'); mkFinger(.13, -.53, 1.2, .19, -.05, 'ring'); mkFinger(.38, -.47, .96, .168, -.16, 'pinky');
  // thumb: out to the side, two long joints
  { const k0 = new THREE.Group(); k0.position.set(-.5 * sx, -.02, .16); k0.rotation.set(0, .95 * sx, 0); root.add(k0);
    const joints = []; let parent = k0, t = .235; const segs = [.42, .36, .3];
    for (let j = 0; j < 3; j++) { const jg = new THREE.Group(); if (j) jg.position.z = -segs[j - 1]; parent.add(jg); joints.push(jg); const L = segs[j];
      mk(merge([rbox(t, t * .92, L - .06, t * .22, Wt, { p: [0, 0, -L / 2 - .01] }), sph(t * .56, j ? Dk : Or, { p: [0, 0, 0] }, 14, 10), ...(j === 2 ? [sph(t * .46, Dk, { p: [0, -.01, -L + .01] }, 12, 8)] : [])]), jg); parent = jg; t *= .88; }
    const tip = new THREE.Object3D(); tip.position.set(0, -.07, -segs[2] + .02); parent.add(tip);
    fingers.push({ name: 'thumb', joints, tip, base: 0, ph: 5.1 + (mirror ? 1.3 : 0), k0 }); }
  return { root, fingers, mat };
}

/* ---------- strings: ribbons that always face the camera, never thinner than a pixel or so ---------- */
export class Strings {
  constructor(max = 24, seg = 12) {
    this.max = max; this.seg = seg; this.n = 0; const V = max * (seg + 1) * 2;
    this.pos = new Float32Array(V * 3); this.dir = new Float32Array(V * 3); const side = new Float32Array(V), u = new Float32Array(V), id = new Float32Array(V), idx = [];
    for (let s = 0; s < max; s++) for (let k = 0; k <= seg; k++) for (let e = 0; e < 2; e++) { const i = (s * (seg + 1) + k) * 2 + e; side[i] = e ? 1 : -1; u[i] = k / seg; id[i] = s; }
    for (let s = 0; s < max; s++) for (let k = 0; k < seg; k++) { const a = (s * (seg + 1) + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aDir', new THREE.BufferAttribute(this.dir, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setAttribute('aU', new THREE.BufferAttribute(u, 1)); g.setAttribute('aId', new THREE.BufferAttribute(id, 1)); g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uW: { value: .022 }, uPx: { value: 1.5 }, uResY: { value: 800 }, uCol: { value: new THREE.Color(1.5, .05, .08) }, uPulse: { value: new THREE.Color(3.2, 2.6, 2.2) } }]),
      vertexShader: `attribute vec3 aDir; attribute float aSide, aU, aId; uniform float uW, uPx, uResY; varying float vU, vId, vS, vA;
        #include <common>
        #include <fog_pars_vertex>
        void main(){
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
          vec3 tv = normalize(mat3(modelViewMatrix) * aDir);
          vec3 sd = cross(tv, normalize(mvPosition.xyz)); float sl = length(sd); sd = sl > 1e-4 ? sd / sl : vec3(1., 0., 0.);
          float px = -mvPosition.z * 2. / (projectionMatrix[1][1] * uResY);
          float hw = max(uW, px * uPx);
          vA = clamp(uW / hw, .35, 1.);
          mvPosition.xyz += sd * aSide * hw;
          gl_Position = projectionMatrix * mvPosition; vU = aU; vId = aId; vS = aSide;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime; uniform vec3 uCol, uPulse; varying float vU, vId, vS, vA;
        #include <common>
        #include <fog_pars_fragment>
        void main(){
          float pulse = smoothstep(.94, 1., fract(vU * 2.5 - uTime * .55 + vId * .37));
          vec3 c = uCol * (.82 + .18 * sin(vU * 140.)) + uPulse * pulse;
          float a = (1. - smoothstep(.45, 1., abs(vS))) * mix(vA, 1., pulse);
          gl_FragColor = vec4(c, a);
          #include <fog_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3;
    this.list = [];
  }
  add(o) { o.i = this.list.length; o.a = o.a || new THREE.Vector3(); o.b = o.b || new THREE.Vector3(); o.slack = o.slack || 0; o.ph = o.ph ?? o.i * 1.9; this.list.push(o); this.geo.setDrawRange(0, this.list.length * this.seg * 6); return o; }
  // lay every string from a to b with a little sway, and more belly when it hangs slack
  update(t) {
    const S = this.seg, P = this.pos, D = this.dir; this.mat.uniforms.uTime.value = t;
    for (const s of this.list) {
      const ax = s.a.x, ay = s.a.y, az = s.a.z, bx = s.b.x, by = s.b.y, bz = s.b.z, len = Math.hypot(bx - ax, by - ay, bz - az);
      const sw = (.012 + s.slack * .5) * len, wx = Math.sin(t * .7 + s.ph) * sw + s.slack * len * .25, wz = Math.cos(t * .53 + s.ph * 1.3) * sw;
      let px = ax, py = ay, pz = az;
      for (let k = 0; k <= S; k++) {
        const u = k / S, b = Math.sin(Math.PI * u), x = lerp(ax, bx, u) + wx * b, y = lerp(ay, by, u) - s.slack * len * .5 * b, z = lerp(az, bz, u) + wz * b;
        const u2 = Math.min(1, u + 1 / S), b2 = Math.sin(Math.PI * u2);
        let dx = lerp(ax, bx, u2) + wx * b2 - x, dy = lerp(ay, by, u2) - s.slack * len * .5 * b2 - y, dz = lerp(az, bz, u2) + wz * b2 - z;
        if (k === S) { dx = x - px; dy = y - py; dz = z - pz; }
        const i = (s.i * (S + 1) + k) * 6;
        P[i] = P[i + 3] = x; P[i + 1] = P[i + 4] = y; P[i + 2] = P[i + 5] = z; D[i] = D[i + 3] = dx; D[i + 1] = D[i + 4] = dy; D[i + 2] = D[i + 5] = dz;
        px = x; py = y; pz = z;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.aDir.needsUpdate = true;
  }
}
