import { Ear, Down, load, ready } from './voice.js';
import { makeWorld } from './scene.js';
import { sound } from './sound.js';
import { find, tidy, plain } from './names.js';
import { board } from './board.js';
const $ = i => document.getElementById(i), bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]), Q = new URLSearchParams(location.search), TEST = Q.has('test');
const store = { get(k) { try { return localStorage.getItem('kh:' + k) } catch (e) { return null } }, set(k, v) { try { localStorage.setItem('kh:' + k, v) } catch (e) { } } };
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, CUT = +Q.get('n') || 0, BACK = +Q.get('back') || 100;
let N = CUT || 100, world, total = board.total;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// state: start, setup, play, falling, fallen, mend, end
const g = { st: 'start', mic: false, paused: false, n: 0, said: 0, q: 0, wait: 0, hold: 0, grow: 0, lost: 0 };

/* ---- microphone: opened only after a tap, closed when the page is hidden ---- */
const mic = { stream: null, sink: null, lvl: 0,
  async open() { if (this.stream) return; const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true, channelCount: 1 } }); this.stream = s; const A = sound.ctx; this.src = A.createMediaStreamSource(s); const dn = new Down(A.sampleRate);
    this.at = performance.now(); const got = x => { this.at = performance.now(); let e = 0; for (let i = 0; i < x.length; i += 4) e += x[i] * x[i]; this.lvl = Math.max(this.lvl * .8, Math.min(1, Math.sqrt(e / x.length * 4) * 7)); const y = dn.run(x); this.sink?.push(y) };
    if (A.audioWorklet) { if (!A.micReady) { await A.audioWorklet.addModule('worklet.js'); A.micReady = 1 } this.node = new AudioWorkletNode(A, 'mic', { numberOfOutputs: 1 }); this.node.port.onmessage = e => got(e.data) }
    else { this.node = A.createScriptProcessor(1024, 1, 1); this.node.onaudioprocess = e => got(e.inputBuffer.getChannelData(0).slice()) }
    const z = A.createGain(); z.gain.value = 0; this.src.connect(this.node); this.node.connect(z); z.connect(A.destination); s.getAudioTracks()[0].onended = () => { if (!document.hidden) pause() } },
  // the microphone can fall silent in the middle (a call, another app, a headset): wake it, and if that fails open it again
  async watch() { if (!this.stream || this.busy || performance.now() - this.at < 1200) return; this.busy = true; try { await sound.resume(); await new Promise(k => setTimeout(k, 500)); if (performance.now() - this.at > 1200 && this.stream && !g.paused) { this.close(); await this.open() } } catch (e) { if (!g.paused) pause() } this.at = performance.now(); this.busy = false },
  get quiet() { return !!this.stream && performance.now() - this.at > 700 },
  close() { this.stream?.getTracks().forEach(t => { t.onended = null; t.stop() }); this.src?.disconnect(); this.node?.disconnect(); this.stream = this.src = this.node = null; this.lvl = 0 } };

/* ---- screen stays awake while playing; install as an app ---- */
let lock = null, ask = null; const awake = async on => { try { if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null } else if (!on) { await lock?.release(); lock = null } } catch (e) { } };
const app = matchMedia('(display-mode:standalone)').matches || matchMedia('(display-mode:fullscreen)').matches || navigator.standalone === true, ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; if (g.st === 'start' && $('inst')) $('inst').hidden = false }); addEventListener('appinstalled', () => { ask = null; $('inst') && ($('inst').hidden = true) });
if ('serviceWorker' in navigator && !Q.has('nosw')) { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(() => { }); navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && g.st === 'start' && $('home1') && !sel && !$('nmq')?.value) location.reload() }) }

