// タコ本体：1枚の皮を 66本の骨で動かす。腕は ばねで しなる
import * as THREE from 'three';
import { GLTFLoader } from '../lib/GLTFLoader.js';
const V3 = THREE.Vector3, NA = 8, NB = 8, R0 = .34, SEG = .34, PI = Math.PI;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
export const loadOcto = (url) => new GLTFLoader().loadAsync(url);

export class Octo {
  constructor(gltf, scale = .74, patch = null) {
    this.S = scale; this.root = new THREE.Group(); const g = gltf.scene; g.updateMatrixWorld(true);
    const get = (n) => g.getObjectByName(n);
    this.mesh = get('octopusMesh'); this.body = get('body'); this.mantle = get('mantle');
    this.u = { camo: { value: new THREE.Color(1, 1, 1) }, camoK: { value: 0 }, flash: { value: new THREE.Color(1, .9, .6) }, flashK: { value: 0 }, dry: { value: 0 }, rim: { value: new THREE.Color(.6, .8, 1) }, glow: { value: 0 }, tm: { value: 0 } };
    const skin = (m) => {
      const n = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: 0, envMapIntensity: 1.1 });
      n.onBeforeCompile = (s) => {
        if (patch) patch(s);
        Object.assign(s.uniforms, { oCamo: this.u.camo, oCamoK: this.u.camoK, oFl: this.u.flash, oFlK: this.u.flashK, oDry: this.u.dry, oRim: this.u.rim, oGlow: this.u.glow, oT: this.u.tm });
        s.fragmentShader = 'uniform vec3 oCamo,oFl,oRim;uniform float oCamoK,oFlK,oDry,oGlow,oT;\n' + s.fragmentShader
          .replace('#include <color_fragment>', `#include <color_fragment>
            { float l=dot(diffuseColor.rgb,vec3(.4,.45,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,oCamo*(.45+l*1.6),oCamoK);
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(l)*vec3(1.15,.95,.85)+.12,oDry*.6); }`)
          .replace('#include <opaque_fragment>', `{ float f=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6); outgoingLight+=oRim*f*.42; outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.33))),-.22); outgoingLight+=diffuseColor.rgb*.2;
            outgoingLight+=diffuseColor.rgb*oGlow*(.5+.4*sin(oT*9.+vViewPosition.y*5.)); outgoingLight=mix(outgoingLight,oFl,oFlK); }
            #include <opaque_fragment>`);
      };
      n.name = m.name; return n;
    };
    const sk = skin(this.mesh.material); this.mesh.material = sk; this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.eyes = [];
    for (const s of ['R', 'L']) {
      const so = get('socket' + s), e = get('eye' + s), l = get('lid' + s), h = get('shine' + s); l.material = sk;
      e.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, envMapIntensity: 1.3, emissive: 0xffffff, emissiveIntensity: 0 });
      e.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*.28;\n#include <opaque_fragment>'); };
      h.material = new THREE.MeshBasicMaterial({ color: 0xffffff }); this.eyes.push({ so, e, l });
    }
    const BN = []; for (let k = 0; k < NA; k++) for (let i = 0; i < NB; i++) BN.push(get(`arm${k}_${i}`));
    this.root.add(this.mesh, this.body); this.arms = [];
    for (let k = 0; k < NA; k++) {
      const a = (k + .5) * PI * 2 / NA, bones = [], p = [], v = [], t = [];
      for (let i = 0; i < NB; i++) { const b = BN[k * NB + i]; b.matrixAutoUpdate = false; bones.push(b); }
      bones.forEach((b) => this.root.add(b));
      for (let i = 0; i <= NB; i++) { p.push(new V3()); v.push(new V3()); t.push(new V3()); }
      this.arms.push({ a, bones, p, v, t, R: new V3(), foot: new V3(), fd: new V3(), ph: k * 2.4, reach: 1.25 + .55 * ((k * 5 % 8) / 8) });
    }
    this.pos = new V3(); this.q = new THREE.Quaternion(); this.sq = 1; this.sqv = 0; this.puff = 1; this.puffv = 0; this.t = 0; this.lid = 0; this.blink = 2; this.lx = 0; this.ly = 0;
    this.up = new V3(0, 1, 0); this.fr = new V3(0, 0, 1); this.first = true; this.planted = false;
  }
  squash(v) { this.sqv += v; }
  inflate(v) { this.puffv += v; }
  // 足を 面に おく。proj(x,y) は 面の上の いちばん近い点と 法線を返す
  plant(cx, cy, n, proj, depth = .9) {
    const tx = -n.y, ty = n.x;
    for (const A of this.arms) {
      const c = Math.sin(A.a), s = Math.cos(A.a), r = A.reach * this.S / .74, q = proj(cx + tx * c * r, cy + ty * c * r);
      A.foot.set(q.x, q.y, clamp(s * r, -depth, depth)); A.fd.set(tx * c, ty * c, s).normalize(); A.fn = { x: q.nx, y: q.ny };
    }
    this.planted = true;
  }
  // 歩く：遠くなった足から じゅんに 前へ
  walk(cx, cy, n, proj, sx, sy, depth = .9) {
    const tx = -n.y, ty = n.x; let moved = 0;
    this.arms.forEach((A, k) => { const c = Math.sin(A.a), s = Math.cos(A.a), r = A.reach * this.S / .74, q = proj(cx + tx * c * r + sx * .5, cy + ty * c * r + sy * .5);
      if (Math.hypot(A.foot.x - q.x, A.foot.y - q.y) > .62 + (k * 3 % 8) * .07) { A.foot.set(q.x, q.y, clamp(s * r, -depth, depth)); A.fd.set(tx * c, ty * c, s).normalize(); moved++; } });
    return moved;
  }
  shiftFeet(dx, dy) { for (const A of this.arms) { A.foot.x += dx; A.foot.y += dy; } }
  update(dt, st) {
    this.t += dt; const t = this.t, S = this.S; this.u.tm.value = t;
    // からだの向き
    const k = 1 - Math.exp(-dt * (st.turn || 14)); this.up.lerp(st.up, k).normalize(); this.fr.lerp(st.front || new V3(0, .12, 1), k);
    const y = this.up, z = this.fr.clone().addScaledVector(y, -this.fr.dot(y)); if (z.lengthSq() < 1e-4) z.set(0, 0, 1); z.normalize();
    const x = new V3().crossVectors(y, z); this.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    // のびちぢみ
    this.sqv += ((st.stretch || 1) - this.sq) * 260 * dt - this.sqv * 13 * dt; this.sq = clamp(this.sq + this.sqv * dt, .45, 1.75);
    this.puffv += ((st.puff || 1) - this.puff) * 200 * dt - this.puffv * 12 * dt; this.puff = clamp(this.puff + this.puffv * dt, .6, 1.5);
    this.pos.copy(st.pos);
    const w = 1 / Math.sqrt(this.sq); this.body.position.copy(this.pos); this.body.quaternion.copy(this.q); this.body.scale.set(S * w, S * this.sq, S * w);
    this.mantle.scale.set(this.puff, 2 - this.puff > .7 ? 1 + (1 - this.puff) * .35 : 1, this.puff);
    const lag = st.vel ? clamp(-st.vel.dot(x) * .014, -.3, .3) : 0; this.mantle.rotation.set(Math.sin(t * 1.7) * .03, 0, lag + Math.sin(t * 2.1) * .03);
    // 目
    this.blink -= dt; if (this.blink < -.13) this.blink = 1.6 + Math.random() * 3.5;
    const lt = st.lid != null ? st.lid : 0; this.lid = lerp(this.lid, this.blink < 0 ? 1 : lt, 1 - Math.exp(-dt * 26));
    this.lx = lerp(this.lx, st.lookX || 0, 1 - Math.exp(-dt * 12)); this.ly = lerp(this.ly, st.lookY || 0, 1 - Math.exp(-dt * 12));
    const ix = this.lx * x.x + this.ly * x.y, iy = this.lx * y.x + this.ly * y.y;
    for (const E of this.eyes) { E.e.rotation.set(-iy * .3, ix * .32, 0); E.l.rotation.x = lerp(-.95, 1.4, this.lid); }
    // 腕
    const L = SEG * S, m = st.mode, sub = this.first ? 1 : 2, h = dt / sub, down = new V3(0, -1, 0), D = new V3(), side = new V3();
    for (const A of this.arms) {
      A.R.set(Math.sin(A.a), 0, Math.cos(A.a)).applyQuaternion(this.q); side.crossVectors(this.up, A.R);
      const T = A.t; T[0].copy(this.pos).addScaledVector(A.R, R0 * S * w * .92);
      if (m === 'stuck' && this.planted) {
        const n = st.n, f = A.foot, d = T[0].distanceTo(f), c = T[0].clone().addScaledVector(A.R, Math.min(.5, d * .4) * S).addScaledVector(n, .1 * S);
        for (let i = 1; i <= NB; i++) {
          if (i <= 6) { const u = i / 6, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), e = u * u; T[i].set(a * T[0].x + b * c.x + e * f.x, a * T[0].y + b * c.y + e * f.y, a * T[0].z + b * c.z + e * f.z); }
          else { T[i].copy(f).addScaledVector(A.fd, (i - 6) * L * .9); T[i].addScaledVector(side, Math.sin(t * 2.2 + A.ph + i) * .05); if (Math.abs(T[i].z) > .98) T[i].z = Math.sign(T[i].z) * .98; }
          if (st.proj && Math.abs(T[i].z) < 1.1) { const q = st.proj(T[i].x, T[i].y), g = .075 * S * (1.5 - i * .1), sd = (T[i].x - q.x) * q.nx + (T[i].y - q.y) * q.ny; if (sd < g || i > 5) { T[i].x = q.x + q.nx * g; T[i].y = q.y + q.ny * g; } }
        }
      } else if (m === 'hook' && A.up) {
        const f = st.hook; for (let i = 1; i <= NB; i++) { const u = Math.min(1, i / 6.4); T[i].lerpVectors(T[0], f, u); T[i].addScaledVector(A.R, Math.sin(u * PI) * .22); if (i > 6) { const an = (i - 6) * 2.1 + A.ph; T[i].set(f.x + Math.cos(an) * .16, f.y + Math.sin(an) * .16, f.z + Math.sin(A.ph) * .12); } }
      } else {
        const sp = st.trail || 0, fl = st.flare || 0;
        for (let i = 0; i < NB; i++) {
          const u = i / (NB - 1), wv = Math.sin(t * (3.2 + sp * 7) - i * .85 + A.ph);
          let phi = lerp(lerp(.35, 1.55, u) + wv * .28, lerp(.75, 1.62, Math.min(1, u * 2.2)) + wv * .10, sp); phi = lerp(phi, lerp(.25, -2.0, u * u) + wv * .06, fl);
          D.copy(A.R).multiplyScalar(Math.cos(phi)).addScaledVector(this.up, -Math.sin(phi)).addScaledVector(side, Math.cos(t * 2.3 - i * .7 + A.ph) * .22 * (1 - sp * .6));
          if (m === 'hook' || st.hang) D.addScaledVector(down, .8); D.normalize();
          T[i + 1].copy(T[i]).addScaledVector(D, L * (1 + sp * .12));
        }
      }
      if (this.first) for (let i = 0; i <= NB; i++) { A.p[i].copy(T[i]); A.v[i].set(0, 0, 0); }
      for (let s = 0; s < sub; s++) {
        A.p[0].copy(T[0]);
        for (let i = 1; i <= NB; i++) {
          const kk = m === 'stuck' ? 900 - i * 45 : lerp(520, 95, i / NB), c = 2 * Math.sqrt(kk) * (m === 'stuck' ? .75 : .5), P = A.p[i], W = A.v[i], Q = T[i];
          const im = 1 / (1 + h * c + h * h * kk);   // 陰的ばね：はねても こわれない
          W.x = (W.x + h * kk * (Q.x - P.x)) * im; W.y = (W.y + h * kk * (Q.y - P.y)) * im; W.z = (W.z + h * kk * (Q.z - P.z)) * im; P.addScaledVector(W, h);
          const B = A.p[i - 1], mx = L * (m === 'stuck' || m === 'hook' ? 2.6 : 1.35), dd = P.distanceTo(B); if (dd > mx) P.lerpVectors(B, P, mx / dd);
          if (st.box && m !== 'stuck') { const b = st.box; if (P.y < b.y0 + .07) { P.y = b.y0 + .07; if (W.y < 0) W.y = 0; } if (P.y < b.y1 && P.x < b.x0 + .06) P.x = b.x0 + .06; if (P.y < b.y1 && P.x > b.x1 - .06) P.x = b.x1 - .06; }
        }
      }
      // 骨の行列
      const Tp = A.R.clone(), N = this.up.clone(), Tn = new V3(), rq = new THREE.Quaternion(), X = new V3();
      for (let i = 0; i < NB; i++) {
        Tn.subVectors(A.p[i + 1], A.p[i]); let len = Tn.length(); if (len < 1e-5) { Tn.copy(Tp); len = 1e-5; } else Tn.multiplyScalar(1 / len);
        rq.setFromUnitVectors(Tp, Tn); N.applyQuaternion(rq); N.addScaledVector(Tn, -N.dot(Tn)).normalize(); X.crossVectors(Tn, N); Tp.copy(Tn);
        const r = len / L, th = clamp(1 / Math.sqrt(Math.max(r, .2)), .62, 1.22) * S, P = A.p[i], e = A.bones[i].matrix.elements, l = clamp(r, .35, 2.8) * S;
        e[0] = X.x * th; e[1] = X.y * th; e[2] = X.z * th; e[3] = 0; e[4] = Tn.x * l; e[5] = Tn.y * l; e[6] = Tn.z * l; e[7] = 0; e[8] = N.x * th; e[9] = N.y * th; e[10] = N.z * th; e[11] = 0; e[12] = P.x; e[13] = P.y; e[14] = P.z; e[15] = 1;
        A.bones[i].matrixWorldNeedsUpdate = true;
      }
    }
    this.first = false;
  }
}
