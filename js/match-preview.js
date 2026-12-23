// 確認用ページ（match-3d.html）：本編の試合エンジンで1試合を回し、立体表示につなぐ
// ・計算は index.html の createMatchState・gameTick をそのまま呼ぶ（js/scout-draft-engine.js の load で、画面に出さない枠に読み込む）
// ・ここでするのは「1打席ごとに前後の状態を比べる → 見せる → 次の打席」だけ
(function () {
  'use strict';
  const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), E = window.MatchEvents;
  const COLOR = { 巨人: '#f97316', 阪神: '#eab308', DeNA: '#0ea5e9', ヤクルト: '#22c55e', 中日: '#2563eb', 広島: '#dc2626', オリックス: '#1e3a8a', ロッテ: '#6b7280', ソフトバンク: '#facc15', 楽天: '#9f1239', 日本ハム: '#38a3d9', 西武: '#0891b2' };
  const set = { time: Q.get('time') || 'auto', view: Q.get('view') || 'auto', speed: Q.get('speed') || 'normal' };
  let W = null, G = null, warm = null;

  document.querySelectorAll('.m3-seg').forEach(s => { const k = s.dataset.key, mark = () => s.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === set[k])); mark(); s.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; set[k] = b.dataset.v; mark(); if (k === 'speed' && G && !G.done) G.step(true); }); });
  const names = Object.keys(COLOR), opt = (el, v) => { el.innerHTML = names.map(n => `<option${n === v ? ' selected' : ''}>${n}</option>`).join(''); };
  const a0 = Q.get('a') || names[Math.floor(Math.random() * 12)]; let b0 = Q.get('b') || names[Math.floor(Math.random() * 12)]; if (b0 === a0) b0 = names[(names.indexOf(a0) + 5) % 12]; opt($('selA'), a0); opt($('selB'), b0);
  $('selA').addEventListener('change', () => fix('selA', 'selB')); $('selB').addEventListener('change', () => fix('selB', 'selA')); function fix(p, q) { if ($(p).value === $(q).value) $(q).value = names[(names.indexOf($(p).value) + 1) % 12]; }

  ScoutDraftEngine.load().then(w => { W = w; $('go').disabled = false; $('go').textContent = '試合を始める'; if (set.view !== '2d' && MatchView3D.supported().ok) warm = MatchView.loadThree().catch(() => {}); if (Q.get('auto')) begin(); }).catch(() => { $('go').textContent = '読み込めませんでした。ページを開き直してください'; });
  $('go').addEventListener('click', begin); $('again').addEventListener('click', () => { if (G) G.end(); $('game').hidden = true; $('setup').hidden = false; window.scrollTo(0, 0); });

  const teamOf = n => ({ name: n, baseName: n, isUser: false, finalScore: 70, roster: W.eval('initialDatabase').filter(p => p.team === n) });
  async function begin() {
    const nA = $('selA').value, nB = $('selB').value, night = set.time === 'auto' ? Math.random() < 0.6 : set.time === 'night';
    $('setup').hidden = true; $('game').hidden = false; $('book').hidden = $('again').hidden = true; $('toEnd').hidden = false; $('gTitle').innerHTML = `<span>${nA}</span> <span>対 ${nB}</span>`; $('nA').textContent = nA; $('nB').textContent = nB; window.scrollTo(0, 0);
    G = new Game(nA, nB, night); await G.start();
  }

  class Game {
    constructor(a, b, night) { this.s = W.eval('createMatchState')(teamOf(a), teamOf(b)); this.night = night; this.prof = W.eval('profOf'); this.timers = []; this.view = new MatchView($('field'), { away: { name: a, color: COLOR[a] }, home: { name: b, color: COLOR[b] }, night, seed: Math.floor(Math.random() * 1e6), prefer: set.view, onmode: (m, why) => { $('info').textContent = `${m === '3d' ? '立体表示' : '簡易表示'}・${night ? '夜' : '昼'}${why && why !== 'soft' ? `（${{ slow: '動きが重いため切り替えました', webgl2: 'この端末は立体表示に未対応です', lost: '描画が止まったため切り替えました', load: '立体表示を読み込めませんでした' }[why] || ''}）` : ''}`; } }); this.onTap = () => { if (!this.done) this.step(true); }; $('field').addEventListener('click', this.onTap); window.__G = this; }
    async start() {
      $('log').innerHTML = '<p class="border-b pb-1 text-blue-600">プレイボール！</p>'; W.eval('checkPitcherChange')(this.s, t => this.log(t)); this.paint(this.s, 0); await this.view.start(); if (this.dead) return; this.view.updateBoard(this.board(this.s)); this.timers.push(setTimeout(() => this.step(), 700));
    }
    log(t) { const p = document.createElement('p'); p.innerHTML = t; $('log').prepend(p); }
    board(s, b) { return { a: s.scoreA, b: s.scoreB, inning: (b || s).inning, isTop: (b || s).isTop, outs: s.outs }; }
    hands(ev) { const L = ev.isTop ? this.s.lineupA : this.s.lineupB, pit = ev.isTop ? this.s.currentPitcherB : this.s.currentPitcherA, side = h => (h === '左' ? 'L' : h === '両' ? 'S' : 'R'), pt = side((this.prof(pit) || {}).th) === 'L' ? 'L' : 'R'; const bt = ev.play ? L.batters[ev.play.order - 1] : null, h = bt ? side((this.prof(bt) || {}).bt) : 'R'; return { pit: pt, bat: h === 'S' ? (pt === 'L' ? 'R' : 'L') : h }; }
    // 1打席：計算 → 前後を比べる → 見せる。skip なら、今の演出をすぐ終わらせて次へ
    step(skip) {
      this.timers.forEach(clearTimeout); this.timers = []; if (this.pend) { this.pend(); this.pend = null; } if (this.dead) return; if (this.done) return this.finish(); if (skip) this.view.skip();
      const s = this.s, a = E.snap(s), logs = [], r = W.eval('gameTick')(s, t => logs.push(t)); if (!logs.length && r.done) { this.done = true; return this.finish(); } const ev = E.derive(a, E.snap(s), logs), def = ev.isTop ? s.lineupB : s.lineupA; this.done = r.done; this.ev = ev;
      const { ms, reveal } = this.view.play(ev, { mode: set.speed, hands: this.hands(ev), score: [s.scoreA, s.scoreB], last: E.isOver(s, r.done), pitcher: ((ev.isTop ? s.currentPitcherB : s.currentPitcherA) || {}).name, defense: def.batters.map(b => ({ name: b.name, pos: b.fieldPos })) });
      const after = { scoreA: s.scoreA, scoreB: s.scoreB, inning: s.inning, isTop: s.isTop, outs: s.outs, bases: s.bases.slice() }; this.pend = () => { logs.forEach(t => this.log(t)); this.paint(after); this.view.updateBoard({ ...this.board(after, a), outs: ev.change ? 3 : after.outs }); };
      this.timers.push(setTimeout(() => { if (this.pend) { this.pend(); this.pend = null; } }, reveal), setTimeout(() => this.step(), ms));
    }
    paint(s) {
      $('sA').textContent = s.scoreA; $('sB').textContent = s.scoreB; $('inn').textContent = `${Math.min(12, s.inning)}回${s.isTop ? '表' : '裏'}`; $('outs').textContent = '●'.repeat(s.outs) + '○'.repeat(Math.max(0, 3 - s.outs)) + ` ${s.outs}アウト`; [0, 1, 2].forEach(i => { $('b' + (i + 1)).style.background = s.bases[i] ? '#facc15' : '#4b5563'; });
      const RE = W.eval('RUN_EXPECTANCY')[Math.min(2, s.outs)][W.eval('getBaseIndex')(s.bases)]; let d = s.scoreA - s.scoreB + (s.isTop ? RE : -RE); const oa = Math.max(1, (9 - s.inning) * 3 + (s.isTop ? 3 - s.outs : 0)), ob = Math.max(1, (9 - s.inning) * 3 + (!s.isTop ? 3 - s.outs : 0)), w = Math.max(1, Math.min(99, 50 + d * Math.max(2, 54 / (oa + ob)) * 6.5)); $('wA').textContent = Math.round(w) + '%'; $('wB').textContent = Math.round(100 - w) + '%'; $('wbA').style.width = w + '%'; $('wbB').style.width = 100 - w + '%';
    }
    toEnd() { this.jumped = true; this.timers.forEach(clearTimeout); if (this.pend) { this.pend(); this.pend = null; } let g = 0; while (!this.done && g++ < 700) { const logs = [], r = W.eval('gameTick')(this.s, t => logs.push(t)); logs.forEach(t => this.log(t)); this.done = r.done; } this.paint(this.s); this.view.updateBoard(this.board(this.s)); this.finish(); }
    finish() {
      if (this.fin) return; this.fin = true; const s = this.s, T = W.eval('generateBattingTable'), P = W.eval('generatePitchingTable'); this.log(`<span class="text-xl text-red-600">試合終了！ ${s.scoreA} - ${s.scoreB}</span>`); $('inn').textContent = '試合終了'; $('outs').textContent = ''; $('toEnd').hidden = true; $('again').hidden = false; this.view.updateBoard({ ...this.board(s), inning: 0, big: '試合終了' }); const tie = s.scoreA === s.scoreB; this.view.end((tie ? s.tiebreakWinnerIsA : s.scoreA > s.scoreB) ? 'away' : 'home', [s.scoreA, s.scoreB], tie ? '延長規定' : '', this.jumped);
      $('book').innerHTML = [[s.teamA, s.lineupA, '先攻'], [s.teamB, s.lineupB, '後攻']].map(([t, l, k]) => `<div class="mb-4 rounded bg-gray-800 p-2"><h3 class="mb-2 text-sm font-black text-yellow-400">${k}：${t.name}</h3>${T(l)}${P(l)}</div>`).join(''); $('book').hidden = false;
    }
    end() { this.dead = true; this.timers.forEach(clearTimeout); $('field').removeEventListener('click', this.onTap); this.view.destroy(); }
  }
  $('toEnd').addEventListener('click', () => { if (G) G.toEnd(); });
})();
