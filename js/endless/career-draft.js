// スカウト20年記：ドラフト当日。12球団の1位入札と抽選、2〜5位のウェーバー、育成の1枠。横取りされたときの緊急の推薦
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js'), PLUS = () => root.CareerPlus || require('./career-plus.js'), EYE = () => root.CareerEye || require('./career-eye.js'), SEA = () => root.CareerSea || require('./career-sea.js');
  const ROUNDS = 5, CROWD = 1.25; // CROWD：1位で、ほかの球団とぶつかるのを避ける強さ（1球団あたり）
  // その球団から見た候補の値打ち（一軍の主力になる見込み）。球団ごとの見立ての違いは、年・球団・選手で決まる
  function hash(...a) { let h = 2166136261; for (const v of a) { h ^= v; h = Math.imul(h, 16777619); h ^= h >>> 13; } return ((h >>> 0) % 10007) / 10007; }
  function value(S, team, c) {
    if (c.f) return c.val + hash(S.year, team.length * 7 + team.charCodeAt(0), c.id) * 2; const top = C.topOf(c), now = C.nowOf(c), v = c.cat === 'hs' ? top * 0.9 + now * 0.1 - 1.6 : c.cat === 'univ' ? top * 0.7 + now * 0.3 - 0.8 : c.cat === 'corp' ? now * 0.8 + top * 0.2 : top * 0.75 + now * 0.25 - 4.5;
    const h = c.heart, mine = C.love(S, c) ? -7 : 0; return v + c.fame * 0.045 + (hash(S.year * 31 + 7, team.charCodeAt(0) * 3 + team.length, c.id * 5) - 0.5) * 7 + (h.k === 'team' ? (h.team === team ? 1.5 : -2) : 0) + mine + PLUS().pull(S, team, c);
  }
  const free = S => [...S.C.filter(c => !c.out), ...S.F].filter(c => !(S.draft && S.draft.taken[c.id])), best = (S, team, L, w = 0.9, crowd = null) => { const V = L.map(c => [c, value(S, team, c) - (crowd && crowd[c.id] ? crowd[c.id] * CROWD + (crowd[c.id] > 6 ? 30 : 0) : 0) + (crowd && S.vow && S.vow.id === c.id ? S.vow.L[team] || 0 : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 6), m = V[0][1]; return C.weigh(S, V, x => Math.exp((x[1] - m) / w))[0]; };
  // 世間の順番：12球団の見立ての平均で、全候補の何番目か（0が先頭）。会議と、残っている見込みに使う
  function market(S) { const L = [...S.C.filter(c => !c.out), ...S.F].map(c => [c.id, D.TEAMS.reduce((s, t) => s + (t.name === S.team ? 0 : value(S, t.name, c)), 0) / 11]).sort((a, b) => b[1] - a[1]), m = {}; L.forEach(([id], i) => { m[id] = i; }); return m; }
  // その順位（0＝1位）まで残っている見込み。自分の番が巡の真ん中だとしたとき
  const remain = (rank, slot) => (slot === 0 ? 1 : clamp01(1 / (1 + Math.exp(-(rank + 3 - (slot === 5 ? 62 : slot * 12 + 2.5)) / 5)))), clamp01 = v => Math.max(0.02, Math.min(0.98, v));
  // 1位で指名したら、何球団が競合しそうか（n：自分を含む平均）、単独になる割合（solo）、くじも含めて取れる見込み（p）。下の bids と同じ決め方を、写しの上で回して数える
  // ・ゲームの乱数は動かさない（見ただけで、あとの展開が変わらないように）。宿敵の動きのような、まだ見えていないことは入らない
  function rivals(S, id, N = 300) {
    const s = { ...S, rng: (S.year * 7919 + id * 104729 + 31) | 0, draft: { r: 1, taken: {}, left: [] } }, T = D.TEAMS.map(t => t.name).filter(t => t !== S.team), L = free(s).filter(c => !c.f), top = {}, V = {};
    T.forEach(t => { const lure = SEA().first(s, t, 0) || PLUS().first(s, t, 0), k = S.leak && S.leak[t], c = k ? C.byId(S, k) : null, add = S.vow && S.vow.L[t] || 0; top[t] = { lure, leak: c && !c.out && !(S.vow && S.vow.id === k && add < 0) ? k : 0 }; V[t] = L.map(x => [x.id, value(s, t, x) + (add && x.id === S.vow.id ? add : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 18); });
    let n = 0, p = 0, solo = 0; for (let i = 0; i < N; i++) {
      const crowd = {}; C.shuffle(s, T).forEach(t => { const q = top[t]; let x = q.lure || (q.leak && C.rnd(s) < 0.85 ? q.leak : 0); if (!x) { const W = V[t].map(v => [v[0], v[1] - (crowd[v[0]] ? crowd[v[0]] * CROWD + (crowd[v[0]] > 6 ? 30 : 0) : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 6), m = W[0][1]; x = C.weigh(s, W, v => Math.exp((v[1] - m) / 1.1))[0]; } crowd[x] = (crowd[x] || 0) + 1; });
      const k = 1 + (crowd[id] || 0); n += k; p += 1 / k; if (k === 1) solo++;
    }
    return { n: n / N, p: p / N, solo: solo / N };
  }
  // 1位指名の公言。ほかの球団ごとに、避ける（-）か、目を付ける（+）かを決めておく
  const VOW = { dodge: 0.45, notice: 0.12 };
  function vow(S, id) { const c = C.byId(S, id), L = {}; D.TEAMS.forEach(t => { if (t.name === S.team) return; if (C.rnd(S) < VOW.dodge) L[t.name] = -9; else if (c.fame < 45 && C.rnd(S) < VOW.notice) L[t.name] = 9; }); S.vow = { id, L }; C.warm(S, c, 10); C.count(S, 'vow'); return S.vow; }
  // 会食で聞ける、その球団の1位候補
  function wish(S, team) { const L = S.C.filter(c => !c.out && c.seen && c.sea !== 2); return L.length ? L.map(c => [c, value(S, team, c)]).sort((a, b) => b[1] - a[1])[0][0] : null; }

  function start(S) { C.nameAll(S); S.phase = 'draft'; S.draft = { order: C.shuffle(S, D.TEAMS.map(t => t.name)), r: 1, taken: {}, log: [], left: null, lap: 0, lost: 0, lots: 0, mine: [], steal: [], at: 0 }; S.draft.left = S.draft.order.slice(); PLUS().aim(S); return S.draft; }
  function mark(S, team, c, r, by) { const d = S.draft; d.taken[c.id] = team; d.log.push({ r, team, id: c.id, by: by || null }); }
  // 1巡目の1回ぶん。myId：自分の球団が入札する選手（もう決まっていれば null）
  function bids(S, myId) {
    const d = S.draft, L = free(S), out = [], lap = d.lap++, crowd = {}; d.left.forEach(t => { const lure = SEA().first(S, t, lap) || PLUS().first(S, t, lap), c = t === S.team ? C.byId(S, myId) : lure ? C.byId(S, lure) : (S.leak && S.leak[t] && lap === 0 && !d.taken[S.leak[t]] && !C.byId(S, S.leak[t]).out && !(S.vow && S.vow.id === S.leak[t] && S.vow.L[t] < 0) && C.rnd(S) < 0.85) ? C.byId(S, S.leak[t]) : best(S, t, L.filter(x => !x.f), lap ? 1.4 : 1.1, crowd); if (t !== S.team) crowd[c.id] = (crowd[c.id] || 0) + 1; out.push({ team: t, id: c.id }); });
    const by = {}; out.forEach(b => (by[b.id] = by[b.id] || []).push(b.team)); const lots = [], left = []; Object.entries(by).forEach(([id, ts]) => { const c = C.byId(S, +id), win = ts.length > 1 ? C.pick(S, ts) : ts[0]; if (ts.length > 1) lots.push({ id: +id, teams: ts, win }); mark(S, win, c, 1); ts.forEach(t => { if (t !== win) left.push(t); }); if (ts.includes(S.team)) { if (win !== S.team) d.lost++; else d.solo = ts.length === 1 && !lap ? 1 : 0; d.lots += ts.length > 1 ? 1 : 0; if (win === S.team && ts.length > 1) d.wonLot = ts.length; } });
    d.left = left; return { lap, bids: out, lots, lost: left.includes(S.team) };
  }
  // 2巡目から：自分の番の前まで・自分の番の後
  const orderOf = (S, r) => (r % 2 ? S.draft.order : S.draft.order.slice().reverse());
  function run(S, to) { const d = S.draft, O = orderOf(S, d.r), got = []; for (; d.at < O.length; d.at++) { const t = O[d.at]; if (t === S.team) { if (to === 'me') return got; continue; } const c = best(S, t, free(S)); mark(S, t, c, d.r); got.push({ team: t, id: c.id }); } return got; }
  function next(S) { const d = S.draft; d.r++; d.at = 0; return d.r; }
  function take(S, id, by) { mark(S, S.team, C.byId(S, id), S.draft.r, by); S.draft.mine.push({ id, r: S.draft.r, by }); }
  const gone = (S, id) => S.draft.taken[id] || null;
  // 予定の選手がいなくなったときの、同僚の代わりの案
  function spare(S) { const L = free(S).filter(c => !c.f && c.sea !== 2), m = C.pick(S, D.MATES), ids = S.board.filter(Boolean).map(b => b.id); const c = L.filter(x => !ids.includes(x.id) && !(x.lv > 1)).sort((a, b) => C.mateScore(S, m, b) - C.mateScore(S, m, a))[0] || L[0] || free(S)[0]; return { id: c.id, by: m.id }; }
  // 緊急の推薦が通る割合
  function pushRate(S, id) { const c = C.byId(S, id); return C.clamp(0.34 + c.lv * 0.12 + S.rank * 0.06 + C.fits(S, c) * 0.09 + (C.love(S, c) ? 0.08 : 0) + (S.board.some(b => b && b.id === id) ? 0.2 : 0) - (c.sea === 2 ? 0.28 : 0), 0.1, 0.96) * ((S.rejected || []).includes(id) ? 0.6 : 1); } // 会議で見送られた選手は、当日も通りにくい
  function pushNow(S, id) { const ok = C.rnd(S) < pushRate(S, id); C.count(S, ok ? 'pushok' : 'pushng'); if (ok) S.push.push(id); return ok; } // S.push：当日の緊急の推薦で通した選手
  // 育成：ほかの球団は、残った選手から1人ずつ
  function ikusei(S, id, by) { const d = S.draft; d.r = 6; const got = []; d.order.forEach(t => { if (t === S.team) { if (id && !d.taken[id]) take(S, id, by); return; } const L = free(S); if (L.length && C.rnd(S) < 0.6) { const c = best(S, t, L, 3); mark(S, t, c, 6); got.push({ team: t, id: c.id }); } }); return got; }

  const slim = c => ({ id: c.id, ...(c.id0 ? { id0: c.id0 } : {}), nm: c.nm, cat: c.cat, m: c.m, pos: c.pos, hand: c.hand, pref: c.pref, dna: c.dna, now: c.now, from: c.from, reach: +c.reach.toFixed(3), gr: c.gr, age: c.age, top: c.top, low: c.low, ...(c.kin ? { kin: c.kin } : {}), ...(c.old ? { old: c.old } : {}), ...(c.hid ? { hid: 1 } : {}) });
  // 入団交渉。断る選手もいる。入った自分の担当は S.al（教え子）、却下・横取りで別の球団へ行った選手は S.other
  // ・教え子になるのは、自分が推薦した選手だけ（会議で通した選手と、当日の緊急の推薦のうち、3回見て天井まで分かっている選手。C.duty）。同僚の推薦で入った選手は、見てきた選手でも同僚の担当（mates）
  // ・how：seen は、前の版の保存に残っている「見てきた選手」。働きは査定で半分に数える
  function sign(S) {
    const d = S.draft, out = { ok: [], no: [], mates: [] }; d.mine.forEach(p => {
      const c = C.byId(S, p.id), own = C.duty(S, p); if (!own) { out.mates.push(p.id); return; } if (S.tk ? S.tk.no.includes(p.id) : C.rnd(S) < C.refuse(S, c, p.r)) { out.no.push(p.id); return; }
      const b = S.board.find(x => x && x.id === p.id) || {}, a = { ...slim(c), t0: c.t0, how: 'push', ...(S.tx && S.tx[p.id] ? { tx: S.tx[p.id] } : {}), y: S.year, r: p.r, ik: p.r === 6 ? 1 : 0, bluff: b.bluff || null, all: b.all || 0, love: C.love(S, c) ? 1 : 0, ...(c.like >= C.LIKE.love ? { glad: 1 } : {}), o0: Math.round(C.nowOf(c) * 10) / 10, ...(c.lv ? { est: EYE().guess(c), cm: EYE().comment(c) } : {}), ...(c.heart.k === 'mlb' || c.sea ? { mj: S.tk && S.tk.L.some(q => q.id === p.id && q.how === 'vow') ? 2 : 1 } : {}), ...(c.sea ? { usa: 1 } : {}), fit: C.fits(S, c), st: 'act', T: {}, tot: {}, war: 0, best: null, log: [] };
      if (c.low && (c.cat === 'ind' || p.r === 6) && C.rnd(S) < (p.r === 6 ? 0.6 : 0.4)) a.fix = { [c.low]: Math.round(C.range(S, 8, 16)) }; if (a.ik) { const used = (S.endless ? S.al.filter(x => x.st === 'act') : S.al).map(x => x.no); a.no = 101; while (used.includes(a.no) || a.no % 100 === 42) a.no = 101 + Math.floor(C.rnd(S) * 60); } S.al.push(a); out.ok.push(p.id); C.count(S, 's' + c.cat); if (p.r === 6) C.count(S, 'sik'); if (c.cat === 'hs' && c.m === 'b' && c.dna.pow >= 78) C.count(S, 'hspow'); if (c.m === 'p' && c.now.kmh >= 150) C.count(S, 'fast'); C.count(S, 'sr' + D.PREFS[c.pref].region);
    });
    SEA().settle(S); const duel = PLUS().score(S), gase = duel && duel.win && duel.win.k === 'lie' ? [[duel.win.id, 'gase']] : []; PLUS().keep(S);
    const seen = new Set(); [...gase, ...S.push.map(id => [id, 'steal']), ...(S.rejected || []).map(id => [id, 'reject']), ...d.steal.map(id => [id, 'steal']), ...(S.vow && d.taken[S.vow.id] !== S.team ? [[S.vow.id, 'steal']] : []), ...S.board.filter(b => b && b.by === 'me' && d.taken[b.id] !== S.team).map(b => [b.id, 'steal']), ...S.C.filter(c => c.lv >= 2 || c.mk || c.like >= C.LIKE.open).map(c => [c.id, 'pass'])].forEach(([id, why]) => { const t = d.taken[id], c = C.byId(S, id); if (!t || t === S.team || c.f || seen.has(id) || (c.sea === 2 && SEA().gone(S))) return; seen.add(id); S.other.push({ ...slim(c), y: S.year, r: d.log.find(x => x.id === id).r, team: t, why, lv: c.lv, t0: c.t0, st: 'act', T: {}, tot: {}, war: 0, log: [], ...(c.lv ? { est: EYE().guess(c) } : {}) }); }); S.other = S.other.filter(a => a.st === 'act' || a.fish).sort((a, b) => C.topOf(a) + (a.why === 'gase' && S.year - a.y < 5 ? 30 : 0) - C.topOf(b) - (b.why === 'gase' && S.year - b.y < 5 ? 30 : 0)).slice(-26).sort((a, b) => a.y - b.y); S.rejected = []; S.phase = 'season'; (root.CareerPress || require('./career-press.js')).day(S); return out;
  }
  root.CareerDraft = { ROUNDS, vow, rivals, value, market, remain, wish, start, bids, run, next, take, gone, spare, pushRate, pushNow, ikusei, sign, orderOf, free };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerDraft;
})(typeof window !== 'undefined' ? window : globalThis);
