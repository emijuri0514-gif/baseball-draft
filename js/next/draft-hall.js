// ドラフト会議の会場
// ・ホテルの宴会場：灰色の壁に大きなモニター、赤いじゅうたんのステージ、白い抽選台、白いクロスの球団席、手前に観客の椅子
// ・照明とモニターの光が当たる量の計算は、前もって済ませて絵にしてある（images/draft/hall/。スカウト20年記は、js/career-show.js が別の会場の絵に替える）。端末では、モニターの位置に合わせて置くだけにする
//   （端末で計算すると、パソコンやスマホの画面が、準備のあいだ止まることがある）
//   a：会場の照明だけの絵 ／ l：モニターが白く光ったときに当たる光の絵
// ・絵が届くまでと、届かなかったときは、同じ配置を面とぼかしで描く
(function () {
  // 画面の大きさから、会場のカメラを決める（モニターの四角がぴったり重なる位置）。返す値は CSS の画素と m
  function layout(w, h, mon) {
    const D = 17.9, eye = 2.35, MW = 8.2, f = mon.w / MW * D, cx = mon.x + mon.w / 2, cy = mon.y + mon.h + mon.w * .118, k = D / f;
    const lz = 14, ly = y => eye + (cy - y) * lz / f; return { f, k, eye, lamp: [ly(h * .10), ly(h * .155), (MW / 2 + 1.5) * lz / 18 + .5, lz], cam: [cx, cy, f, eye], led: [-MW / 2, MW / 2, eye + (cy - mon.y - mon.h) * k, eye + (cy - mon.y) * k], at: (x, y, z) => [cx + x * f / z, cy + (eye - y) * f / z] };
  }
  // 抽選のステージに寄った画角（js/draft-crew.js の背景）。モニターの大きさと高さは上と同じ
  function stage(v) { const f = v.lens.ppm * 12, y0 = 2.35 + 8.2 * .118; return { f, k: 17.9 / f, eye: v.eye, lamp: [99, 99, 99, 14], cam: [v.lens.x, v.lens.y, f, v.eye], led: [-4.1, 4.1, y0, y0 + 8.2 * .89], at: (x, y, z) => [v.lens.x + x * f / z, v.lens.y + (v.eye - y) * f / z] }; }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // 絵は、縦長の画面（p）・横長の画面（w）・抽選のステージ（stage）の3組。x・y・m は、絵の中のモニターの左上と幅（w・h と同じ物差し）
  const PIC = { p: { w: 640, h: 980, x: 148.5, y: 104.76, m: 343 }, w: { w: 2300, h: 980, x: 866, y: 122, m: 568 } }, pics = {};
  const load = k => pics[k] || (pics[k] = Promise.all(['a', 'l'].map(n => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ng(new Error('hall')); i.src = `${api.dir}${k}-${n}.webp`; }))).catch(e => { delete pics[k]; throw e; }));
  // opts：{w, h, mon}。絵の中のモニターを mon に重ねる。絵より広い画面では、左右は折り返し、下は最後の色をのばして埋める
  function place(I, q, o) {
    const s = o.mon.w / q.m, d = Math.min(window.devicePixelRatio || 1, 1.5), x = o.mon.x - q.x * s, y = o.mon.y - q.y * s, w = q.w * s, h = q.h * s;
    const lay = i => {
      const c = mk(Math.round(o.w * d), Math.round(o.h * d)), g = c.getContext('2d'); g.scale(d, d); g.imageSmoothingQuality = 'high'; const flip = X => { g.save(); g.translate(X, 0); g.scale(-1, 1); g.drawImage(i, 0, y, w, h); g.restore(); };
      if (x > 0) flip(x + .5); if (x + w < o.w) flip(x + w * 2 - .5); g.drawImage(i, x, y, w, h); if (y + h < o.h) g.drawImage(i, 0, i.naturalHeight - 2, i.naturalWidth, 1, x - w, y + h - 1, w * 3, o.h - y - h + 1); return c;
    }, a = lay(I[0]);
    return { a, l: lay(I[1]), w: a.width, h: a.height };
  }
  const photo = (k, opts) => load(k).then(I => place(I, PIC[k], opts)), stagePhoto = () => load('stage').then(([a, l]) => ({ a, l }));

  // 絵が届くまでの間と、届かなかったとき：同じ配置を面とぼかしで描く
  function plain(opts) {
    const { w, h, mon } = opts, a = mk(w, h), l = mk(w, h), A = a.getContext('2d'), q = l.getContext('2d'), L = opts.stage ? stage(opts.stage) : layout(w, h, mon), P = L.at; const lin = (y0, y1, s) => { const g = A.createLinearGradient(0, y0, 0, y1); s.forEach(([p, c]) => g.addColorStop(p, c)); return g; }, poly = (pts, c) => { A.fillStyle = c; A.beginPath(); pts.forEach((p, i) => i ? A.lineTo(...p) : A.moveTo(...p)); A.closePath(); A.fill(); };
    A.fillStyle = '#1b1a1d'; A.fillRect(0, 0, w, h); const [x0, y0] = P(-5.6, L.led[3] + 9, 18), [x1, y1] = P(5.6, 0, 18); A.fillStyle = lin(y0, y1, [[0, '#6d665b'], [1, '#7d7567']]); A.fillRect(x0, y0, x1 - x0, y1 - y0); const [v0, u0] = P(-12.5, 3.7, 18), [v1] = P(12.5, 0, 18); A.fillStyle = lin(y0, y1, [[0, '#6d665b'], [1, '#7d7567']]); A.fillRect(v0, u0, v1 - v0, y1 - u0);
    A.fillStyle = '#0d0f16'; A.fillRect(0, y1, w, h - y1); [2.15, 4.75].forEach(x => [-1, 1].forEach(s => { const p = P(s * x - .95, .74, 15.8), r = P(s * x + .95, 0, 15.8); A.fillStyle = '#b9b6b1'; A.fillRect(p[0], p[1], r[0] - p[0], r[1] - p[1]); }));
    poly([P(-5.4, .46, 14.8), P(5.4, .46, 14.8), P(5.4, .46, 9.2), P(-5.4, .46, 9.2)], lin(P(0, .46, 14.8)[1], P(0, .46, 9.2)[1], [[0, '#b3261b'], [1, '#8e1c14']])); poly([P(-5.4, .46, 9.2), P(5.4, .46, 9.2), P(5.4, 0, 9.2), P(-5.4, 0, 9.2)], '#3b0b09'); if (!opts.stage) { poly([P(-.38, 1.32, 12), P(.38, 1.32, 12), P(.27, .46, 12), P(-.27, .46, 12)], '#e4e0d8'); poly([P(-.21, 1.73, 11.8), P(.21, 1.73, 11.8), P(.21, 1.32, 11.8), P(-.21, 1.32, 11.8)], '#f6f4f0');
    [[6.5, .12], [5.3, -.17], [4.2, .1]].forEach(([z, o], r) => { for (let i = -9; i <= 9; i++) { const p = P(o + i * .6 - .225, .95, z), s = P(o + i * .6 + .225, .5, z); A.fillStyle = ['#121013', '#0d0c0e', '#080708'][r]; A.fillRect(p[0], p[1], s[0] - p[0], s[1] - p[1]); } }); }
    q.fillStyle = '#000'; q.fillRect(0, 0, w, h); q.fillStyle = '#fff'; { const m0 = P(L.led[0], L.led[3], 17.9), m1 = P(L.led[1], L.led[2], 17.9); q.fillRect(m0[0], m0[1], m1[0] - m0[0], m1[1] - m0[1]); } return { a, l, w, h };
  }
  const api = window.DraftHall = { photo, stagePhoto, plain, layout, dir: 'images/draft/hall/', pic: PIC };
})();
