// 音：曲は BGM集から、効果音は その場で作る。水の中では 曲が こもる
let ac, master, mus, lp, sfx, on = true, cur = null, want = null, load = {}; const buf = {};
const base = new URL('../audio/', import.meta.url).href;
export const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
try { on = localStorage.getItem('octo_snd') !== '0'; } catch (e) { }
export function init() {
  if (ac) { ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); master = ac.createGain(); master.gain.value = on ? 1 : 0;
  const cp = ac.createDynamicsCompressor(); cp.threshold.value = -12; cp.ratio.value = 5; master.connect(cp); cp.connect(ac.destination);
  lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = .6; mus = ac.createGain(); mus.gain.value = .55; mus.connect(lp); lp.connect(master); sfx = ac.createGain(); sfx.gain.value = .8; sfx.connect(master); ac.resume();
  if (want) music(want);
}
export const isOn = () => on;
export function setOn(v) { on = v; try { localStorage.setItem('octo_snd', v ? '1' : '0'); } catch (e) { } if (ac) master.gain.setTargetAtTime(v ? 1 : 0, ac.currentTime, .05); }
export function suspend(v) { if (ac) v ? ac.suspend() : ac.resume(); }
const get = (n) => load[n] || (load[n] = fetch(base + n + '.mp3').then((r) => r.arrayBuffer()).then((b) => new Promise((ok, ng) => ac.decodeAudioData(b, ok, ng))).then((b) => buf[n] = b));
export function preload(n) { if (ac) get(n).catch(() => { delete load[n]; }); }
export async function music(n, fade = 1.4) {
  want = n; if (!ac || cur && cur.n === n) return;
  const old = cur; cur = { n }; if (old && old.g) { old.g.gain.setTargetAtTime(0, ac.currentTime, fade / 3); old.s.stop(ac.currentTime + fade * 2); setTimeout(() => { delete buf[old.n]; delete load[old.n]; }, fade * 2000); }
  if (!n) { cur = null; return; }
  try { const b = await get(n); if (want !== n) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime, fade / 3); s.connect(g); g.connect(mus); s.start(); cur = { n, s, g }; } catch (e) { delete load[n]; cur = null; }
}
export function muffle(v) { if (ac) lp.frequency.setTargetAtTime(v, ac.currentTime, .12); }
export function duck(v, t = .2) { if (ac) mus.gain.setTargetAtTime(.55 * v, ac.currentTime, t); }
function tone(f0, f1, d, v, type = 'sine', t = 0, at = .004) { if (!ac || !on) return; const T = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + d); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + at); g.gain.exponentialRampToValueAtTime(.0008, T + d); o.connect(g); g.connect(sfx); o.start(T); o.stop(T + d + .02); }
let nb; function noise(d, v, f0, f1, q = 1, type = 'bandpass', t = 0, at = .004) { if (!ac || !on) return; if (!nb) { nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const T = ac.currentTime + t, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, T); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), T + d); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + at); g.gain.exponentialRampToValueAtTime(.0008, T + d); s.connect(f); f.connect(g); g.connect(sfx); s.start(T, Math.random() * .5); s.stop(T + d + .02); }
const nt = (i, b = 523.25) => b * Math.pow(2, PENTA[Math.min(i, PENTA.length - 1)] / 12), R = () => .94 + Math.random() * .12;
let sq = null;
export const S = {
  // 引っぱっている間の ギュ〜〜
  stretch(p) { if (!ac || !on) return; if (!sq) { const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 7; g.gain.value = 0; l.frequency.value = 17; lg.gain.value = 9; l.connect(lg); lg.connect(o.frequency); o.connect(f); f.connect(g); g.connect(sfx); o.start(); l.start(); sq = { o, g, f, p: 0 }; } const T = ac.currentTime, d = Math.min(1, Math.abs(p - sq.p) * 14); sq.p = p; sq.o.frequency.setTargetAtTime(90 + p * 190, T, .04); sq.f.frequency.setTargetAtTime(300 + p * 900, T, .04); sq.g.gain.setTargetAtTime(p > .02 ? .02 + d * .16 : 0, T, .05); },
  unstretch() { if (sq) { sq.g.gain.setTargetAtTime(0, ac.currentTime, .015); sq.p = 0; } },
  jet(p) { noise(.34, .35 + p * .25, 500 + p * 900, 180, .8); tone(150, 330 + p * 330, .16, .32, 'sine'); for (let i = 0; i < 4; i++) tone(500 * R() + i * 170, 1100 + i * 200, .06, .07, 'sine', .05 + i * .035); },
  pop(p) { tone(170, 520 + p * 420, .11, .5, 'sine'); tone(340, 900 + p * 500, .07, .18, 'triangle'); for (let i = 0; i < 6; i++) tone(420 + i * 95, 950 + i * 130, .035, .1, 'sine', i * .016); noise(.14, .12, 2400, 700, 1); },
  spit() { noise(.24, .42, 2600, 500, .7); tone(260, 720, .12, .28, 'sine'); },
  splat(v) { noise(.13, .22 + v * .3, 900, 190, .9); tone(190 + v * 60, 62, .13, .3 + v * .25, 'sine'); for (let i = 0; i < 4; i++) tone(700 * R(), 330, .03, .06, 'sine', .03 + i * .022); },
  step() { tone(430 * R(), 250, .045, .13, 'sine'); noise(.03, .07, 1100, 500, 1.2); },
  splash(v) { noise(.75, .25 + v * .4, 1500, 260, .5); noise(.4, .12 + v * .2, 5200, 1500, .6, 'bandpass', .04); tone(210, 55, .3, .3 * v, 'sine'); },
  bead(i) { tone(nt(i % 10, 1046.5), nt(i % 10, 1046.5), .16, .11, 'sine'); tone(nt(i % 10, 2093), nt(i % 10, 2093), .07, .035, 'sine'); },
  chomp(i) { noise(.05, .4, 2600, 900, 1.2); noise(.06, .3, 1900, 600, 1.2, 'bandpass', .07); S.hit(i); },
  smash(i) { noise(.22, .5, 3200, 500, .7); noise(.09, .5, 700, 200, .8); for (let k = 0; k < 4; k++) tone(1700 * R() + k * 320, 1200, .09, .06, 'triangle', .02 + k * .03); S.hit(i); },
  hit(i) { const f = nt(i); tone(f, f, .32, .2, 'triangle'); tone(f * 2, f * 2, .2, .09, 'sine', .01); tone(f * 1.5, f * 1.5, .26, .08, 'sine', .05); },
  ring(i) { S.hit(i); noise(.5, .3, 700, 3800, .8); tone(330, 1320, .28, .14, 'triangle'); },
  boing() { tone(150, 460, .16, .45, 'sine'); tone(440, 250, .24, .22, 'sine', .13); },
  hot() { noise(.55, .5, 6500, 3400, .5, 'highpass'); tone(420, 1250, .2, .24, 'square'); },
  zap() { for (let i = 0; i < 6; i++) { tone(1900 * R(), 170, .045, .22, 'square', i * .042); } noise(.28, .3, 4200, 900, .7); },
  hurt() { tone(520, 120, .28, .32, 'triangle'); noise(.12, .3, 800, 250, 1); },
  grab() { tone(300, 640, .08, .3, 'sine'); for (let i = 0; i < 5; i++) tone(560 + i * 60, 330, .03, .1, 'sine', .05 + i * .02); },
  pearl() { [0, 2, 4, 5, 7].forEach((k, i) => { tone(nt(k, 659.25), nt(k, 659.25), .7, .17, 'sine', i * .075); tone(nt(k, 1318.5), nt(k, 1318.5), .4, .05, 'triangle', i * .075); }); },
  zone() { [0, 3, 5].forEach((k, i) => { tone(nt(k, 392), nt(k, 392), .9, .15, 'triangle', i * .09, .02); }); },
  gull() { [0, .14].forEach((t) => { tone(1250 * R(), 820, .13, .13, 'sawtooth', t, .02); }); },
  meow() { tone(620, 940, .14, .17, 'sawtooth', 0, .03); tone(940, 520, .24, .15, 'sawtooth', .13, .02); },
  roar() { tone(95, 42, .9, .55, 'sawtooth', 0, .08); noise(.9, .45, 260, 90, .8, 'lowpass', 0, .08); },
  bite() { noise(.14, .8, 500, 120, .8); tone(130, 40, .28, .7, 'square'); },
  thunder() { noise(.1, .8, 5000, 700, .4); noise(1.9, .9, 340, 55, .5, 'lowpass', .05); },
  wind() { noise(1.6, .28, 380, 950, 1.4, 'bandpass', 0, .5); },
  empty() { tone(230, 130, .12, .2, 'triangle'); },
  refill() { [0, 1, 2, 3].forEach((i) => tone(480 + i * 150, 820 + i * 190, .09, .13, 'sine', i * .055)); },
  ui() { tone(660, 990, .07, .18, 'sine'); },
  kite() { [0, 2, 4, 5, 7, 9, 10].forEach((k, i) => tone(nt(k, 392), nt(k, 392), 1.4, .13, 'triangle', i * .11, .02)); noise(2.2, .35, 300, 2600, .7, 'bandpass', 0, .7); },
};