/* ---- screens ---- */
function ui(h, cls = '') { $('ui').innerHTML = h ? `<div class="pn ${cls}"><div>${h}</div></div>` : '' }
$('ui').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) act[b.dataset.a](b) });
const note = (t, c) => { const m = $('m'); m.textContent = t; m.className = 'on ' + c; clearTimeout(note.t); note.t = setTimeout(() => m.className = c, 1500) };
function hud() { $('n').textContent = bn(g.st === 'mend' ? g.grow : g.said); $('bar').firstChild.style.width = 100 * (g.st === 'mend' ? g.grow / BACK : g.n / N) + '%'; $('tt').textContent = `${board.me} • মোট ${bn(total)}`; $('mic').style.background = g.mic ? '#8be29d' : '#b9a9a0' }
/* ---- who is playing: asked before every run, nothing chosen beforehand, since one phone is shared. A small field; the list floats over the page when it is pressed, typing narrows it, and no run starts without a name ---- */
let sel = '';
function pop(on) { const l = $('nml'); if (!l) return; if (on) { l.hidden = false; names(); roomy() } else l.hidden = true; $('cb').classList.toggle('op', on); $('nmq').setAttribute('aria-expanded', on) }
// as tall as the room under the field allows
function roomy() { const l = $('nml'); if (l && !l.hidden) l.style.maxHeight = Math.max(150, Math.min(306, (visualViewport?.height || innerHeight) - $('cb').getBoundingClientRect().bottom - 20)) + 'px' }
const face = n => { const t = n.replace(/^Dr\.? /i, ''), h = [...n].reduce((a, c) => (a * 31 + c.codePointAt(0)) % 360, 7); return `<i class="av" style="--h:${h}" aria-hidden="true">${esc([...t][0].toUpperCase())}</i>` };
const LENS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/></svg>', DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg>';
function box() { const c = $('cb'); if (!c) return; c.classList.toggle('on', !!sel); $('home1').closest('.pn').classList.toggle('rd', !!sel);
  c.innerHTML = sel ? `<button class="cf" data-a="other" aria-label="${esc(sel)}, বদলাই">${face(sel)}<span>${esc(sel)}</span><em>বদলাই</em>${DOWN}</button>` : `<label class="cf">${LENS}<input id="nmq" type="text" inputmode="text" role="combobox" aria-expanded="false" aria-controls="nml" placeholder="নাম বাছুন বা লিখুন" aria-label="নাম বাছুন বা লিখুন" autocomplete="off" autocapitalize="words" spellcheck="false" maxlength="24" enterkeyhint="done"><button id="nx" data-a="wipe" aria-label="লেখা মুছি" hidden>×</button>${DOWN}</label><div id="nml" role="group" aria-label="নামের তালিকা" hidden></div>`;
  $('go1').querySelector('small').textContent = sel ? '১০০ লাফে ওপারের সবুজ উপত্যকা' : 'আগে নাম বাছুন'; for (const b of document.querySelectorAll('[data-need]')) b.setAttribute('aria-disabled', !sel) }
// pressed without a name: show where to choose
function need() { if (sel) return false; const c = $('cb'); pop(true); c.classList.remove('sk'); void c.offsetWidth; c.classList.add('sk'); navigator.vibrate?.(40); return true }
function names() { const q = $('nmq').value, t = tidy(q), L = find(board.list(), q), typed = !!t, hit = L.some(x => x.d === -2), sure = L.some(x => x.d < 0); const ok = plain(t).replace(/ /g, '').length > 1 && !hit; $('nx').hidden = !q;
  $('nml').innerHTML = (typed && L.length && !sure ? '<p>আপনি কি এদের কেউ?</p>' : typed && !L.length ? '<p>এই নাম তালিকায় নেই।</p>' : '') + L.map(({ n }) => `<div class="nr"><button data-a="pick" data-v="${esc(n)}">${face(n)}<span>${esc(n)}</span></button>${board.mine(n) ? `<button class="x" data-a="rm" data-v="${esc(n)}" aria-label="${esc(n)} বাদ দিই">×</button>` : ''}</div>`).join('') + (ok ? `<div class="nr"><button class="nw" data-a="pick" data-v="${esc(t)}"><i class="av" aria-hidden="true">+</i><span>‘${esc(t)}’ নতুন নাম যোগ করি</span></button></div>` : typed ? '' : '<p>নাম না পেলে উপরে লিখুন, যোগ করা যাবে।</p>'); $('nml').scrollTop = 0 }
