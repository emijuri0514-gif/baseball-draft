// 入団会見の写真のユニフォームに、背ネームと背番号を「布に付いている」ように描く
// ・大きさは実物の比率（身幅に対して、番号の高さ36%・名前の高さ13%）。番号は角を落としたブロック体を線で描く
// ・写真の布の明るさから、しわの向きと影を読み取る。文字をしわに沿って少しずらし、布と同じ影を文字にも付ける
// 使い方：ScoutJersey.draw(要素, { src, name: 'JINGU', no: 18, team: '阪神' })。要素の中に、名前と番号の canvas を1枚ずつ入れる
(function (root) {
  'use strict';
  const W = 1080, H = 700;                           // uniform-back.webp と同じ大きさ
  const X = 540, BODY = 346;                         // 背中の中心と身幅
  const NAME = { y: 350, h: 45, max: 262 }, NO = { y: 468, h: 125, max: 262 };
  const BOX = [360, 300, 720, 560], BW = BOX[2] - BOX[0], BH = BOX[3] - BOX[1]; // 布を読む範囲
  // 文字の色とふちの色（白い布に付く色）
  const INK = { 巨人: ['#1d1714', '#e0600f'], 阪神: ['#1a1712', '#e3ae08'], DeNA: ['#0d56a6', '#0a2c57'], 広島: ['#c0141f', '#7a0c14'], ヤクルト: ['#15294f', '#c4122d'], 中日: ['#12469c', '#0b2a63'],
    ソフトバンク: ['#1b1a18', '#eab308'], 日本ハム: ['#0c3f7c', '#4fa9dc'], ロッテ: ['#191b1f', '#8f959e'], 楽天: ['#8b1132', '#c19a45'], オリックス: ['#12213f', '#b08f45'], 西武: ['#132a52', '#3f86c4'] };
  const FONT = "'Oswald', 'Arial Narrow', Impact, sans-serif";
  // ブロック体の数字：太さ25の線の、真ん中の通り道（横77×縦139）。w は字の幅
  const [L, R, T, B, M, C] = [12.5, 64.5, 12.5, 126.5, 69.5, 12];
  const DIGIT = {
    0: [[[L, M], [L, T + C], [L + C, T], [R - C, T], [R, T + C], [R, B - C], [R - C, B], [L + C, B], [L, B - C], [L, M]]],
    1: [[[4, 32], [20, 21], [36, 10]], [[34, 0], [34, 139]]],
    2: [[[L, 44], [L, T + C], [L + C, T], [R - C, T], [R, T + C], [R, M - C], [R - C, M], [L + C, M], [L, M + C], [L, B], [77, B]]],
    3: [[[L, 42], [L, T + C], [L + C, T], [R - C, T], [R, T + C], [R, M - C + 1], [R - C + 1, M], [30, M]], [[R - C + 1, M], [R, M + C - 1], [R, B - C], [R - C, B], [L + C, B], [L, B - C], [L, 97]]],
    4: [[[48, 4], [12, 92]], [[0, 95], [80, 95]], [[55, 0], [55, 139]]],
    5: [[[75, T], [L, T], [L, 58], [R - C, 58], [R, 58 + C], [R, B - C], [R - C, B], [L + C, B], [L, B - C], [L, 97]]],
    6: [[[R, 42], [R, T + C], [R - C, T], [L + C, T], [L, T + C], [L, B - C], [L + C, B], [R - C, B], [R, B - C], [R, 62 + C], [R - C, 62], [L, 62]]],
    7: [[[L, 36], [L, T], [R, T], [R, 34], [34, 92], [34, 139]]],
    8: [[[L, 40], [L, T + C], [L + C, T], [R - C, T], [R, T + C], [R, M - C], [R - C, M], [L + C, M], [L, M - C], [L, 40]], [[L, 100], [L, M + C], [L + C, M], [R - C, M], [R, M + C], [R, B - C], [R - C, B], [L + C, B], [L, B - C], [L, 100]]],
    9: [[[L, 97], [L, B - C], [L + C, B], [R - C, B], [R, B - C], [R, T + C], [R - C, T], [L + C, T], [L, T + C], [L, 77 - C], [L + C, 77], [R, 77]]]
  };
  const WIDTH = d => (d === '1' ? 48 : d === '4' ? 80 : 77);
  let cloth = null;                                  // 布の明るさ（1回だけ読む）

  const canvas = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, pen = c => c.getContext('2d', { willReadFrequently: true });
  function blur(a, r) {                              // 横と縦に1回ずつならす
    const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1;
    for (let y = 0; y < BH; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * BW + Math.max(0, x)]; for (let x = 0; x < BW; x++) { t[y * BW + x] = s / n; s += a[y * BW + Math.min(BW - 1, x + r + 1)] - a[y * BW + Math.max(0, x - r)]; } }
    for (let x = 0; x < BW; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.max(0, y) * BW + x]; for (let y = 0; y < BH; y++) { o[y * BW + x] = s / n; s += t[Math.min(BH - 1, y + r + 1) * BW + x] - t[Math.max(0, y - r) * BW + x]; } }
    return o;
  }
  function read(img) {
    const x = pen(canvas()); x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(BOX[0], BOX[1], BW, BH).data, l = new Float32Array(BW * BH);
    for (let i = 0; i < l.length; i++) l[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    return { rgb: d, near: blur(l, 2), fold: blur(blur(l, 11), 11) };
  }
  // 名前：実物と同じく、ゆるい弓なりに1文字ずつ置く
  function drawName(x, text) {
    x.font = `700 100px ${FONT}`; const cap = x.measureText('H').actualBoundingBoxAscent || 80, gap = NAME.h * .13;
    let size = NAME.h / cap * 100; const wide = s => { x.font = `700 ${s}px ${FONT}`; return [...text].map(c => x.measureText(c).width); };
    let ws = wide(size), g = gap, sum = ws.reduce((a, b) => a + b, 0) + g * (ws.length - 1);
    if (sum > NAME.max) { const k = NAME.max / sum; size *= k; g *= k; ws = wide(size); sum = NAME.max; }
    const rad = BODY * 1.6, base = NAME.y + cap * size / 200, mid = sum * sum / (24 * rad); let p = -sum / 2; // 弓なりで両端が下がるぶん、全体を少し上げる
    return f => { p = -sum / 2; [...text].forEach((c, i) => { const a = (p + ws[i] / 2) / rad; x.save(); x.translate(X, base + rad - mid); x.rotate(a); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; f(c, 0, -rad); x.restore(); p += ws[i] + g; }); };
  }
  function drawNo(x, text) {
    const ds = [...text], sp = 14, all = ds.reduce((a, d) => a + WIDTH(d), 0) + sp * (ds.length - 1), k = Math.min(NO.h / 139, NO.max / all);
    x.save(); x.translate(X - all * k / 2, NO.y - 139 * k / 2); x.scale(k, k); x.lineWidth = 25; x.lineJoin = 'miter'; x.miterLimit = 10; x.lineCap = 'butt';
    let p = 0; ds.forEach(d => { x.save(); x.translate(p, 0); x.beginPath(); x.rect(-2, 0, WIDTH(d) + 4, 139); x.clip(); DIGIT[d].forEach(s => { x.beginPath(); s.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }); x.restore(); p += WIDTH(d) + sp; }); x.restore();
  }
  // ふち取り：形をまわりに少しずつずらして重ね、その上に文字の色を置く
  function layer(kind, text, ink, edge) {
    const shape = color => { const c = canvas(), x = pen(c); x.fillStyle = x.strokeStyle = color; if (kind === 'no') drawNo(x, text); else drawName(x, text)((t, a, b) => x.fillText(t, a, b)); return c; };
    const c = canvas(), x = pen(c), rim = shape(ink[1]); for (let i = 0; i < 16; i++) x.drawImage(rim, Math.cos(i * Math.PI / 8) * edge, Math.sin(i * Math.PI / 8) * edge);
    const o = canvas(), y = pen(o); y.shadowColor = 'rgba(70,45,30,.6)'; y.shadowBlur = 5; y.shadowOffsetY = 1.5; y.drawImage(c, 0, 0); y.shadowColor = 'transparent'; y.drawImage(shape(ink[0]), 0, 0);
    return o;
  }
  function print(c) {                                // 布になじませる
    const x = pen(c), s = x.getImageData(BOX[0], BOX[1], BW, BH).data, out = x.createImageData(BW, BH), o = out.data, { rgb, near, fold } = cloth;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), D = 8;
    for (let y = D; y < BH - D; y++) for (let X = D; X < BW - D; X++) {
      const i = y * BW + X, sx = clamp(X + clamp((fold[i + D] - fold[i - D]) * .2, -3.4, 3.4), 0, BW - 2), sy = clamp(y + clamp((fold[i + D * BW] - fold[i - D * BW]) * .2, -3.4, 3.4), 0, BH - 2);
      const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0; let r = 0, g = 0, b = 0, a = 0;
      for (let q = 0; q < 4; q++) { const k = ((y0 + (q >> 1)) * BW + x0 + (q & 1)) * 4, al = s[k + 3] * (q & 1 ? fx : 1 - fx) * (q >> 1 ? fy : 1 - fy); r += s[k] * al; g += s[k + 1] * al; b += s[k + 2] * al; a += al; }
      if (a < 1) continue;
      const lit = near[i] / 178, l = near[i] || 1, sh = .84 * clamp(Math.pow(lit, 1.9), .3, 1.35) / l / a, sheen = 15 * Math.pow(clamp(lit, 0, 1.4), 3), m = i * 4;
      o[m] = r * sh * rgb[m] + sheen; o[m + 1] = g * sh * rgb[m + 1] + sheen; o[m + 2] = b * sh * rgb[m + 2] + sheen * .92; o[m + 3] = a * .95;
    }
    x.clearRect(0, 0, W, H); x.putImageData(out, BOX[0], BOX[1]);
  }
  const load = src => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = src; });
  const prepare = async src => { if (!cloth) cloth = read(await load(src)); }; // 前もって布を読んでおく
  async function draw(el, { src, name, no, team }) {
    const ink = INK[team] || ['#1f2937', '#94a3b8'];
    try { await Promise.race([document.fonts.load("700 100px 'Oswald'", 'A1'), new Promise(r => setTimeout(r, 1200))]); } catch (e) { /* 端末の字で描く */ }
    const list = [name ? ['jn', layer('name', name, ink, 2)] : null, ['no', layer('no', String(no), ink, 3)]].filter(Boolean);
    try { await prepare(src); list.forEach(([, c]) => print(c)); } catch (e) { /* 写真を読めないときは、そのまま重ねる */ }
    if (!el.isConnected) return;
    el.querySelectorAll('canvas').forEach(c => c.remove()); list.forEach(([cls, c]) => { c.className = cls; el.appendChild(c); });
  }
  root.ScoutJersey = { draw, prepare };
})(window);
