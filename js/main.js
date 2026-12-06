// PSYOP — boot, loader, the "watch" dialog, input, the taskbar and windows, the frame loop.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeTextures, Post, SHARED, clamp, rand } from './fx.js';
import { Sound } from './audio.js';
import { World } from './world.js';
import { Stage } from './stage.js';
import { Cat } from './cat.js';
import { Director } from './director.js';

window.PSY_UP = 1; // tells js/boot.js that the scripts arrived

/* ======== edit these when the links are live ======== */
const CONFIG = {
  ca: '',    // contract address
  x: '',     // X (Twitter) profile link
  buy: '',   // where to buy
};
const PROOF = [
  { img: 'img/p4.webp', cap: 'the only one without a string.' },
  { img: 'img/p1.webp', cap: 'it is all connected.' },
  { img: 'img/p2.webp', cap: 'he said it under oath.' },
  { img: 'img/p3.webp', cap: 'do your own research.' },
  { img: 'img/p6.webp', cap: 'one of these is not like the others.' },
  { img: 'img/p5.webp', cap: 'wear the hat.' },
];
const LINES = ['did you hear that?', "i'm not crazy. you're early.", 'they hate this hat.', 'check the strings.', 'the sky has a seam.', "don't blink.", 'who told you that?', 'the birds work for them.'];
const STATIONS = ['feed', 'file', 'proof'];
// 3D model: the local assets/ folder first, then an optional hosted copy
const MODELS = { cat: '/_blob/4f2ee719e96ca739e138564b861e0d60' };

const $ = s => document.querySelector(s);
const gate = $('#gate'), pfill = $('#pfill'), psub = $('#psub'), prog = $('#prog'), gmsg = $('#gmsg'), grow = $('#grow');
const ui = $('#ui'), osd = $('#osd'), tc = $('#tc'), capEl = $('#cap'), pips = $('#pips'), bubbleEl = $('#bubble'), flashEl = $('#flash');
const navBtns = [...document.querySelectorAll('.tasks .btn')], fileW = $('#file'), proofW = $('#proof'), menu = $('#menu'), startBtn = $('#start'), sndBtn = $('#snd'), nope = $('#nope');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const sound = new Sound();

/* ---------- loader ---------- */
function setProgress(p) { const k = Math.round(clamp(p, 0, 1) * 100); pfill.style.width = k + '%'; psub.textContent = k + '%'; prog.textContent = 'Loading ' + k + '%'; }

/* ---------- links, contract, sound ---------- */
function link(el, url, label) { if (!url) return; el.href = url; el.target = '_blank'; el.rel = 'noopener'; el.removeAttribute('aria-disabled'); if (label) { el.setAttribute('aria-label', label); el.title = label; } }
link($('#xlink'), CONFIG.x, 'PSYOP on X'); link($('#xbtn'), CONFIG.x); link($('#m-x'), CONFIG.x); link($('#m-buy'), CONFIG.buy);
if (CONFIG.buy) $('#m-buy-t').textContent = 'Buy $PSYOP';
function copyCA(btn) {
  if (!CONFIG.ca) return; const done = () => { if (btn) { const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => btn.textContent = t, 1400); } sound.play('ding'); };
  navigator.clipboard ? navigator.clipboard.writeText(CONFIG.ca).then(done, () => { }) : 0;
}
if (CONFIG.ca) {
  $('#ca').textContent = CONFIG.ca; $('#copy').disabled = false; $('#m-copy').removeAttribute('aria-disabled');
  $('#copy').onclick = () => copyCA($('#copy')); $('#m-copy').onclick = () => { copyCA(); closeMenu(); };
}
function syncSnd() { sndBtn.setAttribute('aria-pressed', String(!sound.muted)); sndBtn.setAttribute('aria-label', sound.muted ? 'Sound off' : 'Sound on'); }
syncSnd(); sndBtn.onclick = () => { sound.init(); sound.setMuted(!sound.muted); sound.resume(); if (state !== 'gate') sound.start(); syncSnd(); };

/* ---------- three ---------- */
let renderer, post, world, stage, cat, director, ready = false;
const canvas = $('#gl');
function fail(e, why) { console.error(e); gmsg.textContent = 'The feed could not be opened.'; const el = $('#err'); if (why) { el.textContent = why; $('#gretry').hidden = false; } el.style.display = 'block'; $('.pbar').style.display = 'none'; psub.style.display = 'none'; prog.textContent = gmsg.textContent + ' ' + el.textContent; }
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
} catch (e) { fail(e); }