// a press on the list must not close the keyboard first, or the list moves away under the finger
$('ui').addEventListener('mousedown', e => { if (e.target.closest('#nml,#nx')) e.preventDefault() });
$('ui').addEventListener('focusin', e => { if (e.target.id === 'nmq') pop(true) });
$('ui').addEventListener('click', e => { if ($('nmq') && e.target.closest('label.cf') && !e.target.closest('#nx')) pop(true) });
addEventListener('pointerdown', e => { if ($('nml') && !$('nml').hidden && !e.target.closest('#cb')) { pop(false); $('nmq').blur() } });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('nmq')) { pop(false); $('nmq').blur() } });
$('ui').addEventListener('input', e => { if (e.target.id === 'nmq') pop(true) }); $('ui').addEventListener('keydown', e => { if (e.target.id === 'nmq' && e.key === 'Enter' && !e.isComposing && e.target.value.trim()) { e.preventDefault(); $('nml').querySelector('[data-a=pick]')?.click() } });
let tall = 0, wide = 0; const fit = () => { const h = visualViewport?.height || innerHeight, e = document.documentElement; if (wide !== innerWidth) { wide = innerWidth; tall = 0 } tall = Math.max(tall, h); e.style.setProperty('--vh', h + 'px'); e.classList.toggle('kb', h < tall - 120); roomy() }; fit(); (window.visualViewport || window).addEventListener('resize', fit);

