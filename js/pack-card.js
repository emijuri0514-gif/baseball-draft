// 高校野球パック：カードと、パックの包みの絵（canvas）。絵の写真は ART の表から選ぶ（画像を差し替えるときは、この表だけ直す）
// ・段（rar）は、いま見せる段で描く。確定の段は、昇格の演出が終わるまで、この絵にも画面にも出さない
(function (root) {
  'use strict';
  const W = 630, H = 880, C = root.PackCore, SANS = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic Medium","YuGothic","Meiryo",sans-serif', SERIF = '"Hiragino Mincho ProN","Noto Serif JP","Noto Serif CJK JP","Yu Mincho","YuMincho",serif';
  // [画像, 横の中心（0〜1）, 縦の中心, 拡大]。カードは学校の写真を大きく出し、写真のない学校だけ、この表の絵にする
  const A = (n, x, y, z) => [`images/pack/art/${n}.webp`, x, y, z];
  const ART = {
    area: [A('a0', .5, .4, 1), A('a1', .5, .4, 1), A('a2', .5, .4, 1), A('a3', .5, .4, 1), A('a4', .5, .4, 1), A('a5', .5, .4, 1), A('a6', .5, .4, 1), A('a7', .5, .4, 1)], // PackCore の AREA の順（北海道〜九州・沖縄）
    n: [A('n-ground', .5, .4, 1)], r: [A('r-stand', .5, .4, 1), A('r-knock', .5, .4, 1)],
    sr: [A('sr-runner', .5, .3, 1), A('sr-catcher', .5, .345, 1), A('sr-infield', .5, .4, 1), A('sr-circle', .5, .37, 1)],
    ssr: [A('ur-win', .5, .38, 1), A('ur-fire', .5, .4, 1)], ur: [A('ur-pitcher', .5, .33, 1), A('ur-batter', .5, .35, 1)],
    old: [A('old-school', .5, .4, 1), A('old-desk', .5, .4, 1)], oldsr: [A('old-desk', .5, .4, 1), A('old-school', .5, .4, 1)], oldssr: [A('old-school', .5, .4, 1)], oldur: [A('old-pitcher', .5, .29, 1)]
  };
  // 地方ごとの色 [濃い, 薄い]
  const HUE = [['#3f8fbe', '#bfe0ef'], ['#4d9a4a', '#cfe8bd'], ['#c8453c', '#f5c9b8'], ['#4b69b8', '#c8d3f1'], ['#d08222', '#f8ddaa'], ['#8a4aa8', '#e2c8ec'], ['#1f9287', '#bce5dc'], ['#c43f78', '#f6c6d8']];
  // 学校の写真（Wikimedia Commons）の許諾。詳しいデータの ph：[写真の番号, 撮影者, 許諾の番号, ファイル名]
  const LIC = [['パブリックドメイン', ''], ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/deed.ja'], ...['2.0', '2.1 JP', '2.5', '3.0', '4.0'].map(v => [`CC BY ${v}`, `https://creativecommons.org/licenses/by/${v.replace(' JP', '/jp')}/${v.includes('JP') ? '' : 'deed.ja'}`]), ...['2.0', '2.1 JP', '2.5', '3.0', '4.0'].map(v => [`CC BY-SA ${v}`, `https://creativecommons.org/licenses/by-sa/${v.replace(' JP', '/jp')}/${v.includes('JP') ? '' : 'deed.ja'}`]), ['自由利用', '']];
  const photo = p => `images/pack/school/${p[0]}.webp`, imgs = {}, load = u => imgs[u] || (imgs[u] = new Promise(o => { const i = new Image(); i.onload = () => o(i); i.onerror = () => o(null); i.src = u; }));
  const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };
  const artOf = (c, rar) => { const h = hash(c.id), up = ['sr', 'ssr', 'ur'][rar - 3], L = c.st ? ART[up ? 'old' + up : 'old'] : up ? ART[up] : h % 4 ? [ART.area[C.AREA[c.p]]] : rar === 2 ? ART.r : ART.n; return L[(h >>> 3) % L.length]; };
  const pre = (c, d) => { if (d && d.ph) load(photo(d.ph)); else for (const r of new Set([c.display, c.final])) load(artOf(c, r)[0]); }; // めくる前に、使う絵を読んでおく
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const grad = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => q.addColorStop(L.length > 1 ? i / (L.length - 1) : 0, c)); return q; };
  function cover(g, im, x, y, w, h, cx = .5, cy = .5, z = 1) { if (!im) { g.fillStyle = '#8fb6c9'; g.fillRect(x, y, w, h); return; } const s = Math.max(w / im.width, h / im.height) * z, sw = w / s, sh = h / s, sx = Math.max(0, Math.min(im.width - sw, im.width * cx - sw / 2)), sy = Math.max(0, Math.min(im.height - sh, im.height * cy - sh / 2)); g.drawImage(im, sx, sy, sw, sh, x, y, w, h); }
  // 幅に入る大きさで書く
  function text(g, s, x, y, o) { let z = o.size; const f = () => { g.font = `${o.w || 900} ${z}px ${o.f || SANS}`; }; f(); while (z > (o.min || 14) && g.measureText(s).width > o.max) { z -= 1; f(); } g.textAlign = o.a || 'left'; g.textBaseline = 'alphabetic'; if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.lw || 8; g.strokeStyle = o.stroke; g.strokeText(s, x, y, o.max); } g.fillStyle = o.c || '#17181c'; g.fillText(s, x, y, o.max); return z; }
  // 数字と「年」「回」や、英字の名前は、行の途中で切らない
  function wrap(g, s, max) { const L = []; let l = ''; for (const c of s.match(/[A-Za-z0-9０-９.,~_－-]+[年月日回校点人県]?|[\s\S]/g) || []) { if (g.measureText(l + c).width > max && l) { if (/^[、。）」]$/.test(c)) { L.push(l + c); l = ''; continue; } L.push(l); l = c; } else l += c; } if (l) L.push(l); return L; }
  // 寸評を2行に分ける。2行の長さをそろえながら、句読点や助詞の後で切る（熟語・カタカナ・数字の途中では切らない）
  function two(g, s, max) {
    if (g.measureText(s).width <= max) return [s]; const T = s.match(/[A-Za-z0-9０-９.,~_－-]+[年月日回校点人県]?|[ァ-ヶー]+|[\s\S]/g) || []; let best = null, l = '';
    for (let i = 0; i < T.length - 1; i++) { l += T[i]; const r = T.slice(i + 1).join(''), a = g.measureText(l).width, b = g.measureText(r).width, e = l.slice(-1), n = r[0]; if (a > max || b > max || /[、。）」・ょゃゅっ]/.test(n) || /[（「]/.test(e)) continue; const v = Math.abs(a - b) + (/[、。]/.test(e) ? -170 : /[はがをにでとのもへ・]/.test(e) ? -70 : 0) + (/[一-龥々]/.test(e) && /[一-龥々]/.test(n) ? 150 : /[ぁ-ん]/.test(n) ? 90 : 0); if (!best || v < best.v) best = { v, L: [l, r] }; }
    return best ? best.L : null;
  }
  // 県の形
  const NAMES = '北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知 三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄'.split(' '), PATH = {};
  function pref(p) { if (PATH[p]) return PATH[p]; const d = root.CareerMap && root.CareerMap.P[NAMES[p]]; if (!d) return null; const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d); v.setAttribute('style', 'position:absolute;width:0;height:0'); v.appendChild(e); document.body.appendChild(v);
    // 遠い離島まで入れると本土が小さくなる。いちばん大きい島と、入れても本土が6割より小さくならない近くの島だけを描く（小さい島は描かない。沖縄は本島だけになる）
    const L = d.split('M').slice(1).map(s => { e.setAttribute('d', 'M' + s); const b = e.getBBox(); return { s: 'M' + s, a: b.width * b.height, b }; }).sort((x, y) => y.a - x.a), M = L[0], far = x => Math.hypot(x.b.x + x.b.width / 2 - M.b.x - M.b.width / 2, x.b.y + x.b.height / 2 - M.b.y - M.b.height / 2), main = Math.max(M.b.width, M.b.height), box = [M.b.x, M.b.y, M.b.x + M.b.width, M.b.y + M.b.height]; let q = M.s;
    L.slice(1).filter(x => x.a >= M.a * .06).sort((x, y) => far(x) - far(y)).forEach(x => { const n = [Math.min(box[0], x.b.x), Math.min(box[1], x.b.y), Math.max(box[2], x.b.x + x.b.width), Math.max(box[3], x.b.y + x.b.height)]; if (main / Math.max(n[2] - n[0], n[3] - n[1]) < .6) return; n.forEach((v, i) => { box[i] = v; }); q += x.s; });
    e.setAttribute('d', q); const b = e.getBBox(); v.remove(); return PATH[p] = { p: new Path2D(q), b }; }
  function drawPref(g, p, x, y, size, fill, stroke, lw = 3) { const q = pref(p); if (!q) return; const s = size / Math.max(q.b.width, q.b.height); g.save(); g.translate(x - q.b.width * s / 2, y - q.b.height * s / 2); g.scale(s, s); g.translate(-q.b.x, -q.b.y); if (stroke) { g.lineJoin = 'round'; g.lineWidth = lw / s; g.strokeStyle = stroke; g.stroke(q.p); } if (fill) { g.fillStyle = fill; g.fill(q.p); } g.restore(); }
  // 銀・金・虹の縁
  function foil(g, x, y, w, h, rar, old) {
    const L = old ? (rar >= 5 ? ['#0c0b0d', '#3a3036', '#0f0d10', '#54462c', '#141114', '#38343f', '#0c0b0d'] : rar === 4 ? ['#24102e', '#7a4a94', '#2c1538', '#c79b46', '#361a45', '#6d3f86', '#1f0e28'] : rar >= 2 ? ['#191512', '#5d4b25', '#1d1813', '#7a6332', '#191512'] : ['#b89b66', '#ead9b0', '#a8874f', '#e3cd9b', '#98783f'])
      : [['#d3cec2', '#e9e5db', '#cbc5b7'], ['#b9bec6', '#f4f6f8', '#a9aeb8', '#eef0f3', '#b3b8c1'], ['#a7b0bd', '#fbfcfd', '#94a0b0', '#f6f8fb', '#8e9aab', '#eef2f6'], ['#c89b3d', '#fff1bf', '#b98524', '#ffeeb2', '#a87418', '#f6dc92'], ['#4b2272', '#c79bf0', '#6a3298', '#ffe7a8', '#7b3fb5', '#e3c8ff', '#8a5a10', '#5a2a88'], ['#c9ccd4', '#ffd9e6', '#cfe8ff', '#fdf6c9', '#d5f5de', '#e4d4ff', '#c4c9d3', '#ffffff', '#b8bec9']][rar];
    g.fillStyle = grad(g, x, y, x + w, y + h, L); g.fillRect(x, y, w, h);
    if (rar >= 3 || old && rar >= 2) { g.save(); g.globalAlpha = old ? .18 : .34; for (let i = -h; i < w; i += 34) { g.fillStyle = i % 68 ? '#fff' : old ? '#d6b45e' : 'rgba(120,140,200,.5)'; g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + 10, y); g.lineTo(x + i + 10 + h, y + h); g.lineTo(x + i + h, y + h); g.fill(); } g.restore(); }
  }
  // 手前に出る光の帯（上位のカードだけ）
  function swoosh(g, a, b, c, w, L) { // a→c へ、b でふくらむ曲線。真ん中が太く、両端がとがる
    const P = t => [(1 - t) * (1 - t) * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0], (1 - t) * (1 - t) * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1]], up = [], dn = []; for (let i = 0; i <= 24; i++) { const t = i / 24, p = P(t), q = P(Math.min(1, t + .01)), o = P(Math.max(0, t - .01)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, k = Math.pow(Math.sin(Math.PI * Math.pow(t, .75)), 1.3) * w; up.push([p[0] - dy / l * k, p[1] + dx / l * k]); dn.push([p[0] + dy / l * k * .35, p[1] - dx / l * k * .35]); }
    g.beginPath(); up.concat(dn.reverse()).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fillStyle = grad(g, a[0], a[1], c[0], c[1], L); g.fill();
  }
  function ribbons(g, old, seed) {
    const L = old ? [['#fff3cf', '#c99a3a', '#6d4c14'], ['#f7e2a6', '#a67a26', '#3d2a0b'], ['#e8c768', '#8a641c', '#2a1c07']] : [['#ffe9b0', '#ff7a1a', '#d02a12'], ['#8fc6ff', '#2a62d8', '#16307e'], ['#fff', '#ffcf3d', '#f08a12']], r = C.rng(seed);
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 7; const S = [[-40, 330, 60, 60, 330, 26, 24], [W + 40, 150, W - 40, 420, W - 330, 500, 26], [-30, 470, 150, 560, 360, 470, 15], [W + 30, 330, W - 130, 230, W - 210, 60, 13], [-30, 130, 90, 190, 150, 420, 11], [W + 30, 520, W - 170, 470, W - 300, 380, 10]];
    S.forEach((q, i) => { const j = () => (r() - .5) * 60; swoosh(g, [q[0], q[1] + j()], [q[2] + j(), q[3] + j()], [q[4] + j(), q[5] + j()], q[6] * (.8 + r() * .5), L[(i + seed) % 3]); }); g.shadowBlur = 0;
    for (let i = 0; i < 34; i++) { const x = r() * W, y = 60 + r() * 440, l = 5 + r() * 24, a = -.75 + r() * .4; if (Math.abs(x - W / 2) < 120 && y > 120 && y < 380) continue; g.strokeStyle = old ? '#f8e6b2' : i % 3 ? '#fff' : '#ffd98a'; g.lineWidth = .8 + r() * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.restore();
  }
  function ball(g, x, y, r, tilt = .5) {
    const q = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); q.addColorStop(0, '#fff'); q.addColorStop(.6, '#f1ede2'); q.addColorStop(1, '#a9a08d'); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = q; g.fill(); g.clip(); g.translate(x, y); g.rotate(tilt); g.strokeStyle = '#c2352b'; g.lineWidth = r * .045;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * r * 1.28, 0, r * .95, 0, 7); g.stroke(); for (let a = -1; a <= 1; a += .16) { const an = s < 0 ? a * .9 : Math.PI + a * .9, cx = s * r * 1.28 + Math.cos(an) * r * .95, cy = Math.sin(an) * r * .95; g.beginPath(); g.moveTo(cx - r * .075, cy - r * .05 * s * (a < 0 ? 1 : 1)); g.lineTo(cx + r * .075, cy + r * .05); g.stroke(); } } g.restore();
  }
  const KIND = c => (c.st ? { recessed: '休部', closed: '閉校', renamed: '旧校名' }[c.st] : c.joint ? '連合' : c.champ ? '優勝校' : c.kos >= 30 ? '常連' : c.kos ? '出場校' : '未出場');
  const OBC = ['', '#2f6fcf', '#2f6fcf', '#1f8f55', '#d0392a', '#c07f0c', '']; // OBの区分の札の色。めくる時のカットインと同じ並び（青・緑・赤・金・虹）
  // カードの表。o：{ rar（見せる段）, d（詳細）, com（県のひと言） }
  async function face(cv, c, o) {
    const rar = o.rar, old = !!c.st, d = o.d || {}, big = rar >= 3, P = d.ph, im0 = P && await load(photo(P)), A = im0 ? ['', .5, .5, 1] : artOf(c, rar), im = im0 || await load(A[0]), hue = old ? (rar >= 2 ? ['#1b1714', '#4a3d27'] : ['#6d5636', '#e6d4ae']) : HUE[C.AREA[c.p]], dark = old && rar >= 2, ink = dark ? '#f6e9c9' : '#17181c';
    cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.save(); rr(g, 0, 0, W, H, 34); g.clip(); foil(g, 0, 0, W, H, rar, old);
    const m = 22, bw = W - m * 2; g.save(); rr(g, m, m, bw, H - m * 2, 18); g.clip();
    // 下地：県の形を、うすく大きく
    g.fillStyle = dark ? grad(g, 0, 480, W, H, ['#241d16', '#0f0d0c']) : grad(g, 0, 440, W, H, [hue[1], '#fffdf6', hue[1]]); g.fillRect(m, m, bw, H); g.save(); g.globalAlpha = dark ? .16 : .2; drawPref(g, c.p, W * .72, 660, 330, hue[dark ? 1 : 0]); g.restore();
    // 絵
    const ah = big ? 484 : 440, ay = big ? m : 92; g.save(); if (!big) { rr(g, 40, ay, W - 80, ah - 92 + 28, 8); g.clip(); } const tone = rar >= 2 ? 'sepia(.75) contrast(1.12) brightness(.78)' : 'sepia(.85) brightness(1.02)'; if (old && im === im0) g.filter = tone; cover(g, im, big ? m : 40, ay, big ? bw : W - 80, big ? ah : ah - 64, A[1], A[2], A[3]); g.filter = 'none';
    if (big) { g.fillStyle = grad(g, 0, ay, 0, ay + 120, [dark || old ? 'rgba(12,9,6,.78)' : 'rgba(10,16,34,.72)', 'rgba(0,0,0,0)']); g.fillRect(m, ay, bw, 120); const q = g.createLinearGradient(0, ah - 130, 0, ah + m); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, dark ? '#1c1611' : old ? '#e6d4ae' : hue[1]); g.fillStyle = q; g.fillRect(m, ah - 130, bw, 160); } g.restore();
    if (!big) { g.lineWidth = 4; g.strokeStyle = dark ? '#a9873e' : rar ? '#8b94a3' : '#a59f8e'; rr(g, 40, ay, W - 80, ah - 64, 8); g.stroke(); }
    // 県の印
    g.restore(); if (rar >= 4) ribbons(g, old, hash(c.id)); g.save(); const ex = big ? 98 : 92, ey = big ? 446 : 424; g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 10; drawPref(g, c.p, ex, ey, big ? 104 : 88, old ? '#c79b46' : hue[0], dark ? '#1b1510' : '#fff', 11); g.restore(); drawPref(g, c.p, ex, ey, big ? 104 : 88, old ? '#c79b46' : hue[0]);
    g.restore();
    // 上の段：区分・校名・出場数
    const lt = big ? '#fff' : ink, kd = KIND(c), num = String(c.kos), out = big ? (old ? '#1b1308' : '#14204a') : dark ? '#120d08' : '#fff';
    rr(g, 36, 40, 74, 34, 17); g.fillStyle = big ? 'rgba(255,255,255,.94)' : dark ? '#e8d3a0' : '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); text(g, kd, 73, 64, { size: 20, max: 66, a: 'center', c: '#26231c' });
    g.font = `900 52px ${SANS}`; const nw = g.measureText(num).width; text(g, num, W - 70, 78, { size: 52, max: 120, a: 'right', c: c.kos ? (big ? '#ffd24a' : '#c5301f') : big ? '#fff' : '#77715f', stroke: out, lw: 9 }); text(g, '回', W - 40, 76, { size: 24, max: 40, a: 'right', c: lt, stroke: out, lw: 6 }); text(g, '甲子園', W - 78 - nw, 75, { size: 19, max: 80, a: 'right', c: lt, stroke: out, lw: 5 });
    text(g, c.n, 122, 78, { size: 47, min: 20, max: W - 122 - 160 - nw, c: big ? '#fff' : ink, stroke: out, lw: 9 });
    // 県名と、夏・春
    const by = big ? 472 : 452; rr(g, 158, by, W - 158 - 34, 38, 6); g.fillStyle = dark ? '#8c6f33' : hue[0]; g.fill(); text(g, o.pref || NAMES[c.p], 174, by + 28, { size: 23, max: 110, c: '#fff' });
    text(g, c.kos ? `夏 ${d.s || 0}回　春 ${d.h || 0}回${c.st === 'renamed' && c.yr ? `（${c.yr}）` : ''}` : c.joint ? '部員を合わせて、1つのチームで出場' : '甲子園出場をめざす', W - 50, by + 27, { size: 21, min: 13, max: 310, a: 'right', c: '#fff', w: 700 });
    // OB（技のように並べる）。左の札が区分、右がその区分の点（1人ずつ決まった点）
    let y = by + 46; const hid = !!o.hide && (d.ob || []).length, seen = hid ? o.seen || 0 : 9, obs = hid && !seen ? [] : d.ob || [], yb = H - 150; let ys = yb;
    if (c.title && rar === c.final && !hid) { const tw = 262; g.fillStyle = grad(g, W - tw - 34, 0, W - 34, 0, old ? ['#5b4315', '#d8b659', '#5b4315'] : ['#c8311f', '#e8782a', '#f0b12a']); const ty = by - 44; g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 8; g.beginPath(); g.moveTo(W - tw - 18, ty); g.lineTo(W - 34, ty); g.lineTo(W - 34, ty + 38); g.lineTo(W - tw - 40, ty + 38); g.fill(); g.restore(); text(g, c.title, W - 48, ty + 28, { size: 23, max: tw - 26, a: 'right', c: '#fff' }); }
    // 寸評。プロに進んだOBがいる学校は、OBの下に2行まで
    const has = (d.ob || []).length > 0, say = c.joint ? '' : o.say || c.note || '';
    if (has && say) { let z = 27, L; for (; z >= 20; z--) { g.font = `700 ${z}px ${SANS}`; L = two(g, say, W - 118); if (L) break; } if (!L) { z = 20; g.font = `700 ${z}px ${SANS}`; L = wrap(g, say, W - 118).slice(0, 3); } const lh = Math.round(z * 1.3), bh = lh * L.length + 14; ys = yb - bh; rr(g, 38, ys, W - 76, bh, 9); g.fillStyle = dark ? 'rgba(255,240,205,.13)' : 'rgba(255,255,255,.8)'; g.fill(); rr(g, 38, ys, 7, bh, 3.5); g.fillStyle = dark ? '#caa24a' : hue[0]; g.fill(); L.forEach((l, i) => text(g, l, 58, ys + 7 + lh * i + lh * .5 + z * .36, { size: z, max: W - 112, w: 700, c: ink })); ys -= 5; }
    const cnt = Math.max(1, Math.min(3, obs.length)), row = Math.min(76, (ys - y) / cnt), slim = row < 56;
    if (hid && !seen) { const ym = (y + ys) / 2; text(g, `プロに進んだOBが、${(c.st ? d.m : d.n) || d.ob.length}人`, W / 2, ym - 2, { size: 32, max: W - 110, a: 'center', c: ink }); text(g, '記録を調べています…', W / 2, ym + 36, { size: 23, max: W - 110, a: 'center', w: 600, c: dark ? '#d8c594' : '#6a6558' }); }
    obs.slice(0, 3).forEach((p, i, A3) => {
      if (i < A3.length - seen) return;
      const cy = y + row * i + row * .5, bw2 = slim ? 78 : 88, bh2 = slim ? 26 : 32, vt = `+${C.obPt(p)}`, sub = dark ? '#d8c594' : '#4c4a43';
      rr(g, 42, cy - bh2 / 2, bw2, bh2, 7); g.fillStyle = OBC[p[2]] || grad(g, 42, 0, 42 + bw2, 0, ['#d0392a', '#d98a12', '#1f8f55', '#2f6fcf', '#7b3fb5']); g.fill(); g.lineWidth = 2; g.strokeStyle = dark ? 'rgba(0,0,0,.6)' : '#fff'; g.stroke(); text(g, C.obName(p), 42 + bw2 / 2, cy + (slim ? 6 : 7), { size: slim ? 17 : 19, min: 12, max: bw2 - 8, a: 'center', c: '#fff' });
      if (slim) { // 3人のときは、名前と実績を1行に並べる
        text(g, vt, W - 44, cy + 11, { size: 31, max: 84, a: 'right', c: ink }); const vw = g.measureText(vt).width; text(g, p[0], 130, cy + 10, { size: 29, min: 17, max: 150, c: ink }); const nx = 130 + Math.min(150, g.measureText(p[0]).width) + 14; text(g, p[3], nx, cy + 8, { size: 20, min: 13, max: W - 44 - vw - 12 - nx, w: 600, c: sub });
      } else { text(g, p[0], 142, cy + 1, { size: 31, min: 20, max: 320, c: ink }); text(g, p[3], 142, cy + 25, { size: 20, min: 14, max: 356, w: 600, c: sub }); text(g, vt, W - 44, cy + 13, { size: 37, max: 100, a: 'right', c: ink }); }
      if (i) { g.strokeStyle = dark ? 'rgba(230,200,130,.35)' : 'rgba(60,50,30,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(44, y + row * i); g.lineTo(W - 44, y + row * i); g.stroke(); }
    });
    if (!obs.length && !hid) { const t = c.joint ? c.joint.join('・') : c.st === 'renamed' ? `いまの${c.nn}。この名前で甲子園に出たのは、${c.yr}` : c.st === 'closed' ? `${d.f || c.n}${c.end ? `。${c.end}年に閉校` : '。いまはない学校'}` : o.say || o.com || ''; let z = 27, L; for (; z >= 22; z--) { g.font = `700 ${z}px ${SANS}`; L = two(g, t, W - 118); if (L) break; } if (!L) { z = 22; g.font = `700 22px ${SANS}`; L = wrap(g, t, W - 118).slice(0, 3); } const lh = Math.round(z * 1.34), bh = lh * L.length + 16; y += 6; rr(g, 38, y, W - 76, bh, 9); g.fillStyle = dark ? 'rgba(255,240,205,.13)' : 'rgba(255,255,255,.8)'; g.fill(); rr(g, 38, y, 7, bh, 3.5); g.fillStyle = dark ? '#caa24a' : hue[0]; g.fill(); L.forEach((l, i) => text(g, l, 58, y + 8 + lh * i + lh * .5 + z * .36, { size: z, max: W - 112, w: 700, c: ink }));
      // 2つ目の文（復刻は寸評、いまの学校はもう1つの寸評）。入る分だけ
      const sub2 = c.joint ? '2025年夏の地方大会に出場した連合チーム' : c.st ? c.note || o.say || '' : o.say2 || '', y2 = y + bh + 26; g.font = `600 23px ${SANS}`; const M = sub2 ? two(g, sub2, W - 118) || wrap(g, sub2, W - 118).slice(0, 2) : []; M.forEach((l, i) => text(g, l, 58, y2 + 7 + i * 33, { size: 23, max: W - 112, w: 600, c: dark ? '#e6d6ae' : '#4c4a43' }));
      if (!c.joint && !c.st && L.length + M.length < 4) text(g, 'プロに進んだOBは、まだいない', 58, y2 + 7 + M.length * 33 + 4, { size: 18, max: W - 104, w: 600, c: '#77715f' }); }
    // 下の段：最高成績・直近の出場
    const pill = (x, w, a, b, pt) => { rr(g, x, H - 143, w, 40, 10); g.fillStyle = dark ? 'rgba(255,240,205,.14)' : 'rgba(255,255,255,.85)'; g.fill(); let pw = 0; if (pt) { const s = `+${pt}`; g.font = `900 27px ${SANS}`; pw = g.measureText(s).width + 12; text(g, s, x + w - 14, H - 113, { size: 27, max: 90, a: 'right', c: dark ? '#f0c964' : '#c5301f' }); } text(g, a, x + 14, H - 117, { size: 17, max: 90, w: 700, c: dark ? '#d8c594' : '#6a6558' }); text(g, b, x + w - 14 - pw, H - 115, { size: 23, min: 13, max: w - 28 - 46 - pw, a: 'right', c: ink }); };
    const V = d.a || [0, 0], wins = V[0] + V[1]; pill(38, 326, wins > 1 || wins && V[2] ? '成績' : '最高', wins > 1 || wins && V[2] ? `優勝${wins}回${V[2] ? `・準優勝${V[2]}回` : ''}` : d.b || '—', c.win); pill(374, 218, c.st === 'renamed' ? 'いま' : c.st === 'closed' ? '閉校' : '直近', c.st === 'renamed' ? c.nn || '—' : c.st === 'closed' ? (c.end ? `${c.end}年` : '—') : d.l || '—');
    // いちばん下：段の印・いつの数字か・得点
    const n = rar + 1, sx = 52; for (let i = 0; i < n; i++) { if (rar >= 3) star(g, sx + i * 30, H - 74, 13, old ? '#e8c768' : ['', '', '', '#b57a17', '#7b3fb5', '#c8311f'][rar]); else { g.save(); g.translate(sx + i * 28, H - 74); g.rotate(Math.PI / 4); g.fillStyle = dark ? '#d9c184' : '#5e6675'; g.fillRect(-8, -8, 16, 16); g.restore(); } }
    text(g, C.RAR[rar], sx + n * 30 - 4, H - 66, { size: 23, max: 60, c: ink }); text(g, `出場数は2025年夏（第107回）まで`, im0 ? 44 : W / 2, H - 35, { size: 15, max: 250, a: im0 ? 'left' : 'center', w: 600, c: dark ? '#cbb887' : '#5b574b' }); if (im0) text(g, `写真：${P[1].length > 22 ? P[1].slice(0, 21) + '…' : P[1]}／${LIC[P[2]][0]}（加工）`, W - 44, H - 35, { size: 15, min: 10, max: 280, a: 'right', w: 600, c: dark ? '#cbb887' : '#5b574b' });
    if (rar === c.final && !hid) { rr(g, W - 146, H - 97, 108, 44, 10); g.fillStyle = dark ? '#caa24a' : '#1d2433'; g.fill(); text(g, String(c.pts), W - 92, H - 64, { size: 31, max: 92, a: 'center', c: dark ? '#1b1510' : '#fff' }); }
    g.restore(); g.save(); rr(g, 3, 3, W - 6, H - 6, 32); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.22)'; g.stroke(); g.restore(); return cv;
  }
  // シェアの画像にのせる、字の大きいカード。写真・校名・県・甲子園の回数・段・点だけ
  const MH = 980;
  async function mini(cv, c, o) {
    const rar = c.final, old = !!c.st, d = o.d || {}, P = d.ph, im0 = P && await load(photo(P)), A = im0 ? ['', .5, .5, 1] : artOf(c, rar), im = im0 || await load(A[0]), hue = old ? ['#6d5636', '#e6d4ae'] : HUE[C.AREA[c.p]], dark = old && rar >= 2, ink = dark ? '#f6e9c9' : '#17181c', m = 24, RC = ['#7d8796', '#5b7089', '#3f66ad', '#a4701a', '#7b3fb5', '#c8311f'];
    cv.width = W; cv.height = MH; const g = cv.getContext('2d'); g.save(); rr(g, 0, 0, W, MH, 36); g.clip(); foil(g, 0, 0, W, MH, rar, old); rr(g, m, m, W - m * 2, MH - m * 2, 18); g.clip();
    g.fillStyle = dark ? grad(g, 0, 480, W, MH, ['#241d16', '#0f0d0c']) : grad(g, 0, 440, W, MH, [hue[1], '#fffdf6', hue[1]]); g.fillRect(0, 0, W, MH); g.save(); g.globalAlpha = dark ? .16 : .2; drawPref(g, c.p, W * .74, 800, 300, hue[dark ? 1 : 0]); g.restore();
    text(g, c.n, 46, 122, { size: 90, min: 40, max: W - 92, c: ink }); g.save(); if (old && im === im0) g.filter = rar >= 2 ? 'sepia(.75) contrast(1.12) brightness(.78)' : 'sepia(.85) brightness(1.02)'; g.beginPath(); g.rect(m, 158, W - m * 2, 430); g.clip(); cover(g, im, m, 158, W - m * 2, 430, A[1], A[2], A[3]); g.restore();
    g.fillStyle = dark ? '#8c6f33' : hue[0]; g.fillRect(m, 588, W - m * 2, 96); text(g, o.pref || NAMES[c.p], 46, 656, { size: 58, max: 190, c: '#fff' }); text(g, c.kos ? `甲子園${c.kos}回` : c.joint ? '連合チーム' : '甲子園は未出場', W - 46, 655, { size: 54, min: 34, max: 340, a: 'right', c: '#fff' });
    const ob = (d.ob || [])[0], t = c.champ ? '甲子園で優勝' : ob ? `OB ${ob[0]}` : c.title || ''; if (t) text(g, t, 46, 770, { size: 60, min: 38, max: W - 92, c: ink });
    rr(g, 46, 818, 196, 116, 20); g.fillStyle = RC[rar]; g.fill(); text(g, C.RAR[rar], 144, 903, { size: 78, max: 172, a: 'center', c: '#fff' }); if (c.pts > 0) { text(g, '点', W - 46, 912, { size: 44, max: 60, a: 'right', c: ink }); text(g, String(c.pts), W - 98, 914, { size: 76, max: 220, a: 'right', c: ink }); } // 0点は書かない（学校の写真の横に出すため）
    g.restore(); g.save(); rr(g, 3, 3, W - 6, MH - 6, 34); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.22)'; g.stroke(); g.restore(); return cv;
  }
  function star(g, x, y, r, c) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = c; g.fill(); }
  // まだ引いていない学校（検索で出す）。名前と県の形だけを見せ、写真・段・得点は伏せる
  function secret(cv, x, o = {}) {
    cv.width = W; cv.height = H; const g = cv.getContext('2d'), old = !!x.st, hue = HUE[C.AREA[x.p]]; g.save(); rr(g, 0, 0, W, H, 34); g.clip(); g.fillStyle = old ? grad(g, 0, 0, W, H, ['#3a2d1c', '#17110a', '#3a2d1c']) : grad(g, 0, 0, W, H, ['#33415c', '#141c2e', '#33415c']); g.fillRect(0, 0, W, H);
    g.save(); g.globalAlpha = .1; g.strokeStyle = old ? '#e8c768' : '#cfe0ff'; g.lineWidth = 3; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(W / 2, 392, 60 + i * 42, 0, 7); g.stroke(); } g.restore();
    g.save(); g.shadowColor = old ? 'rgba(232,199,104,.55)' : 'rgba(130,180,255,.6)'; g.shadowBlur = 26; drawPref(g, x.p, W / 2, 392, 380, '#0a0f1b', old ? '#b8924a' : '#8fb0e8', 9); g.restore(); text(g, '？', W / 2, 478, { size: 230, max: 300, a: 'center', c: old ? '#f0d690' : '#e6eefc' });
    rr(g, 22, 22, W - 44, H - 44, 22); g.lineWidth = 6; g.setLineDash([22, 13]); g.strokeStyle = old ? '#b08d3f' : '#8ea4cc'; g.stroke(); g.setLineDash([]);
    text(g, 'シークレット', W / 2, 96, { size: 38, max: W - 120, a: 'center', c: old ? '#f0d690' : '#cfe0ff' }); g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(28, 640, W - 56, 170); text(g, x.n, W / 2, 722, { size: 66, min: 26, max: W - 100, a: 'center', c: '#fff' }); text(g, `${NAMES[x.p]}${old ? '・復刻' : ''}　まだ出ていない`, W / 2, 780, { size: 29, max: W - 110, a: 'center', w: 700, c: old ? '#e8d3a0' : '#c3d2ee' }); g.restore(); return cv;
  }
  // カードの裏
  function back(cv, old) {
    cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.save(); rr(g, 0, 0, W, H, 34); g.clip(); g.fillStyle = old ? grad(g, 0, 0, W, H, ['#2b2118', '#0f0c0a', '#2b2118']) : grad(g, 0, 0, W, H, ['#1c4f8f', '#0f2f63', '#1c4f8f']); g.fillRect(0, 0, W, H);
    g.save(); g.globalAlpha = .12; g.strokeStyle = old ? '#e8c768' : '#fff'; g.lineWidth = 3; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(W / 2, H * .5, 60 + i * 42, 0, 7); g.stroke(); } g.restore();
    rr(g, 20, 20, W - 40, H - 40, 22); g.lineWidth = 8; g.strokeStyle = old ? '#b08d3f' : '#e9ecf1'; g.stroke(); ball(g, W / 2, H * .46, 150, .5); text(g, '高校野球パック', W / 2, H - 150, { size: 50, max: W - 100, a: 'center', c: old ? '#efd691' : '#fff', stroke: old ? '#1b1208' : '#0b2148', lw: 10 }); g.restore(); return cv;
  }
  // ---------- パックの包み（縦長の箔。上下は圧着のふち） ----------
  const PW = 640, PH = 1216, CR = 96; // CR：圧着のふちの高さ
  const PACK = { now: { full: 1, art: A('pack-now', .5, .5, 1), c: ['#0f5fae', '#58b4ee', '#0b3f7c'], t: ['白球の', '夏'], s: '通常パック', ink: '#0a2a5a', hi: ['#ffffff', '#bfe4ff', '#4fa6ea'] }, old: { full: 1, art: A('pack-old', .5, .4, 1), c: ['#2a1d10', '#a98236', '#120c07'], t: ['よみがえる', '母校'], s: '復刻パック', ink: '#150d05', hi: ['#fff6d8', '#f0d182', '#b98a2c'] }, mei: { full: 1, art: A('ur-win', .5, .4, 1), c: ['#13264d', '#d7a83c', '#0a1530'], t: ['伝統の', '名門'], s: '名門パック', ink: '#0b1838', hi: ['#fffdf2', '#ffe49a', '#d59a2a'] }, day: { full: 1, art: A('ur-fire', .5, .4, 1), c: ['#a3261a', '#f0893c', '#5e120b'], t: ['今日の', '一番'], s: '今日の1パック', ink: '#3a0a05', hi: ['#ffffff', '#ffe2a8', '#f4a23c'] } };
  async function pack(kind) {
    const K = PACK[kind], cv = mk(PW, PH), g = cv.getContext('2d'), im = await load(K.art[0]); g.fillStyle = grad(g, 0, 0, PW, PH, [K.c[0], K.c[1], K.c[0]]); g.fillRect(0, 0, PW, PH);
    g.save(); g.beginPath(); g.rect(0, CR + 98, PW, PH - CR * 2 - 98); g.clip(); if (kind === 'old') g.filter = 'brightness(1.25)'; else g.filter = 'saturate(1.12) contrast(1.04)'; cover(g, im, 0, CR + 98, PW, PH - CR * 2 - 98, K.art[1], K.art[2], K.art[3]); g.filter = 'none';
    if (!K.full) { // 仮の絵のときだけ、手前に飛んでくる白球を描く
      const r = C.rng(5); g.globalCompositeOperation = 'screen'; for (let i = 0; i < 30; i++) { const a = r() * 6.28, q = g.createLinearGradient(PW * .5, 560, PW * .5 + Math.cos(a) * 700, 560 + Math.sin(a) * 700); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = q; g.lineWidth = 2 + r() * 16; g.beginPath(); g.moveTo(PW * .5 + Math.cos(a) * 150, 560 + Math.sin(a) * 150); g.lineTo(PW * .5 + Math.cos(a) * 760, 560 + Math.sin(a) * 760); g.stroke(); } g.globalCompositeOperation = 'source-over'; g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; ball(g, PW * .5, 560, 172, .6); g.restore();
    } g.fillStyle = grad(g, 0, 800, 0, PH - CR, ['rgba(0,0,0,0)', K.ink]); g.fillRect(0, 800, PW, PH - CR - 800); g.restore();
    // 上の帯：名前。下の線
    g.fillStyle = grad(g, 0, 0, PW, 190, [K.c[2], K.c[1], K.c[0]]); g.fillRect(0, 0, PW, CR + 98); g.fillStyle = grad(g, 0, 0, PW, 0, ['#fff', K.hi[1], '#fff']); g.fillRect(0, CR + 98, PW, 8); text(g, '高校野球パック', 36, CR + 84, { size: 39, max: 400, c: '#fff', stroke: K.ink, lw: 8 }); rr(g, PW - 148, CR + 49, 116, 38, 8); g.fillStyle = '#15171c'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); text(g, '5枚入り', PW - 90, CR + 77, { size: 24, max: 100, a: 'center', c: '#fff' });
    // 下の圧着のふち。野球の印を並べる
    g.fillStyle = grad(g, 0, PH - CR, PW, PH, [K.c[0], K.c[1], K.c[2]]); g.fillRect(0, PH - CR, PW, CR); g.save(); g.globalAlpha = .28; for (const y0 of [18, PH - CR + 14]) for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.arc(40 + i * 72 + j * 36, y0 + 16 + j * 34, 13, 0, 7); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.beginPath(); g.arc(26 + i * 72 + j * 36, y0 + 16 + j * 34, 12, -.8, .8); g.stroke(); g.beginPath(); g.arc(54 + i * 72 + j * 36, y0 + 16 + j * 34, 12, 2.34, 3.94); g.stroke(); } g.restore();
    // 題字
    const logo = (s, x, y, z, mx) => { g.save(); g.transform(1, -.05, -.12, 1, 0, 0); g.translate(y * .12, x * .05); g.lineJoin = 'round'; g.font = `900 ${z}px ${SANS}`; let q = z; while (g.measureText(s).width > mx) { q -= 2; g.font = `900 ${q}px ${SANS}`; } g.textAlign = 'center'; [[26, K.ink], [16, '#fff'], [9, K.c[2]]].forEach(([w, c]) => { g.lineWidth = w; g.strokeStyle = c; g.strokeText(s, x, y); }); g.fillStyle = grad(g, 0, y - q * .85, 0, y + q * .1, [K.hi[0], K.hi[1], K.hi[2], K.hi[0]]); g.fillText(s, x, y); g.restore(); };
    logo(K.t[0], PW * .4, 918, 92, 460); logo(K.t[1], PW * .56, 1042, 146, 520); rr(g, PW / 2 - 150, 1058, 300, 46, 23); g.fillStyle = K.ink; g.fill(); g.lineWidth = 4; g.strokeStyle = K.hi[1]; g.stroke(); text(g, K.s, PW / 2, 1091, { size: 29, max: 270, a: 'center', c: '#fff' });
    return cv;
  }
  root.PackCard = { mini, MH, secret, W, H, PW, PH, CR, LIC, photo, pre, ART, PACK, NAMES, KIND, HUE, face, back, pack, load, text, rr, grad, cover, drawPref, foil, ball, star, mk, SANS, SERIF, hash };
})(window);
