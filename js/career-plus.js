// スカウト20年記：人とのつながりの出来事。4年後の再会・相手校の掘り出し物・代表合宿・宿敵・入団交渉・新助っ人・移籍・二世と弟
// ・乱数は js/career-core.js の rnd（S.rng）から引く。作った値はすべて S に入れて、そのまま保存できる形にする
// ・起きない年は何も出ない。1年に動ける回数は、ここでは増やさない
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js');
  const ER = () => root.CareerEra || require('./career-era.js'), DR = () => root.CareerDraft || require('./career-draft.js'), GC = () => root.GachaCore || require('./gacha-core.js'), AN = () => root.AmateurNames || require('./amateur-names.js');
  const SEA = () => root.CareerSea || require('./career-sea.js'), EN = () => root.CareerEndless || require('./career-endless.js');
  const rnd = S => C.rnd(S), sei = n => n.split(' ')[0], mei = n => n.split(' ')[1] || '', hit = (S, p) => rnd(S) < p;

  // ---------- 前の版の保存に、足りないものを入れる ----------
  function fix(S) {
    if (!Array.isArray(S.past)) S.past = []; if (!S.rv) S.rv = { t: C.pick(S, D.TEAMS.filter(t => t.name !== S.team)).name, on: 0, at: [], mk: {}, sus: {}, bl: null, w: 0, l: 0 }; if (S.kinAt === undefined) S.kinAt = Math.max(15, S.year + 1); if (S.aidAt === undefined) S.aidAt = Math.max(6, S.year + 1);
    if (S.base === undefined) S.base = 0; if (!S.moved) S.moved = []; if (!S.backs) S.backs = []; if (S.kin === undefined) S.kin = 0; if (S.off === undefined) S.off = null; if (S.aidL === undefined) S.aidL = null; if (S.aid === undefined) S.aid = null; if (S.tk === undefined) S.tk = null; return S;
  }
  // 年の初め。候補がそろった後に呼ぶ
  function year(S) { fix(S); S.tk = null; S.aid = null; S.aidL = null; S.off = null; S.backs = []; S.kin = 0; S.found = 0; back(S); kin(S); rivalYear(S); offer(S); aidYear(S); }
  // 作った候補を、その区分のいちばん目立たない選手と入れ替える
  function put(S, c) { const L = S.C.filter(x => x.cat === c.cat && !x.old && !x.kin).sort((a, b) => C.topOf(a) - C.topOf(b)), i = S.C.indexOf(L[0]); c.id = S.C[i].id; S.C[i] = c; return c; }

  // ---------- 高校で追いかけた選手が、大学や社会人で戻ってくる ----------
  const WAY = { hs: ['univ', 4], univ: ['corp', 2] };
  // ドラフトの後：指名されなかった選手と、進学を選んだ選手のうち、追いかけていた人を覚えておく（年に4人まで）
  function keep(S) {
    const got = S.draft ? S.draft.taken : {}, no = S.tk ? S.tk.no : [], L = S.C.filter(c => !c.f && (no.includes(c.id) || (c.sea === 2 && SEA().gone(S) && (c.lv > 0 || c.like > 20 || c.mk)) || (!got[c.id] && c.sea !== 2 && (c.lv > 0 || c.like > 20 || (c.pre && c.mk)) && WAY[c.cat]))).map(c => { const refused = no.includes(c.id); if (c.sea === 2) return { p: c, to: 'ind', at: hit(S, 0.6) ? S.year + 3 : 99, how: 'sea' }; let [to, n] = WAY[c.cat] || [c.cat, 1]; if (c.cat === 'hs' && !c.out && hit(S, 0.3)) [to, n] = ['corp', 3]; return { p: c, to, at: S.year + n, how: refused ? 'refuse' : c.out ? 'stay' : 'miss' }; }).filter(q => q.at <= C.YEARS || S.endless);
    L.sort((a, b) => (b.how === 'refuse') * 90 + (b.p.mk ? 30 : 0) + b.p.lv * 10 + b.p.like * 0.3 + C.topOf(b.p) - ((a.how === 'refuse') * 90 + (a.p.mk ? 30 : 0) + a.p.lv * 10 + a.p.like * 0.3 + C.topOf(a.p))); L.slice(0, 4).forEach(({ p: c, to, at, how }) => S.past.push({ id0: c.id0 || c.id, nm: c.nm, cat: c.cat, m: c.m, pos: c.pos, hand: c.hand, pref: c.pref, dna: c.dna, from: c.from, top: c.top, low: c.low, reach: c.reach, gr: c.gr, age: c.age, heart: c.heart, lv: c.lv, like: c.like, mk: c.mk ? 1 : 0, how, to, y: S.year, at, ...(c.kin ? { kin: c.kin } : {}) }));
  }
  function back(S) {
    const L = S.past.filter(p => p.at === S.year); S.past = S.past.filter(p => p.at > S.year); L.slice(0, 4).forEach(p => {
      const c = C.candidate(S, p.to, 0), u = rnd(S), g = u < 0.36 ? 'up' : u < 0.8 ? 'std' : 'down'; ['nm', 'm', 'pos', 'hand', 'dna', 'from', 'top', 'low', 'heart'].forEach(k => { c[k] = p[k]; }); c.age = p.age + (p.at - p.y); c.gr = p.gr === 'early' ? 'early' : 'std'; c.reach = C.clamp(p.reach + { up: 0.035, std: 0, down: -0.07 }[g], 0.74, 1.03); C.renow(S, c, { up: 0.02, std: 0, down: -0.07 }[g]); if (p.kin) c.kin = p.kin;
      c.lv = 1; if (p.how === 'sea') c.heart = { k: 'none' }; c.like = Math.round(p.how === 'refuse' ? 14 : C.clamp(8 + p.like * 0.55, 8, 72)); c.open = c.like >= C.LIKE.open ? 1 : 0; c.seen = 1; c.mk = p.mk; c.wait = 0; c.fame = Math.round(C.clamp((C.nowOf(c) - { univ: 55, corp: 61, ind: 60, hs: 41 }[p.to]) * 4 + { up: 34, std: 18, down: -6 }[g], 0, 100)); c.old = { y: p.y, n: p.at - p.y, cat: p.cat, pref: p.pref, how: p.how, g, lv: p.lv }; delete c.hd; if (p.id0) c.id0 = p.id0; put(S, c); S.backs.push(c.id);
    });
  }
  const OLD = {
    how: { stay: 'あのとき、進学を選んだ', miss: 'あのとき、どこからも指名がなかった', refuse: 'あのとき、うちの指名を断った', sea: 'あのとき、海を渡った' },
    g: { up: 'ひと回り大きくなって、戻ってきた', std: '試合に出続けて、ここまで来た', down: 'けがで、長く投げられなかった時期がある' },
    talk: { stay: '「高校のとき、来てくれましたよね。覚えています」', miss: '「指名がなかった日のことは、忘れていません。また来てくれたんですね」', refuse: '「あのときは、すみませんでした。もう一度、話を聞かせてください」', sea: '「向こうで3年やって、日本で野球がしたくなりました。まだ、席はありますか」' }
  };

  // ---------- 試合を見に行ったら、相手校にもう1人いた ----------
  const FIND = {
    b: { pow: 'お目当ての試合で、相手校の4番が、見たこともない高さの本塁打を打った。', meet: '相手校の3番だけが、4打席とも芯で捉えていた。', run: '相手校の1番が、内野ゴロを2本、安打にしてしまった。', def: '大敗した相手校で、1人だけ、矢のような送球を投げていた。', eye: '相手校の2番が、1打席に12球投げさせて、四球を選んだ。' },
    p: { vel: '最終回だけ投げた相手校の控え投手が、{kmh}km/hを出した。', pow: '点差のついた試合の最後に出てきた投手から、だれも前に飛ばせなかった。', con: '相手校の投手は、捕手のミットを一度も動かさずに試合を終えた。', sta: '相手校の投手は、延長に入ってから、球が速くなった。' }
  };
  function find(S, c) {
    if (S.found >= 2 || c.cat === 'corp' && S.turn < 2 || !hit(S, 0.22)) return null; const u = rnd(S), gem = u < 0.2, id = S.nid++, n = C.candidate(S, c.cat, id, gem ? { gem: () => true } : {}); n.pref = c.pref; n.fame = 2 + Math.floor(rnd(S) * 6); n.hid = 1; n.lv = 1; n.seen = 1; n.mk = 1; n.t0 = S.turn; n.place = C.pick(S, D.CATS[c.cat].places.filter(x => x !== D.CATS[c.cat].strong && (x !== '島の分校' || D.ISLES.includes(D.PREFS[c.pref].name))).concat(D.CATS[c.cat].places.length === 1 ? D.CATS[c.cat].places : []));
    if (gem) { n.gr = 'late'; n.reach = Math.max(n.reach, 0.95); } S.C.push(n); S.found++; C.titles(S); C.count(S, 'find'); return n.id;
  }
  const findText = c => FIND[c.m][c.top === 'vel' && c.now.kmh < 147 ? 'pow' : c.top].replace('{kmh}', c.now.kmh);

  // ---------- 代表合宿 ----------
  // 9月に一度。高校生3人と大学生2人をまとめて見る。木製バットと国際球に慣れるかどうかは、天井まで届くか（reach）の手がかり
  const WOOD = {
    bh: ['木製バットに替えて、詰まってばかりいた', '木製バットでも、大きくは変わらない', '木製バットで、かえって打球が伸びた'], bu: ['連戦の4試合目に、バットが出なくなった', '連戦でも、大きくは変わらない', '連戦の最後まで、振る力が落ちなかった'], p: ['国際球が滑って、制球を乱した', '国際球でも、大きくは変わらない', '国際球が、かえって手になじんだ']
  };
  const wood = c => { const [a, b] = c.cat === 'hs' ? [0.875, 0.945] : [0.91, 0.96]; return c.reach < a ? 0 : c.reach >= b ? 2 : 1; }, woodText = c => WOOD[c.m === 'p' ? 'p' : c.cat === 'hs' ? 'bh' : 'bu'][c.wood];
  const canCamp = S => S.phase === 'scout' && S.turn === C.TURNS - 1 && !S.done.camp;
  function camp(S) {
    if (!canCamp(S) || S.act < 1) return null; S.act--; S.done.camp = 1; C.count(S, 'camp'); const best = (cat, n) => S.C.filter(c => c.cat === cat && !c.out && !c.hid).sort((a, b) => b.fame + C.nowOf(b) * 0.5 - a.fame - C.nowOf(a) * 0.5).slice(0, n), L = [...best('hs', 3), ...best('univ', 2)];
    const list = L.map(c => { const up = c.lv < 2 ? C.look(S, c, 1) : 0; c.wood = wood(c); C.warm(S, c, 4); c.fame = C.clamp(c.fame + 9, 0, 100); return { id: c.id, up, lv: c.lv }; }); let mark = 0; if (S.rv.on) { const t = L.slice().sort((a, b) => b.fame - a.fame).find(c => !S.rv.mk[c.id]); if (t) { S.rv.mk[t.id] = 1; mark = t.id; } } return { kind: 'camp', list, mark };
  }

  // ---------- 宿敵 ----------
  const NM = '鷹取';
  function rivalYear(S) { const v = S.rv; if (v.t === S.team) v.t = C.pick(S, D.TEAMS.filter(t => t.name !== S.team)).name; v.mk = {}; v.sus = {}; v.bl = null; v.at = []; v.res = null; v.new = 0; if (!v.on && S.year >= 2) { v.on = 1; v.new = 1; } prowl(S); }
  // その時期に、宿敵が歩いている県（2つまで）と、目を付けた選手
  function prowl(S) {
    const v = S.rv; v.at = []; if (!v.on) return; const L = S.C.filter(c => !c.out && !(v.bl && v.bl.id === c.id)), w = c => Math.pow(1 + c.fame * 0.025 + (v.sus[c.id] || 0) * 1.4 + Math.max(0, C.topOf(c) - 72) * 0.12, 2); for (let i = 0; i < 2 && L.length; i++) { const c = C.weigh(S, L, w); if (!v.at.includes(c.pref)) v.at.push(c.pref); if (Object.keys(v.mk).length < 3 + S.turn && hit(S, 0.55)) v.mk[c.id] = 1; }
  }
  // 無名の選手に通うと、宿敵に気づかれる。同じ県に来ているときは、もっと気づかれやすい
  function near(S, c, r) {
    const v = S.rv; if (!v || !v.on || !r) return r; const here = v.at.includes(c.pref); v.sus[c.id] = Math.round(((v.sus[c.id] || 0) + (c.fame < 60 ? 1 : 0.4) + (here ? 1 : 0)) * 10) / 10; if (here) r.here = 1; if (v.bl && v.bl.id === c.id) { r.bait = 1; return r; } if (!v.mk[c.id] && v.sus[c.id] >= 3 && hit(S, 0.5)) { v.mk[c.id] = 1; r.smell = 1; } return r;
  }
  // 調査書に出す気配：0 なし・1 気づかれ始めた・2 目を付けられている
  const scent = (S, c) => (!S.rv || !S.rv.on ? 0 : S.rv.mk[c.id] ? 2 : (S.rv.sus[c.id] || 0) >= 2 ? 1 : 0);
  // ガセ：その選手に通うふりをして、宿敵に上の順位で獲らせる。通った回数が多いほど、信じる
  const lieRate = (S, c) => C.clamp(0.36 + (S.rv.sus[c.id] || 0) * 0.09 + ((c.vs || 0) + (c.vt || 0)) * 0.05 + (c.fame >= 45 ? 0.08 : 0), 0.3, 0.92), canLie = S => !!(S.rv && S.rv.on && S.phase === 'scout' && !S.rv.bl && S.act > 0);
  const baits = S => S.C.filter(c => c.seen && !c.out && !c.old && !c.kin && c.lv >= 1 && c.like < C.LIKE.love).sort((a, b) => seen(a) - seen(b)), seen = c => (c.lv >= 3 ? C.topOf(c) : c.lv === 2 ? 71 : 72 + c.id % 3);
  function lie(S, id) { const c = C.byId(S, id); if (!canLie(S) || !c) return null; S.act--; C.count(S, 'lie'); S.rv.bl = { id }; delete S.rv.mk[id]; S.rv.sus[id] = (S.rv.sus[id] || 0) + 1; return { id, p: lieRate(S, c) }; }
  // ドラフトの始まり：ガセを信じたかどうかと、何位で獲るか
  function aim(S) { const v = S.rv; if (!v || !v.bl) return; const c = C.byId(S, v.bl.id); if (!c || c.out || S.board.some(b => b && b.id === c.id && b.by === 'me')) { v.bl = null; return; } v.bl.ok = hit(S, lieRate(S, c)) ? 1 : 0; v.bl.r = hit(S, 0.4) ? 1 : 2; }
  // その球団から見た値打ちに足す分
  function pull(S, team, c) { let p = (c.hid ? (c.fame < 25 ? -9 : -4) : 0) + SEA().pull(S, team, c); const v = S.rv; if (v && v.on && team === v.t) { if (v.bl && v.bl.id === c.id) p += v.bl.ok && S.draft && S.draft.r >= v.bl.r ? 60 : -6; else if (v.mk[c.id]) p += 4.5; } return p; }
  const first = (S, team, lap) => { const v = S.rv; return v && v.on && v.t === team && lap === 0 && v.bl && v.bl.ok && v.bl.r === 1 && !S.draft.taken[v.bl.id] ? v.bl.id : null; };
  // ドラフトの後の勝ち負け（1年に、勝ちと負けが1つずつまで）
  function score(S) {
    const v = S.rv, d = S.draft; if (!v || !v.on || !d) return; const r = { win: null, lose: null }, rd = id => (d.log.find(x => x.id === id) || {}).r, mine = d.mine.find(p => v.mk[p.id] && p.by === 'me'), lost = d.log.find(x => x.team === v.t && (d.steal.includes(x.id) || S.board.some(b => b && b.id === x.id && b.by === 'me') || (C.byId(S, x.id).mk && C.byId(S, x.id).lv >= 2)));
    if (v.bl && v.bl.ok && d.taken[v.bl.id] === v.t && rd(v.bl.id) <= 2) r.win = { k: 'lie', id: v.bl.id, r: rd(v.bl.id), nm: C.byId(S, v.bl.id).nm }; else if (mine) r.win = { k: 'got', id: mine.id, nm: C.byId(S, mine.id).nm }; if (lost) r.lose = { id: lost.id, r: lost.r, nm: C.byId(S, lost.id).nm }; if (r.win) { v.w++; C.count(S, r.win.k === 'lie' ? 'liewin' : 'rvwin'); } if (r.lose) v.l++; v.res = r; return r;
  }

  // ---------- 入団交渉 ----------
  // こじれる見込み。順位や球団の希望に合わないときと、あまり会っていないとき
  const trouble = (S, c, round) => Math.max(C.refuse(S, c, round), c.like >= 75 ? 0 : c.like >= 60 ? 0.08 : c.like >= C.LIKE.open ? 0.16 : c.like >= 25 ? 0.3 : 0.42);
  const TK = {
    order: { t: '順位に、納得していない', q: '「もっと上で呼ばれると思っていました」。本人は、下を向いたまま話した。', op: [['順位の理由と、1年目の使い方を話す', 0.52, 'talk'], ['背番号と契約金を、上積みする', 0.74, 'cond'], ['日を改めて、もう一度会いに行く', 0.36, 'visit']] },
    mlb: { t: 'いつかは、海を渡りたい', q: '「活躍したら、メジャーへ行かせてくれますか」。まっすぐ、こちらの目を見て聞いた。', op: [['7年目が終わったら送り出すと、約束する', 0.82, 'vow'], ['まず日本でいちばんになろうと話す', 0.5, 'talk'], ['日を改めて、もう一度会いに行く', 0.42, 'visit']] },
    team: { t: '別の球団に、行きたかった', q: '「小さいころから、{team}に入るのが夢でした」。言葉が続かない。', op: [['うちで活躍して、見返そうと話す', 0.5, 'talk'], ['背番号と契約金を、上積みする', 0.58, 'cond'], ['日を改めて、もう一度会いに行く', 0.4, 'visit']] },
    home: { t: '家族のそばを、離れたくない', q: '「祖母の具合が悪くて、遠くへは行きにくいんです」。家族も、黙っている。', op: [['家族が会いに来られる段取りを、紙に書く', 0.6, 'talk'], ['契約金を、上積みする', 0.55, 'cond'], ['日を改めて、もう一度会いに行く', 0.42, 'visit']] },
    parent: { t: '親御さんが、反対している', q: '「野球で食べていける人は、ほんのひと握りでしょう」。母親が、契約書を押し返した。', op: [['引退した後の道まで、紙に書いて渡す', 0.62, 'talk'], ['契約金を、上積みする', 0.46, 'cond'], ['日を改めて、もう一度会いに行く', 0.44, 'visit']] },
    school: { t: '高校の監督が、首を振った', q: '「体がまだできていない。いま行かせるのは早い」。監督は、大学を勧めている。', op: [['3年間の育成の計画を、見せる', 0.64, 'talk'], ['本人の背番号を、いい番号にする', 0.44, 'cond'], ['監督に、もう一度頭を下げに行く', 0.46, 'visit']] },
    firm: { t: '会社の内定を、もらっている', q: '「春から働く会社が決まっています。裏切ることになりませんか」。', op: [['会社へ、一緒にあいさつに行く', 0.64, 'talk'], ['契約金を、上積みする', 0.52, 'cond'], ['日を改めて、もう一度会いに行く', 0.4, 'visit']] },
    corp: { t: '会社への義理が、立たない', q: '「けがをした年も、会社は待ってくれました。来年の都市対抗まで、残るべきかと」。', op: [['会社の監督に、一緒に頭を下げに行く', 0.66, 'talk'], ['契約金を、上積みする', 0.5, 'cond'], ['日を改めて、もう一度会いに行く', 0.42, 'visit']] },
    last: { t: '家族に、止められている', q: '「25歳を過ぎたら野球はやめると、約束していたんです」。', op: [['3年だけ預けてほしいと、家族に話す', 0.62, 'talk'], ['契約金を、上積みする', 0.6, 'cond'], ['日を改めて、もう一度会いに行く', 0.42, 'visit']] }
  };
  const kindOf = (S, c, r0) => (r0 > 0.05 ? { first: 'order', two: 'order', team: 'team', east: 'home', west: 'home', mlb: 'mlb' }[c.heart.k] : null) || { hs: c.id % 2 ? 'parent' : 'school', univ: 'firm', corp: 'corp', ind: 'last' }[c.cat];
  // ドラフトの直後：自分が推薦した選手のうち、こじれた交渉（年に2人まで）。気持ちが固まっている選手は、すぐに決まる
  function talks(S) {
    const me = S.draft.mine.filter(p => C.duty(S, p)), z = me.find(p => C.byId(S, p.id).sea === 2), L = me.filter(p => p !== z).map(p => { const c = C.byId(S, p.id), r0 = C.refuse(S, c, p.r), t = trouble(S, c, p.r); return { id: p.id, r: p.r, k: kindOf(S, c, r0), t, on: hit(S, t) }; }).filter(q => q.on).sort((a, b) => b.t - a.t).slice(0, z ? 1 : 2).map(q => ({ id: q.id, r: q.r, k: q.k, n: 0, st: 'ask', used: [] })); if (z) L.unshift(SEA().open(S, z)); S.tk = { L, i: 0, no: [], cost: 0 }; return S.tk;
  }
  const word = (c, k) => ({ ...TK[k], q: TK[k].q.replace('{team}', c.heart.team || '別の球団') });
  const odds = (S, q, i) => { const c = C.byId(S, q.id), [, b, w] = TK[q.k].op[i]; return C.clamp(b + (c.like - 30) / 220 + (w === 'visit' ? c.like / 260 : 0) + q.n * 0.08 + S.rank * 0.02, 0.12, 0.95); };
  // 自分の言葉：相手の心配に答えているかを、言葉で見る（この端末の中だけ）
  const SAY = [/家族|両親|お母|お父|ご両|祖母/, /監督|先生|会社|恩/, /責任|約束|必ず|守る|誓/, /育て|計画|二軍|3年|三年|体(を|が)|けが|怪我/, /背番号|契約|条件|お金/, /一緒|何度|会い|見て(き|い)|最初/, /一軍|1年目|開幕|出番|起用|主力|エース|4番/, /引退|将来|その後|仕事|進学|大学/], FITS = { mlb: [2, 7, 6], order: [4, 6, 5], team: [2, 5, 6], home: [0, 5, 2], parent: [0, 2, 7], school: [1, 3, 2], firm: [1, 5, 7], corp: [1, 5, 2], last: [0, 2, 6] };
  function reply(S, i, text) {
    const T = S.tk, q = T.L[T.i], c = C.byId(S, q.id); let p, kind = 'talk'; if (text !== undefined) { const n = SAY.filter((re, k) => re.test(text) && !FITS[q.k].includes(k)).length, f = FITS[q.k].filter(k => SAY[k].test(text)).length; p = C.clamp(0.34 + f * 0.17 + Math.min(1, n) * 0.05 + (text.length >= 24 ? 0.05 : 0) + (c.like - 30) / 220 + q.n * 0.08, 0.12, 0.95); q.hit = f; } else { p = odds(S, q, i); kind = TK[q.k].op[i][2]; q.used.push(i); } if (kind === 'cond') T.cost += 2;
    const ok = hit(S, p); q.n++; q.how = kind; q.st = ok ? 'ok' : q.n >= 2 ? 'no' : 'more'; if (ok) C.warm(S, c, 8); if (q.st === 'no') T.no.push(q.id); C.count(S, ok ? 'tkok' : 'tkng'); return q;
  }

  // ---------- 新助っ人の特命（6年目から、2〜3年に一度） ----------
  const F1 = 'ジェイク ルイス マルコ ディエゴ ブランドン カルロス トレバー ラファエル ネイサン オスカー ハビエル コーディ ダリル エミリオ ウェイド'.split(' '), F2 = 'ハートウェル グリンドル ウェザビー モンテリオ オルダーソン ブラックストーン ヴィラロボ フェアチャイルド ストーンブリッジ エスカミーヤ ホリングワース ペントレロ ロッシーニョ ダンフィールド サルダリアガ クレイバーン ウィンタース タルボッティ メンデリーニ'.split(' '), LG = ['米国3A', 'ドミニカ冬季リーグ', 'メキシカンリーグ'];
  const EYE = {
    b: [['外へ逃げる球に、3打席続けて手を出した', '新しい土地に移るたび、最初の3か月は打てていない', '直球しか待っていない。変化球の話をすると黙った'], ['落ちる球は、見送れたり、振ったり', '環境が変わった年も、数字はそれほど落ちていない'], ['落ちる球を、最後まで見送った', '初めての球場でも、1打席目から芯で捉えた', '毎晩、日本の投手の動画を見ている']],
    p: [['ボールが替わると、指先の感覚がなくなると話した', '走者が出ると、別人のように球が乱れる', '投げる間隔が長い。日本の審判に急かされそうだ'], ['日本のボールでも、投げた球は悪くない', '走者を背負うと、少しだけ球が浮く'], ['日本のボールを渡すと、10分で変化球を投げ分けた', '走者がいても、投げる間隔が変わらない', '日本の打者の映像を、自分から見たがった']]
  };
  // 代理人の売り文句。同じ年の3人が、同じことを言わない
  const BOAST = {
    b: { pow: ['昨年、いちばん遠くまで飛ばした男だ', '看板を3回壊した。修理代はうちが払った', '詰まった当たりが、スタンドに入る'], meet: ['三振をしない。バットに当てる天才だ', 'どの方向にも打てる。守る側が困っていた', '調子の悪い月が、1年で1度もなかった'], run: ['一塁に出たら、もう二塁にいる', '内野ゴロが、半分は安打になる', '三塁打の数は、リーグでいちばんだ'], def: ['どこでも守る。守備だけで金が取れる', '抜けたと思った打球が、全部アウトになる', 'この男の所へ打つと、客が帰り支度を始める'], eye: ['四球で歩く。塁にいる時間がいちばん長い', '審判より、ストライクゾーンを知っている', 'ボール球を振った記憶が、本人にない'] },
    p: { vel: ['{kmh}km/hを、毎日投げられる', '{kmh}km/hだ。球場の計測器を疑われた', 'ミットの音で、隣の球場の客が振り向く'], pow: ['直球が来ると分かっていても、打てない', '去年、折ったバットは40本を超えた', '捕手のミットが、1年で3つ壊れた'], con: ['四球を出さない。1試合100球で終わる', '構えた所から、ミットが動かない', '目をつぶっても、外角の低めに投げられる'], sta: ['1年に200回投げた。壊れない', '8回になると、球が速くなる', '登板の翌日も、走っている'] }
  };
  function aidYear(S) { if (S.year < S.aidAt || S.year < 6 || S.rank < 1 || (S.year > C.YEARS && !S.endless)) return; S.aidAt = S.year + 2 + Math.floor(rnd(S) * 2); const real = new Set(C.db.realNames || []), names = new Set(), said = new Set(); S.aidL = C.shuffle(S, [2, 1, 0]).map((g, i) => { let nm; do nm = `${C.pick(S, F1)}・${C.pick(S, F2)}`; while (nm.split('・').some(x => names.has(x)) || real.has(nm)); /* 同じ年の3人は、姓も名も重ねない */ nm.split('・').forEach(x => names.add(x)); const p = import1(S, g, i, nm, said); said.add(BOAST[p.m][p.top].find(t => t.replace('{kmh}', p.dna.kmh || '') === p.boast)); return p; }); }
  // g：日本に合うか（2 合う・1 ふつう・0 合わない）。素質は、OB・MLB組・今の上のほうの選手から。合わない人ほど、代理人の話は景気がいい
  function import1(S, g, i, nm, said = new Set()) {
    const q = C.roll(S, 'ind', { elite: 1 }), a = q.dna, o = { m: q.m, pos: q.pos, dna: a }, fit = g === 2 ? C.range(S, 0.95, 1.01) : g ? C.range(S, 0.86, 0.93) : C.range(S, 0.72, 0.82), avg = o.m === 'b' ? { meet: 71, pow: 72, run: 72, def: 63, eye: 70 } : { pow: 78, con: 73, sta: 70, vel: 78 }, top = D.KEYS[o.m].filter(k => !(o.pos !== '先発' && k === 'sta')).sort((x, y) => a[y] - avg[y] - a[x] + avg[x])[0], big = C.ovr(o.m, o.pos, a);
    return { i, nm, ...o, from: q.from, g, fit: +fit.toFixed(3), top, age: 25 + Math.floor(rnd(S) * 9), lg: C.pick(S, LG), pay: Math.round((0.8 + Math.max(0, big - 70) * 0.16 + (g === 0 ? 1.3 : g === 1 ? 0.5 : 0) + rnd(S) * 0.8) * 10) / 10, boast: C.pick(S, BOAST[o.m][top].filter(t => !said.has(t))).replace('{kmh}', a.kmh || ''), eye: C.pick(S, EYE[o.m][g]) };
  }
  function hire(S, i) { const p = (S.aidL || [])[i]; if (!p) return null; S.aid = { ...p, y: S.year }; S.aidL = null; C.count(S, 'aid'); return S.aid; }
  // 1年の結果。t：3 大当たり・2 主力・1 期待ほどではない・0 途中で帰国
  function aidSeason(S) {
    const p = S.aid; if (!p) return null; const v = {}; Object.keys(p.dna).forEach(k => { v[k] = k === 'kmh' ? Math.round(p.dna.kmh - (1 - p.fit) * 18) : k === 'em' ? p.dna.em * p.fit : Math.round(p.dna[k] * p.fit); }); if (p.m === 'p') v.vel = C.velOf(v.kmh);
    const x = root.CareerSeason ? root.CareerSeason.play({ ...S, al: [], get rng() { return S.rng; }, set rng(n) { S.rng = n; } }, { id: 0, nm: p.nm, m: p.m, pos: p.pos, cat: 'corp', gr: 'std', y: S.year, age: p.age, dna: v, now: v, reach: 1, rk: 1, T: {}, tot: {}, war: 0, best: null, log: [], st: 'act' }) : { war: 0, line: '', titles: [] };
    const t = x.war >= 5.2 || (x.war >= 4 && x.titles.length) ? 3 : x.war >= 2.2 ? 2 : x.war >= 0.7 ? 1 : 0; return (p.res = { t, war: x.war, line: x.line, title: x.titles[0] || '', x });
  }
  const AID = [['6月に帰国した', -7], ['期待ほどではなかった', -2], ['主力になった', 5], ['大当たりだった', 11]];

  // ---------- ほかの球団からの誘い ----------
  const friend = S => Object.entries(S.pals || {}).filter(([t, n]) => t !== S.team && n >= 3).sort((a, b) => b[1] - a[1])[0] || null;
  // 節目（8〜10年目・14〜16年目）に、実績があって、付き合いの深い球団があるとき
  function offer(S) { if (S.endless && S.year > 20) { if (S.year - (S.offY || S.signY || 0) < 9 || S.trust < 60 || rnd(S) >= .3) return; const f = friend(S); if (!f) return; S.offY = S.year; S.off = { t: f[0], k: 'up', rank: Math.min(D.RANKS.length - 1, S.rank + 1), pay: Math.min(Math.max(30000, S.pay), Math.round((S.pay + Math.min(3000, S.pay * .3)) / 10) * 10), n: f[1] }; return; } const w = S.year >= 8 && S.year <= 10 ? 1 : S.year >= 14 && S.year <= 16 ? 2 : 0; if (!w || (S.offed || 0) >= w || S.trust < 60 || S.pts < [0, 70, 170][w]) return; const f = friend(S); if (!f) return; S.offed = w; S.off = { t: f[0], k: 'up', rank: Math.min(D.RANKS.length - 1, S.rank + 1), pay: Math.round(S.pay * 1.3 / 10) * 10, n: f[1] }; }
  // 契約が切れたとき：付き合いの深い球団があれば、1度だけ拾ってもらえる
  function rescue(S) { if (S.saved || S.over !== 'fired' || S.year >= C.YEARS) return null; const f = friend(S); return f ? { t: f[0], k: 'save', rank: Math.max(0, S.rank - 1), pay: Math.max(500, Math.round(S.pay * 0.8 / 10) * 10), n: f[1] } : null; }
  function move(S, o) {
    const was = S.team; S.moved.push({ y: S.year, from: was, to: o.t, k: o.k }); S.al.forEach(a => { if (!a.tm) a.tm = was; }); S.team = o.t; S.rank = o.rank; S.pay = o.pay; S.trust = o.k === 'save' ? 48 : 66; S.bad = {}; S.off = null; S.pals[was] = Math.max(S.pals[was] || 0, 3); delete S.pals[o.t]; S.mates = { old: 1, data: 1, roman: 1 }; S.owe = {}; S.men = null; S.staff = [];
    // 監督・同僚・後輩は、新しい球団の人になる
    D.MATES.forEach(m => { const L = D.CREW[m.id], i = L.indexOf(S.crew[m.id].n); S.crew[m.id] = { n: L[(i + 1) % L.length], y: S.year }; }); S.kid = { i: (S.kid ? S.kid.i + 1 : 0) % D.KIDS.length, exp: 0, y: S.year }; const g = S.mgr.i; ER().newMgr(S, C.pick(S, D.MGRS.map((_, k) => k).filter(k => k !== g))); S.mgrNew = null;
    if (o.k === 'save') { S.saved = 1; S.over = null; S.base = S.year; S.phase = 'review'; } else { S.base = S.year - 1; if (S.rv.t === S.team) S.rv.t = C.pick(S, D.TEAMS.filter(t => t.name !== S.team)).name; S.act = C.actsOf(S, S.turn); S.fund = C.rankOf(S).fund; } C.count(S, 'move'); return S;
  }

  // ---------- 教え子の息子と、年の離れた弟 ----------
  const ok5 = a => a.y <= 5 && (a.war >= 6 || Object.keys(a.T || {}).length > 0);
  function kin(S) {
    const en = S.endless && S.year > 20; if (S.year < S.kinAt || S.year < 15 || (!en && (S.cnt.kin || 0) >= 2)) return; const used = S.kinOf || (S.kinOf = []), L = [...S.al.filter(en ? a => EN().parent(S, a) && S.year - a.y <= 34 : ok5).map(a => ({ a, bad: 0 })), ...S.other.filter(a => (en ? S.year - a.y >= 14 : a.y <= 5) && (a.war >= 10 || a.fish) && a.why !== 'gase').map(a => ({ a, bad: 1 }))].filter(q => !used.includes(q.a.id)).sort((p, q) => p.bad - q.bad || (en ? EN().gen(q.a) - EN().gen(p.a) : 0) || q.a.war - p.a.war); if (!L.length) return; const { a, bad } = L[0], age = a.age + S.year - a.y, k = age >= 39 ? 'son' : 'bro'; used.push(a.id); S.kinAt = en ? EN().kinAt(S) : S.year + 2; C.count(S, 'kin');
    const c = C.candidate(S, 'hs', 0), q = C.roll(S, 'hs', { elite: 1, m: a.m }), dna = { ...q.dna }, keys = D.KEYS[a.m], best = keys.filter(x => x !== 'eye').sort((x, y) => a.dna[y] - a.dna[x]).slice(0, 2); best.forEach(x => { dna[x] = Math.max(dna[x], Math.round(a.dna[x] * 0.98)); if (x === 'vel') dna.kmh = Math.max(dna.kmh, a.dna.kmh - 1); }); if (a.m === 'p') dna.vel = C.velOf(dna.kmh);
    // 名前は、名字が同じ。1字を分けた名前があれば、それを付ける
    const M = AN().lists().mei.filter(x => x.length >= 2 && x.length <= 3 && x !== mei(a.nm)), sh = M.filter(x => [...mei(a.nm)].some(h => !/[太郎斗介之]/.test(h) && x.includes(h))), full = x => `${sei(a.nm)} ${x}`, free = x => !C.taken(S, full(x)), T = C.shuffle(S, sh.filter(free)).concat(C.shuffle(S, M.filter(free)).slice(0, 5)); if (T[0]) { c.nm = full(T[0]); C.claim(S, c.nm); }
    Object.assign(c, { m: a.m, pos: a.m === 'p' ? (a.pos === '先発' ? '先発' : q.pos) : a.pos, hand: hit(S, 0.6) ? a.hand : c.hand, dna, from: [...new Set([a.from[0], q.from[0]])], pref: a.pref, gr: 'early', reach: C.range(S, 0.96, 1.02), wait: 0, heart: { k: 'none' }, seen: 1, tip: 1, mk: 1, lv: 1, like: bad ? 38 : 56, open: bad ? 0 : 1, kin: { id: a.id, nm: a.nm, k, bad, ...(en && k === 'son' && EN().gen(a) > 1 ? { g: EN().gen(a) + 1, gn: a.kin.nm } : {}) } }); if (['捕手', '二塁', '三塁', '遊撃'].includes(c.pos)) c.hand = '右';
    C.renow(S, c, 0.02); C.marks(c); c.fame = Math.round(C.clamp((C.nowOf(c) - 41) * 4.2 + 26, 30, 88)); delete c.hd; put(S, c); S.kin = c.id;
  }
  const KIN = { son: ['息子', '父', '親子二代'], bro: ['弟', '兄', '兄弟二代'] };
  const kinSay = c => (c.kin.bad ? `「${KIN[c.kin.k][1]}が言っていました。あのとき、もう一度会いに来てほしかったと」` : `「${KIN[c.kin.k][1]}から聞いています。スカウトさんには、昔、本当にお世話になったって」`);

  root.CareerPlus = { fix, year, keep, OLD, find, findText, wood, woodText, canCamp, camp, NM, prowl, near, scent, lieRate, canLie, baits, lie, aim, pull, first, score, trouble, talks, word, odds, reply, SAY, hire, aidSeason, AID, friend, rescue, move, KIN, kinSay };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerPlus;
})(typeof window !== 'undefined' ? window : globalThis);
