// 極限の0.15秒：漫画のコマを描く（紙・墨・朱の3色）。計算の中身は知らない。何をどこに描くかだけ
// ・選手の絵は images/moment/ の墨絵。左利きは、裏返して使う
// ・打者の目（bat）：正面に投手、手前にゾーン。投手の目（pit）：奥に打者と捕手、その前にゾーン
(function (root) {
  'use strict';
  const C = root.MomentCore, INK = '#1a1a1c', PAPER = '#f4eee0', SHU = '#b6382d', W = 360, clamp = C.clamp, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const V = '1', GOTHIC = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic Medium","YuGothic","Meiryo",sans-serif', MINCHO = '"Hiragino Mincho ProN","Yu Mincho","YuMincho","Noto Serif JP","Noto Serif CJK JP",serif';
  const M = { pit: { n: 15, cols: 5, w: 214, h: 305, ax: 92 }, swf: { n: 11, cols: 4, w: 352, h: 347, ax: 199 }, sws: { n: 6, cols: 3, w: 254, h: 372, ax: 95 }, cat0: { w: 183, h: 290, ax: 91 }, cat1: { w: 183, h: 290, ax: 91 }, ump0: { w: 135, h: 285, ax: 66 }, dive: { w: 306, h: 114, ax: 117 }, high: { w: 89, h: 309, ax: 37 }, lookup: { w: 93, h: 261, ax: 48 }, out: { w: 143, h: 251, ax: 71 }, run: { w: 116, h: 263, ax: 52 }, safe: { w: 252, h: 255, ax: 126 }, scoop: { w: 156, h: 163, ax: 50 }, slide: { w: 230, h: 181, ax: 76 }, cutcat: { w: 720, h: 560 }, cutpit: { w: 720, h: 560 }, cutbat: { w: 720, h: 560 }, cutbatf: { w: 720, h: 560 } };
  const PIT_T = [-1.75, -1.3, -1.08, -.9, -.66, -.5, -.37, -.24, -.13, -.055, 0, .06, .17, .36, .62], SWF_T = [-.95, -.50, -.30, -.13, -.055, 0, .035, .085, .16, .29, .60], HAND = [56, 8], im = {};
  const src = k => `images/moment/${k}.webp?v=${V}`, load = () => Promise.all(Object.keys(M).map(k => new Promise(ok => { if (im[k]) return ok(); const i = new Image(); i.onload = () => { im[k] = i; ok(); }; i.onerror = ok; i.src = src(k); })));
  const rnd = C.rng(7);

  // ---------- 部品 ----------
  // 1コマを足元（x, y）に立たせて描く。h：絵の高さ、flip：裏返し
  function sprite(c, k, f, x, y, h, flip, foot = 1) { const m = M[k], g = im[k]; if (!g) return; const q = h / m.h; c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(g, (m.cols ? f % m.cols : 0) * m.w, (m.cols ? Math.floor(f / m.cols) : 0) * m.h, m.w, m.h, -m.ax * q, -h * foot, m.w * q, h); c.restore(); }
  // 集中線：中心の周りをあけて、外から細い三角を引く
  function rays(c, x, y, r0, w, h, n = 64, seed = 3, col = INK, k = 1) { const R = C.rng(seed), L = Math.hypot(w, h); c.fillStyle = col; c.beginPath(); for (let i = 0; i < n; i++) { const a = (i + R() * .9) / n * Math.PI * 2, b = .006 + R() * .022 * k, r = r0 * (1 + R() * .55); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a - b) * L, y + Math.sin(a - b) * L); c.lineTo(x + Math.cos(a + b) * L, y + Math.sin(a + b) * L); } c.fill(); }
  // 網点。f(x, y) が 0〜1 の濃さを返す
  function dots(c, x0, y0, x1, y1, f, p = 5) { c.fillStyle = INK; c.beginPath(); for (let j = 0, y = y0; y < y1; y += p * .87, j++) for (let x = x0 + (j % 2 ? p / 2 : 0); x < x1; x += p) { const r = Math.sqrt(clamp(f(x, y), 0, 1)) * p * .56; if (r > .35) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.3); } } c.fill(); }
  // 殴り書きの黒塗り
  function scribble(c, x, y, w, h, t, seed) { const R = C.rng(seed), n = 11, m = Math.ceil(n * clamp(t, 0, 1)); c.save(); c.beginPath(); c.rect(x + 1, y + 1, w - 2, h - 2); c.clip(); c.strokeStyle = INK; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = h / n * 1.75; c.beginPath(); for (let i = 0; i < m; i++) { const yy = y + (i + .5) / n * h, a = [x - 2, yy + R() * 5 - 2], b = [x + w + 2, yy - 3 + R() * 5]; if (i % 2) { c.lineTo(b[0], b[1]); c.lineTo(a[0], a[1]); } else { if (!i) c.moveTo(a[0], a[1]); else c.lineTo(a[0], a[1]); c.lineTo(b[0], b[1]); } } c.stroke(); c.restore(); }
  function ball(c, x, y, r, sp = 0) { c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = '#fffdf7'; c.fill(); c.lineWidth = Math.max(1, r * .15); c.strokeStyle = INK; c.stroke(); if (r > 5) { c.rotate(sp); c.beginPath(); c.arc(-r * 1.05, 0, r * .95, -.85, .85); c.moveTo(r * 1.05 - Math.cos(.85) * r * .95, -Math.sin(.85) * r * .95); c.arc(r * 1.05, 0, r * .95, Math.PI + .85, Math.PI - .85, true); c.lineWidth = Math.max(.7, r * .08); c.strokeStyle = SHU; c.stroke(); } c.restore(); }
  // 漫画の描き文字
  function big(c, t, x, y, s, o = {}) { c.save(); c.translate(x, y); c.rotate(o.rot || 0); if (o.sx) c.scale(o.sx, 1); c.font = `900 ${s}px ${o.font || GOTHIC}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (o.max) { const w = c.measureText(t).width; if (w > o.max) c.scale(o.max / w, o.max / w); } c.lineWidth = s * .26; c.strokeStyle = o.edge || PAPER; c.strokeText(t, 0, 0); c.fillStyle = o.col || INK; c.fillText(t, 0, 0); c.restore(); }

  // ---------- 場面 ----------
  class Stage {
    constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.o = {}; this.t0 = performance.now(); this.raf = 0; this.size(); }
    size() { const b = this.cv.getBoundingClientRect(), d = Math.min(root.devicePixelRatio || 1, 2.5), w = Math.max(200, b.width), h = Math.max(150, b.height); if (this.cw === w && this.ch === h && this.dpr === d) return; this.cw = w; this.ch = h; this.dpr = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.k = w / W; this.H = h / this.k; this.bgc = null; }
    // role：bat・pit、hand：相手の利き腕、mine：自分の利き腕
    set(o) { Object.assign(this.o, o); if (o.role || o.hand || o.mine) this.bgc = null; }
    // ゾーンの1ますの大きさと位置。左右は、打者の立つ側で決まる
    zone() { const p = this.o.role === 'pit'; if (p) { const w = Math.min(46, this.H * .115), h = w * .92; return { w, h, x: 158 - w * 1.5, y: this.H * .60 - h * 1.5 }; } const h = Math.min(47, this.H * .118), w = h * 1.08; return { w, h, x: 180 - w * 1.5, y: this.H - h * 3 - 20 }; }
    inLeft() { const o = this.o; return o.role === 'pit' ? o.hand === '左' : o.mine !== '左'; } // 内角が画面の左か
    cell(i) { const z = this.zone(), q = this.inLeft() ? C.colOf(i) : 2 - C.colOf(i), r = C.rowOf(i); return { x: z.x + q * z.w, y: z.y + r * z.h, w: z.w, h: z.h, cx: z.x + (q + .5) * z.w, cy: z.y + (r + .5) * z.h }; }
    hit(px, py) { const x = px / this.k, y = py / this.k; for (let i = 0; i < 9; i++) { const b = this.cell(i); if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return i; } return -1; }
    // 球の行き先。ボール球は、いちばん近い外側へ
    spot(cell, ball, seed = 1) { const b = this.cell(cell), z = this.zone(), R = C.rng(seed * 31 + cell); let x = b.cx + (R() - .5) * b.w * .34, y = b.cy + (R() - .5) * b.h * .34; if (ball) { const dx = b.cx - (z.x + z.w * 1.5), dy = b.cy - (z.y + z.h * 1.5); if (!dx && !dy) y = z.y + z.h * 3 + z.h * .5; else { if (Math.abs(dx) > 1) x = dx > 0 ? z.x + z.w * 3 + z.w * .42 : z.x - z.w * .42; if (Math.abs(dy) > 1 && (Math.abs(dx) <= 1 || R() < .5)) { y = dy > 0 ? z.y + z.h * 3 + z.h * .42 : z.y - z.h * .42; if (Math.abs(dx) > 1 && R() < .6) x = b.cx; } } } return [x, y]; }
    pitH() { return Math.min(156, this.H * .365); } pitY() { return this.H * .462; }
    // 投げ終わりから届くまでの球の位置（t：0〜1）
    path(p, t) {
      const T = C.TYPES[p.type], S = p.end || (p.end = this.spot(p.cell, p.ball, p.seed || 1)), sg = this.inLeft() ? 1 : -1, bk = (this.o.role === 'pit' ? 26 : 64) * (p.bk || 1), bx = T.bx * sg * bk * (this.o.lefty ? -1 : 1), by = T.by * bk;
      let nx = S[0] - bx, ny = S[1] - by; if (p.lure) { const e = p.lureTo || (p.lureTo = this.spot(p.cell, false, p.seed || 1)); nx = lerp(nx, e[0], .8); ny = lerp(ny, e[1], .8); } // 誘い球：途中までは、ゾーンの中に来るように見える
      if (this.o.role === 'pit') { const z = lerp(1.2, 18, t), k = (1 / z - 1 / 18) / (1 / 1.2 - 1 / 18), w = 1 - k, h0 = [this.o.mine === '左' ? 96 : 236, this.H + 18], b = sm(.35, 1, t); return [lerp(h0[0], nx, w) + (S[0] - nx) * b, lerp(h0[1], ny, w) - Math.sin(Math.PI * clamp(w, 0, 1)) * this.H * .05 + (S[1] - ny) * b, clamp(21 / z, 3.6, 19)]; }
      const k = Math.pow(t, 2.1), q = this.pitH() / M.pit.h, fl = this.o.hand === '左' ? -1 : 1, hx = 180 + (HAND[0] - M.pit.ax) * q * fl, hy = this.pitY() - this.pitH() + HAND[1] * q, b = sm(.50, 1, t); return [lerp(hx, nx, k) + (S[0] - nx) * b, lerp(hy, ny, k) + (S[1] - ny) * b, lerp(1.9, 18.5, Math.pow(t, 2.6))];
    }

    // ---------- 背景（1度だけ描く） ----------
    bg() {
      if (this.bgc) return this.bgc; const a = document.createElement('canvas'); a.width = this.cv.width; a.height = this.cv.height; const c = a.getContext('2d'), H = this.H, R = C.rng(5); c.scale(this.dpr * this.k, this.dpr * this.k); c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
      if (this.o.role === 'pit') { // バックネット側：客席・壁・土
        const wy = H * .34; dots(c, 0, 0, W, wy - 16, (x, y) => .10 + .5 * (1 - y / wy) + (R() < .22 ? .35 : 0), 5.4); c.fillStyle = INK; c.fillRect(0, wy - 16, W, 16); c.fillStyle = PAPER; for (let i = 0; i < 9; i++) c.fillRect(i * 42 + 8, wy - 11.5, 26, 1.2);
        c.strokeStyle = INK; c.lineWidth = 1; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(180 + i * 18, wy); c.lineTo(180 + i * 74, H); c.globalAlpha = .13; c.stroke(); } c.globalAlpha = 1; dots(c, 0, wy, W, H, (x, y) => { const d = Math.hypot((x - 180) / 1.7, (y - H * .80) * 1.9); return d < 128 ? .13 : .02; }, 6);
        const py = H * .845; c.fillStyle = '#fffdf7'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(138, py + 9); c.lineTo(178, py + 9); c.lineTo(174, py); c.lineTo(158, py - 6); c.lineTo(142, py); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 2.4; const rh = this.o.hand !== '左'; c.strokeRect(rh ? 196 : 62, py - 12, 58, 26);
      } else { // センター側：スコアボード・客席・壁・芝・マウンド
        const wy = H * .265; dots(c, 0, 0, W, wy - 13, (x, y) => .08 + .55 * (1 - y / wy) * (.6 + .4 * Math.abs(x - 180) / 180) + (R() < .2 ? .32 : 0), 5); c.fillStyle = INK; c.fillRect(0, wy - 13, W, 13); c.fillRect(120, wy - 60, 120, 44); c.fillStyle = PAPER; for (let j = 0; j < 3; j++) for (let i = 0; i < 9; i++) c.fillRect(128 + i * 11.6, wy - 53 + j * 11.5, 8, 5.6);
        const my = this.pitY(); c.strokeStyle = INK; c.lineWidth = 1.4; for (let i = 0; i < 26; i++) { const y = wy + 6 + Math.pow(i / 26, 1.7) * (my - wy + 44), x = R() * W, l = 14 + R() * 46 * (1 + i / 13); c.globalAlpha = .30; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + .8); c.stroke(); } c.globalAlpha = 1;
        c.beginPath(); c.ellipse(180, my + 1, 116, 15, 0, 0, 6.3); c.fillStyle = PAPER; c.fill(); c.lineWidth = 2; c.stroke(); dots(c, 66, my + 1, 294, my + 16, (x, y) => (Math.pow((x - 180) / 116, 2) + Math.pow((y - my - 1) / 15, 2) < .96 ? .10 + (y - my) * .022 : 0), 4.4); c.fillStyle = INK; c.fillRect(164, my - 1, 32, 3);
        dots(c, 0, my + 18, W, H, (x, y) => .02 + .16 * Math.pow((y - my) / (H - my), 2), 7);
      }
      return (this.bgc = a);
    }

    // ---------- 1コマ描く ----------
    draw(now) {
      const c = this.c, o = this.o, H = this.H; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.bg(), 0, 0); const sh = o.shake > now ? [Math.sin(now * .09) * 3, Math.cos(now * .12) * 2.4] : [0, 0], s = this.dpr * this.k; c.setTransform(s, 0, 0, s, sh[0] * s, sh[1] * s);
      if (o.panel) { this.panel(c, now); return; } if (o.role === 'pit') this.mound(c, now); else this.box(c, now);
      if (o.flash && o.flash.until > now) big(c, o.flash.t, o.flash.x || 180, o.flash.y || H * .5, o.flash.s || 50, { rot: o.flash.rot || -.08, col: o.flash.col || INK, sx: 1.05, max: 320 });
    }
    frameAt(T, t) { let i = 0; while (i < T.length - 1 && t >= T[i + 1]) i++; return i; }
    // 打者の目
    box(c, now) {
      const o = this.o, H = this.H, p = o.ball, y = this.pitY(), h = this.pitH(), t = o.wind ? (now - o.wind.at) / 1000 * (o.wind.rate || 1) - 1.75 : -1.75; if (o.rays) rays(c, o.rays[0], o.rays[1], o.rays[2], W, H, 74, 3 + Math.floor(now / 70) % 3, INK, .9);
      sprite(c, 'pit', this.frameAt(PIT_T, t), 180, y + 3, h, o.hand === '左'); this.zoneDraw(c, now);
      if (p && p.t >= 0 && p.t < 1.001) { const a = this.path(p, p.t), q = this.path(p, Math.max(0, p.t - .10)); if (p.t > .1) { c.strokeStyle = INK; c.lineWidth = a[2] * .5; c.lineCap = 'round'; c.globalAlpha = .85; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(lerp(q[0], a[0], .55), lerp(q[1], a[1], .55)); c.stroke(); c.globalAlpha = 1; } ball(c, a[0], a[1], a[2], now * .02); if (o.ring !== undefined) { c.strokeStyle = o.ring < 0 ? INK : SHU; c.lineWidth = 3; c.beginPath(); c.arc(a[0], a[1], a[2] + 3 + Math.abs(o.ring) * 46, 0, 6.3); c.stroke(); } }
    }
    zoneDraw(c, now) {
      const o = this.o, z = this.zone(), x = o.x || []; c.fillStyle = 'rgba(255,253,247,.78)'; if (!o.quiet) c.fillRect(z.x, z.y, z.w * 3, z.h * 3);
      for (let i = 0; i < 9; i++) { const b = this.cell(i), k = x.includes(i); if (k) { const at = (this.xAt = this.xAt || {})[i] || (this.xAt[i] = now); scribble(c, b.x, b.y, b.w, b.h, o.still ? 1 : (now - at) / 170, 11 + i); } else if (this.xAt) delete this.xAt[i]; if (o.aim === i) { c.strokeStyle = SHU; c.lineWidth = 3.2; c.strokeRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6); } }
      c.strokeStyle = INK; c.lineWidth = 1; c.beginPath(); for (let i = 1; i < 3; i++) { c.moveTo(z.x + z.w * i, z.y); c.lineTo(z.x + z.w * i, z.y + z.h * 3); c.moveTo(z.x, z.y + z.h * i); c.lineTo(z.x + z.w * 3, z.y + z.h * i); } c.stroke(); c.lineWidth = 3; c.strokeRect(z.x, z.y, z.w * 3, z.h * 3);
      if (!o.quiet) { c.font = `800 12px ${GOTHIC}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = PAPER; c.fillStyle = INK; [[this.inLeft() ? '内' : '外', z.x + z.w * .5, z.y + z.h * 3 + 10], [this.inLeft() ? '外' : '内', z.x + z.w * 2.5, z.y + z.h * 3 + 10], ['低め', z.x + z.w * 1.5, z.y + z.h * 3 + 10]].forEach(a => { c.strokeText(...a); c.fillText(...a); }); }
      (o.marks || []).forEach(m => { const e = m.end || (m.end = this.spot(m.cell, m.ball, m.n)); c.globalAlpha = m.last ? 1 : .5; c.beginPath(); c.arc(e[0], e[1], m.last ? 7 : 5, 0, 6.3); c.fillStyle = m.last ? '#fffdf7' : PAPER; c.fill(); c.lineWidth = 1.8; c.strokeStyle = INK; c.stroke(); c.fillStyle = INK; c.font = `900 9px ${GOTHIC}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.n, e[0], e[1] + .5); c.globalAlpha = 1; });
    }
    // 投手の目
    mound(c, now) {
      const o = this.o, H = this.H, p = o.ball, rh = o.hand !== '左', gy = H * .80, bh = Math.min(200, H * .52), t = o.swing ? (now - o.swing.at) / 1000 - .30 : -.95; if (o.rays) rays(c, o.rays[0], o.rays[1], o.rays[2], W, H, 74, 3 + Math.floor(now / 70) % 3, INK, .9);
      sprite(c, 'ump0', 0, 158 + (rh ? -30 : 30), gy - 6, bh * .80); sprite(c, o.catch ? 'cat1' : 'cat0', 0, 158, gy + 6, bh * .60); sprite(c, 'swf', o.swing ? this.frameAt(SWF_T, t) : 0, rh ? 262 : 54, gy + 10, bh, !rh);
      this.zoneDraw(c, now);
      // 直前の球の残像：来た道と、薄い球の跡。同じ道に見せられるかの手がかり
      if (o.ghost && !p) { const g = o.ghost, P = Array.from({ length: 27 }, (_, i) => this.path(g, Math.pow(i / 26, 2.2))); c.save(); c.lineCap = 'round'; c.setLineDash([1, 6.5]); c.strokeStyle = INK; c.lineWidth = 3.4; c.beginPath(); P.forEach((a, i) => (i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1]))); c.stroke(); c.setLineDash([]); [7, 11, 16, 21].forEach((i, n) => { const a = P[i]; c.globalAlpha = .45 + n * .15; c.beginPath(); c.arc(a[0], a[1], a[2], 0, 6.3); c.fillStyle = PAPER; c.fill(); c.lineWidth = 1.6; c.stroke(); }); c.restore(); }
      if (o.aimBall !== undefined && o.aim >= 0 && o.aimBall) { const e = this.spot(o.aim, true, 1); c.strokeStyle = SHU; c.lineWidth = 3; c.beginPath(); c.arc(e[0], e[1], 9, 0, 6.3); c.stroke(); }
      if (p && p.t >= 0 && p.t < 1.001) { const a = this.path(p, p.t), q = this.path(p, Math.max(0, p.t - .12)); c.strokeStyle = INK; c.lineWidth = a[2] * .8; c.lineCap = 'round'; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(lerp(q[0], a[0], .5), lerp(q[1], a[1], .5)); c.stroke(); ball(c, a[0], a[1], a[2], now * .02); }
    }

    // ---------- 結果の1枚絵 ----------
    panel(c, now) {
      const P = this.o.panel, H = this.H, t = (now - P.at) / 1000, cy = H * .52, L = P.left; const kind = P.k;
      if (kind === 'swing') { // バットに当たる瞬間
        const f = P.foul || P.miss ? [1, 2, 3, 4, 5] : [2, 3, 3, 4, 5], i = f[Math.min(4, Math.floor(t / .085))]; c.fillStyle = P.dark ? INK : PAPER; c.fillRect(0, 0, W, H); rays(c, L ? 118 : 242, cy - 16, 58, W, H, P.dark ? 90 : 74, 9 + Math.floor(now / 60) % 3, P.dark ? PAPER : INK, P.dark ? 1.3 : 1); sprite(c, 'sws', i, L ? 220 : 140, H * .94, H * .82, L); if (t > .16 && !P.miss) { const u = (t - .16) * 5; ball(c, (L ? 118 : 242) + (L ? -1 : 1) * u * 90, cy - 16 - u * (P.dark ? 64 : 24), clamp(17 - u * 5, 5, 17), now * .03); } if (P.t) big(c, P.t, L ? 236 : 124, H * .24, 64, { rot: -.14, sx: 1.04, col: SHU, edge: PAPER, max: 270 }); return;
      }
      c.fillStyle = PAPER; c.fillRect(0, 0, W, H); const fig = { hr: ['lookup', .60], double: ['slide', .40], triple: ['slide', .42], single: ['run', .66], infield: ['safe', .56], walk: ['lookup', .58], sac: ['slide', .40], dp: ['scoop', .38], ground: ['scoop', .38], fly: ['high', .74], line: ['dive', .26], klook: ['out', .62], kswing: ['out', .62] }[kind] || ['out', .6], good = P.good;
      if (good) rays(c, 180, cy, 104, W, H, 70, 4, INK, .8); else dots(c, 0, 0, W, H, (x, y) => .10 + .62 * Math.pow(Math.abs(y / H - .5) * 2, 1.6), 5.6);
      const x = lerp(180 + (L ? -46 : 46), 180, sm(0, .25, t)); if (['dive', 'slide', 'scoop'].includes(fig[0])) { c.strokeStyle = INK; for (let i = 0; i < 9; i++) { c.lineWidth = 1 + rnd() * 1.2; const y = H * (.60 + i * .028); c.beginPath(); c.moveTo(20 + (i * 53) % 90, y); c.lineTo(150 + (i * 71) % 190, y); c.globalAlpha = .5; c.stroke(); } c.globalAlpha = 1; } sprite(c, fig[0], 0, x, H * (fig[0] === 'dive' ? .74 : .86), H * fig[1], L);
      if (kind === 'hr') { const u = sm(.05, 1.0, t); ball(c, lerp(150, 306, u), lerp(H * .42, H * .10, Math.sin(u * 1.45)), lerp(13, 8, u), now * .02); }
      if (P.t) big(c, P.t, 180, H * .155, 46, { rot: -.05, max: 322, col: good ? SHU : INK, font: MINCHO });
    }
    start() { cancelAnimationFrame(this.raf); const f = now => { this.raf = requestAnimationFrame(f); if (this.tick) this.tick(now); this.draw(now); }; this.raf = requestAnimationFrame(f); }
    stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.tick = null; }
  }
  root.MomentArt = { Stage, load, src, rays, dots, big, ball, sprite, M, im, INK, PAPER, SHU, GOTHIC, MINCHO, W };
})(window);
