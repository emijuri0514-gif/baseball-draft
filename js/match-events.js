// 試合の立体表示：1打席ぶんの「何が起きたか」を読み取る
// ・試合の計算（index.html の gameTick）には触らない。計算の前と後の状態（塁・得点・アウト）と、実況の文だけから作る
// ・走者は追い越さないので、「塁にいた人の並び」と「残った人の並び」を前から対応させれば、だれがどこへ動いたか決まる
//   （塁の中身が選手でも、いる・いないだけでも同じように動く）
// 使い方：const a = MatchEvents.snap(state); gameTick(state, log); const ev = MatchEvents.derive(a, MatchEvents.snap(state), logs);
(function (root) {
  'use strict';
  const POS_OF = { キャッチャー: '捕', ファースト: '一', セカンド: '二', サード: '三', ショート: '遊', レフト: '左', センター: '中', ライト: '右' };
  const REACH = { hr: 4, '3b': 3, '2b': 2, '1b': 1, bb: 1, error: 1 };       // 打者が塁に出る結果
  const strip = h => String(h).replace(/<[^>]*>/g, '').trim();
  const nameOf = b => (b && b.name ? b.name : null);

  function snap(s) {
    return { scoreA: s.scoreA, scoreB: s.scoreB, inning: s.inning, isTop: s.isTop, outs: s.outs, bases: s.bases.map(b => b || null) };
  }

  // 実況の1行から、打席の結果を読む
  function readResult(t) {
    if (/ホームラン/.test(t)) return { kind: 'hr' };
    if (/スリーベース/.test(t)) return { kind: '3b' };
    if (/ツーベース/.test(t)) return { kind: '2b' };
    if (/フォアボール/.test(t)) return { kind: 'bb' };
    if (/空振り三振/.test(t)) return { kind: 'so' };
    const m = t.match(/(キャッチャー|ファースト|セカンド|サード|ショート|レフト|センター|ライト)(ゴロ|フライ|ライナー)/);
    const hit = m ? { pos: POS_OF[m[1]], type: m[2] } : null;
    if (/ダブルプレー/.test(t)) return { kind: 'dp', hit };
    if (/ファインプレー/.test(t)) { const f = t.match(/当たりを(.+?)がファインプレー/); return { kind: 'fine', hit, fielder: f ? f[1] : null }; }
    if (/エラー/.test(t)) return { kind: 'error', hit };
    if (/ヒット！/.test(t)) return { kind: '1b' };
    return hit ? { kind: 'out', hit } : null;
  }

  function derive(before, after, logs) {
    const ev = { inning: before.inning, isTop: before.isTop, outsBefore: before.outs, pitcher: null, steal: null, play: null, runs: 0, change: false, walkoff: false, moves: [] };
    let runLine = 0;
    for (const raw of logs) {
      const t = strip(raw); let m;
      if ((m = t.match(/投手交代.*?[:：]\s*(.+?) がマウンド/))) { ev.pitcher = m[1]; continue; }
      if (/盗塁！/.test(t)) { ev.steal = { ok: true, name: (t.match(/】(.+?) 盗塁/) || [])[1] || null }; continue; }
      if (/盗塁 →/.test(t)) { ev.steal = { ok: false, name: (t.match(/】(.+?) 盗塁/) || [])[1] || null }; continue; }
      if ((m = t.match(/(\d+)点追加/))) { runLine += +m[1]; continue; }
      if (/^チェンジ/.test(t)) { ev.change = true; continue; }
      if (/サヨナラ/.test(t)) { ev.walkoff = true; continue; }
      if ((m = t.match(/】(\d+)番 (.+?) : (.+)$/))) { const r = readResult(m[3]); if (r) ev.play = { ...r, order: +m[1], batter: m[2], text: m[3] }; }
    }
    ev.runs = before.isTop ? after.scoreA - before.scoreA : after.scoreB - before.scoreB;
    ev.ok = ev.runs === runLine;
    ev.outs = ev.change ? 3 : after.outs;

    // 盗塁（打席の前に起きる）
    const occ = before.bases.slice();
    if (ev.steal) {
      const r = occ[0]; ev.steal.name = ev.steal.name || nameOf(r); ev.steal.outs = before.outs + (ev.steal.ok ? 0 : 1);
      occ[0] = null; if (ev.steal.ok) occ[1] = r;
    }
    ev.basesAtBat = occ.map(b => (b ? { name: nameOf(b) } : null)); // 打席に入ったときの塁
    const p = ev.play;
    if (!p) { ev.basesAfter = ev.change ? [null, null, null] : after.bases.map(b => (b ? { name: nameOf(b) } : null)); return ev; }

    if (REACH[p.kind]) {
      // 前の走者から順に：得点の数だけ本塁へ、残りは今いる塁へ
      const line = [2, 1, 0].filter(i => occ[i]).map(i => ({ from: i, name: nameOf(occ[i]) })); line.push({ from: -1, name: p.batter });
      const left = [2, 1, 0].filter(i => after.bases[i]);
      if (line.length !== ev.runs + left.length) ev.ok = false;
      line.forEach((r, i) => ev.moves.push({ ...r, to: i < ev.runs ? 3 : (left[i - ev.runs] === undefined ? r.from : left[i - ev.runs]), out: false }));
    } else if (p.kind === 'dp') {
      ev.moves.push({ from: 0, name: nameOf(occ[0]), to: 1, out: true }, { from: -1, name: p.batter, to: 0, out: true });
    }
    ev.basesAfter = ev.change ? [null, null, null] : after.bases.map(b => (b ? { name: nameOf(b) } : null));
    return ev;
  }

  // 見せる長さ（ミリ秒）。通常は今の「1打席1秒」と試合全体の長さが変わらないように、動きの大きい打席に長く、三振や四球は短く配る
  const PACE = { so: 680, bb: 720, out: 855, dp: 1080, fine: 1120, '1b': 1150, error: 1100, '2b': 1480, '3b': 1720, hr: 1950, steal: 520, change: 260 };
  // 通常では、動きが終わったあと、結果を読むための間をこれだけ置く
  const HOLD = 100;
  function pace(ev, mode) {
    if (mode === 'fast') return 200;
    let t = ev.play ? PACE[ev.play.kind] : 0;
    if (ev.steal) t += PACE.steal;
    if (ev.change) t += PACE.change;
    if (mode === 'slow') { const live = ev.play && ev.play.kind !== 'so' && ev.play.kind !== 'bb'; return Math.round(t * (live ? 2.7 : 1.5) + (ev.play ? 2100 : 500)); }
    return t + HOLD;
  }

  // この打席で試合が終わったか（計算の側は、延長の決着を次の呼び出しの頭で返すので、先に見分ける）
  const isOver = (s, done, maxInning = 12) => !!done || !!s.over || s.inning > maxInning || (s.over === undefined && s.inning > 9 && s.scoreA !== s.scoreB);

  root.MatchEvents = { isOver, snap, derive, pace, strip, PACE, HOLD };
})(typeof window !== 'undefined' ? window : globalThis);
