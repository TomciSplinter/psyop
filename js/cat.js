// The cat: rigged model with four clips (idle, look, walk, talk), a foil hat that glints, pop in/out.
import * as THREE from 'three';
import { SHARED } from './fx.js';

const _p = new THREE.Vector3();
const HASH = 'float psHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n';

export class Cat {
  constructor(gltf) {
    this.root = new THREE.Group(); this.off = new THREE.Group(); this.root.add(this.off);
    const sc = gltf.scene; this.off.add(sc); this.model = sc;
    sc.traverse(o => {
      if (o.isMesh) {
        o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true;
        const m = o.material; m.envMapIntensity = 1.5; if (m.map) m.map.anisotropy = 4;
        // where the hat is, in the mesh's own (pre-skinning) coordinates: the top slice of the model
        o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; const y0 = bb.min.y + (bb.max.y - bb.min.y) * .755;
        this.hatU = { uHatY: { value: y0 }, uHatK: { value: 1 }, uTime: SHARED.uTime, uZap: { value: 0 } };
        m.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, this.hatU);
          sh.vertexShader = 'varying float vHat; uniform float uHatY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHat = position.y - uHatY;');
          sh.fragmentShader = 'varying float vHat; uniform float uHatK, uTime, uZap;\n' + HASH + sh.fragmentShader
            // foil: fully metal, crinkled mirror
            .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
              float sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
              float lum = dot(diffuseColor.rgb, vec3(.3, .6, .1));
              float foil = smoothstep(0., .012, vHat) * (1. - smoothstep(.1, .22, sat)) * smoothstep(.12, .3, lum) * uHatK;
              metalnessFactor = mix(metalnessFactor, 1., foil); roughnessFactor = mix(roughnessFactor, .2 + .25 * psHash(floor(vMapUv * 260.)), foil);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .88, .92) * (.75 + .5 * lum), foil);`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
              { vec2 gs = vMapUv * 900.; vec2 id = floor(gs); float h = psHash(id);
                float ph = fract(h * 91.7 + uTime * (.2 + h * .5) + dot(vViewPosition, vec3(.31, .47, .23)) * 2.2);
                float tw = smoothstep(.985, 1., ph) * smoothstep(.5, .1, length(fract(gs) - .5));
                totalEmissiveRadiance += vec3(1.2, 1.25, 1.4) * tw * foil * 5.;
                totalEmissiveRadiance += vec3(.5, .9, 1.6) * foil * uZap * (.5 + .5 * sin(vHat * 900. - uTime * 40.)); }`);
        };
        m.customProgramCacheKey = () => 'psyfoil';
        m.needsUpdate = true; this.mat = m;
      }
      if (o.isBone) { const n = o.name; if (n === 'Hips') this.hips = o; if (n === 'RightHand') this.rhand = o; if (n === 'LeftHand') this.lhand = o; if (n === 'Head') this.head = o; if (n === 'head_end') this.headEnd = o; }
    });
    this.clips = {}; for (const c of gltf.animations) this.clips[c.name] = c;
    this.mixer = new THREE.AnimationMixer(sc);
    this.cur = null; this.name = ''; this.pop = 1; this.popT = 1; this.popV = 0; this.zap = 0;
    this.yaw = 0; this.yawT = 0;
  }
  addTo(scene) { scene.add(this.root); }
  play(name, o = {}) {
    const clip = this.clips[name]; if (!clip) return;
    if (this.name === name && !o.force && !o.once) return;
    const fade = o.fade ?? .35;
    const a = this.mixer.clipAction(clip); const prev = this.cur;
    a.reset(); a.time = o.from ?? 0; a.timeScale = o.speed ?? 1;
    a.setLoop(o.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; a.setEffectiveWeight(1); a.play();
    if (prev && prev !== a && fade > 0) a.crossFadeFrom(prev, fade, false); else if (prev && prev !== a) prev.stop();
    this.cur = a; this.name = name;
  }
  update(dt) {
    this.mixer.update(dt);
    // pop in (springy, a little overshoot) / out (quick shrink)
    if (this.popT >= 1) {
      if (this.pop !== 1 || this.popV) { const h = Math.min(dt, .033); this.popV += ((1 - this.pop) * 150 - this.popV * 13) * h; this.pop += this.popV * h; if (Math.abs(1 - this.pop) < .002 && Math.abs(this.popV) < .02) { this.pop = 1; this.popV = 0; } }
    } else { this.pop = Math.max(0, this.pop - dt * 7); this.popV = 0; }
    this.off.scale.setScalar(Math.max(.001, this.pop)); this.root.visible = this.pop > .02;
    // turn toward where he's heading
    let d = this.yawT - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 7); this.root.rotation.y = this.yaw;
    this.zap = Math.max(0, this.zap - dt * 1.4); this.hatU.uZap.value = this.zap * this.zap;
  }
  headPos(out) { this.root.updateMatrixWorld(true); return (this.headEnd || this.head).getWorldPosition(out); }
  hatTip(out) { this.headPos(out); out.y += .3; return out; }
}
