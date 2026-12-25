// スカウト20年記の立体の場面の進行役：視察の「ネット裏の席」、優勝の胴上げ、教え子カードの選手の姿
// ・球場と選手は、試合の立体表示・能力値ガチャと同じ部品（js/career-seat.js から使う）。カードの顔は js/career-portrait.js
// ・ゲームを始めてから、手の空いたときに読む。読み込めないとき・重いとき・立体を出せないブラウザでは、前もって撮った写真で同じように進む
(function (root) {
  'use strict';
  const KEY = 'dt9_scout_career_3d_v1', VER = '2', PV = '20261224a', WEEK = 7 * 864e5, q3 = new URLSearchParams(location.search).get('3d');
  let mem = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })(), job = null, pj = null, pk = null, lost = 0, late = 0, ms = 0;
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* 覚えられない端末では、閉じるまで */ } };
  const js = f => new Promise((ok, ng) => { const s = document.createElement('script'); s.src = f; s.async = false; s.onload = ok; s.onerror = () => { s.remove(); ng(new Error(f)); }; document.head.appendChild(s); });
  const idle = (t = 2500) => new Promise(r => (root.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: t }) : setTimeout(r, 60))), race = (p, t) => Promise.race([p, new Promise(r => setTimeout(() => r(null), t))]), nap = t => new Promise(r => setTimeout(r, t));

  // いまの状態。ok 使える・off 使わない指定・slow 重かった（1週間）・none 立体を出せないブラウザ・lost 途中で止まった
  const able = () => { if (able.v === undefined) { able.v = false; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (g) { const d = g.getExtension('WEBGL_debug_renderer_info'), soft = /swiftshader|llvmpipe|software|basic render/i.test(d ? String(g.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''); able.v = !soft || q3 === 'on'; const e = g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } } catch (e) { /* 使えない */ } } return able.v; };
  const state = () => (q3 === 'off' ? 'off' : lost > 1 ? 'lost' : q3 !== 'on' && mem.slow && Date.now() - mem.slow < WEEK ? 'slow' : able() ? 'ok' : 'none');
  const NOTE = { slow: '端末に重いので、写真で表示しています', none: '立体を出せないので、写真で表示しています', lost: '立体が止まったので、写真で表示しています', off: '', ok: '' }, note = () => NOTE[state()] || (late ? '準備ができるまで、写真で表示しています' : '');

  // 選手の顔だけを描けるか。球場は重くても、顔は描ける端末がある
  const face = () => (q3 === 'off' ? 'off' : q3 !== 'on' && mem.face && Date.now() - mem.face < WEEK ? 'slow' : able() ? 'ok' : 'none'), slowFace = () => { if (q3 === 'on') return false; mem.face = Date.now(); keep(); return true; };

  // ---------- 読み込みと組み立て ----------
  let fj = null; const three = () => (root.THREE ? Promise.resolve() : js('js/vendor/three-r128.min.js')), faces = () => fj || (fj = (async () => { await three(); await Promise.all(['career-body', 'career-portrait'].map(f => js(`js/${f}.js?v=${VER}`))); await root.CareerPortrait.load(); return true; })().catch(e => { fj = null; throw e; }));
  const load = () => job || (job = (async () => { await faces(); await Promise.all([...['match-director', 'match-stadium', ...(root.MatchFigure ? [] : ['match-figure']), 'match-view3d', 'gacha-hero', 'gacha-park'].filter(f => !document.querySelector(`script[src^="js/${f}.js"]`)).map(f => js(`js/${f}.js?v=${PV}`)), js('js/career-motion.js?v=1'), js(`js/career-seat.js?v=2`)]); await root.GachaHero.load(`data/gacha-hero.json?v=${PV}`); return true; })().catch(e => { job = null; throw e; }));
  // 球場は1つだけ作って、場面ごとに置き場所を移す
  function park() {
    if (pk && !pk.lost) return Promise.resolve(pk); if (state() !== 'ok') return Promise.resolve(null); if (pj) return pj; if (pk) drop();
    pj = (async () => { await load(); await idle(); const t = performance.now(), h = document.createElement('div'), e = document.createElement('div'); h.className = 'glh'; e.className = 'gle'; h.appendChild(e); document.body.appendChild(h); const k = { v: null }, no = () => {}, P = new (root.CareerSeat.make())(e, { skipped: () => !!(k.v && k.v.skip), sfx: { whoosh: no, batHit: no, whiff: no, firework: no, fenceClang: no, mittPop: no } }); k.v = P; P.host = h; ms = Math.round(performance.now() - t); await idle(); P.warm(); if (P.lost) throw new Error('park'); pk = P; late = 0; return P; })().catch(e => { console.warn('3D:', e.message || e); lost++; return null; }).then(v => { pj = null; return v; }); return pj;
  }
  function drop() { const P = pk; pk = null; if (!P) return; try { P.end(); } catch (e) { /* すでに失われている */ } P.host.remove(); P.el.remove(); }
  // 場面の後に見る。重かった端末は、次から軽い絵にする
  function after(P) { if (P !== pk) return; if (P.lost) { lost++; drop(); } else if (P.tooSlow && q3 !== 'on') { mem.slow = Date.now(); keep(); drop(); } }
  // 決めた時間を大きく過ぎたら、その場で切り上げて、次から軽い絵にする
  const guard = (P, sec) => (q3 === 'on' ? 0 : setTimeout(() => { P.skip = true; P.tooSlow = true; }, sec * 1700 + 900));
  const want = () => { if (face() === 'ok') idle(1500).then(faces).catch(() => {}).then(() => { if (state() === 'ok' && !pk) idle(4000).then(park); }); };

  // ---------- 場面 ----------
  // 前の場面を止めて、置き場所を移す
  async function take(box, o, t) { const P = await race(park(), t); if (!P) { late = state() === 'ok' ? 1 : 0; return null; } const n = P.turn = (P.turn || 0) + 1; P.skip = true; P.act = null; await nap(0); if (P.turn !== n || !box.isConnected) return 'gone'; P.skip = false; P.act = null; box.prepend(P.el); o.bind(() => { P.skip = true; }); return P; }
  // ネット裏の席。o：{ color, vs, time, fill, sign, rate, reduce, show, mitt, bat, bind }。見せられなかったら false
  async function seat(box, H, c, o) {
    if (state() !== 'ok') return false; const P = await take(box, o, 3200); if (!P) return false; if (P === 'gone') return true;
    try { P.dress(o); P.who = c.m; P.kits(c.m === 'p' ? 'def' : 'atk'); P.resize(); const t = performance.now(); for (let i = 0; i < 4 && P.viewS().n < 7 && performance.now() - t < 500; i++) P.bake(P.viewS(), 1); box.classList.add('gl'); if (o.reduce) P.skip = true; const g = guard(P, 2.5 / (o.rate || 1)); await P.seat(H, c, o); clearTimeout(g); const bad = P.lost && P === pk; after(P); if (bad) box.classList.remove('gl'); return !bad; } catch (e) { console.warn('3D:', e); lost++; box.classList.remove('gl'); drop(); return false; }
  }
  async function toss(box, o) {
    if (state() !== 'ok') return false; const P = await take(box, o, 3200); if (!P) return false; if (P === 'gone') return true;
    try { P.dress(o); box.classList.add('gl'); if (o.reduce) { setTimeout(() => { P.skip = true; }, 120); } const g = guard(P, o.sec); await P.toss({ sec: o.sec }); clearTimeout(g); const bad = P.lost && P === pk; after(P); if (bad) box.classList.remove('gl'); return !bad; } catch (e) { console.warn('3D:', e); lost++; box.classList.remove('gl'); drop(); return false; }
  }
  // カードの選手1人の姿と顔。場面を見せている間は待つ
  async function man(o, f) { if (state() !== 'ok') return null; const P = await park(); if (!P) return null; while (P.act && P.el.offsetParent) await nap(200); if (f) await faces(); await idle(600); if (P.lost) { after(P); return null; } const a = P.figure(o); if (!f) return { body: a }; await idle(600); const b = root.CareerPortrait.bust(f.q, { side: f.side }); return { body: a, face: b }; }
  root.CareerGL = { face, slowFace, faces, state, note, want, load, park, seat, toss, man, drop, get ms() { return ms; }, get pk() { return pk; }, get busy() { return !!(pk && pk.act && pk.el.offsetParent); } };
})(window);
