import * as THREE from 'three';
import { Octo, loadOcto } from './octo.js';
import { Sky, SEA, U, patch, NOISE } from './sky.js';
import { Fx } from './fx.js';
import { Level, ZONES, sd } from './level.js';
import { Flight } from './flight.js';
import * as A from './audio.js';
const S = A.S, $ = (q) => document.querySelector(q), V3 = THREE.Vector3, PI = Math.PI, clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const Q = new URLSearchParams(location.search), TEST = Q.has('test'), R = .5, G = 24, MAXD = 4, MAXL = 3;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('octo_' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('octo_' + k, JSON.stringify(v)); } catch (e) { } } };
const cv = $('#c'), re = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
re.toneMapping = THREE.ACESFilmicToneMapping; re.toneMappingExposure = 1.12; re.shadowMap.enabled = true; re.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, .1, 400);
const env = (() => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.10,.13,.24),vec3(.55,.75,1.),smoothstep(-.5,.7,n.y));c+=vec3(3.)*smoothstep(.93,.97,dot(n,normalize(vec3(.4,.7,.6))));c+=vec3(1.2)*smoothstep(.9,.96,dot(n,normalize(vec3(-.8,.25,.5))));gl_FragColor=vec4(c,1.);}' }))); const p = new THREE.PMREMGenerator(re), t = p.fromScene(s, .03).texture; p.dispose(); return t; })();
scene.environment = env; scene.environmentIntensity = .45;
const sky = new Sky(scene), fx = new Fx(scene); let L, octo, fl;
sky.sun.castShadow = true; sky.sun.shadow.mapSize.set(1024, 1024); Object.assign(sky.sun.shadow.camera, { left: -11, right: 11, top: 12, bottom: -12, near: 1, far: 60 }); sky.sun.shadow.bias = -.0012; sky.sun.shadow.normalBias = .04;
const lamp = new THREE.PointLight(0xffd9b0, 0, 13, 1.6); scene.add(lamp);

