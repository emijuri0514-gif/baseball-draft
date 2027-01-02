// スカウト20年記：続きの記録の検査。読み込む時に、型と範囲のおかしい所だけを直す
// ・ずっと使う所（信頼・教え子など）は、その欄だけを直す。1人ぶんが読めないときは、その1人だけを外す
// ・その年だけの所（候補・会議など）が壊れていたら、その年の初めに戻す
// ・直す前の文字は、別の名前で残しておく（最初の1つは消さない）
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js'), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const ob = v => v !== null && typeof v === 'object' && !Array.isArray(v), fin = v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e13, txt = v => typeof v === 'string' && v.length < 600, arr = Array.isArray, int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const words = s => s.split(' '), allFin = o => ob(o) && Object.values(o).every(fin);

  // ---------- 1人ぶん ----------
  // must：読めなければ、その人を外す。num／str：あれば調べて、違えば代わりの値（undefined なら欄ごと消す）
  const MUST = { id: fin, nm: v => txt(v) && !!v.trim(), m: v => v === 'b' || v === 'p', pos: txt, hand: txt, pref: v => int(v, 0, 46), dna: allFin, top: txt };
  const KIND = {
    al: { must: MUST, num: { reach: 1, age: 22, y: 1, r: 0, ik: 0, all: 0, love: 0, o0: 50, fit: 0 }, some: words('pk nw idle hid t0 debut rk vc won bloom star club end slim mg id0 glad mj usa jump'), str: { cat: 'hs', gr: '並', how: '', st: 'act' }, dict: words('T tot'), list: words('from'), opt: { now: allFin, best: v => v === null || ob(v), re: ob, men: v => fin(v) || ob(v), old: ob, kin: ob, fix: ob, tx: txt, pr: ob, tm: txt, cm: txt, pl: txt, est: allFin } },
    other: { must: MUST, num: { reach: 1, age: 22, y: 1, r: 0, lv: 0 }, some: words('pk nw idle t0 rk fish bloom club end id0 gz hid'), str: { cat: 'hs', gr: '並', st: 'act', why: 'steal' }, dict: words('T tot'), list: words('from'), opt: { now: allFin, best: v => v === null || ob(v), kin: ob, old: ob, est: allFin } },
    past: { must: { ...MUST, id: undefined, id0: fin }, num: { reach: 1, age: 18, lv: 0, like: 0, mk: 0, y: 1, at: 1 }, some: [], str: { cat: 'hs', gr: '並', how: 'miss', to: '' }, dict: [], list: words('from'), opt: {} },
    hist: { must: { y: fin }, num: { w: 0, t: 50, tr: 0, rk: 0, n: 0 }, some: words('bye s'), str: {}, dict: [], list: [], opt: {} }
  };
  function person(k, a, bad, at) {
    const K = KIND[k]; if (!ob(a)) { bad.push(at); return null; } for (const q in K.must) if (K.must[q] && !K.must[q](a[q])) { bad.push(`${at}.${q}`); return null; }
    const set = (q, v) => { bad.push(`${at}.${q}`); if (v === undefined) delete a[q]; else a[q] = v; };
    for (const q in K.num) if (!fin(a[q])) set(q, K.num[q]); K.some.forEach(q => { if (own(a, q) && !fin(a[q])) set(q); }); for (const q in K.str) if (!txt(a[q])) set(q, K.str[q]);
    K.dict.forEach(q => { if (!allFin(a[q])) set(q, ob(a[q]) ? Object.fromEntries(Object.entries(a[q]).filter(e => fin(e[1]))) : {}); }); K.list.forEach(q => { if (!arr(a[q]) || !a[q].every(txt)) set(q, arr(a[q]) ? a[q].filter(txt) : []); }); for (const q in K.opt) if (own(a, q) && !K.opt[q](a[q])) set(q);
    if (own(a, 'low') && a.low !== null && !txt(a.low)) set('low', null);
    if (k === 'al' || k === 'other') { const ok = x => ob(x) && fin(x.y) && fin(x.w); if (!arr(a.log) || !a.log.every(ok)) set('log', arr(a.log) ? a.log.filter(ok) : []); if (!fin(a.war)) set('war', Math.round(a.log.reduce((s, x) => s + x.w, 0) * 10) / 10); if (a.st === 'act' && !a.now) { bad.push(`${at}.now`); return null; } if (k === 'al' && !a.pr) a.pr = { s: 60, g: 'C', k: 'now' }; if (!own(a, 'best') && k === 'al') a.best = null; }
    return a;
  }

  // ---------- 全体 ----------
  // 返すもの：直した所の名前の並び。S そのものを書き換える。使えないほど壊れていたら null
  const YEAR = { C: v => arr(v) && v.length > 0 && v.every(c => ob(c) && fin(c.id) && txt(c.nm) && MUST.m(c.m) && own(c.dna, c.top) && txt(c.hand) && txt(c.cat) && txt(c.gr) && allFin(c.dna) && allFin(c.now) && arr(c.from) && ob(c.heart) && txt(c.pos) && txt(c.place) && words('pref age lv like open seen tip reach fame wait hd').every(q => fin(c[q]))), F: v => arr(v) && v.every(c => ob(c) && fin(c.id) && fin(c.f) && c.f > 0 && txt(c.nm) && MUST.m(c.m) && txt(c.cat) && txt(c.pos) && txt(c.hand) && fin(c.pref) && fin(c.val)), turn: v => int(v, 0, 99), act: v => int(v, 0, 99), fund: v => int(v, 0, 99), need: v => ob(v) && ['main', 'sub'].every(k => D.NEEDS.some(n => n.id === v[k])), fav: v => ob(v) && D.MATES.every(m => arr(v[m.id])), phase: v => ['brief', 'scout', 'papers', 'meeting', 'draft', 'season', 'review', 'end'].includes(v) };
  const each = (f, z) => v => v === undefined || (z && v === null) || (arr(v) && v.every(f)), pl = p => ob(p) && txt(p.nm) && MUST.m(p.m) && txt(p.pos) && allFin(p.dna) && arr(p.from) && txt(p.boast) && txt(p.eye) && own(p.dna, p.top) && words('i g fit age pay').every(q => fin(p[q])); // pl：海外の助っ人の候補
  Object.assign(YEAR, { news: v => arr(v) && v.every(fin), papered: each(fin), push: each(fin), backs: each(fin), board: v => arr(v) && (!v.length || v.length === 6) && v.every(b => ob(b) && fin(b.id) && txt(b.by)), R: v => v === null || v === undefined || (ob(v) && arr(v.L) && v.L.every(ob) && arr(v.items) && v.items.every(x => arr(x) && txt(x[0]) && fin(x[1])) && words('y W need sum after pay pay0').every(q => fin(v[q]))), sent: each(x => x !== null), nq: each(txt), staff: each(x => ob(x) && txt(x.next) && txt(x.was) && (x.kid ? fin(x.i) : D.MATES.some(m => m.id === x.id) && txt(x.k))), aidL: each(p => pl(p) && txt(p.lg), 1), aid: v => v === null || v === undefined || pl(v), report: each(ob, 1), era: v => v === null || v === undefined || (ob(v) && txt(v.k)), sg: v => v === null || v === undefined || (ob(v) && ['ok', 'no', 'mates'].every(k => v[k] === undefined || (arr(v[k]) && v[k].every(x => x !== null && x !== undefined)))), usa: v => v === null || v === undefined || (ob(v) && fin(v.id) && arr(v.L)), tk: v => v === null || v === undefined || (ob(v) && arr(v.L) && v.L.every(ob) && arr(v.no) && fin(v.i)), draft: v => v === null || v === undefined || (ob(v) && arr(v.order) && v.order.every(txt) && ob(v.taken) && arr(v.log) && arr(v.left) && arr(v.mine) && v.mine.every(ob) && arr(v.steal) && words('r at').every(q => fin(v[q]))) }); ['done', 'tx'].forEach(k => { YEAR[k] = ob; }); ['deal', 'off', 'mgrNew'].forEach(k => { YEAR[k] = v => v === null || v === undefined || typeof v === 'object'; });
  function mend(S, bad = []) {
    if (!ob(S) || !D.TEAMS.some(t => t.name === S.team)) return null;
    const set = (k, v) => { bad.push(k); if (v === undefined) delete S[k]; else S[k] = v; }, num = (k, lo, hi, z) => { if (!(fin(S[k]) && S[k] >= lo && S[k] <= hi)) set(k, z); };
    if (S.v !== 1) set('v', 1);
    ['al', 'other', 'past', 'hist'].forEach(k => { if (!arr(S[k])) set(k, []); S[k] = S[k].map((a, i) => person(k, a, bad, `${k}[${i}]`)).filter(Boolean); });
    if (!int(S.year, 1, 1e6)) set('year', S.hist.reduce((m, h) => Math.max(m, h.y), 0) + 1);
    const y = S.year, last = D.RANKS.length - 1; if (!int(S.rng, -2147483648, 4294967295)) set('rng', Math.floor(Math.random() * 2147483647)); num('trust', 0, 100, 55); if (!fin(S.pts) || S.pts < -1e6) set('pts', D.RANKS[int(S.rank, 0, last) ? S.rank : 0].at); if (!int(S.rank, 0, last)) set('rank', D.RANKS.reduce((m, r, i) => (S.pts >= r.at ? i : m), 0)); num('pay', 0, 1e12, 700);
    if (!int(S.nid, 1, 1e12)) set('nid', Math.max(1e6, ...[...S.al, ...S.other].map(a => a.id + 1))); num('eraAt', 0, y + 40, y + 2); if (own(S, 'kinAt')) num('kinAt', 0, y + 60, Math.max(15, y + 1)); if (own(S, 'aidAt')) num('aidAt', 0, y + 60, Math.max(6, y + 1)); if (own(S, 'usaAt')) num('usaAt', 0, y + 60, y + 1); if (own(S, 'base')) num('base', 0, y, 0);
    if (S.over !== null && !['clear', 'fired'].includes(S.over)) set('over', null); if (typeof S.fast !== 'boolean') set('fast', false);
    if (!arr(S.names) || !S.names.every(txt)) set('names', arr(S.names) ? S.names.filter(txt) : []);
    if (!ob(S.mates)) set('mates', {}); D.MATES.forEach(m => { if (!fin(S.mates[m.id])) { bad.push(`mates.${m.id}`); S.mates[m.id] = 1; } });
    ['pals', 'cnt', 'bad'].forEach(k => { if (k === 'bad' && S.bad === undefined) return; if (!allFin(S[k])) set(k, ob(S[k]) ? Object.fromEntries(Object.entries(S[k]).filter(e => fin(e[1]))) : {}); });
    if (own(S, 'crew') && !(ob(S.crew) && D.MATES.every(m => ob(S.crew[m.id]) && txt(S.crew[m.id].n) && fin(S.crew[m.id].y)))) set('crew'); if (own(S, 'owe') && !(ob(S.owe) && Object.values(S.owe).every(ob))) set('owe', {}); if (own(S, 'led') && !(arr(S.led) && S.led.every(ob))) set('led', arr(S.led) ? S.led.filter(ob) : []);
    if (own(S, 'mgr') && !(ob(S.mgr) && int(S.mgr.i, 0, D.MGRS.length - 1) && fin(S.mgr.y) && fin(S.mgr.end) && (S.mgr.n === undefined || txt(S.mgr.n)))) set('mgr'); if (own(S, 'kid') && !(ob(S.kid) && int(S.kid.i, 0, D.KIDS.length - 1) && fin(S.kid.exp) && fin(S.kid.y))) set('kid');
    if (own(S, 'rv') && !(ob(S.rv) && D.TEAMS.some(t => t.name === S.rv.t) && arr(S.rv.at) && ob(S.rv.mk) && ob(S.rv.sus) && (S.rv.bl === null || ob(S.rv.bl)) && words('on w l').every(k => fin(S.rv[k])))) set('rv');
    if (own(S, 'pn') && !(ob(S.pn) && fin(S.pn.g) && arr(S.pn.b) && S.pn.b.length === D.TEAMS.length && S.pn.b.every(fin) && arr(S.pn.h) && S.pn.h.every(h => ob(h) && fin(h.y) && txt(h.k) && words('t j w l d c').every(q => fin(h[q]))) && arr(S.pn.me) && (!S.pn.up || ob(S.pn.up)))) set('pn');
    words('said spk').forEach(k => { if (own(S, k) && !fin(S[k])) set(k, 0); }); words('mood sumW sumT fishY kingY endless signY raw offY autoN autoLast offed kin found saved byeY').forEach(k => { if (own(S, k) && !fin(S[k])) set(k); }); const C0 = arr(S.C) ? S.C.filter(ob) : []; ['moved', 'kinOf', 'rejected'].forEach(k => { if (own(S, k) && !arr(S[k])) set(k, []); }); if (S.rejected === undefined ? ['meeting', 'draft', 'season'].includes(S.phase) : !arr(S.rejected) || !S.rejected.every(i => C0.some(c => c.id === i))) set('rejected', []);
    const nums = v => arr(v) && v.every(fin), MAG = g => ob(g) && fin(g.y) && nums(g.L) && g.L.length > 0 && ob(g.m) && Object.values(g.m).every(nums) && g.L.every(i => own(g.m, i)) && allFin(g.T) && (g.A === undefined || (ob(g.A) && D.TEAMS.every(t => t.name === S.team || nums(g.A[t.name])))); ['mag', 'mid'].forEach(k => { if (own(S, k) && S[k] !== null && !MAG(S[k])) set(k); }); if (S.mag && S.mag.y === S.year && arr(S.board) && S.board.some(b => ob(b) && b.by !== 'me' && !own(S.mag.m, b.id) && C0.some(c => c.id === b.id && !c.f))) set('mag'); // 雑誌は、なければ作り直される
    if (own(S, 'fm') && !allFin(S.fm)) set('fm', ob(S.fm) ? Object.fromEntries(Object.entries(S.fm).filter(e => fin(e[1]))) : {}); if (own(S, 'gd') && !ob(S.gd)) set('gd'); if (own(S, 'moved') && !S.moved.every(ob)) set('moved', S.moved.filter(ob)); ['nogo', 'men', 'press'].forEach(k => { if (own(S, k) && S[k] !== null && !ob(S[k])) set(k); }); ['name2', 'menWas', 'run'].forEach(k => { if (own(S, k) && !txt(S[k])) set(k); });
    return bad;
  }
  const EMPTY = { done: '{}', tx: '{}', turn: '0', act: '0', fund: '0', phase: '"end"', deal: 'null', draft: 'null', report: 'null', era: 'null', mgrNew: 'null' }; ['C', 'F', 'news', 'papered', 'push', 'board', 'sent', 'staff', 'backs'].forEach(k => { EMPTY[k] = '[]'; });
  // その年だけの所が読めるか（読めなければ、その名前を返す）
  const broken = S => Object.keys(YEAR).filter(k => { try { return !YEAR[k](S[k]); } catch (e) { return true; } });
  // その年の初めに戻す。査定まで終わっていれば、次の年へ進む
  function redo(S) {
    if (S.hist.some(h => h.y === S.year)) { if (S.over) return false; } else { const keep = a => a.y !== S.year; S.al = S.al.filter(keep); S.other = S.other.filter(keep); S.past = S.past.filter(keep); S.year--; S.over = null; }
    S.R = null; ['need', 'fav', 'staff', 'usa', 'off', 'aid', 'aidL', 'tk', 'backs', 'nq'].forEach(k => { delete S[k]; }); S.C = []; S.F = []; S.push = []; C.nextYear(S); return true;
  }
  // 読み込んだ記録を調べて直す。返すもの：{ o 使える記録（無ければ null）, bad 直した所 }
  function check(o) {
    const bad = []; if (!ob(o)) return { o: null, bad: ['全体'] }; if (!mend(o.S, bad)) return { o: null, bad: ['S'] }; if (!txt(o.view)) { bad.push('view'); o.view = ''; } if (!ob(o.arg)) { if (o.arg !== undefined) bad.push('arg'); o.arg = {}; }
    const S = o.S, B = broken(S); if (B.length) { bad.push(...B); if (!S.over) o.again = 1; else B.forEach(k => { if (EMPTY[k] === undefined) delete S[k]; else S[k] = JSON.parse(EMPTY[k]); }); } return { o, bad }; // 終わった記録は、もう使わない所なので空にしておく
  }
  // 直す前の文字を残す
  function keep(key, raw) { try { const b = key + '.broken', was = localStorage.getItem(b); if (was !== raw) localStorage.setItem(was === null ? b : b + '2', raw); } catch (e) { /* 置けなければ、あきらめる */ } }
  // カードの棚・図鑑・残した選手：読めない1件だけを外し、外す前の文字を控えておく
  const num = Number.isFinite, str = v => typeof v === 'string', ITEM = {
    card: x => ob(x) && str(x.k) && str(x.nm) && /^[bp]$/.test(x.m) && str(x.pos) && str(x.tm) && ['SR', 'SSR', 'UR'].includes(x.rar) && num(x.n) && num(x.fc) && num(x.y) && !!D.PREFS[x.pf] && arr(x.dna) && str(x.cat),
    dex: x => ob(x) && str(x.k) && str(x.t) && num(x.y) && num(x.n) && num(x.w),
    kept: x => ob(x) && str(x.sid) && x.sid && str(x.name) && x.name && ob(x.stats) && allFin(x.stats)
  };
  const only = (kind, key, L) => { const R = L.filter(x => ITEM[kind](Array.isArray(L[0]) && Array.isArray(x) ? x[1] : x)); if (R.length !== L.length) { const raw = (() => { try { return localStorage.getItem(key); } catch (e) { return null; } })(); if (raw) keep(key, raw); } return R; };
  root.CareerMend = { mend, broken, redo, check, keep, only };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerMend;
})(typeof window !== 'undefined' ? window : globalThis);
