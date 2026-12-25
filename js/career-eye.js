// スカウト20年記：自分の目。見立て（どこまで育つかの予想の幅）・寸評・育成方針・当たり外れの記録・球団の色
// ・見立ては、試合を見るほど幅が狭くなるが、外れることもある。外れたかどうかは、教え子の記録に残る
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js');
  const mix = (id, k) => { let h = 2166136261 ^ k; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

  // ---------- 見立て ----------
  const CLS = [['二軍どまり', 0], ['控え', 62.5], ['一軍の常連', 66], ['主力', 70], ['球界の顔', 74.5]], rank = v => { let i = 0; CLS.forEach((c, k) => { if (v >= c[1]) i = k; }); return i; }, word = v => CLS[rank(v)][0];
  const MEAN = { hs: 0.91, univ: 0.94, corp: 0.97, ind: 0.93 }, LV = [0, 4.2, 2.6, 1.3], HALF = { hs: [0, 6.6, 5.2, 4], univ: [0, 4.8, 3.6, 2.3], corp: [0, 4.4, 3.2, 2.2], ind: [0, 5.6, 4.4, 3.4] };
  // 返す：{ lo, hi, lv }。いちばんいい年の力（総合）が、この間に入りそうだという予想
  function guess(c) { if (!c.lv) return null; const mid = C.topOf(c) * MEAN[c.cat] + { hs: 2.5, univ: 1.6, corp: 1.2, ind: 3.8 }[c.cat] + (mix(c.id, 7) - 0.5) * 2 * LV[c.lv] + (c.wood === 2 ? 1.8 : c.wood === 0 ? -2.6 : 0), h = HALF[c.cat][c.lv]; return { lo: Math.round((mid - h) * 10) / 10, hi: Math.round((mid + h) * 10) / 10, lv: c.lv }; }
  const text = g => (rank(g.lo) === rank(g.hi) ? word(g.lo) : `${word(g.lo)}〜${word(g.hi)}`);
  // 当たり外れ：hit 的中・over 見立て以上・miss 見立て違い・null まだ分からない
  const settled = (S, a) => a.bloom || a.st !== 'act' || S.year - a.y >= { hs: 7, univ: 5, corp: 3, ind: 5 }[a.cat];
  const judge = (S, a) => { if (!a.est || a.pk === undefined || !settled(S, a)) return null; const v = Math.round(a.pk); return v < Math.round(a.est.lo) ? 'miss' : v > Math.round(a.est.hi) ? 'over' : 'hit'; }; // 画面に出す整数で比べる（グラフの幅と、判定が食い違わないように）
  const record = S => { const o = { n: 0, hit: 0, over: 0, miss: 0 }; S.al.forEach(a => { const j = judge(S, a); if (j) { o.n++; o[j]++; } }); return o; };
  const JD = { hit: '的中', over: '見立て以上', miss: '見立て違い' };

  // ---------- 寸評 ----------
  // 伸びるかどうかの手がかり。だいたい当たるが、4人に1人は外れる
  const SAY = {
    up: ['最後まで残って、1人で練習していた', '言われたことを、次の日には直してくる', '負けた試合の後ほど、質問が増える', '道具の手入れに、いちばん時間をかける', '自分の弱い所を、自分から話した', '雨の日も、同じ時間に走っている'],
    dn: ['練習の半分は、しゃべっている', 'うまくいかない日は、すぐ顔に出る', '夏になると、決まって体重が落ちる', '才能だけで、ここまで来た', '同じ失敗を、3試合続けた', '褒められた日だけ、よく動く'],
    late: ['背が、まだ伸びている', '去年までは、補欠だった', '体が細い。3年後には別人だろう', '野球を始めて、まだ4年だという', '自分の力の出し方を、まだ知らない'],
    early: ['体は、もう大人だ', '中学のころから、同じ姿で活躍していた', 'いまが、いちばんいい時かもしれない', '年上の中に入っても、見劣りしない'],
    mid: ['あいさつの声が、いちばん大きい', '仲間に、いちばん頼られている', 'よくも悪くも、波がない', 'おにぎりを、試合前に4つ食べる', '打席でもマウンドでも、表情が変わらない', '勝っても負けても、最後に帰る']
  };
  function comment(c) { const [a, b] = { hs: [0.88, 0.94], univ: [0.915, 0.955], corp: [0.955, 0.985], ind: [0.9, 0.955] }[c.cat], u = mix(c.id, 3), real = c.reach >= b ? 'up' : c.reach < a ? 'dn' : c.gr === 'late' ? 'late' : c.gr === 'early' ? 'early' : 'mid', K = Object.keys(SAY), k = u < 0.75 ? real : K[Math.floor(mix(c.id, 5) * K.length)], L = SAY[k]; return L[Math.floor(mix(c.id, 11) * L.length)]; }

  // ---------- 育成方針 ----------
  // now：早くから一軍で使う。slow：体ができるまで待つ。合うかどうかは、早熟か晩成かで決まる
  const PLAN = { now: '即戦力', slow: 'じっくり' }, def = a => (a.cat === 'hs' || a.cat === 'ind' ? 'slow' : 'now'), FIT = { now: { late: -0.045, std: -0.014, early: 0.006 }, slow: { late: 0.026, std: 0.012, early: -0.008 } };
  function settle(S) { S.al.forEach(a => { if (a.y !== S.year || a.pd) return; if (!a.pl) a.pl = def(a); a.reach = Math.round(C.clamp(a.reach + (FIT[a.pl][a.gr] || 0), 0.74, 1.04) * 1000) / 1000; a.pd = 1; }); }
  const speed = (a, t) => (a.pl === 'now' && t < 3 ? [0.2, 0.16, 0.08][t] : a.pl === 'slow' && t < 2 ? -0.05 : 0);
  function planNote(S, a) { const j = judge(S, a); if (!a.pl || !j) return ''; return a.pl === 'now' ? (a.gr === 'late' ? (j === 'miss' ? '体ができる前に使い、伸びきらなかった' : '早くから使われたが、自分の力で伸びた') : a.gr === 'early' ? '早くから使われて、そのまま伸びた' : j === 'miss' ? '一軍の壁に、早く当たりすぎた' : '一軍で揉まれて、伸びた') : (a.gr === 'late' ? (j === 'miss' ? '待ったが、開かなかった' : '待ったかいがあった。体ができてから、一気に伸びた') : a.gr === 'early' ? '二軍で待たせた分、出番が遅れた' : j === 'miss' ? '二軍で体を作ったが、壁を越えられなかった' : '二軍で体を作ってから、上がってきた'); }

  // ---------- 球団の色（このゲームの中での設定） ----------
  const big = c => c.lv >= 1 && Math.max(...C.keys(c).filter(k => k !== 'sta').map(k => c.dna[k])) >= 82, home = (S, c) => D.PREFS[c.pref].region === D.PREFS[D.prefIndex(C.teamOf(S).home)].region;
  const RULE = {
    ready: [c => c.cat === 'univ' || c.cat === 'corp', 5], pit: [c => c.m === 'p', 4], data: [c => c.lv >= 3, 6], bat: [c => c.m === 'b' && c.lv >= 1 && c.dna.meet >= 73, 5], def: [c => c.lv >= 1 && (c.m === 'p' ? c.dna.con >= 75 : c.dna.def >= 69), 5], hs: [c => c.cat === 'hs', 5], hsp: [c => c.m === 'p' && (c.cat === 'hs' || c.cat === 'ind'), 6], one: [big, 5], ik: [(c, s) => s === 5, 10], local: [(c, s, S) => home(S, c), 6], star: [(c, s) => s === 0 && c.fame >= 60, 8], pow: [c => c.m === 'b' && c.lv >= 1 && c.dna.pow >= 76, 6]
  };
  const color = S => D.COLOR[S.team], tint = (S, c, slot) => { const q = color(S); if (!q) return 0; const [f, v] = RULE[q.k]; return f(c, slot, S) ? v : 0; };

  root.CareerEye = { CLS, rank, word, guess, text, judge, settled, record, JD, comment, PLAN, def, settle, speed, planNote, color, tint };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerEye;
})(typeof window !== 'undefined' ? window : globalThis);
