// 極限の0.15秒：言葉（相手の心の声・脳内ログ・場面の説明）。数字の計算はしない
(function (root) {
  'use strict';
  const C = root.MomentCore, one = a => a[Math.floor(Math.random() * a.length)], T = k => C.TYPES[k].n, CELL = c => C.CELLS[c], col = c => C.COL[C.colOf(c)], row = c => C.ROW[C.rowOf(c)];
  // ---------- 観察で聞こえる、相手の心の声 ----------
  const BAT = { // 捕手の構え・投手の握り・呼吸・目線
    col: { 0: ['内だ。体を起こさせろ', '内を見せておくか'], 1: ['真ん中寄りでいい、腕を振れ', '甘くていい、強く来い'], 2: ['外だ。泳がせろ', '外で引っかけさせる'] },
    row: { 0: ['高めで目線を上げさせる', '高い球で、のけぞらせろ'], 1: ['高さは欲張るな', '腰の高さでいい'], 2: ['低く、低くだ', 'ひざ元に沈めろ'] },
    fam: { fast: ['縫い目に指がかかった…速い球', '力で押し切る'], side: ['手首が、わずかに寝た…曲がる球', '曲げて逃げるぞ'], drop: ['指が、深く挟んだ…落ちる球', '振らせて、落とす'] },
    strike: { true: ['ここは、入れてこい', '逃げたら負けだ。勝負'], false: ['振ってくれれば、もうけもの', '一つ外して、様子を見る'] },
    avoid: c => one([`${CELL(c)}は、前に打たれている…`, `${CELL(c)}だけは、投げたくない`])
  };
  const PIT = { // 打者の足・バット・目線・呼吸
    col: { 0: ['内に来る。腕をたたんで待つ', '踏み込まず、内を張る'], 1: ['真ん中を、逃さない', '甘い所だけ待つ'], 2: ['外だ。踏み込んでやる', '外に逃げる球を、追いかける'] },
    row: { 0: ['高めに浮いたら、たたく', '目線は上だ'], 1: ['ベルトの高さ、そこだけ見る', '腰の高さに来い'], 2: ['低めを、すくい上げる', 'ひざ元に、目を置いておけ'] },
    fam: { fast: ['速い球に、差し込まれるな', '真っすぐ一本で待つ'], side: ['曲がるのを、待っている', '変化を拾う'], drop: ['落ちるぞ、我慢だ', '落ちぎわを、たたく'] },
    hot: { true: ['次は、振る', '来たら打つ。それだけだ'], false: ['まだ振らない。球を見る', '一球、待つ'] }
  };
  function frag(role, f) { const L = role === 'bat' ? BAT : PIT; if (f.avoid !== undefined) return L.avoid(f.avoid); if (f.col !== undefined) return one(L.col[f.col]); if (f.row !== undefined) return one(L.row[f.row]); if (f.fam) return one(L.fam[f.fam]); if (f.hot !== undefined) return one(L.hot[f.hot]); return one(L.strike[f.strike]); }
  // 声の下に出す、読み取ったことの短いまとめ
  function gist(role, f) { if (f.avoid !== undefined) return `${CELL(f.avoid)}を避けている`; if (f.col !== undefined) return role === 'bat' ? `${C.COL[f.col]}を要求` : `${C.COL[f.col]}を待っている`; if (f.row !== undefined) return role === 'bat' ? `${C.ROW[f.row]}を要求` : `${C.ROW[f.row]}を待っている`; if (f.fam) return role === 'bat' ? `${C.FAM[f.fam]}の握り` : `${C.FAM[f.fam]}を待っている`; if (f.hot !== undefined) return f.hot ? '振ってくる' : '待ってくる'; return f.strike ? 'ストライクを取りに来る' : 'ボール球で誘う'; }

  const LOCK = ['そこは、捨てたな', '待っていないのは、分かっていた', 'もらった', 'その顔は、読んでいない'], GIFT = ['しまった、抜けた', '指が、もう…'], ROOTED = ['根負けだ。次は甘く来る', '相手の肩で、息をしている'];
  // ---------- 答え合わせ（1球ごと） ----------
  const WHY = {
    count: ['まずは、形どおりにストライクを取りに来た', 'カウントを整えるための1球だった'], finish: ['ここで決めるつもりだった', '2ストライクから、いちばん自信のある球'], must: ['ボールを出せない。入れるしかなかった'], chase: ['振らせるための、ボール球だった', '当たっても内野ゴロ、という計算'], show: ['次の球のための、見せ球だった', '目線を動かすのが目的だった'], waste: ['はっきり外して、反応を見ていた'], dead: ['あなたが捨てている所を、感じ取って投げた'], study: ['前に打たれた所を避けて、組み立てを変えていた'], gift: ['根負けして、指にかからなかった']
  };
  const RES = { ball: 'ボール', look: '見逃しストライク', whiff: '空振り', foul: 'ファウル', weak: '引っかけた', fly: '打ち上げた', line: '芯でとらえたが、野手の正面', single: '安打', double: '二塁打', triple: '三塁打', hr: '本塁打' };
  const END = { single: '安打', double: '二塁打', triple: '三塁打', hr: '本塁打', infield: '内野安打', walk: '四球', klook: '見逃し三振', kswing: '空振り三振', ground: '内野ゴロ', dp: '併殺', fly: '外野フライ', sac: '犠牲フライ', line: 'ライナー、正面' };
  const cellsText = x => (!x.length ? '何も捨てなかった' : x.length >= 7 ? `${[0, 1, 2, 3, 4, 5, 6, 7, 8].filter(c => !x.includes(c)).map(CELL).join('と')}だけを残した` : (() => { const c3 = [0, 1, 2].filter(q => [q, q + 3, q + 6].every(v => x.includes(v))), r3 = [0, 1, 2].filter(q => [q * 3, q * 3 + 1, q * 3 + 2].every(v => x.includes(v))), rest = x.filter(v => !c3.includes(C.colOf(v)) && !r3.includes(C.rowOf(v))); return `${[...c3.map(q => ['内角', '真ん中の列', '外角'][q]), ...r3.map(q => ['高め', '真ん中の高さ', '低め'][q]), ...rest.map(CELL)].join('・')}を捨てた`; })());
  function mine(role, e) {
    if (role === 'pit') return e.slip ? `${CELL(e.aim)}の${T(e.type)}を狙ったが、指が滑った` : `${e.act === 'show' ? '見せ球に、' : ''}${CELL(e.aim)}${e.act === 'show' ? 'の外' : ''}の${T(e.type)}`;
    const t = e.xt.length ? `、球種は${e.xt.map(T).join('・')}を捨てた` : '', a = e.act === 'go' ? `残り${e.t.toFixed(3)}秒で、振った` : e.act === 'cut' ? 'カットに行った' : e.look === 'lock' ? '硬直して、動けなかった' : '見送った'; return `${cellsText(e.x)}${t}。${a}`;
  }
  function theirs(role, e, rv) {
    if (role === 'pit') { const w = cellsText(e.mx).replace('捨てた', '捨てていた').replace('残した', '待っていた').replace('捨てなかった', '捨てていなかった'), m = e.mf.length ? `、${C.FAM[e.mf[0]]}も頭になかった` : ''; return `${rv.name}は、${w}${m}。${e.tn >= .55 ? '前の球と同じ道に見えていた。' : ''}${e.look === 'lock' ? '意識の外だった' : e.look === 'match' ? '待っていた所に来た' : e.look === 'lure' ? 'ボール球が、好きな所に見えた' : 'はっきりボールと分かった'}`; }
    return `${CELL(e.cell)}${e.ball ? 'から外れる' : 'の'}${T(e.type)}。${one(WHY[e.why] || WHY.count)}`;
  }
  // 1打席のひと言まとめ
  function verdict(role, ab) {
    const L = ab.log, last = L[L.length - 1], d = ab.done; if (role === 'bat') { const miss = L.filter(e => e.look === 'lock').length, good = L.filter(e => e.look === 'match').length, bluff = L.reduce((a, e) => a + (e.frags || []).filter(f => !f.ok && !f.mark).length, 0); if (d.hit && last.focus >= .7) return '捨てたぶんだけ、強く打てた。読み勝ち'; if (d.hit) return '張りきれなかったが、体が反応した'; if (d.k === 'walk') return '相手が、勝負を避けた'; if (miss >= 2) return `捨てた所に${miss}球。心の声の${bluff ? `うち${bluff}つは嘘だった` : '読み方がずれた'}`; if (last.look === 'lure') return '狙いどおりに見えた球が、最後に逃げた'; if (good && last.look === 'match') return '読みは合っていた。足りなかったのは、0.15秒'; return '組み立ての勝ちは、相手にあった'; }
    const slip = L.filter(e => e.slip).length, tn = L.filter(e => e.tn >= .55).length; if (d.ok) return tn ? '同じ道から、違う球。打者は最後まで絞れなかった' : last.look === 'lock' ? '意識の外に、投げ切った' : '力で押し切った'; if (slip) return '乱れた心拍が、指先に出た'; if (d.k === 'walk') return '慎重になりすぎた'; return '待っている所へ、投げてしまった';
  }

  // ---------- 場面と知らせ ----------
  const STAKE = { test: '一軍昇格テスト', up: '昇格がかかる', down: '降格がかかる', deal: '契約更改の前', inc: 'あと1つで、出来高達成', final: '優勝がかかる最終戦' };
  const GOAL = { drive: n => (n > 1 ? `${n}点以上入れれば成功` : '走者をかえせば成功'), reach: () => '塁に出れば成功', long: () => '長打を打てば成功', hold: () => '点をやらずに抑えれば成功' };
  const NEWS = { call: ['一軍昇格', 'ロッカーに、自分の名前が入った'], stay: ['二軍残留', '次の機会まで、泥にまみれる'], up: ['立場が上がった', 'スタメン表の、上の行に名前が動いた'], down: ['立場が下がった', '監督の目が、別の選手に向いた'], farm: ['二軍降格', '荷物をまとめて、二軍の球場へ。次は昇格テスト'], train: ['特訓の枠を1つ失った', '3回続けての失敗。オフに選べる能力が減る'], inc: ['出来高を達成', '契約の上乗せが確定した'] };
  const NEWS_P = { up: ['立場が上がった', '任される回が、1つ後ろになった'], down: ['立場が下がった', 'ブルペンで呼ばれる順番が、後ろになった'] };
  const news = (role, k) => (role === 'pit' && NEWS_P[k]) || NEWS[k];
  const RESULT = { hr: d => (d.big ? '打った瞬間、だれも動かなかった' : '打球は、そのままスタンドへ'), double: () => '外野の間を、抜けていく', triple: () => '走れ、走れ。三塁へ', single: () => '野手の間を、破った', infield: () => '詰まった。それでも、足が勝った', walk: () => '見極めた。バットを置いて、一塁へ', klook: () => '手が、出なかった', kswing: () => 'バットは、空を切った', ground: () => '芯を外された', dp: () => '最悪の、4-6-3', fly: () => '上がりすぎた打球は、グラブの中', sac: () => '深い。走者が、かえってくる', line: () => 'とらえた。けれど、正面' };
  const RESULT_P = { klook: () => '打者は、一歩も動けなかった', kswing: () => 'バットの下を、球が通った', ground: () => '芯を外した。内野の前へ', dp: () => '狙いどおり、4-6-3', fly: () => '高く上がって、グラブの中', line: () => '痛い当たり。それでも、正面', sac: () => '深いフライ。走者がかえる', walk: () => '入らない。満塁の声が、遠くに聞こえる', single: () => '内野の間を、抜かれた', infield: () => '打ち取った当たりが、間に合わない', double: () => '外野手の頭を、越えていく', triple: () => 'ボールが、フェンスを転がる', hr: () => '振り返らなくても、分かった' };
  const said = (role, d) => (role === 'bat' ? RESULT : RESULT_P)[d.k](d), SFX = { hr: 'カキィン', double: 'カァン', triple: 'カァン', single: 'カンッ', infield: 'ガッ', ground: 'ガキッ', weak: 'ガキッ', dp: 'ガキッ', fly: 'カッ', sac: 'カッ', line: 'カンッ', foul: 'チッ', whiff: 'ブンッ', look: 'ズバン', ball: 'バシッ' };
  const NOTE = { new: n => `${n.who}が、${T(n.t)}を覚えた`, role: n => `${n.who}が、重要な場面を任されるようになった` };
  root.MomentWords = { frag, gist, LOCK, GIFT, ROOTED, WHY, RES, END, mine, theirs, verdict, STAKE, GOAL, news, said, SFX, NOTE, one, cellsText };
})(typeof window !== 'undefined' ? window : globalThis);