/* ---- everyone's count ---- */
let bt = 0;
function rank() { g.st = 'start'; $('hud').hidden = true; ui(`<button class="tp" data-a="home">← ফিরি</button><h2>লিডারবোর্ড</h2><p id="bh"></p><div id="bl" aria-live="polite"></div>`, 'who'); if (board.shared) asking(); else rows(); clearInterval(bt); const go = async () => { if (!$('bl')) return clearInterval(bt); if (document.hidden) return; const r = await board.sync(true); if ($('bl')) rows(r === false) }; go(); if (board.shared) bt = setInterval(go, 15000) }
// the sheet is asked every time the board is opened; nothing is shown before it has answered
function asking() { $('bh').textContent = 'শিট থেকে হিসাব আনছি…'; $('bl').innerHTML = '<div class="br wt"></div>'.repeat(4) }
function rows(bad) { const R = board.rows(), sum = R.reduce((a, x) => a + x[1], 0); let p = 0, pv = -1; $('bh').innerHTML = `সবাই মিলে <b>${bn(sum)}</b> বার আস্তাগফিরুল্লাহ<small>${board.shared ? bad ? navigator.onLine === false ? 'নেট নেই, শেষবারের হিসাবটা দেখাচ্ছি' : 'সবার হিসাব এখন আনা যাচ্ছে না, এই ফোনেরটা দেখাচ্ছি' : `শিট থেকে, সব ফোন মিলিয়ে, ${new Date().toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' })}` : 'এই ফোনে যারা খেলেছে'}</small>`;
  $('bl').innerHTML = R.map(([n, t], i) => { if (t !== pv) { p = i + 1; pv = t } return `<div class="br${n.toLowerCase() === board.me.toLowerCase() ? ' me' : ''}"><i>${t ? bn(p) : '–'}</i><span>${esc(n)}</span><b>${bn(t)}</b></div>` }).join('') || '<p>এখনো কেউ খেলেননি। প্রথম নামটা আপনার হোক।</p>'; if (board.shared) $('bl').insertAdjacentHTML('beforeend', '<button class="b o" data-a="again">আবার আনি</button>') }
function home() { if (Q.has('rank')) { Q.delete('rank'); history.replaceState(null, '', location.pathname + (Q.size ? '?' + Q : '')) } sel = ''; g.st = 'start'; $('hud').hidden = true; mic.close(); sound.place(.5, 0); board.sync();
  ui(`<nav><a class="tp" href="../">← সাইটে ফিরি</a><button class="tp" data-a="rank">লিডারবোর্ড</button></nav><h1 id="home1">কে খেলছেন?</h1><p class="ld">মুখে বলি ‘আস্তাগফিরুল্লাহ’, প্রতিবার একটা লাফ। থামলে পাথর ভাঙে।</p><div id="cb"></div>
<button class="b" id="go1" data-need data-a="go" data-n="100">খেলা শুরু<small></small></button><div class="two"><button class="b o" data-need data-a="go" data-n="33">ছোটদের<small>৩৩ লাফ, ধীরে</small></button><button class="b o" data-need data-a="tap">মাইক ছাড়া<small>বলি আর চাপ দিই, গোনা হয়</small></button></div>
<button class="b o" id="inst" data-a="inst" ${ask || (ios && !app) ? '' : 'hidden'}>অ্যাপ হিসেবে রাখি</button><p class="src">আওয়াজ ফোনেই থাকে, কোথাও যায় না।${board.shared ? ' লিডারবোর্ডে যায় শুধু নাম আর সংখ্যা।' : ''}<br>নবীজি ﷺ বলেছেন, তিনি দিনে ১০০ বার আল্লাহর কাছে ক্ষমা চাইতেন। সহীহ মুসলিম ২৭০২ [মান: সহীহ]</p>`, 'hm'); box() }

async function openMic() { sound.start(); try { await Promise.all([sound.resume(), net(), mic.open()]); g.mic = true; return true } catch (e) { g.mic = false; refused(); return false } }
function refused() { mic.close(); g.st = 'start'; $('hud').hidden = true; ui(`<h2>মাইক খোলা গেল না</h2><p>ফোনের বা ব্রাউজারের সেটিংসে এই সাইটের জন্য মাইক চালু করে আবার চেষ্টা করুন। চাইলে মুখে বলে পর্দায় চাপ দিয়েও খেলা যায়।</p><button class="b" data-a="retry">আবার চেষ্টা করি</button><button class="b o" data-a="tap">চাপ দিয়ে খেলি<small>প্রতিবার বলে একবার চাপ</small></button>`) }

/* ---- again and again something comes at the player; every Astaghfirullah throws it back a little ---- */
// gap: [rocks that go]. Two or three sayings gather into one long leap over them
const SCARY = ['break', 'hammer', 'wave', 'break2', 'hammer2', 'wall'], GAP = { break: 1, hammer: 1, break2: 2, hammer2: 2 }, ob = { next: 0, on: false, t: 0, open: 0, i: 0, soft: 1, hp: 0, near: 0, beat: 0 };
const WORD = { break: 'সামনের পাথর ভেঙে গেল', break2: 'সামনের ২টা পাথর ভেঙে গেল', hammer: 'হাতুড়ি নামছে', hammer2: 'বিশাল হাতুড়ি নামছে', wall: 'আগুন এগিয়ে আসছে', wave: 'লাভার ঢেউ উঠছে', rain: 'আগুনের বৃষ্টি নামছে', cliff: 'পাহাড় ধসে পড়ছে' };
const pulse = k => $('pulse').animate?.([{ opacity: .35 + .6 * k }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
const plan = at => { ob.next = at + 7 + Math.floor(Math.random() * 4) };
function scare() { ob.on = true; ob.t = 0; ob.open = 0; ob.near = 0; ob.beat = 0; ob.owed = 0; ob.rush = ob.i % 3 === 2; ob.hp = (N <= 33 ? 2 : 3) + (ob.rush ? 2 : 0); const k = ob.k = (TEST && Q.get('ob')) || SCARY[ob.i++ % SCARY.length]; ob.gap = GAP[k] || 0;
  if (ob.gap) { ob.rush = false; ob.hp = ob.need = ob.gap + 1; world.smash(k.replace('2', ''), ob.gap); if (k[0] === 'h') setTimeout(() => sound.whoosh(), 820); navigator.vibrate?.([40, 60, 40]); $('fear').textContent = `${WORD[k]}! ${bn(ob.hp)} বার টানা বলে বড় লাফ`; $('hud').classList.add('ob'); $('m').className = ''; while (g.q > 0 && ob.hp > 0) { g.q--; charge() } return }
  world.scare(k, ob.soft); sound.dread(k); navigator.vibrate?.([40, 60, 40]); $('fear').textContent = WORD[k] + (ob.rush ? '! থামবেন না, দ্রুত বলুন' : '! বলতে থাকুন'); $('hud').classList.add('ob'); $('m').className = '' }
// loud or quick counts for more, but a slow and quiet one is always enough to move on
function charge() { ob.hp--; ob.at = performance.now(); const k = 1 - ob.hp / ob.need; world.charge(k); sound.charge(k); pulseGold(); navigator.vibrate?.(25); if (ob.hp > 0) note(`শক্তি জমছে! আরও ${bn(ob.hp)} বার`, 'ok'); else note('বড় লাফ!', 'ok big') }
function repel() { if (ob.gap) return charge(); const w = performance.now(), strong = mic.lvl > .55 || w - (ob.at || 0) < 1300; ob.at = w; ob.hp -= strong ? 1.5 : 1; ob.near = Math.max(0, ob.near - (ob.rush ? .22 : .5)); world.repel(); sound.repel(ob.near); navigator.vibrate?.(30);
  // what was said against the fire is not lost: one step for each, taken at a run once the way is open
  ob.owed++; if (ob.hp <= 0) { g.q = Math.min(N - g.n, g.q + ob.owed); note(`পথ খুলে গেছে! ${bn(ob.owed)} ধাপ এগিয়ে`, 'ok big') } else note(`পিছু হটছে! আরও ${bn(Math.ceil(ob.hp))} বার`, 'ok') }
function unscare(quiet) { ob.open = 0; ob.due = 0; if (!ob.on) return; ob.on = false; world.clear(); sound.calm(); if (!quiet) sound.sink(); $('hud').classList.remove('ob') }

const act = {
  rank, again() { rank() }, pick(b) { board.pick(b.dataset.v); total = board.total; sel = board.me; $('nmq')?.blur(); box(); $('go1').focus({ preventScroll: true }) }, other() { sel = ''; box(); pop(true) }, wipe() { $('nmq').value = ''; names(); $('nmq').focus() }, rm(b) { board.drop(b.dataset.v); names() },
  async go(b) { if (need()) return; N = CUT || +b.dataset.n; ui('<h2>মাইক চালু হচ্ছে…</h2><p>ফোন অনুমতি চাইলে Allow চাপুন।</p>'); if (await openMic()) play(0, true) },
  async retry() { if (await openMic()) play(0, true) },
  async inst() { if (ask) { const a = ask; ask = null; a.prompt(); await a.userChoice.catch(() => { }); $('inst') && ($('inst').hidden = true) } else ui(`<h2>আইফোনে অ্যাপ হিসেবে রাখা</h2><p>১. সাফারির নিচে <b>শেয়ার</b> বোতামে চাপ দিন (চারকোনা ঘর, উপরে তীর)।</p><p>২. <b>Add to Home Screen</b> বেছে নিন।</p><p>৩. উপরে ডানে <b>Add</b> চাপুন।</p><button class="b" data-a="home">বুঝেছি</button>`) },
  tap() { if ($('home1') && need()) return; sound.start(); mic.close(); g.mic = false; play(0, true) },
  async on() { sound.start(); await sound.resume(); if (g.mic) { try { await mic.open() } catch (e) { return refused() } } ui(''); awake(true); g.paused = false; g.ear?.reset(); g.t0 = 0; invite() },
  toRank() { act.home(); rank() },
  home() { awake(false); unscare(true); g.paused = false; world.set(0); $('veil').style.opacity = 0; $('glow').style.opacity = 0; home() },
  back() { ui(''); plan(g.n + 2); $('veil').style.opacity = 0; $('glow').style.opacity = 0; g.st = 'mend'; g.grow = 0; g.q = 0; world.mend(g.n); hud(); $('hud').hidden = false; sound.place(.55, 0); g.ear?.reset(); note(`${bn(BACK)} বার বলি, পাথর জোড়া লাগবে`, '') ; clearTimeout(note.t); note.t = setTimeout(() => $('m').className = '', 4500) } };

/* ---- what listens: the same for everyone, nothing to teach first ---- */
const net = () => ready() ? Promise.resolve() : fetch('net.bin').then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer() }).then(load);
net().catch(() => { }); try { localStorage.removeItem('kh:voice') } catch (e) { }

/* ---- the run ---- */
function play(at, fresh) { if (fresh) { g.said = 0; g.n = 0; g.str = 0; world.N = N } awake(true); ui(''); $('veil').style.opacity = 0; $('glow').style.opacity = 0; g.st = 'play'; g.q = 0; g.wait = 0; g.hold = 0; g.lost = 0; g.grow = 0; sound.soft = g.mic; unscare(true); if (fresh) { plan(Math.min(0, N > 40 ? 0 : -2)) } world.set(at); $('hud').hidden = false; $('hud').style.opacity = 1; hud(); sound.place(.95, 0);
  if (g.mic) { g.ear = new Ear({ hit: p => said(p), other: p => other(p) }); mic.sink = g.ear } invite() }
// the first word opens the way: until it is said the rock stays whole
function invite() { if (g.st === 'play' && !g.n && !g.said && !g.q) { clearTimeout(note.t); $('m').textContent = g.mic ? 'বলুন: আস্তাগফিরুল্লাহ' : 'মুখে বলে পর্দায় চাপ দিন'; $('m').className = 'on ask' } }
function said(p) { if (g.paused || !['play', 'mend', 'return'].includes(g.st)) return; g.said++; total++; board.add(); if (p) { g.lost = 0; note(`মিল ${bn(p)}%`, 'ok'); g.last = p }
  if (g.st === 'return') return hud();
  if (g.st === 'mend') { if (g.grow < BACK) { g.grow++; world.grow(g.grow / BACK); sound.knit(g.grow / BACK); if (g.grow === BACK) { g.st = 'return'; $('m').className = ''; setTimeout(() => { sound.push(); world.back() }, 800) } } }
  else if (ob.on && ob.hp > 0) { g.wait = 0; repel() } else if (g.n + g.q < N) { g.q++; g.wait = 0; if (p) streak() } hud() }
// quick ones in a row are praised; one saying is always one step, never more
function streak() { const w = performance.now(); g.str = w - (g.sat || 0) < 2400 ? (g.str || 0) + 1 : 1; g.sat = w; if (g.str < 3 || ob.on) return; note(`টানা ${bn(g.str)} বার!`, g.str % 5 ? 'ok' : 'ok big'); if (g.str % 5 === 0) pulseGold() }
const pulseGold = () => $('gold').animate?.([{ opacity: .9 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
// without the mic a press stands for one saying, as on a tasbih; nobody says it twice in a third of a second
function press() { const w = performance.now(); if (w - (g.tap || 0) < 350) return; g.tap = w; said(0) }
function other(p) { if (g.paused || !['play', 'mend'].includes(g.st)) return; g.lost++; note(g.lost > 1 ? 'একটু কাছে এসে বলুন: আস্তাগফিরুল্লাহ' : 'শুনেছি, মেলেনি। আবার বলি: আস্তাগফিরুল্লাহ', 'no') }
addEventListener('pointerdown', e => { if (!g.mic && !g.paused && !e.target.closest('button,a') && ['play', 'mend'].includes(g.st)) press() });
addEventListener('keydown', e => { if (!g.mic && !g.paused && e.code === 'Space' && !e.repeat && !e.target.closest?.('button') && ['play', 'mend'].includes(g.st)) { e.preventDefault(); press() } if (e.key === 'Escape' && !g.paused) pause() });
function landed(i) { if (g.st === 'return') { g.st = 'play'; g.wait = 0; sound.land(1); g.ear?.reset(); hud(); return } g.n = i; g.wait = 0; g.hold = 0; if (i >= N) return arrive(); if (i >= ob.next && i < N - 7 && world.S) { plan(i); ob.due = .15 } else if (i > 2 && i < N - 4 && i % 4 === 3) { sound.jolt(); world.shake(1.5); world.bit(7); $('glow').style.opacity = .9 } sound.land(.9 + Math.random() * .2); hud(); navigator.vibrate?.(18) }
function arrive() { g.st = 'end'; board.sync(); sound.duck(false); ob.soft = 1; hud(); sound.land(.5); sound.step(true); sound.place(0, 1); world.fly(); mic.sink = null; mic.close(); for (let i = 1; i < 7; i++) setTimeout(() => g.st === 'end' && sound.step(true), 300 + i * 620); setTimeout(() => { if (g.st === 'end') $('hud').style.opacity = 0 }, 9000); $('hud').style.transition = 'opacity 1.5s';
  setTimeout(() => { if (g.st !== 'end') return; $('hud').hidden = true; ui(`<p class="ar" lang="ar">أَسْتَغْفِرُ اللهَ</p><h2>আলহামদুলিল্লাহ ${esc(board.me)}, পৌঁছে গেছি</h2><div class="nums"><div><b>${bn(g.said)}</b>এই দফায় বলেছি</div><div><b>${bn(total)}</b>মোট বলেছি</div></div><button class="b" data-a="home">আবার খেলি<small>নিজে, বা পরের জন</small></button><button class="b o" data-a="toRank">লিডারবোর্ড দেখি</button><p class="src">নবীজি ﷺ বলেছেন, তিনি দিনে ১০০ বার আল্লাহর কাছে ক্ষমা চাইতেন। সহীহ মুসলিম ২৭০২ [মান: সহীহ]</p>`, 'end') }, TEST && Q.has('quick') ? 4000 : 15500) }
function drop() { unscare(true); ob.soft = Math.max(.5, ob.soft - .25);  g.st = 'falling'; g.q = 0; g.ft = 0; sound.duck(false); sound.collapse(); sound.aaa(); world.fall(); navigator.vibrate?.([60, 40, 160]); $('m').className = ''; if (g.ear) mic.sink = null }
function fallen() { g.st = 'fallen'; board.sync(); $('hud').hidden = true; if (g.ear) mic.sink = g.ear; sound.place(.3, 0);
  ui(`<h2>পাথরটা ভেঙে গেছে</h2><p>${bn(g.n)}টা লাফ হয়েছিল। তাড়া নেই, আবার ওঠা যায়।</p><div class="nums"><div><b>${bn(g.said)}</b>এই দফায় বলেছি</div><div><b>${bn(total)}</b>মোট বলেছি</div></div><button class="b" data-a="back">এই পাথরেই ফিরি<small>${bn(BACK)} বার আস্তাগফিরুল্লাহ বলে, ধীরে</small></button><button class="b o" data-a="home">শুরু থেকে আবার<small>নিজে, বা পরের জন</small></button><button class="l" data-a="home">আজ এটুকুই</button>`) }
function pause() { if (g.paused || g.st === 'end') { if (g.st === 'end') sound.pause(); return } awake(false); mic.close(); sound.pause(); board.sync(); if (!['play', 'mend', 'return', 'falling'].includes(g.st)) return; g.paused = true;
  ui(`<h2>একটু থেমে আছি</h2><p>পাথরও থেমে আছে। মাইক বন্ধ।</p><button class="b" data-a="on">চালিয়ে যাই</button><button class="b o" data-a="home">শুরুর পাতায়</button>`) }
for (const e of ['gesturestart', 'dblclick']) document.addEventListener(e, v => v.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest?.('.pn')) e.preventDefault() }, { passive: false });
$('ps').onclick = () => pause(); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else if (g.st === 'end') sound.resume() }); addEventListener('pagehide', () => mic.close());