// 予測の点・雨・海の雪・いなずま
const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .92, depthTest: false }), 16); dots.renderOrder = 20; dots.frustumCulled = false; dots.visible = false; scene.add(dots);
const mkPts = (n, vs, fs, line) => { const g = new THREE.BufferGeometry(), m = line ? n * 2 : n, p = new Float32Array(m * 3), e = new Float32Array(m); for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; if (line) { p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; } else p.set(a, i * 3); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1)); const mt = new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uCam: U.uCam, uW: { value: 0 }, uA: { value: 1 }, uH: { value: 800 } }, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: fs }), o = line ? new THREE.LineSegments(g, mt) : new THREE.Points(g, mt); o.frustumCulled = false; o.renderOrder = 7; scene.add(o); return o; };
const rain = mkPts(420, 'attribute float e;uniform float uT,uW;uniform vec3 uCam;varying float a;void main(){vec3 p=position;float s=26.+p.z*10.;p.y=mod(p.y*30.-uT*s-uCam.y,30.)-15.;p.x=mod(p.x*30.+uT*uW-uCam.x,30.)-15.;float l=.9;p.y+=e*l;p.x-=e*l*uW/s;a=(1.-e)*.5;vec4 v=viewMatrix*vec4(uCam.x+p.x,uCam.y+p.y,-6.+position.z*10.,1.);gl_Position=projectionMatrix*v;}', 'varying float a;uniform float uA;void main(){gl_FragColor=vec4(.75,.86,1.,a*uA);}', true);
const snow = mkPts(150, 'uniform float uT,uH;uniform vec3 uCam;varying float a;void main(){vec3 p=position;p.y=mod(p.y*24.-uT*(.2+p.z*.4)-uCam.y,24.)-12.;p.x=mod(p.x*24.+sin(uT*.3+p.z*20.)*.8-uCam.x,24.)-12.;float y=uCam.y+p.y;a=step(y,59.8)*(.2+.4*position.z);vec4 v=viewMatrix*vec4(uCam.x+p.x,y,-7.+position.z*11.,1.);gl_Position=projectionMatrix*v;gl_PointSize=(.05+.07*fract(position.x*31.))*uH*projectionMatrix[1][1]*.5/-v.z;}', 'varying float a;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(.8,.97,1.,a*smoothstep(1.,.2,r));}');
const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xeef4ff, side: THREE.DoubleSide, transparent: true })); bolt.visible = false; bolt.frustumCulled = false; bolt.renderOrder = 9; scene.add(bolt);
const warn = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 40), new THREE.ShaderMaterial({ uniforms: { uT: U.uT, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float uT,k;void main(){float d=abs(u.x-.5)*2.;float l=smoothstep(.12,.0,abs(d-(1.-k*.75)));gl_FragColor=vec4((vec3(1.,.25,.12)*.30*(1.-d)+vec3(1.,.75,.3)*l)*(.6+.4*sin(uT*34.))*(.5+k),1.);}' })); warn.visible = false; warn.renderOrder = 9; scene.add(warn);
function setBolt(x, y0, y1) { const p = [], ix = []; let px = x; for (let i = 0; i <= 22; i++) { const y = lerp(y1, y0, i / 22); const w = .2 * (.5 + Math.random()); p.push(px - w, y, .3, px + w, y, .3); if (i) { const b = i * 2; ix.push(b - 2, b - 1, b, b - 1, b + 1, b); } px = x + (Math.random() - .5) * 1.1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); bolt.geometry.dispose(); bolt.geometry = g; }

// ===== 状態 =====
let over = 0, mode = 'load', T = 0, ts = 1, stop = 0, shake = 0, zoom = 0, W = 1, H = 1, halfH = 9, flick = store.get('flick', false), aim = null, hintT = 0, cx = 0, cy = 4, cvy = 0, wipe = null;
const p = { x: 0, y: 1, vx: 0, vy: 0, st: 'home', n: { x: 0, y: 1 }, drops: MAXD, life: MAXL }, run = { t: 0, chain: 0, best: 0, crab: 0, score: 0, pearls: [], zone: 0, from: 0 }, eel = { on: false, y: 12, x: 0, done: false, end: 0, roar: 0 }, st = { next: 5, x: 0, t: 0, ph: 0, gust: 0, gT: 6, rain: 0 };
let pearls = store.get('pearls', []), zoneMax = store.get('zone', 0), cp = { x: 0, y: 3 };
const el = { hud: $('#hud'), dr: [...document.querySelectorAll('#drops i')], chain: $('#chain'), zn: $('#zone'), tip: $('#tip'), bar: $('#bar b'), li: [...document.querySelectorAll('#life i')], fl: $('#fl'), wipe: $('#wipe') };
const setMode = (m) => { mode = m; document.body.dataset.mode = m; };
function hudDrops() { el.dr.forEach((e, i) => e.classList.toggle('on', i < p.drops)); }
function hudLife() { el.li.forEach((e, i) => e.classList.toggle('on', i < p.life)); }
// しんじゅの ごほうび：しばらく むてき＋水てき 使いほうだい。8こ ぜんぶで 金のタコ
const STAR = 12, GOLD = new THREE.Color('#ffc21a'), RB = new THREE.Color(), gold = () => pearls.length >= 8;
function star(t) { p.star = t; document.body.classList.toggle('star', t > 0); }
function heal(n) { if (p.life < MAXL) { p.life = Math.min(MAXL, p.life + n); hudLife(); pop($('#life')); } }
// ライフを 1つ へらす。0に なったら ゲームオーバー（true を返す）
function damage() { p.life = Math.max(0, p.life - 1); hudLife(); pop($('#life'), 'no'); if (p.life === 1) tip('あと 1回！ カニを 食べると 回復', 2.2); if (p.life) return false; over = .001; p.stun = 99; p.inv = 99; aim = null; S.unstretch(); endChain(); tip(''); A.duck(.35); return true; }
function pop(e, c = 'pop') { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }
function flash(c, o = .6) { el.fl.style.transition = 'none'; el.fl.style.background = c; el.fl.style.opacity = o; requestAnimationFrame(() => { el.fl.style.transition = 'opacity .5s'; el.fl.style.opacity = 0; }); }
function tip(t, s = 3.2) { el.tip.textContent = t; el.tip.classList.toggle('on', !!t); hintT = s; }
const vib = (n) => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) { } };
function chain(x, y, c = '#fff3b0') { run.chain++; run.chainT = 3.4; run.best = Math.max(run.best, run.chain); run.score += 10 * run.chain; if (run.chain > 1) { el.chain.innerHTML = `<b>${run.chain}</b>れんぞく`; el.chain.classList.add('on'); pop(el.chain); } fx.add(6, x, y, .4, 0, 0, 0, 1.6, .4, c, { grow: 1.8 }); return Math.min(13, run.chain - 1); }
function endChain() { if (run.chain) { run.chain = 0; el.chain.classList.remove('on'); } }
function refill(q) { if (p.drops < MAXD) { p.drops = q ? Math.min(MAXD, p.drops + q) : MAXD; q || S.refill(); hudDrops(); pop($('#drops')); } }

function zone(i, quiet) {
  if (i <= run.zone && !quiet) return; run.zone = i; zoneMax = Math.max(zoneMax, i); store.set('zone', zoneMax); const z = ZONES[i]; A.music(z.bgm); if (ZONES[i + 1]) setTimeout(() => A.preload(ZONES[i + 1].bgm), 9000);
  if (!quiet) heal(MAXL);
  el.zn.innerHTML = `<b>${z.n}</b><span>${z.s}</span>`; pop(el.zn, 'show'); if (i) S.zone();
}
function start(i) {
  L.reset(); octo.root.visible = true; if (octo.root.parent !== scene) scene.add(octo.root); octo.first = true; Object.assign(run, { t: 0, chain: 0, best: 0, crab: 0, score: 0, pearls: [], zone: i, from: i, k: 0 }); Object.assign(eel, { on: false, y: 12, done: i > 0, end: 0 }); Object.assign(st, { next: 6, ph: 0, gT: 8, gust: 0, rain: 0 }); L.eel.visible = false; endChain();
  for (const it of L.items) if (it.k === 'pearl' && pearls.includes(it.id)) { it.on = true; }
  p.drops = MAXD; tip(''); p.inv = 0; p.stun = 0; p.vx = p.vy = 0; p.solid = null; p.ign = null; p.breach = i > 0; p.camo = 0; p.tk = null; p.cr = 0; p.life = MAXL; over = 0; run.cont = 0; star(0); hudLife(); hudDrops(); aim = null; wipe = null; el.wipe.style.display = 'none'; $('#hand').classList.remove('on');
  if (i === 0) { p.st = 'home'; p.x = 0; p.y = 2.6; cp = { x: 0, y: 3.4 }; } else { const z = ZONES[i]; p.x = z.cp[0]; p.y = z.cp[1]; p.st = 'air'; cp = { x: p.x, y: p.y }; if (i === 2) cp.tank = 1; }
  cx = p.x * .5; cy = p.y + 3; cvy = 0; setMode('play'); zone(i, true); hint = 0; if (i === 0) $('#hand').classList.add('on'); A.duck(1);
}
let hint = 0;

// ===== うごき =====
function power() { if (!aim) return null; let dx = aim.x - aim.sx, dy = -(aim.y - aim.sy); const mx = Math.min(W, H) * .27, l = Math.hypot(dx, dy); if (l < mx * .1) return null; const k = clamp((l - mx * .06) / (mx * .94), .05, 1), s = flick ? 1 : -1; return { x: dx / l * s, y: dy / l * s, k }; }
const canAct = () => (mode === 'play') && !p.stun && !wipe && p.st !== 'pipe' && !(p.st === 'home' && run.k > 0);
const inTank = () => p.st === 'water' && L.tanks.find((t) => p.x > t.x0 && p.x < t.x1 && p.y > t.y0 && p.y < t.y1 + .3);
const outVy = (t, v) => Math.max(v, Math.sqrt(2 * G * Math.max(.5, t.y1 + 1.7 - p.y)));   // 弱く引いても 水そうの外へは 出る
function fixDir(a) { if (a.y < .4 && inTank()) { const s = Math.sign(a.x) || 1; a.y = .4; a.x = s * .917; } if (p.st === 'stuck') { const d = a.x * p.n.x + a.y * p.n.y; if (d < .16) { a.x += p.n.x * (.16 - d); a.y += p.n.y * (.16 - d); const l = Math.hypot(a.x, a.y); a.x /= l; a.y /= l; } } return a; }
const spd = (k, s = p.st) => s === 'water' ? lerp(6, 16, k) : s === 'air' ? lerp(8, 18.5, k) : s === 'home' ? lerp(9, 14, k) : lerp(8, 20.5, k);
function launch(a) {
  if (!canAct()) return false; a = fixDir({ ...a }); const s0 = p.st, tk = inTank(), v = spd(a.k, tk ? 'stuck' : s0); p.tk = tk || null;
  if (s0 === 'air') { if (p.drops <= 0 && !(p.star > 0)) { S.empty(); pop($('#drops'), 'no'); tip('水てきが ない！ 水に 入ると もどる', 2.2); return false; } if (!(p.star > 0)) p.drops--; hudDrops(); S.spit(); fx.burst(1, p.x - a.x * .5, p.y - a.y * .5, 22, 9, .22, .7, ['#c8f4ff', '#7fdcff', '#ffffff'], { dir: Math.atan2(-a.y, -a.x), cone: .8, g: -16, d: .6 }); fx.add(6, p.x, p.y, 0, 0, 0, 0, 1.3, .3, '#d8f8ff', { grow: 1.4 }); }
  else if (s0 === 'water') { S.jet(a.k); fx.burst(0, p.x - a.x * .6, p.y - a.y * .6, 16 + a.k * 16 | 0, 6 + a.k * 5, .26, 1.3, ['#e6fbff', '#bff0ff'], { dir: Math.atan2(-a.y, -a.x), cone: .9, g: 2.4, d: 2.6 }); if (a.k > .72) for (let i = 0; i < 9; i++) fx.add(4, p.x - a.x * (.5 + i * .12), p.y - a.y * (.5 + i * .12), -.2, -a.x * (2 + Math.random() * 3) + (Math.random() - .5) * 2, -a.y * (2 + Math.random() * 3) + (Math.random() - .5) * 2, 0, .8, 1.5, '#1a1230', { a: .4, grow: 1.6, d: 2.2, vr: .6 }); }
  else { S.pop(a.k); const c = s0 === 'stuck' ? '#ffd9c0' : '#ffffff'; fx.burst(1, p.x - (p.n ? p.n.x * .4 : 0), p.y - (p.n ? p.n.y * .4 : 0), 10 + a.k * 10 | 0, 4, .14, .5, ['#ffffff', c, '#bfefff'], { g: -12, d: 1 }); if (s0 === 'hook') { p.hook.cd = .55; p.hook.sv -= a.x * 5; } if (s0 === 'home') { fx.burst(0, 0, 2.4, 26, 5, .3, 1.6, '#e6fbff', { g: 3 }); $('#hand').classList.remove('on'); run.k = 1; } }
  p.vx = a.x * v; p.vy = tk ? outVy(tk, a.y * v) : a.y * v; p.ign = p.st === 'stuck' ? p.solid : null; p.ignT = .16; p.st = L.water(p.x, p.y, sky) ? 'water' : 'air'; if (s0 === 'home') { p.st = 'water'; p.homeT = .6; } p.solid = null; p.lt = 0; p.camo = 0; octo.planted = false; octo.squash(7 + a.k * 7); octo.inflate(-5 * a.k); zoom = -a.k * .5; vib(8); return true;
}
function stick(s, q) {
  const v = Math.hypot(p.vx, p.vy); p.st = 'stuck'; p.solid = s; p.n = { x: q.nx, y: q.ny }; p.cx = p.x - q.nx * q.d; p.cy = p.y - q.ny * q.d; p.sx = s.x; p.sy = s.y; p.x = p.cx + q.nx * R; p.y = p.cy + q.ny * R; p.vx = p.vy = 0; p.stT = 0;
  const pr = proj(s); octo.plant(p.cx, p.cy, new V3(q.nx, q.ny, 0), pr); octo.squash(-clamp(v * .75, 3, 12)); S.splat(clamp(v / 20, 0, 1)); shake = Math.max(shake, clamp(v / 60, 0, .3)); vib(6);
  fx.burst(1, p.cx, p.cy, 6 + v * .6 | 0, 3 + v * .16, .13, .45, ['#ffffff', '#ffd9c0', '#bfefff'], { g: -14, d: 1.4 });
}
const proj = (s) => (x, y) => { const o = sd(s, x, y, {}); return { x: x - o.nx * o.d, y: y - o.ny * o.d, nx: o.nx, ny: o.ny }; };
// 押しつづけると、くっついたまま そっちへ 歩く
const ray = new THREE.Raycaster(), rp = new THREE.Vector2(), o2 = {}, tangent = () => ({ x: -p.n.y, y: p.n.x });
function finger() { rp.set(aim.x / W * 2 - 1, 1 - aim.y / H * 2); ray.setFromCamera(rp, cam); const r = ray.ray, k = -r.origin.z / r.direction.z; return { x: r.origin.x + r.direction.x * k, y: r.origin.y + r.direction.y * k }; }
function crawl(dt) {
  if (!aim || aim.dr || p.stun || wipe) { p.cr = 0; return; } if (power()) { aim.dr = true; p.cr = 0; return; } aim.h = (aim.h || 0) + dt; if (aim.h < .17) return;
  const f = finger(), dx = f.x - p.x, dy = f.y - p.y; let t = tangent(); const al = dx * t.x + dy * t.y;
  if (!aim.cd) { if (Math.abs(al) < .35) return; aim.cd = Math.sign(al); }
  if (al * aim.cd < .1 && dx * p.n.x + dy * p.n.y > -.6) { aim.cd = 0; p.cr = 0; return; }   // 指のところまで 来た
  const v = 3.6 * dt * aim.cd; let nx = p.x + t.x * v, ny = p.y + t.y * v; if (Math.abs(nx) > 7.5 && Math.abs(nx) > Math.abs(p.x)) { p.cr = 0; return; }
  for (const s of L.near(ny, 1)) { if (s === p.solid) continue; const q = sd(s, nx, ny, o2); if (q.d < R - .01 && q.nx * t.x * aim.cd + q.ny * t.y * aim.cd < -.15) { if (s.bounce || s.hot) { p.cr = 0; return; }
      const on = p.n; p.solid = s; p.n = { x: q.nx, y: q.ny }; p.sx = s.x; p.sy = s.y; const t2 = tangent(); aim.cd = t2.x * on.x + t2.y * on.y >= 0 ? 1 : -1; t = t2; nx += q.nx * (R - q.d); ny += q.ny * (R - q.d); break; } }
  const s = p.solid, q = sd(s, nx, ny, o2); p.n = { x: q.nx, y: q.ny }; p.cx = nx - q.nx * q.d; p.cy = ny - q.ny * q.d; p.x = p.cx + q.nx * R; p.y = p.cy + q.ny * R; p.stT = 0; p.cr = aim.cd; p.crx = t.x * aim.cd; p.cry = t.y * aim.cd;
  if (L.water(p.x, p.y, sky)) { p.st = 'water'; p.solid = null; p.vx = p.crx * 2; p.vy = p.cry * 2; p.cr = 0; octo.planted = false; const w = L.water(p.x, p.y, sky); if (w !== 1) cp = { x: w.cx, y: w.cy, tank: 1 }; S.splash(.2); refill(); aim = null; return; }
  if (octo.walk(p.cx, p.cy, p.n, proj(s), p.crx, p.cry)) { if (T - (p.stp || 0) > .11) { p.stp = T; S.step(); } }
}
function hurt(t, nx = 0, ny = 1) {
  if (p.inv > 0 || p.star > 0 || wipe || over) return; p.inv = 1.3; p.stun = .42; aim = null; S.unstretch(); endChain(); stop = .09; shake = .5; vib(40); octo.u.flash.value.set(t === 'zap' ? '#e8f4ff' : '#ff5040'); octo.u.flashK.value = .85; t === 'zap' ? S.zap() : S.hurt(); fx.burst(2, p.x, p.y, 16, 7, .5, .5, t === 'zap' ? ['#fff27a', '#ffffff'] : ['#ff8a6a', '#ffffff']);
  if (p.st === 'stuck') { p.ign = p.solid; p.ignT = .3; } p.st = L.water(p.x, p.y, sky) ? 'water' : 'air'; p.vx = nx * 8; p.vy = ny * 8 + (p.st === 'air' ? 4 : 0); octo.planted = false; if (damage()) return; if (p.st === 'air') { if (p.drops <= 0) return respawn('ひからびた〜'); p.drops--; hudDrops(); }
}
function respawn(msg) { if (wipe || over) return; wipe = { t: 0, d: 0 }; aim = null; S.unstretch(); tip(msg, 1.8); endChain(); }
const o1 = {};
function step(dt) {
  if (p.inv > 0) p.inv -= dt; if (p.stun > 0) p.stun = Math.max(0, p.stun - dt); p.lt = (p.lt || 0) + dt; if (p.ignT > 0) { p.ignT -= dt; if (p.ignT <= 0) p.ign = null; } if (p.homeT) p.homeT = Math.max(0, p.homeT - dt);
  if (p.st === 'home') return;
  if (p.st === 'pipe') { const q = p.pipe; p.pt += dt * 17 / q.len; const c = q.c.getPoint(Math.min(1, p.pt)); q.bl.visible = true; q.bl.position.copy(c); q.bl.scale.set(.86, .86, .86).multiplyScalar(1 + Math.sin(p.pt * 40) * .05); p.x = c.x; p.y = c.y; if (p.pt >= 1) { q.bl.visible = false; const t = q.c.getTangent(1); p.vx = t.x * q.out; p.vy = t.y * q.out; p.st = 'air'; q.cd = 1.2; octo.first = true; octo.root.visible = true; octo.squash(16); S.pop(1); S.splash(.4); shake = .3; fx.burst(1, p.x, p.y, 34, 11, .26, .9, ['#c8f4ff', '#ffffff', '#8ff0b4'], { dir: Math.atan2(t.y, t.x), cone: 1.1, g: -14, d: .8 }); chain(p.x, p.y, '#8ff0b4'); refill(); } return; }
  if (p.st === 'stuck') { const s = p.solid; p.stT += dt; if (s.x !== p.sx || s.y !== p.sy) { const dx = s.x - p.sx, dy = s.y - p.sy; p.cx += dx; p.cy += dy; octo.shiftFeet(dx, dy); p.sx = s.x; p.sy = s.y; } p.x = p.cx + p.n.x * R; p.y = p.cy + p.n.y * R; crawl(dt); }
  else if (p.st === 'hook') { const h = p.hook; p.x = h.x + Math.sin(h.sw) * 1.05; p.y = h.y - 1.05 * Math.cos(h.sw) - .1; }
  else {
    const w = L.water(p.x, p.y, sky), was = p.st; if (p.tk && (p.vy < 0 || !w && p.lt > .35)) p.tk = null;   // 水そうからは 水の重さなしで ポンッと 出る
 if (w) p.st = 'water'; else p.st = 'air';
    if (was === 'air' && w) { const v = Math.min(1, Math.abs(p.vy) / 18); S.splash(v); splash(p.x, w === 1 ? sky.wave(p.x) : w.y1, v); if (w === 1) sky.ripple(p.x, .12 + v * .3); p.vy *= .62; p.vx *= .8; octo.squash(-5); refill(); if (w !== 1) { cp = { x: w.cx, y: w.cy, tank: 1 }; } else if (!cp.tank) cp = { x: clamp(p.x, -4, 4), y: SEA - 1.6 }; }
    if (was === 'water' && !w) { const v = Math.min(1, Math.max(0, p.vy) / 16); S.splash(v * .8); splash(p.x, p.y, v * .9); if (Math.abs(p.y - SEA) < 1.5) { sky.ripple(p.x, .1 + v * .35); if (p.vy > 0) p.vy = Math.max(p.vy, 11.5) * 1.12; if (!p.breach && p.vy > 0) { p.breach = true; p.vy = Math.max(p.vy, 19.5); p.vx = clamp(p.vx, -2, 1); p.slow = .75; run.chainT = 4; } } else if (p.vy > 0 && !p.tk) p.vy *= 1.1; }
    if (p.st === 'water' && !p.tk) { const d = Math.exp(-1.9 * dt); p.vx *= d; p.vy = p.vy * d - 1.5 * dt; } else { p.vy = Math.max(-26, p.vy - G * dt); p.vx = p.vx * Math.exp(-.12 * dt) + st.gust * dt * (run.zone === 3 ? 1 : 0); }
    if (Math.abs(p.x) > 7.3) p.vx -= Math.sign(p.x) * (Math.abs(p.x) - 7.3) * 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (!p.homeT) for (const s of L.near(p.y, 1)) {
      if (s === p.ign || p.tk && s.tw) continue; const q = sd(s, p.x, p.y, o1); if (q.d >= R) continue; const vn = p.vx * q.nx + p.vy * q.ny; if (vn > 1.5) continue;
      if (p.st === 'water') { p.x += q.nx * (R - q.d); p.y += q.ny * (R - q.d); if (vn < 0) { p.vx -= q.nx * vn * 1.4; p.vy -= q.ny * vn * 1.4; if (vn < -5) { octo.squash(-4); S.splat(.15); } } continue; }
      if (s.bounce && q.ny > .5) { p.y += R - q.d; p.vy = Math.max(17.5, Math.min(21, -p.vy * 1.02)); p.vx *= .85; s.sv = -5.5; octo.squash(-13); S.boing(); chain(p.x, p.y - .5, '#ffb0b8'); refill(1); p.lt = 0; vib(12); fx.burst(2, p.x, p.y - .4, 10, 6, .4, .5, ['#ffffff', '#ff9aa8']); continue; }
      if (s.hot) { if (q.ny > .3) { p.y += R - q.d; p.vy = 18.5; p.vx = p.vx * .4 + (p.x < 0 ? 1.6 : -1.6); } else { p.vx = q.nx * 7; p.vy = Math.min(p.vy, q.ny * 5); } octo.u.flash.value.set('#ff5a1f'); octo.u.flashK.value = .75; S.hot(); octo.squash(12); shake = .3; stop = .05; p.lt = 0; if (!p.hotT || T - p.hotT > 4) tip('アチチッ！ たこ焼きに なるところだった', 2); p.hotT = T; fx.burst(3, p.x, p.y - .4, 14, 5, .8, .9, '#ffffff', { a: .6, grow: 1.4 }); vib(30); continue; }
      stick(s, q); break;
    }
    if (p.st === 'air' && !p.stun) { for (const h of L.hooks) if (!h.cd && Math.hypot(h.x - p.x, h.y - .5 - p.y) < 1.35) { p.st = 'hook'; p.hook = h; h.sv += clamp(p.vx * .42, -5, 5); p.vx = p.vy = 0; p.n = null; S.grab(); octo.squash(6); chain(h.x, h.y, '#ffd08a'); refill(1); break; }
      for (const q of L.pipes) if (!q.cd && p.st === 'air' && Math.hypot(q.x - p.x, q.y - p.y) < 1.25) { p.st = 'pipe'; p.pipe = q; p.pt = 0; octo.root.visible = false; S.jet(.8); S.splat(.8); aim = null; fx.burst(3, p.x, p.y, 8, 3, .7, .5, '#8ff0b4', { a: .5 }); break; } }
  }
  touch(dt);
  // すすみ具合
  if (p.st !== 'pipe') { for (let i = 4; i-- > 1;) if (p.y > ZONES[i].y + (i === 1 ? 2.6 : 1.4) && run.zone < i) { zone(i); break; } if (run.zone === 0 && p.y > 26.6 && cp.y < 26 && !eel.done) cp = { x: 0, y: 26.4 }; if (run.zone === 0 && p.y > 50.5 && cp.y < 50) cp = { x: 0, y: 51 }; if (cp.tank && p.y < cp.y - 9.5) respawn('あわに のって もどろう'); if (run.zone === 3 && Math.hypot(p.x - L.kiteAt[0], p.y - L.kiteAt[1]) < 1.9) toKite(); }
}
function splash(x, y, v) { fx.burst(1, x, y, 14 + v * 40 | 0, 5 + v * 9, .24, .95, ['#ffffff', '#c8f4ff', '#8fe4ff'], { dir: PI / 2, cone: 1.7, g: -20, d: .5, r: .3 }); fx.burst(0, x, y - .4, 10 + v * 16 | 0, 4, .24, 1, '#eafcff', { g: 3 }); fx.add(6, x, y, .5, 0, 0, 0, 1.6, .5, '#eafcff', { grow: 2 }); }
function touch(dt) {
  const v = Math.hypot(p.vx, p.vy), fast = v > 8.5 || (p.lt < .5 && v > 4);
  L.beads.forEach((b, i) => { if (b.on && Math.abs(b.y - p.y) < 1 && Math.hypot(b.x - p.x, b.y - p.y) < 1) { L.hideBead(i); run.bi = T - (run.bt || 0) < 1.1 ? run.bi + 1 : 0; run.bt = T; run.score += 2; S.bead(run.bi); fx.burst(2, b.x, b.y, 5, 3, .32, .4, [b.y < SEA ? '#fff08a' : '#9feaff', '#ffffff']); } });
  for (const i of L.items) { if (!i.on || Math.hypot(i.x - p.x, i.y - p.y) > i.r + .55) continue; i.on = false; i.m.visible = false; const k = chain(i.x, i.y);
    if (i.k === 'crab') { run.crab++; S.chomp(k); refill(1); heal(1); octo.inflate(6); octo.munch = .4; fx.burst(7, i.x, i.y, 14, 6, .22, .7, ['#ffc226', '#e8912a', '#fff0c0'], { g: -14 }); stop = Math.max(stop, .035); }
    else if (i.k === 'jar') { S.smash(k); const c = i.kind === 'jar' ? ['#b8683f', '#d98a58', '#f1e3c4'] : i.kind === 'barrel' ? ['#a8713f', '#8a5a30', '#5a5f70'] : ['#f3f6f7', '#3f93c9', '#7fa6c4']; fx.burst(7, i.x, i.y, 26, 9, .38, .95, c, { g: -22, d: .7 }); fx.burst(2, i.x, i.y, 12, 6, .5, .6, ['#ffe66b', '#ffffff']); refill(1); stop = Math.max(stop, .055); shake = Math.max(shake, .22); vib(14); }
    else { const had = gold(); S.pearl(); if (!pearls.includes(i.id)) { pearls = [...pearls, i.id]; store.set('pearls', pearls); } run.pearls.push(i.id); fx.burst(2, i.x, i.y, 30, 7, .6, 1.1, ['#ffd0ea', '#ffffff', '#c8e8ff']); stop = .12; tip(!had && gold() ? 'しんじゅ 8こ ぜんぶ！ 金のタコに なった' : 'しんじゅだ！ キラキラの間は むてき', 3); refill(); heal(MAXL); star(STAR); } }
  if (p.st === 'air' || p.st === 'water') for (const r of L.rings) if (!r.cd && Math.hypot(r.x - p.x, r.y - p.y) < 1.35) { r.cd = 1; const s = p.st === 'water' ? 17 : 20; p.vx = Math.cos(r.a) * s; p.vy = Math.sin(r.a) * s; S.ring(chain(r.x, r.y, '#8ff7ff')); octo.squash(12); refill(1); p.lt = 0; zoom = -.8; fx.burst(2, r.x, r.y, 20, 8, .5, .7, ['#8ff7ff', '#ffffff']); vib(12); }
  for (const f of L.foes) {
    if (f.dead) { f.dead -= dt; if (f.k === 'gull') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= 14 * dt; f.m.position.set(f.x, f.y, 0); f.m.rotation.z += dt * 12; if (f.dead <= 0) { f.dead = 0; f.x = f.x0; f.y = f.y0; } } continue; }
    if (Math.abs(f.y - p.y) > 19) { f.m.visible = false; continue; } f.m.visible = true; f.t = (f.t || 0) + dt;
    if (f.k === 'jelly') { f.x = f.x0 + Math.sin(f.t * f.sp + f.ph) * f.dx; f.y = f.y0 + Math.sin(f.t * f.sp * 1.6 + f.ph) * f.dy; f.m.position.set(f.x, f.y, 0); f.m.rotation.z = Math.cos(f.t * f.sp + f.ph) * -.2; const a = L.gm.geometry.attributes.position; a.setXYZ(f.gl, f.x, f.y, -.4); a.needsUpdate = true; }
    if (f.k === 'gull') { const a = f.t * f.sp + f.ph; f.x = f.x0 + Math.sin(a) * f.w; f.y = f.y0 + Math.sin(a * 2.3) * .45; f.m.position.set(f.x, f.y, 0); f.m.rotation.set(0, Math.cos(a) * f.sp > 0 ? 0 : PI, 0); f.m.userData.flap(f.t * 9 + f.ph); }
    if (f.k === 'cat') { const u = f.m.userData, d = Math.hypot(f.x - p.x, f.y + .3 - p.y); u.tail.rotation.z = Math.sin(f.t * 3) * .25; if (f.st === 0) { u.arm.scale.setScalar(.001); if (d < 2.6 && p.st === 'stuck') { f.w8 = (f.w8 || 0) + dt; if (f.w8 > 1) { f.st = 1; f.c = 0; S.meow(); tip('ネコが ねらっている！', 1.4); } } else f.w8 = 0; } else { f.c += dt; const c = f.c, dir = p.x > f.x ? -1 : 1; u.arm.scale.setScalar(1); if (c < .75) { u.arm.rotation.z = -dir * .5 + Math.sin(c * 50) * .05; f.dir = dir; } else if (c < 1.0) { u.arm.rotation.z = lerp(-f.dir * .5, f.dir * 1.9, (c - .75) / .25); if (d < 2.3 && c > .82) hurt('cat', -f.dir, .7); } else if (c > 1.6) { f.st = 0; f.w8 = 0; } } continue; }
    if (p.st === 'pipe' || Math.hypot(f.x - p.x, f.y - p.y) > f.r + .42) continue;
    if (f.k === 'gull') { if (fast || p.star > 0 || p.y > f.y + .3) { f.dead = 4; f.vx = p.vx * .8 + 3 * Math.sign(f.x - p.x || 1); f.vy = 5; p.vy = Math.max(p.vy, 15); p.lt = 0; S.gull(); S.hit(chain(f.x, f.y)); refill(1); stop = .07; shake = .28; octo.squash(-8); fx.burst(5, f.x, f.y, 20, 6, .34, 1.3, ['#ffffff', '#d9dde6', '#aab4c6'], { g: -3, d: 2.4 }); vib(16); } else hurt('gull', Math.sign(p.x - f.x) || 1, .4); }
    else { const dx = p.x - f.x, dy = p.y - f.y, l = Math.hypot(dx, dy) || 1; hurt(f.k === 'jelly' ? 'zap' : 'sting', dx / l, dy / l); }
  }
}
function eelStep(dt) {
  if (!eel.on) { if (!eel.done && run.zone === 0 && p.y > 27.4 && p.st === 'water') { eel.on = true; eel.y = Math.min(13, p.y - 15); eel.x = p.x; eel.roar = 0; eel.end = 0; L.eel.visible = true; S.roar(); shake = .5; tip('ウツボだ！ にげろ〜', 2.6); A.duck(1.35); } return; }
  const e = eel, g = L.eel; e.t = (e.t || 0) + dt;
  if (e.end) { e.end += dt; e.y = e.end < 2.2 ? 45.3 + Math.sin(e.end * 34) * .1 * Math.max(0, 1.2 - e.end) : e.y - dt * 12; g.userData.set(.12, 0); if (e.end > 5) { e.on = false; e.done = true; g.visible = false; } }
  else { const gap = p.y - e.y; e.y += (4.9 + Math.max(0, gap - 9.5) * 1.6) * dt; e.x = lerp(e.x, clamp(p.x, -2.4, 2.4), 1 - Math.exp(-dt * 2)); const d = Math.hypot(p.x - e.x, p.y - (e.y + 2.2)); g.userData.set(clamp(1 - (d - 1.5) / 5, .12, 1) * .75 + Math.sin(e.t * 7) * .06, 0); e.roar -= dt; if (e.roar <= 0) { e.roar = 2.6; if (gap < 9) S.roar(); } if (gap < 8) shake = Math.max(shake, .07); if (Math.random() < dt * 14) fx.add(0, e.x + (Math.random() - .5) * 2, e.y + 1, .4, 0, 2, 0, .4, 1.2, '#dff8ff', { g: 2 });
    if (d < 1.45 && !wipe && !over && !(p.star > 0)) { S.bite(); shake = .8; vib(60); octo.root.visible = false; if (!damage()) respawn('パクッ！ ……ペッ'); e.on = false; g.visible = false; } else if (e.y > 45.2) { e.end = .01; S.bite(); S.smash(4); shake = 1; vib(50); tip('ガツン！ ウツボは つっかえた', 2.6); fx.burst(7, 0, 47.5, 34, 9, .5, 1.3, ['#6b5a86', '#8f7fb0', '#c8b8a0'], { g: -6 }); fx.burst(0, 0, 47, 40, 7, .4, 1.6, '#eafcff', { g: 4 }); A.duck(1); } }
  g.position.set(lerp(e.x, 0, e.end ? 1 : 0), e.y, -.2); g.rotation.z = Math.sin(e.t * 4) * .1 * (e.end ? .2 : 1); g.rotation.y = .45;
}
function storm(dt) {
  const on = run.zone === 3 && p.y > 172; U.uWet.value = on ? 1 : 0; if (!on) { warn.visible = bolt.visible = false; return; }
  st.rain += dt; if (st.rain > 1) { st.rain = 0; if (p.drops < MAXD) { refill(1); S.bead(6); } }
  st.gT -= dt; if (st.gT < 0) { if (!st.gust) { st.gust = (Math.random() > .5 ? 1 : -1) * 8; st.gT = 2.2; S.wind(); } else { st.gust = 0; st.gT = 5 + Math.random() * 3; } }
  st.next -= dt; if (st.ph === 0 && st.next < 0) { st.ph = 1; st.t = 1.15; st.x = clamp(p.x + (Math.random() - .5) * 1.4, -5.5, 5.5); } if (st.ph) { st.t -= dt; warn.visible = st.ph === 1; warn.position.set(st.x, cy, .2); warn.material.uniforms.k.value = 1 - st.t; if (st.ph === 1 && st.t < 0) { st.ph = 2; st.t = .3; setBolt(st.x, cy - 16, cy + 16); bolt.visible = true; sky.flash = 1.2; S.thunder(); shake = .6; if (Math.abs(p.x - st.x) < 1 && p.st !== 'pipe') hurt('zap', Math.sign(p.x - st.x) || 1, .3); } else if (st.ph === 2) { bolt.material.opacity = Math.max(0, st.t / .3); if (st.t < 0) { st.ph = 0; bolt.visible = false; st.next = 3.6 + Math.random() * 2.6; } } }
}
function toKite() { if (mode !== 'play' || over) return; setMode('morph'); aim = null; S.unstretch(); S.kite(); vib(80); run.k9 = 0; stop = 0; p.vx = p.vy = 0; el.fl.style.transition = 'opacity 1.4s'; el.fl.style.background = '#fff'; el.fl.style.opacity = 1; L.kite.visible = true; setTimeout(beginFlight, TEST ? 0 : 1500); A.music('kirakira', 2.4); A.muffle(18000); }
function beginFlight() { tip(''); warn.visible = bolt.visible = false; run.zone = 4; zoneMax = 4; store.set('zone', 4); if (!fl) { fl = new Flight(env); fl.onEnd = finish; fl.onHit = () => { vib(40); el.chain.classList.remove('on'); }; fl.onRing = (k) => { vib(10); el.chain.innerHTML = `<b>${k}</b>れんぞく`; el.chain.classList.add('on'); pop(el.chain); }; } fl.start(octo, W / H); star(0); if (gold()) { octo.u.camo.value.copy(GOLD); octo.u.camoK.value = .85; } setMode('kite'); el.zn.innerHTML = '<b>タコ、凧に のった！</b><span>輪と カニを とって、雲と カモメは よける</span>'; pop(el.zn, 'show'); el.fl.style.transition = 'opacity 1.6s'; el.fl.style.opacity = 0; }
function finish() {
  setMode('result'); el.chain.classList.remove('on'); const full = run.from === 0, bt = store.get('best', 0), nb = full && (!bt || run.t < bt); if (nb) store.set('best', Math.round(run.t)); const m = (s) => `${Math.floor(s / 60)}分${String(Math.floor(s % 60)).padStart(2, '0')}秒`;
  $('#rs').innerHTML = (run.cont ? `<li><span>コンティニュー</span><b>${run.cont}回</b></li>` : '') + `${run.from < 4 ? `<li><span>かかった時間</span><b>${m(run.t)}${nb ? '<em>新記録</em>' : ''}</b></li><li><span>食べた カニ</span><b>${run.crab}</b></li><li><span>最高れんぞく</span><b>${run.best}</b></li>` : ''}<li><span>金の輪</span><b>${fl.got} / ${fl.rings.length}</b></li><li><span>風船カニ</span><b>${fl.crabs} / ${fl.nCrab}</b></li><li><span>ぶつかった</span><b>${fl.hits}回</b></li><li><span>しんじゅ（ぜんぶで）</span><b>${pearls.length} / 8</b></li>`; $('#rm').textContent = pearls.length >= 8 ? '8つの しんじゅ、ぜんぶ あつめた！' : `しんじゅが あと ${8 - pearls.length}つ、どこかに かくれている`; S.pearl();
}

