// 試合の立体表示：画面に置く部品。3D（js/match-view3d.js）と簡易表示（js/match-view2d.js）を切り替え、字幕・走者の名前・場面の切り替えを受け持つ
// 使い方：
//   const v = new MatchView(要素, { home: { name, color }, away: { name, color }, night: true, seed: 1 });
//   await v.start();
//   const { ms, reveal } = v.play(ev, { mode: 'normal'|'fast'|'slow', hands, defense, score, last, pitcher });  // ev は MatchEvents.derive() の結果
//   last は、これで試合が終わる打席か（終わったら v.end('home'|'away', [先攻, 後攻]) を呼ぶ。途中を飛ばして結果まで進めたときは、4つ目に true）。ms 後に次の打席へ。reveal は、結果（得点板・実況）を出してよい時刻。v.skip() で今の演出を終わらせる
(function (root) {
  'use strict';
  const NAME = { hr: 'ホームラン', '3b': 'スリーベース', '2b': 'ツーベース', '1b': 'ヒット', bb: 'フォアボール', so: '空振り三振' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const short = n => (n && n.length > 7 && n.includes('・') ? n.split('・').pop() : n || ''); // 長いカタカナの名前は、名字だけ
  const POS = { 投: 'ピッチャー', 捕: 'キャッチャー', 一: 'ファースト', 二: 'セカンド', 三: 'サード', 遊: 'ショート', 左: 'レフト', 中: 'センター', 右: 'ライト' };
  let lib = null; const base = (document.currentScript && document.currentScript.src || '').replace(/match-view(-next)?\.js.*$/, '');
  function loadThree() { if (root.THREE) return Promise.resolve(); return lib || (lib = new Promise((ok, ng) => { const s = document.createElement('script'); s.src = base + 'vendor/three-r128.min.js'; s.onload = ok; s.onerror = () => { lib = null; ng(new Error('three')); }; document.head.appendChild(s); })); }

  class MatchView {
    constructor(el, o) {
      this.root = el; this.o = o; el.innerHTML = '<div class="mv-head"><div class="mv-now"><i></i><span class="who"></span><span class="res" hidden></span></div><div class="mv-sub"><span class="prev"></span><span class="pit"></span></div></div><div class="mv"></div>'; this.head = el.firstChild; el = this.el = el.lastChild; this.pits = {}; this.reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); this.dir = new root.MatchDirector(o.seed || 1); this.cur = null; this.stat = { n: 0, sum: 0, slow: 0 }; this.mode3d = false;
      const mk = (c, h = '') => { const d = document.createElement('div'); d.className = c; d.innerHTML = h; el.appendChild(d); return d; };
      this.stage = mk('mv-stage'); this.stage.style.cssText = 'position:absolute;inset:0'; this.tags = [0, 1, 2, 3].map(() => { const t = mk('mv-tag'); t.hidden = true; return t; }); this.wipe = mk('mv-wipe', '<i></i><b></b><span></span><em></em>'); this.loadEl = mk('mv-load', '球場を準備しています');
      this.ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (this.view) { this.view.resize(); this.kick(); } }) : null; if (this.ro) this.ro.observe(el);
    }
    async start() {
      const P = root.MatchView3D, want = this.o.prefer || 'auto', s = want === '2d' ? { ok: false } : P.supported(); this.support = s;
      if (s.ok && (want === '3d' || !s.soft)) { try { await loadThree(); this.make3d(); } catch (e) { if (this.o.debug) throw e; this.fallback('load'); } } else this.fallback(s.why || 'soft');
      this.sides(true); this.frame0(); this.loadEl.classList.add('off'); return this;
    }
    make3d() { this.view = new root.MatchView3D(this.stage, { ...this.o, director: this.dir, onlost: () => this.fallback('lost') }); this.mode3d = true; for (let i = 0; i < 3; i++) this.view.bakeStep('high', 2); if (this.o.onmode) this.o.onmode('3d', ''); }
    // 簡易表示に切り替える（重い・WebGL2 がない・3D の描画が落ちたとき）
    fallback(why) { if (this.dead) return; if (this.view) this.view.dispose(); this.mode3d = false; this.view = new root.MatchView2D(this.stage, { ...this.o, director: this.dir }); this.why = why; if (this.lastSides) this.view.setSides(this.lastSides); if (this.o.onmode) this.o.onmode('2d', why); this.kick(); }
    sides(isTop) { const h = { ...this.o.home, home: true }, a = { ...this.o.away, home: false }; this.lastSides = isTop ? { atk: a, def: h } : { atk: h, def: a }; this.view.setSides(this.lastSides); }
    frame0() { this.dir.T = 0; this.last = 0; if (!this.dir.ev) { this.dir.marks = []; this.dir.hr = null; } this.draw(performance.now()); }

    play(ev, o) {
      const mode = o.mode || 'normal', ms = root.MatchEvents.pace(ev, mode), slow = mode === 'slow', fast = mode === 'fast', pre = !ev.play ? 0 : fast ? 0 : slow ? 2100 : this.wiped ? 340 : 235; const chg = ev.change && !o.last ? (fast ? 0 : slow ? 560 : 230) : 0;
      if (this.sideTop !== ev.isTop) { this.sideTop = ev.isTop; this.sides(ev.isTop); if (this.bd) this.updateBoard({ ...this.bd, inning: ev.inning, isTop: ev.isTop, outs: 0 }); }
      const hold = mode === 'normal' ? root.MatchEvents.HOLD : 0, was = this.cur, before = this.lastEv;
      if (slow && this.mode3d) this.view.wantHero(base + '../data/gacha-hero.json?v=' + (this.o.ver || '1')); this.dir.begin(ev, { ms, pre, slow, hold, hands: o.hands, defense: o.defense, change: chg }); const D = this.dir, c = this.cur = { ev, ms, mode, t0: performance.now(), comp: fast ? 9 : slow ? 1.7 : 4.2, score: o.score, shown: false }; const k = ev.play && ev.play.kind;
      c.cut = slow && ev.play && this.mode3d ? (k === 'so' ? Infinity : k === 'bb' ? D.contact + 760 : D.contact + 190) : 0; c.cf0 = slow && ev.steal && ev.play ? 1400 : slow && this.wiped ? 620 : 0; const end = ms - chg - hold; c.reveal = !ev.play ? end * 0.86 : fast ? 0 : D.contact + (end - D.contact) * ({ hr: 0.6, '3b': 0.62, '2b': 0.5, '1b': 0.4, so: 0.2, bb: 0.2, out: 0.66, dp: 0.77, error: 0.62, fine: 0.56 }[k] || 0.6);
      c.veil = chg && !fast ? [ms - chg, slow ? 260 : 120] : null; c.unveil = this.wiped ? (slow ? 420 : 150) : 0; this.wipeOut(); c.wipeAt = chg ? ms - chg : 0; this.lastEv = ev;
      // 今の打者の名前に替えるのは、投球が届く少し前。それまでは直前の結果を大きいまま残す（飛ばしたときも、結果は必ず一度出す）
      if (was) { if (was.enter) { was.enter(); was.enter = null; } if (!was.shown) this.caption(was.ev, true); }
      const st = ev.steal && ev.play ? { play: null, steal: ev.steal, isTop: ev.isTop, runs: 0 } : null; if (st && !fast) c.steal = { ev: st, t: D.stealEnd };
      c.enter = () => { if (before) this.prev(before); this.pitcher(ev, o.pitcher); if (st && fast) this.prev(st); this.caption(c.steal ? st : ev, false); }; c.enterAt = before && mode === 'normal' ? 130 : 0; if (!c.enterAt) { c.enter(); c.enter = null; }
      if (o.board) this.board = o.board; this.kick(); return { ms, reveal: Math.min(c.reveal, ms - 10) };
    }
    skip() { if (this.cur) this.cur.t0 = -1e9; }
    updateBoard(b) { this.bd = b; if (this.view) this.view.drawBoard(b); }

    // 絵の上の2行。上の行は今の打席と結果、下の行は前の打席の結果と投手（実況の欄が画面の外にあっても、結果を読み逃さないように）
    resultOf(ev) {
      const p = ev.play; if (!p) return ev.steal ? (ev.steal.ok ? '盗塁成功' : '盗塁失敗') : ''; const lab = p.hit ? POS[p.hit.pos] + p.hit.type : ''; let t = NAME[p.kind];
      if (p.kind === 'out') t = lab; else if (p.kind === 'dp') t = `${lab} 併殺`; else if (p.kind === 'error') t = `${lab} 失策`; else if (p.kind === 'fine') t = '好守でアウト'; if (ev.walkoff) return `サヨナラ ${t}`; return ev.runs ? `${t} ${ev.runs}点` : t;
    }
    whoOf(ev) { const p = ev.play; return p ? [`${p.order}番`, short(p.batter)] : ['一塁走者', short(ev.steal && ev.steal.name)]; }
    now(color, label, name, res, hot) { const q = s => this.head.querySelector(s), r = q('.res'); q('.mv-now i').style.background = color; q('.who').innerHTML = `<small>${esc(label)}</small>${esc(name)}`; r.hidden = !res; r.textContent = res || ''; r.className = 'res' + (hot ? ' hot' : '') + (res && res.length > 9 ? ' long' : ''); }
    prev(ev) { this.head.querySelector('.prev').innerHTML = `<small>${ev.play ? '直前' : '盗塁'}</small><span>${esc(this.whoOf(ev)[1])}</span><b${ev.runs ? ' class="hot"' : ''}>${esc(this.resultOf(ev))}</b>`; }
    caption(ev, res) { this.now((ev.isTop ? this.o.away : this.o.home).color, ...this.whoOf(ev), res ? this.resultOf(ev) : '', !!ev.runs); }
    // 投手の名前。同じ側で代わったときは「投手交代」と出す
    pitcher(ev, name) { const k = ev.isTop ? 'h' : 'a', q = this.head.querySelector('.pit'), P = this.pits; if (!name) { q.textContent = ''; return; } const c = P[k] && P[k] !== name; P[k] = name; q.innerHTML = `<small>${c ? '投手交代' : '投手'}</small>${esc(short(name))}`; q.classList.toggle('new', !!c); }
    // 攻守交代の帯：次の回・攻撃側・得点。試合が終わったら「試合終了」と勝った球団を出して残す
    band(color, title, sub, score, ms) { const w = this.wipe, q = s => w.querySelector(s), o = this.o; q('i').style.background = color; q('b').textContent = title; q('span').textContent = sub; q('em').textContent = score ? `${o.away.name} ${score[0]} − ${score[1]} ${o.home.name}` : ''; w.style.transition = ms ? `transform ${ms}ms cubic-bezier(.3,.7,.3,1)` : 'none'; w.style.transform = 'translateX(0)'; this.wiped = true; }
    wipeIn(ev) { const nx = ev.isTop ? this.o.home : this.o.away; this.band(nx.color, ev.isTop ? `${ev.inning}回裏` : `${ev.inning + 1}回表`, `${nx.name}の攻撃`, this.cur.score, this.cur.mode === 'slow' ? 260 : 130); }
    end(winner, score, note, jumped) { const o = this.o[winner], c = this.cur; if (c) { c.enter = c.steal = null; c.shown = true; } this.band(o.color, '試合終了', `${o.name}の勝ち${note ? `（${note}）` : ''}`, score, this.reduced ? 0 : 260); if (jumped) this.head.querySelector('.prev').textContent = ''; else if (this.lastEv) this.prev(this.lastEv); this.now(o.color, '', '試合終了', `${o.name}の勝ち`, false); this.head.querySelector('.pit').textContent = ''; }
    wipeOut() { if (!this.wiped) return; this.wiped = false; const w = this.wipe, slow = this.cur.mode === 'slow', d = slow ? 280 : 130; setTimeout(() => { if (this.wiped) return; w.style.transition = `transform ${d}ms cubic-bezier(.4,0,.7,.6)`; w.style.transform = 'translateX(102%)'; setTimeout(() => { if (this.wiped) return; w.style.transition = 'none'; w.style.transform = 'translateX(-102%)'; }, d + 30); }, slow ? 330 : 50); }

    kick() { if (this.raf || this.dead) return; this.raf = requestAnimationFrame(t => { this.raf = 0; this.draw(performance.now()); if (this.cur || (this.view.bakes && Object.values(this.view.bakes).some(b => b.n < root.MatchView3D.SAMPLES))) this.kick(); }); }
    draw(now) {
      const v = this.view, c = this.cur; if (!v || this.dead) return; const dt = clampDt((now - (this.last || now)) / 1000); const real = now - (this.last || now); this.last = now; let t = c ? now - c.t0 : 0; const cap = c ? c.ms + 700 : 0; if (t > cap) t = cap;
      if (c) { if (c.wipeAt && t >= c.wipeAt && !c.wiped) { c.wiped = true; if (c.mode !== 'fast' && !this.reduced) this.wipeIn(c.ev); } if (c.enter && t >= c.enterAt) { c.enter(); c.enter = null; } const S = c.steal; if (S && !S.shown && t >= S.t * 0.84) { S.shown = true; this.caption(S.ev, true); } if (S && !S.done && t >= S.t) { S.done = true; this.prev(S.ev); this.caption(c.ev, false); } if (!c.shown && t >= c.reveal) { c.shown = true; this.caption(c.ev, true); } v.shot = c.cut && t >= c.cf0 && t < c.cut ? 'cf' : 'high'; const z = v.shot === 'cf' ? 1 + 0.035 * Math.min(1, (t - c.cf0) / 3200) : 1; if (z !== this.zoom && this.mode3d) { this.zoom = z; v.r.domElement.style.transform = z === 1 ? '' : `scale(${z.toFixed(4)})`; } }
      let veil = 1; if (c) { if (c.veil && t > c.veil[0]) veil = Math.max(0, 1 - (t - c.veil[0]) / c.veil[1]); else if (c.unveil && t < c.unveil) veil = t / c.unveil; }
      const f = c || this.dir.ev ? this.dir.frame(t) : { t: 0, ball: null, actors: this.dir.actors().map(a => a.at(0)), marks: [], hr: null };
      v.render(f, { dt, comp: c ? c.comp : 1, live: !!c && t < (this.dir.contact || 0), cheer: c && c.ev.play && ['hr', '3b', '2b'].includes(c.ev.play.kind) && t > c.reveal ? 1 : c && c.ev.runs ? (t > c.reveal ? 0.8 : 0.12) : 0.12, bake: this.o.debug ? 24 : 2, calm: this.reduced, veil });
      // 走者の名前：塁に着いたら外側へ寄せ、札どうしが重なれば上へ逃がす。本塁打は打者だけ
      let i = 0; const cf = v.shot === 'cf', hr = c && c.ev.play && c.ev.play.kind === 'hr', put = []; if (!cf && c && c.mode !== 'fast') for (const a of v.tops) {
        const me = a.role === '打' && c.shown && a.y > 6 && c.ev.moves.some(m => m.from < 0 && !m.out); if ((a.role !== '走' && !me) || (hr && !me) || !a.A.name || a.fade < 0.6 || i > 3) continue; const g = this.tags[i++], p = v.project(a.x, a.y, a.z); if (g.dataset.n !== a.A.name) { g.dataset.n = a.A.name; g.textContent = short(a.A.name); g._w = 0; }
        g.hidden = false; const w = g._w = g._w || g.offsetWidth, side = Math.max(-1, Math.min(1, a.x / 14)); let x = Math.max(2, Math.min(v.w - w - 2, p[0] - w / 2 + side * (w / 2 + 3))), y = Math.max(2, p[1] - 18 + Math.abs(side) * 9); for (const q of put) if (Math.abs(q.y - y) < 16 && x < q.x + q.w + 2 && q.x < x + w + 2) y = q.y - 17; put.push({ x, y, w }); g.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      } for (; i < 4; i++) this.tags[i].hidden = true;
      if (c && t >= cap) { this.cur = null; }
      this.watch(real);
    }
    // 重い端末を見つける：なめらかさを測り、細かさを下げても追いつかなければ簡易表示へ
    watch(ms) { if (!this.mode3d || this.o.prefer === '3d' || ms > 400 || ms <= 0) return; const s = this.stat; s.n++; if (s.n < 12) return; s.sum += ms; if (s.n < 72) return; const avg = s.sum / 60; this.fps = 1000 / avg; s.n = 11; s.sum = 0; if (avg > 38) { if (this.view.dropHero && this.view.dropHero()) { s.n = -20; return; } s.slow++; if (s.slow === 1) { this.view.q = 0.7; this.view.resize(); s.n = -20; } else if (s.slow >= 2) this.fallback('slow'); } }
    destroy() { this.dead = true; cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); if (this.view) this.view.dispose(); this.root.innerHTML = ''; }
  }
  const clampDt = v => (v < 0 ? 0 : v > 0.1 ? 0.1 : v);
  MatchView.COLORS = { 巨人: '#f97316', 阪神: '#eab308', DeNA: '#0ea5e9', ヤクルト: '#22c55e', 中日: '#2563eb', 広島: '#dc2626', オリックス: '#1e3a8a', ロッテ: '#6b7280', ソフトバンク: '#facc15', 楽天: '#9f1239', 日本ハム: '#38a3d9', 西武: '#0891b2' };
  MatchView.loadThree = loadThree; root.MatchView = MatchView;
})(typeof window !== 'undefined' ? window : globalThis);
