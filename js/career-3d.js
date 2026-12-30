// スカウト20年記の立体の場面の進行役：読み込み・出し入れ・重さの見張り・簡易表示。人物と部屋は js/career-cast.js
// ・計算には触らない。立体を出せないとき・重いとき・用意ができる前は、前もって撮った写真（js/career-still.js）で、同じ呼び方のまま進む。写真も読めないときだけ、似顔絵になる
// ・ふだんは写真で見せる。手帳で「立体で見る」を選んだ人だけ、立体にする（mem.on）
// ・three.js は試合の立体表示と同じもの（js/vendor/three-r128.min.js）。ゲームを始めてから、手の空いたときに読む
(function (root) {
  'use strict';
  const KEY = 'dt9_scout_career_3d_v1', VER = '6', WEEK = 7 * 864e5, $ = s => document.querySelector(s);
  const q3 = new URLSearchParams(location.search).get('3d'), reduce = !!(root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let mem = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })(), job = null, ready = false, key = '', seq = [], gone = false, box = null, after = null, mean = 0, mode = '', cur = null, told = false; const miss = {}; /* 写真が届かなかった回数（場面ごと）。2回続いたら、その場面だけ似顔絵にする */ const cc = () => (mode === 'still' ? root.CareerStill : root.CareerCast), still = k => (miss[k] || 0) < 2 && !!root.CareerStill && root.CareerStill.has(k);
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* 覚えられない端末では、閉じるまで */ } };
  const js = f => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = f; s.async = false; s.onload = ok; s.onerror = ng; document.head.appendChild(s); });

  // いまの状態。ok 使える・off 写真で見る（ふだん）・slow 重かった・none 立体を出せないブラウザ・lost 途中で止まった
  function state() {
    if (q3 === 'off' || (!mem.on && q3 !== 'on')) return 'off'; if (gone) return 'lost'; if (q3 !== 'on' && mem.slow && Date.now() - mem.slow < WEEK) return 'slow'; const v = root.CareerCast ? root.CareerCast.supported() : quick(); return v.ok && (!v.soft || q3 === 'on') ? 'ok' : 'none';
  }
  // 部品を読む前の、かんたんな見分け
  const quick = () => { if (quick.v === undefined) { quick.v = { ok: false }; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); quick.v.ok = !!g; if (g) { const d = g.getExtension('WEBGL_debug_renderer_info'); quick.v.soft = /swiftshader|llvmpipe|software|basic render/i.test(d ? String(g.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''); const e = g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } } catch (e) { /* 使えない */ } } return quick.v; };
  const NOTE = { slow: 'この端末では立体の表示が重いので、写真の表示にしています', none: 'このブラウザでは立体を出せないので、写真の表示にしています', lost: '立体の表示が止まったので、写真の表示にしています', off: '' };

  // ---------- 読み込み ----------
  function load() {
    if (job) return job; const F = ['career-human', 'career-person', 'career-looks3d', 'career-cast'];
    job = (async () => { if (!root.THREE) await js('js/vendor/three-r128.min.js'); await Promise.all(F.map(f => js(`js/${f}.js?v=${VER}`))); if (!await root.CareerPerson.load(`data/career-human.json?v=${VER}`)) throw new Error('data'); root.CareerCast.still = reduce; root.CareerCast.tick = tick; root.CareerCast.onlost = () => { fail('lost'); }; ready = true; return true; })().catch(e => { job = null; ready = false; console.warn('3D:', e); return false; }); return job;
  }
  // 手の空いたときに読んでおく。描く準備（シェーダー）は、見えない所で1回描いて済ませる
  function want() { if (state() !== 'ok') return; const f = () => load().then(ok => { if (ok) setTimeout(warm, 600); }); (root.requestIdleCallback || setTimeout)(f, root.requestIdleCallback ? { timeout: 4000 } : 1500); }
  let warmed = false; function warm() { if (warmed || !ready || state() !== 'ok' || root.CareerCast.room || !document.hasFocus) return; warmed = true; try { const d = document.createElement('div'); d.className = 'c3w'; document.body.appendChild(d); root.CareerCast.open('nego', { who: ['old', 'data', 'roman'] }, d); setTimeout(() => { if (key === '') root.CareerCast.close(); d.remove(); }, 60); } catch (e) { fail('lost'); } }

  // ---------- 重さの見張り ----------
  // 場面の最初の数コマ（準備）は数えない。24コマの平均が 42ms より遅ければ細かさを下げ、それでも 55ms より遅ければ簡易表示へ
  const W = { n: 0, sum: 0, all: [] };
  function tick(gap) { if (q3 === 'on' && !root.C3TEST) { W.all.push(gap); if (W.all.length > 600) W.all.shift(); } if (gap > 500 || reduce) return; if (++W.n < 8) return; W.sum += gap; if (W.n < 32) return; mean = W.sum / 25; W.n = 0; W.sum = 0; if (q3 === 'on' && !root.C3TEST) return; const C = root.CareerCast; if (mean > 42 && C.SH.level < 1) { C.SH.level = 1; C.SH.dpr = 1.25; say('細かさを下げて、軽くしました'); } else if (mean > 55 && C.SH.level >= 1) fail('slow'); }
  function fail(why) { if (why === 'slow') { mem.slow = Date.now(); keep(); } else gone = true; const b = box, a = after; if (root.CareerCast && root.CareerCast.room) { try { root.CareerCast.free(); } catch (e) { /* 片づけられなくても続ける */ } } key = ''; ready = false; if (b && b.isConnected) { if (cur && still(cur[0])) { b.innerHTML = ''; open(cur[0], cur[1], a || {}); } else flat(b, a, why); } }
  // 絵の上に、短い知らせを出す
  function say(t) { if (!box || !box.isConnected) return; const e = document.createElement('p'); e.className = 'c3s'; e.setAttribute('role', 'status'); e.textContent = t; box.appendChild(e); setTimeout(() => e.remove(), 2800); }
  function flat(b, o, why) { b.className = `c3 flat${o && o.alt ? '' : ' none'}`; b.innerHTML = `${(o && o.alt) || ''}${NOTE[why] ? `<p class="c3n">${NOTE[why]}</p>` : ''}`; if (o && o.flat) o.flat(); }

  // ---------- 場面の出し入れ ----------
  const html = (cls = '') => `<section class="c3 ${cls}" id="c3" aria-hidden="true"></section>`;
  const real = () => ready && state() === 'ok', live = () => real() || still('meet');
  // kind：部屋。o：部屋の中身。x：{ key（同じなら部屋を使い回す）, alt（簡易表示の中身）, then（場面ができた後） }
  function open(kind, o, x = {}) {
    stop(); box = x.box || $('#c3'); after = x; if (!box) return false; if (x.box && !live()) { box = after = null; return false; } const st = state(), k = x.key || kind; cur = [kind, o]; if (st !== 'ok' || !ready) { if (st === 'ok') load(); if (!still(kind)) { flat(box, x, st === 'ok' ? '' : st); return false; }
      const P = root.CareerStill; if (mode !== 'still' || key !== k || !P.room) { if (mode && mode !== 'still' && root.CareerCast) root.CareerCast.close(); mode = 'still'; key = k; const b = box; P.bad = () => { miss[kind] = (miss[kind] || 0) + 1; key = ''; if (b.isConnected) flat(b, x, ''); }; P.open(kind, o, box); } else P.into(box); if (NOTE[st] && !told) { told = true; say(NOTE[st]); } if (x.then) x.then(P); if (reduce) P.settle(1.4); return true; }
    const C = root.CareerCast; if (mode === 'still') { root.CareerStill.close(); key = ''; } mode = '3d'; try { if (C.room && key === k) C.into(box); else { C.open(kind, o, box); key = k; } W.n = 0; W.sum = 0; if (x.then) x.then(C); if (reduce) C.settle(1.4); else C.run(); return true; } catch (e) { console.warn('3D:', e); fail('lost'); return false; }
  }
  // 先に組み立てておく（会場の席など、間を空けずに見せたい場面）。見えない所で1枚描いて、止めておく
  function prep(kind, o, k) { if (!real()) { if (still(kind)) root.CareerStill.warm(kind, o); return; } if (key === k) return; if (mode === 'still') root.CareerStill.close(); mode = '3d'; const d = document.createElement('div'); d.className = 'c3w'; document.body.appendChild(d); try { root.CareerCast.open(kind, o, d); key = k; } catch (e) { fail('lost'); } setTimeout(() => d.remove(), 80); }
  // 次の場面の写真を、先に読んでおく（写真の表示のときだけ）。L：写真の名前、または [部屋, 中身]
  function ahead(L) { if (real() || !root.CareerStill) return; if (Array.isArray(L[1]) || typeof L[1] === 'string') root.CareerStill.fetch(L); else root.CareerStill.warm(L[0], L[1]); }
  // 場面を離れる。次の画面に、絵も動きも残さない
  function leave() { stop(); box = after = null; if (key && cc()) cc().close(); key = ''; }
  // 時刻つきの進行。[秒, 動き] の並び。飛ばされたら、残りを順に済ませる
  let live0 = 0; function play(L) { stop(); const t0 = ++live0; seq = L.map(([t, f]) => { const q = { f, done: 0 }; q.id = setTimeout(() => { if (t0 === live0 && !q.done) { q.done = 1; run1(f); } }, reduce ? 0 : t * 1000); return q; }); }
  const run1 = f => { const C = cc(); try { f(C); if (reduce && C.room) C.settle(1); } catch (e) { console.warn('3D:', e); } };
  function finish() { const L = seq; seq = []; L.forEach(q => { clearTimeout(q.id); if (!q.done) { q.done = 1; run1(q.f); } }); const C = cc(); if (L.length && C && C.room) { for (const k in C.room.people) C.room.people[k].jump(); C.settle(.6); } }
  function stop() { live0++; seq.forEach(q => clearTimeout(q.id)); seq = []; document.querySelectorAll('.c3l').forEach(e => e.remove()); }
  // 人の下に、名前とひと言の札を置く。L：[{ id, n, w（ひと言）, lv }]
  function labels(L) { document.querySelectorAll('.c3l').forEach(e => e.remove()); const C = cc(); if (!box || !C || !C.room || !L.length) return; C.sync(); const w = box.clientWidth, d = document.createElement('div'); d.className = 'c3l'; const P = L.map(q => ({ ...q, x: (C.spot(q.id) || [0])[0] })).sort((a, b) => a.x - b.x); d.innerHTML = P.map(q => `<span class="l${q.lv === undefined ? 0 : q.lv}"><i>${q.n}</i>${q.w ? `<b>${q.w}</b>` : ''}</span>`).join(''); box.appendChild(d); const E = [...d.children]; let left = 4; P.forEach((q, i) => { const e = E[i], ew = e.offsetWidth; q.w0 = ew; q.l = Math.max(left, Math.min(w - 4 - ew, q.x - ew / 2)); left = q.l + ew + 3; }); let right = w - 4; for (let i = P.length - 1; i >= 0; i--) { P[i].l = Math.min(P[i].l, right - P[i].w0); right = P[i].l - 3; E[i].style.left = `${Math.max(0, P[i].l)}px`; } }

  root.Career3D = { want, prep, ahead, load, live, real, get mode() { return mode; }, state, html, open, leave, play, finish, stop, labels, say, note: () => NOTE[state()] || '', get weak() { const v = quick(); return q3 !== 'on' && (!v.ok || !!v.soft); }, get key() { return key; }, get mean() { return mean; }, W, set off(v) { mem.on = v ? 0 : 1; delete mem.off; if (!v) mem.slow = 0; keep(); if (!v) want(); }, get off() { return !mem.on && q3 !== 'on'; } };
})(window);