// ===== え =====
const FLOOR = { x0: -99, x1: 99, y0: 0, y1: 0 }, stO = { pos: new V3(), up: new V3(0, 1, 0), front: new V3(0, .1, 1), vel: new V3(), n: new V3(), hook: new V3() };
function drawOcto(dt) {
  const a = aim && canAct() ? power() : null, k = a ? a.k : 0, d = a ? fixDir({ ...a }) : null, v = Math.hypot(p.vx, p.vy), o = stO; o.lid = 0; o.flare = 0; o.trail = 0; o.stretch = 1; o.puff = 1; o.proj = null; o.hang = false; o.box = p.st === 'water' ? L.tanks.find((t) => p.x > t.x0 && p.x < t.x1 && p.y > t.y0 && p.y < t.y1 + .5) || (p.y < 6 ? FLOOR : null) : null; o.turn = 14; o.vel.set(p.vx, p.vy, 0); o.lookX = d ? d.x : clamp(p.vx * .12, -1, 1); o.lookY = d ? d.y : clamp(p.vy * .1, -1, 1); o.front.set(clamp(p.vx * .035, -.5, .5) + (d ? d.x * .3 : 0), .1, 1);
  if (p.st === 'stuck') { o.mode = 'stuck'; o.n.set(p.n.x, p.n.y, 0); o.proj = proj(p.solid); let ox = d ? -d.x * k * 1.15 : 0, oy = d ? -d.y * k * 1.15 : 0; const q = ox * p.n.x + oy * p.n.y; if (q < 0) { ox -= p.n.x * q * .86; oy -= p.n.y * q * .86; } const br = Math.sin(T * 2.6) * .02; o.pos.set(p.cx + p.n.x * (.27 + br) + ox, p.cy + p.n.y * (.27 + br) + oy, .05); o.up.set(p.n.x + (d ? d.x * k * 1.5 : 0), p.n.y + (d ? d.y * k * 1.5 : .22 * (p.n.y > -.5 ? 1 : 0)), .12); o.stretch = d ? 1 - k * .42 * Math.max(0, d.x * p.n.x + d.y * p.n.y) + k * .18 * (1 - Math.abs(d.x * p.n.x + d.y * p.n.y)) : 1 + Math.sin(T * 2.6) * .025; o.puff = 1 + k * .22; o.turn = 11; if (d) { o.lid = .3; if (k > .9) { o.pos.x += Math.sin(T * 70) * .025; o.pos.y += Math.cos(T * 83) * .02; } } if (!d) { o.lookX = p.cr ? p.crx : Math.sin(T * .9) * .7; o.lookY = p.cr ? p.cry : .25; } if (p.cr) { o.up.x += p.crx * .35; o.up.y += p.cry * .35; o.stretch = 1 + Math.sin(T * 15) * .06; } }
  else if (p.st === 'hook') { const h = p.hook; o.mode = 'hook'; octo.arms.forEach((A, i) => A.up = i === 1 || i === 2 || i === 5 || i === 6); o.hook.set(h.x, h.y - .1, .1); o.pos.set(p.x - (d ? d.x * k : 0), p.y - .62 - (d ? d.y * k * .9 : 0), .1); o.up.set(Math.sin(-h.sw) * .5 + (d ? d.x * k : 0), 1 + (d ? d.y * k : 0), .1); o.stretch = 1 + k * .3; if (d) o.lid = .3; }
  else { o.mode = 'free'; const s = clamp(v / 11, 0, 1); if (d) o.up.set(d.x, d.y, .05); else if (v > 2.5) o.up.set(p.vx / v, p.vy / v, .05); else o.up.set(0, 1, .05); if (p.st === 'air' && !d && p.vy < -6) o.up.set(p.vx * .06, 1, .1); o.trail = d ? 0 : p.st === 'air' && p.vy < -6 ? 0 : s; o.flare = d ? .45 + k * .5 : p.st === 'air' && p.vy < -6 ? .22 : 0; o.puff = 1 + k * .24; o.stretch = d ? 1 - k * .1 : 1 + s * .2; o.turn = d ? 20 : 9; o.lid = d ? .35 : v > 13 ? .3 : 0; const u = octo.up; o.pos.set(p.x - u.x * .42 - (d ? d.x * k * .5 : 0), p.y - u.y * .42 - (d ? d.y * k * .5 : 0), 0); if (p.st === 'home') { o.pos.set(p.x - (d ? d.x * k * .3 : 0), 2.0 + Math.sin(T * 1.6) * .05 - (d ? k * .5 : 0), -.85); o.flare = 0; if (!d) { o.lookX = Math.sin(T * .8) * .6; o.lookY = .5; } o.trail = 0; } }
  if (p.stun > 0) o.lid = 1; octo.munch = Math.max(0, (octo.munch || 0) - dt); if (octo.munch > 0) { o.lid = .85; o.stretch *= 1 + Math.sin(T * 40) * .07; }
  const ud = octo.u; ud.flashK.value = Math.max(0, ud.flashK.value - dt * 3.2); ud.dry.value = lerp(ud.dry.value, p.st !== 'water' && p.drops === 0 ? 1 : 0, 1 - Math.exp(-dt * 4)); p.camo = p.st === 'stuck' && !aim && p.stT > 2.6 ? Math.min(.86, (p.camo || 0) + dt * .5) : Math.max(0, (p.camo || 0) - dt * 4); ud.camoK.value = p.camo; if (p.st === 'stuck') ud.camo.value.copy(p.solid.col); if (p.star > 0) { ud.camo.value.copy(RB.setHSL(T * .9 % 1, 1, .6)); ud.camoK.value = p.star < 3 && Math.sin(T * 18) < 0 ? 0 : .65; ud.glow.value = .7; } else if (gold() && p.camo < .05) { ud.camo.value.copy(GOLD); ud.camoK.value = .85; ud.glow.value = Math.max(ud.glow.value, .12); } ud.glow.value = lerp(ud.glow.value, run.chain >= 5 ? Math.min(.75, run.chain * .06) : 0, 1 - Math.exp(-dt * 5));
  octo.mesh.visible = !(p.inv > 0 && !p.stun && Math.sin(T * 46) > .3); if (octo.root.visible) octo.update(dt, o);
  dots.visible = !!d && p.st !== 'home' || !!(d && p.st === 'home'); if (d) { const tk = inTank(), M = new THREE.Matrix4(), w = !tk && p.st === 'water' || p.st === 'home', s = spd(k, tk ? 'stuck' : p.st), g = p.st === 'air' && !p.drops && !(p.star > 0); let x = p.x, y = p.y, vx = d.x * s, vy = tk ? outVy(tk, d.y * s) : d.y * s; for (let i = 0; i < 16; i++) { for (let j = 0; j < 3; j++) { const h = .0155; if (w) { const e = Math.exp(-1.9 * h); vx *= e; vy = vy * e - 1.5 * h; } else vy -= G * h; x += vx * h; y += vy * h; } const r = g ? 0 : .115 * (1 - i / 19) * (1 + .22 * Math.sin(T * 9 - i * .8)); M.makeScale(r, r, r).setPosition(x, y, .4); dots.setMatrixAt(i, M); } dots.instanceMatrix.needsUpdate = true; S.stretch(k); }
}
function camera(dt) {
  const aimK = aim ? .35 : 0, cl = W / H < .75 ? 2.7 : 1.4, hw = halfH * W / H * .66, t0 = clamp(p.x * .72, -cl, cl), tx = clamp(t0, p.x - hw, p.x + hw); let ty = p.y + 1.9 + clamp(p.vy * .13, -2.6, 2.2); if (run.zone === 0 && p.st === 'home') ty = 3.6; if (eel.on && !eel.end) ty -= 2.4; if (run.zone === 3 && p.y > 219) ty = Math.max(ty, 225);
  cx = lerp(cx, tx, 1 - Math.exp(-dt * 4)); cy = lerp(cy, ty, 1 - Math.exp(-dt * (Math.abs(ty - cy) > 6 ? 9 : 5.2))); zoom = lerp(zoom, 0, 1 - Math.exp(-dt * 3)); shake = Math.max(0, shake - dt * 1.7); const v = Math.hypot(p.vx, p.vy), hh = halfH * (1 - aimK * .1 + clamp(v / 20, 0, 1) * .06) - zoom, D = hh / Math.tan(23 * PI / 180), s = shake * shake * 1.8;
  camera.d = lerp(camera.d || D, D, 1 - Math.exp(-dt * 4)); cam.position.set(cx + (Math.random() - .5) * s, cy + .4 + (Math.random() - .5) * s, camera.d); cam.lookAt(cx, cy, 0); cam.rotation.z += (Math.random() - .5) * s * .03;
  sky.update(cam.position, dt); sky.sun.position.set(cx + 6, cy + 13, 11); sky.sun.target.position.set(cx, cy, 0); lamp.position.set(p.x, p.y + 1, 3.4); lamp.intensity = p.y < 45 ? 9 + (45 - p.y) * .45 : p.y > 108 ? 20 : 0;
  rain.visible = run.zone === 3 && cy > 168; rain.material.uniforms.uW.value = lerp(rain.material.uniforms.uW.value, st.gust * 2, 1 - Math.exp(-dt * 3)); rain.material.uniforms.uA.value = clamp((cy - 168) / 6, 0, 1); snow.visible = cy < SEA + 8;
}
function frame(dt) {
  U.uT.value += dt; T += dt;
  if (mode === 'kite') { fl.update(dt); return; }
  if (mode === 'result') { fl.t = Math.min(fl.t, LEN9); fl.done = true; fl.update(dt); return; }
  if (mode === 'title' || mode === 'how') { titleT += dt; Object.assign(p, { st: 'home', x: 0, y: 2.6, vx: 0, vy: 0, inv: 0, stun: 0 }); L.update(T, dt, cy, sky, fx); drawOcto(dt); fx.update(dt); if (Math.random() < dt * 3) fx.add(0, .3 + (Math.random() - .5), 2.6, .3, 0, 1.4, 0, .24, 3, '#e6fbff', { g: 1.2, d: 1 }); const hh = halfH * .8, D = hh / Math.tan(23 * PI / 180); cx = 0; cy = 3.9 + Math.sin(T * .3) * .12; camera.d = D; cam.position.set(Math.sin(T * .22) * 1.1, cy, D); cam.lookAt(0, cy, 0); sky.update(cam.position, dt); sky.sun.position.set(6, 17, 11); sky.sun.target.position.set(0, 4, 0); lamp.position.set(1, 4, 4); lamp.intensity = 34; snow.visible = true; rain.visible = false; return; }
  if (mode === 'pause' || mode === 'over') return;
  if (over) { over += dt; if (over > 1.1) { over = 0; showOver(); return; } }
  if (stop > 0) { stop -= dt; ts = .03; } else { const a = aim && power(); let want = a ? (p.st === 'air' ? (p.drops || p.star > 0 ? .07 : 1) : p.st === 'water' ? .22 : p.st === 'hook' ? .5 : 1) : 1; if (p.slow > 0) { p.slow -= dt; want = Math.min(want, .32); } ts = lerp(ts, want, 1 - Math.exp(-dt * (want < ts ? 30 : 22))); }
  const sdt = dt * ts; if (mode === 'morph') { p.x = lerp(p.x, L.kiteAt[0], .08); p.y = lerp(p.y, L.kiteAt[1] - .6, .08); p.st = 'air'; } else {
    if (p.st !== 'home') run.t += dt; if (run.chainT > 0) { run.chainT -= sdt * (p.st === 'stuck' ? 1 : .8); if (run.chainT <= 0) endChain(); }
    if (wipe) { wipe.t += dt; if (!wipe.d && wipe.t > .42) { wipe.d = 1; p.x = cp.x; p.y = cp.y; p.vx = p.vy = 0; p.st = 'water'; p.solid = null; p.stun = 0; p.inv = 1.2; octo.first = true; octo.root.visible = true; refill(); cx = p.x * .6; cy = p.y + 1.5; if (!eel.done) { eel.on = false; L.eel.visible = false; } fx.burst(0, p.x, p.y, 24, 4, .3, 1.2, '#e6fbff', { g: 2 }); } const k = wipe.t < .42 ? 1 - wipe.t / .42 : clamp((wipe.t - .5) / .45, 0, 1); el.wipe.style.setProperty('--r', (k * 120).toFixed(1) + 'vmax'); el.wipe.style.display = 'block'; if (wipe.t > .95) { wipe = null; el.wipe.style.display = 'none'; } }
    else { const n = Math.max(1, Math.ceil(sdt * 120)); for (let i = 0; i < n && mode === 'play' && !wipe; i++) step(sdt / n); eelStep(sdt); storm(sdt); }
  }
  if (p.star > 0 && mode === 'play') { if (Math.random() < sdt * 40) fx.add(2, p.x + (Math.random() - .5) * 1.6, p.y + (Math.random() - .5) * 1.6, .4, 0, .6, 0, .5, .7, ['#ffe066', '#ff8fd0', '#8ff7ff', '#a8ff8f'][Math.random() * 4 | 0]); p.star -= sdt; if (p.star <= 0) star(0); }
  const v = Math.hypot(p.vx, p.vy); if (v > 11 && (p.st === 'air' || p.st === 'water') && Math.random() < sdt * 60) p.st === 'water' ? fx.add(0, p.x + (Math.random() - .5) * .9, p.y + (Math.random() - .5) * .9, (Math.random() - .5), 0, 0, 0, .1 + Math.random() * .22, .9, '#dff8ff', { g: 1.5 }) : fx.add(run.chain > 4 ? 2 : 1, p.x + (Math.random() - .5) * .5, p.y + (Math.random() - .5) * .5, 0, p.vx * .15, p.vy * .15, 0, run.chain > 4 ? .5 : .13, .5, run.chain > 4 ? ['#ffd24a', '#ff8fb0', '#8ff7ff'][Math.random() * 3 | 0] : '#d8f6ff', { g: -6 });
  L.update(T, sdt, cy, sky, fx); drawOcto(Math.min(1 / 30, dt * Math.max(ts, p.st === 'stuck' ? 1 : .45))); fx.update(sdt); camera(dt); A.muffle(p.st === 'water' && run.zone ? 700 : 18000);
  if (hintT > 0) { hintT -= dt; if (hintT <= 0) el.tip.classList.remove('on'); } el.bar.style.height = clamp(p.y / 229 * 100, 0, 100) + '%';
  document.body.classList.toggle('land', run.zone > 0); coach();
}
// さいしょの ひとこと（1回ずつ）
const said = {}; function coach() { if (mode !== 'play' || hintT > 0) return; const s = (k, t, d) => { if (!said[k]) { said[k] = 1; tip(t, d); } }; if (run.zone === 0 && p.y > 4 && p.y < 9) s('w', '何回でも スイーッと 進める', 3); if (run.zone === 1 && p.st === 'stuck') s('s', 'ペタッ！ 引っぱって つぎへ', 3); if (said.s && p.st === 'stuck' && p.stT > 1.2 && !p.cr) s('c', '押しつづけると、くっついたまま 歩ける', 3.4); if (run.zone === 1 && p.st === 'air' && p.lt > .25 && p.y > 65 && said.s) s('a', '空中でも 引っぱれる（水てき 1こ）', 3.4); if (run.zone === 2 && p.y > 119) s('t', '落ちても 水そうから やりなおせる', 3); }
let titleT = 0; const LEN9 = 46;

