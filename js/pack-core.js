// 高校野球パック：抽選・OBの点・昇格・得点・コンボ（画面・音・通信は持たない。node でもそのまま動く）
// ・データの形
//   SchoolIndex   [id, 校名, 県の番号, 甲子園の出場数（春＋夏）, OBの点, OBのいちばん上の区分, 優勝したことがあるか, 成績の点, 連合の構成校]（data/pack/index.json。抽選はこれだけでできる）
//   SchoolDetail  { f:正式な名前, s:夏, h:春, b:最高成績, l:直近の出場, a:[夏の優勝, 春の優勝, 準優勝, ベスト4, ベスト8], ob:[ObRecord], n:プロ選手の人数 }（data/pack/p01〜47.json。引いた学校の県だけ読む）
//   ObRecord      [名前, プロ入りの年, 区分（1 プロ入り・2 主力・3 タイトルか球宴・4 レジェンド）, 実績のひと言]
//   復刻          { id:'legacy_…', n:校名, p:県, k:出場数, o:OBの点, t:区分, st:'recessed'|'closed'|'renamed', now:いまの学校の id, nn:いまの校名, end:閉校の年, yr:その名前で出た年 }（legacy.json）
//   PackResult    { v, kind, seed, god, cards:[{ id, display（はじめに見せる段）, final（確定の段）, kos, ob, mul, pts, title }], combo:[{ n, d, p }], total }
//   RankingPayload { v, nick, kind, day, seed, ids:[5], total }
// ・同じ種類・同じシードなら、いつも同じ5枚になる（送られた記録が正しいかを、あとで計算し直して確かめられる）
(function (root) {
  'use strict';
  const RAR = ['C', 'U', 'R', 'SR', 'SSR', 'UR'], VER = 3;
  const T = {
    line: [1, 5, 12, 20, 30],                   // 出場数がここから、U・R・SR・SSR・UR
    odds: [[57, 30, 10.4, 1.6, .6, .4], [57, 30, 10.4, 1.6, .6, .4], [51, 33, 13, 1.9, .7, .4], [43, 36, 16.6, 2.7, 1, .7], [0, 50, 33, 9, 4.3, 3.7]], // 1〜5枚目の、段の出やすさ（%）
    old: [40, 34, 17, 5.4, 2.1, 1.5],                   // 復刻パック（どの枚目も同じ）
    mei: [0, 0, 80, 11, 5.5, 3.5],                         // 名門パック（いまの学校のうち、出場5回以上だけ。どの枚目も同じ）
    god: 0.004,                                 // 特別なパックが出る割合
    up: [12, 34], turn: 34, zero: 24,            // OBの点がここから1段・2段。turn：OBの力でURに届く点。zero：甲子園に出ていない学校がSRに届く点
    mulZero: 1.5, mulOld: 1.2,
    win: [5, 3, 2, 1], first: 5                 // 甲子園の成績の点：優勝・準優勝・ベスト4・ベスト8（1回ごと）、はじめての優勝の加点
  };
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const REGION = ['北海道', '東北', '関東', '北信越', '東海', '近畿', '中国・四国', '九州・沖縄'], AREA = [0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 2, 3, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7];
  const baseOf = n => T.line.filter(x => n >= x).length;
  // 昇格：OBの点で1〜2段。人数が多いだけではURにならない（点は、上の選手から半分ずつに減らして足してある）
  function finalOf(n, ob) {
    const b = baseOf(n); if (b === 5) return 5; let f = b + (ob >= T.up[1] ? 2 : ob >= T.up[0] ? 1 : 0);
    if (f >= 5 && ob < T.turn) f = 4; if (!n && ob >= T.zero) f = 3; return Math.min(5, f);
  }
  const titleOf = (n, ob, b, f, old) => (f === 5 ? (b === 5 ? '甲子園の常連' : 'OBが押し上げた名門') : !n && f === 3 ? '未出場からの逆転' : old && f >= 3 ? 'よみがえった強豪' : f - b === 2 ? '名選手の母校' : f > b ? 'プロを生んだ学校' : f === 4 ? '甲子園の強豪' : f === 3 ? '甲子園の実力校' : '');
  const round1 = v => Math.round(v * 10) / 10;
  function cardOf(x) { // x：{ id, n, p, k, o, t, c, st, m }
    const old = !!x.st, b = baseOf(x.k), f = finalOf(x.k, x.o), mul = x.k ? 1 : T.mulZero, win = x.g || 0, pts = round1((x.k + x.o * mul + win) * (old ? T.mulOld : 1));
    return { id: x.id, display: old ? 0 : b, final: f, kos: x.k, ob: x.o, mul, win, pts, title: titleOf(x.k, x.o, b, f, old), n: x.n, p: x.p, t: x.t, ...(x.c ? { champ: 1 } : {}), ...(old ? { st: x.st } : {}), ...(x.m ? { joint: x.m } : {}) };
  }
  // パックの中のそろい方
  const COMBO = [
    c => { const m = {}; c.forEach(x => { m[x.p] = (m[x.p] || 0) + 1; }); const n = Math.max(...Object.values(m)); return n >= 2 && { n: `同じ県が${n}校`, d: '地元のそろい踏み', p: n >= 4 ? 80 : n === 3 ? 30 : 8 }; },
    c => { const s = new Set(c.map(x => AREA[x.p])); return s.size === 1 ? { n: '5校とも同じ地方', d: REGION[AREA[c[0].p]], p: 40 } : s.size === 5 && { n: '5つの地方から1校ずつ', d: '全国からそろった', p: 6 }; },
    c => c.every(x => x.kos) ? { n: '5校とも甲子園に出場', d: '', p: 12 } : c.every(x => !x.kos) && { n: '5校とも甲子園未出場', d: 'これから、の5校', p: 15 },
    c => { const n = c.filter(x => x.champ).length; return n >= 2 && { n: `優勝した学校が${n}校`, d: '', p: n * 10 }; },
    c => { const n = c.filter(x => x.t >= 4).length; return n >= 2 && { n: `レジェンドの母校が${n}校`, d: '', p: n * 8 }; }
  ];
  const pool = {}, objs = {};
  // 抽選用の一覧を渡す。kind：now（いまの学校）・old（復刻）
  function load(kind, data) {
    const L = kind === 'now' ? data.s.map(a => ({ id: a[0], n: a[1], p: a[2], k: a[3], o: a[4], t: a[5], c: a[6], g: a[7], m: a[8] })) : data.s.map(a => ({ ...a, c: /年[夏春] 優勝/.test(a.b || '') ? 1 : 0, m: undefined }));
    pool[kind] = [0, 1, 2, 3, 4, 5].map(r => L.filter(x => baseOf(x.k) === r)); pool[kind].top = L.filter(x => (finalOf(x.k, x.o) >= 4 && x.o >= 20) || finalOf(x.k, x.o) === 5); objs[kind] = new Map(L.map(x => [x.id, x])); return L.length;
  }
  function draw(kind, seed) {
    const r = rng(seed ^ (kind === 'old' ? 0x51f15e : kind === 'mei' ? 0x2e6a31 : 0)), P = pool[kind === 'old' ? 'old' : 'now'], used = new Set(), god = r() < T.god, one = L => { let x, i = 0; do x = L[Math.floor(r() * L.length)]; while (used.has(x.id) && ++i < 40); used.add(x.id); return x; };
    const cards = []; for (let i = 0; i < 5; i++) { if (god) { cards.push(cardOf(one(kind === 'mei' ? P.top.filter(x => baseOf(x.k) >= 2) : P.top))); continue; } const w = kind === 'old' ? T.old : kind === 'mei' ? T.mei : T.odds[i]; let u = r() * w.reduce((a, b) => a + b, 0), k = 0; while (k < 5 && (u -= w[k]) >= 0) k++; cards.push(cardOf(one(P[k].length ? P[k] : P[0]))); }
    if (!god && kind === 'old') cards.sort((a, b) => a.final - b.final || a.pts - b.pts); // 復刻は、いちばんいいカードを最後に
    const combo = COMBO.map((f, i) => (kind === 'mei' && i === 2 ? 0 : f(cards))).filter(Boolean), total = round1(cards.reduce((a, c) => a + c.pts, 0) + combo.reduce((a, c) => a + c.p, 0));
    return { v: VER, kind, seed: seed >>> 0, god, cards, combo, total };
  }
  const bestOf = P => P.cards.slice().sort((a, b) => b.final - a.final || b.pts - a.pts)[0];
  // 合計の段：これまでに計算した20万パックの中で、上から何%か（通信がないときの順位の代わり）
  const BAND = { now: [[.1, 596], [1, 234], [5, 148], [15, 97], [35, 63], [60, 41]], old: [[.1, 682], [1, 324], [5, 216], [15, 141], [35, 85], [60, 53]], mei: [[.1, 591], [1, 390], [5, 294], [15, 228], [35, 172], [60, 132]] };
  const BNAME = ['伝説', '頂点', '全国制覇級', '甲子園級', '県の上位', '地方の実力派', 'これからの5校'], MNAME = ['伝説', '頂点', '全国制覇級', '優勝候補級', '四強級', '八強級', '初戦突破級']; // 名門パックは強い学校だけなので、段の名前を分ける
  function band(kind, total) { const B = BAND[kind] || BAND.now, i = B.findIndex(b => total >= b[1]); const k = i < 0 ? 6 : i, N = kind === 'mei' ? MNAME : BNAME; return { i: k, n: N[k], top: k < 6 ? B[k][0] : null, step: 7 - k, next: k ? { n: N[k - 1], at: B[k - 1][1] } : null }; }
  // 確定の段の出やすさ（20万パックを開けて数えた割合・%）。card：1枚あたり（昇格を含む）、base：1枚あたり（昇格なし。出場数だけで決まる段）、pack：1パックに1枚以上入る割合
  // light：光の色（白・青・金・虹）ごとの、SR以上・SSR以上・URが入る割合
  const STAT = {
    now: { card: [40.5, 31.5, 14.1, 8.1, 4, 1.8], base: [41.4, 35.7, 16.6, 3.5, 1.5, 1.3], pack: { sr: 53.3, ssr: 25.1, ur: 7.9 }, light: [[28, 5, 1], [70, 26, 3], [96, 84, 23], [100, 100, 100]] },
    old: { card: [36.9, 32.6, 17, 7.5, 3.5, 2.4], base: [39.9, 33.9, 17, 5.5, 2.1, 1.7], pack: { sr: 50.7, ssr: 25.3, ur: 10.8 }, light: [[25, 4, 1], [67, 24, 5], [96, 85, 33], [100, 100, 100]] },
    mei: { card: [0, 0, 45.3, 35.6, 14, 5.1], base: [0, 0, 79.7, 11.1, 5.5, 3.7], pack: { sr: 98.1, ssr: 64.7, ur: 22.5 }, light: [[93, 28, 4], [99, 55, 8], [100, 93, 29], [100, 100, 100]] }
  };
  // 得点の内訳。最後の行までの足し算が、かならず得点と同じになる
  function breakdown(c) {
    const L = [['甲子園の出場数', c.kos]], sum = () => round1(L.reduce((a, x) => a + x[1], 0)); if (c.ob) L.push(['プロに進んだOB', c.ob]); if (c.ob && c.mul !== 1) L.push([`甲子園に出ていない学校は、OBの点が${T.mulZero}倍`, round1(c.ob * (c.mul - 1))]); if (c.win) L.push(['甲子園の成績', c.win]); if (c.st) L.push([`復刻は、全体が${T.mulOld}倍`, round1(c.pts - sum())]); else if (sum() !== c.pts) L[L.length - 1][1] = round1(L[L.length - 1][1] + c.pts - sum()); return L.filter((x, i) => !i || x[1]);
  }
  const obPt = (k, i) => round1([0, 1, 4, 10, 24][k] * Math.pow(.5, i)), obRank = p => (p[2] === 4 ? 5 : p[2] === 3 && /王|最多|最優秀|最高|ベストナイン|ゴールデン|MVP|沢村|首位/.test(p[3]) ? 4 : p[2]); // カットインの色：1 青（プロ入り）・2 緑（主力）・3 赤（球宴）・4 金（タイトル）・5 虹（レジェンド）
  // 寸評：その学校の事実の文（詳しいデータの x。強い順）から、引くたびに違う1つを選ぶ。強い文ほど出やすい
  function fact(c, seed, i = 0) { const L = c.d && c.d.x; if (!L || !L.length) return ''; const u = rng((seed ^ Math.imul(i + 7, 0x85ebca6b)) | 0)(); return L[Math.floor(Math.pow(u, 1.5) * L.length)]; }
  // OBのいない学校は、カードの空いた所にもう1つ出す
  function fact2(c, a) { const L = c.d && c.d.x || [], i = L.indexOf(a); return L.length > 1 ? L[(i + 1) % L.length] : ''; }
  // めくる前の予告（0 なし・1 金・2 虹）。虹はURのときだけ。金はSSR以上のことが多いが、外れることもある
  function hint(P, i) { const f = P.cards[i].final, u = rng((P.seed ^ Math.imul(i + 1, 0x9E3779B1)) | 0)(); return f === 5 ? (u < .3 ? 2 : u < .75 ? 1 : 0) : f === 4 ? (u < .5 ? 1 : 0) : f === 3 ? (u < .12 ? 1 : 0) : u < .04 ? 1 : 0; }
  // 切れ目からもれる光の色（0 白・1 青・2 金・3 虹）。中身がよいほど、よい色が出やすい。虹はURのときだけ。ほかの色は外れることもある
  const LIGHT = [[.78, .21, .01, 0], [.42, .52, .06, 0], [.12, .43, .45, 0], [.04, .14, .4, .42]]; // R以下だけ・SRまで・SSRまで・UR入り
  function light(P) { const m = Math.max(...P.cards.map(c => c.final)); if (P.god) return m === 5 ? 3 : 2; const w = LIGHT[Math.max(0, m - 2)]; let u = rng((P.seed ^ 0x51ab37c5) | 0)(), k = 0; while (k < 3 && (u -= w[k]) >= 0) k++; return m < 5 && k > 2 ? 2 : k; }
  // 県ごとのしるし：引いた校数が、銅 5・銀 20・金 半分・全部
  const medal = (n, all) => (n >= all && all ? 4 : n >= Math.ceil(all / 2) && n >= 20 ? 3 : n >= 20 ? 2 : n >= 5 ? 1 : 0), toNext = (n, all) => [5, 20, Math.max(20, Math.ceil(all / 2)), all].map(x => Math.min(x, all)).find(x => x > n) || 0;
  const dayOf = (d = new Date()) => { const j = new Date(d.getTime() + 9 * 3600e3); return j.toISOString().slice(0, 10); };
  const daySeed = day => { let h = 2166136261; for (const c of 'pack' + day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const payload = (P, nick, day) => ({ v: VER, nick, kind: P.kind, day, seed: P.seed, ids: P.cards.map(c => c.id), total: P.total });
  const api = { VER, RAR, T, REGION, AREA, BAND, BNAME, rng, baseOf, finalOf, cardOf, load, draw, bestOf, band, dayOf, daySeed, payload, STAT, stat: k => STAT[k] || STAT.now, breakdown, obPt, obRank, hint, light, fact, fact2, medal, toNext, get: (kind, id) => objs[kind] && objs[kind].get(id), size: kind => (objs[kind] ? objs[kind].size : 0), all: kind => [...(objs[kind] || new Map()).values()] };
  root.PackCore = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
