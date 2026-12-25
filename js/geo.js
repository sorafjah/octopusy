// 形づくりの道具
import * as THREE from 'three';
import { mergeGeometries } from '../lib/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from '../lib/RoundedBoxGeometry.js';
import { mkMat } from './sky.js';
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const h3 = (x, y, z) => hash(x + y * 57.3 + z * 113.7), sm = (t) => t * t * (3 - 2 * t), lp = (a, b, t) => a + (b - a) * t;
export function n3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = sm(x - X), b = sm(y - Y), c = sm(z - Z), g = (i, j, k) => h3(X + i, Y + j, Z + k); return lp(lp(lp(g(0, 0, 0), g(1, 0, 0), a), lp(g(0, 1, 0), g(1, 1, 0), a), b), lp(lp(g(0, 0, 1), g(1, 0, 1), a), lp(g(0, 1, 1), g(1, 1, 1), a), b), c); }
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export const hex = (h) => { _c.set(h); return [_c.r, _c.g, _c.b]; };
export function paint(g, col, o = {}) {
  g = g.clone(); if (g.index === null) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.morphAttributes = {}; g.clearGroups();
  const n = g.attributes.position.count, c = new Float32Array(n * 3), e = new Float32Array(n), P = g.attributes.position, N = g.attributes.normal, f = typeof col === 'function' ? col : null, b = f ? null : hex(col);
  for (let i = 0; i < n; i++) { const k = f ? f(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)) : b; c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; e[i] = o.em || 0; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('em', new THREE.BufferAttribute(e, 1));
  _e.set(o.rx || 0, o.ry || 0, o.rz || 0, o.ord || 'XYZ'); _q.setFromEuler(_e); _p.set(o.x || 0, o.y || 0, o.z || 0); typeof o.s === 'number' ? _s.setScalar(o.s) : o.s ? _s.set(...o.s) : _s.set(1, 1, 1); g.applyMatrix4(_m.compose(_p, _q, _s)); return g;
}
export const merge = (a) => mergeGeometries(a, false);
let MAT; export const mat = () => MAT || (MAT = mkMat({}, { detail: 1, em: 1 }));
let SM; export const smooth = () => SM || (SM = mkMat({ roughness: .42 }, { em: 1 }));
export class Batch {
  constructor() { this.b = {}; }
  add(g, col, o = {}) { const k = Math.floor((o.y || 0) / 14) + (o.far ? 'f' : ''); (this.b[k] || (this.b[k] = [])).push(paint(g, col, o)); }
  build(scene) { for (const k in this.b) { const m = new THREE.Mesh(merge(this.b[k]), mat()); m.receiveShadow = true; m.castShadow = !k.endsWith('f'); scene.add(m); } this.b = {}; }
}
export const box = (w, h, d, r = .08) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a, b, h, n = 18, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const sph = (r = 1, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b);
export const cap = (r, l, a = 8, b = 16) => new THREE.CapsuleGeometry(r, l, a, b);
export const tor = (R, r, a = 10, b = 28, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc);
export function rockGeo(r, len, seed, rough = .22, dz = 1) {   // 岩：なめらかに でこぼこ
  const g = len > 0 ? new THREE.CapsuleGeometry(r, len, 14, 34, 6) : new THREE.SphereGeometry(r, 40, 28); if (len > 0) g.rotateZ(Math.PI / 2);
  const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 1.5 / Math.max(.8, r); const a = n3(x * f + seed, y * f, z * f + seed * 2) - .5, b = n3(x * f * 2.6, y * f * 2.6 + seed, z * f * 2.6) - .5, d = (a * 1.5 + b * .6) * rough * r; P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, (z + N.getZ(i) * d) * dz); }
  // つなぎ目のない法線
  g.deleteAttribute('uv'); g.computeVertexNormals(); const map = {}; for (let i = 0; i < P.count; i++) { const k = P.getX(i).toFixed(3) + P.getY(i).toFixed(3) + P.getZ(i).toFixed(3); (map[k] || (map[k] = [])).push(i); }
  for (const k in map) { const a = map[k]; if (a.length > 1) { let x = 0, y = 0, z = 0; for (const i of a) { x += N.getX(i); y += N.getY(i); z += N.getZ(i); } const l = Math.hypot(x, y, z) || 1; for (const i of a) N.setXYZ(i, x / l, y / l, z / l); } } return g;
}
export function sign(text, bg, fg, w, h, vertical = false) {
  const c = document.createElement('canvas'), k = 96; c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = fg; x.lineWidth = 5; x.strokeRect(9, 9, c.width - 18, c.height - 18); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  const s = vertical ? Math.min(c.width * .72, c.height / text.length * .86) : Math.min(c.height * .68, c.width / text.length * .86); x.font = `700 ${s}px "BIZ UDPGothic",sans-serif`;
  if (vertical) [...text].forEach((t, i) => x.fillText(t, c.width / 2, c.height * (i + .5) / text.length)); else x.fillText(text, c.width / 2, c.height * .53);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
}