// ===== 入力 =====
cv.addEventListener('pointerdown', (e) => { e.preventDefault(); A.init(); if (mode === 'kite') { aim = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; } if (aim) return; aim = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (_) { } });
addEventListener('pointermove', (e) => { if (!aim || aim.id !== e.pointerId) return; if (mode === 'kite') { const k = 15 / Math.min(H, W * 1.5); fl.drag((e.clientX - aim.x) * k, -(e.clientY - aim.y) * k); } aim.x = e.clientX; aim.y = e.clientY; });
const up = (e) => { if (!aim || aim.id !== e.pointerId) return; if (mode === 'play' && e.type === 'pointerup') { const a = power(); S.unstretch(); if (a) launch(a); } aim = null; S.unstretch(); };
addEventListener('pointerup', up); addEventListener('pointercancel', up); for (const t of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, (e) => { if (e.target.closest && e.target.closest('.scroll')) return; e.preventDefault(); }, { passive: false });
const on = (q, f) => document.querySelectorAll(q).forEach((b) => b.addEventListener('click', (e) => { A.init(); S.ui(); f(e); }));
function showOver() { setMode('over'); warn.visible = bolt.visible = false; $('#om').textContent = ZONES[Math.min(run.zone, 3)].n; }
function cont() { run.cont++; p.life = MAXL; hudLife(); p.stun = 0; p.inv = 0; st.ph = 0; st.next = 4; setMode('play'); A.duck(1); last = 0; respawn('コンティニュー！'); }
on('#ct', cont); on('#os', () => go(run.from)); on('#oq', () => { A.duck(1); title(); });
const go = (i) => { if (i === 4) { run.from = 4; Object.assign(run, { t: 0, crab: 0, best: 0, chain: 0 }); A.music('kirakira'); beginFlight(); } else start(i); };
function title() { setMode('title'); A.music('yuttari'); A.muffle(18000); if (octo.root.parent !== scene) scene.add(octo.root); octo.root.visible = true; octo.first = true; octo.u.glow.value = 0; L.eel.visible = false; warn.visible = bolt.visible = false; const b = store.get('best', 0); $('#best').textContent = b ? `ベスト ${Math.floor(b / 60)}分${String(b % 60).padStart(2, '0')}秒 ・ しんじゅ ${pearls.length}/8` : ''; $('#sel').style.display = zoneMax > 0 ? '' : 'none'; $('#zs').innerHTML = ZONES.slice(0, zoneMax + 1).map((z, i) => `<button data-z="${i}">${z.n}</button>`).join(''); L.reset(); }
let after = null; on('#go', () => { if (!store.get('seen', false)) { after = () => go(0); setMode('how'); } else go(0); }); on('#hw', () => { after = null; setMode('how'); }); on('#hs', () => { store.set('seen', true); after ? after() : title(); });
on('#sel', () => $('#zs').classList.toggle('on')); $('#zs').addEventListener('click', (e) => { const z = e.target.dataset.z; if (z != null) { A.init(); S.ui(); $('#zs').classList.remove('on'); go(+z); } });
let pm = 'play'; const pause = () => { if (mode !== 'play' && mode !== 'kite') return; pm = mode; aim = null; S.unstretch(); setMode('pause'); A.duck(.3); }; on('#pz', pause); on('#rsm', () => { setMode(pm); A.duck(1); last = 0; }); on('#rst', () => { setMode(pm); A.duck(1); if (pm === 'play') respawn('もどる'); }); on('#qt', () => { A.duck(1); title(); }); on('#ag', () => go(0)); on('#ho', title);
const lab = () => { document.querySelectorAll('.snd').forEach((b) => b.textContent = '音 ' + (A.isOn() ? 'オン' : 'オフ')); $('#flk').textContent = flick ? '操作：はじく向きに 飛ぶ' : '操作：引っぱって はなす'; }; on('.snd', () => { A.setOn(!A.isOn()); lab(); }); on('#flk', () => { flick = !flick; store.set('flick', flick); lab(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); A.suspend(true); } else { A.suspend(false); last = 0; } });
addEventListener('keydown', (e) => { if (e.key === 'Escape') mode === 'pause' ? $('#rsm').click() : pause(); });

