// every sound is made here, nothing is recorded. No music, no notes, no chimes: only fire, rock, water, wind, steps, heart and voice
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
    const ro = loop(.7), l4 = filt('lowpass', 620, .4), g5 = A.createGain(); g5.gain.value = .2; ro.connect(l4); l4.connect(g5); g5.connect(air); wob(g5.gain, .17, .04);
    const v = loop(.5), b2 = filt('bandpass', 380, 1.1), g4 = A.createGain(); g4.gain.value = .2; v.connect(b2); b2.connect(g4); g4.connect(air); wob(b2.frequency, .09, 160); wob(g4.gain, .13, .12);
    amb = setInterval(() => { if (A.state === 'running' && fire.gain.value > .1 && Math.random() < .6) burst(rnd(900, 3800), 2.5, rnd(.012, .05), rnd(.03, .12) * fire.gain.value, 'bandpass') }, 110); return A },
  // f: how much fire is heard, v: how much of the valley
  place(f, v) { if (!A) return; fire.gain.setTargetAtTime(f * (this.soft ? .6 : 1), now(), .6); air.gain.setTargetAtTime(v, now(), .9) },
  // the hammer: air, then iron on rock
  whoosh() { burst(420, .7, .5, .55, 'bandpass') },
  hammer() { tone(95, 34, .6, .95); tone(58, 30, .8, .8, 'sine', .02); burst(240, .5, .7, .9, 'lowpass'); burst(2600, 3, .18, .5, 'bandpass'); burst(1700, 9, .22, .5, 'bandpass'); burst(4100, 7, .12, .3, 'bandpass'); for (let i = 0; i < 9; i++) burst(rnd(300, 2200), 1.8, rnd(.03, .1), rnd(.15, .45), 'bandpass', rnd(.05, .6)) },
  charge(k) { burst(500 + 500 * k, .8, .22, .4 + .25 * k, 'bandpass'); tone(80, 48, .14, .3 + .3 * k) },
  leap() { burst(520, .6, .7, .5, 'bandpass'); burst(1100, .5, .5, .3, 'bandpass', .12) },
  // a heart that beats harder the nearer it comes
  beat(k) { tone(70, 42, .13, .35 + .55 * k); tone(60, 38, .15, .25 + .4 * k, 'sine', .17) },
  // it is thrown back
  repel(k) { burst(700 + k * 500, .6, .35, .5, 'bandpass'); tone(150, 60, .3, .5) },
  // fire leaps up beside the path
  jolt() { burst(260, .6, .5, 1, 'lowpass'); burst(1300, .5, .3, .3, 'bandpass', .05); tone(64, 34, .5, .6) },
  push() { burst(320, .7, .09, .28, 'lowpass'); whoosh() },
  land(hard = 1) { const t = now(); // a shoe and a whole body on stone: knock, body, grit
    burst(1500, .5, .05, .75 * hard, 'lowpass'); burst(420, .8, .17, 1.15 * hard, 'lowpass'); tone(118, 44, .2, .95 * hard); burst(2600, .8, .1, .1 * hard, 'bandpass', .03);
    for (let i = 0; i < 5; i++) burst(rnd(1500, 4200), 4, .02, rnd(.02, .08) * hard, 'bandpass', rnd(.05, .32)) },
  step(grass) { if (grass) { burst(2300, .6, .09, .2, 'bandpass'); burst(210, .8, .08, .5, 'lowpass') } else { burst(900, .6, .05, .4, 'lowpass'); tone(95, 55, .07, .35) } },
  crack(k) { const n = 1 + Math.round(k * 5); for (let i = 0; i < n; i++) burst(rnd(500, 2600), 3, rnd(.015, .05), (.12 + k * .4) * rnd(.4, 1), 'bandpass', rnd(0, .25)); if (k > .3) { tone(rnd(60, 80), 38, .3, k * .5); burst(190, 1, .3, k * .5, 'lowpass') } },
  collapse() { for (let i = 0; i < 16; i++) burst(rnd(200, 1600), 1.5, rnd(.04, .14), rnd(.15, .55), 'bandpass', rnd(0, .7)); burst(160, .7, .9, 1, 'lowpass'); tone(85, 30, .8, .7) },
  // danger swells up for two seconds and stays as a low breath of fire until calm()
  dread(kind) { if (!A) return; this.calm(); const t = now(), g = A.createGain(), n = loop(.5), b = filt('lowpass', 90, .9), h = loop(1), hb = filt('bandpass', kind === 'rain' ? 2400 : 620, .7), hg = A.createGain(); b.frequency.linearRampToValueAtTime(340, t + 2.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 2.1); g.gain.linearRampToValueAtTime(.5, t + 5); hg.gain.value = .13; n.connect(b); b.connect(g); h.connect(hb); hb.connect(hg); hg.connect(g); g.connect(out); this.dr = { g, k: [n, h] }; if (kind === 'cliff') for (let i = 0; i < 9; i++) burst(rnd(200, 900), 1.5, rnd(.05, .15), rnd(.1, .35), 'bandpass', rnd(.1, 1.8)) },
  calm() { if (!this.dr) return; const { g, k } = this.dr, t = now(); this.dr = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .4); k.forEach(x => x.stop(t + 2.2)) },
  crash() { burst(240, .7, .7, 1.1, 'lowpass'); tone(70, 28, .7, .8); for (let i = 0; i < 10; i++) burst(rnd(300, 1800), 1.5, rnd(.04, .12), rnd(.1, .35), 'bandpass', rnd(0, .6)) },
  sink() { burst(1500, .4, .8, .2, 'bandpass'); burst(300, .5, .6, .35, 'lowpass') },
  knit(k) { burst(1900, 5, .03, .2, 'bandpass'); burst(500, 1, .05, .4, 'lowpass') },
  // a full-throated "AAAAA!": it bursts out at once, climbs, and is only lost far below
  aaa() { const t = now(), D = 2.6, mix = A.createGain(), drive = A.createWaveShaper(), o = A.createGain(), lp = filt('lowpass', 7500, .5), br = loop(1.3), ks = [];
    drive.curve = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2.6)); drive.oversample = '2x';
    // two throats a hair apart, with a rough tremble that grows
    for (const [dt, g] of [[1, .6], [1.012, .4]]) { const v = A.createOscillator(), a = A.createGain(); v.type = 'sawtooth'; a.gain.value = g; v.frequency.setValueAtTime(270 * dt, t); v.frequency.exponentialRampToValueAtTime(455 * dt, t + .16); v.frequency.linearRampToValueAtTime(430 * dt, t + 1); v.frequency.exponentialRampToValueAtTime(215 * dt, t + D); v.connect(a); a.connect(mix); ks.push(v);
      const r = A.createOscillator(), rg = A.createGain(); r.frequency.value = 31 * dt; rg.gain.setValueAtTime(5, t); rg.gain.linearRampToValueAtTime(17, t + 1.2); r.connect(rg); rg.connect(v.frequency); ks.push(r) }
    const bg = A.createGain(); bg.gain.value = .16; br.connect(bg); bg.connect(mix);
    const sum = A.createGain(); sum.gain.value = 1.5; for (const [f, q, g] of [[920, 5, 1], [1420, 6, .95], [2850, 7, .7], [3700, 8, .4]]) { const b = filt('bandpass', f, q), a = A.createGain(); a.gain.value = g; b.frequency.setValueAtTime(f, t + .9); b.frequency.linearRampToValueAtTime(f * .8, t + D); mix.connect(b); b.connect(a); a.connect(sum) }
    sum.connect(drive); drive.connect(lp); lp.frequency.setValueAtTime(7500, t + .9); lp.frequency.exponentialRampToValueAtTime(900, t + D);
    o.gain.setValueAtTime(0, t); o.gain.linearRampToValueAtTime(.8, t + .03); o.gain.setValueAtTime(.8, t + 1); o.gain.exponentialRampToValueAtTime(.004, t + D); lp.connect(o); o.connect(this.master); // straight out, so nothing holds it down
    const e = A.createDelay(1), eg = A.createGain(), ew = A.createGain(); e.delayTime.value = .27; eg.gain.value = .42; ew.gain.value = .3; o.connect(e); e.connect(eg); eg.connect(e); e.connect(ew); ew.connect(out);
    ks.forEach(x => { x.start(t); x.stop(t + D) }); br.stop(t + D); setTimeout(() => ew.disconnect(), 5500) },
  // the game grows quiet while someone is speaking, so its own noise never covers the voice
  duck(on) { if (!A || this.dk === on) return; this.dk = on; this.master.gain.setTargetAtTime(on ? .26 : .9, now(), on ? .04 : .3) },
  pause() { A?.suspend() }, resume() { return A?.resume() } };
function filt(type, f, q) { const b = A.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b }
function loop(rate) { const s = A.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s }
function wob(p, f, d) { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; g.gain.value = d; o.connect(g); g.connect(p); o.start() }
function burst(f, q, len, vol, type, delay = 0) { if (!A) return; const t = now() + delay, s = A.createBufferSource(), b = filt(type, f, q), g = A.createGain(); s.buffer = noise; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .003); g.gain.exponentialRampToValueAtTime(.0008, t + .01 + len * 2.2); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 2, len * 3 + .05) }
function tone(a, b, len, vol, type = 'sine', delay = 0) { if (!A) return; const t = now() + delay, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + len * 1.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + len * 1.4) }
function whoosh() { const t = now(), s = loop(.9), b = filt('bandpass', 300, .8), g = A.createGain(); b.frequency.linearRampToValueAtTime(900, t + .25); b.frequency.linearRampToValueAtTime(260, t + .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1, t + .2); g.gain.linearRampToValueAtTime(0, t + .6); s.connect(b); b.connect(g); g.connect(out); s.stop(t + .65) }
