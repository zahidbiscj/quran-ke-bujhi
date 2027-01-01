// who is playing and how often each one has said it. Kept on this phone; when the sheet's address is set (t/exam-code.txt, the same one the course uses) the totals of all phones meet there.
// Only the name and the number are sent, never a sound. ls: kh:who, kh:all {name: total}, kh:names [added here], kh:dev a random mark of this phone, kh:brd the last board seen
import { NAMES, tidy } from './names.js';
const SHEET = '';
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('kh:' + k)) ?? d } catch (e) { return d } }, set = (k, v) => { try { localStorage.setItem('kh:' + k, JSON.stringify(v)) } catch (e) { } };
const url = () => { let u = SHEET; try { u = localStorage.getItem('ex:url') || SHEET } catch (e) { } return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u) ? u : '' };
let me = tidy(get('who', '')), all = get('all', {}), added = get('names', []).map(tidy).filter(Boolean), brd = get('brd', []), last = '', busy = null;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
export const board = {
  get me() { return me }, get total() { return all[me] || 0 }, get shared() { return !!url() },
  // everyone to choose from: the given names, those added here, those others have added
  list() { const L = NAMES.map(x => [...x]); for (const n of [...added, ...Object.keys(all), ...brd.map(x => x[0])]) if (!L.some(x => same(x[0], n))) L.push([n]); return L },
  mine: n => added.includes(n) && !all[n] && !brd.some(x => x[0] === n),
  pick(n) { n = tidy(n); const k = this.list().find(x => same(x[0], n)); if (k) n = k[0]; else { added.push(n); set('names', added) } me = n; set('who', me);
    // what was counted before there were names belongs to the first one chosen
    let old = 0; try { old = +localStorage.getItem('kh:total') || 0; localStorage.removeItem('kh:total') } catch (e) { } if (old) { all[me] = (all[me] || 0) + old; set('all', all) } },
  drop(n) { if (!this.mine(n)) return; added = added.filter(x => x !== n); set('names', added); if (me === n) { me = ''; set('who', '') } },
  add() { all[me] = (all[me] || 0) + 1; set('all', all) },
  rows() { const M = new Map(brd.map(([n, t]) => [n, t])); for (const n in all) M.set(n, Math.max(M.get(n) || 0, all[n])); if (me && !M.has(me)) M.set(me, 0); return [...M].filter(x => x[1] > 0 || x[0] === me).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)) },
  // sends this phone's totals and brings back everyone's. A total, not a difference: sent twice or late it stays right
  async sync(force) { const u = url(); if (!u || busy) return busy; const L = Object.entries(all).filter(x => x[1] > 0), key = JSON.stringify(L); if (!force && key === last) return; let d = get('dev', ''); if (!/^[a-z0-9]{10}$/.test(d)) { d = Array.from(crypto.getRandomValues(new Uint8Array(10)), x => (x % 36).toString(36)).join(''); set('dev', d) }
    return busy = (async () => { try { const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: 'gm', d, L }), signal: AbortSignal.timeout?.(15000) }), j = await r.json(); if (!j.ok || !Array.isArray(j.g)) return false; brd = j.g.map(x => [tidy(x[0]), Math.max(0, +x[1] || 0)]).filter(x => x[0]); set('brd', brd); last = key; return true } catch (e) { return false } finally { busy = null } })() } };
