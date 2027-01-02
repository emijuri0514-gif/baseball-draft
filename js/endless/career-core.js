// スカウト20年記の中身：候補の生成・成長・1年の行動。画面（js/career-app.js）と、確かめ用の node のプログラムの両方から使う。
// ・進み具合はすべて S（そのまま JSON にできる）に入れる。乱数も S.rng から引くので、続きから遊んでも同じ流れになる
// ・候補は、天井（dna。data/gacha-players.json の選手1人、または2人の組み合わせ）と、今の値（now）の2つを持つ。画面に出してよいのは、視察して分かったところ（lv）だけ
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), GC = root.GachaCore || require('./gacha-core.js'), AN = root.AmateurNames || require('./amateur-names.js');
  const YEARS = 20, TURNS = D.TURNS.length, LV = 3, LIKE = { open: 45, sign: 60, love: 75 };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;

  const ERA = () => root.CareerEra || require('./career-era.js'), PLUS = () => root.CareerPlus || require('./career-plus.js'), EYE = () => root.CareerEye || require('./career-eye.js'), SEA = () => root.CareerSea || require('./career-sea.js'), EN = () => root.CareerEndless || require('./career-endless.js'); // 永年契約（S.endless）の決まりは js/career-endless.js
  // ---------- 乱数 ----------
  const rnd = S => { S.rng = (S.rng + 0x6D2B79F5) | 0; let t = Math.imul(S.rng ^ S.rng >>> 15, 1 | S.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (S, a) => a[Math.floor(rnd(S) * a.length)], range = (S, a, b) => a + rnd(S) * (b - a), gauss = S => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(S); return (u - 3) / Math.sqrt(0.5); };
  const shuffle = (S, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const weigh = (S, L, w) => { let u = rnd(S) * L.reduce((s, x) => s + w(x), 0); for (const x of L) { u -= w(x); if (u < 0) return x; } return L[L.length - 1]; };

  // ---------- 能力 ----------
  let DB = null, real = new Set();
  const velOf = k => clamp(Math.round(71 + (k - 147) * 1.11), 40, 99); // 最速の点（data/gacha-players.json と同じ目盛り）
  function setData(d) { DB = GC.released(d); real = new Set((d.realNames || []).map(n => n.replace(/\s/g, ''))); }
  const isReal = k => real.has(k) || [...real].some(n => n.length >= 3 && k.includes(n)); // 本編へ送るときの確かめ方（PickCardSafety）と同じ：実在の選手名を含むものも避ける
  const keys = c => D.KEYS[c.m], groupOf = pos => (['左翼', '中堅', '右翼'].includes(pos) ? 'of' : pos);
  // 総合の目安（一軍の主力がおよそ70）
  function ovr(m, pos, v) {
    if (m === 'b') { const w = pos === '捕手' || pos === '遊撃' || pos === '二塁' ? [0.27, 0.31, 0.12, 0.22, 0.08] : pos === '中堅' ? [0.3, 0.32, 0.16, 0.14, 0.08] : [0.38, 0.34, 0.08, 0.1, 0.1]; return v.pow * w[0] + v.meet * w[1] + v.run * w[2] + v.def * w[3] + v.eye * w[4] + (w[3] > 0.2 ? 2 : 0); }
    return pos === '先発' ? v.pow * 0.38 + v.con * 0.3 + v.sta * 0.22 + v.vel * 0.1 - 3.5 : v.pow * 0.52 + v.con * 0.28 + v.vel * 0.2 - 5.5;
  }
  const nowOf = c => ovr(c.m, c.pos, c.now), topOf = c => ovr(c.m, c.pos, c.dna);

  // 天井を決める。1人をそのまま受け継ぐか、2人の長所と短所を合わせる
  // o.elite：OB・MLB組と、今の選手のいちばん上から、1人をそのまま受け継ぐ（黄金世代）
  function roll(S, cat, o = {}) {
    const m = o.m || (rnd(S) < 0.5 ? 'p' : 'b'), L = (m === 'b' ? DB.batters : DB.pitchers).filter(p => !o.elite || p.ob || /MLB/.test(p.t) || (m === 'b' ? p.meet + p.pow >= 164 : p.pow * 0.6 + p.con * 0.4 >= 83)), one = p => (m === 'b' ? { meet: p.meet, pow: p.pow, run: p.run, def: p.def, eye: p.eye ?? 70, em: p.em ?? 1 } : { pow: p.pow, con: p.con, sta: p.sta, kmh: p.kmh ?? 152, vel: velOf(p.kmh ?? 152) }), star = p => { const v = one(p); return m === 'b' ? v.meet * 0.5 + v.pow * 0.5 : v.pow * 0.6 + v.con * 0.4; };
    // 高校生は上のほうの選手も出やすく、大学・社会人は中くらいがまとまる
    const edge = { hs: 0.03, univ: 0.012, corp: 0, ind: 0 }[cat], draw = () => weigh(S, L, p => Math.exp((star(p) - 74) * edge)), a = draw(), chim = !o.elite && rnd(S) < { hs: 0.42, univ: 0.35, corp: 0.3, ind: 0.85 }[cat];
    let v = one(a), from = [a.n]; if (chim) { const b = draw(), w = one(b), ks = D.KEYS[m]; from = [a.n, b.n];
      if (cat === 'ind') { const wild = rnd(S) < 0.55; ks.forEach(k => { v[k] = Math.max(v[k], w[k]); if (k === 'eye') v.em = Math.max(v.em, w.em); }); const keep = pick(S, m === 'b' ? ['pow', 'run', 'meet', 'def'] : ['pow', 'vel', 'con']), i = ks.filter(k => k !== keep && !(m === 'p' && keep === 'vel' && k === 'pow' && rnd(S) < 0.6)); shuffle(S, i).slice(0, wild ? 2 : 1).forEach(k => { v[k] = Math.round(v[k] * range(S, 0.66, 0.8)); if (k === 'eye') v.em *= 0.5; }); if (m === 'p') v.kmh = keep === 'vel' || keep === 'pow' ? Math.max(a.kmh ?? 152, b.kmh ?? 152) : Math.min(a.kmh ?? 152, b.kmh ?? 152); }
      else ks.forEach(k => { if (rnd(S) < 0.5) { v[k] = w[k]; if (k === 'eye') v.em = w.em; if (k === 'vel') v.kmh = w.kmh; } }); if (m === 'p') v.vel = velOf(v.kmh); }
    let pos; if (m === 'p') pos = a.r === '中継' ? '中継ぎ' : a.r; else pos = v.def >= 74 ? pick(S, ['遊撃', '遊撃', '二塁', '中堅', '捕手']) : v.def >= 64 ? pick(S, ['二塁', '三塁', '中堅', '右翼', '捕手', '遊撃']) : v.pow >= 76 ? pick(S, ['一塁', '三塁', '左翼', '右翼']) : pick(S, ['左翼', '右翼', '一塁', '二塁', '捕手']);
    return { m, pos, dna: v, from };
  }

  // 成長：0（指名のとき）→1（いちばん伸びたとき）。年が足りない分は最後の値
  const CURVE = { hs: { early: [0, 0.34, 0.68, 0.9, 1], std: [0, 0.13, 0.3, 0.66, 0.88, 1], late: [0, 0.06, 0.15, 0.34, 0.6, 0.85, 1] }, univ: { early: [0, 0.7, 1], std: [0, 0.5, 0.85, 1], late: [0, 0.25, 0.6, 0.85, 1] }, corp: { std: [0, 0.8, 1] }, ind: { std: [0, 0.35, 0.72, 1], late: [0, 0.15, 0.4, 0.75, 1] } };
  const curve = (c, t) => { if (c.jump && t >= c.jump - c.y) return 1; const L = CURVE[c.cat][c.gr] || CURVE[c.cat].std; return L[Math.min(t, L.length - 1)]; };
  // 指名のときの出来（天井に対する割合）
  const START = { hs: [0.62, 0.74], univ: [0.84, 0.92], corp: [0.95, 1], ind: [0.8, 0.93] };
  const KMH0 = { hs: [6, 13], univ: [2, 5], corp: [0, 2], ind: [1, 4] };
  // 入団から t 年たったときの能力。32歳からは少しずつ落ちる
  function at(c, t, form = 0) {
    const g = c.pl ? clamp(curve(c, t) + EYE().speed(c, t), 0, 1) : curve(c, t), age = c.age + t, old = Math.max(0, age - 32) * 0.012 + Math.max(0, age - 35) * 0.02, o = {}; for (const k of keys(c)) { if (k === 'vel') continue; const full = c.dna[k] * c.reach + (c.fix && c.fix[k] ? c.fix[k] * g : 0); o[k] = clamp(Math.round((lerp(c.now[k], full, g)) * (1 - (k === 'eye' || k === 'con' ? old * 0.5 : old)) + form), 20, 99); }
    if (c.m === 'b') o.em = clamp(lerp(c.now.em, c.dna.em * c.reach, g), 0.25, 2.4); else { o.kmh = Math.round(clamp(lerp(c.now.kmh, c.dna.kmh * lerp(1, c.reach, 0.25), g) - old * 40 + form * 0.2, 125, 168)); o.vel = velOf(o.kmh); } return o;
  }

  // ---------- 名前 ----------
  // 20年のあいだ、同じ氏名は二度と付けない（付けた氏名は、その他大勢も入れて S.names に全部残す）
  // その年の人たち（直前の118人）と、教え子・逃した選手・追いかけている選手とは、名字も名前も別にする。どうしても引けないときだけ、少しずつゆるめる
  const taken = (S, n) => { const k = n.replace(/\s/g, ''); return S.names.includes(k) || isReal(k); }, claim = (S, n) => { S.names.push(n.replace(/\s/g, '')); return n; };
  function nameOf(S, pref) {
    const near = S.names.slice(-118), dear = [...(S.endless ? S.al.filter(a => !EN().gone(S, a)) : S.al), ...(S.other || []), ...(S.past || [])].map(x => (x.nm || '').split(' ')); for (let i = 0; i < 400; i++) { const n = AN.random(() => rnd(S), { pref }), [a, b] = n.split(' '); if (i < 60 && near.some(x => x.startsWith(a) || x.endsWith(b))) continue; if (i < 200 && dear.some(x => x[0] === a || x[1] === b)) continue; if (!taken(S, n)) return claim(S, n); } return `候補 ${S.names.length}`;
  }

  // ---------- 候補 ----------
  // いちばんの武器と、いちばんの弱点
  const marks = c => { const rel = k => c.dna[k] - (c.m === 'b' ? { meet: 71, pow: 72, run: 72, def: 63, eye: 70 } : { pow: 78, con: 73, sta: 70, vel: 78 })[k], ks = keys(c).filter(k => !(c.pos !== '先発' && k === 'sta')).sort((x, y) => rel(y) - rel(x)); c.top = ks[0]; c.low = rel(ks[ks.length - 1]) <= -9 ? ks[ks.length - 1] : null; };
  // 今の値を作り直す（大学・社会人で戻ってきた選手、二世と弟）。d：いつもの出来からのずれ
  function renow(S, c, d) { const r0 = range(S, ...START[c.cat]) + d; c.now = {}; keys(c).forEach(k => { if (k !== 'vel') c.now[k] = clamp(Math.round(c.dna[k] * clamp(r0 + gauss(S) * 0.02 + (c.gr === 'early' ? 0.02 : 0), 0.55, 1.01)), 20, 99); }); if (c.m === 'b') c.now.em = Math.max(0.25, c.dna.em * r0 * r0); else { c.now.kmh = Math.round(c.dna.kmh - range(S, ...KMH0[c.cat]) + d * 30); c.now.vel = velOf(c.now.kmh); } return c; }
  const COUNT = { hs: 20, univ: 10, corp: 8, ind: 8 };
  // o：年ごとの変化で作り直すとき。elite：黄金世代、weak：その選手の天井を下げる、gem：その条件に合う掘り出し物
  const drawFor = (S, cat, o) => { if (o.weak) { const w = o.weak, k = range(S, 0.87, 0.92), dna = {}; Object.keys(w.dna).forEach(x => { dna[x] = x === 'kmh' ? w.dna.kmh - 5 : x === 'em' ? w.dna.em * 0.8 : Math.round(w.dna[x] * k); }); if (w.m === 'p') dna.vel = velOf(dna.kmh); return { m: w.m, pos: w.pos, dna, from: w.from }; } let q = roll(S, cat, o); if (o.elite) for (let i = 0; i < 30 && ovr(q.m, q.pos, q.dna) < 77; i++) q = roll(S, cat, o); if (o.gem) for (let i = 0; i < 400 && !(o.gem(q) && ovr(q.m, q.pos, q.dna) >= 75.5); i++) q = roll(S, cat, i < 200 ? {} : { elite: 1 }); return q; };
  function candidate(S, cat, id, o = {}) {
    const K = D.CATS[cat], q = drawFor(S, cat, o), home = cat === 'hs' ? weigh(S, D.PREFS, p => p.pop) : D.PREFS[D.prefIndex(weigh(S, Object.entries(D.HOMES[cat]), x => x[1])[0])], c = { id, nm: nameOf(S, home.name), cat, m: q.m, pos: q.pos, hand: rnd(S) < 0.28 ? '左' : '右', pref: home.i, dna: q.dna, from: q.from, age: cat === 'ind' ? 19 + Math.floor(rnd(S) * 8) : K.age, lv: 0, like: 5, proof: null, open: 0, seen: 0, tip: 0 };
    if (c.pos === '捕手' || c.pos === '二塁' || c.pos === '三塁' || c.pos === '遊撃') c.hand = '右';
    const [a, b] = START[cat], r0 = range(S, a, b), u = rnd(S); c.gr = cat === 'hs' ? (u < 0.24 ? 'early' : u < 0.8 ? 'std' : 'late') : cat === 'univ' ? (u < 0.3 ? 'early' : u < 0.8 ? 'std' : 'late') : cat === 'ind' ? (u < 0.7 ? 'std' : 'late') : 'std';
    // どこまで天井に届くか。高校生は幅が大きく、社会人は小さい
    c.reach = clamp({ hs: 0.91, univ: 0.94, corp: 0.97, ind: 0.93 }[cat] + gauss(S) * { hs: 0.055, univ: 0.034, corp: 0.018, ind: 0.045 }[cat] + (c.gr === 'late' ? 0.03 : c.gr === 'early' ? -0.012 : 0), 0.76, 1.03);
    c.now = {}; keys(c).forEach(k => { if (k !== 'vel') c.now[k] = clamp(Math.round(q.dna[k] * clamp(r0 + gauss(S) * 0.02 + (c.gr === 'early' ? 0.02 : c.gr === 'late' ? -0.02 : 0), 0.55, 1.01)), 20, 99); }); if (c.m === 'b') c.now.em = Math.max(0.25, q.dna.em * r0 * r0); else { c.now.kmh = Math.round(q.dna.kmh - range(S, ...KMH0[cat])); c.now.vel = velOf(c.now.kmh); }
    marks(c);
    // 世間の注目：今の力と、強いチームにいるかどうか
    const strong = rnd(S) < { hs: 0.42, univ: 0.45, corp: 0.45, ind: 0 }[cat]; c.place = strong ? K.strong : pick(S, K.places.filter(x => (x !== K.strong || K.places.length === 1) && (x !== '島の分校' || D.ISLES.includes(home.name)))); c.fame = Math.round(clamp({ hs: (nowOf(c) - 41) * 4.2 + (topOf(c) - 68) * 1.6, univ: (nowOf(c) - 55) * 4, corp: (nowOf(c) - 61) * 3.6, ind: (nowOf(c) - 60) * 2.2 }[cat] + 14 + (strong ? 24 : -10) + gauss(S) * 11, 0, 100));
    // 本人の気持ち
    const h = rnd(S), T = pick(S, D.TEAMS).name; c.heart = h < 0.6 ? { k: 'none' } : h < 0.76 ? { k: 'team', team: T } : h < 0.83 ? { k: 'east' } : h < 0.88 ? { k: 'west' } : h < 0.94 ? { k: 'first' } : { k: 'two' }; if (cat === 'ind') c.heart = { k: 'none' }; else if (cat !== 'corp' && rnd(S) < 0.05) c.heart = { k: 'mlb' };
    // 高校生の3割は、プロか進学かで迷っている
    c.wait = cat === 'hs' && rnd(S) < 0.3 ? 1 : 0; return c;
  }
  // 注目されていない、その他大勢（ほかの球団の指名の行き先。名前と、指名の見込みだけ）
  const filler = (S, id) => { const cat = pick(S, ['hs', 'hs', 'univ', 'corp']); return person(S, { id, f: 1, cat, m: rnd(S) < 0.5 ? 'p' : 'b', val: 61.2 + gauss(S) * 3 }); };
  // 名前・守備位置・出身
  function person(S, c) {
    c.pref = (c.cat === 'hs' ? weigh(S, D.PREFS, p => p.pop) : D.PREFS[D.prefIndex(weigh(S, Object.entries(D.HOMES[c.cat]), x => x[1])[0])]).i;
    c.nm = nameOf(S, (D.PREFS[c.pref] || {}).name);
    c.pos = c.m === 'p' ? pick(S, ['先発', '先発', '先発', '中継ぎ', '中継ぎ', '抑え']) : pick(S, ['捕手', '一塁', '二塁', '三塁', '遊撃', '左翼', '中堅', '右翼']); c.hand = rnd(S) < 0.28 && !['捕手', '二塁', '三塁', '遊撃'].includes(c.pos) ? '左' : '右'; return c;
  }
  // 前の版の保存で、名前の代わりに「〜の大学生」と入っている選手にも名前を付ける
  const nameAll = S => { (S.F || []).forEach(c => { if (!c.pos) person(S, c); }); };

  // ---------- はじめる ----------
  const rankOf = S => D.RANKS[S.rank], teamOf = S => D.TEAMS.find(t => t.name === S.team), actsOf = (S, t) => rankOf(S).act + (D.TURNS[t].bonus || 0);
  function newGame({ team, seed, fast }) {
    const S = { v: 1, rng: (seed === undefined ? Math.floor(Math.random() * 2147483647) : seed) | 0, team, year: 0, phase: 'start', trust: 55, rank: 0, pts: 0, pay: 700, names: [], al: [], other: [], past: [], mates: { old: 1, data: 1, roman: 1 }, pals: {}, cnt: {}, hist: [], fast: !!fast, nid: 1, over: null };
    S.eraAt = 3 + Math.floor(rnd(S) * 2); ERA().newMgr(Object.assign(S, { year: 1 }), Math.floor(rnd(S) * D.MGRS.length)); S.year = 0; nextYear(S); return S;
  }
  function nextYear(S) {
    S.year++; S.phase = 'brief'; S.turn = 0; S.act = actsOf(S, 0); S.fund = rankOf(S).fund; S.C = []; S.news = []; S.papered = []; S.leak = null; S.push = []; S.board = []; S.deal = null; S.draft = null; S.vow = null; S.done = {}; S.sent = []; S.report = null; S.tx = {}; ERA().fix(S); if (S.endless) EN().slim(S); ERA().change(S);
    for (const [cat, n] of Object.entries(COUNT)) for (let i = 0; i < n; i++) S.C.push(candidate(S, cat, S.nid++)); ERA().generation(S, candidate); PLUS().year(S); SEA().year(S); titles(S); S.F = []; for (let i = 0; i < 70; i++) S.F.push(filler(S, S.nid++));
    // 補強ポイント：合う候補が2人以上いるものから、主と副
    const ok = shuffle(S, D.NEEDS.filter(n => S.C.filter(n.f).length >= 2)), last = S.need ? [S.need.main, S.need.sub] : [], L = ok.filter(n => !last.includes(n.id)).concat(ok), main = L[0], thin = ERA().thinOf(S), like = L.filter(n => ERA().mgrOf(S).needs.includes(n.id)), hue = L.filter(n => EYE().color(S).needs.includes(n.id)), top = (thin && D.NEEDS.find(n => n.id === thin.need)) || (hue.length && rnd(S) < 0.36 ? hue[0] : like.length && rnd(S) < 0.5 ? like[0] : main), sub = L.find(n => n.id !== top.id && !/sp$/.test(n.id + top.id)) || L.find(n => n.id !== top.id); S.need = { main: top.id, sub: sub.id };
    // 同僚の推し
    S.fav = {}; D.MATES.forEach(m => { S.fav[m.id] = shuffle(S, S.C).sort((a, b) => mateScore(S, m, b) - mateScore(S, m, a)).slice(0, 3).map(c => c.id); }); paper(S); staff(S); return S;
  }
  // ---------- 人の入れ替わり ----------
  const mateOf = (S, id) => ({ ...D.MATES.find(m => m.id === id), name: S.crew && S.crew[id] ? S.crew[id].n : D.CREW[id][0] });
  // 前の版の保存には、同僚の名前と貸し借りの記録がないので足す
  function fix(S) { const old = new Set(S.names); [...S.al, ...(S.other || []), ...(S.C || []), ...(S.F || [])].forEach(x => { const k = (x.nm || '').replace(/\s/g, ''); if (k && !old.has(k)) { old.add(k); S.names.push(k); } }); PLUS().fix(S); SEA().fix(S); if (!S.crew) { S.crew = {}; D.MATES.forEach(m => { S.crew[m.id] = { n: D.CREW[m.id][0], y: 1 }; }); } if (!S.owe) S.owe = {}; if (S.year >= 2) kidOf(S); if (!Array.isArray(S.push)) S.push = []; if (!S.led) S.led = []; titles(S); ERA().fix(S); (S.other || []).forEach(a => { if (!a.why) a.why = 'steal'; }); return S; }
  // 同僚の異動・退職（3年目から、年に約2割）。付き合いが深かった相手は、置き土産を残す。後輩は4年で独り立ちする
  function staff(S) {
    fix(S); S.staff = []; if (S.year >= 3 && !(S.hist.slice(-2).some(h => h.bye)) && rnd(S) < 0.34) {
      const id = pick(S, D.MATES).id, was = S.crew[id].n, rel = S.mates[id], how = pick(S, D.BYE), to = pick(S, D.TEAMS.filter(t => t.name !== S.team)).name, next = D.CREW[id][(D.CREW[id].indexOf(was) + 1) % D.CREW[id].length], e = { id, was, next, k: how.k, to, rel, gift: null };
      if (how.k === 'move') S.pals[to] = Math.max(S.pals[to] || 0, Math.min(5, rel)); if (rel >= 3) { const c = S.C.filter(x => !x.seen).sort((a, b) => topOf(b) - topOf(a))[0]; if (c) { look(S, c, 1); c.tip = 1; c.mk = 1; e.gift = c.id; } }
      const debt = S.owe[id] && S.owe[id].n > 0; (S.led = S.led || []).push({ y: S.year, id, n: was, t: `${how.k === 'move' ? `${to}へ移った` : how.k === 'old' ? '定年で退職した' : '事務所へ異動した'}${debt ? '。貸しは、返ってこなかった' : ''}` }); S.crew[id] = { n: next, y: S.year }; S.mates[id] = 1; delete S.owe[id]; S.staff.push(e); if (S.hist.length) S.hist[S.hist.length - 1].bye = 1;
    }
    if (S.year >= 2) { const k = kidOf(S); if (S.year - S.kid.y >= 4) { const i = (S.kid.i + 1 + Math.floor(rnd(S) * (D.KIDS.length - 1))) % D.KIDS.length; S.staff.push({ kid: 1, was: k.n, next: D.KIDS[i].n, i }); S.kid = { i, exp: 0, y: S.year }; } }
  }
  // 自分の担当（教え子）になる指名か。会議で通した推薦と、当日の緊急の推薦のうち、3回見て天井まで分かっている選手。それ以外は同僚の担当
  const FULL = 3, known = (S, id) => byId(S, id).lv >= FULL || S.board.some(b => b && b.id === id && b.by === 'me'), duty = (S, p) => p.by === 'me' && (known(S, p.id) || !(S.push || []).includes(p.id)); // known：当日に推しても、教え子になる選手
  function mateScore(S, m, c) { if (c.sea === 2) return -400; return m.love === 'fame' ? c.fame + (/名門|強豪|1部/.test(c.place) ? 20 : 0) : m.love === 'now' ? nowOf(c) * 3 + (c.cat === 'hs' ? -60 : 0) : Math.max(...keys(c).map(k => c.dna[k])) * 2 - (c.low ? -12 : 0) + (c.cat === 'ind' ? 14 : c.cat === 'hs' ? 8 : 0); }
  const need = (S, k) => D.NEEDS.find(n => n.id === S.need[k]), fits = (S, c) => (need(S, 'main').f(c) ? 2 : need(S, 'sub').f(c) ? 1 : 0), byId = (S, id) => S.C.find(c => c.id === id) || S.F.find(c => c.id === id);

  // ---------- 新聞 ----------
  // 全国紙：時期が進むほど、注目度の低い候補まで載る
  function paper(S) { const line = 74 - S.turn * 5, L = S.C.filter(c => !c.seen && c.fame >= line); L.forEach(c => { c.seen = 1; }); S.news = L.map(c => c.id); }
  // 見出し（と噂）の割り当て。同じ年に、同じ見出しの選手を作らない。武器が同じ選手が見出しの数より多いときだけ、世間の評判が低い選手から重なる
  function titles(S) { const G = {}; S.C.forEach(c => { if (c.hd === undefined || c.hd >= D.HEAD[c.m][c.top].length) (G[c.m + c.top] = G[c.m + c.top] || []).push(c); }); Object.values(G).forEach(L => { const n = D.HEAD[L[0].m][L[0].top].length, used = new Set(S.C.filter(c => c.hd !== undefined && c.m === L[0].m && c.top === L[0].top).map(c => c.hd)), at = L[0].id % n; let k = 0; L.sort((a, b) => b.fame - a.fame || a.id - b.id).forEach(c => { let i = (at + k) % n; for (let j = 0; j < n && used.has(i); j++) i = (at + ++k) % n; used.add(i); c.hd = i; k++; }); }); }
  const word = (c, L) => { const T = L[c.m][c.top]; return T[(c.hd || 0) % T.length].replace('{kmh}', c.now.kmh); }, rumor = (S, c) => word(c, D.RUMOR), headOf = c => word(c, D.HEAD).replace('右腕', `${c.hand}腕`);
  // 地方紙：調査費1で、その地方の、まだ世に出ていない候補が最大3人（独立リーグの選手がいれば、もう1人）分かる
  function localPaper(S, region) { if (S.fund < 1 || S.papered.includes(region)) return null; S.fund--; S.papered.push(region); S.cnt.paper = (S.cnt.paper || 0) + 1; const L = S.C.filter(c => !c.seen && D.PREFS[c.pref].region === region).sort((a, b) => topOf(b) - topOf(a)), O = L.slice(0, 3), i = L.slice(3).find(c => c.cat === 'ind'); if (i && !O.some(c => c.cat === 'ind')) O.push(i); O.forEach(c => { c.seen = 1; c.tip = 1; }); return O.map(c => c.id); }

  // ---------- 行動 ----------
  const spend = S => { S.act--; }, count = (S, k, n = 1) => { S.cnt[k] = (S.cnt[k] || 0) + n; };
  function look(S, c, up) { const was = c.lv; c.lv = Math.min(LV, c.lv + up); c.seen = 1; if (!was && c.lv) c.t0 = S.turn; if (was < 2 && c.lv >= 2 && !c.proof) c.proof = c.top; return c.lv - was; }
  function warm(S, c, n) { c.like = clamp(Math.round(c.like + n), 0, 100); if (!c.open && c.like >= LIKE.open) { c.open = 1; return 1; } return 0; }
  // 試合を見る：能力が1段階分かる
  function watch(S, id) { const c = byId(S, id); if (S.act < 1 || !c) return null; spend(S); count(S, 'see'); count(S, 'r' + D.PREFS[c.pref].region); count(S, 'k' + c.cat); c.vs = (c.vs || 0) + 1; const up = look(S, c, 1), op = warm(S, c, 11 + rnd(S) * 5); const r = PLUS().near(S, c, { id, up, lv: c.lv, like: c.like, open: op, kind: 'watch' }), f = PLUS().find(S, c); if (f) r.find = f; return r; }
  // 後輩に任せる：残りの回数ぶん、代わりに見てきてもらう。得意な相手は確実に見抜き、苦手な相手は外すことがある（信頼は深まらない）
  // focus：'p' 投手・'b' 野手・null おまかせ。返す：[{ id, ok, sk（得意1・苦手-1・ふつう0）, lv, why（なぜその選手を見たか） }]
  const skill = (k, c) => { const is = t => (t === 'p' || t === 'b' ? c.m === t : t === 'hs' ? c.cat === 'hs' : c.cat !== 'hs'); return is(k.good) ? 1 : is(k.bad) ? -1 : 0; };
  function send(S, focus) {
    const k = kidOf(S), got = []; while (S.act > 0) {
      const L = S.C.filter(x => x.seen && !x.out && x.lv < LV && (!focus || x.m === focus)).map(x => [x, (x.mk ? 30 : 0) + (x.lv ? topSeen(x) : 60 + x.fame * 0.06) + fits(S, x) * 4 + skill(k, x) * 3 - got.filter(q => q.id === x.id).length * 9]).sort((a, b) => b[1] - a[1])[0]; if (!L) break; const c = L[0], sk = skill(k, c); spend(S); count(S, 'send');
      const ok = rnd(S) < clamp({ 1: 1, 0: 0.8, [-1]: 0.4 }[sk] + (S.kid.exp || 0) * 0.03, 0, 1); if (ok) { look(S, c, 1); if (sk > 0 && c.low) c.lowOpen = 1; } got.push({ id: c.id, ok: ok ? 1 : 0, sk, lv: c.lv, why: c.mk ? '気になるに入っていた' : fits(S, c) ? '補強ポイントに合う' : '評判がいい' });
    } S.kid.exp = Math.min(8, (S.kid.exp || 0) + 1); return got;
  }
  const kidOf = S => D.KIDS[(S.kid || (S.kid = { i: Math.floor(rnd(S) * D.KIDS.length), exp: 0, y: S.year })).i];
  const topSeen = c => (c.lv >= LV ? topOf(c) : nowOf(c) / { hs: 0.7, univ: 0.9, corp: 1, ind: 0.88 }[c.cat]); // 見て分かっている数字からの見立て
  // 会って話す：気持ちが分かる
  function talk(S, id) { const c = byId(S, id); if (S.act < 1 || !c) return null; spend(S); count(S, 'talk'); c.vt = (c.vt || 0) + 1; if (c.t0 === undefined) c.t0 = S.turn; count(S, 'r' + D.PREFS[c.pref].region); const op = warm(S, c, 22 + rnd(S) * 8 + (S.turn === TURNS - 1 ? 6 : 0)); return PLUS().near(S, c, { id, up: 0, lv: c.lv, like: c.like, open: op, kind: 'talk' }); }
  // 全国大会：その区分の、いちばん注目される候補を一度に4人（どれも2段階目まで）
  // 同じ県でも、時期が違えば別の大会（兵庫の3月と8月など）
  const cup = (S, pref) => !!S.done[`meet${S.turn}${pref}`];
  function meet(S, pref) { const t = D.TURNS[S.turn], i = t.at.indexOf(pref); if (S.act < 1 || i < 0 || cup(S, pref)) return null; spend(S); S.done[`meet${S.turn}${pref}`] = 1; count(S, 'meet'); const cats = t.at.length > 1 ? [t.cats[i]] : t.cats, L = shuffle(S, S.C.filter(c => cats.includes(c.cat))).sort((a, b) => b.fame + (a.lv >= 2 ? 30 : 0) - a.fame - (b.lv >= 2 ? 30 : 0)).slice(0, 4), out = L.map(c => { const up = c.lv < 2 ? look(S, c, 1) : 0; warm(S, c, 4); c.fame = clamp(c.fame + 5, 0, 100); return { id: c.id, up, lv: c.lv }; }); return { kind: 'meet', pref, list: out }; }
  // 夜の会食：ほかの球団のスカウトと情報を交換する
  function dine(S) {
    if (S.act < 1 || S.done['dine' + S.turn]) return null; spend(S); S.done['dine' + S.turn] = 1; count(S, 'dine'); const T = weigh(S, D.TEAMS.filter(t => t.name !== S.team), t => 1 + (S.pals[t.name] || 0) * 1.5).name; S.pals[T] = Math.min(5, (S.pals[T] || 0) + 1); const lv = S.pals[T], out = { kind: 'dine', team: T, lv, tips: [] };
    const hid = shuffle(S, S.C.filter(c => !c.seen)).sort((a, b) => topOf(b) - topOf(a)).slice(0, 8), h = hid.length ? pick(S, hid) : null; if (h) { look(S, h, h.lv ? 0 : 1); h.tip = 1; out.tips.push({ k: 'hide', id: h.id }); }
    if (lv >= 2) { const bad = S.C.filter(c => c.seen && c.low && !c.lowOpen && c.lv < 3 && c.lv > 0); if (bad.length) { const c = pick(S, bad); c.lowOpen = 1; out.tips.push({ k: 'low', id: c.id }); } }
    if (lv >= 2 && S.turn >= 4) { const L = root.CareerDraft || (typeof require !== 'undefined' ? require('./career-draft.js') : null), c = L.wish(S, T); if (c) { S.leak = S.leak || {}; S.leak[T] = c.id; out.tips.push({ k: 'wish', id: c.id }); } } return out;
  }
  // 次の時期へ。最後の時期が終わったら、志望届の締め切り
  function endTurn(S) {
    ERA().dispatch(S);
    S.C.forEach(c => { if (rnd(S) < 0.3) c.fame = clamp(c.fame + Math.round(range(S, 0, 7)), 0, 100); }); S.turn++; if (S.turn < TURNS) { S.act = actsOf(S, S.turn); PLUS().prowl(S); paper(S); return { turn: S.turn }; }
    const stay = [], came = []; S.C.forEach(c => { if (!c.wait) return; if (c.like >= LIKE.sign) { c.wait = 0; c.mine = 1; came.push(c.id); } else if (rnd(S) < 0.45) c.wait = 0; else { c.out = 1; if (c.lv > 0 || c.like > 20) stay.push(c.id); } }); S.phase = 'papers'; return { turn: S.turn, stay, came, sea: SEA().announce(S) };
  }
  // 指名できる候補（進学を選んだ選手を外す）
  const open = S => S.C.filter(c => !c.out);
  // こちらに気持ちが向いているか：相思相愛（ほかの球団が手を引く）・断られそう
  const love = (S, c) => c.open && c.like >= LIKE.love && (c.heart.k !== 'team' || c.heart.team === S.team || c.like >= 90);
  function refuse(S, c, round) { const h = c.heart, w = c.like >= 100 ? 0 : c.like >= LIKE.love ? 0.15 : c.like >= LIKE.open ? 0.5 : 1; return clamp(w * (h.k === 'team' && h.team !== S.team ? 0.4 : h.k === 'east' && !D.EAST.includes(S.team) ? 0.3 : h.k === 'west' && !D.WEST.includes(S.team) ? 0.3 : h.k === 'first' && round > 1 ? 0.85 : h.k === 'two' && round > 2 ? 0.7 : h.k === 'mlb' ? 0.5 : h.k === 'sea' ? 0.9 : 0), 0, 1); }

  root.CareerCore = { duty, known, cup, candidate, renow, marks, roll, taken, claim, YEARS, TURNS, LV, LIKE, setData, get db() { return DB; }, rnd, pick, range, gauss, shuffle, weigh, clamp, velOf, keys, groupOf, ovr, nowOf, topOf, at, curve, newGame, nextYear, rankOf, teamOf, actsOf, need, fits, byId, mateScore, rumor, headOf, titles, localPaper, watch, talk, send, meet, dine, endTurn, open, love, refuse, count, look, warm, nameAll, mateOf, fix, kidOf, skill };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerCore;
})(typeof window !== 'undefined' ? window : globalThis);
