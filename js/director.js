// The director: camera shots, the story beats of the FEED section, and the two side sections (FILE, PROOF).
import * as THREE from 'three';
import { clamp, lerp, ease, smooth, damp, rand } from './fx.js';
import { SPOT } from './stage.js';

const _p = new THREE.Vector3(), _l = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _u = new THREE.Vector3();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Director {
  constructor(world, stage, cat, hooks = {}) {
    this.world = world; this.stage = stage; this.cat = cat; this.hooks = hooks; this.t = 0;
    const g = SPOT.gap, c = SPOT.cat, crt = SPOT.crt, door = SPOT.door;
    const coin = stage.pups.find(p => p.kind === 'coin').pos;
    // where the cat can stand: position + which way he faces (0 = toward the usual camera, +Z)
    this.spots = {
      home: { p: c.clone(), yaw: -.12 },
      gapFront: { p: V(g.x, 0, g.z), yaw: .15 },
      gapBack: { p: V(g.x, 0, g.z), yaw: Math.PI - .1 },
      crt: { p: V(crt.x + 1.15, 0, crt.z + .95), yaw: -.25 },
      door: { p: V(door.x + 1.45, 0, door.z + 1.5), yaw: .95 },
    };
    // shots: p = camera, l = look-at, d = slow drift per second, pp/pl/pfov = tall-screen versions
    this.shots = {
      hero: { p: [-.85, .66, 7.1], l: [.4, 2.0, 0], fov: 56, d: [.02, .004, -.05], pp: [-.1, .7, 8.7], pl: [.75, 3.0, 0], pfov: 80 },
      // down the row, long lens: backs of heads, until they turn
      row: { p: [-12.9, 1.95, g.z + 1.9], l: [-2.3, 1.78, g.z + 1.1], fov: 24, d: [.2, 0, -.015], dl: [.05, 0, 0], pp: [-17.2, 2.0, g.z + 1.72], pfov: 27 },
      up: { p: [g.x + .8, .45, g.z + 5.8], l: [g.x - .25, 2.25, g.z], fov: 78, d: [-.03, 0, -.04], pp: [g.x + .4, .45, g.z + 5.3], pl: [g.x - .2, 3.3, g.z], pfov: 98 },
      coin: { p: [.4, 2.2, g.z + .8], l: [.3, 5.4, g.z - 5.8], fov: 52, d: [-.04, .02, -.06], pp: [coin.x + 1.1, 1.9, g.z + 2.6], pl: [coin.x, coin.y + .4, coin.z], pfov: 62 },
      mega: { p: [.4, 1.7, g.z + 6.8], l: [.4, 4.8, g.z - 21], fov: 46, d: [0, .012, -.07], pp: [.4, 1.8, g.z + 12.2], pl: [.4, 7, g.z - 21], pfov: 64 },
      wide: { p: [-15, 8.5, 15], l: [0, 5.5, -8], fov: 48, d: [.16, -.02, -.1], pp: [-12, 8, 20], pl: [0, 6.5, -8], pfov: 70 },
      file: { p: [crt.x + 2.5, .85, crt.z + 3.4], l: [crt.x + .5, .72, crt.z + .3], fov: 38, d: [.02, 0, .01], off: .2, offY: .2, pp: [crt.x + 2.7, .9, crt.z + 4.1], pfov: 52 },
      proof: { p: [door.x + 3.7, .8, door.z + 4.9], l: [door.x + .7, .95, door.z + .4], fov: 44, d: [-.03, 0, -.02], off: .2, offY: .2, pp: [door.x + 3.9, .85, door.z + 5.6], pfov: 60 },
      intro: { p: [0, 30, 26], l: [0, 12, -30], fov: 50, pfov: 70 },
    };
    // FEED: a scroll (or a few seconds) moves to the next beat
    this.beats = [
      { id: 'hero', shot: 'hero', cat: ['home', 'idle'], cap: 'you were never supposed to see this.', dur: 10, ev: [[1.4, 'bubble', 'psst.'], [3.4, 'anim', 'look'], [6.4, 'bubble', 'tap the hat.']] },
      { id: 'row', shot: 'row', cat: ['home', 'idle'], cap: 'they do not pray. they receive.', dur: 9, ev: [[3.0, 'stare', 4.2]] },
      { id: 'up', shot: 'up', cat: ['gapFront', 'look'], cap: 'every one of them hangs by a string.', dur: 9.5, ev: [[1.6, 'pull'], [2.2, 'bubble', 'that one was mine.']] },
      { id: 'coin', shot: 'coin', cat: ['gapFront', 'idle'], cap: 'even the money.', dur: 8, ev: [[2.5, 'pull']] },
      { id: 'mega', shot: 'mega', cat: ['gapBack', 'idle'], cap: 'somebody built the sky.', dur: 9.5, ev: [] },
      { id: 'wide', shot: 'wide', cat: ['gapBack', 'idle'], cap: 'one of us got out. wear the hat.', dur: 13, ev: [[.3, 'walk', 'home', 9.5], [10.4, 'bubble', 'wear the hat.']] },
    ];
    this.station = 'feed'; this.beat = 0; this.bt = 0; this.bi = 0; this.shot = 'hero'; this.shotT = 0; this.tr = null; this.auto = true; this.idle = 0;
    this.cur = { p: V(0, 2, 10), l: V(0, 2, 0), fov: 50, off: 0, offY: 0 };
    this.walk = null; this.events = []; this.busy = false;
    this.light = new THREE.PointLight(0xfff0dc, 0, 9, 1.6); world.scene.add(this.light);
  }
  later(t, f) { this.events.push({ t: this.t + t, f }); }
  // opening move: from high above the hands down to the cat
  intro(dur) {
    this.shot = 'intro'; this.shotT = 0; this.tr = null; const c = this.cur; c.fov = this.pose('intro', 0, c.p, c.l); c.off = 0; c.offY = 0;
    if (dur > 0) this.cut('hero', dur);
  }
  startFeed() { this.live = true; this.station = 'feed'; this.beat = 0; this.bt = 0; this.bi = 0; this.hooks.beat && this.hooks.beat(0, this.beats[0]); }
  wide() { return this.world.cam.aspect > 1.02; }
  // camera pose of a shot at time T into it
  pose(name, T, P, L) {
    const s = this.shots[name], w = this.wide(), k = Math.min(T, 14);
    P.set(...((!w && s.pp) || s.p)); L.set(...((!w && s.pl) || s.l));
    if (s.d) { P.x += s.d[0] * k; P.y += s.d[1] * k; P.z += s.d[2] * k; }
    if (s.dl) { L.x += s.dl[0] * k; L.y += s.dl[1] * k; L.z += s.dl[2] * k; }
    return w ? s.fov : (s.pfov || s.fov * 1.4);
  }
  cut(name, dur = 0) {
    if (dur > 0) this.tr = { k: 0, dur, p: this.cur.p.clone(), l: this.cur.l.clone(), fov: this.cur.fov, off: this.cur.off, offY: this.cur.offY };
    else { this.tr = null; this.hooks.glitch && this.hooks.glitch(.5); }
    this.shot = name; this.shotT = 0;
  }
  placeCat(spot, anim, pop = true) {
    const c = this.cat, s = this.spots[spot]; if (!c || !s) return;
    this.walk = null; this.spot = spot;
    // same place, new direction: just turn
    if (c.root.position.distanceTo(s.p) < .2 && c.root.visible) { c.yawT = s.yaw; if (anim && !this.busy) c.play(anim, { fade: .4 }); return; }
    const go = () => { c.root.position.copy(s.p); c.yaw = c.yawT = s.yaw; c.root.rotation.y = s.yaw; if (anim) c.play(anim, { fade: 0, force: true }); if (pop) { c.pop = .05; c.popT = 1; c.zap = 1; this.hooks.sfx && this.hooks.sfx('pop'); } };
    if (pop && c.root.visible) { c.popT = 0; this.later(.2, go); } else go();
  }
  walkTo(spot, dur) {
    const c = this.cat, s = this.spots[spot]; if (!c || !s) return;
    this.walk = { from: c.root.position.clone(), to: s.p.clone(), k: 0, dur, yawEnd: s.yaw }; this.spot = spot;
    c.yawT = Math.atan2(s.p.x - c.root.position.x, s.p.z - c.root.position.z); c.play('walk', { fade: .25, speed: 1.9 });
  }
  /* ----- FEED beats ----- */
  goBeat(i, { move = 1.6, user = false } = {}) {
    const n = this.beats.length; i = ((i % n) + n) % n; const b = this.beats[i], prev = this.beats[this.beat];
    this.beat = i; this.bt = 0; this.bi = 0; this.idle = user ? 0 : this.idle;
    // the cat is moved while the camera is elsewhere, or pops if he is in both shots
    const [spot, anim] = b.cat;
    if (spot !== this.spot) this.placeCat(spot, anim, move > 0 && this.catInShot(prev, b));
    else if (this.cat.name !== anim && !this.busy) this.cat.play(anim, { fade: .4 });
    this.cut(b.shot, move);
    this.hooks.beat && this.hooks.beat(i, b);
  }
  catInShot() { return false; }
  // scroll: returns false when there is no further beat (the caller moves to the next section)
  step(dir) {
    if (this.station !== 'feed') return false;
    const i = this.beat + dir; if (i < 0 || i >= this.beats.length) return false;
    this.goBeat(i, { move: 1.5, user: true }); return true;
  }
  runBeat(dt) {
    const b = this.beats[this.beat]; this.bt += dt;
    while (this.bi < b.ev.length && b.ev[this.bi][0] <= this.bt) {
      const [, k, a, c] = b.ev[this.bi++];
      if (k === 'bubble') this.hooks.bubble && this.hooks.bubble(a);
      else if (k === 'anim') { if (!this.busy) this.cat.play(a, { fade: .4, once: a === 'look' }); }
      else if (k === 'stare') { this.stage.lookAtViewer(a); this.hooks.glitch && this.hooks.glitch(.35); this.hooks.sfx && this.hooks.sfx('stare'); }
      else if (k === 'pull') { this.stage.tug(); this.hooks.sfx && this.hooks.sfx('pull'); }
      else if (k === 'walk') this.walkTo(a, c);
    }
    if (this.bt > b.dur && this.auto && !this.tr) this.goBeat(this.beat + 1, { move: this.beat === this.beats.length - 1 ? 0 : 1.8 });
  }
  /* ----- sections ----- */
  setStation(name) {
    if (name === this.station) return; this.station = name; this.busy = false;
    if (name === 'feed') { this.world.setMood('day', 2.4); this.stage.crt.userData.mode = 'idle'; this.goBeat(0, { move: 2.0 }); return; }
    const cfg = name === 'file' ? { shot: 'file', mood: 'dusk', spot: 'crt', anim: 'talk' } : { shot: 'proof', mood: 'night', spot: 'door', anim: 'idle' };
    this.world.setMood(cfg.mood, 2.4); this.cut(cfg.shot, 2.0); this.hooks.caption && this.hooks.caption('');
    this.later(.9, () => { if (this.station === name) this.placeCat(cfg.spot, cfg.anim, false); });
    this.stage.crt.userData.mode = name === 'file' ? 'ca' : 'idle';
  }
  // tap on the cat: he startles, the hat fizzes, every camera turns to look
  tapCat() {
    const c = this.cat; if (!c || this.busy || !c.root.visible || this.walk) return false;
    this.busy = true; const was = c.name;
    c.play('look', { fade: .15, once: true, force: true, speed: 1.25 }); c.zap = 1;
    this.stage.lookAtViewer(3.2); this.hooks.glitch && this.hooks.glitch(.45); this.hooks.sfx && this.hooks.sfx('zap');
    this.later(4.6, () => { this.busy = false; if (c.name === 'look' && !this.walk) c.play(was === 'look' || was === 'walk' ? 'idle' : was, { fade: .5 }); });
    return true;
  }
  catHit(ray) {
    const c = this.cat; if (!c || !c.root.visible) return false; const p = c.root.position;
    return ray.intersectsBox(_box.set(_a.set(p.x - .42, p.y, p.z - .42), _b.set(p.x + .42, p.y + 1.25, p.z + .42)));
  }
  update(dt) {
    const t = this.t += dt, c = this.cat;
    for (let i = this.events.length - 1; i >= 0; i--) if (this.events[i].t <= t) { const e = this.events[i]; this.events.splice(i, 1); e.f(); }
    if (this.station === 'feed' && this.live) this.runBeat(dt);
    // walking
    const w = this.walk;
    if (w) {
      w.k = Math.min(1, w.k + dt / w.dur); c.root.position.lerpVectors(w.from, w.to, w.k);
      if (w.k >= 1) { this.walk = null; c.yawT = w.yawEnd; if (!this.busy) c.play('idle', { fade: .5 }); }
    }
    c.update(dt);
    // a soft light on his face from the camera side
    const cam = this.world.cam; c.headPos(_u); _a.subVectors(cam.position, _u).setY(0).normalize();
    this.light.position.set(_u.x + _a.x * 1.6 - _a.z * .5, _u.y + .5, _u.z + _a.z * 1.6 + _a.x * .5);
    this.light.intensity = c.root.visible ? 5.5 * this.world.mood.fillI : 0;
    this.updateCam(dt);
  }
  updateCam(dt) {
    const cam = this.world.cam, cur = this.cur, s = this.shots[this.shot];
    this.shotT += dt; let fov = this.pose(this.shot, this.shotT, _p, _l), off = s.off || 0, offY = s.offY || 0;
    const tr = this.tr;
    if (tr) {
      tr.k = Math.min(1, tr.k + dt / tr.dur); const e = ease(tr.k), lift = Math.min(3.5, tr.p.distanceTo(_p) * .1);
      _p.lerpVectors(tr.p, _p, e); _p.y += Math.sin(Math.PI * e) * lift; _l.lerpVectors(tr.l, _l, e); fov = lerp(tr.fov, fov, e); off = lerp(tr.off, off, e); offY = lerp(tr.offY, offY, e);
      if (tr.k >= 1) this.tr = null;
    }
    cur.p.copy(_p); cur.l.copy(_l); cur.fov = fov; cur.off = off; cur.offY = offY;
    // handheld
    const t = this.t; _p.x += Math.sin(t * .53) * .035 + Math.sin(t * 1.31) * .012; _p.y += Math.sin(t * .71 + 1) * .025; _p.y = Math.max(.16, _p.y);
    cam.position.copy(_p); cam.lookAt(_l); cam.rotateZ(Math.sin(t * .37) * .006);
    const wide = this.wide(), W = this.vw || 1, H = this.vh || 1, ox = wide ? off : 0, oy = wide ? 0 : offY;
    if (Math.abs(ox) > .001 || Math.abs(oy) > .001) cam.setViewOffset(W, H, ox * W, oy * H, W, H); else if (cam.view) cam.clearViewOffset();
    if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
const _box = new THREE.Box3();