// ===== 画面 =====
let pr = Math.min(2, devicePixelRatio || 1);
function resize() { W = innerWidth; H = innerHeight; re.setPixelRatio(pr); re.setSize(W, H, false); cam.aspect = W / H; halfH = clamp(4.75 / cam.aspect, 7, 10.4); cam.updateProjectionMatrix(); const h = H * pr; U.uRes.value.set(W * pr, h); fx.u.uH.value = snow.material.uniforms.uH.value = h; if (L) L.uH.value = h; if (fl) { fl.resize(W / H); } resize.h = h; if (fl) { fl.fx.u.uH.value = h; fl.puffs.material.uniforms.uH.value = h; } }
addEventListener('resize', resize);
let last = 0, acc = 0, cnt = 0, slow = 0;
function render() { if (mode === 'kite' || mode === 'result' || (mode === 'pause' && pm === 'kite')) { if (fl.fx.u.uH.value !== resize.h) { fl.fx.u.uH.value = resize.h; fl.puffs.material.uniforms.uH.value = resize.h; } re.render(fl.scene, fl.cam); } else re.render(scene, cam); }
function loop(t) { requestAnimationFrame(loop); const raw = last ? (t - last) / 1000 : 1 / 60; last = t; frame(Math.min(1 / 20, raw)); render(); if (raw < .2) { acc += raw; if (++cnt === 90) { const f = acc / 90; acc = cnt = 0; if (lock) return; if (slow && f > slowF * .92) { lock = true; const u = undo.pop(); u && u(); resize(); return; }   // 軽くしても 変わらない（省電力30fpsなど）なら 画質を もどす
    if (f > .0235 && slow < 3) { slowF = f; slow++; const o = pr; if (slow === 1) { pr = Math.min(pr, 1.5); undo.push(() => pr = o); } else if (slow === 2) { shadow(false); pr = Math.min(pr, 1.25); undo.push(() => { shadow(true); pr = o; }); } else { pr = 1; undo.push(() => pr = o); } resize(); } } } }
