// Hears one phrase, in one person's voice, on the device. No sound is stored or sent:
// only small shape tables (MFCC) of the three set-up samples stay in localStorage.
export const SR = 16000, HOP = 160, WIN = 400, NF = 512, NM = 24, NC = 12, DIM = NC * 2 + 1;

const mel = f => 2595 * Math.log10(1 + f / 700), imel = m => 700 * (10 ** (m / 2595) - 1);
const BANK = (() => { const a = mel(120), b = mel(7200), p = [], out = [];
  for (let i = 0; i < NM + 2; i++) p.push(imel(a + (b - a) * i / (NM + 1)) * NF / SR);
  for (let m = 1; m <= NM; m++) { const w = []; for (let k = Math.ceil(p[m - 1]); k < p[m + 1]; k++) w.push([k, k < p[m] ? (k - p[m - 1]) / (p[m] - p[m - 1]) : (p[m + 1] - k) / (p[m + 1] - p[m])]); out.push(w) }
  return out })();
const HAM = Float32Array.from({ length: WIN }, (_, i) => .54 - .46 * Math.cos(2 * Math.PI * i / (WIN - 1)));
const COS = Array.from({ length: NC }, (_, c) => Float32Array.from({ length: NM }, (_, m) => Math.cos(Math.PI * (c + 1) * (m + .5) / NM) * Math.sqrt(2 / NM) * (1 + 11 * Math.sin(Math.PI * (c + 1) / 22) / 1) / 6));
const COSN = Float32Array.from({ length: NF / 2 }, (_, i) => Math.cos(2 * Math.PI * i / NF)), SINN = Float32Array.from({ length: NF / 2 }, (_, i) => Math.sin(2 * Math.PI * i / NF));
const REV = Uint16Array.from({ length: NF }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= (i >> b & 1) << 8 - b; return r });
const re = new Float32Array(NF), im = new Float32Array(NF);
function fft() { for (let s = 2; s <= NF; s <<= 1) { const h = s >> 1, st = NF / s; for (let i = 0; i < NF; i += s) for (let j = 0; j < h; j++) { const c = COSN[j * st], d = SINN[j * st], a = i + j, b = a + h, x = re[b] * c + im[b] * d, y = im[b] * c - re[b] * d; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y } } }

// turns sound into 100 frames a second: 12 cepstra, their change, and loudness
export class Front {
  constructor() { this.reset() }
  reset() { this.buf = new Float32Array(WIN); this.fill = 0; this.peak = 1e-3; this.noise = null; this.hist = []; this.n = 0 }
  push(x, cb) { for (let i = 0; i < x.length; i++) { this.buf[this.fill++] = x[i]; if (this.fill === WIN) { cb(this.frame()); this.buf.copyWithin(0, HOP); this.fill = WIN - HOP } } }
  frame() { const b = this.buf; im.fill(0); re.fill(0); let pr = b[0];
    for (let i = 0; i < WIN; i++) { re[REV[i]] = (b[i] - .95 * pr) * HAM[i]; pr = b[i] } fft();
    const E = new Float32Array(NM); let tot = 0;
    for (let m = 0; m < NM; m++) { let s = 0; for (const [k, w] of BANK[m]) s += w * (re[k] * re[k] + im[k] * im[k]); E[m] = s; tot += s }
    // background level per band: falls at once, rises slowly
    if (!this.noise) this.noise = E.slice(); const N = this.noise, rise = this.n < 50 ? 1.03 : 1.006;
    for (let m = 0; m < NM; m++) N[m] = Math.min(N[m] * rise + 1e-9, N[m] * .7 + E[m] * .3);
    this.peak = Math.max(tot, this.peak * .9985, 1e-3); this.n++;
    const fl = this.peak / NM * 4e-4, L = new Float32Array(NM); let clean = 0, hi = 0;
    for (let m = 0; m < NM; m++) { const e = Math.max(E[m] - 2 * N[m], 0); clean += e; if (m > 16) hi += e; L[m] = Math.log(e + fl + N[m] * .3) }
    const c = new Float32Array(DIM); for (let k = 0; k < NC; k++) { let s = 0; const q = COS[k]; for (let m = 0; m < NM; m++) s += q[m] * L[m]; c[k] = s }
    c[NC * 2] = Math.max(-7, Math.log((clean + 1e-9) / this.peak)) * .45;
    const H = this.hist; H.push(c); if (H.length > 5) H.shift(); const z = H[0]; for (let k = 0; k < NC; k++) c[NC + k] = (c[k] - z[k]) * .6;
    return { c, on: clean > this.peak * 2.5e-3 && clean > 1e-3, e: clean, hi: hi / (clean + 1e-9) } }
}
const dist = (a, b) => { let s = 0; for (let i = 0; i < DIM; i++) { const d = a[i] - b[i]; s += d * d } return Math.sqrt(s) };

