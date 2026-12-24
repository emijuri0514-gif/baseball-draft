// スカウト20年記：ドラフト翌日の辛口採点とファンの声、数年後の「再採点」
// ・当日の採点は、世間に見えているものだけで決める：いまの力・知名度・補強ポイントに合うか・区分。天井（dna）や伸び方は使わない
// ・当時の採点は教え子の記録（a.pr）に残し、数年後に同じ文をもう一度出す（a.re が再採点）
(function (root) {
  'use strict';
  const C = root.CareerCore || require('./career-core.js');
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (id, k) => { let h = 2166136261 ^ k; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const NOW = [66, 63, 60, 57, 54, 47], FAME = [58, 45, 34, 25, 17, 6], AGE = { hs: 9, univ: 1, corp: -2, ind: 0 }, letter = s => (s >= 85 ? 'A' : s >= 72 ? 'B' : s >= 58 ? 'C' : s >= 43 ? 'D' : 'E');

  // 1人の採点。返す：{ s 点, g 評価, k いちばん効いた理由（now・fame・fit・cat） }
  function mark(S, c, r) {
    const i = r - 1, fit = C.fits(S, c), now = clamp((C.nowOf(c) + AGE[c.cat] - NOW[i]) * 1.1, -15, 13), fame = clamp((c.fame - FAME[i]) * .36, -17, 14), f = fit === 2 ? 13 : fit === 1 ? 8 : [-9, -8, -6, -4, -3, 0][i], cat = c.cat === 'ind' && r <= 3 ? -7 : c.cat === 'hs' && c.fame < 30 && r <= 2 ? -5 : 0, s = Math.round(clamp(68 + now + fame + f + cat + (mix(c.id, 21) - .5) * 5, 38, 97)), P = [['now', now], ['fame', fame], ['fit', f], ['cat', cat]], good = s >= 72; P.sort((a, b) => (good ? b[1] - a[1] : a[1] - b[1])); return { s, g: letter(s), k: P[0][0] };
  }

  // ---------- 文 ----------
  const HEAD = {
    A: { now: ['1年目から使える。文句のつけようがない', '獲るべき選手を、獲るべき順位で獲った'], fame: ['いちばん名前のある選手を、逃さなかった', '全国が知る選手。ファンも納得の指名'], fit: ['補強の穴に、ぴったりはまった', '足りない所を、まっすぐ埋めた'], cat: ['手堅い。これ以上ない指名'] },
    B: { now: ['計算が立つ。悪くない指名', '早い時期から、一軍で見られそうだ'], fame: ['名前のある選手を、無難に押さえた', '評判どおりの順位。驚きはない'], fit: ['補強ポイントには合っている', '狙いは、はっきりしている'], cat: ['まずまず。大きな不満はない'] },
    C: { now: ['いまの力では、少し物足りない', '数字を見るかぎり、上位の選手ではない'], fame: ['名前を聞いて、首をかしげた人も多い', 'もう1つ下の順位でも、残っていたのでは'], fit: ['補強ポイントからは、外れている', '悪い選手ではないが、いま必要だったのか'], cat: ['即戦力がほしい球団の指名には見えない'] },
    D: { now: ['いつ一軍に出てくるのか、見当がつかない', 'いまの力で、この順位は高すぎる'], fame: ['ほとんどの記者が、名前を知らなかった', '資料を探すところから、取材が始まった'], fit: ['補強ポイントを、見ていないのか', '足りない所は、そのまま残った'], cat: ['冒険がすぎる。この順位で獲る区分ではない'] },
    E: { now: ['理解不能な上位指名。担当スカウトの暴走か', 'プロの体ではない。どこを見て選んだのか'], fame: ['理解不能な上位指名。担当スカウトの暴走か', '会場が静まった。だれも、名前を知らない'], fit: ['補強ポイントを無視。編成部は何を話し合ったのか', '理解不能な指名。担当スカウトの暴走か'], cat: ['理解不能な上位指名。担当スカウトの暴走か'] }
  };
  const FAN = {
    A: ['これは大当たりのドラフト', 'よく獲ってくれた！開幕から見たい', '補強ポイントど真ん中じゃん', '今年のスカウト、仕事した', 'ユニフォーム予約してくる', '名前を呼ばれた瞬間、声が出た'],
    B: ['まあ、納得の指名', '地味だけど、こういう選手がほしかった', '早く一軍で見てみたい', '悪くない。むしろ好き', '2年後に出てきてくれれば十分'],
    C: ['うーん、もっといい選手いなかった？', '評価がむずかしい', '3位でも残ってたろｗ', '素材型ってことかな…', 'とりあえず名前は覚えた'],
    D: ['誰だよこれ…', '3位でも残ってたろｗ', '補強ポイント無視とかフロント無能', 'スカウトの好みで選んだ？', '指名の瞬間、部屋が静かになった', 'また何年も待つのか'],
    E: ['誰だよこれ…', '補強ポイント無視とかフロント無能', '担当スカウト、何を見てきたんだ', '名前を検索しても、何も出てこない', '会場のどよめきがすべて', '来年のドラフトの話をしようぜ']
  };
  const FLIP = ['当時叩いてすみませんでした！！', '{sc}のスカウトは{n}年後が見えてたのか…銅像建てろ', '「誰だよこれ」って書いたの、自分です', 'あの日の投稿、そっと消してきた', 'このスカウトの指名、もう二度と疑わない', '当時から信じてた（信じてない）'], KING = ['知ってた', '期待どおりに育つのが、いちばんすごい', '獲った日から、ずっと応援してきた', 'ドラフトの日の歓声を思い出す'], WORRY = ['だから言ったのに…', '結局、一軍で見られなかった', '本人は悪くない。獲った人の責任', 'あの年の上位指名、もったいなかった'];
  const SORRY = ['当時、私はこの指名を「理解できない」と書いた。理解できていなかったのは、私のほうだった', 'あの採点を取り消したい。足で見てきた人にだけ、見えていたものがあった', '机の上の数字で点を付けた自分が、恥ずかしい。頭を下げて、採点を書き直す'], PRAISE = ['当日の採点に、直すところはない。前評判のとおりに、主役になった', 'だれもが認めた才能が、だれもが認める数字を残した'], REGRET = ['懸念が、そのまま当たった。会議で通した理由を、もう一度聞きたい', '当日の心配は、残念ながら外れなかった'];
  const WHO = ['外野席の住人', '二軍通い15年', 'ドラフトは有給', '親子三代ファン', '昼休みの編成部長', '球場カレー評論', '実況は家で見る', '背番号マニア', 'ラジオで聞く派', '地方球場めぐり'];
  const at = (L, id, k) => L[Math.floor(mix(id, k) * L.length)], some = (L, id, k, n) => { const s = Math.floor(mix(id, k) * L.length), st = 1 + Math.floor(mix(id, k + 1) * Math.max(1, L.length - 2)), o = []; for (let i = 0, j = s; o.length < Math.min(n, L.length) && i < 40; i++, j = (j + st) % L.length) { if (!o.includes(L[j])) o.push(L[j]); else j++; } return o; };
  const head = (id, p) => at(HEAD[p.g][p.k] || HEAD[p.g].now, id, 31), voice = (L, id, k, n, fill = {}) => some(L, id, k, n).map((t, i) => ({ w: WHO[(Math.floor(mix(id, k + 5) * 10) + i * 3) % 10], t: t.replace(/\{(\w+)\}/g, (_, q) => fill[q]) })), fans = (id, p, n = 3) => voice(FAN[p.g], id, 33, n);

  // ---------- ドラフトの翌日 ----------
  // sign（js/career-draft.js）の最後に呼ぶ。教え子に当時の採点を付け、紙面の材料を S.press に残す
  function day(S) {
    const L = S.draft.mine.map(p => { const c = C.byId(S, p.id); if (!c || c.cat === undefined || c.fame === undefined) return null; const m = mark(S, c, p.r), a = S.al.find(x => x.id === p.id); if (a) a.pr = m; return { id: p.id, r: p.r, me: p.by === 'me' ? 1 : 0, in: a ? 1 : 0, ...m }; }).filter(Boolean); if (!L.length) { S.press = null; return null; }
    const W = [5, 3.4, 2.4, 1.7, 1.2, .5], sum = L.reduce((q, x) => q + W[x.r - 1], 0), s = Math.round(L.reduce((q, x) => q + x.s * W[x.r - 1], 0) / sum), mine = L.filter(x => x.me && x.in), top = mine.slice().sort((a, b) => Math.abs(b.s - 66) * W[b.r - 1] - Math.abs(a.s - 66) * W[a.r - 1])[0] || null; S.press = { y: S.year, s, g: letter(s), L, top: top ? top.id : 0 }; return S.press;
  }

  // ---------- 再採点 ----------
  const HOPE = { hs: 6, univ: 4, corp: 3, ind: 4 };
  // その年の成績が出た後に呼ぶ。L：[{ a, x }]。返す：この年に見せる1件（なければ null）
  function again(S, L) {
    const out = []; L.forEach(({ a, x }) => {
      if (!a.pr || a.re || a.how !== 'push' || x.t < 2) return; const low = 'CDE'.includes(a.pr.g), win = x.war >= 3 || x.titles.length > 0 || x.ev.includes('club'), bad = (x.t >= HOPE[a.cat] || a.st === 'ret') && a.war < 1.5; if (!win && !bad) return; const e = 'ABCDE'.indexOf(a.pr.g);
      if (win) a.re = low ? { k: 'flip', y: S.year, s: Math.min(120, Math.round(101 + e + Math.min(11, x.war * 1.5) + x.titles.length * 2.5 + (x.titles.some(t => /三冠|沢村|トリプル/.test(t)) ? 6 : 0))), g: 'S' } : { k: 'king', y: S.year, s: Math.min(112, Math.max(a.pr.s + 3, Math.round(90 + Math.min(9, x.war * 1.2) + x.titles.length * 2))), g: 'S' };
      else a.re = e >= 3 ? { k: 'worry', y: S.year, s: Math.round(clamp(a.pr.s * .55, 18, 34)), g: 'E' } : { k: 'quiet', y: S.year }; a.re.l = x.line; if (a.re.k !== 'quiet') out.push({ id: a.id, ...a.re, t: x.t, w: (a.re.k === 'flip' ? 60 + e * 8 : a.re.k === 'worry' ? 34 : 26) + x.war * 2 + (6 - a.r) * 2 });
    });
    out.sort((a, b) => b.w - a.w); const show = out.find(q => q.k !== 'king' || S.year - (S.kingY || -9) >= 4) || null; if (show && show.k === 'king') S.kingY = S.year; return { show, all: out }; // 王道の再採点は、4年に1回まで
  }
  // 査定に足す分：[理由, 信頼], 実績
  const bonus = q => (q.k === 'flip' ? { it: ['酷評をひっくり返した（{nm}）', q.s >= 110 ? 6 : 4], pt: 4 } : q.k === 'worry' ? { it: ['当時の懸念が的中した（{nm}）', -4], pt: 0 } : { it: null, pt: 1 });
  const big = q => (q.k === 'flip' ? (q.s >= 114 ? '伝説の神指名！！' : q.s >= 108 ? '神指名！！' : '慧眼の指名！') : q.k === 'king' ? '王道スター誕生！' : '懸念的中…'), title = q => `あのドラフトの真実<br>${q.t + 1}年目の再採点`, critic = (id, q) => at(q.k === 'flip' ? SORRY : q.k === 'king' ? PRAISE : REGRET, id, 41), after = (S, id, q, n = 3) => voice(q.k === 'flip' ? FLIP : q.k === 'king' ? KING : WORRY, id, 43, n, { n: q.t + 1, sc: S.team });
  root.CareerPress = { mark, letter, head, fans, day, again, bonus, big, title, critic, after };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerPress;
})(typeof window !== 'undefined' ? window : globalThis);