let lock = false, slowF = 0; const undo = [], shadow = (v) => { re.shadowMap.enabled = v; sky.sun.castShadow = v; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); };
(async () => {
  try { await Promise.all([loadOcto('octopus.glb').then((g) => octo = new Octo(g, .74, (s) => patch(s, {}))), document.fonts ? Promise.race([document.fonts.load('700 40px "BIZ UDPGothic"', 'タコさん大歓迎焼きゆみなと'), new Promise((r) => setTimeout(r, 2500))]).catch(() => 0) : 0]); await new Promise((r) => setTimeout(r, 30));
    L = new Level(scene); scene.add(octo.root); resize(); lab(); title(); frame(1 / 60); re.compile(scene, cam); render(); $('#load').remove(); if (!TEST) requestAnimationFrame(loop);
    if (Q.has('z')) go(+Q.get('z'));
  } catch (e) { $('#load').textContent = /webgl/i.test(e.message) ? 'このブラウザでは 3Dを 表示できません' : 'よみこめませんでした。ページを 開きなおしてください'; console.error(e); }
  window.__G = { p, run, eel, st, get L() { return L; }, get mode() { return mode; }, get cp() { return cp; }, octo, frame, render, launch, go, title, sky, spd, get fl() { return fl; }, set aim(a) { aim = a; }, get aim() { return aim; }, start, sd, cam, re, scene, ZONES, setMode, get ts() { return ts; }, step, toKite, dots, get wipe() { return wipe; } }; window.done = 1;
})();