// calm time on each rock: enough for two or three slow sayings, a little less later on
const grace = () => { const k = g.n / N, kid = N <= 33; return (kid ? 13 : 9.5) - 3 * k };
let prev = 0, crk = 0, held = 0, heard = false;
function tick(ms) { requestAnimationFrame(tick); const dt = Math.min(.05, Math.max(.001, (ms - prev) / 1000)); prev = ms; if (document.hidden || g.freeze) return; if (g.paused) { world.frame(0); return }
  mic.lvl *= .93; document.documentElement.style.setProperty('--l', (1 + mic.lvl * 1.6).toFixed(2)); const hr = g.mic && g.ear && !g.paused && g.ear.off < 12 && g.ear.run > 4; if (hr !== heard) $('hud').classList.toggle('hr', heard = hr);
  if (g.mic && ['play', 'mend'].includes(g.st)) { mic.watch(); sound.duck(g.ear.off < 30 && g.ear.run > 4) }
  if (g.st === 'play') { const S = world.S; if (ob.due > 0 && S.mode === 'idle') { ob.due -= dt; if (ob.due <= 0) { ob.due = 0; scare() } }
    if (ob.on && ob.hp > 0) { if (!mic.quiet) ob.near = Math.min(1, ob.near + dt / (N <= 33 ? 9 : 6)); if (!ob.gap) world.threat(ob.near); ob.beat -= dt; if (ob.beat < 0) { ob.beat = (ob.rush ? .8 : 1.05) - .42 * ob.near; sound.beat(ob.near); pulse(ob.near); if (ob.rush) navigator.vibrate?.([25, 90, 35]) } }
    // broken rocks: as many sayings as steps to cross, one after another; a long silence and the gathering starts again
    if (S.mode === 'idle' && ob.on && ob.gap) { ob.t += dt; if (ob.hp > 0 && ob.hp < ob.need && performance.now() - ob.at > (N <= 33 ? 6000 : 4500) && !(g.mic && (mic.quiet || g.ear.run > 8 && g.ear.off < 24))) { ob.hp = ob.need; world.charge(0); note(`থেমে গেছেন, আবার টানা ${bn(ob.need)} বার`, 'no') } if (ob.hp <= 0 && ob.t > (ob.k[0] === 'h' ? 1.45 : .85)) { const n = ob.gap + 1; unscare(true); S.crack = 0; g.wait = 0; g.at = performance.now(); sound.push(); sound.leap(); world.leap(n) } }
    else if (S.mode === 'idle' && ob.on) { ob.t += dt; if (ob.hp <= 0) ob.open += dt; if (ob.open > .02) { if (ob.open < .45) { world.clear(); ob.open = Math.max(ob.open, .03) } if (ob.open > .5) unscare() } }
    if (S.mode === 'idle' && g.q > 0 && !ob.on && !ob.due) { g.q--; S.crack = 0; sound.push(); { const w = performance.now(), gap = w - (g.at || 0); g.at = w; world.jump(g.q > 4 ? .24 : g.q > 2 ? .31 : g.q > 0 ? .4 : gap < 1300 ? .5 : .64) } }
    else if (S.mode === 'idle' && !ob.open) { const talking = g.mic && g.ear.run > 8 && g.ear.off < 24; held = talking ? held + dt : 0; if ((!talking || held > 6) && !mic.quiet && (g.n || g.said || g.grow)) g.wait += dt * (TEST && Q.get('fast') ? +Q.get('fast') : 1);
      const G = grace() * (ob.on ? 1.25 / (.5 + .5 * ob.soft) : 1), k = Math.max(0, (g.wait - G * .3) / (G * .7)); S.crack = Math.min(1, .2 + k * .8); if (k > 0) { crk -= dt * (.5 + k * 3.2); if (crk < 0) { crk = .7 + Math.random() * .7; sound.crack(k); world.shake(k * 1.1); world.bit(1 + Math.round(k * 2)) } } $('glow').style.opacity = k * .8; if (k >= 1) drop() }
    if (S.mode !== 'idle') $('glow').style.opacity = 0; const near = world.S.at / N; sound.place(.95 - .5 * Math.max(0, near - .7) / .3, Math.max(0, near - .8) * 2.5) }
  if (g.st === 'falling') { g.ft += dt; $('veil').style.opacity = Math.min(1, Math.max(0, (g.ft - .75) / .7)); $('glow').style.opacity = Math.min(1, g.ft * 1.6); if (g.ft > 2.7) fallen() }
  if (g.st !== 'fallen') world.frame(dt) }
function build() { world = makeWorld($('c'), { N, calm, landed, crash: () => sound.crash(), smashed: k => { if (k === 'hammer') sound.hammer(); else sound.crash(); navigator.vibrate?.([70, 30, 40]); $('glow').style.opacity = .9 }, fixed: TEST, pr: Math.min(3, (+store.get('px') || 0) * 1.1), tuned: v => store.set('px', v.toFixed(2)) }); world.N = N }
document.fonts?.load('40px SN'); try { build(); if (Q.has('rank')) rank(); else home(); requestAnimationFrame(tick); requestAnimationFrame(() => setTimeout(() => world.warm?.(), 60)) } catch (e) { console.error(e); ui('<h2>এই ফোনে ছবিটা আঁকা গেল না</h2><p>ব্রাউজার আপডেট করে আবার চেষ্টা করুন।</p><a class="b" href="../">সাইটে ফিরি</a>') }
if (TEST) window.__g = { g, get world() { return world }, said, mic, sound, get N() { return N } };
