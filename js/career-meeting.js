// スカウト20年記：編成会議と根回し。自由に書いた推薦の文は、この端末の中だけで読み取る（どこにも送らない）
// ・3つの選択肢も、同じ読み取り（read）を通す。だから、選んでも書いても、効き方の決まりは同じ
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js');
  const ERA = () => root.CareerEra || require('./career-era.js'), EYE = () => root.CareerEye || require('./career-eye.js'), PASS = 80, MAX = 80, SLOT = ['1位', '2位', '3位', '4位', '5位', '育成'], WALL = [-20, -11, -4, 0, 4, 12];

  // ---------- 言葉の読み取り ----------
  const W = {
    grow: /将来|未来|\d+年後|[三四五数]年後|ポテンシャル|伸びしろ|伸びる|化け|大化け|育て|素材|原石|天井|開花|スケール|[四4]番に|エースに|球界を代表|じっくり|長い目|晩成/,
    ready: /即戦力|1年目|一年目|今年から|来年から|すぐ(に)?(使|働|出|投|打)|開幕|完成(度|され)|計算できる|実戦|ローテ/,
    rival: /他球団|ほかの球団|他の球団|競合|消える|消えます|残らない|残りません|残っていない|持っていかれ|取られ|獲られ|一本釣り|単独|ノーマーク|気づいて(い)?ない|今しか/,
    need: /補強|穴|足りない|手薄|(チーム|うち)の課題|弱点を埋|チームに(必要|合)|うちに(必要|ない)|編成/,
    heart: /人柄|性格|気持ち|熱意|本人が|本人も|うちに来たい|会って|通い|通った|足を運|家族|監督さん|練習態度|努力|真面目|まじめ|人間性/,
    praise: /完璧|弱点(は|が)?(な|無)|欠点(は|が)?(な|無)|穴(は|が)(な|無)|全部|すべて|何でもでき|文句(な|無)し|間違いな|絶対に|100%|百パーセント|ナンバーワン|日本一|史上最高|怪物/,
    allin: /クビ|首を|辞め|辞表|責任(は|を|も)|懸け|賭け|かけます|保証|進退|覚悟/,
    mgr: /監督の(野球|目指す|好み|考え|求め|やり方)/,
    sea: /口説|断られ|強行|メジャー|アメリカ|米国|海を渡|引き止め/,
    low: /課題は|課題も|粗い|荒削り|粗削り|まだ(弱|足り)|弱点は|正直|時間(が|は)かか/
  };
  const TOOL = {
    b: { meet: /ミート|打率|巧打|確実性|安打|ヒット|バットコントロール|三振(が|は)?少な|当てる/, pow: /パワー|長打|本塁打|ホームラン|飛距離|スラッガー|大砲|一発|場外|4番|四番/, run: /走力|足(が|は|の|で)|俊足|盗塁|スピード|韋駄天|一塁到達/, def: /守備|グラブ|肩|送球|強肩|守れ|フットワーク|捕球|ゴールデン/, eye: /選球眼|四球|出塁|ボール球|見極め|見きわめ/ },
    p: { pow: /球威|直球|ストレート|真っすぐ|まっすぐ|三振|空振り|球の力|キレ|切れ|変化球/, con: /制球|コントロール|コーナー|四球(が|は)?(少な|出さ)|四死球|構え|精密/, sta: /スタミナ|完投|イニング|長い回|連投|体力|終盤/, vel: /球速|速球|剛速球|km|キロ|1[4-6]\d|最速|スピードガン/ }
  };
  // 打ち消し（「弱点がある」「まだ完璧ではない」など）は、ほめ言葉に数えない
  const says = (t, re) => { const m = t.match(re); if (!m) return false; const rest = t.slice(m.index + m[0].length, m.index + m[0].length + 8); return !/^(では|じゃ|とは|というわけでは)(な|あり)/.test(rest); };
  const cur_kmh = c => c.now.kmh, pickLine = (S, L) => L[Math.floor(C.rnd(S) * L.length)];
  // 返す：{ v：納得度の動き, said：[{ who, t, v }], bluff：言いすぎた項目, all：背水の陣 }
  function read(S, c, text, o = {}) {
    const t = String(text || '').normalize('NFKC').replace(/\s+/g, ''), said = [], bluff = []; let v = 0; const add = (who, line, n) => { said.push({ who, t: line, v: n }); v += n; }, top = C.topOf(c), now = C.nowOf(c), known = c.lv >= 2, seen3 = c.lv >= 3;
    if (t.length < 8) { add('部長', '……それだけか。材料が足りない', -8); return { v, said, bluff: null, all: 0 }; }
    // 1. 将来の話
    if (says(t, W.grow)) { if (c.cat === 'hs') { if (seen3 && top >= 71) add('監督', pickLine(S, ['5年後の打線が見えた。待つ価値がある', '天井の話には裏づけがあるな。育てたくなった']), 16); else if (seen3) add('部長', '伸びしろの話のわりに、天井は高くないようだが', 2); else add('監督', '夢のある話だ。もう1回見てくれば、もっと信じられた', 8); } else if (c.cat === 'ind') add('部長', '独立リーグに将来性か。一芸の話なら聞きたい', 4); else add('監督', c.cat === 'corp' ? '25歳に5年後の話をされてもな。今年から働いてもらわんと困る' : '大学を出た選手だぞ。育つのを待つ時間はない', -10); }
    // 2. すぐ使える話
    if (says(t, W.ready)) { if (c.cat === 'corp' || c.cat === 'univ') { const ok = now >= (c.cat === 'corp' ? 65 : 62); add('監督', ok ? pickLine(S, ['開幕から使えるなら話は早い', 'すぐ計算できる駒は、のどから手が出るほどほしい']) : '今の力で、本当に一軍に立てるのか', ok ? 14 : -3); } else if (c.cat === 'hs') { add('監督', '高校生が1年目から？ 二軍で鍛えてからの話だろう', -12); bluff.push('ready'); } else add('監督', '独立で打って投げている実戦の数は、確かに強みだ', 7); }
    // 3. 武器の話：見てきた数字と合っているか
    let hit = 0; D.KEYS[c.m].forEach(k => { if (!says(t, TOOL[c.m][k])) return; const val = c.dna[k], cur = c.now[k], good = c.cat === 'hs' ? val >= 74 : cur >= 70, L = D.LABEL[c.m][k]; hit++; if (hit > 3) return; const say = k === 'vel' && (t.match(/1[3-6]\d/) || [])[0]; if (say && c.lv > 0 && +say > cur_kmh(c) + 2) { add('部長', `${say}キロ？ 報告では${cur_kmh(c)}キロだったはずだが`, -6); bluff.push('vel'); return; } if (c.lv === 0) { add('部長', `${L}？ まだ一度も見ていない選手だろう`, -4); if (!good) bluff.push(k); } else if (!known && c.top !== k) { add('部長', `${L}の裏づけがほしい。1回見ただけでは分からん`, 1); if (!good) bluff.push(k); } else if (good || k === c.top) { const p = c.proof === k; add(p ? '部長' : '監督', p ? `${D.PROOF[c.m][k]}か。これは動かぬ証拠だ` : pickLine(S, [`${L}は本物だな`, `${L}なら、うちでも上のほうだ`]), p ? 15 : 10); } else { add('部長', `${L}？ 手元の数字では、むしろ気になる所だが`, -7); bluff.push(k); } });
    // 4. ほかの球団の話
    if (says(t, W.rival)) { const f = c.fame, leak = S.leak && Object.values(S.leak).includes(c.id); if (/ノーマーク|気づいて(い)?ない|単独|一本釣り/.test(t) && f < 45) add('部長', 'ほかが気づいていないなら、下の順位でも取れるな', o.slot >= 2 ? 11 : 3); else if (f >= 55 || leak) add('部長', leak ? '他球団の動きまでつかんでいるのか。それなら急ぐべきだ' : '確かに、次の順番まで残っている選手ではない', leak ? 16 : 11); else add('部長', '本当に他球団が来ているのか？ 名前を聞いたことがないが', -4); }
    // 5. 補強の話
    if (says(t, W.need)) { const f = C.fits(S, c); add('部長', f === 2 ? 'そこだ。今年いちばん埋めたい所に合っている' : f ? 'もう1つの補強ポイントには合うな' : '補強ポイントとは違う選手だと思うが', f === 2 ? 12 : f ? 7 : -5); }
    if (says(t, W.mgr)) { const f = ERA().taste(S, c), m = ERA().mgrOf(S); add('監督', f > 0 ? '分かっているな。うちの野球に合う選手だ' : f < 0 ? `${m.st}に、この選手がか？` : '合うかどうかは、使ってみてからだ', f > 0 ? 9 : f < 0 ? -7 : 0); }
    // 6. 人の話
    if (says(t, W.heart)) add('監督', c.like >= 60 ? '何度も足を運んだ者の言葉だな。人柄は大事だ' : c.like >= 30 ? '会ってきたのなら、信じよう' : '人柄を語れるほど、会っていないだろう', c.like >= 60 ? 11 : c.like >= 30 ? 5 : -4);
    if (c.sea === 2 && says(t, W.sea)) add('監督', c.like >= 60 ? 'そこまで話ができている相手なら、賭けてみよう' : c.like >= 30 ? '脈はあるのか。断られたら、1位が1つ消えるんだぞ' : '会ってもいない相手を、どうやって口説くんだ', c.like >= 60 ? 17 : c.like >= 30 ? 9 : -5);
    // 7. 弱い所も正直に言う
    if (says(t, W.low) && known) { add('部長', c.low ? '弱い所まで分かって推しているなら、信用できる' : '弱い所も見てきたか。慎重だな', c.low ? 9 : 4); }
    // 8. 言いすぎ：通りやすくなるが、覚えられている
    if (says(t, W.praise)) { const over = !seen3 || !!c.low; add('監督', over ? 'そこまで言い切るなら、相当の選手なんだろうな' : '3回見て、弱点なしか。それは欲しい', over ? 12 : 13); if (over) bluff.push('all'); }
    // 聞いてもらえるのは4つまで。理由を並べすぎると、最後に止められる
    if (said.length > 4) { const cut = said.splice(4); v -= cut.reduce((s, x) => s + x.v, 0); if (cut.length > 1) add('部長', '理由が多すぎる。いちばんの理由だけ言ってくれ', -6); }
    const all = o.all || says(t, W.allin) ? 1 : 0; if (all) add('部長', 'そこまで言うなら、結果が出なかったときは分かっているな', 24);
    if (!said.length) add('部長', '熱意は伝わった。だが、なぜこの選手なのかが見えない', t.length >= 30 ? 2 : -3); const mates = matesOf(S, c), hot = mates.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0]; if (hot.v) add(hot.n, hot.t, hot.v); return { v: C.clamp(v, -30, 46), said, mates, bluff: bluff.length ? [...new Set(bluff)] : null, all };
  }

  // 同僚3人の反応。それぞれの見方（名門・数字・一芸）に合うか。声に出すのは、いちばん気持ちの動いた1人だけ
  function matesOf(S, c) {
    const big = Math.max(...C.keys(c).filter(k => k !== 'sta').map(k => c.dna[k])), strong = /強豪|1部|名門/.test(c.place), R = { old: strong || c.fame >= 60 ? [4, strong ? '名門で揉まれた子だ。外れない' : '新聞で何度も名前を見た。いい選手だ'] : c.fame < 25 ? [-4, 'そんな学校の選手、聞いたこともない'.replace('学校', c.cat === 'hs' ? '学校' : 'チーム')] : [0, ''], data: c.proof ? [4, '記録がそろっている。数字は嘘をつかない'] : c.lv === 0 ? [-4, '数字のない推薦には、乗れません'] : [0, ''], roman: c.lv && big >= 82 ? [4, 'こういう一芸の持ち主を待っていた'] : c.lv >= 2 && big < 74 ? [-3, '平均点の選手は、もう足りています'] : [0, ''] };
    return D.MATES.map(m => { const own = S.deal && S.deal.mate === m.id, [v, t] = R[m.id]; return { id: m.id, n: C.mateOf(S, m.id).name, v: own ? 3 : v, t: own ? '約束だ。私も推そう' : t }; });
  }
  // 会議の5人の顔。返す：[{ id, n, lv（-1 渋い・0 腕組み・1 うなずく・2 身を乗り出す） }]
  function faces(S, r) {
    const sum = w => r.said.filter(x => x.who === w).reduce((s, x) => s + x.v, 0), lv = v => (v >= 14 ? 2 : v >= 4 ? 1 : v > -4 ? 0 : -1); return [{ id: 'mgr', n: `${ERA().mgrOf(S).n}監督`, lv: lv(sum('監督')) }, { id: 'boss', n: '編成部長', lv: lv(sum('部長')) }, ...r.mates.map(m => ({ id: m.id, n: m.n, lv: m.v > 3 ? 2 : m.v > 0 ? 1 : m.v < 0 ? -1 : 0 }))];
  }
  // 自分の言葉で話すときの、書き出しの部品。見て分かったことだけを出す。[札, 入る文]
  function chips(S, c, slot) {
    const L = [], p = (t, s) => L.push([t, s]), k = c.lv ? c.top : null, L1 = D.LABEL[c.m], hs = c.cat === 'hs'; if (hs) { const w = c.m === 'p' ? 'エース' : k === 'pow' ? '4番' : '主力'; p(`5年後の${w}`, `5年後の${w}になる素材です。`); } else p('即戦力', '1年目から一軍で使えます。');
    if (k) p(k === 'vel' ? `最速${c.now.kmh}km/h` : `${L1[k]}が武器`, k === 'vel' ? `最速${c.now.kmh}km/hです。` : `いちばんの武器は${L1[k]}です。`); if (C.fits(S, c)) p('補強ポイントに合う', '今年の補強の穴が埋まります。'); if (c.fame >= 55 || (S.leak && Object.values(S.leak).includes(c.id))) p('他球団も狙っている', '他球団も狙っています。'); else if (c.fame < 45 && slot >= 2) p('ほかはノーマーク', 'ほかの球団はノーマークです。');
    if (ERA().taste(S, c) > 0) p('監督の野球に合う', '監督の野球に合う選手です。'); if (c.like >= 30) p('何度も会ってきた', '何度も会って、人柄も見ました。'); if (c.lv >= 2 && (c.low ? c.lv >= 3 || c.lowOpen : true)) p(c.low ? `課題は${L1[c.low]}` : '課題も話す', c.low ? `課題は${L1[c.low]}ですが、直せます。` : '課題もありますが、直せます。'); if (c.sea === 2) L.splice(1, 0, ['口説き落とす', '断られる覚悟で、口説き落とします。']); p('進退を懸ける', '私の進退を懸けます。'); return [...L.slice(0, -1).slice(0, 6), L[L.length - 1]];
  }

  // 3つの選択肢（その候補の、見てきた材料から作る文）
  function options(S, c, slot) {
    const L = D.LABEL[c.m], k = c.lv ? c.top : null, tool = k ? (k === 'vel' && c.m === 'p' ? `最速${c.now.kmh}km/hの速球` : `${L[k]}`) : '素質', out = [];
    out.push(c.proof ? `${tool}は、${D.PROOF[c.m][c.top]}を見てもらえれば分かります。${c.low && (c.lv >= 3 || c.lowOpen) ? '課題はありますが、直せます。' : ''}` : c.lv ? `${tool}がいちばんの武器です。この目で見てきました。` : `試合は、まだ見ていません。噂どおりの素質と見ています。`);
    out.push(c.cat === 'hs' ? '今は粗削りですが、5年後に主力になる素材です。じっくり育てたい選手です。' : c.cat === 'ind' ? '独立リーグで実戦を積んでいます。ほかの球団はまだ気づいていません。' : '即戦力です。1年目から一軍で計算できます。');
    out.push(C.fits(S, c) ? '今年の補強の穴に、ぴったり合う選手です。' : c.fame >= 55 ? '他球団も来ています。次の順番まで残りません。' : c.like >= 30 ? '何度も会ってきました。人柄も練習態度も保証します。'.replace('保証します', '間違いありません').replace('間違いありません', '見てきました') : '完璧な選手です。弱点はありません。'); if (c.sea === 2) out[1] = c.like >= 30 ? 'アメリカへ行く気持ちは、知っています。それでも、私が口説き落とします。' : '断られるかもしれません。それでも、強行指名する値打ちのある選手です。'; return out;
  }

  // ---------- 納得度 ----------
  function base(S, c, slot) {
    const f = C.fits(S, c), L = [['はじめの印象', 30], [f === 2 ? '補強ポイント①に合う' : f ? '補強ポイント②に合う' : '補強ポイントと違う', f === 2 ? 14 : f ? 8 : -10], ['視察の回数', c.lv * 5 - (c.lv ? 0 : 8)], ['世間の評判', Math.round((c.fame - 40) * 0.12)], [`${SLOT[slot]}で推す`, WALL[slot]]], ts = ERA().taste(S, c); if (ts) L.push([ts > 0 ? '監督の好みに合う' : '監督の好みと違う', ts > 0 ? 8 : -7]); if (c.sea === 2) L.push(['海を渡ると、会見で話している', slot ? -6 : -4]); if (S.rank) L.push([D.RANKS[S.rank].name + 'の発言力', S.rank * 4]); if (helped(S, slot)) L.push([`${C.mateOf(S, S.deal.mate).name}の賛成`, 22]); const look = c.lv >= 2 ? C.clamp(Math.round((C.topOf(c) - 69) * 1.3), -10, 10) : 0; if (look) L.push([look > 0 ? '数字がいい' : '数字が物足りない', look]); const hue = EYE().tint(S, c, slot); if (hue) L.push([`${S.team}の色に合う`, hue]); if (S.mood) L.push([S.mood > 0 ? '会議の空気が温まっている' : '会議の空気が冷えている', S.mood]); const no = S.spk || 0; if (no === 0 && S.phase === 'meeting') L.push(['最初の話は、よく聞いてもらえる', 4]); else if (no >= 2) L.push(['話が長くなってきた', -3]); if (c.wood === 2) L.push(['代表合宿で通用した', 6]); if (c.kin && !c.kin.bad) L.push(['教え子の' + (c.kin.k === 'son' ? '息子' : '弟'), 8]); return L;
  }
  const total = L => L.reduce((s, x) => s + x[1], 0);
  // 同僚の案で、指名の一覧の下書きを作る
  // 順位ごとに、そのころまで残っていそうな選手から推しを選ぶ
  function draft(S) { const DR = root.CareerDraft || require('./career-draft.js'), mk = DR.market(S), used = new Set(), take = (id, s) => { const m = D.MATES.find(x => x.id === id), L = [...S.fav[id].map(i => C.byId(S, i)), ...C.open(S).slice().sort((a, b) => C.mateScore(S, m, b) - C.mateScore(S, m, a))].filter(x => x && !x.out && !used.has(x.id)), c = L.find(x => DR.remain(mk[x.id], s) >= (s ? 0.72 : 1)) || L.sort((a, b) => mk[b.id] - mk[a.id])[0]; used.add(c.id); return { id: c.id, by: id }; }; S.board = ['old', 'data', 'roman', 'old', 'data', 'roman'].map(take); S.phase = 'meeting'; S.said = 0; S.spk = 0; S.mood = 0; S.nogo = {}; S.rejected = []; S.deal = S.deal || null; return S.board; }
  const left = S => C.rankOf(S).say - S.said, log = (S, id, tx) => { (S.led = S.led || []).push({ y: S.year, id, n: C.mateOf(S, id).name, t: tx }); if (S.led.length > 60) S.led.shift(); };
  // 根回しで増えた枠のうち、まだ使っていない順位
  const extra = S => (S.deal ? S.deal.get.filter(i => S.board[i] && !S.board[i].fix && S.board[i].by !== 'me') : []);
  // 根回し：同僚の推しに1つ賛成する代わりに、自分の2つの順位に賛成してもらう（その順位は、発言の数を使わない）
  // ・付き合いが浅いうちは1位を求められ、2位と3位を助けてくれる。深くなる（3から）と、3位でよくなり、1位と2位を助けてくれる
  // ・譲った年は「貸し」になる。翌年からは、何も譲らずに1つの順位で賛成してもらえる（使うと消える）
  const lent = (S, mate) => { const o = (S.owe || {})[mate]; return !!(o && o.n > 0 && o.y < S.year); };
  const terms = (S, mate) => (lent(S, mate) && S.owe[mate].n >= 2 ? { give: null, get: [0, 1] } : lent(S, mate) ? { give: null, get: [S.mates[mate] >= 3 ? 0 : 1] } : S.mates[mate] >= 3 ? { give: 2, get: [0, 1] } : { give: 0, get: [1, 2] });
  // 貸しを返してもらうとき、付き合いが浅いと、約束を破られることがある。破られた貸しは倍になって、翌年に残る
  const doubt = (S, mate) => (lent(S, mate) && S.owe[mate].n < 2 ? [0, 0.3, 0.2, 0.1, 0.04, 0][Math.min(5, S.mates[mate])] : 0);
  function ask(S, mate) { if (C.rnd(S) >= doubt(S, mate)) return true; const o = S.owe[mate]; o.n = 2; o.x = S.year; S.mates[mate] = Math.max(1, S.mates[mate] - 1); (S.nogo = S.nogo || {})[mate] = 1; C.count(S, 'broken'); log(S, mate, '貸しを返す約束を、破った'); return false; }
  // これまでの貸し借りを、ひと言で
  function story(S, mate) { const o = (S.owe || {})[mate], since = y => (S.year === y ? '今年' : S.year - y === 1 ? '去年' : `${S.year - y}年前`); return !o ? 'まだ貸し借りはない' : lent(S, mate) && o.n >= 2 ? `${since(o.x || o.y)}、約束を破られた。貸しは倍になっている` : lent(S, mate) ? `${since(o.y)}、${o.nm}を${SLOT[o.s]}で通した貸しがある` : `${since(o.b || o.y)}、貸しを返してもらった`; }
  // その同僚が推してくる選手（こちらがよく見てきた選手は、なるべく避ける）
  function plea(S, mate) { const DR = root.CareerDraft || require('./career-draft.js'), mk = DR.market(S); return S.fav[mate].map(id => C.byId(S, id)).filter(x => x && !x.out).sort((a, b) => (a.lv > 1) - (b.lv > 1) || mk[a.id] - mk[b.id])[0] || null; }
  function deal(S, mate) {
    const t = terms(S, mate), c = plea(S, mate), O = S.owe || (S.owe = {}); S.deal = { mate, ...t }; if (t.give === null) { log(S, mate, O[mate].n >= 2 ? '倍にして、貸しを返してくれた' : '貸しを返してくれた'); O[mate] = { ...O[mate], n: 0, b: S.year }; S.mates[mate] = Math.min(5, S.mates[mate] + 1); C.count(S, 'deal'); return S.board; }
    log(S, mate, `${c ? c.nm : '推しの選手'}を${SLOT[t.give]}で通す側に回り、貸しを作った`);
    O[mate] = { n: 1, y: S.year, nm: c ? c.nm : '推しの選手', s: t.give }; if (c) { const j = S.board.findIndex(b => b.id === c.id); if (j >= 0 && j !== t.give) S.board[j] = S.board[t.give]; S.board[t.give] = { id: c.id, by: mate, fix: 1 }; } S.mates[mate] = Math.min(5, S.mates[mate] + 1); C.count(S, 'deal'); return S.board; }
  const helped = (S, slot) => !!(S.deal && S.deal.get.includes(slot));
  // 通った：一覧に自分の推薦を入れる
  function settle(S, id, slot, r) {
    const old = S.board[slot]; S.board[slot] = { id, by: 'me', bluff: r.bluff, all: r.all }; const j = S.board.findIndex((x, i) => i !== slot && x.id === id); if (j >= 0) S.board[j] = old; else if (old && old.id !== id) { // 同僚の案と同じ選手を同じ順位で推したときは、案の名札が替わるだけ（下の順位に重ねない）
      const k = S.board.findIndex((x, i) => i > slot && i < 5 && x.by !== 'me' && !x.fix); if (k >= 0) S.board[k] = old; } C.count(S, 'pass'); S.mood = Math.min(6, (S.mood || 0) + 3);
  }
  function drop(S, id, r, mood = -4) { S.rejected.push(id); C.count(S, 'fail'); if (r.all) S.trust = C.clamp(S.trust - 3, 0, 100); S.mood = Math.max(-8, (S.mood || 0) + mood); }
  const NEAR = 15;
  function propose(S, id, slot, text, o = {}) {
    if ((left(S) < 1 && !helped(S, slot)) || (S.board[slot] && (S.board[slot].fix || S.board[slot].by === 'me')) || S.board.some(b => b.id === id && b.fix)) return null; const c = C.byId(S, id), L = base(S, c, slot); (S.tx = S.tx || {})[id] = String(text).slice(0, 60); if (!helped(S, slot)) S.said++; S.spk = (S.spk || 0) + 1; const r = read(S, c, text, { ...o, slot }), b = total(L), luck = Math.round((C.rnd(S) - 0.5) * 16), short = PASS - b - r.v - luck; if (short > 0 && helped(S, slot)) { const m = r.mates.find(x => x.id === S.deal.mate); r.said.push({ who: m.n, t: '約束は守る。ここは私が責任を持つ', v: short }); r.v += short; m.v = 5; } const sum = b + r.v, ok = sum + luck >= PASS; // 賛成の約束がある順位は、足りない分を同僚が埋める。だから必ず通る
    if (r.all) C.count(S, 'allin'); if (r.bluff) C.count(S, 'bluff'); if (o.free) C.count(S, 'free'); if (ok && C.fits(S, c) === 0) C.count(S, 'force'); const near = !ok && PASS - sum - luck <= NEAR ? 1 : 0;
    if (ok) settle(S, id, slot, r); else if (!near || o.once) drop(S, id, r); return { ok, base: L, b, read: r, sum: sum + luck, pass: PASS, near: near && !o.once ? 1 : 0 };
  }
  // 部長に「この順位で獲る選手か」と聞かれた後。down：順位を下げる・more：材料をもう1つ出す・bow：引き下がる
  const lower = (S, slot) => S.board.findIndex((x, i) => i > slot && i < 5 && !x.fix && x.by !== 'me');
  function replies(S, id, slot) { const c = C.byId(S, id), s2 = lower(S, slot), L = []; if (s2 > 0) L.push({ k: 'down', t: `「${SLOT[s2]}でなら、いかがですか」`, s: '順位を下げて、もう一度聞いてもらう', slot: s2, v: WALL[s2] - WALL[slot] + 2 }); L.push(c.proof ? { k: 'more', t: `「${D.PROOF[c.m][c.top]}を、もう一度見てください」`, s: '証拠を、机の上に置く', v: 9 } : c.lv >= 2 ? { k: 'more', t: `「${c.lv}回見てきたのは、私だけです」`, s: '自分の足で見た回数で押す', v: 5 + c.lv } : { k: 'more', t: '「私の目を、信じてください」', s: '材料はない。気持ちだけで押す', v: 1 }); L.push({ k: 'bow', t: '「分かりました。今年は引きます」', s: '見送り。会議の空気は悪くならない', v: 0 }); return L; }
  function second(S, id, slot, r, k) {
    const q = replies(S, id, slot).find(x => x.k === k), to = q.slot || slot; if (k === 'bow') { drop(S, id, r.read, 1); return { k, ok: false, slot, sum: r.sum, q: '引き際を知っている。次の話を聞こう' }; } const luck = Math.round((C.rnd(S) - 0.5) * 10), sum = r.sum + q.v + luck, ok = sum >= PASS; if (ok) { settle(S, id, to, r.read); if (C.fits(S, C.byId(S, id)) === 0) C.count(S, 'force'); } else drop(S, id, r.read, -5); C.count(S, ok ? 'secok' : 'secng');
    return { k, ok, slot: to, sum, q: ok ? (k === 'down' ? `${SLOT[to]}なら、話は別だ。いいだろう` : 'そこまで言うなら、預けてみよう') : k === 'down' ? `${SLOT[to]}でも、うちの選手ではないな` : 'それは、さっきも聞いた' };
  }
  // 見送りの理由：足りなかった分・大きい順に3つまで・次に試せること。sec は部長に聞き返した後の返事
  const PLAIN = { '視察の回数': 'まだ、一度も試合を見ていない', '世間の評判': '名前が、ほとんど知られていない', '補強ポイントと違う': '今年の補強ポイントと違う選手', '監督の好みと違う': '監督が好まない型の選手', '海を渡ると、会見で話している': '海を渡ると話していて、断られるおそれがある', '数字が物足りない': '見てきた数字が、物足りない', '会議の空気が冷えている': '前の推薦が見送られ、空気が重い', '話が長くなってきた': '推薦が続き、聞く側が疲れている' };
  function whyNot(S, c, slot, r, sec) {
    if (sec && sec.k === 'bow') return { head: '自分から引いた。会議の空気は、悪くなっていない', L: [], tip: '' }; const sum = sec ? sec.sum : r.sum, at = sec ? sec.slot : slot, gap = Math.max(1, Math.ceil(PASS - sum)), L = (r.L || []).filter(x => x[1] < 0).map(([t, v]) => [/で推す$/.test(t) ? `${SLOT[slot]}で獲るには、もっと強い材料がいる` : PLAIN[t] || t, v]).concat(r.read.said.filter(x => x.v < 0).map(x => [`${x.who}「${x.t}」`, x.v])).sort((a, b) => (b[0] === PLAIN['視察の回数']) - (a[0] === PLAIN['視察の回数']) || a[1] - b[1]).slice(0, 3);
    const s2 = [1, 2, 3, 4].find(i => i > at && sum + WALL[i] - WALL[at] >= PASS + 2), more = (3 - c.lv) * 5 + (c.lv ? 0 : 8), tip = s2 !== undefined ? `${SLOT[s2]}で推していれば、届いていた` : c.lv < 3 && more >= gap ? `あと${3 - c.lv}回見ていれば、届いていた` : C.fits(S, c) === 0 ? `補強ポイント①（${C.need(S, 'main').name}）に合う選手なら、同じ話でも24有利になる` : c.lv < 3 ? `試合を見るほど通りやすい。1回で5ずつ有利になる` : '同僚の賛成枠がある順位なら、必ず通る'; return { head: `通るまで、あと${gap}足りなかった`, L, tip };
  }
  root.CareerMeeting = { whyNot, doubt, ask, log, replies, second, lower, chips, faces, PASS, MAX, SLOT, WALL, read, options, base, total, draft, terms, lent, story, extra, plea, helped, deal, propose, left };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerMeeting;
})(typeof window !== 'undefined' ? window : globalThis);