// follows every template along the incoming sound, free to start anywhere, so one phrase
// right after another needs no pause between them
class Track {
  constructor(T) { this.T = T; const L = this.L = T.length; this.S = new Float32Array(L).fill(1e9); this.N = new Float32Array(L).fill(1); this.B = new Int32Array(L) }
  step(x, t) { const { T, L, S, N, B } = this, S2 = new Float32Array(L), N2 = new Float32Array(L), B2 = new Int32Array(L); let g = 1e9;
    for (let i = 0; i < L; i++) { const d = dist(T[i], x); if (d < g) g = d;
      let s, n, b;
      if (i === 0) { s = 2 * d; n = 2; b = t; const a = (S[0] + d) / (N[0] + 1); if (a < d && t - B[0] < 8) { s = S[0] + d; n = N[0] + 1; b = B[0] } }
      else { let bs = S[i - 1] + 2 * d, bn = N[i - 1] + 2, bb = B[i - 1], r = bs / bn; const a = S[i] + d * 1.15, an = N[i] + 1; if (a / an < r) { bs = a; bn = an; bb = B[i]; r = a / an } const u = S2[i - 1] + d * 1.15, un = N2[i - 1] + 1; if (u / un < r) { bs = u; bn = un; bb = B2[i - 1] } s = bs; n = bn; b = bb }
      S2[i] = s; N2[i] = n; B2[i] = b }
    this.S = S2; this.N = N2; this.B = B2; const e = L - 1, dur = t - B2[e] + 1;
    return { avg: dur > L * .5 && dur < L * 2 ? S2[e] / N2[e] : 9, from: B2[e], dur, g } }
}

// the hiss of "s" near the start: highest share of sharp sound over 4 frames in the first 60%
const hiss = (H, a, b) => { let m = 0; for (let i = a; i < a + (b - a) * .6 - 3; i++) m = Math.max(m, (H[i] + H[i + 1] + H[i + 2] + H[i + 3]) / 4); return m };
// 0..100: how close a stretch of sound is to the player's own samples; PASS and above counts
export const PASS = 60;
const logit = (own, ratio) => 27.13 - 1.74 * own - 11.69 * ratio;
export const percent = z => Math.round(100 / (1 + Math.exp(-(z * .55 + .405))));

export class Ear {
  // on.hit(percent) once for each phrase heard; on.other(percent) when something else was said
  constructor(m, on = {}) { this.on = on; this.T = m.T.slice(0, 3); this.need = Math.min(.5, .5 * Math.min(...this.T.map(t => t.hi ?? 1))); this.more = []; this.f = new Front(); this.reset() }
  reset() { this.f.reset(); this.t = 0; this.G = [0]; this.X = []; this.H = []; this.O = [0]; this.fresh(); this.run = this.off = 0; this.top = -99; this.said = 0 }
  fresh() { this.tr = [...this.T, ...this.more].map(T => new Track(T)); this.best = null }
  push(x) { this.f.push(x, fr => this.frame(fr)) }
  frame(fr) { const t = this.t++; let g = 1e9, r = null; const A = [];
    for (const k of this.tr) { const q = k.step(fr.c, t); if (q.g < g) g = q.g; A.push(q.avg); if (!r || q.avg < r.avg) r = q }
    const G = this.G, X = this.X; G.push(G[t] + g); X.push(fr.c); this.H.push(fr.on ? fr.hi : 0); this.O.push(this.O[t] + (fr.on ? 1 : 0)); if (t > 400) X[t - 400] = null;
    A.sort((a, b) => a - b); const own = A.length > 1 ? A[0] * .6 + A[1] * .4 : A[0], ratio = own / ((G[t + 1] - G[Math.max(0, r.from)]) / r.dur + .25), from = Math.max(0, r.from);
    let z = logit(own, ratio);
    if (z > 0 && (own > 7.4 || this.O[t + 1] - this.O[from] < r.dur * .5 || hiss(this.H, from, t) < this.need)) z = -1;
    if (this.on.trace) this.on.trace({ own, ratio, z, t, from: r.from }, fr);
    if (fr.on) { this.run++; this.off = 0 } else this.off++;
    if (z > this.top) this.top = z;
    if (z > 0 && (!this.best || z > this.best.z)) this.best = { z, t, from: r.from };
    const b = this.best;
    if (b && (t - b.t >= 9 || this.off > 5)) { this.hit(b); return }
    if (this.off === 32) { if (this.run > 28 && !this.said) this.on.other?.(Math.min(PASS - 1, percent(this.top))); this.run = 0; this.said = 0; this.top = -99 } }
  hit(b) { // learn from very clear ones, so a faster or quieter voice later in the game still fits
    const cut = this.X.slice(Math.max(0, b.from), b.t + 1); if (b.z > 2.2 && cut.length > 35 && !cut.includes(null)) { this.more.push(cut); if (this.more.length > 3) this.more.shift() }
    this.said = 1; this.top = -99; this.fresh(); this.on.hit?.(percent(b.z)) }
}

