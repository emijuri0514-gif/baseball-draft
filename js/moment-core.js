// 極限の0.15秒：計算と状態（画面・音・絵は持たない。node でもそのまま動く）
// ・データの形
//   Player         { name, role:'bat'|'pit', pos, hand:'右'|'左', base:{能力}, bonusStats:{伸ばしたぶん}, camp:[特訓], awake:[限界突破した能力], src:{kind,label} }  元の選手のデータ（base）は書き換えない
//   MatchSituation { g, inning, top, outs, bases:[一,二,三], my, op, goal, need, level, stake:[査定の種類], test, title, rival（相手の番号） }
//   RivalryLog     { id, name, mate, team, hand, types, style, vs:{n,ok,ng}, mem:{cell:[9],type:{}}, last:[{y,g,cell,type,res}], old:'古い分のまとめ', foe（古巣など） }
//   ContractState  { salary, kind:'money'|'role'|'move'|'first', gain, pain, inc:{need,bonus}, hist:[{y,team,salary}] }
// ・コースは0〜8（高め・真ん中・低め × 内・中・外。打者から見た内と外）。画面での左右は、利き腕を見て絵の側で決める
(function (root) {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sum = a => a.reduce((x, y) => x + y, 0);
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (a, r) => a[Math.floor(r() * a.length)], gauss = r => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / Math.SQRT1_2; };
  function draw(w, r) { let u = r() * sum(w); for (let i = 0; i < w.length; i++) { u -= w[i]; if (u < 0) return i; } return w.length - 1; } // 重みつきのくじ。番号を返す

  // ---------- 言葉の元になる決まり ----------
  const STATS = { bat: [['eye', '選球眼'], ['meet', 'ミート'], ['pow', 'パワー'], ['run', '走力'], ['def', '守備']], pit: [['vel', '球速'], ['stf', '球威'], ['con', '制球'], ['brk', '変化球'], ['sta', 'スタミナ']] };
  const TYPES = { // fam：fast 速い球・side 曲がる球・drop 落ちる球。v：速さ、bx・by：曲がり（+は外・下）
    st: { n: '直球', fam: 'fast', v: 1, bx: 0, by: -.04 }, sh: { n: 'シュート', fam: 'fast', v: .96, bx: -.16, by: .05 }, ct: { n: 'カット', fam: 'fast', v: .94, bx: .14, by: .03 },
    sl: { n: 'スライダー', fam: 'side', v: .87, bx: .30, by: .10 }, cv: { n: 'カーブ', fam: 'side', v: .76, bx: .16, by: .34 }, fk: { n: 'フォーク', fam: 'drop', v: .88, bx: 0, by: .32 }, ch: { n: 'チェンジアップ', fam: 'drop', v: .80, bx: -.08, by: .22 }
  };
  const FAM = { fast: '速い球', side: '曲がる球', drop: '落ちる球' }, CELLS = ['内角高め', '真ん中高め', '外角高め', '内角', 'ど真ん中', '外角', '内角低め', '真ん中低め', '外角低め'];
  const COL = ['内', '真ん中', '外'], ROW = ['高め', '真ん中の高さ', '低め'], colOf = c => c % 3, rowOf = c => Math.floor(c / 3);
  // 立場の階段
  const RANKS = { bat: ['二軍', '代打・守備固め', '下位打線', 'スタメン定着', 'クリーンナップ', '4番'], pit: ['二軍', '敗戦処理', '中継ぎ', '勝ちパターン', '8回の男', '守護神'] };
  const TUNE = {
    games: 143, perYear: [18, 22], ideal: 0.05, // ideal：0.15秒のうち、残りがこの秒のときに叩くと芯
    scan: 3, scanTrue: .66, trust0: 45,
    sp: 8, spLose: .3, train: 3, maxAge: 40,
    pay: [600, 1400, 3000, 6000, 12000, 24000], payMin: 440
  };
  const CAMPS = {
    zone: { n: 'ゾーン絞り', d: '捨てた球に手が出る。硬直しても、カットが決まりやすい', who: 'bat' }, cut: { n: 'カット練磨', d: 'カットの成功が上がり、相手の根負けも早まる', who: 'bat' }, aura: { n: '威圧感', d: '相手が勝負を怖がる。ボール球と甘い球が増える', who: 'bat' },
    tunnel: { n: 'トンネル研磨', d: '前の球と同じ道に見せる力が上がる', who: 'pit' }, bait: { n: '見せ球の間合い', d: '見せ球で、打者の意識が大きく動く', who: 'pit' }, heart: { n: '心臓強化', d: '満塁・3ボール・査定の場面でも、心拍が乱れにくい', who: 'both' }
  };
  const has = (p, c) => (p.camp || []).includes(c);
  const val = (p, k) => clamp((p.base[k] || 50) + ((p.bonusStats || {})[k] || 0), 1, 99);
  const capOf = (p, k) => ((p.awake || []).includes(k) ? 99 : Math.min(92, (p.base[k] || 50) + 13 + (p.room || 0))); // 伸ばせる上限（年ごとに少し広がる）。限界突破で外れる

  // ---------- 相手 ----------
  const STYLE = { bold: '強気', wary: '慎重', trick: '裏をかく' };
  function makeRival(role, lv, r, name, team, id) { // role：相手の役（pit＝相手は投手と捕手、bat＝相手は打者）。lv：0〜5
    const o = { id, name: name(), mate: name(), team, hand: r() < .28 ? '左' : '右', lv: clamp(48 + lv * 6 + gauss(r) * 4, 38, 92), style: pick(['bold', 'wary', 'trick'], r), vs: { n: 0, ok: 0, ng: 0 }, mem: { cell: Array(9).fill(0), type: {} }, last: [], old: '' };
    if (role === 'pit') { const rest = ['sl', 'cv', 'fk', 'ch', 'sh', 'ct'].sort(() => r() - .5); o.types = ['st', ...rest.slice(0, r() < .45 ? 3 : 2)]; o.kmh = Math.round(clamp(143 + lv * 1.6 + gauss(r) * 3, 136, 160)); }
    else { o.want = pick([0, 1, 2], r); o.wantFam = pick(['fast', 'fast', 'side', 'drop'], r); }
    return o;
  }
  // 因縁の記録を残す。新しい6件だけ細かく持ち、古い分はまとめる
  function remember(rv, e) { rv.vs.n++; rv.vs[e.ok ? 'ok' : 'ng']++; rv.last.push(e); if (rv.last.length > 6) { rv.last.shift(); rv.old = `これまで${rv.vs.n}回対決`; } }

  // ---------- 1打席：野手（自分が打者） ----------
  const newAB = (S, sit, r) => ({ sit, r, B: 0, S: 0, n: 0, tired: 0, scans: scansOf(S), log: [], bases: sit.bases.slice(), outs: sit.outs, runs: 0, seen: [], x: [], xt: [], frags: [], done: null, role: S.player.role, dead: Array(9).fill(0) });
  const scansOf = S => { const p = S.player, k = p.role === 'bat' ? val(p, 'eye') : val(p, 'con'); return clamp(TUNE.scan + Math.floor((k - 52) / 14), 2, 6); };
  const full = b => b[0] && b[1] && b[2];
  // 相手のスコアラーがまとめた「打たれた所」。前の年までの分（S.scout）と、その投手の記憶を重ねる。夏場は研究が進む
  function wary(S, rv, k, isType) { const y = S.scout, s = S.game > 70 && S.game < 112 ? 1.35 : 1, a = isType ? (y.type[k] || 0) : y.cell[k], b = isType ? (rv.mem.type[k] || 0) : rv.mem.cell[k]; return clamp((a * .8 + b * .7) * s, 0, 3); }
  // バッテリーの次の1球。狙いと裏の意図も決める
  function planPitch(S, ab, rv) {
    const { r } = ab, p = S.player, aura = (val(p, 'pow') - 60) * .003 + (has(p, 'aura') ? .1 : 0), last = ab.log[ab.log.length - 1], gift = ab.tired >= 100;
    if (gift) { const c = pick([1, 3, 4, 5], r), t = pick(rv.types, r); return { cell: c, type: t, ball: false, why: 'gift', gift: true }; }
    let pz = .60 + (ab.B === 3 ? .26 : ab.B === 2 ? .08 : 0) - (ab.S === 2 ? .20 : 0) - (ab.S === 2 && ab.B < 2 ? .10 : 0) + (full(ab.bases) ? .12 : 0) - aura + (rv.style === 'bold' ? .07 : rv.style === 'wary' ? -.05 : 0); pz = clamp(pz, .22, .93);
    const ball = r() > pz, w = CELLS.map((_, c) => { let v = [1, .55, 1.05, 1.1, .32, 1.35, 1.15, .95, 1.75][c]; v *= Math.exp(-wary(S, rv, c)); v *= 1 + ab.dead[c] * .55 + (S.scout.dead[c] || 0) * .28; if (ab.B === 3) v = v * .6 + .5; return Math.max(.05, v); });
    const cell = draw(w, r), tw = rv.types.map(t => { const T = TYPES[t]; let v = t === 'st' ? 1.7 : 1; v *= Math.exp(-wary(S, rv, t, true) * .8); if (ab.S === 2 && T.fam === 'drop') v *= 1.7; if (ab.B === 3 && T.fam !== 'fast') v *= .55; if (ab.bases[2] && T.fam === 'drop') v *= .7; if (last && last.type === t) v *= rv.style === 'trick' ? 1.15 : .75; if (rv.fresh === t) v *= 1.8; return v; });
    const type = rv.types[draw(tw, r)]; let why = ball ? (ab.S === 2 ? 'chase' : r() < .45 ? 'show' : 'chase') : ab.S === 2 ? 'finish' : ab.B === 3 ? 'must' : ab.dead[cell] ? 'dead' : wary(S, rv, 4) > .4 || S.scout.any ? 'study' : 'count';
    if (ball && ab.B < 3 && r() < .22) why = 'waste';
    return { cell, type, ball, why };
  }
  // 観察：捕手の構え・握り・呼吸・目線。mark は「嘘くさい」と見抜いた印（選球眼）
  const TARGETS = [['mitt', '構え'], ['grip', '握り'], ['breath', '呼吸'], ['eyes', '目線']];
  function scan(S, ab, rv, plan, key) {
    if (ab.scans <= 0) return null; ab.scans--; const { r } = ab, eye = val(S.player, 'eye'), truth = r() < TUNE.scanTrue - (rv.style === 'trick' ? .09 : 0) + (eye - 55) * .0025, T = TYPES[plan.type]; let c;
    const other = (a, x) => pick(a.filter(y => y !== x), r);
    if (key === 'mitt') { const row = r() < .4; c = row ? { row: truth ? rowOf(plan.cell) : other([0, 2], rowOf(plan.cell)) } : { col: truth ? colOf(plan.cell) : other([0, 2], colOf(plan.cell)) }; }
    else if (key === 'grip') { const F = [...new Set(rv.types.map(t => TYPES[t].fam))]; c = { fam: truth || F.length < 2 ? T.fam : other(F, T.fam) }; }
    else if (key === 'breath') c = { strike: truth ? !plan.ball : plan.ball };
    else { // 目線：打たれた記憶があれば、避けたい所が読める（いつも本当）。なければ、走者の状況から
      const best = CELLS.map((_, i) => [i, wary(S, rv, i)]).sort((a, b) => b[1] - a[1])[0]; if (best[1] > .45) { const f = { key, avoid: best[0], ok: true, mark: false }; ab.frags.push(f); return f; }
      c = { fam: truth ? T.fam : other(['fast', 'side', 'drop'], T.fam) };
    }
    const ok = c.row !== undefined ? c.row === rowOf(plan.cell) : c.col !== undefined ? c.col === colOf(plan.cell) : c.fam ? c.fam === T.fam : c.strike === !plan.ball, f = { key, ...c, ok, mark: !ok && r() < clamp((eye - 38) / 62, .08, .92) }; ab.frags.push(f); return f;
  }
  // 集中：捨てるほど、残した所に集まる（0〜1）
  const focusOf = (ab, types) => clamp(ab.x.length / 8 * .72 + (types.length > 1 ? ab.xt.length / (types.length - 1) : 1) * .28, 0, 1);
  // 球が来たとき、どう見えるか。match 狙いどおり／lure 狙いに似たボール球／lock 捨てた所のストライク／off はっきりしたボール
  function look(ab, plan) { const x = ab.x.includes(plan.cell) || ab.xt.includes(plan.type); return plan.ball ? (x || plan.why === 'waste' ? 'off' : 'lure') : x ? 'lock' : 'match'; }
  const tolOf = (S, ab, focus) => { const p = S.player; return (.0062 - S.rank * .0002 + (val(p, 'meet') - 45) * .00012 + focus * .0062) * (ab.sit.stake.length && !has(p, 'heart') ? .88 : 1); };
  // 決断。act：go・cut・hold。t：叩いたときの、0.15秒の残り
  function swing(S, ab, rv, plan, act, t) {
    const { r } = ab, p = S.player, F = focusOf(ab, rv.types), L = look(ab, plan), T = TYPES[plan.type], dev = Math.abs(t - TUNE.ideal), early = t > TUNE.ideal, e = { n: ab.n + 1, x: ab.x.slice(), xt: ab.xt.slice(), frags: ab.frags, cell: plan.cell, type: plan.type, ball: plan.ball, why: plan.why, look: L, act, t: Math.round(t * 1000) / 1000, focus: Math.round(F * 100) / 100, B: ab.B, S: ab.S };
    let res; const stuff = (rv.lv - 60) * .004 + S.rank * .007;
    if (act === 'hold') res = plan.ball ? 'ball' : 'look';
    else if (act === 'cut') {
      const pc = clamp(.60 + (val(p, 'meet') - 55) * .006 - stuff + (has(p, 'cut') ? .13 : 0) - (L === 'lock' ? (has(p, 'zone') ? .04 : .16) : 0) - clamp((dev - .035) * 5, 0, .3), .12, .95);
      res = r() < pc ? 'foul' : r() < .72 ? 'whiff' : 'weak';
    } else if (L === 'lock') res = 'look';
    else {
      const tol = tolOf(S, ab, F), q = clamp(1 - (dev - tol) / (tol * 3.2), 0, 1); e.q = Math.round(q * 100) / 100; e.early = early;
      if (L === 'lure') { const u = r(); res = u < .46 ? 'whiff' : u < .76 ? 'foul' : u < .95 ? 'weak' : 'single'; }
      else if (L === 'off') res = r() < .72 ? 'whiff' : 'foul';
      else {
        const pw = val(p, 'pow') + F * 22 + (plan.gift ? 14 : 0) + [0, 2, -2, 0, 7, 0, -4, 0, -6][plan.cell] - (rv.lv - 60) * .35;
        if (q >= 1) { const hr = clamp((pw - 62) / 90 + (F > .72 ? .08 : 0), .03, .62), u = r(); res = u < hr ? 'hr' : u < hr + .20 ? 'double' : u < hr + .20 + (r() < (val(p, 'run') - 40) / 900 ? .06 : 0) ? 'triple' : u < .90 ? 'single' : 'line'; }
        else if (q > .55) { const u = r(), h = clamp(.46 + F * .10 - stuff + (plan.gift ? .1 : 0), .2, .75); res = u < h * .78 ? 'single' : u < h ? 'double' : u < h + .28 ? 'foul' : early ? 'weak' : 'fly'; }
        else if (q > 0) { const u = r(); res = u < .12 ? 'single' : u < .52 ? 'foul' : early ? 'weak' : 'fly'; }
        else res = r() < .62 ? 'whiff' : 'foul';
      }
    }
    // 残した所に来たのに振り遅れ・空振りでも、相手は「狙われていた」と気づく
    return apply(S, ab, rv, e, res);
  }
  // 1球の結果を、カウント・走者・打席の終わりに反映する（野手・投手で共通。res は打者から見た結果）
  function apply(S, ab, rv, e, res) {
    ab.n++; const p = S.player, bat = ab.role === 'bat', L = e.look; e.res = res; ab.seen.push([e.cell, e.type]);
    if (bat && (L === 'lock' || e.x.includes(e.cell)) && !e.ball) ab.dead[e.cell]++; // 捨てている所を、相手も感じ取る
    if (res === 'ball') ab.B++; else if (res === 'look' || res === 'whiff') ab.S++;
    else if (res === 'foul') { if (ab.S < 2) ab.S++; if (bat) { ab.tired += (e.act === 'cut' ? 17 : 8) + (has(p, 'cut') ? 7 : 0) + (ab.n > 6 ? 5 : 0); if (e.act === 'cut' && ab.S === 2 && ab.scans < 6 && ab.r() < .5) { ab.scans++; e.plus = true; } } else ab.tired += 10; }
    e.tired = Math.min(100, Math.round(ab.tired)); ab.log.push(e); ab.frags = [];
    if (e.why === 'gift') ab.tired = 40;
    const end = ab.B >= 4 ? 'walk' : ab.S >= 3 ? (res === 'look' ? 'klook' : 'kswing') : ['single', 'double', 'triple', 'hr', 'weak', 'fly', 'line'].includes(res) ? res : null;
    if (end) finish(S, ab, rv, end); return { res, look: L, done: ab.done, e };
  }
  // 打席の結果：走者を進め、点とアウトを数える。weak：詰まった当たり（併殺・内野安打は走力）
  function finish(S, ab, rv, k) {
    const { r } = ab, b = ab.bases, sp = ab.role === 'bat' ? val(S.player, 'run') : 58; let runs = 0, outs = 0, name = k, hit = false; const force = () => { if (b[0]) { if (b[1]) { if (b[2]) runs++; b[2] = 1; } b[1] = 1; } b[0] = 1; };
    if (k === 'walk') force();
    else if (k === 'hr') { runs = 1 + sum(b); b.fill(0); hit = true; } else if (k === 'triple') { runs = sum(b); b.fill(0); b[2] = 1; hit = true; } else if (k === 'double') { runs = b[1] + b[2] + (b[0] && r() < .45 + (ab.outs === 2 ? .25 : 0) ? 1 : 0); const f = b[0] && runs < sum(b); b.fill(0); b[1] = 1; if (f) b[2] = 1; hit = true; }
    else if (k === 'single') { runs = b[2] + (b[1] && r() < .56 + (ab.outs === 2 ? .24 : 0) ? 1 : 0); const f1 = b[0], f2 = b[1] && runs < b[1] + b[2]; b.fill(0); b[0] = 1; if (f1) b[1] = 1; if (f2) b[2] = 1; hit = true; }
    else if (k === 'weak') { // 内野ゴロ
      if (r() < clamp((sp - 58) * .008, .01, .28)) { name = 'infield'; hit = true; force(); } else if (b[0] && ab.outs < 2 && r() < clamp(.52 - (sp - 55) * .012, .10, .70)) { name = 'dp'; outs = 2; if (b[2] && ab.outs === 0) runs++; b[0] = b[1] && b[2] ? 0 : 0; b[2] = b[1]; b[1] = 0; } else { outs = 1; name = 'ground'; if (b[2] && ab.outs < 2 && r() < .5) { runs++; b[2] = 0; } }
    } else if (k === 'fly') { outs = 1; if (b[2] && ab.outs < 2 && r() < .55) { runs++; b[2] = 0; name = 'sac'; } } else if (k === 'line') outs = 1; else outs = 1;
    ab.outs += outs; if (ab.outs >= 3 && outs && !['dp'].includes(name) && runs && name !== 'sac') runs = 0; if (ab.outs >= 3 && name === 'dp') runs = 0; ab.runs = runs; ab.done = { k: name, runs, outs, hit };
    const st = ab.sit, d = ab.done, off = st.my, need = st.need;
    if (ab.role === 'bat') { d.ok = st.goal === 'reach' ? hit || k === 'walk' : st.goal === 'long' ? ['double', 'triple', 'hr'].includes(name) : runs >= need; d.big = name === 'hr' || (st.inning >= 9 && !st.top && off + runs > st.op && off <= st.op && runs > 0); d.half = !d.ok && (hit || k === 'walk' || runs > 0); d.bad = !d.ok && !d.half && (name === 'dp' || ((name === 'klook' || name === 'kswing') && sum(st.bases) >= 2)); }
    else { d.ok = runs === 0 && outs > 0; d.big = d.ok && (name === 'kswing' || name === 'klook' || name === 'dp') && sum(st.bases) >= 2; d.half = !d.ok && runs === 0; d.bad = runs >= 2; }
  }

  // ---------- 1打席：投手（自分が投げる） ----------
  // 打者の頭の中：コースと球種ごとの意識（mind）。低い所は捨てている。前の球の残像と、これまでの配球の記憶で動く
  function mindOf(S, ab, rv) {
    const p = S.player, last = ab.log[ab.log.length - 1], cell = CELLS.map((_, c) => { let v = 1 + (colOf(c) === rv.want ? .75 : 0) + (rowOf(c) === 1 ? .25 : 0) - (c === 8 || c === 0 ? .15 : 0) + clamp(rv.mem.cell[c] * .55 + S.scout.cell[c] * .6, 0, 1.6); if (last) { const d = Math.hypot(colOf(c) - colOf(last.cell), rowOf(c) - rowOf(last.cell)); v += (last.act === 'show' ? 1.25 + (has(p, 'bait') ? .5 : 0) : .7) * Math.exp(-d * .9); } return v + (ab.wob || (ab.wob = CELLS.map(() => gauss(ab.r) * .16)))[c]; });
    const fam = ['fast', 'side', 'drop'].reduce((o, f) => { o[f] = 1 + (rv.wantFam === f ? .7 : 0) + (last && TYPES[last.type].fam === f ? .6 : 0) + (ab.S === 2 && f === 'drop' ? .3 : 0) + clamp((S.scout.fam[f] || 0) * .5, 0, 1); return o; }, {});
    const k = rv.style === 'bold' ? 5 : rv.style === 'wary' ? 3 : 4, drop = clamp(k - (ab.S === 2 ? 1 : 0) + (ab.B >= 2 && ab.S < 2 ? 1 : 0), 1, 5), order = cell.map((v, c) => [c, v]).sort((a, b) => a[1] - b[1]), F = Object.entries(fam).sort((a, b) => a[1] - b[1]);
    return { cell, fam, x: order.slice(0, drop).map(a => a[0]), xf: F[1][1] - F[0][1] > .34 && ab.S < 2 ? [F[0][0]] : [] };
  }
  const PSCAN = [['feet', '足元'], ['bat', 'バット'], ['eyes', '目線'], ['breath', '呼吸']];
  function pscan(S, ab, rv, mind, key) {
    if (ab.scans <= 0) return null; ab.scans--; const { r } = ab, eye = (val(S.player, 'con') + val(S.player, 'brk')) / 2, truth = r() < TUNE.scanTrue + .06 - (rv.style === 'trick' ? .1 : 0) + (eye - 55) * .0022, cs = [0, 1, 2].map(c => mind.cell[c] + mind.cell[c + 3] + mind.cell[c + 6]), rs = [0, 1, 2].map(q => mind.cell[q * 3] + mind.cell[q * 3 + 1] + mind.cell[q * 3 + 2]), arg = a => a.indexOf(Math.max(...a)), oth = (a, x) => pick(a.filter(y => y !== x), r); let c, ok = truth;
    if (key === 'feet') { const v = arg(cs); c = { col: truth ? v : oth([0, 1, 2], v) }; } else if (key === 'eyes') { const v = arg(rs); c = { row: truth ? v : oth([0, 1, 2], v) }; } else if (key === 'bat') { const v = Object.entries(mind.fam).sort((a, b) => b[1] - a[1])[0][0]; c = { fam: truth ? v : oth(['fast', 'side', 'drop'], v) }; } else { const v = ab.B >= 2 || rv.style === 'bold'; c = { hot: truth ? v : !v }; ok = truth; }
    const f = { key, ...c, ok, mark: !ok && r() < clamp((eye - 38) / 62, .08, .92) }; ab.frags.push(f); return f;
  }
  // 心拍：針の揺れの大きさ（1 がふつう）。3ボール・満塁・査定で乱れる。制球と心臓強化で抑える
  function pulse(S, ab) { const p = S.player, con = val(p, 'con'), hot = (ab.B === 3 ? .45 : 0) + (full(ab.bases) ? .35 : 0) + (ab.sit.stake.length ? .15 : 0) + clamp(ab.n - 5, 0, 5) * .04 * (1 - (val(p, 'sta') - 50) / 60); return clamp(1.12 - (con - 50) * .008 + hot * (1 - (con - 50) * .008) * (has(p, 'heart') ? .45 : 1), .5, 1.9); }
  const relTol = S => .16 + (val(S.player, 'con') - 50) * .0028;
  // 前の球と同じ道に見えるか（0〜1）
  function tunnel(S, last, now) { if (!last) return 0; const p = S.player, d = Math.hypot(colOf(last.cell) - colOf(now.cell), rowOf(last.cell) - rowOf(now.cell)), diff = TYPES[last.type].fam !== TYPES[now.type].fam ? 1 : last.type !== now.type ? .55 : .1; return clamp((d < .1 ? 1 : d < 1.1 ? .8 : d < 1.5 ? .45 : .1) * diff * (.55 + (val(p, 'vel') - 50) * .008 + (has(p, 'tunnel') ? .22 : 0)), 0, 1); }
  // 投げる。aim：{ cell, type, show（見せ球＝ボールにする） }、off：針の中心からのずれ（0〜1）
  function pitch(S, ab, rv, mind, aim, off) {
    const { r } = ab, p = S.player, last = ab.log[ab.log.length - 1], tol = relTol(S), now = { cell: aim.cell, type: aim.type }, e = { n: ab.n + 1, act: aim.show ? 'show' : 'zone', aim: aim.cell, cell: aim.cell, type: aim.type, ball: !!aim.show, off: Math.round(off * 100) / 100, mx: mind.x.slice(), mf: mind.xf.slice(), frags: ab.frags, B: ab.B, S: ab.S, x: [], xt: [] };
    let miss = 0; if (off > tol * 2.3) miss = 2; else if (off > tol) miss = 1; if (miss === 2 || (miss === 1 && r() < .10)) { e.slip = true; e.cell = now.cell = pick([4, 4, 1, 3, 5], r); e.ball = aim.show ? r() < .55 : r() < .18; } else if (miss === 1) { if (r() < .5) { e.ball = !aim.show ? r() < .62 : true; } else { const q = [e.cell - 1, e.cell + 1, e.cell - 3, e.cell + 3].filter(c => c >= 0 && c < 9 && (Math.abs(c - e.cell) === 3 || rowOf(c) === rowOf(e.cell))); e.cell = now.cell = pick(q, r); } }
    const tn = tunnel(S, last, now); e.tn = Math.round(tn * 100) / 100; const fam = TYPES[e.type].fam, out = mind.x.includes(e.cell) || mind.xf.includes(fam), stf = val(p, 'stf'), vel = val(p, 'vel'), brk = val(p, 'brk'), lost = out || (!e.slip && r() < tn * .72); e.look = e.ball ? (lost ? 'off' : 'lure') : lost ? 'lock' : 'match'; let res; const u = r(), lv = (rv.lv - 60) * .006 + S.rank * .008;
    if (e.ball) { const sw = clamp((lost ? .10 : .40) + tn * .28 + (ab.S === 2 ? .12 : 0) - lv - (ab.B === 3 ? .12 : 0) + (fam === 'drop' ? (brk - 55) * .004 : 0) - (e.slip ? .2 : 0), .03, .78); res = r() < sw ? (u < .56 + (brk - 55) * .003 ? 'whiff' : u < .74 ? 'foul' : u < .95 ? 'weak' : 'single') : 'ball'; }
    else if (lost) { const a = .56 + (vel - 55) * .002; res = u < a ? 'look' : u < a + .13 ? 'whiff' : u < a + .30 ? 'foul' : u < a + .39 ? 'weak' : 'single'; }
    else { const h = clamp(.335 + lv + (e.slip ? .20 : 0) - (stf - 55) * .0036 - tn * .20 + (e.cell === 4 ? .08 : 0), .07, .74), hr = h * clamp(.12 + lv * .8 + (e.slip ? .14 : 0) - (stf - 55) * .003, .04, .5), wh = .14 + (brk - 55) * .002 + tn * .12, fo = .31 - (stf - 55) * .002; res = u < hr ? 'hr' : u < h * .42 + hr * .4 ? 'double' : u < h ? 'single' : u < h + wh ? 'whiff' : u < h + wh + fo ? 'foul' : r() < .55 ? 'weak' : 'fly'; }
    ab.wob = null; return apply(S, ab, rv, e, res);
  }

  // ---------- 重要場面を作る ----------
  // [回, 裏か, アウト, 走者, 点差（自分のチームから見て）, ねらい, 必要な点, 題]
  const SCENES = {
    bat: [
      [8, 1, 2, [1, 1, 1], -1, 'drive', 1, '2死満塁、1点を追う'], [9, 1, 2, [0, 1, 0], -1, 'drive', 1, 'あと1人、二塁に同点の走者'], [9, 1, 1, [0, 0, 1], 0, 'drive', 1, 'サヨナラの走者は三塁'], [7, 0, 1, [1, 1, 1], 0, 'drive', 1, '1死満塁、均衡を破れ'], [9, 0, 2, [1, 1, 0], -1, 'drive', 1, '敵地の9回、最後の好機'],
      [8, 1, 2, [0, 0, 0], -1, 'long', 1, '2死無走者、流れを変える一発を'], [6, 1, 2, [1, 0, 1], -2, 'drive', 1, '2点差、ここで詰めたい'], [9, 1, 2, [1, 1, 1], -2, 'drive', 2, '2死満塁、2点を追う最終回'], [8, 0, 0, [1, 0, 0], 0, 'reach', 1, '先頭が出た。つなげ'], [5, 1, 2, [0, 1, 1], 0, 'drive', 1, '2死二三塁、先に点を取れ'], [10, 1, 1, [1, 1, 0], 0, 'drive', 1, '延長10回、サヨナラの場面'], [7, 1, 0, [0, 0, 0], -3, 'reach', 1, '3点を追う7回、先頭打者'],
    ],
    pit: [
      [8, 0, 2, [1, 1, 1], 1, 'hold', 0, '2死満塁、1点のリード'], [9, 0, 2, [0, 1, 0], 1, 'hold', 0, 'あと1人、二塁に同点の走者'], [7, 0, 1, [1, 1, 0], 0, 'hold', 0, '同点、1死一二塁'], [9, 1, 1, [0, 0, 1], 0, 'hold', 0, '点を取られたら終わり'], [8, 1, 2, [1, 0, 1], 1, 'hold', 0, '敵地の8回、一三塁'], [6, 0, 1, [1, 1, 1], -1, 'hold', 0, 'これ以上、離されるな'], [9, 0, 2, [1, 1, 1], 2, 'hold', 0, '最終回、2死満塁'], [8, 0, 0, [1, 0, 0], 0, 'hold', 0, '同点の8回、無死一塁'], [10, 1, 1, [1, 1, 0], 0, 'hold', 0, '延長10回、サヨナラの危機'], [7, 0, 2, [0, 1, 1], 1, 'hold', 0, '2死二三塁、火消しに'],
    ]
  };
  function makeSit(S, r, o = {}) {
    const p = S.player, R = S.rank, L = SCENES[p.role], hot = o.test || R >= 3, pool = L.map((s, i) => [i, (hot ? (s[0] >= 8 ? 1.6 : .7) : s[0] >= 9 ? .6 : 1.2) * (S.lastScene === i ? .05 : 1)]), i = o.test ? 0 : pool[draw(pool.map(x => x[1]), r)][0], s = L[i]; S.lastScene = i;
    const op = Math.floor(r() * 4) + (s[4] < 0 ? -s[4] : 0), my = op + s[4]; const rv = o.rival !== undefined ? o.rival : pickRival(S, r);
    const st = { g: S.game, inning: s[0], top: p.role === 'bat' ? !s[1] : !s[1], outs: s[2], bases: s[3].slice(), my, op, goal: s[5], need: s[6], title: s[7], test: !!o.test, final: !!o.final, rival: rv, stake: [] }; st.level = clamp(1 + (s[0] >= 9 ? 1 : 0) + (sum(s[3]) >= 2 ? 1 : 0) + (o.test || o.final ? 1 : 0), 1, 4); st.stake = stakesOf(S, st); return st;
  }
  // 前に対戦した相手ほど出やすい（因縁）
  function pickRival(S, r) { const L = S.rivals.map((v, i) => [i, (v.foe ? 2.2 : 1) * (1 + Math.min(3, v.vs.n) * .7) * (S.lastRival === i ? .15 : 1)]), i = L[draw(L.map(x => x[1]), r)][0]; S.lastRival = i; return i; }
  // 査定がかかる打席か
  function stakesOf(S, st) { const a = [], c = S.contract; if (st.test) a.push('test'); else { if (S.trust >= 78 && S.rank < 5) a.push('up'); if (S.miss >= 2 || S.trust <= 24) a.push('down'); } if (st.final) a.push('final'); if (S.game >= 126 && !st.test) a.push('deal'); if (c.inc && !c.inc.done && S.sea.ok === c.inc.need - 1) a.push('inc'); return a; }

  // ---------- 査定と SP ----------
  // 今年の働きを点にする。介入した場面が中心で、ふだんの成績は少し
  const workOf = S => S.sea.pts + clamp(S.auto.v, -12, 24);
  function payOf(S, pts = workOf(S), rank = Math.max(S.rank, Math.round(S.sea.top * .6))) { // 仮の査定年俸（万円）
    const c = S.contract, aim = TUNE.pay[rank] * clamp(.55 + pts / 85, .35, 2.4) * (c.gain || 1), now = c.salary, k = aim > now ? .62 : .45 * (c.pain || 1), q = (now + (aim - now) * k) / now, v = now * (q > 1.8 ? 1.8 + (q - 1.8) * .34 : q < .8 ? .8 - (.8 - q) * .4 : q); return Math.max(TUNE.payMin, round(v)); }
  const round = v => (v < 1000 ? Math.round(v / 10) * 10 : v < 10000 ? Math.round(v / 50) * 50 : Math.round(v / 100) * 100);
  const yen = v => { v = Math.round(v); if (v >= 10000) { const o = Math.floor(v / 10000), m = v % 10000; return `${o}億${m ? m.toLocaleString() + '万' : ''}円`; } return `${v.toLocaleString()}万円`; };
  // この場面の、成功と失敗の見込み
  function stakeOf(S, st) {
    const lv = st.level, k = st.stake.length ? 1.35 : 1, up = Math.round((7 + lv * 3) * k), dn = Math.round((4 + lv * 2) * k * (S.contract.pain || 1)), sp = Math.round((TUNE.sp + lv * 3) * k), now = payOf(S), p = workOf(S), lose = Math.floor(S.sp.pend * TUNE.spLose);
    return { up, dn, sp, now, okPay: payOf(S, p + up) - now, ngPay: payOf(S, p - dn) - now, lose, trustUp: Math.round((11 + lv * 3) * (st.test ? 1.3 : 1)), trustDn: Math.round(9 + lv * 3) };
  }
  // 打席が終わったあとの反映。戻り値は画面に出す変化
  function settle(S, ab) {
    const st = ab.sit, d = ab.done, K = stakeOf(S, st), o = { ok: d.ok, half: d.half, big: d.big, bad: d.bad, pay0: K.now, sp0: S.sp.pend, rank0: S.rank, trust0: S.trust, news: [] }, rv = S.rivals[st.rival], bat = ab.role === 'bat', lastP = ab.log[ab.log.length - 1];
    S.sea.n++; if (d.ok) { S.sea.ok++; S.miss = 0; S.hot = (S.hot || 0) + 1; S.sea.pts += K.up + (d.big ? 5 : 0); let g = K.sp + (d.big ? 5 : 0); const tech = []; if (bat) { if (lastP.look === 'match' && lastP.focus >= .75 && d.hit) tech.push(['1点読み', 5]); const c = ab.log.filter(x => x.act === 'cut' && x.res === 'foul').length; if (c >= 3) tech.push([`カット${c}球`, 4]); if (d.k === 'walk') tech.push(['見極めた四球', 3]); } else { if (ab.log.some((x, i) => i && x.tn >= .55 && ['look', 'whiff'].includes(x.res))) tech.push(['ピッチトンネル', 4]); if (d.k === 'klook') tech.push(['見逃し三振', 3]); if (d.k === 'dp') tech.push(['併殺に打たせた', 3]); } tech.forEach(t => { g += t[1]; }); o.tech = tech; S.sp.pend += g; o.sp = g; S.trust += K.trustUp; }
    else if (d.half) { S.sea.pts += 2; S.sp.pend += 2; o.sp = 2; S.trust += 2; S.miss = Math.max(0, S.miss - 1); S.hot = 0; o.tech = []; }
    else { S.miss++; S.hot = 0; S.sea.pts -= K.dn; const l = K.lose + (d.bad ? Math.floor((S.sp.pend - K.lose) * .15) : 0); S.sp.pend -= l; o.sp = -l; S.trust -= K.trustDn + (d.bad ? 6 : 0); o.tech = []; }
    // 二段構え：続けて失敗したときだけ、特訓の枠・立場が下がる
    if (S.miss === 3) { if (S.train > 0) { S.train--; o.news.push('train'); } }
    const t = st.test; if (t) { if (d.ok) { S.rank = Math.max(1, S.back || 1); S.back = 0; S.trust = TUNE.trust0; S.miss = 0; o.news.push('call'); } else { S.trust = TUNE.trust0; o.news.push('stay'); } }
    else if (S.trust >= 100 && S.rank < 5) { S.rank++; S.trust = 42; o.news.push('up'); } else if (S.trust <= 0 || (S.miss >= 4 && S.trust < 55)) { S.back = Math.max(1, S.rank - 1); S.rank--; S.trust = 46; S.miss = 0; if (S.rank <= 0) { S.rank = 0; o.news.push('farm'); } else o.news.push('down'); }
    S.trust = clamp(S.trust, 0, 100); S.sea.top = Math.max(S.sea.top, S.rank); const inc = S.contract.inc; if (inc && !inc.done && S.sea.ok >= inc.need) { inc.done = true; o.news.push('inc'); }
    // ふだんの成績にも足す（個人成績は、介入の打席も1打席）
    if (!t) { const a = S.auto; if (bat) { if (d.k === 'walk') a.bb++; else { a.ab++; if (d.hit) a.h++; if (d.k === 'hr') a.hr++; } a.rbi += d.runs; } else { a.out += d.outs; if (d.k === 'hr') a.er++; if (/^k/.test(d.k)) a.so++; if (d.hit) a.h++; if (d.ok && S.rank === 5 && st.my > st.op) a.sv++; else if (d.ok && S.rank >= 3) a.hld++; } }
    // 相手の記憶
    learn(S, rv, ab); remember(rv, { y: S.year, g: S.game, cell: lastP.cell, type: lastP.type, res: d.k, ok: d.ok || (bat && d.hit) }); S.feed = S.feed || []; o.pay = payOf(S); o.trust = S.trust; o.rank = S.rank; o.pend = S.sp.pend; o.final = st.final; if (st.final && d.ok) S.champ = true; return o;
  }
  // 学習：野手なら「打たれた所・球種」と「捨てていた所」、投手なら「よく使った所・球種」を覚えられる
  function learn(S, rv, ab) { const bat = ab.role === 'bat', y = S.learn; ab.log.forEach(e => { const hit = ['single', 'double', 'triple', 'hr'].includes(e.res), f = TYPES[e.type].fam; if (bat) { if (hit) { const w = e.res === 'hr' ? 1.1 : .7; rv.mem.cell[e.cell] += w; rv.mem.type[e.type] = (rv.mem.type[e.type] || 0) + w * .7; y.cell[e.cell] += w * .34; y.type[e.type] = (y.type[e.type] || 0) + w * .26; } if (e.look === 'lock' && !e.ball) { y.dead[e.cell] += .3; } } else { const w = ['look', 'whiff'].includes(e.res) ? .16 : .08; rv.mem.cell[e.cell] += w; y.cell[e.cell] += w * .5; y.fam[f] = (y.fam[f] || 0) + w * .5; } }); }

  // ---------- 143試合 ----------
  const blankAuto = () => ({ g: 0, ab: 0, h: 0, hr: 0, rbi: 0, bb: 0, sb: 0, out: 0, er: 0, so: 0, sv: 0, hld: 0, v: 0 }), blankLearn = () => ({ cell: Array(9).fill(0), type: {}, fam: {}, dead: Array(9).fill(0) });
  const extraOf = p => clamp(Math.floor((val(p, p.role === 'bat' ? 'def' : 'sta') - 55) / 10), 0, 3); // 守備（投手はスタミナ）が高いと、終盤の守備固め・連投で出番が増える
  function schedule(r, p) { const n = TUNE.perYear[0] + extraOf(p) + Math.floor(r() * (TUNE.perYear[1] - TUNE.perYear[0] + 1)), L = []; for (let i = 0; i < n; i++) L.push(clamp(Math.round((i + .5 + (r() - .5) * .6) / n * 142) + 1, 1 + i, 143)); L[0] = 1; return L; }
  function newCareer(player, team, teams, r, name) {
    const S = { v: 1, seed: Math.floor(r() * 1e9), player, year: 1, age: player.age || 20, team, teams, rank: 0, back: 0, trust: TUNE.trust0, miss: 0, hot: 0, game: 0, slots: schedule(r, player), si: 0, sp: { bank: 0, pend: 0 }, train: TUNE.train, sea: { n: 0, ok: 0, pts: 0, top: 0 }, auto: blankAuto(), wl: [0, 0, 0], scout: { ...blankLearn(), any: false }, learn: blankLearn(), rivals: [], hist: [], titles: [], champ: false, contract: { salary: 500, kind: 'first', gain: 1, pain: 1, inc: null, hist: [] }, month: 3 };
    const other = teams.filter(t => t !== team); for (let i = 0; i < 9; i++) S.rivals.push(makeRival(player.role === 'bat' ? 'pit' : 'bat', i < 3 ? 1 : i < 6 ? 2 : 3, r, name, other[i % other.length], i)); return S;
  }
  // 次の重要場面まで、ふだんの試合を自動で進める。戻り値は、進めた試合の数字
  function advance(S, r) {
    const to = S.si < S.slots.length ? S.slots[S.si] : TUNE.games, from = S.game, a = S.auto, b0 = { ...a }, p = S.player, bat = p.role === 'bat', R = S.rank; let win = 0, lose = 0, tie = 0;
    for (let g = from + 1; g <= to; g++) {
      const q = r(), pw = .485 + (R >= 4 ? .02 : 0) + (S.form || 0); if (q < .03) tie++; else if (q < .03 + .97 * pw) win++; else lose++; if (!R) continue;
      if (bat) { const pa = [0, r() < .5 + (val(p, 'def') - 55) * .006 ? 1 : 0, r() < .75 ? 3 : 1, 4, 4, 4][R]; if (pa) a.g++; const avg = clamp(.212 + (val(p, 'meet') - 45) * .0022 + (val(p, 'pow') - 55) * .0004, .16, .36), hr = clamp((val(p, 'pow') - 38) * .00095, .002, .07), wk = clamp(.05 + (val(p, 'eye') - 45) * .0016, .03, .17); for (let i = 0; i < pa; i++) { const u = r(); if (u < wk) a.bb++; else { a.ab++; if (r() < avg) { a.h++; const h = r() < hr / avg; if (h) a.hr++; a.rbi += h ? 1 + (r() < .45 ? 1 : 0) : r() < .28 ? 1 : 0; if (!h && r() < (val(p, 'run') - 55) * .004) a.sb++; a.v += h ? .22 : .07; } else a.v -= .035; } } }
      else if (r() < [0, .30, .38, .42, .42, .42][R]) { a.g++; const era = clamp(4.9 - (val(p, 'stf') + val(p, 'con') + val(p, 'brk') + val(p, 'vel') - 220) * .024, 1.1, 7); a.out += 3; const e = r() < era / 9 * .72 ? (r() < .38 ? 2 : 1) : 0; a.er += e; a.so += (r() < .55 ? 1 : 0) + (r() < (val(p, 'brk') - 45) * .012 ? 1 : 0); if (!e && R === 5 && r() < .62) a.sv++; else if (!e && R >= 3 && r() < .55) a.hld++; a.v += e ? -.35 * e : .16; }
    }
    S.wl[0] += win; S.wl[1] += lose; S.wl[2] += tie; S.game = to; const m0 = monthOf(from), m1 = monthOf(to); let bank = 0; if (m1 !== m0 && S.sp.pend) { bank = S.sp.pend; S.sp.bank += bank; S.sp.pend = 0; } // 月が替わると、積み上げた SP が確定する
    S.month = m1; return { from, to, win, lose, tie, bank, d: Object.fromEntries(Object.keys(a).map(k => [k, a[k] - b0[k]])) };
  }
  const monthOf = g => clamp(3 + Math.ceil(g / 143 * 7 - .001), 4, 10) - (g <= 3 ? 1 : 0);
  // 次の場面を作る。二軍なら昇格テスト。シーズンの最後は、優勝がかかる試合になることがある
  function nextScene(S, r) { if (S.si >= S.slots.length) return null; const last = S.si === S.slots.length - 1; S.si++; return makeSit(S, r, { test: S.rank === 0, final: last && S.rank > 0 && S.wl[0] >= (S.wl[0] + S.wl[1]) * .53 }); }
  const place = S => { const g = S.wl[0] + S.wl[1], w = g ? S.wl[0] / g : .5; return S.champ ? 1 : w >= .565 ? 2 : w >= .53 ? 2 : w >= .5 ? 3 : w >= .47 ? 4 : w >= .435 ? 5 : 6; };
  // シーズンの締め
  function closeYear(S, r) {
    const a = S.auto, bat = S.player.role === 'bat', t = []; S.sp.bank += S.sp.pend; S.sp.pend = 0; const rate = S.sea.n ? S.sea.ok / S.sea.n : 0;
    if (S.champ) t.push('日本一'); const ace = S.sea.n >= 15 && rate >= .72; if (bat) { if (a.ab >= 400 && a.h / a.ab >= .325) t.push('首位打者'); if (a.hr >= 34) t.push('本塁打王'); if (a.rbi >= 105) t.push('打点王'); } else { if (a.sv >= 40) t.push('最多セーブ'); if (a.hld >= 40) t.push('最優秀中継ぎ'); }
    const reg = S.sea.top >= 3 && S.sea.n >= 12, pay = payOf(S) + (S.contract.inc && S.contract.inc.done ? S.contract.inc.bonus : 0); S.titles.push(...t.map(n => ({ y: S.year, n }))); S.awakeOpen = (S.awakeOpen || 0) + (t.length ? 1 : 0) + (reg && S.sea.top >= 4 ? 1 : 0);
    const line = bat ? (a.ab ? `${a.g}試合 打率${(a.h / a.ab).toFixed(3).replace(/^0/, '')} ${a.hr}本 ${a.rbi}打点` : '一軍出場なし') : (a.out ? `${a.g}登板 防御率${(a.er * 27 / a.out).toFixed(2)} ${a.so}奪三振${a.sv ? ` ${a.sv}セーブ` : ''}${a.hld ? ` ${a.hld}ホールド` : ''}` : '一軍登板なし');
    const h = { y: S.year, age: S.age, team: S.team, rank: S.rank, top: S.sea.top, n: S.sea.n, ok: S.sea.ok, line, salary: S.contract.salary, next: pay, titles: t, ace, wl: S.wl.slice(), place: place(S) }; S.hist.push(h); S.poor = S.sea.top === 0 || (S.rank === 0 && S.sea.pts < 0) ? (S.poor || 0) + 1 : 0; S.out = S.poor >= 2 || S.age >= TUNE.maxAge; return h;
  }
  // 契約更改の3つの道
  function offers(S) {
    const base = S.hist[S.hist.length - 1].next, proud = S.sea.top >= 3 && S.year >= 2, need = clamp(Math.round(S.sea.ok * 1.1) + 1, 6, 15);
    return [{ k: 'money', n: '銭闘・年俸MAX', pay: round(base * 1.25), inc: { need, bonus: round(base * .3) }, d: '期待も最大。失敗の減りが大きく、信頼は低い所から始まる' }, { k: 'role', n: '起用の確約', pay: round(base * .9), d: '年俸は抑えめ。開幕から一軍で使われ、信頼も高い所から' }, { k: 'move', n: 'FA・トレード志願', pay: round(base * 1.12), ok: proud, d: proud ? '新しい球団へ。古巣のバッテリーが、手の内を知る敵になる' : '「スタメン定着・勝ちパターン」以上を経験した2年目から選べる' }];
  }
  function sign(S, o, r, name) { // 契約を結んで、翌年の準備をする（キャンプの前まで）
    const c = S.contract; c.hist.push({ y: S.year, team: S.team, salary: c.salary }); c.salary = o.pay; c.kind = o.k; c.gain = o.k === 'money' ? 1.1 : 1; c.pain = o.k === 'money' ? 1.4 : o.k === 'role' ? .85 : 1; c.inc = o.inc ? { ...o.inc, done: false } : null;
    if (o.k === 'move') { const old = S.team, L = S.teams.filter(t => t !== old); S.team = pick(L, r); const v = makeRival(S.player.role === 'bat' ? 'pit' : 'bat', clamp(S.rank, 2, 5), r, name, old, S.rivals.length); v.foe = '古巣'; v.mem.cell = S.learn.cell.map((x, i) => x * 1.3 + S.scout.cell[i]); v.mem.type = { ...S.learn.type }; S.rivals.push(v); S.rivals.filter(x => x.team === S.team).forEach(x => { x.team = pick(L.filter(t => t !== S.team), r); x.moved = true; }); }
    S.sign = o.k;
  }
  // 年が替わる：相手の対策を作る。記憶は半分に薄めて重ねる
  function newYear(S, r, name) {
    const A = S.scout, B = S.learn, mix = (a, b) => a.map((v, i) => clamp(v * .5 + b[i], 0, 2.2)), mo = (a, b) => { const o = {}; [...Object.keys(a), ...Object.keys(b)].forEach(k => { o[k] = clamp((a[k] || 0) * .5 + (b[k] || 0), 0, 2); }); return o; };
    S.scout = { cell: mix(A.cell, B.cell), dead: mix(A.dead, B.dead), type: mo(A.type, B.type), fam: mo(A.fam, B.fam), any: true }; S.learn = blankLearn(); S.year++; S.age++; S.player.room = (S.player.room || 0) + 3; S.notes = [];
    S.rivals.forEach(v => { v.lv = clamp(v.lv + (r() < .5 ? 2 : 0) + (S.rank >= 3 ? 2.2 : 0), 38, 96); v.fresh = null; v.mem.cell = v.mem.cell.map(x => x * .6); if (v.types && v.types.length < 5 && r() < .28) { const t = pick(Object.keys(TYPES).filter(q => !v.types.includes(q)), r); v.types.push(t); v.fresh = t; S.notes.push({ k: 'new', id: v.id, t }); } if (r() < .10) { v.lv = clamp(v.lv + 5, 38, 95); S.notes.push({ k: 'role', id: v.id }); } });
    // 入れ替え：対戦のない相手は抜け、新しい顔が入る
    const add = Math.max(0, 9 - S.rivals.length) + 1, stale = S.rivals.filter(v => !v.vs.n && !v.foe).slice(0, 2); if (stale.length) S.rivals = S.rivals.filter(v => !stale.includes(v)); for (let i = 0; i < Math.min(3, add + stale.length - 1); i++) S.rivals.push(makeRival(S.player.role === 'bat' ? 'pit' : 'bat', clamp(S.rank + (r() < .4 ? 1 : 0), 1, 5), r, name, pick(S.teams.filter(t => t !== S.team), r), 0)); if (S.rivals.length > 14) S.rivals = S.rivals.sort((a, b) => (b.foe ? 9 : 0) + b.vs.n - ((a.foe ? 9 : 0) + a.vs.n)).slice(0, 14); S.notes.forEach(n => { n.who = (S.rivals.find(v => v.id === n.id) || {}).name; }); S.notes = S.notes.filter(n => n.who).slice(0, 3); S.rivals.forEach((v, i) => { v.id = i; });
    const role = S.sign; S.rank = role === 'role' ? Math.max(1, Math.min(4, S.rank || 1)) : S.rank; S.trust = role === 'role' ? 62 : role === 'money' ? 34 : 45; S.miss = 0; S.hot = 0; S.back = 0; S.game = 0; S.slots = schedule(r, S.player); S.si = 0; S.sea = { n: 0, ok: 0, pts: 0, top: S.rank }; S.auto = blankAuto(); S.wl = [0, 0, 0]; S.champ = false; S.train = TUNE.train; S.form = gauss(r) * .025; S.month = 3; S.lastRival = null;
  }
  // 成長：SP で1ずつ上げる。高いほど高くつく。特訓の枠の数だけ、能力を選べる
  const costOf = v => (v < 55 ? 6 : v < 65 ? 8 : v < 75 ? 12 : v < 85 ? 18 : 26), canGrow = (S, k) => val(S.player, k) < capOf(S.player, k) && S.sp.bank >= costOf(val(S.player, k));
  function grow(S, k) { if (!canGrow(S, k)) return false; S.sp.bank -= costOf(val(S.player, k)); const b = S.player.bonusStats; b[k] = (b[k] || 0) + 1; return true; }
  // 相手の対策ノート（年の初めに見せる）。警戒されている所・攻められる所
  function report(S) { const y = S.scout, bat = S.player.role === 'bat', top = (a, n) => a.map((v, i) => [i, v]).filter(x => x[1] > .3).sort((p, q) => q[1] - p[1]).slice(0, n).map(x => x[0]), t = Object.entries(bat ? y.type : y.fam).filter(x => x[1] > .3).sort((p, q) => q[1] - p[1]).map(x => x[0])[0]; return { cells: top(y.cell, 2), dead: top(y.dead, 2), type: t || null, notes: S.notes || [] }; }

  // ---------- 保存した選手の読み込み（元のデータは変えない） ----------
  const seedOf = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
  // 保存されていない能力（選球眼・球速・変化球）は、近い能力から決まった形で起こす（同じ選手なら、いつも同じ値）
  function fromStats(role, st, key) { const r = rng(seedOf(key)), j = () => Math.round((r() - .5) * 10), n = v => clamp(Math.round(Number(v) || 50), 1, 99); return role === 'bat' ? { eye: n(st.eye || n(st.meet) + j()), meet: n(st.meet), pow: n(st.pow), run: n(st.run), def: n(st.def) } : { vel: n(st.vel || n(st.pow) + j()), stf: n(st.stf || st.pow), con: n(st.con), brk: n(st.brk || (n(st.con) + n(st.sta)) / 2 + j()), sta: n(st.sta) }; }
  // 新しく作る選手：武器を1つ選ぶ
  function freshStats(role, weapon, r) { const o = {}; STATS[role].forEach(([k]) => { o[k] = Math.round(clamp(53 + gauss(r) * 3.4 + (k === weapon ? 11 : 0), 42, 72)); }); return o; }

  const api = { rng, pick, clamp, STATS, TYPES, FAM, CELLS, COL, ROW, colOf, rowOf, RANKS, TUNE, CAMPS, STYLE, TARGETS, PSCAN, SCENES, val, capOf, has, newAB, planPitch, scan, focusOf, look, tolOf, swing, mindOf, pscan, pulse, relTol, tunnel, pitch, makeSit, stakeOf, settle, newCareer, advance, nextScene, closeYear, offers, sign, newYear, grow, canGrow, costOf, report, payOf, yen, monthOf, place, fromStats, freshStats, workOf };
  root.MomentCore = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
