// Everything on the plateau and how it moves: the avenue of columns, the floating bitcoin signs,
// the row of monks hanging from the fingers of two hands in the sky, the doors, the sphere, the computer.
import * as THREE from 'three';
import { TEX, SHARED, rng, rand, clamp, lerp, smooth, damp } from './fx.js';
import { columnGeo, btcGeo, buildDoor, buildSphere, buildCRT, buildMonk, monkMats, buildHand, Strings, COL_H, MONK_TOP } from './props.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
export const SPOT = { cat: new THREE.Vector3(.7, 0, 3.4), crt: new THREE.Vector3(-4.6, 0, 1.6), sphere: new THREE.Vector3(5.2, 0, .2), door: new THREE.Vector3(-10.5, 0, -3.5), gap: new THREE.Vector3() };
const HAND_S = 6.5;

export class Stage {
  constructor(world, renderer) {
    this.world = world; const scene = this.scene = world.scene; this.t = 0; this.stare = 0; this.stareT = 0; this.pull = 0;
    const R = rng(2026);
    /* ----- columns down the middle of the world, a gold sign turning over each ----- */
    const cg = columnGeo(), colMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .4 });
    const colZ = [7, -5, -17, -29, -41, -53], cols = this.cols = new THREE.InstancedMesh(cg, colMat, colZ.length * 2); cols.castShadow = true; cols.receiveShadow = true;
    this.gold = new THREE.MeshStandardMaterial({ color: 0xffb81f, metalness: 1, roughness: .2, emissive: 0x4a2600, emissiveIntensity: .35 });
    const bg = this.btcG = btcGeo(); this.coins = [];
    colZ.forEach((z, i) => [-1, 1].forEach((sd, k) => {
      const x = sd * 8.2; _m.makeTranslation(x, 0, z); cols.setMatrixAt(i * 2 + k, _m);
      this.addCoin(x, COL_H + 1.25, z, 1.55, { spin: .5 * sd, bob: .12, ph: i * 1.1 + k });
    }));
    cols.instanceMatrix.needsUpdate = true; cols.frustumCulled = false; scene.add(cols);
    /* ----- loose signs adrift in the air ----- */
    for (let i = 0; i < 9; i++) { const a = R() * 6.283; this.addCoin((R() - .5) * 30, 3.2 + R() * 9, -26 + R() * 28, .7 + R() * 1.5, { spin: (R() - .5) * 1.6, bob: .3 + R() * .5, ph: R() * 9, tilt: (R() - .5) * .7, drift: .2 + R() * .5, ring: i % 3 === 0 }); }
    /* ----- props ----- */
    this.crt = buildCRT(); this.crt.position.copy(SPOT.crt); this.crt.rotation.y = .62; scene.add(this.crt);
    this.sphere = buildSphere(); this.sphere.position.copy(SPOT.sphere); scene.add(this.sphere);
    this.doors = [];
    for (const [x, z, ry, portal, open] of [[SPOT.door.x, SPOT.door.z, .75, true, 1.15], [12.5, -22, -.5, false, 0], [-15, -33, .3, false, .35], [19, -47, -.9, false, 0]]) {
      const d = buildDoor({ portal }); d.position.set(x, 0, z); d.rotation.y = ry; d.scale.setScalar(1.25); d.userData.open = open; d.userData.hinge.rotation.y = -open; scene.add(d); this.doors.push(d);
    }
    /* ----- the hands ----- */
    this.hands = [];
    for (const [mirror, x, y, z, pitch, roll] of [[true, 5.9, 17.2, -17.6, .2, -.1], [false, -5.9, 15.4, -16.2, .16, .12]]) {
      const h = buildHand(mirror); h.root.scale.setScalar(HAND_S); h.root.position.set(x, y, z); h.root.rotation.set(pitch, Math.PI, roll);
      h.home = h.root.position.clone(); h.pitch = pitch; h.roll = roll; h.ph = mirror ? 0 : 1.9; scene.add(h.root); this.hands.push(h);
      // the forearm goes up into its own cloud
      for (let i = 0; i < 7; i++) world.clouds.mk(x * 1.3 + (R() - .5) * 26, 30 + R() * 14, z - 40 - R() * 30, 26 + R() * 22, .88, .3 + R() * .5);
    }
    this.strings = new Strings(16, 12); scene.add(this.strings.mesh);
    /* ----- monks under the fingers; one finger holds nothing but a cut string ----- */
    this.mats = monkMats(); this.monks = []; this.pups = [];
    this.poseHands(0, 0, true); scene.updateMatrixWorld(true);
    let mi = 0;
    for (const h of this.hands) for (const f of h.fingers) {
      f.tip.getWorldPosition(_v);
      const st = this.strings.add({ ph: R() * 9 }); f.string = st;
      if (f.name === 'thumb') {
        // thumbs dangle a coin each, low, in front of the row
        const L = _v.y - (4.4 + (h === this.hands[0] ? 1.6 : 0)); const c = this.addCoin(_v.x, _v.y - L, _v.z, 1.7, { spin: .9, bob: 0, ph: R() * 9, hung: true, ring: true });
        this.pups.push({ kind: 'coin', f, st, L, coin: c, pos: new THREE.Vector3(_v.x, _v.y - L, _v.z), vel: new THREE.Vector3() });
      } else if (h === this.hands[0] && f.name === 'index') {
        // the empty place in the row
        SPOT.gap.set(_v.x, 0, _v.z); const L = _v.y - 3.1;
        this.pups.push({ kind: 'cut', f, st, L, pos: new THREE.Vector3(_v.x, _v.y - L, _v.z), vel: new THREE.Vector3() });
      } else {
        const m = buildMonk(mi++, this.mats); m.root.position.set(_v.x, .05, _v.z); m.root.rotation.y = Math.PI + (R() - .5) * .5; scene.add(m.root); this.monks.push(m);
        const L = _v.y - (MONK_TOP + .16);
        this.pups.push({ kind: 'monk', f, st, L, monk: m, pos: new THREE.Vector3(_v.x, .05, _v.z), vel: new THREE.Vector3(), home: new THREE.Vector3(_v.x, 0, _v.z) });
      }
    }
    this.coinMesh = new THREE.InstancedMesh(bg, this.gold, this.coins.length); this.coinMesh.castShadow = true; this.coinMesh.frustumCulled = false; scene.add(this.coinMesh);
    const ringG = new THREE.TorusGeometry(.78, .055, 8, 48); this.ringMesh = new THREE.InstancedMesh(ringG, this.gold, this.coins.filter(c => c.ring).length); this.ringMesh.castShadow = true; this.ringMesh.frustumCulled = false; scene.add(this.ringMesh);
    this.update(0, 0);
  }
  addCoin(x, y, z, s, o = {}) { const c = { p: new THREE.Vector3(x, y, z), home: new THREE.Vector3(x, y, z), s, spin: 0, bob: 0, ph: 0, tilt: 0, drift: 0, ring: false, hung: false, rot: 0, ...o }; this.coins.push(c); return c; }
  // curl the fingers: a slow breathing of the whole hand plus the odd sharp tug
  poseHands(t, dt, neutral = false) {
    for (const h of this.hands) {
      const br = neutral ? 0 : Math.sin(t * .35 + h.ph);
      h.root.position.set(h.home.x + Math.sin(t * .21 + h.ph) * .5, h.home.y + br * .45 + this.pull * 1.2, h.home.z + Math.cos(t * .17 + h.ph) * .4);
      h.root.rotation.set(h.pitch + br * .025, Math.PI + Math.sin(t * .13 + h.ph) * .04, h.roll + Math.sin(t * .19 + h.ph * 2) * .03);
      for (const f of h.fingers) {
        const tug = Math.pow(Math.max(0, Math.sin(t * .43 + f.ph * 2.3)), 14);       // brief, now and then
        const c = (f.name === 'thumb' ? .2 : .34 + (f.name === 'pinky' ? .05 : 0)) + (neutral ? 0 : Math.sin(t * .5 + f.ph) * .05 - tug * .14 - this.pull * .16);
        f.curl = c;
        f.joints[0].rotation.x = -c * 1.05; f.joints[1].rotation.x = -c * .95; f.joints[2].rotation.x = -c * .7;
      }
    }
  }
  // all the cameras turn to look at you
  lookAtViewer(sec = 3) { this.stareT = sec; }
  // the hands lift: everything on a string goes up with them
  tug() { this.pullT = 1; }
  update(dt, t) {
    this.t = t; const cam = this.world.cam;
    this.stareT = Math.max(0, this.stareT - dt); this.stare = damp(this.stare, this.stareT > 0 ? 1 : 0, this.stareT > 0 ? 5 : 1.6, dt);
    this.pullT = Math.max(0, (this.pullT || 0) - dt * .45); this.pull = damp(this.pull, Math.sin(Math.min(1, this.pullT * 1.4) * Math.PI) * .9, 4, dt);
    this.poseHands(t, dt);
    for (const hd of this.hands) hd.root.updateMatrixWorld(true);
    const h = Math.min(dt, .033);
    for (const p of this.pups) {
      p.f.tip.getWorldPosition(_v); p.st.a.copy(_v);
      // a weight on a string: follows the fingertip sideways with a lag, hangs at string length unless the floor stops it
      const om = 1.25, zeta = .12;
      p.vel.x += ((_v.x - p.pos.x) * om * om - p.vel.x * 2 * zeta * om) * h; p.vel.z += ((_v.z - p.pos.z) * om * om - p.vel.z * 2 * zeta * om) * h;
      p.pos.x += p.vel.x * h; p.pos.z += p.vel.z * h;
      let y = _v.y - p.L, slack = 0;
      if (p.kind === 'monk') {
        y -= MONK_TOP;
        if (y < 0) { slack = clamp(-y / p.L, 0, .2); y = 0; }
        p.pos.y = damp(p.pos.y, y, 14, dt);
        const m = p.monk; m.root.position.copy(p.pos);
        // the body swings under the head
        const ax = clamp(-p.vel.z * .09, -.2, .2) + Math.sin(t * 1.3 + m.ph) * .012, az = clamp(p.vel.x * .09, -.2, .2) + Math.sin(t * 1.1 + m.ph * 1.7) * .012;
        m.sw.x = damp(m.sw.x, ax, 3, dt); m.sw.y = damp(m.sw.y, az, 3, dt); m.piv.rotation.set(m.sw.x, 0, m.sw.y);
        // heads pan like security cameras; on cue, every one of them finds the viewer
        _w.copy(cam.position); m.root.worldToLocal(_w); const toCam = Math.atan2(_w.x, _w.z);
        const scan = Math.sin(t * .45 + m.ph) * .7 + Math.sin(t * .17 + m.ph * 2.1) * .3;
        // turn the short way round, and keep turning the same way while the viewer is right behind
        let dy = toCam - m.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        m.yaw = damp(m.yaw, lerp(scan, m.yaw + dy, this.stare), 4.5, dt);
        m.head.rotation.set(lerp(Math.sin(t * .3 + m.ph) * .08 - .1, Math.atan2(_w.y - 1.87, Math.hypot(_w.x, _w.z)) * -1, this.stare), m.yaw, 0);
        m.led.visible = ((t * 1.1 + m.ph) % 1) < .55;
        p.st.b.set(p.pos.x, p.pos.y + MONK_TOP + .01, p.pos.z);
      } else if (p.kind === 'coin') {
        p.pos.y = damp(p.pos.y, y, 10, dt); p.coin.p.copy(p.pos); p.st.b.set(p.pos.x, p.pos.y + .78 * p.coin.s * .72, p.pos.z);
      } else { p.pos.y = y; p.st.b.set(p.pos.x + Math.sin(t * .8) * .35, y + Math.sin(t * 1.3) * .08, p.pos.z + Math.cos(t * .63) * .3); slack = .035; }
      p.st.slack = damp(p.st.slack, slack, 6, dt);
    }
    this.strings.update(t);
    // coins
    let ri = 0;
    this.coins.forEach((c, i) => {
      c.rot += c.spin * dt;
      if (!c.hung) { c.p.y = c.home.y + Math.sin(t * .6 + c.ph) * c.bob; if (c.drift) { c.p.x = c.home.x + Math.sin(t * .11 * c.drift + c.ph) * 2.2; c.p.z = c.home.z + Math.cos(t * .09 * c.drift + c.ph * 1.3) * 1.6; } }
      _q.setFromEuler(_e.set(c.tilt ? Math.sin(t * .4 + c.ph) * c.tilt : 0, c.rot + c.ph, c.tilt * .5));
      _m.compose(c.p, _q, _s.setScalar(c.s)); this.coinMesh.setMatrixAt(i, _m);
      if (c.ring) this.ringMesh.setMatrixAt(ri++, _m);
    });
    this.coinMesh.instanceMatrix.needsUpdate = true; this.ringMesh.instanceMatrix.needsUpdate = true;
    // sphere gyroscope
    const S = this.sphere.userData; S.rings.forEach((r, i) => r.piv.rotateOnAxis(r.ax, dt * (.5 + i * .23) * (i % 2 ? -1 : 1)));
    S.ball.position.y = 2.0 + Math.sin(t * .8) * .06;
    this.crt.userData.draw(t);
  }
}
