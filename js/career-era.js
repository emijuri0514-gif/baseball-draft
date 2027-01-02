// スカウト20年記：年ごとの変化（世代・監督の交代）、部下の派遣、教え子の恩返しと転身、20年のまとめ（退団の理由・歴代ベストナイン）
// ・乱数は js/career-core.js の rnd（S.rng）から引く。ここで作る値も、すべて S に入れて保存できる形にする
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js'), EN = () => root.CareerEndless || require('./career-endless.js');

  // ---------- 現場の監督 ----------
  // 永年契約では、引退した教え子が監督になることがある（S.mgr.al。名字だけ替えて、野球の型は6つのどれか）
  const mgrOf = S => (S.mgr.al ? { ...D.MGRS[S.mgr.i], n: S.mgr.n } : D.MGRS[S.mgr.i]);
  // その候補が監督の野球に合うか（1・0・-1）。能力の好みは、1回でも見た選手だけに当てはめる
  const taste = (S, c) => { const m = mgrOf(S); if (m.tool && !c.lv) return 0; return m.like(c) ? 1 : m.dis(c) ? -1 : 0; };
  const newMgr = (S, i) => { S.mgr = { i, y: S.year, end: S.year + 4 + Math.floor(C.rnd(S) * 3) }; };
  // 年の初め：任期が来たら、違う野球の監督に替わる
  function change(S) { S.mgrNew = null; if (S.year < S.mgr.end) return; const was = S.mgr.i, old = mgrOf(S).n; if (S.endless && EN().manager(S)) { S.mgrNew = { was, n: old, al: S.mgr.al }; return; } const i = C.pick(S, D.MGRS.map((_, k) => k).filter(k => k !== was)); newMgr(S, i); S.mgrNew = S.endless ? { was, n: old } : { was }; }

  // ---------- 世代 ----------
  // 3〜4年に一度、黄金世代か、ある守備位置の不作の年。監督が替わった年とは重ねない
  function generation(S, make) {
    S.era = null; if (S.year < S.eraAt || S.mgrNew) return; S.eraAt = S.year + 3 + Math.floor(C.rnd(S) * 2); if (C.rnd(S) < 0.5) {
      // 黄金世代：高校生3人と大学生2人が、OB・MLB組の天井を持つ
      const L = [...C.shuffle(S, S.C.filter(c => c.cat === 'hs')).slice(0, 3), ...C.shuffle(S, S.C.filter(c => c.cat === 'univ')).slice(0, 2)]; L.forEach(c => { const n = make(S, c.cat, c.id, { elite: 1 }); n.reach = Math.max(n.reach, 0.93); n.fame = C.clamp(Math.max(n.fame, 50) + 14, 0, 100); swap(S, c, n); }); S.era = { k: 'gold', n: L.length };
    } else {
      // 不作：その守備位置の候補は天井が低い。独立リーグと、名前の出ていない高校生にだけ、当たりが1人ずついる
      const g = C.pick(S, D.THIN); S.C.filter(c => g.f(c)).forEach(c => { if (c.cat !== 'ind') swap(S, c, make(S, c.cat, c.id, { weak: c })); }); ['ind', 'hs'].forEach(cat => { const c = C.pick(S, S.C.filter(x => x.cat === cat && !g.f(x))), n = make(S, cat, c.id, { gem: g.f }); n.fame = Math.min(n.fame, 18); n.reach = Math.max(n.reach, 0.95); swap(S, c, n); }); S.era = { k: 'thin', g: g.id };
    }
  }
  const swap = (S, a, b) => { S.C[S.C.indexOf(a)] = b; }, thinOf = S => (S.era && S.era.k === 'thin' ? D.THIN.find(g => g.id === S.era.g) : null);

  // ---------- 部下の派遣 ----------
  // 主任で1人、チーフ補佐からは2人。編成部に入った元教え子がいれば、もう1人。どれも、自分の行動の回数は使わない
  function team(S) {
    const L = []; if (S.rank >= 1) { const k = C.kidOf(S); L.push({ n: k.n, good: k.good, bad: k.bad, g: k.g }); if (S.rank >= 2) { const q = D.KIDS[(S.kid.i + 2) % D.KIDS.length]; L.push({ n: q.n, good: q.good, bad: q.bad, g: q.g }); } }
    if (S.men) L.push({ n: S.men.nm, good: S.men.m, bad: '', g: S.men.m === 'p' ? '投手' : '野手', men: 1 }); return L;
  }
  const canSend = S => (S.phase === 'scout' && S.turn < C.TURNS - 1 ? team(S).length : 0), fresh = c => !c.out && !c.lv && !c.pre;
  // 行き先を決める。pref は都道府県の番号。空いている人から順に入る。同じ県をもう一度押すと取り消す
  function assign(S, pref) { const n = canSend(S), L = S.sent || (S.sent = []), i = L.indexOf(pref); if (i >= 0) { L.splice(i, 1); return -1; } if (L.length >= n) return 0; L.push(pref); return 1; }
  // 行き先を決めなかった人は、噂のある県（気になる・補強ポイントに合う選手がいる県）へ自分で行く
  function spot(S, used) {
    const by = {}; S.C.filter(fresh).forEach(c => { if (used.includes(c.pref)) return; by[c.pref] = (by[c.pref] || 0.3) + (c.seen ? 3 + (c.mk ? 6 : 0) + C.fits(S, c) * 2 : 0); }); const L = Object.entries(by); return L.length ? +C.weigh(S, L, x => x[1] * x[1])[0] : null;
  }
  // 時期の終わりに、派遣した先の様子をまとめる。1つの県で多くて2人。名前と、いちばんの武器と、印象が分かる
  function dispatch(S) {
    const T = canSend(S) ? team(S) : [], sent = S.sent || [], used = sent.slice(), rows = []; S.sent = []; T.forEach((k, i) => {
      const own = sent[i] !== undefined, pref = own ? sent[i] : spot(S, used); if (pref === null) return; if (!own) used.push(pref); const L = S.C.filter(c => fresh(c) && c.pref === pref).sort((a, b) => (b.mk || 0) - (a.mk || 0) || b.seen - a.seen || C.fits(S, b) - C.fits(S, a)).slice(0, 2);
      const got = L.map(c => { const nw = !c.seen, sk = C.skill(k, c), top = C.topOf(c), g = top >= 75 ? 2 : top >= 71 ? 1 : 0, err = C.clamp(0.3 - (S.kid ? S.kid.exp : 0) * 0.02 - (k.men ? 0.12 : 0) - sk * 0.14, 0.05, 0.5); c.seen = 1; c.pre = 1; c.imp = C.rnd(S) < err ? C.clamp(g + (C.rnd(S) < 0.5 ? 1 : -1), 0, 2) : g; C.count(S, 'sub'); return { id: c.id, nw: nw ? 1 : 0 }; });
      rows.push({ n: k.n, men: k.men || 0, pref, own: own ? 1 : 0, got });
    }); S.report = rows.some(r => r.got.length || r.own) ? rows : null; return S.report;
  }

  // ---------- 教え子の恩返し ----------
  const okYear = S => S.year >= 4 && S.year - (S.thanksY || -9) >= (S.endless ? 8 : 5) && (S.endless || (S.cnt.thanks || 0) < 2);
  // 契約が危ない年：2〜7年目の、まだ花の開いていない教え子が、ひと足先に天井まで伸びることがある
  function burst(S) {
    if (S.trust > 24 || !okYear(S)) return null; const L = S.al.filter(a => a.st === 'act' && !a.tm && !(a.ik && !a.up) && !a.bloom && S.year - a.y >= 2 && S.year - a.y <= 7 && C.topOf(a) >= 72).sort((a, b) => push(b) - push(a)); if (!L.length || C.rnd(S) >= 0.5) return null; const a = L[0]; a.jump = S.year; a.reach = Math.max(a.reach, 1); return a;
  }
  // 反対を押し切って推した選手ほど、先に選ぶ
  const push = a => C.topOf(a) + (a.all ? 6 : 0) + (a.fit === 0 ? 4 : 0);
  // 査定の合計が危ないとき、活躍した教え子の言葉で、信頼が戻る。low：恩返しがなかったときの信頼
  function thanks(S, L, low) {
    if (low > 12 || !okYear(S)) return null; const q = L.filter(({ a, x }) => !a.tm && x.t >= 2 && (x.titles.length || x.war >= 2.8)).sort((p, r) => (r.a.jump === S.year) - (p.a.jump === S.year) || r.x.war - p.x.war)[0]; if (!q) return null;
    const { a, x } = q; S.thanksY = S.year; C.count(S, 'thanks'); return { id: a.id, low, add: Math.max(18, 42 - low), t: x.t, line: x.line, main: x.titles[0] || '', all: a.all ? 1 : 0, off: a.fit === 0 ? 1 : 0, r: a.r, i: Math.floor(C.rnd(S) * 3) };
  }

  // ---------- 引退した教え子が、編成部に入る ----------
  // 1〜6年目に見つけて長く働いた選手が、12〜18年目に引退したとき。33歳を過ぎていれば、早めに退くこともある
  function join(S, L) {
    if (S.endless && S.men && S.year - S.men.y >= 9) { S.menWas = S.men.nm; S.men = null; } /* 永年契約：9年で独り立ちし、次の教え子が入る */ if (S.men || S.year < 12 || (S.year > 18 && !S.endless)) return null; const ok = ({ a }) => !a.tm && !a.mg && (S.endless ? S.year - a.y >= 9 : a.y <= 6) && a.war >= 8, q = L.filter(o => ok(o) && o.x.ev.includes('retire')).sort((p, r) => r.a.war - p.a.war)[0] || (C.rnd(S) < 0.4 ? L.filter(o => ok(o) && o.a.st === 'act' && o.x.age >= 33 && o.x.war < 3).sort((p, r) => r.x.age - p.x.age || r.a.war - p.a.war)[0] : null); if (!q) return null;
    const { a, x } = q; if (a.st === 'act') { a.st = 'ret'; a.end = S.year; x.ev.push('retire'); } a.men = 1; S.men = { id: a.id, nm: a.nm, m: a.m, y: S.year }; C.count(S, 'men'); return a;
  }

  // ---------- 退団の理由 ----------
  const KEY = [['bluff', /言いすぎ/, 2.2], ['all', /進退を懸けた.*届かない/, 1.6], ['none', /1人も入団していない/, 1], ['refuse', /入団を断られた/, 1.4], ['vow', /公言した1位を逃した/, 1.6], ['need', /補強ポイントに応えていない/, 0.9], ["work", /求められた.*届かない/, 0.35]];
  // 年ごとの減点を、理由ごとにためておく（古い年の分は軽くする）
  function blame(S, items) { const B = S.bad || (S.bad = {}); Object.keys(B).forEach(k => { B[k] = +(B[k] * 0.6).toFixed(2); }); items.forEach(([t, v]) => { if (v >= 0) return; const k = KEY.find(x => x[1].test(t)); if (k) B[k[0]] = +((B[k[0]] || 0) - v * k[2]).toFixed(2); }); return B; }
  function why(S) { const B = { ...(S.bad || {}) }, n = k => S.cnt[k] || 0; if (n('send') > (n('see') + n('talk')) * 0.8 && n('send') >= 12) B.lazy = (B.work || 0) + (B.need || 0) + 6; const k = Object.entries(B).sort((a, b) => b[1] - a[1])[0]; return D.FIRED[k ? k[0] : 'work']; }

  // ---------- 歴代ベストナイン ----------
  const NEAR = { 左翼: ['右翼', '中堅'], 中堅: ['右翼', '左翼'], 右翼: ['左翼', '中堅'], 一塁: ['三塁', '左翼'], 三塁: ['一塁', '遊撃', '二塁'], 二塁: ['遊撃', '三塁'], 遊撃: ['二塁', '三塁'], 捕手: [] }, ORDER = ['捕手', '一塁', '二塁', '三塁', '遊撃', '左翼', '中堅', '右翼'];
  // まず本職どうしで選び、いない位置は近い位置の選手で埋める。残った野手のいちばん上が指名打者
  function nine(S) {
    const L = S.al.filter(a => a.tot.g > 0).sort((a, b) => b.war - a.war), used = new Set(), take = f => { const a = L.find(x => !used.has(x.id) && f(x)); if (a) used.add(a.id); return a || null; }, F = Object.fromEntries(ORDER.map(p => [p, take(a => a.m === 'b' && a.pos === p)])); ORDER.forEach(p => { if (F[p]) return; for (const q of NEAR[p]) { const a = take(x => x.m === 'b' && x.pos === q); if (a) { F[p] = a; return; } } });
    return { field: [...ORDER.map(p => ({ p, a: F[p] })), { p: '指名打者', a: take(a => a.m === 'b') }], sp: Array.from({ length: 6 }, (_, i) => ({ p: `先発${i + 1}`, a: take(a => a.m === 'p' && a.pos === '先発') })), rp: [{ p: '中継ぎ', a: take(a => a.pos === '中継ぎ') }, { p: '抑え', a: take(a => a.pos === '抑え') }] };
  }

  // 前の版の保存に、足りないものを入れる
  function fix(S) { if (!S.mgr) S.mgr = { i: Math.abs(S.nid || 0) % D.MGRS.length, y: S.year, end: S.year + 4 }; if (S.eraAt === undefined) S.eraAt = S.year + 2; if (!S.sent) S.sent = []; if (!S.bad) S.bad = {}; if (S.era === undefined) S.era = null; }
  root.CareerEra = { mgrOf, taste, newMgr, change, generation, thinOf, team, canSend, assign, dispatch, burst, thanks, join, blame, why, nine, fix };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerEra;
})(typeof window !== 'undefined' ? window : globalThis);
