// スカウト20年記の場面の材質：白板の手書きの字など。編成会議とドラフト会場だけで使う
// ・外の素材は読み込まない。汚れや傷は、手や椅子が当たる所に、置く場所を決めて描く
(function (root) {
  'use strict';
  const FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic Medium","YuGothic","Meiryo",sans-serif';
  const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const code = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
  // 白板の字：1文字ずつ、傾き・大きさ・高さ・濃さを少し変える（同じ名前は、いつも同じ字になる）。幅を返す
  function hand(g, tx, x, y, px, max, color, wt = 700) {
    const R = rnd(code(tx)), L = [...tx]; g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; const w = L.map(c => { g.font = `${wt} ${px}px ${FONT}`; return g.measureText(c).width * .97; }), sum = w.reduce((a, b) => a + b, 0), k = Math.min(1, max / sum), lean = (R() - .5) * .035; let q = x;
    L.forEach((c, i) => { const s = px * k * (.95 + R() * .11); g.save(); g.translate(q + w[i] * k / 2 + (R() - .5) * px * .02, y + (R() - .5) * px * .075 + (q - x) * lean); g.transform(1 + (R() - .5) * .05, (R() - .5) * .07, -.05 + (R() - .5) * .09, 1, 0, 0); g.globalAlpha *= .80 + R() * .15; g.font = `${wt} ${s}px ${FONT}`; g.fillText(c, 0, 0); g.restore(); q += w[i] * k; }); g.restore(); return q - x;
  }
  // 白板の下線：ペンで引いた、少し曲がった線
  function line(g, x, y, w, t, color) { g.save(); g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = t; g.beginPath(); g.moveTo(x, y + t * .4); g.bezierCurveTo(x + w * .3, y - t * .7, x + w * .7, y + t * .9, x + w, y - t * .3); g.stroke(); g.restore(); }
  // 抽選箱の金属：縦の細い磨き跡、天井の光の映り込み、角のすれ、人が触る上の縁の指の跡。label を渡すと、面に刷った字も入れる
  function metal(w, h, seed, label) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), R = rnd(seed); c.width = w; c.height = h;
    const a = g.createLinearGradient(0, 0, w * .22, h); [[0, '#8d9298'], [.16, '#c3c7ca'], [.30, '#a2a7ac'], [.62, '#787d84'], [1, '#5f646b']].forEach(q => a.addColorStop(...q)); g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * 2.2; i++) { const x = R() * w, y = R() * h * .7, l = h * (.2 + R() * .8); g.fillStyle = R() < .5 ? `rgba(255,255,255,${R() * .055})` : `rgba(20,24,30,${R() * .070})`; g.fillRect(x, y - h * .1, .6 + R() * .9, l); }
    if (label) label(g);
    const n = 9; for (let i = 0; i < n; i++) { const x = w * (.10 + R() * .80), y = h * (.03 + R() * R() * .30), r = 9 + R() * 8, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(36,38,42,${.10 + R() * .10})`); q.addColorStop(1, 'rgba(36,38,42,0)'); g.save(); g.translate(x, y); g.rotate(R() * 2); g.scale(.62, 1); g.translate(-x, -y); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
    for (let i = 0; i < 7; i++) { const x = R() * w, y = h * (.45 + R() * .5), l = 14 + R() * 52, t = -.5 + R(); g.strokeStyle = `rgba(232,236,238,${.16 + R() * .20})`; g.lineWidth = .8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
    [[0, 0, w, 5], [0, h - 5, w, 5], [0, 0, 5, h], [w - 5, 0, 5, h]].forEach(([x, y, e, f], k) => { g.fillStyle = k === 1 ? 'rgba(18,20,24,.45)' : 'rgba(236,240,242,.42)'; g.fillRect(x, y, e, f); }); return c;
  }
  // 台に掛けた白い布：上から下へ落ちるひだと、裾にたまった影・踏まれた跡
  function cloth(w, h, n, seed) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), R = rnd(seed); c.width = w; c.height = h; const J = g.createImageData(w, h), e = J.data, p = [...Array(n)].map(() => [R() * .6, .6 + R() * .8]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = y / h, u = x / w * n, k = Math.floor(u) % n, f = u - Math.floor(u), s = .5 + .5 * Math.cos((f + p[k][0] * .25 * v) * 6.2832), dep = (.03 + .25 * v * v) * p[k][1], b = (1 - dep * Math.pow(1 - s, 1.7)) * (1 - .20 * v * v) * (v > .965 ? .62 : 1) - (R() - .5) * .035, i = (y * w + x) * 4; e[i] = 255 * b; e[i + 1] = 251 * b; e[i + 2] = 242 * b; e[i + 3] = 255; }
    g.putImageData(J, 0, 0); return c;
  }
  const pad = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const spot = (g, x, y, rx, ry, a, rgb, mid = .5) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(mid, `rgba(${rgb},${a * .55})`); q.addColorStop(1, `rgba(${rgb},0)`); g.save(); g.translate(x, y); g.scale(rx, ry); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  // 会議室の壁紙（1m＝200画素）：隅と天井ぎわの影、継ぎ目、雨じみ、椅子の背がこすった跡、時計と白板のまわりの手あか
  const roomWall = () => pad(1400, 640, (g, w, h) => {
    const R = rnd(31); g.fillStyle = '#c3bcae'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) spot(g, R() * w, R() * h, 50 + R() * 150, 40 + R() * 90, .030 + R() * .035, R() < .55 ? '96,84,64' : '232,228,214');
    for (let i = 0; i < 15000; i++) { g.fillStyle = R() < .5 ? 'rgba(74,64,48,.050)' : 'rgba(255,253,244,.055)'; g.fillRect(R() * w, R() * h, 1 + R() * 1.4, 1 + R() * 2.4); }
    const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, 'rgba(40,32,24,.46)'); a.addColorStop(.30, 'rgba(40,32,24,.10)'); a.addColorStop(.52, 'rgba(40,32,24,0)'); a.addColorStop(.70, 'rgba(40,32,24,.20)'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    [[0, 260], [w, w - 260]].forEach(([x, y]) => { const q = g.createLinearGradient(x, 0, y, 0); q.addColorStop(0, 'rgba(34,27,20,.42)'); q.addColorStop(1, 'rgba(34,27,20,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    [286, 470, 838, 1206].forEach(x => { g.fillStyle = 'rgba(58,48,36,.24)'; g.fillRect(x, 0, 1.4, h); g.fillStyle = 'rgba(255,252,240,.16)'; g.fillRect(x + 1.4, 0, 1, h); });
    [[352, 96, 62, 30], [396, 112, 34, 40], [1108, 70, 50, 26]].forEach(([x, y, m, n]) => { spot(g, x, y, m, n, .13, '112,84,46', .86); spot(g, x, y, m * .8, n * .8, .05, '236,228,206', .7); });
    for (let i = 0; i < 26; i++) { const x = 440 + R() * 640, y = h * .655 + R() * 26, l = 8 + R() * 34; g.strokeStyle = `rgba(46,38,30,${.05 + R() * .13})`; g.lineWidth = 1 + R() * 2.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 2 + R() * 5, x + l, y + R() * 4 - 2); g.stroke(); }
    [[392, 300], [842, 296], [850, 352]].forEach(([x, y]) => spot(g, x, y, 22, 34, .10, '78,62,44'));
  });
  // 会議室の机の突き板：木目は等間隔にせず、板の継ぎ目・カップの輪じみ・手が乗る所のつや引け・縁のすれを、置く場所を決めて描く
  const veneer = (o = {}) => pad(1024, 1024, (g, w, h) => {
    const R = rnd(o.seed || 44), P = 4, pw = w / P; g.fillStyle = '#5b3826'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < P; k++) {
      g.save(); g.beginPath(); g.rect(k * pw, 0, pw, h); g.clip(); g.fillStyle = `rgba(${R() < .5 ? '30,14,6' : '150,98,62'},${.05 + R() * .10})`; g.fillRect(k * pw, 0, pw, h); const cx = (k + .2 + R() * .6) * pw, bend = 20 + R() * 34, f0 = R() * 6;
      for (let i = 0; i < 150; i++) { const d = (R() + R() - 1) * pw * 1.1, x0 = cx + d, wg = bend * Math.exp(-Math.abs(d) / 60); g.strokeStyle = R() < .62 ? `rgba(28,13,6,${.05 + R() * .15})` : `rgba(178,120,80,${.03 + R() * .09})`; g.lineWidth = .6 + R() * R() * 3; g.beginPath(); for (let y = 0; y <= h; y += 32) g.lineTo(x0 + Math.sin(y * .0042 + f0) * wg + Math.sin(y * .021 + d) * 1.6, y); g.stroke(); }
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(20,9,4,${.10 + R() * .18})`; g.fillRect(k * pw + R() * pw, R() * h, 1, 5 + R() * 20); } g.restore(); g.fillStyle = 'rgba(16,8,4,.42)'; g.fillRect(k * pw - .7, 0, 1.4, h);
    }
    if (o.plain) return; // 腰板は、輪じみを入れない
    [[212, 742, 31], [700, 812, 30], [742, 300, 29], [336, 250, 30], [560, 900, 32]].forEach(([x, y, r], i) => { g.save(); g.translate(x, y); g.rotate(i * 1.7); g.scale(1, .97); g.strokeStyle = `rgba(222,190,156,${.13 + (i % 3) * .04})`; g.lineWidth = 2.6; g.beginPath(); g.arc(0, 0, r, .3, 5.2); g.stroke(); g.strokeStyle = 'rgba(30,14,6,.16)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r + 2.4, .9, 4.4); g.stroke(); g.restore(); });
    [[512, 905, 190, 70], [250, 470, 90, 120], [770, 520, 90, 120], [512, 300, 150, 60]].forEach(([x, y, a, b]) => spot(g, x, y, a, b, .11, '206,170,134')); for (let i = 0; i < 24; i++) { const x = 180 + R() * 660, y = 180 + R() * 700, l = 20 + R() * 70, t = R() * 6.28; g.strokeStyle = `rgba(214,180,148,${.05 + R() * .10})`; g.lineWidth = .7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
  });
  // 白板の面：消し残りの跡と、すみの黒ずみ
  function board(g, w, h) {
    const R = rnd(17), s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, '#e6e9e6'); s.addColorStop(.45, '#dfe2df'); s.addColorStop(1, '#c6c8c2'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 34; i++) { const x = R() * w, y = R() * h, l = 60 + R() * 190; g.save(); g.translate(x, y); g.rotate(-.25 + R() * .4); g.fillStyle = R() < .5 ? `rgba(60,70,84,${.012 + R() * .022})` : `rgba(255,255,255,${.05 + R() * .07})`; g.fillRect(0, 0, l, 16 + R() * 26); g.restore(); }
    g.save(); g.globalAlpha = .055; [['外野', 330, 60], ['左', 905, 208], ['3', 470, 500]].forEach(([t, x, y]) => hand(g, t, x, y, 60, 200, '#20242c', 700)); g.restore(); spot(g, 0, h, 260, 130, .13, '70,66,58'); spot(g, w, h, 260, 130, .13, '70,66,58'); spot(g, w, 0, 170, 90, .07, '70,66,58');
  }
  // ブラインドのすき間から机に落ちる夕方の光（机の上に重ねる）
  const glare = () => pad(512, 256, (g, w, h) => { const R = rnd(5); g.save(); g.transform(1, 0, -.55, 1, 90, 0); for (let i = 0; i < 9; i++) { const y = 18 + i * 25; for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(255,166,92,${.055 - Math.abs(k - 2.5) * .008})`; g.fillRect(30 + R() * 8, y + k * .8, 370 - k * 9, 12 - k * 1.6); } } g.restore(); g.globalCompositeOperation = 'destination-in'; const q = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w / 2); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(.55, 'rgba(0,0,0,.7)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  root.CareerArt = { hand, line, metal, cloth, roomWall, veneer, board, glare, rnd, FONT };
})(window);
