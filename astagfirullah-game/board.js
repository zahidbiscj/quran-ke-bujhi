// who is playing and how often each one has said it. Kept on this phone; when the sheet's address is set (t/exam-code.txt, the same one the course uses) the totals of all phones meet there.
// Only the name and the number are sent, never a sound. ls: kh:who, kh:all {name: total}, kh:names [added here], kh:dev a random mark of this phone, kh:brd the last board seen, kh:sent {name: what the sheet has already had from this phone}
import { NAMES, tidy } from './names.js';
const SHEET = /^(localhost|127\.)/.test(location.hostname) ? '' : 'https://script.google.com/macros/s/AKfycbxR0cHG8xsx_NuMIUc89jeGCnQWHFfuJHwzzW0bRuoN9roYSAvRVuAuHymd_0axAoPP/exec'; // a copy run for testing must never write in the real sheet
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('kh:' + k)) ?? d } catch (e) { return d } }, set = (k, v) => { try { localStorage.setItem('kh:' + k, JSON.stringify(v)); return true } catch (e) { return false } };
const url = () => { let u = SHEET; try { u = localStorage.getItem('ex:url') || SHEET } catch (e) { } return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u) ? u : '' };
// begin again from nothing, once: the counts up to 2 January 2027 were trials. A new mark too, so the old rows of the sheet are left alone
if (!(get('v', 0) >= 3)) { try { for (const k of ['all', 'brd', 'total', 'sent', 'dev']) localStorage.removeItem('kh:' + k) } catch (e) { } set('v', 3) }
// a phone still running an old copy of the game keeps sending its old totals. So this copy adds an unseen mark (U+034F) to every name it sends,
// and reads only marked names: whatever an old copy writes is never shown. What was sent without the mark goes up again
const MARK = '\u034F';
if (get('v', 0) === 3) { try { for (const k of ['sent', 'brd']) localStorage.removeItem('kh:' + k) } catch (e) { } }
set('v', 4);
let me = tidy(get('who', '')), all = get('all', {}), added = get('names', []).map(tidy).filter(Boolean), brd = get('brd', []), busy = null, mem = false;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
// another open copy of the game may have counted: what is stored is right, unless it can not be stored
const fresh = () => { const s = mem ? null : get('all', null); if (s) all = s }, keep = () => { mem = !set('all', all) };
let dev = get('dev', '');
export const board = {
  get me() { return me }, get total() { return all[me] || 0 }, get shared() { return !!url() },
  // everyone to choose from: the given names, those added here, those others have added
  list() { const L = NAMES.map(x => [...x]); for (const n of [...added, ...Object.keys(all), ...brd.map(x => x[0])]) if (!L.some(x => same(x[0], n))) L.push([n]); return L },
  mine: n => added.includes(n) && !all[n] && !brd.some(x => x[0] === n),
  pick(n) { n = tidy(n); const k = this.list().find(x => same(x[0], n)); if (k) n = k[0]; else { added.push(n); set('names', added) } me = n; set('who', me); },
  drop(n) { if (!this.mine(n)) return; added = added.filter(x => x !== n); set('names', added); if (me === n) { me = ''; set('who', '') } },
  add() { fresh(); all[me] = (all[me] || 0) + 1; keep() },
  rows() { fresh(); const M = new Map(brd.map(([n, t]) => [n, t])); for (const n in all) { const k = [...M.keys()].find(x => same(x, n)) ?? n; M.set(k, Math.max(M.get(k) || 0, all[n])) } return [...M].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) },
  // the sheet is right: it is read first, and a name rubbed out there is rubbed out here as well. Then only what is new goes up,
  // as a total, not a difference: sent twice or late it stays right
  async sync(force) { const u = url(); if (!u) return null; if (busy) { if (!force) return busy; await busy } fresh(); let sent = get('sent', {}); const news = () => Object.entries(all).filter(x => x[1] > (sent[x[0]] || 0)); if (!force && !news().length) return;
    const ok = /^[a-z0-9]{10}$/; let d = get('dev', ''); if (!ok.test(d)) d = dev; if (!ok.test(d)) { d = Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join('') } dev = d; if (!set('dev', d) || get('dev', '') !== d) return false;
    const ask = async L => { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: 'gm', d, L: L.map(([n, t]) => [n + MARK, t]) }), signal: AbortSignal.timeout?.(15000) }), j = await r.json(); if (!j.ok || !Array.isArray(j.g)) throw 0; return j.g.filter(x => String(x[0]).endsWith(MARK)).map(x => [tidy(String(x[0]).slice(0, -1)), Math.max(0, +x[1] || 0)]).filter(x => x[0]) };
    return busy = (async () => { try { let G = await ask([]); fresh(); sent = get('sent', {}); let cut = false;
      for (const n in sent) if ((G.find(x => same(x[0], n))?.[1] || 0) < sent[n]) { all[n] = Math.max(0, (all[n] || 0) - sent[n]); if (!all[n]) delete all[n]; delete sent[n]; cut = true }
      if (cut) { keep(); set('sent', sent) }
      const L = news(); if (L.length) { G = await ask(L); for (const [n, t] of L) sent[n] = t; set('sent', sent) }
      brd = G; set('brd', brd); return true } catch (e) { return false } finally { busy = null } })() } };
