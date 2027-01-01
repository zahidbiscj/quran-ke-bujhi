// Hears "Astaghfirullah" from anyone, on the device itself. No sound is stored or sent anywhere.
// A small network (net.bin, trained for this one phrase) reads the sound 50 times a second and says
// how sure it is that the phrase has just ended.
export const SR = 16000, HOP = 160, WIN = 400, NF = 512, NM = 32;
const mel = f => 2595 * Math.log10(1 + f / 700), imel = m => 700 * (10 ** (m / 2595) - 1);
const BANK = (() => { const a = mel(100), b = mel(7600), p = [], out = [];
  for (let i = 0; i < NM + 2; i++) p.push(imel(a + (b - a) * i / (NM + 1)) * NF / SR);
  for (let m = 0; m < NM; m++) { const w = []; for (let k = Math.ceil(p[m]); k <= NF / 2 && k < p[m + 2]; k++) { const v = Math.min((k - p[m]) / (p[m + 1] - p[m]), (p[m + 2] - k) / (p[m + 2] - p[m + 1])); if (v > 0) w.push(k, v) } out.push(Float32Array.from(w)) }
  return out })();
const HAN = Float32Array.from({ length: WIN }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / WIN));
const COSN = Float32Array.from({ length: NF / 2 }, (_, i) => Math.cos(2 * Math.PI * i / NF)), SINN = Float32Array.from({ length: NF / 2 }, (_, i) => Math.sin(2 * Math.PI * i / NF));
const REV = Uint16Array.from({ length: NF }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= (i >> b & 1) << 8 - b; return r });
const re = new Float32Array(NF), im = new Float32Array(NF);
function fft() { for (let s = 2; s <= NF; s <<= 1) { const h = s >> 1, st = NF / s; for (let i = 0; i < NF; i += s) for (let j = 0; j < h; j++) { const c = COSN[j * st], d = SINN[j * st], a = i + j, b = a + h, x = re[b] * c + im[b] * d, y = im[b] * c - re[b] * d; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y } } }

// sound in, 100 rows a second of 32 bands out; each band is measured against its own recent level,
// so a far or near mouth, a soft or strong microphone and a steady noise matter little
export class Front {
  constructor() { this.buf = new Float32Array(WIN); this.out = new Float32Array(NM); this.M = new Float32Array(NM); this.reset() }
  reset() { this.buf.fill(0); this.fill = 0; this.first = true; this.floor = 0; this.peak = 1e-4 }
  push(x, cb) { for (let i = 0; i < x.length; i++) { this.buf[this.fill++] = x[i]; if (this.fill === WIN) { this.frame(); cb(this); this.buf.copyWithin(0, HOP); this.fill = WIN - HOP } } }
  frame() { im.fill(0); re.fill(0); for (let i = 0; i < WIN; i++) re[REV[i]] = this.buf[i] * HAN[i]; fft();
    const { M, out } = this; let tot = 0;
    for (let m = 0; m < NM; m++) { const w = BANK[m]; let e = 0; for (let i = 0; i < w.length; i += 2) { const k = w[i]; e += w[i + 1] * (re[k] * re[k] + im[k] * im[k]) } tot += e;
      const q = this.first ? e + 1e-6 : M[m]; M[m] = q + .02 * (e - q); out[m] = Math.sqrt(e / (1e-4 + M[m]) ** .96 + 2) - Math.SQRT2 }
    // is someone speaking: well above the quietest recent level
    this.floor = this.first ? tot : tot < this.floor ? this.floor * .7 + tot * .3 : this.floor * 1.006 + 1e-7; this.peak = Math.max(tot, this.peak * .998); this.on = tot > this.floor * 5 && tot > this.peak * 3e-3 && tot > 2e-3; this.first = false }
}

const C = 64, DIL = [1, 2, 4, 8, 12];
let W = null;
// net.bin: for each table a scale (float32) and its numbers (int16)
export function load(buf) { const size = { mu: NM, sd: NM, in: 5 * NM * C, inb: C }; DIL.forEach((_, i) => { size['d' + i] = 5 * C; size['p' + i] = C * C; size['b' + i] = C; size['s' + i] = C }); size.o = C; size.ob = 1;
  const v = new DataView(buf), T = {}; let p = 0; for (const k in size) { const s = v.getFloat32(p, true), a = new Float32Array(size[k]); p += 4; for (let i = 0; i < a.length; i++, p += 2) a[i] = v.getInt16(p, true) * s; T[k] = a } if (p !== buf.byteLength) throw Error('net.bin'); W = T }
export const ready = () => !!W;

