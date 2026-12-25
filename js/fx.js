// 粒：あわ・しぶき・光・けむり・すみ・羽
import * as THREE from 'three';
const N = 900;
export const K = { bubble: 0, drop: 1, spark: 2, puff: 3, ink: 4, feather: 5, ring: 6, shard: 7, heart: 8 };
export class Fx {
  constructor(scene) {
    this.p = new Float32Array(N * 3); this.c = new Float32Array(N * 4); this.s = new Float32Array(N * 3); this.o = Array.from({ length: N }, () => ({ l: 0 })); this.i = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 3));
    this.u = { uH: { value: 800 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 col;attribute vec3 sz;uniform float uH;varying vec4 vC;varying vec2 vK;void main(){vC=col;vK=sz.yz;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=sz.x*uH*projectionMatrix[1][1]*.5/-v.z;}',
      fragmentShader: `varying vec4 vC;varying vec2 vK;void main(){vec2 p=gl_PointCoord*2.-1.;float s=sin(vK.y),c=cos(vK.y);vec2 q=mat2(c,s,-s,c)*p;float r=length(p),a=0.;vec3 k=vC.rgb;float t=vK.x;
        if(t<.5){a=smoothstep(1.,.86,r)*(.18+.75*smoothstep(.55,.95,r));a+=smoothstep(.3,.1,length(p-vec2(-.35,-.38)));}
        else if(t<1.5){a=smoothstep(1.,.7,r);k+=smoothstep(.4,.0,length(p-vec2(-.3,-.3)))*.6;}
        else if(t<2.5){float x=max(0.,1.-r);a=x*x*x*1.2+max(0.,1.-abs(q.x)*9.)*max(0.,1.-abs(q.y))*.8+max(0.,1.-abs(q.y)*9.)*max(0.,1.-abs(q.x))*.8;}
        else if(t<3.5){a=smoothstep(1.,.1,r)*.55;}
        else if(t<4.5){a=smoothstep(1.,.45,r+sin(atan(p.y,p.x)*5.+vK.y)*.12);}
        else if(t<5.5){a=smoothstep(1.,.85,length(q*vec2(1.,3.2)));k-=abs(q.y)*.5;}
        else if(t<6.5){a=smoothstep(1.,.93,r)*smoothstep(.72,.9,r);}
        else {a=step(abs(q.x)*.8+abs(q.y)*1.1,.7);k*=.8+.35*q.y;}
        gl_FragColor=vec4(k,a*vC.a);if(gl_FragColor.a<.01)discard;}` }));
    this.m.frustumCulled = false; this.m.renderOrder = 8; scene.add(this.m);
  }
  add(k, x, y, z, vx, vy, vz, size, life, col, o = {}) {
    const q = this.o[this.i], j = this.i; this.i = (this.i + 1) % N; const c = new THREE.Color(col);
    Object.assign(q, { k, x, y, z, vx, vy, vz, size, life, l: life, r: c.r, g: c.g, b: c.b, a: o.a ?? 1, gr: o.g ?? 0, dr: o.d ?? 1.5, grow: o.grow ?? 0, rot: Math.random() * 6, vr: o.vr ?? (Math.random() - .5) * 6 }); q.j = j;
  }
  burst(k, x, y, n, sp, size, life, col, o = {}) {
    for (let i = 0; i < n; i++) { const a = o.dir != null ? o.dir + (Math.random() - .5) * (o.cone ?? 1) : Math.random() * 6.283, v = sp * (.35 + Math.random() * .8); this.add(k, x + Math.cos(a) * (o.r || 0), y + Math.sin(a) * (o.r || 0), (o.z || 0) + (Math.random() - .3) * .9, Math.cos(a) * v, Math.sin(a) * v, (Math.random() - .5) * v * .7, size * (.5 + Math.random() * .9), life * (.6 + Math.random() * .7), Array.isArray(col) ? col[Math.random() * col.length | 0] : col, o); }
  }
  update(dt) {
    for (let j = 0; j < N; j++) {
      const q = this.o[j]; if (q.l <= 0) { if (this.s[j * 3]) this.s[j * 3] = 0; continue; }
      q.l -= dt; const d = Math.exp(-q.dr * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d + q.gr * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.vr * dt;
      const u = Math.max(0, q.l / q.life); this.p[j * 3] = q.x; this.p[j * 3 + 1] = q.y; this.p[j * 3 + 2] = q.z; const a = q.a * Math.min(1, u * 2.2);
      this.c[j * 4] = q.r; this.c[j * 4 + 1] = q.g; this.c[j * 4 + 2] = q.b; this.c[j * 4 + 3] = a; this.s[j * 3] = q.size * (1 + q.grow * (1 - u)); this.s[j * 3 + 1] = q.k; this.s[j * 3 + 2] = q.rot;
    }
    const A = this.m.geometry.attributes; A.position.needsUpdate = A.col.needsUpdate = A.sz.needsUpdate = true;
  }
}
