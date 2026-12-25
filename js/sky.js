// 空・海・光。高さ(カメラのy)で 深海→夕やけの港→夜の町→嵐 と うつりかわる
import * as THREE from 'three';
export const SEA = 60;
const C = (h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);   // 表示色のまま使う
export const U = {
  uT: { value: 0 }, uTop: { value: C('#0b4a6e') }, uBot: { value: C('#03142b') }, uSeaTop: { value: C('#4fd0d8') }, uSeaBot: { value: C('#0b4a78') }, uFogK: { value: .05 }, uRes: { value: new THREE.Vector2(1, 1) },
  uCam: { value: new THREE.Vector3() }, uUnder: { value: 1 }, uStar: { value: 0 }, uDusk: { value: 0 }, uStorm: { value: 0 }, uFlash: { value: 0 }, uCaus: { value: 1 }, uWet: { value: 0 }, uDawn: { value: 0 }, uSea: { value: SEA },
};
export const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}
float caus(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.7+t*(.7+float(i)*.23)),cos(q.x*1.9-t*.6))*.55;c+=abs(sin(q.x+q.y*.6));}c/=3.;return pow(1.-c,3.)*3.;}
`;
const HEAD = 'uniform float uT,uFogK,uCaus,uFlash,uSea,uWet;uniform vec3 uTop,uBot,uSeaTop,uSeaBot;uniform vec2 uRes;varying vec3 vW;\n' + NOISE;
// どの素材にも 水の色・ゆらめく光・遠くのかすみ を足す
export function patch(s, o = {}) {
  Object.assign(s.uniforms, U);
  s.vertexShader = 'varying vec3 vW;uniform float uT;' + (o.em ? 'attribute float em;varying float vEm;' : '') + '\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec4 wp=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      wp=instanceMatrix*wp;
    #endif
    vW=(modelMatrix*wp).xyz; ${o.em ? 'vEm=em;' : ''} }`);
  s.fragmentShader = HEAD + (o.em ? 'varying float vEm;' : '') + '\n' + s.fragmentShader
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.detail ? `float dl=fbm(vW*1.6); float dn=dl*.75+vn(vW*vec3(5.,6.5,5.))*.25; diffuseColor.rgb*=mix(.66,1.26,dn);` : ''))
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.detail ? `{ float b=dl*.24; vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(b)*r1+dFdy(b)*r2); normal=normalize(abs(det)*normal-g*.34); }` : ''))
    .replace('#include <opaque_fragment>', `
      { float dep=clamp((uSea-vW.y)/uSea,0.,1.); float under=smoothstep(uSea+.1,uSea-.3,vW.y);
        vec3 wn=inverseTransformDirection(normal,viewMatrix); float c=caus(vW.xz*.55+vW.y*vec2(.32,.18),uT*1.1);
        outgoingLight+=diffuseColor.rgb*vec3(.55,.95,1.)*c*under*uCaus*(.25+.75*clamp(wn.y*.8+.4,0.,1.))*mix(1.5,.28,dep);
        outgoingLight*=mix(vec3(1.),mix(vec3(.78,1.,1.06),vec3(.42,.72,1.05),dep),under);
        outgoingLight+=diffuseColor.rgb*uFlash*1.6*(1.-under); ${o.em ? 'outgoingLight+=diffuseColor.rgb*vEm;' : ''} }
      #include <opaque_fragment>`)
    .replace('#include <fog_fragment>', `{ float f=1.-exp(-max(0.,-vW.z-1.4)*uFogK); float sy=gl_FragCoord.y/uRes.y; vec3 fc=vW.y<uSea?mix(uSeaBot,uSeaTop,smoothstep(0.,1.,sy)):mix(uBot,uTop,smoothstep(.0,.95,sy));
        ${o.em ? 'f*=1.-clamp(vEm*.4,0.,.6);' : ''} gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,f); }`);
}
export const mkMat = (p = {}, o = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .78, metalness: 0 }, p)); m.onBeforeCompile = (s) => patch(s, o); m.customProgramCacheKey = () => 'p' + JSON.stringify(o); return m; };