async function load() {
  const fonts = Promise.race([Promise.all(['italic 400 20px Tinos', 'italic 700 20px Tinos', '20px VT323'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => { });
  let done = 0; const total = 4, tick = () => setProgress(++done / total * .9);
  const gl = new GLTFLoader();
  // load the model's embedded textures as plain <img> (blob: image URLs) instead of fetch() + ImageBitmap, which some sandboxed hosts block
  gl.register(parser => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'psy_img_textures' }; });
  const [gltf] = await Promise.all([
    gl.loadAsync('assets/cat.glb', e => { if (e.total) setProgress((done + e.loaded / e.total) / total * .9); }).catch(e => MODELS.cat ? gl.loadAsync(MODELS.cat) : Promise.reject(e)).then(g => { tick(); return g; }),
    fonts.then(tick),
  ]);
  await new Promise(r => setTimeout(r, 0));
  makeTextures();
  world = new World(renderer); world.bakeEnvs(); tick();
  stage = new Stage(world, renderer);
  cat = new Cat(gltf); cat.addTo(world.scene);
  director = new Director(world, stage, cat, {
    beat: (i, b) => { setCaption(b.cap); pips.querySelectorAll('li').forEach((li, k) => li.classList.toggle('on', k === i)); if (state === 'live') sound.play('whoosh'); },
    bubble: showBubble, glitch: a => { glitch = Math.max(glitch, reduce ? a * .3 : a); }, sfx: n => sound.play(n), caption: setCaption,
  });
  director.beats.forEach(() => pips.appendChild(document.createElement('li')));
  director.placeCat('home', 'idle', false);
  post = new Post(renderer, { msaa: renderer.capabilities.isWebGL2 && !coarse ? 4 : 0 });
  if (reduce) { post.U.uGhost.value = .03; post.U.uTape.value = .4; }
  resize(); addEventListener('resize', resize);
  // warm up shaders behind the dialog
  director.intro(0); director.update(.016); stage.update(.016, 0); world.update(.016, 0);
  post.render(world.scene, world.cam, 0); tick();
  setProgress(1); prog.textContent = 'Ready'; ready = true;
  gmsg.textContent = "They don't want you to see this."; psub.textContent = 'Footage from camera 03 is ready.'; $('.pbar').style.display = 'none'; grow.hidden = false; gate.classList.add('live'); $('#sig').textContent = 'SIGNAL FOUND  CAM 03'; $('#enter').focus({ preventScroll: true });
  requestAnimationFrame(frame);
}
if (renderer) load().catch(e => fail(e, 'It stopped while loading. Check your connection, then try again.'));

// render size: CSS pixels × device pixel ratio (capped), scaled down automatically on slow devices
let rs = coarse ? .85 : 1, perfAcc = 0, perfN = 0, perfT = 0, quality = 2;
function resize() {
  const pr = Math.min(devicePixelRatio || 1, coarse ? 1.6 : 1.5);
  let w = Math.round(innerWidth * pr * rs), h = Math.round(innerHeight * pr * rs);
  const cap = 2.3e6; if (w * h > cap) { const k = Math.sqrt(cap / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
  renderer.setSize(w, h, false); post.setSize(w, h); world.resize(w, h); stage.strings.mat.uniforms.uResY.value = h; director.vw = w; director.vh = h;
}
function setQuality(q) {
  quality = q; world.floor.enabled = q >= 1; world.floor.material.uniforms.uRefl.value = q >= 1 ? 1 : 0;
  if (world.sun.castShadow !== (q >= 2)) { world.sun.castShadow = q >= 2; world.shadowCatcher.visible = q >= 2; }
}
function perf(dt) {
  perfAcc += dt; perfN++; perfT += dt; if (perfT < 2) return;
  const avg = perfAcc / perfN; perfAcc = 0; perfN = 0; perfT = 0;
  if (window.PSY_FIXED) return;
  if (avg > .027) { if (rs > .62) { rs = Math.max(.62, rs - .12); resize(); } else if (quality > 0) setQuality(quality - 1); else if (rs > .45) { rs = Math.max(.45, rs - .1); resize(); } }
  else if (avg < .0135 && rs < 1 && quality === 2) { rs = Math.min(1, rs + .06); resize(); }
}

/* ---------- state ---------- */
let state = 'gate', T = 0, tS = 0, last = 0, frameN = 0, station = 0, glitch = 0, trip = 0, tripT = 0, cardT = 0;
function begin(quiet) {
  if (!ready || state !== 'gate') return;
  if (sound.init()) { sound.setMuted(!!quiet); sound.resume(); sound.start(); sound.boot(); syncSnd(); }
  gate.classList.add('off'); setTimeout(() => gate.style.display = 'none', 600);
  state = 'intro'; tS = 0; last = performance.now(); trip = 1; tripT = 0;
  director.intro(reduce ? 2.4 : 5.2);
  setTimeout(() => { osd.classList.add('on'); }, 900);
  setTimeout(() => { ui.classList.add('on'); }, 2600);
}
$('#enter').onclick = () => begin(false);

function setStation(i, force) {
  if (state !== 'live') return; i = clamp(i, 0, 2); if (i === station && !force) return;
  station = i; const name = STATIONS[i];
  navBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  ui.classList.add('used'); ui.classList.toggle('side', i !== 0);
  sound.play('whoosh'); sound.setMood(i === 0 ? 'day' : i === 1 ? 'dusk' : 'night');
  director.setStation(name); if (!reduce) { tripT = .55; } glitch = Math.max(glitch, .3);
  for (const w of [fileW, proofW]) { w.classList.remove('on'); w.setAttribute('aria-hidden', 'true'); }
  clearTimeout(cardT); hideBubble(); closeMenu();
  if (i === 1) cardT = setTimeout(() => { fileW.classList.add('on'); fileW.setAttribute('aria-hidden', 'false'); sound.play('ding'); showBubble('read it. all of it.'); }, 1500);
  if (i === 2) cardT = setTimeout(() => { proofW.classList.add('on'); proofW.setAttribute('aria-hidden', 'false'); sound.play('ding'); showBubble('i have pictures.'); }, 1500);
}
navBtns.forEach((b, k) => b.onclick = () => { sound.play('click'); setStation(k); });
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { sound.play('click'); setStation(0); });
// one step of the story; past the last beat, on to the next section
function advance(dir) {
  if (state !== 'live') return;
  if (station === 0 && director.step(dir)) { ui.classList.add('used'); return; }
  setStation(station + dir);
}

/* ---------- captions + what the cat says ---------- */
let capText = '', capN = 0;
function setCaption(t) { capText = t || ''; capN = 0; capEl.textContent = ''; }
let bubbleT = 0;
function showBubble(text) { bubbleEl.textContent = text; bubbleEl.classList.add('on'); bubbleT = 2.8; sound.play('blip'); }
function hideBubble() { bubbleEl.classList.remove('on'); bubbleT = 0; }

/* ---------- start menu ---------- */
function closeMenu() { menu.hidden = true; startBtn.setAttribute('aria-expanded', 'false'); }
startBtn.onclick = (e) => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; startBtn.setAttribute('aria-expanded', String(open)); sound.play('click'); };
addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#menu') && !e.target.closest('#start')) closeMenu(); }, true);
$('#m-file').onclick = () => { closeMenu(); setStation(1); };
$('#m-off').onclick = () => { closeMenu(); nope.hidden = false; sound.play('stare'); glitch = Math.max(glitch, .5); };
document.querySelectorAll('[data-nope]').forEach(b => b.onclick = () => { nope.hidden = true; sound.play('click'); });
menu.querySelectorAll('a.mi').forEach(a => a.addEventListener('click', () => { if (a.getAttribute('aria-disabled') !== 'true') closeMenu(); }));

/* ---------- proof viewer ---------- */
const shotEl = $('#shot'), shotCap = $('#shotcap'), proofT = $('#proof-t'); let pi = 0;
function showProof(i, quiet) {
  pi = (i + PROOF.length) % PROOF.length; const m = PROOF[pi];
  shotEl.style.backgroundImage = `url("${m.img}")`; shotEl.setAttribute('aria-label', m.cap); shotCap.textContent = `${pi + 1} of ${PROOF.length}. ${m.cap}`; proofT.textContent = `proof_${pi + 1}.jpg - Viewer`;
  if (!quiet) { shotEl.classList.remove('roll'); void shotEl.offsetWidth; shotEl.classList.add('roll'); sound.play('click'); }
}
showProof(0, true); $('#prev').onclick = () => showProof(pi - 1); $('#next').onclick = () => showProof(pi + 1);
PROOF.forEach(m => { const im = new Image(); im.src = m.img; });

/* ---------- input ---------- */
let wAcc = 0, wLock = 0;
addEventListener('wheel', e => {
  if (state !== 'live' || e.target.closest('.note')) return; const now = performance.now();
  const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
  if (now < wLock) { wAcc = 0; return; }
  wAcc += d; if (Math.abs(wAcc) > 40) { advance(Math.sign(wAcc)); wAcc = 0; wLock = now + 900; }
}, { passive: true });
let ty = 0, tx = 0, tEl = null;
addEventListener('touchstart', e => { const p = e.touches[0]; ty = p.clientY; tx = p.clientX; tEl = e.target; }, { passive: true });
addEventListener('touchend', e => {
  if (state !== 'live') return; const p = e.changedTouches[0], dy = ty - p.clientY, dx = tx - p.clientX;
  if (tEl && tEl.closest && (tEl.closest('.note') || tEl.closest('.bar') || tEl.closest('.menu'))) return;
  if (station === 2 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) && tEl.closest && tEl.closest('#proof')) { showProof(pi + (dx > 0 ? 1 : -1)); return; }
  if (Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.2) advance(Math.sign(dy));
}, { passive: true });
addEventListener('keydown', e => {
  if (state === 'gate') return;
  if (e.key === 'Escape') { if (!menu.hidden) closeMenu(); else if (!nope.hidden) nope.hidden = true; else setStation(0); return; }
  if (e.target.closest && e.target.closest('button, a')) { if (e.key === ' ' || e.key === 'Enter') return; }
  if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); advance(1); }
  if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); advance(-1); }
  if (station === 2 && e.key === 'ArrowRight') showProof(pi + 1);
  if (station === 2 && e.key === 'ArrowLeft') showProof(pi - 1);
});
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function hitCat(e) { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, world.cam); return director.catHit(ray.ray); }
let downAt = null;
canvas.addEventListener('pointermove', e => { if (state === 'live') canvas.style.cursor = hitCat(e) ? 'pointer' : ''; });
canvas.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', e => {
  if (!downAt) return; const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y); downAt = null;
  if (state !== 'live' || moved > 12) return;
  if (hitCat(e) && director.tapCat()) showBubble(LINES[(Math.random() * LINES.length) | 0]);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) sound.suspend(); else if (state !== 'gate') sound.resume(); });

