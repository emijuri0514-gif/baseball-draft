// スカウト20年記：球団の順位。毎年のリーグ戦の順位・CS・日本シリーズと、20年の移り変わり
// ・自分の球団は、4〜6位になりやすい弱めの戦力から始まる。教え子の働き（勝利への貢献）が、そのまま順位を押し上げる
// ・乱数は S.rng と分ける（S.pn.g）。順位の計算を足しても、候補や成績の流れは変わらない
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), T = D.TEAMS.map(t => t.name), idx = n => T.indexOf(n), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = p => { p.g = (p.g + 0x6D2B79F5) | 0; let t = Math.imul(p.g ^ p.g >>> 15, 1 | p.g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, norm = p => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(p); return (u - 3) / Math.sqrt(.5); };
  const WEAK = -5.5, LIFT = 17, HALF = 24; // 自分が担当する球団の地力、教え子の貢献でどこまで伸びるか（勝ち数）、その伸び方
  const lift = w => (w > 0 ? LIFT * (1 - Math.exp(-w / HALF)) : 0);
  function init(S) { const p = S.pn = { v: 1, g: (S.names.length * 7919 + S.team.length * 104729 + (S.rng | 0)) | 0, b: [], h: [], me: [] }; p.b = T.map(() => Math.round(norm(p) * 50) / 10); own(p, S.team, 1); return p; }
  // その球団を担当している（していた）。地力は弱めで落ち着く
  function own(p, team, first) { const i = idx(team); if (p.me.includes(i)) return; p.me.push(i); if (first || p.b[i] > -2) p.b[i] = first ? WEAK - 1 : Math.min(p.b[i], WEAK + 2); }
  let last = []; const wins = t => last[idx(t)] || 0; // いちばん新しく計算した年の、全球団の勝ち数（成績を勝ち数に合わせるのに使う。保存はしない）
  // 1年ぶん。gain：{ 球団の番号: 教え子などの貢献 }
  function year(p, y, ti, gain) {
    p.b = p.b.map((v, i) => { const m = p.me.includes(i) ? WEAK : 0; return Math.round((m + (v - m) * .80 + norm(p) * 2.9) * 10) / 10; }); const st = p.b.map((v, i) => v + norm(p) * 3.3 + lift(gain[i] || 0)), rank = [], win = []; const beat = (a, b, e = 0) => rnd(p) < 1 / (1 + Math.exp(-(st[a] - st[b] + e) / 9)); const champ = [0, 6].map(o => { const L = [0, 1, 2, 3, 4, 5].map(k => k + o), av = L.reduce((s, k) => s + st[k], 0) / 6, Q = L.slice().sort((a, b) => st[b] - st[a]); Q.forEach((k, r) => { rank[k] = r + 1; win[k] = Math.round(clamp(69.5 + (st[k] - av) * .95, 44, 97)); }); for (let r = 1; r < 6; r++) if (win[Q[r]] >= win[Q[r - 1]]) win[Q[r]] = win[Q[r - 1]] - 1; const f = beat(Q[1], Q[2], 2) ? Q[1] : Q[2]; return beat(Q[0], f, 7) ? Q[0] : f; }), jp = beat(champ[0], champ[1]) ? champ[0] : champ[1]; last = win; const dr = 2 + Math.floor(rnd(p) * 5), e = { y, t: ti, k: rank.join(''), j: jp, w: win[ti], l: 143 - dr - win[ti], d: dr, c: jp === ti ? 3 : champ.includes(ti) ? 2 : rank[ti] <= 3 ? 1 : 0 }; p.h.push(e); return e;
  }
  const rankOf = (e, i) => +e.k[i];
  // 途中から始める保存データ：これまでの年を、残っている貢献の記録から作る
  function fix(S) { if (S.pn && S.pn.v === 1) return S.pn; const first = (S.moved || []).length ? S.moved[0].from : S.team, now = S.team; S.team = first; const p = init(S); S.team = now; let t = first; (S.hist || []).forEach(q => { (S.moved || []).forEach(m => { if ((m.k === 'save' ? m.y + 1 : m.y) === q.y) { t = m.to; own(p, t); } }); const e = year(p, q.y, idx(t), { [idx(t)]: q.w || 0 }); e.n = 0; e.v = Math.round((q.w || 0) * 10) / 10; e.o = 1; }); own(p, now); return p; }

  // シーズンの結果。L：教え子 [{ a, x }]、O：ほかの球団へ行った選手
  function season(S, L, O) {
    const p = fix(S); own(p, S.team); const g = {}, add = (t, v) => { const i = idx(t); if (i >= 0) g[i] = (g[i] || 0) + v; }; L.forEach(({ a, x }) => add(a.tm || S.team, Math.max(0, x.war))); O.forEach(({ a, x }) => { if (a.team !== S.team) add(a.team, Math.max(0, x.war) * .5); });
    const ti = idx(S.team), prev = p.h.length ? p.h[p.h.length - 1] : null, was = prev && prev.t === ti ? rankOf(prev, ti) : 0, e = year(p, S.year, ti, g), r = rankOf(e, ti);
    // 主力：野手は9人、先発6人・救援3人まで
    const mine = L.filter(q => !q.a.tm && q.x.war >= 1).sort((a, b) => b.x.war - a.x.war), bat = mine.filter(q => q.a.m === 'b').slice(0, 9), sp = mine.filter(q => q.a.pos === '先発').slice(0, 6), rp = mine.filter(q => q.a.m === 'p' && q.a.pos !== '先発').slice(0, 3); e.n = bat.length + sp.length + rp.length; e.v = Math.round(L.reduce((s, q) => s + (q.a.tm ? 0 : Math.max(0, q.x.war)), 0) * 10) / 10;
    if (r === 1 || e.c === 3) L.forEach(q => { if (!q.a.tm && q.x.war >= .5) q.a.vc = (q.a.vc || 0) + 1; }); const old = p.h.slice(0, -1).filter(h => h.t === ti);
    return { r, was, w: e.w, l: e.l, d: e.d, c: e.c, n: e.n, nb: bat.length, np: sp.length + rp.length, v: e.v, up: was >= 4 && r <= 3 ? 1 : 0, first: r === 1 && !old.some(h => rankOf(h, ti) === 1) ? 1 : 0, core: mine.slice(0, 5).map(q => q.a.id) };
  }
  // 査定に足す分
  function bonus(q) { const it = [], core = q.n >= 3; let pt = 0; if (q.r === 1) { it.push([core ? '教え子を核に、リーグ優勝' : 'リーグ優勝', core ? 4 : 2]); pt += core ? 4 : 1; } if (q.c === 3) { it.push(['日本一', core ? 3 : 1]); pt += core ? 3 : 1; } if (q.up && q.r > 1 && q.n >= 2) { it.push(['Aクラスに浮上', 2]); pt += 1; } return { it, pt }; }
  const END = ['', 'CSで敗退', '日本シリーズで敗退', '日本一'], label = q => (q.c === 3 ? (q.r === 1 ? 'リーグ優勝・日本一' : `${q.r}位から日本一`) : q.r === 1 ? 'リーグ優勝' : q.r <= 3 ? `${q.r}位（Aクラス）` : `${q.r}位（Bクラス）`);
  // 移籍していれば、古巣も並べる。返す：[{ t 球団, c 色, P:[[年, 順位, 日本一か]], now }]
  function lines(S) { const p = fix(S), ids = []; p.h.forEach(h => { if (!ids.includes(h.t)) ids.push(h.t); }); if (!ids.includes(idx(S.team))) ids.push(idx(S.team)); return ids.map(i => ({ t: T[i], c: D.TEAMS[i].color, now: T[i] === S.team ? 1 : 0, P: p.h.map(h => [h.y, rankOf(h, i), h.j === i ? 1 : 0, h.t === i ? 1 : 0]) })); }
  // 20年の折れ線。上が1位
  function graph(S) {
    const o0 = S.endless ? Math.max(0, S.year - 20) : 0 /* 永年契約：直近の20年だけを描く */, L = lines(S).map(q => (o0 ? { ...q, P: q.P.filter(v => v[0] > o0).map(v => [v[0] - o0, ...v.slice(1)]) } : q)).filter(q => !o0 || q.now || q.P.some(v => v[3])).sort((a, b) => a.now - b.now), W = 360, H = 176, x0 = 26, x1 = 350, y0 = 16, y1 = 150, X = y => x0 + (x1 - x0) * (y - 1) / 19, Y = r => y0 + (y1 - y0) * (r - 1) / 5, flag = (x, y, c, j) => `<g transform="translate(${x.toFixed(1)} ${(y - 3).toFixed(1)})"><path d="M0 0V-11" stroke="#1b1712" stroke-width="1.300"/><path d="M0-11L9-8 0-5z" fill="${j ? '#c8961e' : c}" stroke="#1b1712" stroke-width=".7"/></g>`;
    return `<svg class="pgr" viewBox="0 0 ${W} ${H}" role="img" aria-label="順位の移り変わり"><rect x="${x0 - 6}" y="${y0 - 9}" width="${x1 - x0 + 12}" height="${(y1 - y0) / 2 + 9}" fill="#efe4c4"/>${[1, 2, 3, 4, 5, 6].map(r => `<path d="M${x0 - 6} ${Y(r)}H${x1 + 6}" stroke="#cdbf9f" stroke-width=".8"/><text x="13" y="${Y(r) + 4}" text-anchor="middle" font-size="11.500" font-weight="${r === 1 ? 800 : 500}" fill="#5b5040">${r}位</text>`).join('')}${[1, 5, 10, 15, 20].map(y => `<text x="${X(y)}" y="169" text-anchor="${y === 20 ? 'end' : 'middle'}" dx="${y === 20 ? 9 : 0}" font-size="11" fill="#5b5040">${y + o0}年目</text>`.replace(/(\d+)年目</, (m, n) => (y === 1 || y === 20 ? m : `${n}<`))).join('')}${L.map(q => { const P = q.P, a = q.now ? 1 : .75; return `<path d="${P.map((v, i) => `${i ? 'L' : 'M'}${X(v[0]).toFixed(1)} ${Y(v[1]).toFixed(1)}`).join('')}" fill="none" stroke="${q.c}" stroke-width="${q.now ? 3 : 1.8}" stroke-linejoin="round" opacity="${a}"${q.now ? '' : ' stroke-dasharray="4 3"'}/>${P.map(v => `<circle cx="${X(v[0]).toFixed(1)}" cy="${Y(v[1]).toFixed(1)}" r="${q.now ? 3.2 : 2}" fill="${v[3] ? q.c : '#f6efdd'}" stroke="${q.c}" stroke-width="1.200"/>`).join('')}${P.filter(v => v[3] && (v[1] === 1 || v[2])).map(v => flag(X(v[0]), Y(v[1]), q.c, v[2])).join('')}`; }).join('')}</svg>`;
  }
  const count = S => { const p = fix(S), o = { v: 0, j: 0, a: 0, n: p.h.length }; p.h.forEach(h => { const r = rankOf(h, h.t); if (r === 1) o.v++; if (h.c === 3) o.j++; if (r <= 3) o.a++; }); return o; };
  root.CareerPennant = { wins, fix, season, bonus, label, END, lines, graph, count, own: (S, t) => own(fix(S), t) };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerPennant;
})(typeof window !== 'undefined' ? window : globalThis);
