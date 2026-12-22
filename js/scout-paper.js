// ドラフト候補ガチャのスポーツ紙『ドラ1タイムズ』の一面を canvas に描く。画面の号外と、シェアの画像の両方で使う。
// 写真は手元の素材（夜の球場・打者と投手の影）だけ。実在の選手の顔や球団のロゴは使わない
// draw(canvas, data, 'tall'〔1080×1350〕| 'wide'〔1200×675〕) は写真を読み込んでから描くので Promise を返す
(function (root) {
  'use strict';
  const JP = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic Medium", "YuGothic", "Meiryo", sans-serif';
  const MIN = '"Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "Noto Serif JP", "Noto Serif CJK JP", serif';
  const SRC = { stadium: 'images/gacha/jikai-bg.webp', batter: 'images/gacha/cutin-batter.webp', pitcher: 'images/gacha/cutin-pitcher.webp' };
  const cache = {};
  const load = k => cache[k] || (cache[k] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = SRC[k]; }));
  const preload = () => Promise.all(Object.keys(SRC).map(load));
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  // 毎回同じ紙の汚れになるように、決まった乱数を使う
  const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

  // ---- 文字 ----
  // 何重にもふち取りした見出し。layers は外側から [太さ, 色]。sx・sy で長体（縦に長い字）にする
  function outlined(c, text, x, y, size, fill, layers, o = {}) {
    c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); if (o.skew) c.transform(1, 0, o.skew, 1, 0, 0); c.scale(o.sx || 1, o.sy || 1);
    c.font = `900 ${size}px ${JP}`; c.textAlign = o.align || 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    layers.forEach(([w, col], i) => { if (!i && o.shadow) { c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 18; c.shadowOffsetY = 8; } c.lineWidth = w; c.strokeStyle = col; c.strokeText(text, 0, 0); c.shadowColor = 'transparent'; });
    c.fillStyle = fill; c.fillText(text, 0, 0); c.restore();
  }
  function fit(c, text, size, max, weight = 900) { c.font = `${weight} ${size}px ${JP}`; const w = c.measureText(text).width; return w > max ? size * max / w : size; }
  // 縦書き：1文字ずつ下へ。長音や括弧は回し、句読点は右上に寄せる
  const TURN = /[ー〜～\-－（）()「」『』【】…―–]/, HANG = /[、。，．]/, SMALL = /[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/;
  function column(c, chars, x, top, step, paint) {
    chars.forEach((ch, i) => {
      const y = top + step * i + step / 2; c.save(); c.translate(x, y); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (TURN.test(ch)) c.rotate(Math.PI / 2); else if (HANG.test(ch)) c.translate(step * 0.55, -step * 0.55); else if (SMALL.test(ch)) c.translate(step * 0.08, -step * 0.08);
      paint(ch); c.restore();
    });
  }
  // 記事：2けたまでの数字は横に並べて1文字分に、長い数字は1字ずつ、英字の言葉は横に倒す。欄に合わせて、入るいちばん大きい字にする
  function tokens(text) { return (String(text).replace(/([0-9]),([0-9])/g, '$1$2').match(/[A-Za-z]{2,}|[0-9]+|[^\s]/g) || []).flatMap(t => (/^[0-9]{3,}$/.test(t) ? [...t] : [t])).map(t => ({ t, n: /^[A-Za-z]{2,}$/.test(t) ? Math.ceil(t.length * 0.62) : 1 })); }
  function layout(list, per, cols) {
    const out = [[]]; let used = 0;
    for (const k of list) { if (used + k.n > per && !(HANG.test(k.t) && used <= per)) { if (out.length === cols) return null; out.push([]); used = 0; } out[out.length - 1].push(k); used += k.n; }
    return out;
  }
  function article(c, text, right, top, h, width, min, max) {
    const list = tokens(text); let size = max, cols = null;
    for (; size > min; size--) { cols = layout(list, Math.floor(h / (size * 1.08)), Math.floor(width / (size * 1.6))); if (cols) break; }
    if (!cols) cols = layout(list, Math.floor(h / (size * 1.08)), 99).slice(0, Math.floor(width / (size * 1.6)));
    const step = size * 1.08; c.fillStyle = '#1c1917';
    cols.forEach((col, k) => {
      let at = 0; const x = right - size * 1.6 * (k + 0.5);
      col.forEach(({ t, n }) => {
        if (n === 1 && t.length === 1) column(c, [t], x, top + step * at, step, ch => { c.font = `600 ${size}px ${MIN}`; c.fillText(ch, 0, 0); });
        else { c.save(); c.translate(x, top + step * (at + n / 2)); c.textAlign = 'center'; c.textBaseline = 'middle'; if (t.length > 2 || n > 1) c.rotate(Math.PI / 2); c.font = `600 ${size * 0.94}px ${MIN}`; c.fillText(t, 0, 0, n > 1 ? step * n : size * 1.05); c.restore(); }
        at += n;
      });
    });
  }

  // ---- 写真 ----
  function photo(c, img, d, x, y, w, h, wide) {
    const [stadium, man] = img; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = '#0b1220'; c.fillRect(x, y, w, h);
    if (stadium) { const s = Math.max(w / stadium.width, h / stadium.height) * (wide ? 1 : 1.12), sw = stadium.width * s, sh = stadium.height * s; c.filter = 'brightness(1.65) contrast(1.12) saturate(1.3)'; c.drawImage(stadium, x + (w - sw) / 2, y - sh * (wide ? 0.16 : 0.09), sw, sh); c.filter = 'none'; }
    const cx = x + w * (wide ? 0.46 : 0.5), cy = y + h * 0.46;
    // 球団の色の光を、うしろからうっすらと
    c.globalCompositeOperation = 'screen';
    let g = c.createRadialGradient(cx, cy, 10, cx, cy, h * 0.55); g.addColorStop(0, 'rgba(255,250,235,.7)'); g.addColorStop(0.2, rgba(d.color, 0.55)); g.addColorStop(0.6, rgba(d.color, 0.2)); g.addColorStop(1, rgba(d.color, 0)); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.globalCompositeOperation = 'source-over';
    if (man) {
      const mh = h * (wide ? (d.mode === 'pitcher' ? 0.96 : 0.9) : d.mode === 'pitcher' ? 0.84 : 0.74), mw = man.width * mh / man.height, mx = cx - mw * 0.5, my = y + h * (wide ? 0.05 : 0.1);
      c.save(); c.shadowColor = 'rgba(255,246,220,.95)'; c.shadowBlur = wide ? 13 : 18; for (let i = 0; i < 2; i++) c.drawImage(man, mx, my, mw, mh); c.restore();
      // 影の中に、照明の当たった明るみを少し入れて立体に見せる
      const t = document.createElement('canvas'); t.width = Math.ceil(mw); t.height = Math.ceil(mh); const q = t.getContext('2d'); q.drawImage(man, 0, 0, mw, mh); q.globalCompositeOperation = 'source-atop';
      let l = q.createLinearGradient(0, 0, mw, mh); l.addColorStop(0, rgba(d.color, 0.75)); l.addColorStop(0.35, 'rgba(30,41,59,.55)'); l.addColorStop(1, 'rgba(2,6,23,0)'); q.fillStyle = l; q.fillRect(0, 0, mw, mh);
      l = q.createLinearGradient(0, 0, 0, mh); l.addColorStop(0, 'rgba(255,255,255,.28)'); l.addColorStop(0.3, 'rgba(255,255,255,0)'); q.fillStyle = l; q.fillRect(0, 0, mw, mh); c.drawImage(t, mx, my);
    }
    // 土ぼこりと、下に行くほど暗く（見出しを読みやすく）
    const r = seeded(7); for (let i = 0; i < 26; i++) { const px = cx + (r() - 0.5) * w * 0.9, py = y + h * (0.8 + r() * 0.16), pr = h * (0.05 + r() * 0.1); g = c.createRadialGradient(px, py, 2, px, py, pr); g.addColorStop(0, 'rgba(214,186,148,.2)'); g.addColorStop(1, 'rgba(214,186,148,0)'); c.fillStyle = g; c.fillRect(px - pr, py - pr, pr * 2, pr * 2); }
    g = c.createLinearGradient(0, y + h * 0.55, 0, y + h); g.addColorStop(0, 'rgba(2,6,23,0)'); g.addColorStop(1, 'rgba(2,6,23,.86)'); c.fillStyle = g; c.fillRect(x, y, w, h);
    // 印刷の網点
    c.globalAlpha = 0.1; c.fillStyle = '#000'; for (let py = y; py < y + h; py += 5) for (let px = x + ((py - y) / 5 % 2) * 2.5; px < x + w; px += 5) c.fillRect(px, py, 1.5, 1.5);
    c.restore();
  }
  // 紙のざらつき・折り目・ふちの日焼け
  function paper(c, W, H, wide) {
    const r = seeded(41); c.save(); c.globalCompositeOperation = 'multiply';
    for (let i = 0; i < 9000; i++) { const v = 170 + r() * 80; c.fillStyle = `rgba(${v},${v - 8},${v - 24},.22)`; c.fillRect(r() * W, r() * H, 1 + r() * 2.2, 1 + r()); }
    const fold = (x0, y0, x1, y1) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(120,100,70,0)'); g.addColorStop(0.47, 'rgba(120,100,70,.05)'); g.addColorStop(0.5, 'rgba(70,55,35,.34)'); g.addColorStop(0.53, 'rgba(120,100,70,.05)'); g.addColorStop(1, 'rgba(120,100,70,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); };
    if (wide) fold(W * 0.5 - 90, 0, W * 0.5 + 90, 0); else fold(0, H * 0.5 - 90, 0, H * 0.5 + 90);
    const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.72); g.addColorStop(0, 'rgba(160,130,80,0)'); g.addColorStop(1, 'rgba(160,130,80,.3)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.restore();
    c.save(); c.globalCompositeOperation = 'screen'; const s = c.createLinearGradient(0, 0, W, H); s.addColorStop(0, 'rgba(255,255,255,.13)'); s.addColorStop(0.4, 'rgba(255,255,255,0)'); c.fillStyle = s; c.fillRect(0, 0, W, H); c.restore();
  }
  // 題字（赤地に白の縦書き）
  function masthead(c, x, y, w, h) {
    c.fillStyle = '#c8102e'; c.fillRect(x, y, w, h); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(x + 7, y + 7, w - 14, h - 14);
    const t = [...'ドラ1タイムズ'], step = (h - 34) / t.length, size = Math.min(step * 0.98, w * 0.78);
    column(c, t, x + w / 2, y + 17, step, ch => { c.font = `900 ${size}px ${JP}`; c.lineJoin = 'round'; c.lineWidth = size * 0.16; c.strokeStyle = '#111'; c.strokeText(ch, 3, 4); c.fillStyle = '#fff'; c.fillText(ch, 0, 0); });
  }
  // 能力のデータ欄
  function table(c, d, x, y, w, h) {
    c.fillStyle = '#111827'; c.fillRect(x, y, w, h * 0.17); c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `900 ${h * 0.1}px ${JP}`; c.fillText(d.tableTitle, x + 10, y + h * 0.09, w - 20);
    const n = d.parts.length, rh = (h * 0.83) / n; c.strokeStyle = '#78716c'; c.lineWidth = 1.5;
    d.parts.forEach((p, i) => { const yy = y + h * 0.17 + rh * i; c.fillStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.35)'; c.fillRect(x, yy, w, rh); c.fillStyle = '#1c1917'; c.textAlign = 'left'; c.font = `900 ${rh * 0.56}px ${JP}`; c.fillText(p.label, x + 10, yy + rh / 2, w * 0.36); c.font = `700 ${rh * 0.4}px ${JP}`; c.fillStyle = '#57534e'; c.fillText(p.name, x + w * 0.37, yy + rh / 2, w * (p.value.length > 3 ? 0.33 : 0.42)); c.textAlign = 'right'; c.font = `900 ${rh * (p.value.length > 3 ? 0.62 : 0.74)}px ${JP}`; c.fillStyle = p.hot ? '#c8102e' : '#1c1917'; c.fillText(p.value, x + w - 10, yy + rh / 2, w * 0.27); });
    c.strokeRect(x, y, w, h);
  }

  const YELLOW = '#ffe800';
  function tall(c, d, img) {
    const W = 1080, H = 1350, M = 26; c.fillStyle = '#efe8d8'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#1c1917'; c.textBaseline = 'middle'; c.font = `800 21px ${JP}`; c.textAlign = 'left'; c.fillText(d.top, M, 32, 620); c.textAlign = 'right'; c.fillText('AIドラフト｜ドラフト候補ガチャ', W - M, 32, 400); c.fillRect(M, 50, W - M * 2, 4); c.fillRect(M, 57, W - M * 2, 1.5);
    const py = 66, ph = 930; photo(c, img, d, M, py, W - M * 2, ph, false);
    masthead(c, W - M - 138, py, 138, 560);
    c.fillStyle = YELLOW; c.fillRect(W - M - 138, py + 566, 138, 62); c.fillStyle = '#c8102e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 46px ${JP}`; c.fillText('号外', W - M - 69, py + 599);
    // 名前は縦に大きく
    const nm = [...d.name.replace(/[\s　]+/g, '')], step = Math.min(184, 512 / nm.length), size = Math.min(180, step * 0.99);
    column(c, nm, M + 26 + size / 2, py + 124, step, ch => { c.font = `900 ${size}px ${JP}`; c.lineJoin = 'round'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 20; c.lineWidth = size * 0.24; c.strokeStyle = '#fff'; c.strokeText(ch, 0, 0); c.shadowColor = 'transparent'; c.lineWidth = size * 0.13; c.strokeStyle = '#c8102e'; c.strokeText(ch, 0, 0); c.fillStyle = '#fff'; c.fillText(ch, 0, 0); });
    // 帯の見出し
    c.save(); c.translate(M - 6, py + 72); c.rotate(-0.045); const ks = fit(c, d.kicker, 50, 760); c.font = `900 ${ks}px ${JP}`; const kw = c.measureText(d.kicker).width + 60; c.fillStyle = '#111'; c.fillRect(0, -40, kw, 82); c.fillStyle = '#c8102e'; c.fillRect(0, -40, kw, 74); c.fillStyle = YELLOW; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `900 ${ks}px ${JP}`; c.fillText(d.kicker, 26, -2); c.restore();
    // いちばん大きい見出し
    const ms = fit(c, d.main, 222, 990 / 0.86); outlined(c, d.main, W / 2, py + ph - 72 - ms * 0.13, ms, YELLOW, [[ms * 0.3, '#fff'], [ms * 0.2, '#111']], { align: 'center', sx: 0.86, sy: 1.16, skew: -0.09, shadow: true });
    const ss = fit(c, d.sub, 44, 960); c.fillStyle = 'rgba(200,16,46,.96)'; c.fillRect(M, py + ph - 58, W - M * 2, 58); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${ss}px ${JP}`; c.fillText(d.sub, W / 2, py + ph - 28);
    // 記事（縦書き）とデータ
    const ay = py + ph + 20, ah = H - ay - 24; table(c, d, M, ay, 410, ah);
    c.fillStyle = '#111'; c.fillRect(M + 428, ay, 2, ah); const lead = [...d.lead], ls = Math.min(46, (ah - 6) / lead.length); column(c, lead, W - M - 30, ay + 4, ls, ch => { c.font = `900 ${ls * 0.96}px ${JP}`; c.fillStyle = '#c8102e'; c.fillText(ch, 0, 0); });
    article(c, d.body, W - M - 66, ay + 2, ah - 6, 530, 18, 31);
    paper(c, W, H, false);
  }
  function wide(c, d, img) {
    const W = 1200, H = 675, M = 16; c.fillStyle = '#efe8d8'; c.fillRect(0, 0, W, H);
    const px = M, py = M, pw = 806, ph = H - M * 2; photo(c, img, d, px, py, pw, ph, true);
    const nm = [...d.name.replace(/[\s　]+/g, '')], step = Math.min(118, 344 / nm.length), size = Math.min(114, step * 0.99);
    column(c, nm, px + 20 + size / 2, py + 76, step, ch => { c.font = `900 ${size}px ${JP}`; c.lineJoin = 'round'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 14; c.lineWidth = size * 0.24; c.strokeStyle = '#fff'; c.strokeText(ch, 0, 0); c.shadowColor = 'transparent'; c.lineWidth = size * 0.13; c.strokeStyle = '#c8102e'; c.strokeText(ch, 0, 0); c.fillStyle = '#fff'; c.fillText(ch, 0, 0); });
    c.save(); c.translate(px - 4, py + 44); c.rotate(-0.035); const ks = fit(c, d.kicker, 34, 520); c.font = `900 ${ks}px ${JP}`; const kw = c.measureText(d.kicker).width + 44; c.fillStyle = '#111'; c.fillRect(0, -28, kw, 58); c.fillStyle = '#c8102e'; c.fillRect(0, -28, kw, 52); c.fillStyle = YELLOW; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `900 ${ks}px ${JP}`; c.fillText(d.kicker, 20, -1); c.restore();
    const ms = fit(c, d.main, 158, 770 / 0.86); outlined(c, d.main, px + pw / 2, py + ph - 50 - ms * 0.13, ms, YELLOW, [[ms * 0.3, '#fff'], [ms * 0.2, '#111']], { align: 'center', sx: 0.86, sy: 1.14, skew: -0.09, shadow: true });
    const ss = fit(c, d.sub, 30, 760); c.fillStyle = 'rgba(200,16,46,.96)'; c.fillRect(px, py + ph - 40, pw, 40); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${ss}px ${JP}`; c.fillText(d.sub, px + pw / 2, py + ph - 19);
    const rx = px + pw + 12, rw = W - M - rx; masthead(c, W - M - 84, py, 84, 356);
    c.fillStyle = YELLOW; c.fillRect(W - M - 84, py + 360, 84, 38); c.fillStyle = '#c8102e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 28px ${JP}`; c.fillText('号外', W - M - 42, py + 380);
    const lead = [...d.lead], ls = Math.min(34, 390 / lead.length); column(c, lead, W - M - 110, py + 4, ls, ch => { c.font = `900 ${ls * 0.96}px ${JP}`; c.fillStyle = '#c8102e'; c.fillText(ch, 0, 0); });
    article(c, d.body, W - M - 132, py + 2, 394, rw - 134, 13, 24);
    table(c, d, rx, py + 410, rw, 196); c.fillStyle = '#1c1917'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.font = `800 15px ${JP}`; c.fillText('AIドラフト｜ドラフト候補ガチャ　dreamteam9.com', W - M, H - M - 12, rw);
    paper(c, W, H, true);
  }
  async function draw(canvas, data, format) {
    const img = await Promise.all([load('stadium'), load(data.mode === 'pitcher' ? 'pitcher' : 'batter')]), w = format === 'wide';
    canvas.width = w ? 1200 : 1080; canvas.height = w ? 675 : 1350; (w ? wide : tall)(canvas.getContext('2d'), data, img);
  }
  root.ScoutPaper = { draw, preload };
})(window);