const KEY = [   // y, 上の色, 下の色, 太陽の色, 太陽, 空の光, 地の光, 環境, かすみ, 星, 夕, 嵐
  [0, '#0d5a82', '#021226', '#7fd4ff', 1.0, '#4fa8d8', '#123058', 1.5, .075, 0, 0, 0],
  [30, '#1383ab', '#052c50', '#a5e6ff', 1.6, '#6cc8ec', '#1b4a78', 1.8, .06, 0, 0, 0],
  [55, '#5fdde0', '#1274a6', '#e8ffff', 2.6, '#a8f0ff', '#2f7fa8', 2.1, .05, 0, 0, 0],
  [61, '#4a5bb0', '#ffbe86', '#ffd9a0', 3.0, '#ffd8c8', '#6a5a98', 1.7, .018, 0, 1, 0],
  [84, '#3d3f8f', '#ff9d78', '#ffbf88', 2.8, '#ffc0b0', '#5a4a90', 1.5, .02, .15, 1, 0],
  [108, '#1d2160', '#c65f86', '#ff9f90', 1.7, '#a890d8', '#3f3a78', 1.4, .022, .6, .5, 0],
  [124, '#0b1140', '#3c3580', '#a8b8ff', 1.25, '#7f8ce0', '#4a3a6c', 1.35, .024, 1, 0, 0],
  [160, '#070c2c', '#2a3068', '#9fb4ff', 1.15, '#7484d0', '#3f3a68', 1.25, .026, 1, 0, 0],
  [176, '#0d1424', '#34465e', '#a8c0dc', 1.2, '#7c92b4', '#39465c', 1.35, .04, .15, 0, .8],
  [230, '#0a101c', '#2c3c52', '#a8c0dc', 1.2, '#7c92b4', '#39465c', 1.35, .045, 0, 0, 1],
].map((k) => k.map((v) => typeof v === 'string' ? C(v) : v));

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.position.set(6, 14, 11); scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x334466, 1.6); scene.add(this.hemi);
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: `varying vec2 vU;uniform float uT,uUnder,uStar,uDusk,uStorm,uFlash,uSea,uDawn;uniform vec3 uTop,uBot,uSeaTop,uSeaBot,uCam;uniform vec2 uRes;` + NOISE + `
      void main(){ float asp=uRes.x/uRes.y; vec2 p=vec2((vU.x-.5)*asp,vU.y); vec3 col;
        if(uUnder>.5){ col=mix(uSeaBot,uSeaTop,smoothstep(0.,1.,vU.y)); float d=clamp(uCam.y/uSea,0.,1.);
          vec2 q=p-vec2(.12-uCam.x*.01,1.35); float a=atan(q.x,-q.y); float r=length(q);
          float ray=vn(vec3(a*9.+uCam.y*.02,uT*.16,1.))*vn(vec3(a*23.-3.,uT*.24,5.)); col+=vec3(.45,.85,.9)*pow(ray,1.5)*(1.15-r*.55)*mix(.35,1.1,d)*step(0.,1.3-r*.5);
          col+=vec3(.02,.06,.09)*fbm(vec3(p*3.+vec2(uCam.x*.02,uCam.y*.03),uT*.05));
        } else { col=mix(uBot,uTop,smoothstep(.0,.95,vU.y)); vec2 w=vec2(p.x+uCam.x*.004,p.y+uCam.y*.006);
          vec2 g=floor(w*70.); float s=h31(vec3(g,3.)); vec2 f=fract(w*70.)-.5; col+=uStar*step(.975,s)*smoothstep(.22,.0,length(f))*(.55+.45*sin(uT*2.+s*900.))*vec3(.9,.95,1.)*smoothstep(.2,.6,vU.y);
          vec2 m=p-vec2(.13,.80); float md=length(m); col=mix(col,vec3(1.,.97,.84)*(.88+.12*vn(vec3(m*40.,2.))),uStar*smoothstep(.056,.053,md)*step(.5,uStar)*(1.-uStorm)); col+=uStar*(1.-uStorm)*vec3(.35,.38,.55)*exp(-md*9.)*.7*step(.3,uStar);
          float sy=.42-(uCam.y-uSea)*.008; float sd=length(p-vec2(-.10,sy)); col+=uDusk*(vec3(1.,.62,.3)*exp(-sd*4.)*.55); col=mix(col,vec3(1.,.93,.72),uDusk*smoothstep(.085,.078,sd));
          float cl=fbm(vec3(w.x*2.2+uT*mix(.008,.10,uStorm),w.y*5.5,uT*.02)); float cm=smoothstep(mix(.55,.36,uStorm),.8,cl); vec3 cc=mix(mix(vec3(.55,.45,.75),vec3(1.,.72,.62),uDusk),vec3(.17,.21,.28),uStorm); cc=mix(cc,vec3(.16,.17,.36),uStar*(1.-uStorm)*.85); col=mix(col,cc,cm*mix(.6,.85,uStorm));
          col+=uFlash*vec3(.6,.68,.9)*(.35+cl); }
        gl_FragColor=vec4(col+(h31(vec3(gl_FragCoord.xy,uT))-.5)/160.,1.); }` }));
    bg.frustumCulled = false; bg.renderOrder = -100; this.bg = bg; scene.add(bg);
    // 海面
    this.rip = [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 0)); this.ri = 0; U.uRip = { value: this.rip };
    const W = `float wv(vec2 p,float t){return sin(p.x*.55+t*1.1)*.10+sin(p.x*.23-p.y*.31+t*.8)*.13+sin(p.y*.7+t*1.4+p.x*.2)*.07;}
      uniform vec4 uRip[4]; float rp(vec2 p,float t){float h=0.;for(int i=0;i<4;i++){float a=t-uRip[i].z;if(a>0.&&a<3.5){float d=length(p-uRip[i].xy);h+=uRip[i].w*sin((d-a*5.)*2.4)*exp(-abs(d-a*5.)*.7)*exp(-a*1.4);}}return h;}`;
    const g = new THREE.PlaneGeometry(150, 74, 150, 74); g.rotateX(-PI2); g.translate(0, 0, -33.6);
    this.surf = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, side: THREE.DoubleSide, vertexShader: `uniform float uT;varying vec3 vW;varying vec3 vN;${W}
      void main(){vec3 p=position;vec2 q=p.xz;float t=uT;p.y+=wv(q,t)+rp(q,t);float e=.12;float a=wv(q+vec2(e,0.),t)+rp(q+vec2(e,0.),t),b=wv(q+vec2(0.,e),t)+rp(q+vec2(0.,e),t),c=wv(q,t)+rp(q,t);vN=normalize(vec3(c-a,e,c-b));vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform float uT,uDusk;uniform vec3 uTop,uBot,uSeaTop,uSeaBot,uCam;varying vec3 vW;varying vec3 vN;` + NOISE + `
      void main(){ vec3 V=normalize(uCam-vW); vec2 q=vW.xz; float n1=vn(vec3(q*vec2(1.3,2.6),uT*.7)),n2=vn(vec3(q*vec2(3.1,6.),uT*1.1)); vec3 N=normalize(vN+vec3(n1-.5,0.,n2-.5)*.24*(1.-.8*smoothstep(4.,34.,-vW.z))); float far=smoothstep(12.,64.,-vW.z);
        if(uCam.y>vW.y){ float fr=pow(1.-clamp(dot(V,N),0.,1.),3.); vec3 c=mix(vec3(.05,.27,.42),mix(uBot,uTop,.35),clamp(.24+fr*.6,0.,.8)); 
          float gl=pow(clamp(n1*n2*2.1,0.,1.),5.)*exp(-abs(q.x+2.+V.x*4.)*.13); float nf=1.-smoothstep(3.,30.,-vW.z); c+=vec3(1.,.74,.45)*gl*2.2*uDusk*(.35+.65*nf); c+=vec3(.9)*smoothstep(.80,.95,n1*n2*1.4+.1)*.16*nf; c=mix(c,uBot,far*.75); gl_FragColor=vec4(c,mix(.86,1.,far)); }
        else { float a=caus(q*.4,uT*1.3); vec3 c=mix(uSeaTop*1.02,vec3(.9,1.,.95),clamp(a*.5+n1*.25,0.,1.)); c=mix(c,uSeaTop,far); gl_FragColor=vec4(c,.93); } }` }));
    this.surf.position.y = SEA; this.surf.renderOrder = 3; scene.add(this.surf);
    // 海の手前の断面 と いちばん奥
    const cut = (z, a, front) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(170, SEA + 30, front ? 170 : 1, 1), new THREE.ShaderMaterial({ uniforms: U, transparent: front, depthWrite: !front, vertexShader: `uniform float uT;varying vec3 vW;varying float vH;${W} void main(){vec3 p=position;vH=uv.y;${front ? 'if(uv.y>.5)p.y+=wv(vec2(p.x,3.4),uT)+rp(vec2(p.x,3.4),uT);' : ''}vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform float uSea,uT;uniform vec3 uSeaTop,uSeaBot,uCam;varying vec3 vW;varying float vH; void main(){ float d=clamp((uSea-vW.y)/14.,0.,1.); vec3 c=mix(uSeaTop,uSeaBot,d); ${front ? 'float e=smoothstep(.0030,.0,1.-vH); gl_FragColor=vec4(mix(c,vec3(.9,1.,1.),e*.75),mix(.10+d*.16,.85,e)*smoothstep(-1.,1.5,uCam.y-uSea));' : 'gl_FragColor=vec4(c,1.);'} }` })); m.position.set(0, (SEA - 30) / 2, z); m.renderOrder = front ? 6 : -50; scene.add(m); return m; };
    this.front = cut(3.4, .3, true); this.back = cut(-62, 1, false);
    this.y = -1; this.flash = 0;
  }
  ripple(x, w) { this.rip[this.ri].set(x, 0, U.uT.value, w); this.ri = (this.ri + 1) % 4; }
  wave(x) { const t = U.uT.value; return SEA + Math.sin(x * .55 + t * 1.1) * .1 + Math.sin(x * .23 + t * .8) * .13 + Math.sin(t * 1.4 + x * .2) * .07; }
  update(cam, dt) {
    const y = Math.max(0, Math.min(229.9, cam.y)); let i = 0; while (i < KEY.length - 2 && KEY[i + 1][0] <= y) i++;
    const a = KEY[i], b = KEY[i + 1], under = cam.y < SEA; let k = (y - a[0]) / (b[0] - a[0]); if (i === 2) k = under ? 0 : 1;
    const L = (n) => a[n] + (b[n] - a[n]) * k, K = (o, n) => o.copy(a[n]).lerp(b[n], k);
    U.uCam.value.copy(cam); U.uUnder.value = under ? 1 : 0;
    if (under) { K(U.uTop.value, 1); K(U.uBot.value, 2); U.uSeaTop.value.copy(U.uTop.value); U.uSeaBot.value.copy(U.uBot.value); } else { K(U.uTop.value, 1); K(U.uBot.value, 2); U.uSeaTop.value.setRGB(.30, .70, .80); U.uSeaBot.value.setRGB(.05, .32, .52); }
    const lin = (c, n) => { K(c, n); c.convertSRGBToLinear(); };
    lin(this.sun.color, 3); this.sun.intensity = L(4); lin(this.hemi.color, 5); lin(this.hemi.groundColor, 6); this.hemi.intensity = L(7); U.uFogK.value = L(8); U.uStar.value = L(9); U.uDusk.value = L(10); U.uStorm.value = L(11);
    this.flash = Math.max(0, this.flash - dt * 2.6); U.uFlash.value = this.flash * (.6 + .4 * Math.sin(U.uT.value * 60));
    this.surf.visible = this.front.visible = this.back.visible = Math.abs(cam.y - SEA) < 34; this.front.visible = this.front.visible && cam.y > SEA - 1.5; this.back.visible = this.back.visible && !under;
  }
}
const PI2 = Math.PI / 2;
