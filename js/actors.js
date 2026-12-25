// いきもの：カニ・クラゲ・ウツボ・カモメ・ネコ・魚・凧
import * as THREE from 'three';
import { paint, merge, smooth, sph, cyl, cap, tor, box, hex } from './geo.js';
import { mkMat, U, NOISE } from './sky.js';
const PI = Math.PI, M = (g) => { const m = new THREE.Mesh(g, smooth()); m.castShadow = true; return m; };
let crabG;
export function crab() {
  if (!crabG) { const y = '#ffc226', d = '#e8912a', a = []; a.push(paint(sph(1, 22, 16), (px, py) => hex(py > .1 ? y : '#ffe9b0'), { s: [.36, .23, .27] }));
    for (const s of [-1, 1]) { a.push(paint(cyl(.025, .03, .2, 8), d, { x: s * .12, y: .27 }), paint(sph(.075), '#ffffff', { x: s * .12, y: .38 }), paint(sph(.045), '#141018', { x: s * .12, y: .385, z: .045 }));
      for (let i = 0; i < 3; i++) a.push(paint(cap(.032, .2), d, { x: s * (.36 + i * .015), y: -.1, z: -.12 + i * .12, rz: s * .95 }), paint(cap(.026, .15), d, { x: s * (.5 + i * .015), y: -.21, z: -.13 + i * .13, rz: -s * .3 }));
      a.push(paint(cap(.045, .16), d, { x: s * .38, y: .08, z: .16, rz: -s * 1 }), paint(sph(1, 14, 12), y, { x: s * .52, y: .24, z: .18, s: [.13, .16, .1] }), paint(new THREE.ConeGeometry(.055, .2, 10), y, { x: s * .47, y: .41, z: .18, rz: s * .25 }), paint(new THREE.ConeGeometry(.05, .18, 10), y, { x: s * .58, y: .4, z: .18, rz: -s * .2 })); }
    a.push(paint(tor(.07, .016, 6, 12, PI), '#7a4410', { y: .02, z: .265, rz: PI })); crabG = merge(a); }
  return M(crabG);
}
let jm, jg; export function jelly(col) {
  if (!jg) { jg = new THREE.SphereGeometry(1, 36, 22, 0, PI * 2, 0, PI * .56); }
  const g = new THREE.Group(), mk = (c, o) => new THREE.ShaderMaterial({ uniforms: { uT: U.uT, c: { value: new THREE.Color(c) }, ph: { value: Math.random() * 6 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: o ? THREE.NormalBlending : THREE.AdditiveBlending,
    vertexShader: `uniform float uT,ph;varying vec3 vN,vV;varying float vY;void main(){vec3 p=position;float b=sin(uT*2.6+ph);float e=1.-p.y;p.xz*=1.+b*.13*e;p.y*=1.-b*.10;p.y+=sin(atan(p.x,p.z)*8.)*.035*e;vY=position.y;vN=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(p,1.);vV=-v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform vec3 c;varying vec3 vN,vV;varying float vY;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));vec3 k=c*(.35+f*1.25)+vec3(1.)*pow(f,5.)*.7+c*smoothstep(.12,.0,abs(vY-.02))*.9;gl_FragColor=vec4(k,.32+f*.6);}` });
  const b = new THREE.Mesh(jg, mk(col, 1)); b.scale.set(.72, .62, .72); g.add(b);
  const inn = new THREE.Mesh(sph(.3, 18, 12), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false })); inn.position.y = .22; inn.scale.y = .6; g.add(inn);
  jm = jm || new THREE.ShaderMaterial({ uniforms: { uT: U.uT }, transparent: true, side: THREE.DoubleSide, depthWrite: false, vertexShader: 'uniform float uT;varying float v;varying vec3 vC;attribute vec3 color;void main(){v=uv.y;vC=color;vec3 p=position;float d=1.-uv.y;p.x+=sin(uT*2.2-d*5.+position.z*9.+position.x*4.)*.16*d;p.z+=cos(uT*1.7-d*4.+position.x*7.)*.1*d;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying float v;varying vec3 vC;void main(){gl_FragColor=vec4(vC*1.25+.1,.75*v);}' });
  const ts = []; for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, t = new THREE.PlaneGeometry(i % 3 ? .035 : .12, i % 3 ? 1.5 : 1.1, 1, 12); t.translate(Math.cos(a) * .42, i % 3 ? -.75 : -.55, Math.sin(a) * .42); const n = t.attributes.position.count, c = new THREE.Color(col), A = new Float32Array(n * 3); for (let k = 0; k < n; k++) A.set([c.r, c.g, c.b], k * 3); t.setAttribute('color', new THREE.BufferAttribute(A, 3)); ts.push(t); }
  g.add(new THREE.Mesh(merge(ts), jm)); g.renderOrder = 4; return g;
}
export function eel() {   // ウツボ：からだは 頂点シェーダーで うねる
  const g = new THREE.Group(), u = { uA: { value: 0 } }, skin = (x, y, z) => { const n = Math.sin(x * 7 + Math.sin(y * 3) * 2) * Math.sin(y * 5 + z * 4) + Math.sin(x * 13 + y * 9) * .4; return hex(n > .25 ? '#ffd24a' : n > -.1 ? '#a8641e' : '#5a2c14'); };
  const body = new THREE.CylinderGeometry(1.02, .72, 26, 26, 110, true); body.translate(0, -13.2, 0); const bm = mkMat({ roughness: .4 }, { em: 1 }), pb = bm.onBeforeCompile;
  bm.onBeforeCompile = (s) => { pb(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{float d=-position.y;transformed.x+=sin(uT*4.2-d*.55)*min(1.9,d*.22);transformed.z+=-d*.10+cos(uT*3.-d*.4)*.3*min(1.,d*.2);}'); }; bm.customProgramCacheKey = () => 'eel';
  const B = new THREE.Mesh(paint(body, skin), bm); B.frustumCulled = false; g.add(B);
  const fin = new THREE.PlaneGeometry(1, 1);
  const up = new THREE.Group(), lo = new THREE.Group(), half = (s) => { const q = new THREE.SphereGeometry(1, 34, 20); const P = q.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, Math.max(x * 1, -.16) * (s > 0 ? 1.0 : .82), y * 1.95 + .9, z * .92); } q.computeVertexNormals(); return q; };
  // 口は 上(+y)へ ひらく。左右に ぱかっと
  const parts = (s) => { const a = [paint(half(s), (x, y, z) => x < -.02 ? hex('#b3283a') : skin(x, y, z))]; for (let i = 0; i < 7; i++) a.push(paint(new THREE.ConeGeometry(.085, .42, 8), '#fff6e0', { x: -.16, y: .9 + i * .3 + (s > 0 ? 0 : .14), z: .52 - i * .05 * (i > 4 ? 2.2 : 1), rz: PI / 2 }), paint(new THREE.ConeGeometry(.085, .42, 8), '#fff6e0', { x: -.16, y: .9 + i * .3, z: -.5 + i * .05, rz: PI / 2 }));
    if (s > 0) a.push(paint(sph(.24), '#fff4d8', { x: .74, y: 1.15, z: .62 }), paint(sph(.14), '#120a10', { x: .82, y: 1.2, z: .79 }), paint(sph(.05), '#ffffff', { x: .82, y: 1.27, z: .92, em: 1 }), paint(cap(.1, .4), '#3c1b0c', { x: .84, y: 1.33, z: .66, rz: 1.1 })); return merge(a); };
  up.add(M(parts(1))); lo.add(M(parts(-1))); lo.rotation.y = PI; lo.children[0].scale.z = -1; lo.children[0].material = smooth().clone(); lo.children[0].material.onBeforeCompile = smooth().onBeforeCompile; lo.children[0].material.side = THREE.DoubleSide; lo.children[0].material.customProgramCacheKey = () => 'lo';
  const H = new THREE.Group(); H.add(up, lo); g.add(H); g.userData = { set(open, t) { up.rotation.z = -open; lo.rotation.z = -open; lo.rotation.y = PI; H.position.x = 0; } }; return g;
}
export function gull() {
  const g = new THREE.Group(), w = '#fbfaf6', a = [paint(sph(1, 20, 14), w, { s: [.52, .27, .27] }), paint(sph(.2), w, { x: .5, y: .16 }), paint(new THREE.ConeGeometry(.07, .26, 10), '#ffae2b', { x: .76, y: .13, rz: -PI / 2 }), paint(new THREE.ConeGeometry(.2, .42, 10), '#d9dde6', { x: -.62, y: .03, rz: PI / 2, s: [1, 1, .5] })];
  for (const s of [-1, 1]) a.push(paint(sph(.036), '#15151c', { x: .6, y: .2, z: s * .155 })); a.push(paint(cap(.022, .16), '#3a2a20', { x: .6, y: .275, z: .16, rz: 1.2 })); g.add(M(merge(a)));
  const wing = (s) => { const q = new THREE.SphereGeometry(1, 18, 10), P = q.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = (z + 1) / 2; P.setXYZ(i, x * .27 * (1.1 - k * .65) - k * k * .28, y * .045, k * 1.25 * s); } q.computeVertexNormals(); const m = M(paint(q, (x, y, z) => hex(Math.abs(z) > 1.0 ? '#2b2f3c' : '#aab4c6'))); m.material = smooth(); m.position.set(.05, .1, s * .1); return m; };
  const L = wing(1), R = wing(-1); g.add(L, R); g.userData.flap = (t) => { L.rotation.x = -Math.sin(t) * .75; R.rotation.x = Math.sin(t) * .75; }; return g;
}
export function cat() {
  const g = new THREE.Group(), k = '#3b3a4a', w = '#f4efe6', a = [paint(sph(1, 22, 16), k, { y: .55, s: [.46, .6, .42] }), paint(sph(1), w, { y: .46, z: .2, s: [.28, .42, .26] }), paint(sph(1, 22, 16), k, { y: 1.28, z: .08, s: [.44, .38, .38] }), paint(sph(.16), w, { y: 1.17, z: .39, s: [1.25, .8, .8] }), paint(sph(.04), '#ff8d9a', { y: 1.24, z: .53 })];
  for (const s of [-1, 1]) a.push(paint(new THREE.ConeGeometry(.15, .3, 4), k, { x: s * .27, y: 1.66, z: .05, rz: -s * .22 }), paint(new THREE.ConeGeometry(.08, .2, 4), '#ff9fb0', { x: s * .27, y: 1.63, z: .11, rz: -s * .22 }), paint(sph(1), '#ffe25a', { x: s * .18, y: 1.33, z: .395, s: [.105, .115, .07], em: .7 }), paint(sph(1), '#15101a', { x: s * .18, y: 1.33, z: .445, s: [.038, .098, .035] }), paint(sph(.15), w, { x: s * .22, y: .1, z: .34 }));
  g.add(M(merge(a))); const tail = new THREE.Group(), cu = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(.45, .05, -.1), new THREE.Vector3(.72, .45, -.1), new THREE.Vector3(.6, .95, -.05)]); tail.add(M(paint(new THREE.TubeGeometry(cu, 18, .085, 10), k))); tail.position.set(0, .15, -.25); g.add(tail);
  const arm = new THREE.Group(); arm.add(M(merge([paint(cap(.12, .95), k, { y: .5 }), paint(sph(.2), w, { y: 1.08 }), ...[-1, 0, 1].map((i) => paint(new THREE.ConeGeometry(.035, .16, 6), '#ffffff', { x: i * .1, y: 1.3 }))]))); arm.position.set(.1, .82, .3); g.add(arm); g.userData = { arm, tail }; arm.scale.setScalar(.001); return g;
}
export function shoal(n, col, r) {   // 群れ：1回の描画で
  const f = merge([paint(sph(1, 10, 8), (x, y) => hex(y > .1 ? col : '#f4fbff'), { s: [.24, .1, .05] }), paint(new THREE.ConeGeometry(.09, .16, 4), col, { x: -.28, rz: -PI / 2, s: [1, 1, .4] }), paint(sph(.02, 6, 5), '#101018', { x: .15, y: .025, z: .045 })]);
  const mt = mkMat({ roughness: .3 }, { em: 1 }), pb = mt.onBeforeCompile; mt.onBeforeCompile = (s) => { pb(s); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(uT*13.+position.x*9.+instanceMatrix[3][1]*5.)*.055*(.3-position.x);'); }; mt.customProgramCacheKey = () => 'fish';
  const m = new THREE.InstancedMesh(f, mt, n), d = new THREE.Object3D(), o = []; m.frustumCulled = false; for (let i = 0; i < n; i++) o.push([Math.random() * 6.28, (Math.random() - .5), Math.random(), .8 + Math.random() * .5]);
  m.userData.up = (cx, cy, cz, t, sp, sc) => { for (let i = 0; i < n; i++) { const q = o[i], a = q[0] + t * sp * q[3], R = r * (.6 + q[2] * .5); d.position.set(cx + Math.cos(a) * R, cy + q[1] * r * .7 + Math.sin(a * 2 + q[0]) * .3, cz + Math.sin(a) * R * .7); d.rotation.set(0, -a - (sp > 0 ? PI / 2 : -PI / 2), 0); d.scale.setScalar(q[3] * (sc || 1)); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; }; return m;
}
export function kite(s = 1) {   // 六角だこ
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#e23b2e'; x.beginPath(); x.arc(256, 215, 142, 0, 7); x.fill(); x.fillStyle = '#1d3f8f'; for (let k = 0; k < 3; k++) for (let i = -1; i < 7; i++) { x.beginPath(); x.arc(i * 96 + (k % 2) * 48, 440 + k * 40, 56, PI, 0); x.fillStyle = '#1d3f8f'; x.fill(); x.beginPath(); x.arc(i * 96 + (k % 2) * 48, 440 + k * 40, 40, PI, 0); x.fillStyle = '#fffaf0'; x.fill(); x.beginPath(); x.arc(i * 96 + (k % 2) * 48, 440 + k * 40, 24, PI, 0); x.fillStyle = '#1d3f8f'; x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sh = new THREE.Shape([[0, 1.75], [1.25, .95], [1.25, -.95], [0, -1.75], [-1.25, -.95], [-1.25, .95]].map((p) => new THREE.Vector2(...p))), g0 = new THREE.ShapeGeometry(sh), P = g0.attributes.position, uv = g0.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 2.7 + .5, P.getY(i) / 3.6 + .5);
  const g = new THREE.Group(); g.add(new THREE.Mesh(g0, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: .8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .28 })));
  const w = '#c99a5b'; g.add(M(merge([paint(cyl(.035, .035, 3.5, 8), w, { z: .03 }), paint(cyl(.03, .03, 2.5, 8), w, { y: .95, z: .03, rz: PI / 2 }), paint(cyl(.03, .03, 2.5, 8), w, { y: -.95, z: .03, rz: PI / 2 })]))); g.scale.setScalar(s); return g;
}
export { M };
