// スカウト20年記：1年を後輩に任せて、一気に進める。視察・会議・ドラフトを、見えている材料だけで判断し、理由を記録に残す
// ・いい選手を見落とすことも、会議で負けることもある。任せすぎると、査定と「呼び名」に響く（C.send の回数で数える）
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js'), M = root.CareerMeeting || require('./career-meeting.js'), DR = root.CareerDraft || require('./career-draft.js'), PL = root.CareerPlus || require('./career-plus.js'), SEA = root.CareerSea || require('./career-sea.js');
  // 見えている材料での見立て
  const view = c => (c.lv >= 3 ? C.topOf(c) * 0.95 : c.lv ? C.nowOf(c) / { hs: 0.7, univ: 0.92, corp: 1, ind: 0.9 }[c.cat] * 0.95 : 60);
  // 納得度の内訳を、読んで分かる理由の文にする（部長や監督の言葉は「」に入れる）
  const plain = (t, c, ok) => { const T = { '視察の回数': ok ? `${c.lv}回見てきたことを、買われた` : 'まだ、十分に見ていない', '世間の評判': ok ? '評判の高さに、異論が出なかった' : '名前が、ほとんど知られていない', '補強ポイント①に合う': '補強ポイント①に、ぴったり合った', '補強ポイント②に合う': '補強ポイント②に合った', '補強ポイントと違う': '今年の補強ポイントと、違う選手だった', '数字がいい': '数字のよさが、決め手になった', '数字が物足りない': '数字が、物足りないと言われた', '監督の好みに合う': '監督の野球に合った', '監督の好みと違う': '監督が、好まない選手だった', '会議の空気が温まっている': '前の推薦が通り、いい流れだった', '会議の空気が冷えている': '前の推薦が見送られ、空気が重かった', '海を渡ると、会見で話している': '海を渡ると、会見で話していた', '最初の話は、よく聞いてもらえる': '最初の話として、よく聞いてもらえた', '話が長くなってきた': '推薦が続き、聞く側が疲れていた' }; return T[t] || (/で推す$/.test(t) ? `${t.replace('で推す', '')}${ok ? 'なら、反対は出なかった' : 'で獲る選手ではない、と言われた'}` : /の色に合う$/.test(t) ? '球団の色に合う選手だった' : /発言力$|の賛成$|通用した$|の(息子|弟)$/.test(t) ? `${t}が効いた` : `「${t}」`); };
  function year(S) {
    const out = { k: C.kidOf(S).n, saw: 0, miss: 0, rec: [], pick: [], lost: [], first: null }, seen = new Set(); S.phase = 'scout'; S.autoN = S.autoLast === S.year - 1 ? (S.autoN || 1) + 1 : 1; S.autoLast = S.year; // 何年続けて任せているか
    while (S.turn < C.TURNS) { if (S.turn >= C.TURNS - 2) { let n = 0; C.open(S).filter(c => c.lv >= 2).sort((a, b) => view(b) + C.fits(S, b) - view(a) - C.fits(S, a)).slice(0, 3).forEach(c => { if (S.act > 0 && c.like < 75) { C.talk(S, c.id); n++; } }); out.met = (out.met || 0) + n; } const L = C.send(S, null); L.forEach(q => { if (q.ok) seen.add(q.id); else out.miss++; }); S.act = 0; C.endTurn(S); } out.saw = seen.size;
    // 会議：3回見た選手と、補強ポイントに合う選手から推す。貸しがあれば返してもらう
    M.draft(S); const lend = D.MATES.find(m => M.terms(S, m.id).give === null); if (lend && M.ask(S, lend.id)) M.deal(S, lend.id);
    const mk = DR.market(S), P = C.open(S).filter(c => c.seen && c.lv > 0 && c.sea !== 2).sort((a, b) => view(b) + C.fits(S, b) * 1.6 + (b.mk ? 1 : 0) - view(a) - C.fits(S, a) * 1.6 - (a.mk ? 1 : 0));
    for (const c of P.slice(0, 7)) {
      if (M.left(S) < 1 && !(S.deal && S.deal.get.some(i => !S.board[i].fix && S.board[i].by !== 'me'))) break; const ok = i => S.board[i] && !S.board[i].fix && S.board[i].by !== 'me' && (M.left(S) > 0 || M.helped(S, i)), s = [4, 3, 2, 1, 0].find(i => ok(i) && DR.remain(mk[c.id], i) >= 0.88) ?? [0, 1, 2, 3, 4].find(ok); if (s === undefined) break;
      const op = M.options(S, c, s), rg = S.rng, v = op.map(t => { S.rng = rg; return M.read(S, c, t, { slot: s }).v; }); S.rng = rg; let r = M.propose(S, c.id, s, op[v.indexOf(Math.max(...v))]), at = s; if (!r) continue; if (r.near) { const z = M.second(S, c.id, s, r, M.lower(S, s) > 0 ? 'down' : 'more'); r = { ...r, ok: z.ok }; at = z.slot; }
      const why = r.base.slice(1).concat(r.read.said.map(x => [x.t, x.v])).filter(x => (r.ok ? x[1] > 0 : x[1] < 0)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]; out.rec.push({ id: c.id, slot: at, ok: r.ok ? 1 : 0, why: why ? (!r.ok && at !== s && /で推す$/.test(why[0]) ? `${M.SLOT[s]}では早いと言われ、${M.SLOT[at]}に下げても通らなかった` : plain(why[0], c, r.ok)) : r.ok ? '見てきた回数を買われた' : '決め手がなかった', lv: c.lv, fit: C.fits(S, c) });
    }
    // ドラフト
    const d = DR.start(S), free = id => !d.taken[id], own = () => S.board.find(b => b && b.by === 'me' && free(b.id)), late = () => { for (const c of P.filter(x => free(x.id) && x.lv >= 2 && !S.rejected.includes(x.id)).slice(0, 2)) if (DR.pushNow(S, c.id)) { out.late = (out.late || []).concat(c.id); return { id: c.id, by: 'me' }; } return null; }, sub = () => own() || late() || DR.spare(S); let my = S.board[0], r = DR.bids(S, my.id); out.first = { id: my.id, n: r.bids.filter(b => b.id === my.id).length, ok: r.lost ? 0 : 1 };
    while (d.left.length) { const me = d.left.includes(S.team); if (me) my = sub(); r = DR.bids(S, me ? my.id : null); } d.mine.push({ id: my.id, r: 1, by: my.by });
    for (let n = 2; n <= DR.ROUNDS; n++) { DR.next(S); DR.run(S, 'me'); let b = S.board[n - 1]; if (!b || !free(b.id)) { if (b && b.by === 'me' && d.taken[b.id] !== S.team) { d.steal.push(b.id); out.lost.push(b.id); } b = sub(); } DR.take(S, b.id, b.by); d.at++; DR.run(S); }
    const k = S.board[5]; DR.ikusei(S, k && free(k.id) ? k.id : null, k && k.by);
    // 入団交渉：いちばん見込みの高い答えを選ぶ
    const T = PL.talks(S); T.L.forEach((q, i) => { T.i = i; if (q.k === 'sea') return SEA.run(S, q); while (q.st === 'ask' || q.st === 'more') PL.reply(S, [0, 1, 2].filter(x => !q.used.includes(x)).sort((a, b) => PL.odds(S, q, b) - PL.odds(S, q, a))[0]); }); C.count(S, 'autoY'); S.fav = S.fav || {}; return out;
  }
  root.CareerAuto = { year };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerAuto;
})(typeof window !== 'undefined' ? window : globalThis);