// set-up: waits for one spoken phrase with a pause after it
export class Sampler {
  constructor(got) { this.got = got; this.f = new Front(); this.F = []; this.run = this.off = 0 }
  push(x) { this.f.push(x, fr => { this.F.push(fr); if (this.F.length > 420) this.F.shift();
    if (fr.on && this.f.n > 25) { this.run++; this.off = 0 } else this.off++;
    if (this.off === 38) { if (this.run > 24) this.got(trim(this.F)); this.F = []; this.run = 0 } if (this.off > 38 && this.F.length > 25) this.F.shift() }) }
}
function trim(F) { const pk = Math.max(...F.map(r => r.e)); let a = F.findIndex(r => r.e > pk * 4e-3), b = F.length - 1; while (b > a && F[b].e < pk * 4e-3) b--;
  if (a < 0 || b - a < 42 || b - a > 260) return null; const S = F.slice(a, b + 1), n = S.length;
  // "as-tagh-fir…": a hissing s in the first half, with a vowel before it
  let run = 0, s = -1; for (let i = 0; i < n * .55; i++) { run = S[i].hi > .55 && S[i].e > pk * 2e-3 ? run + 1 : 0; if (run >= 4) { s = i - 3; break } }
  const C = S.map(r => r.c); C.hiss = s >= 3; C.hi = hiss(S.map(r => r.hi), 0, n); return C }

// cuts the spoken part out of a recording and returns its frames (or null when there is none)
export function template(x) { const f = new Front(), F = []; f.push(x, r => F.push(r)); return trim(F) }
// how far apart two samples are
export function apart(A, B) { const k = new Track(A); let m = 9; B.forEach((x, t) => { const r = k.step(x, t); if (t > B.length * .8 && r.avg < m) m = r.avg }); return m }
const mid = T => { const d = []; for (let i = 0; i < T.length; i++) for (let j = 0; j < T.length; j++) if (i !== j) d.push(apart(T[i], T[j])); return d.sort((a, b) => a - b)[d.length >> 1] };
export const model = T => ({ T, base: mid(T) });
// small tables for localStorage
export const pack = m => JSON.stringify({ v: 1, hi: m.T.map(t => +t.hi.toFixed(2)), T: m.T.map(t => Array.from(t, r => Array.from(r, v => Math.round(v * 20)))) });
export const unpack = s => { try { const q = JSON.parse(s), T = q.T.map((t, i) => Object.assign(t.map(r => Float32Array.from(r, v => v / 20)), { hi: q.hi[i] })); return T.length >= 3 && T.every(t => t.length > 35 && t[0].length === DIM) ? { T } : null } catch (e) { return null } };

// any microphone rate down to 16000, with a low-pass so high sounds do not fold back
export class Down {
  constructor(rate) { this.k = rate / SR; this.pos = 0; const L = this.L = Math.max(1, Math.round(24 * this.k)) | 1, fc = Math.min(.5, .46 / this.k); this.h = Float32Array.from({ length: L }, (_, i) => { const x = i - (L - 1) / 2, w = .54 - .46 * Math.cos(2 * Math.PI * i / (L - 1 || 1)); return (x ? Math.sin(2 * Math.PI * fc * x) / (Math.PI * x) : 2 * fc) * w }); const z = this.h.reduce((a, b) => a + b, 0); this.h = this.h.map(v => v / z); this.tail = new Float32Array(L) }
  run(x) { if (this.k === 1) return x; const L = this.L, a = new Float32Array(L + x.length); a.set(this.tail); a.set(x, L); const out = []; let p = this.pos; for (; p < x.length; p += this.k) { const q = Math.floor(p), f = p - q; let s0 = 0, s1 = 0; for (let j = 0; j < L; j++) { s0 += a[q + 1 + j] * this.h[j]; s1 += (a[q + 2 + j] || 0) * this.h[j] } out.push(s0 + (s1 - s0) * f) } this.pos = p - x.length; this.tail = a.slice(x.length); return Float32Array.from(out) } }
