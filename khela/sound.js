// every sound is made here, nothing is recorded
let A, out, noise, fire, air, amb; const now = () => A.currentTime, rnd = (a, b) => a + Math.random() * (b - a);
export const sound = {
  get ctx() { return A },
  soft: false, // quieter fire while the microphone listens
  start() { if (A) { A.resume(); return A } A = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    out = A.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; const m = this.master = A.createGain(); m.gain.value = .9; out.connect(m); m.connect(A.destination);
    const n = A.sampleRate * 3; noise = A.createBuffer(1, n, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // low fire rumble
    fire = A.createGain(); fire.gain.value = 0; fire.connect(out);
    const r = loop(.35), lp = filt('lowpass', 150, .6), g = A.createGain(); g.gain.value = .75; r.connect(lp); lp.connect(g); g.connect(fire); wob(g.gain, .23, .25); wob(lp.frequency, .11, 40);
    const r2 = loop(.8), bp = filt('bandpass', 420, .5), g2 = A.createGain(); g2.gain.value = .11; r2.connect(bp); bp.connect(g2); g2.connect(fire); wob(g2.gain, .7, .05);
    // water and wind for the valley
    air = A.createGain(); air.gain.value = 0; air.connect(out);
    const w = loop(1), hp = filt('highpass', 900, .3), l2 = filt('lowpass', 5200, .3), g3 = A.createGain(); g3.gain.value = .07; w.connect(hp); hp.connect(l2); l2.connect(g3); g3.connect(air); wob(g3.gain, .31, .018);
    const v = loop(.5), b2 = filt('bandpass', 380, 1.1), g4 = A.createGain(); g4.gain.value = .2; v.connect(b2); b2.connect(g4); g4.connect(air); wob(b2.frequency, .09, 160); wob(g4.gain, .13, .12);
    amb = setInterval(() => { if (A.state === 'running' && fire.gain.value > .1 && Math.random() < .6) burst(rnd(900, 3800), 2.5, rnd(.012, .05), rnd(.03, .12) * fire.gain.value, 'bandpass') }, 110); return A },
  // f: how much fire is heard, v: how much of the valley
  place(f, v) { if (!A) return; fire.gain.setTargetAtTime(f * (this.soft ? .6 : 1), now(), .6); air.gain.setTargetAtTime(v, now(), .9) },
  push() { burst(320, .7, .09, .28, 'lowpass'); whoosh() },
  land(hard = 1) { const t = now(); // a shoe and a whole body on stone: knock, body, grit
    burst(1500, .5, .05, .75 * hard, 'lowpass'); burst(420, .8, .17, 1.15 * hard, 'lowpass'); tone(118, 44, .2, .95 * hard); burst(2600, .8, .1, .1 * hard, 'bandpass', .03);
    for (let i = 0; i < 5; i++) burst(rnd(1500, 4200), 4, .02, rnd(.02, .08) * hard, 'bandpass', rnd(.05, .32)) },
  step(grass) { if (grass) { burst(2300, .6, .09, .2, 'bandpass'); burst(210, .8, .08, .5, 'lowpass') } else { burst(900, .6, .05, .4, 'lowpass'); tone(95, 55, .07, .35) } },
  crack(k) { const n = 1 + Math.round(k * 5); for (let i = 0; i < n; i++) burst(rnd(500, 2600), 3, rnd(.015, .05), (.12 + k * .4) * rnd(.4, 1), 'bandpass', rnd(0, .25)); if (k > .3) { tone(rnd(60, 80), 38, .3, k * .5); burst(190, 1, .3, k * .5, 'lowpass') } },
  collapse() { for (let i = 0; i < 16; i++) burst(rnd(200, 1600), 1.5, rnd(.04, .14), rnd(.15, .55), 'bandpass', rnd(0, .7)); burst(160, .7, .9, 1, 'lowpass'); tone(85, 30, .8, .7) },
  // danger swells up for two seconds and stays as a low breath of fire until calm()
  dread(kind) { if (!A) return; this.calm(); const t = now(), g = A.createGain(), n = loop(.5), b = filt('lowpass', 90, .9), o1 = A.createOscillator(), og = A.createGain(), h = loop(1), hb = filt('bandpass', kind === 'rain' ? 2400 : 620, .7), hg = A.createGain(); b.frequency.linearRampToValueAtTime(340, t + 2.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 2.1); g.gain.linearRampToValueAtTime(.5, t + 5); o1.frequency.setValueAtTime(41, t); o1.frequency.linearRampToValueAtTime(55, t + 2.2); og.gain.value = .32; hg.gain.value = .13; n.connect(b); b.connect(g); o1.connect(og); og.connect(g); h.connect(hb); hb.connect(hg); hg.connect(g); g.connect(out); o1.start(); this.dr = { g, k: [n, o1, h] }; if (kind === 'cliff') for (let i = 0; i < 9; i++) burst(rnd(200, 900), 1.5, rnd(.05, .15), rnd(.1, .35), 'bandpass', rnd(.1, 1.8)) },
  calm() { if (!this.dr) return; const { g, k } = this.dr, t = now(); this.dr = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .4); k.forEach(x => x.stop(t + 2.2)) },
  crash() { burst(240, .7, .7, 1.1, 'lowpass'); tone(70, 28, .7, .8); for (let i = 0; i < 10; i++) burst(rnd(300, 1800), 1.5, rnd(.04, .12), rnd(.1, .35), 'bandpass', rnd(0, .6)) },
  sink() { [392, 523.25, 659.25].forEach((f, i) => tone(f, f, 1.5, .045, 'sine', i * .12)); burst(1500, .4, .6, .13, 'bandpass') },
  knit(k) { burst(1900, 5, .03, .2, 'bandpass'); burst(500, 1, .05, .4, 'lowpass'); tone(220 + k * 220, 220 + k * 220, .35, .09, 'sine') },
  good() { [523.25, 783.99].forEach((f, i) => tone(f, f, .5, .05, 'sine', i * .05)) },
  arrive() { [261.63, 329.63, 392, 523.25].forEach((f, i) => tone(f, f, 3.5, .05, 'sine', i * .22)) },
  // a long fading "aaaaa": a buzzing throat through three mouth shapes, with breath and a far echo
  aaa() { const t = now(), D = 2.7, v = A.createOscillator(), br = loop(1), mix = A.createGain(), o = A.createGain(), lp = filt('lowpass', 5200, .4); v.type = 'sawtooth';
    v.frequency.setValueAtTime(205, t); v.frequency.linearRampToValueAtTime(262, t + .22); v.frequency.exponentialRampToValueAtTime(118, t + D);
    const vb = A.createOscillator(), vg = A.createGain(); vb.frequency.value = 6.3; vg.gain.value = 5; vb.connect(vg); vg.connect(v.frequency); vb.start(t); vb.stop(t + D);
    const bg = A.createGain(); bg.gain.value = .05; br.connect(bg); bg.connect(mix); v.connect(mix);
    for (const [f, q, g] of [[790, 7, 1], [1220, 9, .55], [2750, 11, .22], [3500, 12, .1]]) { const b = filt('bandpass', f, q), a = A.createGain(); a.gain.value = g; b.frequency.linearRampToValueAtTime(f * .84, t + D); mix.connect(b); b.connect(a); a.connect(lp) }
    lp.frequency.exponentialRampToValueAtTime(650, t + D); o.gain.setValueAtTime(0, t); o.gain.linearRampToValueAtTime(1.5, t + .07); o.gain.setValueAtTime(1.3, t + .6); o.gain.exponentialRampToValueAtTime(.002, t + D); lp.connect(o); o.connect(out);
    const e = A.createDelay(1), eg = A.createGain(), ew = A.createGain(); e.delayTime.value = .23; eg.gain.value = .45; ew.gain.value = .5; o.connect(e); e.connect(eg); eg.connect(e); e.connect(ew); ew.connect(out); v.start(t); v.stop(t + D); br.stop(t + D); setTimeout(() => ew.disconnect(), 5500) },
  pause() { A?.suspend() }, resume() { return A?.resume() } };
function filt(type, f, q) { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b }
function loop(rate) { const s = A.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s }
function wob(p, f, d) { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; g.gain.value = d; o.connect(g); g.connect(p); o.start() }
function burst(f, q, len, vol, type, delay = 0) { if (!A) return; const t = now() + delay, s = A.createBufferSource(), b = filt(type, f, q), g = A.createGain(); s.buffer = noise; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0008, t + .01 + len * 2.2); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 2, len * 3 + .05) }
function tone(a, b, len, vol, type = 'sine', delay = 0) { if (!A) return; const t = now() + delay, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len * 1.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + len * 1.4) }
function whoosh() { const t = now(), s = loop(.9), b = filt('bandpass', 300, .8), g = A.createGain(); b.frequency.linearRampToValueAtTime(900, t + .25); b.frequency.linearRampToValueAtTime(260, t + .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1, t + .2); g.gain.linearRampToValueAtTime(0, t + .6); s.connect(b); b.connect(g); g.connect(out); s.stop(t + .65) }
