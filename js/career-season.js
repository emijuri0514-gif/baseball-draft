// スカウト20年記：教え子の1年の成績、契約更改（査定）、昇進、二つ名、引退
// ・成績は能力値ガチャと同じ143試合の計算（js/gacha-core.js）に、その年の能力と、一軍でどれだけ出られるか（share）を掛けたもの
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js'), GC = root.GachaCore || require('./gacha-core.js'), EN = () => root.CareerEndless || require('./career-endless.js');
  const clamp = C.clamp, f3 = v => v.toFixed(3).replace(/^0/, '');
  // その年の一軍での出番（0〜1）。一軍の主力はおよそ70
  const share = (a, v) => { const o = C.ovr(a.m, a.pos, v); return a.m === 'b' ? clamp((o - 61.5) / 7, 0, 1) : clamp((o - (a.pos === '先発' ? 62 : 62.5)) / 6.5, 0, 1); };
  const partsOf = (m, v) => (m === 'b' ? ['meet', 'pow', 'run', 'def', 'eye'] : ['pow', 'con', 'sta', 'vel']).map(k => ({ key: k, val: v[k], em: k === 'eye' ? v.em : undefined, kmh: k === 'vel' ? v.kmh : undefined }));
  const SUM = { b: ['g', 'h', 'hr', 'rbi', 'sb', 'ab'], p: ['g', 'w', 'l', 'sv', 'hld', 'so'] };
  const lineP = (pos, x) => `${x.g}登板 防御率${x.era.toFixed(2)} ${pos === '先発' ? `${x.w}勝${x.l}敗` : pos === '抑え' ? (x.hld ? `${x.sv ? `${x.sv}セーブ ` : ''}${x.hld}ホールド` : `${x.sv}セーブ`) : `${x.hld}ホールド`}`;
  // 1人の1年。a：教え子（または、ほかの球団へ行った選手）
  function play(S, a) {
    const t = S.year - a.y, rnd = () => C.rnd(S), form = (a.jump === S.year ? 2.5 : clamp(C.gauss(S) * 1.4, -4, 4)) + (a.glad && t < 2 ? 0.8 : 0), v = C.at(a, t, form), o = C.ovr(a.m, a.pos, v), age = a.age + t, x = { yr: S.year, t, age, v, o: Math.round(o * 10) / 10, war: 0, titles: [], line: '', ev: [] };
    a.pk = Math.max(a.pk || 0, x.o); a.nw = x.o; let s = share(a, v); if (s < 0.12) s = 0; if (s && rnd() < 0.1) { s *= 0.25 + rnd() * 0.4; x.hurt = 1; }
    // 育成の選手は、支配下に上がるまで一軍に出られない
    if (a.ik && !a.up) { if (o >= 62.5 || (t >= 2 && o >= 60.5 && rnd() < 0.4)) { a.up = S.year; a.no2 = jersey(S, 37, 99, 'no2'); x.ev.push('up'); } else s = 0; }
    if (s) {
      const soft = partsOf(a.m, v).map(p => (a.m === 'b' && p.key === 'meet' && p.val < 60 ? { ...p, val: 60 - (60 - p.val) * 0.4 } : p)), q = a.m === 'b' ? GC.simulateBatter(soft, rnd) : GC.simulatePitcher(soft, a.pos, rnd, true), r = q.raw, n = k => Math.round((r[k] || 0) * s), lev = a.pos === '先発' ? 1 : clamp((o - 65) / 6, 0, 1);
      if (a.m === 'b') { Object.assign(x, { g: Math.round(143 * s), ab: n('ab'), h: n('h'), hr: n('hr'), rbi: n('rbi'), sb: n('sb'), ops: r.ops }); x.avg = x.ab ? x.h / x.ab : 0; x.war = s * ((r.ops - 0.63) * 21 + (v.def - 60) * 0.05 + (v.run - 66) * 0.02 + (a.pos === '捕手' || a.pos === '遊撃' ? 0.7 : 0)); x.line = `${x.g}試合 打率${f3(x.avg)} ${x.hr}本 ${x.rbi}打点${x.sb >= 15 ? ` ${x.sb}盗塁` : ''}`; }
      else { Object.assign(x, { g: Math.round(r.g * s), w: n('w'), l: n('l'), sv: Math.round(r.sv * s * lev), hld: Math.round(r.hld * s * lev), so: n('so'), ip: Math.round(r.ip * s), era: r.era }); x.war = a.pos === '先発' ? s * ((3.75 - r.era) * r.ip / 85 + r.ip / 210) : s * ((3.4 - r.era) * r.ip / 42 + (r.sv + r.hld) * lev * 0.022); x.line = lineP(a.pos, x); }
      x.war = Math.round(clamp(x.war, -0.6, 9) * 10) / 10; if (s >= 0.86) x.titles = q.titles.map(k => k.replace(/^\S+\s/, '')).filter(k => !(a.pos !== '先発' && lev < 1 && /セーブ|中継ぎ/.test(k)) && (/三冠|沢村|トリプル/.test(k) || rnd() < 0.62)); // ほかの球団の選手と争うぶん、条件を満たしても取れない年がある
      SUM[a.m].forEach(k => { a.tot[k] = (a.tot[k] || 0) + (x[k] || 0); });
      // 新人王：初めて一軍の主力になった年（入団5年以内）
      if (!a.rk && s >= 0.5) { a.rk = 1; if (t <= 4 && x.war >= 2.2 && rnd() < 0.42) x.titles.unshift('新人王'); if (t > 0) x.ev.push('reg'); }
      if (!a.bloom && C.curve(a, t) >= 0.99 && x.war >= 3) { a.bloom = S.year; x.ev.push('bloom'); }
    }
    x.titles.forEach(k => { a.T[k] = (a.T[k] || 0) + 1; }); a.war = Math.round((a.war + x.war) * 10) / 10; if (s && (!a.best || x.war > a.best.war)) a.best = { yr: x.yr, age, war: x.war, line: x.line };
    a.log.push({ y: x.yr, w: x.war, l: x.line, ...(x.titles.length ? { T: x.titles } : {}) }); if (!s) a.idle = (a.idle || 0) + 1; else a.idle = 0;
    // 大記録と、引退・戦力外
    const club = a.m === 'b' ? a.tot.h >= 2000 : a.tot.w >= 200 || a.tot.sv >= 250; if (club && !a.club) { a.club = S.year; x.ev.push('club'); }
    if (age >= 41 || (age >= 35 && s < 0.35) || (a.idle >= 3 && t >= (a.cat === 'hs' ? 6 : 3))) { a.st = 'ret'; a.end = S.year; x.ev.push(age >= 33 ? 'retire' : 'cut'); }
    // メジャー志望：7年目が終わって一軍の主力なら、海を渡る（送り出すと約束していれば必ず）
    if (a.mj && a.st === 'act' && t >= 6 && age <= 31 && x.war >= 3 && !a.team && (a.mj === 2 || rnd() < 0.35)) { a.st = 'sea'; a.end = S.year; x.ev.push('sea'); } return x;
  }

  // ---------- 査定 ----------
  // 球団が、在籍 y 年目のスカウトに求める教え子の貢献（勝利への貢献の合計）
  const demand = y => [0, 0, 0.4, 1.1, 2.2, 3.7, 5.6, 7.7, 10.3, 12.9, 15.5, 18, 20.6, 23.2, 25.5, 27.9, 30, 32.1, 33.9, 35.6, 37.1][Math.min(y, 20)];
  // 同じ年の同じタイトルは、1人だけ。いちばん数字のいい選手に残す（三冠王を獲った選手は、3つの部門とも優先）
  const BEST = { 首位打者: x => x.avg, 本塁打王: x => x.hr, 打点王: x => x.rbi, 盗塁王: x => x.sb, 最高出塁率: x => x.ops, 最多勝: x => x.w, 最優秀防御率: x => -x.era, 最多奪三振: x => x.so, 最多セーブ: x => x.sv, 最優秀中継ぎ: x => x.hld, 'ゴールデン・グラブ賞': x => x.v && x.v.def };
  // タイトルを1つ取り消す（その年の表示・通算の数・年ごとの記録をそろえる）
  function drop({ a, x }, k) { if (!x.titles.includes(k)) return; x.titles = x.titles.filter(t => t !== k); if (!a) return; if (a.T[k] > 1) a.T[k]--; else delete a.T[k]; const g = a.log[a.log.length - 1]; if (g && g.T) { g.T = g.T.filter(t => t !== k); if (!g.T.length) delete g.T; } }
  // 投手の成績を、チームの勝ち数に合わせる。1人ずつ別々に計算しているので、抑えや先発が何人もいると、合計が勝ち数を超えてしまう
  // ・セーブ：合計は勝ち数の56〜66%まで。数の多い1人が抑えを務め、ほかの抑えはその前の回を投げて、ホールドが付く
  // ・先発の勝ち負け・ホールド：合計が多すぎる年だけ、同じ割合で減らす
  // ・貢献（war）は変えない。だから順位の計算は今までと同じ
  function level(S, E) {
    const PN = root.CareerPennant || require('./career-pennant.js'), by = {}; E.forEach(q => { if (q.t && q.x.g && q.x.era !== undefined) (by[q.t] = by[q.t] || []).push(q); });
    Object.entries(by).forEach(([t, P]) => {
      const W = PN.wins(t); if (!W) return; const was = new Map(P.map(q => [q, [q.x.w, q.x.l, q.x.sv, q.x.hld]])), cl = P.filter(q => q.pos === '抑え' && q.x.sv).sort((p, q) => q.x.sv - p.x.sv || q.x.war - p.x.war);
      let left = Math.round(W * (0.56 + ((S.year * 37 + t.length * 11 + W * 7) % 11) / 100)); cl.forEach((q, i) => { const n = Math.min(q.x.sv, left); left -= n; if (i) q.x.hld += Math.round((q.x.sv - n) * 0.9); q.x.sv = n; });
      const fit = (L, k, max) => { const sum = L.reduce((s, q) => s + q.x[k], 0); if (sum <= max) return; let rest = max; const R = L.map(q => { const v = q.x[k] * max / sum, n = Math.floor(v); rest -= n; q.x[k] = n; return [v - n, q]; }).sort((p, q) => q[0] - p[0]); for (let i = 0; i < rest && i < R.length; i++) R[i][1].x[k]++; }, sp = P.filter(q => q.pos === '先発');
      fit(sp, 'w', Math.round(W * 0.8)); fit(sp, 'l', Math.round((139 - W) * 0.85)); fit(P.filter(q => q.pos !== '先発'), 'hld', Math.round(W * 1.9));
      P.forEach(q => { const { a, x } = q, o = was.get(q), d = ['w', 'l', 'sv', 'hld'].map((k, i) => [k, x[k] - o[i]]).filter(v => v[1]); if (!d.length) return; x.line = lineP(q.pos, x); if (x.sv < 36) drop(q, '最多セーブ'); if (x.w < 13) { drop(q, '最多勝'); drop(q, '沢村賞'); } if (!a) return;
        d.forEach(([k, v]) => { a.tot[k] += v; }); const g = a.log[a.log.length - 1]; if (g && g.y === x.yr) g.l = x.line; if (a.best && a.best.yr === x.yr) a.best.line = x.line; if (a.club === S.year && a.tot.w < 200 && a.tot.sv < 250) { delete a.club; x.ev = x.ev.filter(v => v !== 'club'); } });
    });
  }
  function oneEach(E) {
    const by = {}; E.forEach(e => e.x.titles.forEach(k => (by[k] = by[k] || []).push(e))); Object.entries(by).forEach(([k, L]) => { if (L.length < 2) return; const pt = e => (e.x.titles.includes('三冠王') && /首位打者|本塁打王|打点王/.test(k) ? 1e6 : 0) + ((BEST[k] && BEST[k](e.x)) || 0) * 100 + e.x.war, top = L.slice().sort((p, q) => pt(q) - pt(p))[0];
      L.forEach(e => { if (e !== top) drop(e, k); }); });
  }
  // ドラフトの結果が、査定にどう響くか。[理由, 点]
  function draftItems(S, signed) {
    const out = [], add = (t, v) => out.push([t, v]), mine = (signed.ok || []).map(id => S.al.find(a => a.id === id)), own = mine.filter(a => a.how !== 'seen'), f2 = own.filter(a => a.fit === 2).length, f1 = own.filter(a => a.fit === 1).length;
    if (f2) add('補強ポイント①に応えた', 6); if (f1) add('補強ポイント②に応えた', 3); if (!f2 && !f1) add('補強ポイントに応えていない', -3); if (!mine.length) add('担当した選手が1人も入団していない', -5); (signed.no || []).forEach(() => add('入団を断られた', -5)); if (mine.some(a => a.r === 1) && S.draft && S.draft.solo) add('1位を単独で指名できた', 3); if (S.vow && S.draft) { if (S.draft.taken[S.vow.id] === S.team) add('公言どおり1位を獲得した', 3); else add('公言した1位を逃した', -3); }
    // 海を渡ると決めた選手の、強行指名の結果
    const us = S.usa && S.usa.res; if (us && us.k === 'ok') add('海を渡る選手を、逆転で入団させた', 9); if (us && us.k === 'no' && us.r === 1) add('1位の枠を、使い切れなかった', -3);
    return out;
  }
  // part：前の版の保存に残っている「見てきただけの選手」（how：seen）の働きは、半分に数える
  function season(S, signed) {
    const E = root.CareerEra || require('./career-era.js'); E.fix(S); (root.CareerEye || require('./career-eye.js')).settle(S); E.burst(S); const act = S.al.filter(a => a.st === 'act'), L = act.map(a => ({ a, x: play(S, a) })), O = S.other.filter(a => a.st === 'act').map(a => ({ a, x: play(S, a) })), PL = root.CareerPlus || require('./career-plus.js'), part = a => (a.tm ? 0 : a.how === 'seen' ? 0.5 : 1); const ad = PL.aidSeason(S), PN = root.CareerPennant || require('./career-pennant.js'), pn = PN.season(S, L, O); // 球団の順位（js/career-pennant.js）
    level(S, [...L.map(q => ({ ...q, t: q.a.tm || S.team, pos: q.a.pos })), ...O.map(q => ({ ...q, t: q.a.team, pos: q.a.pos })), ...(ad && ad.x ? [{ x: ad.x, t: S.team, pos: S.aid.pos }] : [])]); if (ad && ad.x) { ad.line = ad.x.line; } oneEach([...L, ...O, ...(ad && ad.x ? [{ x: ad.x }] : [])]); if (ad && ad.x) { ad.title = ad.x.titles[0] || ''; delete ad.x; } const W = Math.round(L.reduce((s, q) => s + q.x.war * part(q.a), 0) * 10) / 10, items = [], add = (t, v) => { v = Math.round(v); if (v) items.push([t, v]); };
    // ドラフト
    const mine = (signed.ok || []).map(id => S.al.find(a => a.id === id)), own = mine.filter(a => a.how !== 'seen'), f2 = own.filter(a => a.fit === 2).length, f1 = own.filter(a => a.fit === 1).length; draftItems(S, signed).forEach(([t, v]) => add(t, v));
    // 入団交渉と、宿敵との勝ち負け
    if (S.tk && S.tk.cost) add('契約金を上積みした', -S.tk.cost); const vr = S.rv && S.rv.res; if (vr && vr.win) add(vr.win.k === 'lie' ? `宿敵の${PL.NM}に、ガセをつかませた` : `宿敵の${PL.NM}が狙う選手を、先に獲った`, vr.win.k === 'lie' ? 4 : 2); if (vr && vr.lose) add(`宿敵の${PL.NM}に、出し抜かれた`, -2);
    if (ad) add(`新助っ人の${S.aid.nm.split('・')[0]}が、${PL.AID[ad.t][0]}`, PL.AID[ad.t][1]);
    // 教え子の働き。球団を移った後は、新しい球団での年数で求められる量を決め、前の球団に残した教え子は数えない
    const ten = S.year - (S.base || 0), need = S.endless ? EN().need(S, ten, demand) : demand(ten), diff = W - need; if (ten > 1) add(`教え子の貢献は${W.toFixed(1)}${L.some(q => part(q.a) === 0.5 && q.x.war > 0) ? '（見てきた選手は半分）' : ''}。求められた${need.toFixed(1)}${diff >= 0 ? 'を上回った' : 'に届かない'}`, clamp(diff * (diff > 0 ? 1.5 : 1.9), -16, 12)); const T = L.reduce((s, q) => s + (q.a.tm ? 0 : q.x.titles.length), 0), T1 = L.reduce((s, q) => s + q.x.titles.length * part(q.a), 0); if (T) add(`教え子のタイトル ${T}つ`, Math.min(10, T1 * 3)); const up = L.filter(q => q.x.ev.includes('up') && !q.a.tm); if (up.length) { add('育成から支配下に上がった', up.length * 4); C.count(S, 'ikup', up.length); }
    const sea = L.filter(q => q.x.ev.includes('sea') && !q.a.tm); sea.forEach(({ a }) => { add(a.mj === 2 ? `約束どおり、${a.nm}をメジャーへ送り出した` : `${a.nm}がメジャーへ移った`, a.mj === 2 ? 7 : 3); C.count(S, 'sea'); });
    // 会議での約束の結果
    const broke = []; L.forEach(({ a, x }) => { if (a.bluff && !a.paid && x.t >= 1) { const bad = a.bluff.some(k => (k === 'all' ? x.o < 66 : k === 'ready' ? x.war < 0.5 : (x.v[k] || 0) < 68)); if (bad && (x.t >= 2 || a.cat !== 'hs')) { a.paid = 1; broke.push(a); add(`会議で言いすぎた（${a.nm}）`, -6); C.count(S, 'caught'); } else if (!bad && x.war >= 1.5) a.paid = 2; } if (a.all && !a.allDone) { if (a.war >= 5) { a.allDone = 1; add(`進退を懸けた${a.nm}が主力になった`, 9); C.count(S, 'allwin'); } else if (x.t >= (a.cat === 'hs' ? 5 : 2)) { a.allDone = 2; add(`進退を懸けた${a.nm}が、期待に届かない`, -11); } } });
    // 球団の順位の加点と、ドラフトの再採点（js/career-press.js）
    const PR = root.CareerPress || require('./career-press.js'), pb = PN.bonus(pn), re = PR.again(S, L); let more = pb.pt; pb.it.forEach(([t, v]) => add(t, v)); re.all.forEach(q => { const b = PR.bonus(q); more += b.pt; if (b.it) add(b.it[0].replace('{nm}', S.al.find(a => a.id === q.id).nm), b.it[1]); });
    // 1年を後輩に任せた年は、下がる分を軽くする。続けて任せるほど、軽くなる分は小さい
    if (S.autoLast === S.year) { const q = items.reduce((s, i) => s + i[1], 0), k = [0, .5, .35][S.autoN || 1] || .2, v = Math.round(-q * k); if (v > 0) items.push([S.autoN > 1 ? `後輩に任せた年（${S.autoN}年続き）の、下げ幅の割引` : '後輩に任せた年なので、下がる分は半分', v]); }
    // 契約が危ない年に、教え子の活躍と言葉で信頼が戻る。12〜18年目には、引退した教え子が編成部に来ることがある
    if (S.endless) EN().usual(S, items);
    const thx = E.thanks(S, L, clamp(Math.round(S.trust + items.reduce((s, i) => s + i[1], 0)), 0, 100)); if (thx) items.push(['教え子の恩返し', thx.add]); const joined = E.join(S, L); E.blame(S, items);
    const sum = items.reduce((s, i) => s + i[1], 0), before = S.trust; S.trust = clamp(Math.round(S.trust + sum), 0, 100); const gain = Math.max(0, Math.round((W * 1.0 + T1 * 2 + f2 * 2 + f1 + up.length * 2 + (ad ? [0, 0, 4, 10][ad.t] : 0) + more) * 10) / 10); S.pts = Math.round((S.pts + gain) * 10) / 10; const Wo = L.reduce((s, q) => s + (q.a.tm ? q.x.war * (q.a.how === 'seen' ? 0.5 : 1) : 0), 0), To = L.reduce((s, q) => s + (q.a.tm ? q.x.titles.length : 0), 0); S.sumW = Math.round(((S.sumW || 0) + W + Wo * 0.5) * 10) / 10; S.sumT = (S.sumT || 0) + T + To; // 前の球団に残した教え子は、最後のまとめにだけ半分入れる
    const zero = S.trust <= 0, fired = zero && !S.endless, rank0 = S.rank, down = zero && S.endless ? EN().demote(S) : null; if (!zero && S.trust >= 45 && S.rank < D.RANKS.length - 1 && S.pts >= D.RANKS[S.rank + 1].at) S.rank++; const pay0 = S.pay; S.pay = S.endless ? EN().pay(S, sum, S.rank > rank0) : Math.max(500, Math.round((S.pay * (1 + clamp(sum, -15, 22) / 100) + (S.rank > rank0 ? 250 : 0)) / 10) * 10); S.phase = 'review';
    const R = { y: S.year, L, O, W, need, T, items, sum, before, after: S.trust, fired, ...(S.endless ? { down, mile: EN().mile(S.year) ? 1 : 0 } : {}), up: S.rank > rank0, rank: S.rank, pay: S.pay, pay0, broke: broke.map(a => a.id), aid: ad ? { nm: S.aid.nm, m: S.aid.m, pos: S.aid.pos, from: S.aid.from, ...ad } : null, topics: topics(L, O, S, ad), flash: flashes(S, L, O), thanks: thx, joined: joined ? joined.id : 0, pn, re: re.show }; if (fired) S.why = E.why(S); S.other.forEach(a => { a.log = a.log.map(q => ({ y: q.y, w: q.w })); }); S.hist.push({ y: S.year, w: W, t: T, tr: S.trust, rk: S.rank, n: mine.length, ...(S.endless ? { s: S.raw } : {}) }); S.name2 = epithet(S); R.name = S.name2; if (fired) { S.over = 'fired'; S.phase = 'end'; } else if (S.year >= C.YEARS && !S.endless) { S.over = 'clear'; S.phase = 'end'; } return R;
  }
  // 背番号。教え子の中で重ならないようにする
  const jersey = (S, a, b, k) => { const used = (S.endless ? S.al.filter(x => x.st === 'act') : S.al).map(x => x[k]); for (let i = 0; i < 40; i++) { const n = a + Math.floor(C.rnd(S) * (b - a + 1)); if (!used.includes(n)) return n; } return b; };
  // 教え子の一報と、逃した魚。big：1枚の号外で見せる（年に2つまで＋逃した魚1つ）、cut：短いカットインで見せる
  const nums = (a, x) => (a.m === 'b' ? [['打率', f3(x.avg || 0)], ['本塁打', x.hr], ['打点', x.rbi], ['盗塁', x.sb]] : [['防御率', (x.era || 0).toFixed(2)], a.pos === '先発' ? ['勝利', x.w] : a.pos === '抑え' && x.sv >= (x.hld || 0) ? ['セーブ', x.sv] : ['ホールド', x.hld], ['奪三振', x.so], ['登板', x.g]]).map(([k, v]) => [k, String(v)]);
  function flashes(S, L, O) {
    const big = [], cut = []; L.forEach(({ a, x }) => {
      const T = x.titles, top = T.find(t => /三冠|沢村|トリプル/.test(t)), yr = a.tm ? '古巣の教え子' : `入団${x.t + 1}年目`, first = x.g > 0 && !a.debut, e = (w, k, main, kick) => ({ w, k, id: a.id, main, kick, line: x.line, t: x.t, nums: nums(a, x) }); if (first) a.debut = S.year; let q = null;
      if (x.ev.includes('club')) q = e(100, 'club', a.m === 'b' ? '2000安打' : a.tot.w >= 200 ? '200勝' : '250セーブ', '大記録を達成'); else if (top) q = e(95, 'title', top, yr); else if (T.length && !a.won) q = e(85, 'title', T[0], '初めてのタイトル'); else if (x.war >= 3 && !a.star) q = e(70, 'star', '一軍の主力', yr);
      if (T.length) a.won = 1; if (x.war >= 3) a.star = 1; if (x.ev.includes('up')) cut.push({ ...e(65, 'up', '支配下登録', yr), no: [a.no || 100 + a.id % 50, a.no2] }); if (q) big.push(q); else if (x.ev.includes('up')) void 0; else if (first) cut.push(e(50, 'debut', '一軍に初出場', yr)); else if (T.length) cut.push(e(60, 'title', T[0], `${a.T[T[0]]}回目`)); });
    big.sort((a, b) => b.w - a.w); big.slice(2).forEach(q => cut.unshift(q)); const fish = big.length < 2 && S.year - (S.fishY || -9) >= 3 && O.filter(({ a, x }) => !a.fish && a.why !== 'gase' && (x.titles.length || x.war >= 4.5)).sort((p, q) => q.x.titles.length - p.x.titles.length || q.x.war - p.x.war)[0];
    const out = big.slice(0, 2); if (fish) { const { a, x } = fish; a.fish = S.fishY = S.year; C.count(S, 'fish'); out.push({ w: 0, k: 'fish', id: a.id, main: x.titles[0] || '主力', kick: '逃した魚', line: x.line, t: x.t, nums: nums(a, x) }); } return { big: out, cut: cut.sort((a, b) => b.w - a.w).slice(0, 3) };
  }
  // その年の話題（多くて6つ。大きい話から）
  function topics(L, O, S, ad) {
    const out = [], p = (w, k, a, x, t, g) => out.push({ w, k, id: a.id, t, g }); const yr = t => `入団${t + 1}年目`, NM = (root.CareerPlus || require('./career-plus.js')).NM; if (ad && ad.t !== 1) out.push({ w: ad.t === 3 ? 94 : ad.t ? 62 : 70, k: ad.t ? 'gold' : 'ink', id: 0, t: ad.t ? `新助っ人の${S.aid.nm}が${ad.title ? `${ad.title}。` : 'チームを支えた。'}${ad.line}` : `新助っ人の${S.aid.nm}が、6月に帰国した。${ad.line || '一軍では、ほとんど出番がなかった'}`, g: ad.t === 3 ? '神助っ人' : ad.t ? '新助っ人が活躍' : '6月に帰国' });
    // ガセをつかんだ宿敵の、その後
    O.forEach(({ a, x }) => { if (a.why !== 'gase') return; if (!a.gz && x.war >= 2.5) { a.gz = 1; S.rv.l++; p(76, 'blue', a, x, `ガセのつもりで流した${a.nm}が、${a.team}で主力に。${x.line}`, '本物だった'); } else if (!a.gz && x.t >= 1 && x.war < 0.8) { a.gz = 1; p(68, 'red', a, x, `宿敵の${NM}が${a.r}位で獲った${a.nm}は、まだ二軍。担当のあなたは、去年から知っていた`, '宿敵、つかまされる'); } });
    L.forEach(({ a, x }) => { const T = x.titles; if (x.ev.includes('club')) p(100, 'gold', a, x, `${a.nm}が${a.m === 'b' ? '通算2000安打' : a.tot.w >= 200 ? '通算200勝' : '通算250セーブ'}を達成した`, '大記録、達成'); if (T.some(t => /三冠|沢村|トリプル/.test(t))) p(95, 'gold', a, x, `${a.nm}が${T.find(t => /三冠|沢村|トリプル/.test(t))}。${x.line}`, T.find(t => /三冠|沢村|トリプル/.test(t))); else if (T.length) p(80 + T.length, 'gold', a, x, `${a.nm}（${yr(x.t)}）が${T.slice(0, 2).join('と')}。${x.line}`, T[0]); if (x.ev.includes('bloom')) p(78, 'red', a, x, `${a.nm}が開花した。${a.from.length > 1 ? `${a.from[0]}と${a.from[1]}の長所を合わせ持つ` : `天井は${a.from[0]}に並ぶ`}`, 'ついに開花'); else if (x.ev.includes('reg') && !T.length) p(60, 'red', a, x, `${a.nm}が${yr(x.t)}で一軍に定着した。${x.line}`, '一軍に定着'); if (x.ev.includes('up')) p(66, 'red', a, x, `育成で入った${a.nm}が、支配下に上がった`, '育成から支配下'); if (x.ev.includes('sea')) p(97, 'gold', a, x, `${a.nm}が、メジャーへ移る。${a.mj === 2 ? 'あの日の約束が、かなった。' : ''}${lifeLine(a)}`, '海を渡る'); if (x.ev.includes('retire')) p(58, 'ink', a, x, `${a.nm}が引退した。${lifeLine(a)}`, '現役を引退'); if (x.ev.includes('cut')) p(40, 'ink', a, x, `${a.nm}が戦力外になった`, '戦力外'); });
    O.forEach(({ a, x }) => { if (a.why !== 'gase' && (x.titles.length || x.war >= 4)) p(72, 'blue', a, x, `${{ steal: '横取りされた', reject: '会議で却下された', pass: '見送った' }[a.why] || ''}${a.nm}が、${a.team}で${x.titles.length ? x.titles[0] : '主力'}に。${x.line}`, a.why === 'pass' ? '逃した魚は大きい' : 'だから言ったのに'); }); return out.sort((a, b) => b.w - a.w).slice(0, 6);
  }
  const lifeLine = a => (!a.tot.g ? '一軍での出場なし' : a.m === 'b' ? `通算${a.tot.h || 0}安打 ${a.tot.hr || 0}本塁打` : a.pos === '先発' ? `通算${a.tot.w || 0}勝 ${a.tot.so || 0}奪三振` : `通算${a.tot.sv || 0}セーブ ${a.tot.hld || 0}ホールド`);

  // ---------- 二つ名 ----------
  const RN = ['北の大地', 'みちのく', '関東', '中部', '関西', '中国路', '四国', '南国'];
  function epithet(S) {
    const c = S.cnt, n = k => c[k] || 0, al = S.al, stars = al.filter(a => a.war >= 15), L = [], p = (w, t) => L.push([w, t]); const club = al.filter(a => a.club).length, ik = al.filter(a => a.ik && a.war >= 5).length, ind = al.filter(a => a.cat === 'ind' && a.war >= 5).length, hsS = stars.filter(a => a.cat === 'hs').length; let reg = 0; for (let i = 1; i < 8; i++) if (n('sr' + i) > n('sr' + reg)) reg = i; const rs = al.filter(a => D.PREFS[a.pref].region === reg);
    if (club >= 2 || stars.length >= 8) p(100, '球団史に名を刻む慧眼'); const kn = al.filter(a => a.kin && !a.kin.bad), kb = kn.find(a => a.war >= 5 || Object.keys(a.T).length); if (kb) p(98, kb.kin.k === 'son' ? '親子二代を見つけた人' : '兄弟二代を見つけた人'); const eye = (root.CareerEye || require('./career-eye.js')).record(S); if (eye.n >= 10 && eye.hit / eye.n >= 0.72) p(81, '見立てを外さない目'); if (n('sea') >= 2) p(85, 'メジャーへ送り出す人'); if (n('seaok') >= 2) p(86, '海を渡る選手を、引き止めた人'); if (n('liewin') >= 3) p(78, '宿敵を煙に巻く人'); if (al.filter(a => a.hid && a.war >= 5).length >= 2) p(84, '相手校まで見ている人'); if (al.filter(a => a.old && a.war >= 5).length >= 2) p(83, '4年待てるスカウト'); if (ik >= 2) p(92, '育成の魔術師'); if (ind >= 3) p(88, '独立リーグの錬金術師'); if (hsS >= 3 && n('hspow') >= 3) p(86, '高卒4番の育ての親'); if (hsS >= 3) p(82, '高校生を見抜く眼'); if (stars.filter(a => a.m === 'p').length >= 3) p(80, 'エースを連れてくる男'.replace('男', '人')); if (n('caught') >= 3) p(76, '編成室のハッタリ交渉人'); if (n('allwin') >= 2) p(74, '首を懸ける人'); if (S.other.filter(a => a.war >= 12).length >= 2) p(70, '「だから言ったのに」の人'); if (rs.length >= 5 && n('sr' + reg) >= 5) p(66, `${RN[reg]}の${rs.filter(a => a.m === 'p').length * 2 > rs.length ? '剛腕' : '大砲'}ハンター`); if (n('scorp') >= 6) p(60, '社会人を外さない人'); if (n('dine') >= 12) p(56, '球界でいちばん顔が広い人'); if (n('talk') > n('see') && n('talk') >= 15) p(54, '玄関先の常連'); if (n('paper') >= 15) p(50, '地方紙を読む人'); if (n('meet') >= 15) p(44, '甲子園の主'); if (n('force') >= 4) p(42, '補強ポイントを聞かない人'); if (S.endless) L.push(...EN().name(S)); if (S.year >= 8) p(20, 'ベテランスカウト'); p(10, S.year >= 3 ? '足で稼ぐスカウト' : '駆け出しのスカウト'); return L.sort((a, b) => b[0] - a[0])[0][1];
  }

  // ---------- 引退・解雇のまとめ ----------
  function ending(S) {
    const al = S.al.slice().sort((a, b) => b.war - a.war), T = {}; al.forEach(a => Object.entries(a.T).forEach(([k, v]) => { T[k] = (T[k] || 0) + v; })); const W = S.sumW || 0, club = al.filter(a => a.club), sum = k => al.reduce((s, a) => s + (a.tot[k] || 0), 0), score = Math.round(W * 1 + (S.sumT || 0) * 3 + club.length * 15 + S.rank * 10 + (S.over === 'clear' ? 40 : 0)), G = [[420, '殿堂入り'], [300, '名スカウト'], [200, '勇退'], [0, '勇退']];
    return { al, T, W, club, score, grade: S.endless ? EN().grade(score) : S.over === 'clear' ? G.find(g => score >= g[0])[1] : '契約満了', sum: { h: sum('h'), hr: sum('hr'), w: sum('w'), sv: sum('sv') }, titles: S.sumT || 0, name: S.name2 || epithet(S), years: S.year, fish: (S.other || []).filter(a => a.war >= 5).sort((a, b) => b.war - a.war)[0] || null, rank: D.RANKS[S.rank].name, regulars: al.filter(a => a.war >= 5).length, stars: al.filter(a => a.war >= 15).length, kin: al.filter(a => a.kin && !a.kin.bad).sort((a, b) => b.war - a.war)[0] || null, moved: S.moved || [] };
  }
  root.CareerSeason = { draftItems, jersey, play, season, demand, topics, epithet, ending, lifeLine, share, f3 };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerSeason;
})(typeof window !== 'undefined' ? window : globalThis);
