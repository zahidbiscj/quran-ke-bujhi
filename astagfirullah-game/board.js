// who is playing and how often each one has said it. Kept on this phone; when the sheet's address is set (t/exam-code.txt, the same one the course uses) the totals of all phones meet there.
// Only the name and the number are sent, never a sound. ls: kh:who, kh:all {name: total}, kh:names [added here], kh:dev a random mark of this phone, kh:brd the last board seen
import { NAMES, tidy } from './names.js';
const SHEET = /^(localhost|127\.)/.test(location.hostname) ? '' : 'https://script.google.com/macros/s/AKfycbxR0cHG8xsx_NuMIUc89jeGCnQWHFfuJHwzzW0bRuoN9roYSAvRVuAuHymd_0axAoPP/exec'; // a copy run for testing must never write in the real sheet
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('kh:' + k)) ?? d } catch (e) { return d } }, set = (k, v) => { try { localStorage.setItem('kh:' + k, JSON.stringify(v)) } catch (e) { } };
const url = () => { let u = SHEET; try { u = localStorage.getItem('ex:url') || SHEET } catch (e) { } return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u) ? u : '' };
// what was counted up to 1 January 2027 was wrong (old totals fell on the first name chosen, one saying could count twice): begin again from nothing, once
if (get('v', 0) !== 2) { try { for (const k of ['all', 'brd', 'total']) localStorage.removeItem('kh:' + k) } catch (e) { } set('v', 2) }
let me = tidy(get('who', '')), all = get('all', {}), added = get('names', []).map(tidy).filter(Boolean), brd = get('brd', []), last = '', busy = null;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const fresh = () => { const s = get('all', {}); for (const n in s) all[n] = Math.max(all[n] || 0, s[n]) };
let dev = get('dev', '');
export const board = {
  get me() { return me }, get total() { return all[me] || 0 }, get shared() { return !!url() },
  // everyone to choose from: the given names, those added here, those others have added
  list() { const L = NAMES.map(x => [...x]); for (const n of [...added, ...Object.keys(all), ...brd.map(x => x[0])]) if (!L.some(x => same(x[0], n))) L.push([n]); return L },
  mine: n => added.includes(n) && !all[n] && !brd.some(x => x[0] === n),
  pick(n) { n = tidy(n); const k = this.list().find(x => same(x[0], n)); if (k) n = k[0]; else { added.push(n); set('names', added) } me = n; set('who', me); },
  drop(n) { if (!this.mine(n)) return; added = added.filter(x => x !== n); set('names', added); if (me === n) { me = ''; set('who', '') } },
  add() { fresh(); all[me] = (all[me] || 0) + 1; set('all', all) },
  rows() { fresh(); const M = new Map(brd.map(([n, t]) => [n, t])); for (const n in all) { const k = [...M.keys()].find(x => same(x, n)) ?? n; M.set(k, Math.max(M.get(k) || 0, all[n])) } if (me && ![...M.keys()].some(x => same(x, me))) M.set(me, 0); return [...M].filter(x => x[1] > 0 || same(x[0], me)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) },
  // sends this phone's totals and brings back everyone's. A total, not a difference: sent twice or late it stays right
  async sync(force) { const u = url(); if (!u) return null; if (busy) { if (!force) return busy; await busy } fresh(); const L = Object.entries(all).filter(x => x[1] > 0), key = JSON.stringify(L); if (!force && key === last) return; const ok = /^[a-z0-9]{10}$/; let d = get('dev', ''); if (!ok.test(d)) d = dev; if (!ok.test(d)) { d = Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join('') } dev = d; set('dev', d); if (get('dev', '') !== d) return false;
    return busy = (async () => { try { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: 'gm', d, L }), signal: AbortSignal.timeout?.(15000) }), j = await r.json(); if (!j.ok || !Array.isArray(j.g)) return false; brd = j.g.map(x => [tidy(x[0]), Math.max(0, +x[1] || 0)]).filter(x => x[0]); set('brd', brd); last = key; return true } catch (e) { return false } finally { busy = null } })() } };
