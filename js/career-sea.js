// スカウト20年記：日本のプロを選ばず、海を渡ると決めた高校生・大学生。強行指名と、3回の入団交渉
// ・c.sea：1 本人だけが決めている（話を聞くと分かる）・2 10月に会見で表明した
// ・S.usa：その年の1人 { id, L（それでも1位で指名する、ほかの球団）, res（どうなったか） }。選手はすべて架空
// ・交渉の針（q.m）は、見てきた回数・信頼・指名した順位から始まる。3回の話で動かし、最後の返事はその針から決まる。どれだけ動かしても、断られることはある
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js');
  const ER = () => root.CareerEra || require('./career-era.js'), PL = () => root.CareerPlus || require('./career-plus.js');
  const hit = (S, p) => C.rnd(S) < p, MAX = 3;

  function fix(S) { if (S.usaAt === undefined) S.usaAt = S.year > 1 ? S.year + 1 : 2 + Math.floor(C.rnd(S) * 2); if (S.usa === undefined) S.usa = null; return S; }
  // 年の初め：3〜4年に一度、その年のいちばん上のほうの高校生か大学生が、海を渡ると決めている
  function year(S) {
    fix(S); S.usa = null; if (S.year < S.usaAt) return; const want = hit(S, 0.62) ? 'hs' : 'univ', L = S.C.filter(c => !c.old && !c.kin && !c.hid && ['hs', 'univ'].includes(c.cat) && C.topOf(c) >= 75).sort((a, b) => (b.cat === want) - (a.cat === want) || C.topOf(b) - C.topOf(a)); if (!L.length) return;
    const c = L[Math.min(L.length - 1, Math.floor(C.rnd(S) * 2))]; c.heart = { k: 'sea' }; c.wait = 0; c.sea = 1; c.fame = Math.round(Math.max(c.fame, C.range(S, 72, 92))); S.usa = { id: c.id, L: [], res: null }; S.usaAt = S.year + 3 + Math.floor(C.rnd(S) * 2);
  }
  // 10月：記者会見で表明する。同僚は推しから外し、ほかの球団はほとんど手を引く（1位で行く球団が、出ることもある）
  function announce(S) {
    const u = S.usa, c = u && C.byId(S, u.id); if (!c || c.sea !== 1) return null; c.sea = 2; c.seen = 1; c.fame = Math.max(c.fame, 88); Object.keys(S.fav || {}).forEach(k => { S.fav[k] = S.fav[k].filter(i => i !== c.id); });
    D.TEAMS.forEach(t => { if (t.name !== S.team && u.L.length < 2 && hit(S, 0.026)) u.L.push(t.name); }); Object.keys(S.leak || {}).forEach(t => { if (S.leak[t] === c.id && !u.L.includes(t)) delete S.leak[t]; }); return c.id;
  }
  const on = c => c.sea === 2, now = S => (S.usa && C.byId(S, S.usa.id) && on(C.byId(S, S.usa.id)) ? C.byId(S, S.usa.id) : null);
  // その球団から見た値打ちに足す分と、1巡目の最初にこの選手へ行く球団
  const pull = (S, team, c) => (!on(c) ? 0 : S.usa && S.usa.L.includes(team) ? 2 : -34), first = (S, team, lap) => (lap === 0 && S.usa && S.usa.L.includes(team) && !S.draft.taken[S.usa.id] ? S.usa.id : null);

  // ---------- 入団交渉 ----------
  const LOW = [0, 0, 12, 20, 28, 28, 45]; // 1位でないと、本気だと思われない
  const start = (S, c, r) => Math.round(C.clamp(12 + c.like * 0.3 + c.lv * 4 + Math.min(6, (c.vt || 0) * 1.5) + (S.vow && S.vow.id === c.id ? 5 : 0) - LOW[r || 1], 2, 70));
  const word = m => (m >= 50 ? '話は聞いてくれる' : m >= 38 ? '気持ちは固い' : m >= 26 ? '苦しい' : m >= 14 ? 'かなり苦しい' : 'ほとんど望みがない');
  const odds = m => C.clamp((m - 45) / 65, 0.03, 0.82);
  // 材料：t 言うこと・g 針の動き・n 材料の有り無し・a 本人の様子
  const CARD = {
    home: { t: 'ご両親の心配を、先に全部聞く', g: (S, c) => 4 + c.like * 0.15, n: (S, c) => `信頼 ${c.like}` },
    doc: { t: '日本で育ってから渡る道を、資料にして渡す', g: (S, c) => 5 + c.lv * 4.4, n: (S, c) => (c.lv ? `視察${c.lv}回ぶんの材料がある` : '見ていないので、材料がない') },
    low: { t: '向こうで苦しむ弱点を、正直に話す', g: (S, c) => (c.lv >= 3 || c.lowOpen ? 17 : c.lv === 2 ? 7 : -4), n: (S, c) => (c.lv >= 3 || c.lowOpen ? (c.low ? `弱点は${D.LABEL[c.m][c.low]}だと分かっている` : '弱点まで見てきた') : 'まだ、弱点をつかんでいない') },
    mgr: { t: '監督と2人で、会いに行く', g: (S, c) => 11 + (v => (v > 0 ? 7 : v < 0 ? -6 : 0))(ER().taste(S, c)), n: (S, c) => (v => `${ER().mgrOf(S).n}監督の${v > 0 ? '好みに合う' : v < 0 ? '好みとは違う' : '好みは、ふつう'}`)(ER().taste(S, c)) },
    cond: { t: 'いい背番号と契約金を、用意する', g: () => 6, n: () => '球団からの信頼 −2' },
    vow: { t: '7年目が終わったら送り出すと、契約書に書く', g: () => 22, n: () => 'そのころ、主力のまま抜けることになる' }
  };
  // 話した後の、本人のひと言。[効いたとき, あまり効かなかったとき]
  const SAY = {
    home: ['「父も母も、最後まで席を立ちませんでした」', '「家のことまで話せる間柄では、ないと思います」'], doc: ['「ここまで調べた人は、向こうの球団にもいませんでした」', '「どこかで読んだことのある話ですね」'], low: ['「弱点を言ってくれたのは、あなただけです」', '「それは、僕のことじゃないと思います」'],
    mgr: ['「監督さんが来てくれるとは、思いませんでした」', '「監督さんの話は、よく分かりました」'], cond: ['「お金のことで決めるつもりは、ないんです」', '「お金のことで決めるつもりは、ないんです」'], vow: ['「その約束、書いてもらえるんですか」', '「その約束、書いてもらえるんですか」'], free: ['「その言葉を、家に持って帰ります」', '「……ありがとうございます」']
  }, saidOf = q => SAY[q.last][q.g >= 10 ? 0 : 1];
  const menu = q => (q.n === 0 ? ['home', 'doc', 'cond'] : [...(q.n === 1 ? ['low', 'mgr'] : ['vow']), ...['doc', 'home', 'mgr', 'low', 'cond'].filter(k => !q.used.includes(k))].filter((k, i, L) => L.indexOf(k) === i && !q.used.includes(k)).slice(0, 3));
  const HEAR = [[14, '表情が、変わった。メモを取り始めた。'], [8, 'うなずきながら、最後まで聞いていた。'], [3, '黙って聞いていた。気持ちまでは、読めない。'], [-99, '首を、横に振った。']];
  const open = (S, p) => ({ id: p.id, r: p.r, k: 'sea', n: 0, st: 'ask', used: [], m: start(S, C.byId(S, p.id), p.r), log: [] });
  function move(S, q, g) { const v = Math.round(g + C.gauss(S) * 1.6), was = q.m; q.g = g; q.m = C.clamp(q.m + v, 0, 118); q.n++; q.st = 'said'; q.d = q.m - was; q.t = HEAR.find(x => v >= x[0])[1]; q.log.push(q.d); return q; }
  function say(S, q, k) { const c = C.byId(S, q.id); if (q.st !== 'ask' || !menu(q).includes(k)) return null; q.used.push(k); q.last = k; if (k === 'cond') S.tk.cost += 2; if (k === 'vow') q.how = 'vow'; C.count(S, 'seasay'); return move(S, q, CARD[k].g(S, c)); }
  // 自分の言葉：約束・育て方・何度も会うこと・その先の話に触れているかを見る（この端末の中だけ）
  function free(S, q, text) { if (q.st !== 'ask') return null; const P = PL(), f = [2, 3, 5, 6, 7].filter(k => P.SAY[k].test(text)).length + (/メジャー|アメリカ|海|世界|夢/.test(text) ? 1 : 0); q.last = 'free'; return move(S, q, 2 + Math.min(3, f) * 5 + (text.length >= 24 ? 2 : 0)); }
  // 次の回へ。2回目の前に、アメリカの球団も会いに来る
  function next(S, q) { if (q.st !== 'said' || q.n >= MAX) return null; if (q.n === 1) { q.us = 4 + Math.floor(C.rnd(S) * 5); q.m = Math.max(0, q.m - q.us); } else q.us = 0; q.st = 'ask'; return q; }
  function answer(S, q) { if (q.n < MAX || q.st !== 'said') return null; const ok = hit(S, odds(q.m)); q.st = ok ? 'ok' : 'no'; if (ok) C.warm(S, C.byId(S, q.id), 15); else S.tk.no.push(q.id); C.count(S, ok ? 'seaok' : 'seang'); return q; }
  // 確かめ用・1年を任せたとき用：いちばん針が動く材料を選んで、最後まで進める
  function run(S, q) { const c = C.byId(S, q.id); while (q.st === 'ask' || (q.st === 'said' && q.n < MAX)) { if (q.st === 'said') next(S, q); say(S, q, menu(q).slice().sort((a, b) => CARD[b].g(S, c) - CARD[a].g(S, c))[0]); } return answer(S, q); }

  // ドラフトの後始末。ほかの球団が指名したときは、そこでの交渉の結果も決める（海を渡った選手は、「よその球団へ行った選手」に入れない）
  function settle(S) {
    const u = S.usa, c = now(S); if (!c || u.res) return u && u.res; const d = S.draft, t = d.taken[c.id], by = d.log.find(x => x.id === c.id); if (!t) u.res = { k: 'none' }; else if (t === S.team) u.res = { k: S.tk && S.tk.no.includes(c.id) ? 'no' : 'ok', r: by.r }; else u.res = { k: hit(S, 0.5) ? 'otherOk' : 'otherNo', t, r: by.r }; u.res.nm = c.nm; u.res.cat = c.cat; return u.res;
  }
  const gone = S => !!(S.usa && S.usa.res && ['no', 'none', 'otherNo'].includes(S.usa.res.k));
  const news = S => { const r = S.usa && S.usa.res; return !r || r.k === 'ok' || r.k === 'no' ? '' : { none: `どこも指名せず、${r.nm}は海を渡った`, otherOk: `${r.t}が強行指名した${r.nm}は、交渉の末に入団した`, otherNo: `${r.t}が強行指名した${r.nm}は、入団を断って海を渡った` }[r.k]; };

  root.CareerSea = { MAX, fix, year, announce, on, now, pull, first, start, word, odds, saidOf, CARD, menu, open, say, free, next, answer, run, settle, gone, news };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerSea;
})(typeof window !== 'undefined' ? window : globalThis);
