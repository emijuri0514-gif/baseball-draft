// 試合の立体表示：画面に置く部品。3D（js/match-view3d.js）と簡易表示（js/match-view2d.js）を切り替え、字幕・走者の名前・場面の切り替えを受け持つ
// 使い方：
//   const v = new MatchView(要素, { home: { name, color }, away: { name, color }, night: true, seed: 1 });
//   await v.start();
//   const { ms, reveal } = v.play(ev, { mode: 'normal'|'fast'|'slow', hands, defense, score });  // ev は MatchEvents.derive() の結果
//   ms 後に次の打席へ。reveal は、結果（得点板・実況）を出してよい時刻。v.skip() で今の演出を終わらせる
(function (root) {
  'use strict';
  const NAME = { hr: 'ホームラン', '3b': 'スリーベース', '2b': 'ツーベース', '1b': 'ヒット', bb: 'フォアボール', so: '空振り三振' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let lib = null; const base = (document.currentScript && document.currentScript.src || '').replace(/match-view\.js.*$/, '');
  function loadThree() { if (root.THREE) return Promise.resolve(); return lib || (lib = new Promise((ok, ng) => { const s = document.createElement('script'); s.src = base + 'vendor/three-r128.min.js'; s.onload = ok; s.onerror = () => { lib = null; ng(new Error('three')); }; document.head.appendChild(s); })); }

  class MatchView {
    constructor(el, o) {
      this.el = el; this.o = o; el.classList.add('mv'); el.innerHTML = ''; this.reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); this.dir = new root.MatchDirector(o.seed || 1); this.cur = null; this.stat = { n: 0, sum: 0, slow: 0 }; this.mode3d = false;
      const mk = (c, h = '') => { const d = document.createElement('div'); d.className = c; d.innerHTML = h; el.appendChild(d); return d; };
      this.stage = mk('mv-stage'); this.stage.style.cssText = 'position:absolute;inset:0'; this.tags = [0, 1, 2, 3].map(() => { const t = mk('mv-tag'); t.hidden = true; return t; }); this.cap = mk('mv-cap', '<i class="bar"></i><span class="who"></span><span class="res" hidden></span>'); this.cap.hidden = true; this.wipe = mk('mv-wipe', '<b></b><span></span>'); this.loadEl = mk('mv-load', '球場を準備しています');
      this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (this.view) { this.view.resize(); this.kick(); } }) : null; if (this.ro) this.ro.observe(el);
    }
    async start() {
      const P = root.MatchView3D, want = this.o.prefer || 'auto', s = want === '2d' ? { ok: false } : P.supported(); this.support = s;
      if (s.ok && (want === '3d' || !s.soft)) { try { await loadThree(); this.make3d(); } catch (e) { if (this.o.debug) throw e; this.fallback('load'); } } else this.fallback(s.why || 'soft');
      this.sides(true); this.frame0(); this.loadEl.classList.add('off'); return this;
    }
    make3d() { this.view = new root.MatchView3D(this.stage, { ...this.o, director: this.dir, onlost: () => this.fallback('lost') }); this.mode3d = true; for (let i = 0; i < 3; i++) this.view.bakeStep('high', 2); if (this.o.onmode) this.o.onmode('3d', ''); }
    // 簡易表示に切り替える（重い・WebGL2 がない・3D の描画が落ちたとき）
    fallback(why) { if (this.view) this.view.dispose(); this.mode3d = false; this.view = new root.MatchView2D(this.stage, { ...this.o, director: this.dir }); this.why = why; if (this.lastSides) this.view.setSides(this.lastSides); if (this.o.onmode) this.o.onmode('2d', why); this.kick(); }
    sides(isTop) { const h = { ...this.o.home, home: true }, a = { ...this.o.away, home: false }; this.lastSides = isTop ? { atk: a, def: h } : { atk: h, def: a }; this.view.setSides(this.lastSides); }
    frame0() { this.dir.T = 0; this.last = 0; if (!this.dir.ev) { this.dir.marks = []; this.dir.hr = null; } this.draw(performance.now()); }

    play(ev, o) {
      const mode = o.mode || 'normal', ms = root.MatchEvents.pace(ev, mode), slow = mode === 'slow', fast = mode === 'fast', pre = !ev.play ? 0 : fast ? 0 : slow ? 2100 : 235; const chg = ev.change ? (fast ? 0 : slow ? 560 : 230) : 0;
      if (this.sideTop !== ev.isTop) { this.sideTop = ev.isTop; this.sides(ev.isTop); }
      this.dir.begin(ev, { ms, pre, slow, hands: o.hands, defense: o.defense, change: chg }); const D = this.dir, c = this.cur = { ev, ms, mode, t0: performance.now(), comp: fast ? 9 : slow ? 1.7 : 4.2, score: o.score, shown: false }; const k = ev.play && ev.play.kind;
      c.cut = slow && ev.play && this.mode3d ? (k === 'so' ? Infinity : k === 'bb' ? D.contact + 760 : D.contact + 95) : 0; c.cf0 = slow && ev.steal && ev.play ? 1400 : 0; const end = ms - chg; c.reveal = !ev.play ? end * 0.86 : fast ? 0 : D.contact + (end - D.contact) * ({ hr: 0.6, '3b': 0.62, '2b': 0.5, '1b': 0.4, so: 0.2, bb: 0.2, out: 0.66, dp: 0.82, error: 0.62, fine: 0.56 }[k] || 0.6);
      c.veil = chg && !fast ? [ms - chg, slow ? 260 : 120] : null; c.unveil = this.wiped ? (slow ? 420 : 190) : 0; this.wipeOut(); c.wipeAt = chg ? ms - chg : 0; this.caption(ev, false); if (o.board) this.board = o.board; this.kick(); return { ms, reveal: Math.min(c.reveal, ms - 10) };
    }
    skip() { if (this.cur) this.cur.t0 = -1e9; }
    updateBoard(b) { if (this.view) this.view.drawBoard(b); }

    caption(ev, res) {
      const p = ev.play, who = this.cap.querySelector('.who'), r = this.cap.querySelector('.res'); this.cap.hidden = false; this.cap.querySelector('.bar').style.background = this.lastSides.atk.color; if (!p) { who.innerHTML = ev.steal ? `<small>一塁走者</small>${esc(ev.steal.name)}` : ''; r.hidden = !res; r.className = 'res'; r.textContent = ev.steal ? (ev.steal.ok ? '盗塁成功' : '盗塁失敗') : ''; return; }
      who.innerHTML = `<small>${p.order}番</small>${esc(p.batter)}`; r.hidden = !res; if (!res) return; let t = NAME[p.kind]; const lab = p.hit ? { 投: 'ピッチャー', 捕: 'キャッチャー', 一: 'ファースト', 二: 'セカンド', 三: 'サード', 遊: 'ショート', 左: 'レフト', 中: 'センター', 右: 'ライト' }[p.hit.pos] + p.hit.type : ''; if (p.kind === 'out') t = lab; else if (p.kind === 'dp') t = `${lab} 併殺`; else if (p.kind === 'error') t = `${lab} 失策`; else if (p.kind === 'fine') t = '好守でアウト';
      if (ev.runs) t += `　${ev.runs}点`; if (ev.walkoff) t += '　サヨナラ'; r.textContent = t; r.className = 'res' + (ev.runs ? ' hot' : '');
    }
    wipeIn(ev) { const w = this.wipe, nx = ev.isTop ? `${ev.inning}回裏` : `${ev.inning + 1}回表`; w.querySelector('b').textContent = nx; w.querySelector('span').textContent = `${(ev.isTop ? this.o.home : this.o.away).name}の攻撃`; const d = this.cur.mode === 'slow' ? 260 : 130; w.style.transition = `transform ${d}ms cubic-bezier(.3,.7,.3,1)`; w.style.transform = 'translateX(0)'; this.wiped = true; }
    wipeOut() { if (!this.wiped) return; this.wiped = false; const w = this.wipe, d = this.cur.mode === 'slow' ? 320 : 180; setTimeout(() => { w.style.transition = `transform ${d}ms cubic-bezier(.5,0,.8,.5)`; w.style.transform = 'translateX(102%)'; setTimeout(() => { if (this.wiped) return; w.style.transition = 'none'; w.style.transform = 'translateX(-102%)'; }, d + 30); }, this.cur.mode === 'slow' ? 700 : 190); }

    kick() { if (this.raf || this.dead) return; this.raf = requestAnimationFrame(t => { this.raf = 0; this.draw(performance.now()); if (this.cur || (this.view.bakes && Object.values(this.view.bakes).some(b => b.n < root.MatchView3D.SAMPLES))) this.kick(); }); }
    draw(now) {
      const v = this.view, c = this.cur; if (!v || this.dead) return; const dt = clampDt((now - (this.last || now)) / 1000); const real = now - (this.last || now); this.last = now; let t = c ? now - c.t0 : 0; const cap = c ? c.ms + 700 : 0; if (t > cap) t = cap;
      if (c) { if (c.wipeAt && t >= c.wipeAt && !c.wiped) { c.wiped = true; if (c.mode !== 'fast' && !this.reduced) this.wipeIn(c.ev); } if (!c.shown && t >= c.reveal) { c.shown = true; this.caption(c.ev, true); } v.shot = c.cut && t >= c.cf0 && t < c.cut ? 'cf' : 'high'; }
      let veil = 1; if (c) { if (c.veil && t > c.veil[0]) veil = Math.max(0, 1 - (t - c.veil[0]) / c.veil[1]); else if (c.unveil && t < c.unveil) veil = t / c.unveil; }
      const f = c || this.dir.ev ? this.dir.frame(t) : { t: 0, ball: null, actors: this.dir.actors().map(a => a.at(0)), marks: [], hr: null };
      v.render(f, { dt, comp: c ? c.comp : 1, live: !!c && t < (this.dir.contact || 0), cheer: c && c.ev.play && ['hr', '3b', '2b'].includes(c.ev.play.kind) && t > c.reveal ? 1 : c && c.ev.runs ? (t > c.reveal ? 0.8 : 0.12) : 0.12, bake: this.o.debug ? 24 : 2, calm: this.reduced, veil });
      // 走者の名前
      let i = 0; const cf = v.shot === 'cf'; if (!cf && c && c.mode !== 'fast') for (const a of v.tops) { if (a.role !== '走' && !(a.role === '打' && c.shown && a.y > 6 && c.ev.moves.some(m => m.from < 0 && !m.out)) || !a.A.name || a.fade < 0.6 || i > 3) continue; const g = this.tags[i++], p = v.project(a.x, a.y, a.z); if (g.dataset.n !== a.A.name) { g.dataset.n = a.A.name; g.textContent = a.A.name; g._w = 0; } g.hidden = false; const hw = (g._w = g._w || g.offsetWidth) / 2; g.style.transform = `translate(${Math.round(Math.max(2, Math.min(v.w - hw * 2 - 2, p[0] - hw)))}px,${Math.round(Math.max(2, p[1] - 19))}px)`; } for (; i < 4; i++) this.tags[i].hidden = true;
      if (c && t >= cap) { this.cur = null; }
      this.watch(real);
    }
    // 重い端末を見つける：なめらかさを測り、細かさを下げても追いつかなければ簡易表示へ
    watch(ms) { if (!this.mode3d || this.o.prefer === '3d' || ms > 400 || ms <= 0) return; const s = this.stat; s.n++; if (s.n < 12) return; s.sum += ms; if (s.n < 72) return; const avg = s.sum / 60; this.fps = 1000 / avg; s.n = 11; s.sum = 0; if (avg > 38) { s.slow++; if (s.slow === 1) { this.view.q = 0.7; this.view.resize(); s.n = -20; } else if (s.slow >= 2) this.fallback('slow'); } }
    destroy() { this.dead = true; cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); if (this.view) this.view.dispose(); this.el.innerHTML = ''; }
  }
  const clampDt = v => (v < 0 ? 0 : v > 0.1 ? 0.1 : v);
  MatchView.loadThree = loadThree; root.MatchView = MatchView;
})(typeof window !== 'undefined' ? window : globalThis);