/* ---------- frame ---------- */
const _h = new THREE.Vector3(); const two = n => String(n).padStart(2, '0');
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(window.PSY_DTMAX || .05, Math.max(0, (now - last) / 1000)); last = now;
  if (state === 'gate') { // behind the start dialog: the feed, badly tuned
    if (!ready) return; T += dt; SHARED.uTime.value = T; stage.update(dt, T); world.update(dt, T);
    const k = reduce ? .25 : 1, U = post.U; U.uGlitch.value = (.3 + .7 * Math.pow(Math.max(0, Math.sin(T * 1.9) * Math.sin(T * 5.3)), 2)) * k; U.uTrip.value = (.3 + .14 * Math.sin(T * .7)) * k; U.uExpo.value = world.mood.expo * .8;
    post.render(world.scene, world.cam, T); return;
  }
  T += dt; tS += dt; frameN++; perf(dt); SHARED.uTime.value = T;
  glitch = Math.max(0, glitch - dt * 1.4);
  if (state === 'intro') {
    // the signal clears into the picture
    trip = reduce ? Math.max(0, 1 - tS / 1.2) : Math.pow(Math.max(0, 1 - tS / 3.6), 1.6);
    if (tS > (reduce ? 2.4 : 5.2)) { state = 'live'; tS = 0; director.startFeed(); }
  } else { tripT = Math.max(0, tripT - dt); trip = Math.sin(clamp(tripT / .55, 0, 1) * Math.PI) * .5; }
  director.update(dt); stage.update(dt, T); world.update(dt, T);
  const U = post.U; U.uGlitch.value = glitch; U.uTrip.value = trip; U.uExpo.value = world.mood.expo;
  // caption types itself out
  if (capN < capText.length) { const n = Math.min(capText.length, capN + dt * 30); if (Math.floor(n) !== Math.floor(capN)) capEl.textContent = capText.slice(0, Math.floor(n)); capN = n; if (capN >= capText.length) capEl.textContent = capText; }
  if (bubbleT > 0) {
    bubbleT -= dt; if (bubbleT <= 0) hideBubble();
    cat.hatTip(_h); _h.project(world.cam);
    const bx = clamp((_h.x * .5 + .5) * innerWidth + 14, 70, innerWidth - 120), by = clamp((-_h.y * .5 + .5) * innerHeight, 60, innerHeight - 80);
    bubbleEl.style.left = bx + 'px'; bubbleEl.style.top = by + 'px'; if (_h.z > 1 || Math.abs(_h.x) > 1.03 || Math.abs(_h.y) > 1.03) hideBubble(); // the cat left the picture
  }
  if (frameN % 2 === 0) { const s = Math.floor(T), f = Math.floor((T % 1) * 30); tc.textContent = `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}:${two(f)}`; }
  post.render(world.scene, world.cam, T);
}

// tiny hook for automated checks
window.PSY = { THREE, get state() { return state; }, get t() { return tS; }, get station() { return station; }, get beat() { return director ? director.beat : -1; }, get world() { return world; }, get stage() { return stage; }, get cat() { return cat; }, get director() { return director; },
  get renderer() { return renderer; }, get post() { return post; }, get rs() { return rs; }, get quality() { return quality; },
  go: i => setStation(i), next: () => advance(1), prev: () => advance(-1), tap: () => { if (director.tapCat()) showBubble(LINES[0]); }, enter: q => begin(q), beatTo: i => director.goBeat(i, { move: 0, user: true }) };