class Net {
  constructor() { this.X = Array.from({ length: 5 }, () => new Float32Array(NM)); this.R = DIL.map(d => Array.from({ length: 4 * d + 1 }, () => new Float32Array(C))); this.h = new Float32Array(C); this.y = new Float32Array(C); this.reset() }
  reset() { this.X.forEach(a => a.fill(0)); this.R.forEach(r => r.forEach(a => a.fill(0))); this.n = 0; this.t = 0 }
  // one row of bands; every second row gives a new answer
  row(x) { const q = this.X[this.n % 5]; for (let m = 0; m < NM; m++) q[m] = (x[m] - W.mu[m]) / W.sd[m]; if (++this.n & 1) return null;
    const { h, y } = this; h.set(W.inb); for (let j = 0; j < 5; j++) { const a = this.X[(this.n + j) % 5]; for (let m = 0; m < NM; m++) { const v = a[m], o = (j * NM + m) * C; if (v) for (let c = 0; c < C; c++) h[c] += v * W.in[o + c] } }
    for (let c = 0; c < C; c++) if (h[c] < 0) h[c] = 0;
    for (let i = 0; i < DIL.length; i++) { const R = this.R[i], L = R.length, d = DIL[i], w = W['d' + i], P = W['p' + i], B = W['b' + i], S = W['s' + i]; R[this.t % L].set(h); y.set(B);
      const r0 = R[(this.t + 1) % L], r1 = R[(this.t + 1 + d) % L], r2 = R[(this.t + 1 + 2 * d) % L], r3 = R[(this.t + 1 + 3 * d) % L];
      for (let c = 0; c < C; c++) { const v = w[c] * r0[c] + w[C + c] * r1[c] + w[2 * C + c] * r2[c] + w[3 * C + c] * r3[c] + w[4 * C + c] * h[c]; if (v > 0) { const o = c * C; for (let k = 0; k < C; k++) y[k] += v * P[o + k] } }
      for (let c = 0; c < C; c++) { const v = h[c] + S[c] * y[c]; h[c] = v > 0 ? v : 0 } }
    this.t++; let z = W.ob[0]; for (let c = 0; c < C; c++) z += h[c] * W.o[c]; return z }
}

// one saying counts once: the next can only come 27 answers (half a second) later
// z at or above TH counts; the number shown is 70 there and rises to 100
export const TH = .65, PASS = 70, REACH = +(globalThis.REACH_ ?? 2.2), MAX = +(globalThis.MAX_ ?? .8);
export const percent = z => z >= 0 ? Math.round(100 - 30 * Math.exp(-z * .7)) : Math.max(5, Math.round(70 + z * 11));

export class Ear {
  // on.hit(percent) once for each phrase heard; on.other(percent) when something else was said
  constructor(on = {}) { this.on = on; this.f = new Front(); this.net = new Net(); this.ease = 0; this.near = 0; this.reset() }
  reset() { this.f.reset(); this.net.reset(); this.run = 0; this.off = 99; this.top = -99; this.said = 0; this.last = 99; this.armed = true; this.calm = 0; this.hi = -99; this.pk = -99 }
  push(x) { this.f.push(x, f => this.row(f)) }
  row(f) { if (f.on) { this.run++; this.off = 0 } else this.off++; const z = this.net.row(f.out); if (z !== null) { const live = this.off < 34 && this.run > 12; if (++this.calm > 450) this.ease = this.near = 0; const th = TH - (live ? this.ease : 0); this.last++; this.on.trace?.(z); if (z > this.hi) this.hi = z; if (z < th - 1 || (z < this.hi - 2 && this.last > 32) || this.last > 60) { if (!this.armed) this.pk = -99; this.armed = true }
      if (z > this.top) this.top = z;
      if (z >= th && this.armed && this.last >= 27) { this.last = 0; this.armed = false; this.said++; this.top = this.hi = this.pk = -99; this.ease = Math.min(this.ease, .4); this.near = this.calm = 0; this.on.hit?.(percent(z - th)) }
      // it came close and passed by: lean towards this voice at once, pause or no pause, so nobody is ever stuck
      else if (this.armed) { if (z > this.pk) this.pk = z; else if (z < this.pk - 1.6) { if (this.pk > TH - REACH && this.last > 25 && live && (this.calm = 0, ++this.near >= 2)) this.ease = Math.min(MAX, this.ease + .8); this.pk = -99 } } }
    // a pause after speaking: say how close it was, and lean towards a voice that keeps coming close
    if (this.off === 34) { if (this.run > 30 && !this.said) { this.on.other?.(Math.min(PASS - 1, percent(this.top - TH + this.ease))) } this.run = 0; this.said = 0; this.top = -99 } }
}

// any microphone rate down to 16000, with a low-pass so high sounds do not fold back
export class Down {
  constructor(rate) { this.k = rate / SR; this.pos = 0; const L = this.L = Math.max(1, Math.round(24 * this.k)) | 1, fc = Math.min(.5, .46 / this.k); this.h = Float32Array.from({ length: L }, (_, i) => { const x = i - (L - 1) / 2, w = .54 - .46 * Math.cos(2 * Math.PI * i / (L - 1 || 1)); return (x ? Math.sin(2 * Math.PI * fc * x) / (Math.PI * x) : 2 * fc) * w }); const z = this.h.reduce((a, b) => a + b, 0); this.h = this.h.map(v => v / z); this.tail = new Float32Array(L) }
  run(x) { if (this.k === 1) return x; const L = this.L, a = new Float32Array(L + x.length); a.set(this.tail); a.set(x, L); const out = []; let p = this.pos; for (; p < x.length; p += this.k) { const q = Math.floor(p), f = p - q; let s0 = 0, s1 = 0; for (let j = 0; j < L; j++) { s0 += a[q + 1 + j] * this.h[j]; s1 += (a[q + 2 + j] || 0) * this.h[j] } out.push(s0 + (s1 - s0) * f) } this.pos = p - x.length; this.tail = a.slice(x.length); return Float32Array.from(out) } }
