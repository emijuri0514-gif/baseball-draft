// スカウト20年記：視察の「ネット裏の席」。投球と打球の行き先を、捕手の後ろの席から見せる（1.5秒ほど）
// ・ふだんは、試合・能力値ガチャと同じ球場と選手（js/career-seat.js）で見せる。立体を出せない端末では、同じ球場を前もって撮った写真のコマ（js/career-shot-still.js）。写真が届かないときだけ、軽い絵（js/career-figure.js）
// ・球の動きの大きさは、その選手の素質（天井）からの手がかり。7回に1回くらいは見まちがえる。数字は、いまの力だけを出す
(function (root) {
  'use strict';
  const G = root.CareerFigure, D = root.CareerData, C = root.CareerCore;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const dice = (id, k) => { let h = 2166136261 ^ k; for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

  // ---------- 目利きの手がかり ----------
  const SAY = {
    fast: ['直球は、投げたときに見えたとおりの所へ来た。', '直球が、最後まで沈まなかった。', '直球が、ミットの手前で浮き上がって見えた。'],
    brk: ['変化球は、早くから曲がり始めていた。', '変化球が、打者の近くで曲がった。', '変化球が、ミットの手前で急に落ちた。'],
    fly: ['打球は、思ったより早く落ちてきた。', '打球が、外野の頭を越えていった。', '打球が高く上がったまま、なかなか落ちてこなかった。'],
    line: ['打球は、内野の間を転がっていった。', '打球が、低いまま外野まで届いた。', '打球が、低いまま外野の間を抜けていった。']
  };
  // n：何回目の視察か。返す：{ kind, lv 0〜2, t ひと言, kmh, ang, dist, hang, side }
  function hint(c, n = 1) {
    const p = c.m === 'p', main = p ? (c.top === 'pow' || c.top === 'vel' ? 'fast' : 'brk') : c.top === 'pow' ? 'fly' : 'line', other = { fast: 'brk', brk: 'fast', fly: 'line', line: 'fly' }[main], kind = n % 2 ? main : other, d = c.dna, v = kind === 'fast' ? d.pow : kind === 'brk' ? d.pow * .45 + d.con * .55 : kind === 'fly' ? d.pow : d.meet, q = (v - 64) / 24 + (dice(c.id, 40 + n) - .5) * .34, lv = q > .72 ? 2 : q > .36 ? 1 : 0, o = { kind, lv, q: clamp(q, 0, 1), t: SAY[kind][lv], side: (dice(c.id, 50 + n) < .5 ? -1 : 1) * (.26 + dice(c.id, 70 + n) * .30) };
    if (p) o.kmh = Math.round(kind === 'fast' ? c.now.kmh - dice(c.id, 60 + n) * 2 : c.now.kmh * [.80, .85, .84][lv]);
    else { o.ang = Math.round(kind === 'fly' ? 20 + o.q * 13 : 5 + lv * 5); o.dist = Math.round(kind === 'fly' ? 66 + c.now.pow * .66 + lv * 3 : [44, 72, 92][lv] + (c.now.meet - 55) * .3); o.hang = Math.round(Math.sqrt(2 * o.dist * Math.tan(o.ang * Math.PI / 180) / 9.8) * 10.5) / 10; } return o;
  }

  // ---------- 球場（区分ごと）。形は全部、立体の点から描く ----------
  const LOOK = { hs: { sky: ['#6fa9d6', '#dcebf2'], far: '#7e9c8c', near: '#3e5f3a', grass: ['#6f9a4a', '#658f43'], dirt: '#b98a5a', wall: '#2f5d43', sun: [.5, .72, .48], tone: 1 }, univ: { sky: ['#86b3d8', '#e9eff0'], far: '#9aa9b5', near: '#7c8894', grass: ['#5f9450', '#578a49'], dirt: '#b07c4c', wall: '#23476a', sun: [-.45, .74, .5], tone: 1, stand: '#8d97a3', city: 1 }, corp: { sky: ['#1b2436', '#39435a'], far: '#232d3f', near: '#2c3648', grass: ['#4f8a55', '#487f4d'], dirt: '#a06f45', wall: '#1d2f52', sun: [.2, .85, .5], tone: .97, stand: '#3a4356', lamp: 1 }, ind: { sky: ['#e0a878', '#f3dcb8'], far: '#a78a7c', near: '#5b5a3c', grass: ['#7f9248', '#758842'], dirt: '#b57f4e', wall: '#4b4a3a', sun: [-.72, .42, .55], tone: .98 } };
  const FR = a => 96 + 22 * Math.pow(Math.cos(a * 2), 1), BX = 19.4;
  class Park {
    constructor(cv, cat) { this.cv = cv; this.x = cv.getContext('2d'); this.w = cv.width; this.h = cv.height; this.L = LOOK[cat] || LOOK.hs; this.sheet = new G.Sheet(this.w, this.h); this.rnd = i => dice(cat, i); this.crowd = Array.from({ length: this.L.stand ? 420 : 46 }, (_, i) => { const a = -.80 + 1.6 * this.rnd(i), s = this.rnd(i + 900); return { a, s, c: ['#c9473a', '#e8e2d4', '#2f5c8c', '#d8b04a', '#3a3d44', '#e9e4d8'][Math.floor(this.rnd(i + 1800) * 6)] }; }); }
    size(w, h) { this.w = this.cv.width = w; this.h = this.cv.height = h; this.sheet.size(w, h); }
    poly(L, col) { // 手前で切ってから塗る
      const c = this.cam, d = p => (p[0] - c.p[0]) * c.f[0] + (p[1] - c.p[1]) * c.f[1] + (p[2] - c.p[2]) * c.f[2] - .25, o = []; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], da = d(a), db = d(b); if (da > 0) o.push(a); if (da > 0 !== db > 0) o.push(mix3(a, b, da / (da - db))); } if (o.length < 3) return; const x = this.x; x.beginPath(); o.forEach((p, i) => { const q = G.project(c, p[0], p[1], p[2]); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.closePath(); x.fillStyle = col; x.fill();
    }
    ring(cx, cz, r, col, y = .012, n = 26, sq = 1) { this.poly(Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r * sq]; }), col); }
    line(a, b, w, col) { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), nx = -dz / l * w / 2, nz = dx / l * w / 2; this.poly([[a[0] + nx, .02, a[2] + nz], [b[0] + nx, .02, b[2] + nz], [b[0] - nx, .02, b[2] - nz], [a[0] - nx, .02, a[2] - nz]], col); }
    back(cam) {
      this.cam = cam; const x = this.x, L = this.L, w = this.w, h = this.h, hz = cam.cy + cam.k * cam.f[1] / Math.hypot(cam.f[0], cam.f[2]) * -1 * -1, g = x.createLinearGradient(0, Math.min(0, hz - h), 0, hz); g.addColorStop(0, L.sky[0]); g.addColorStop(1, L.sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
      const wallP = (a, y, r = 0) => { const q = FR(a) + r; return [Math.sin(a) * q, y, -Math.cos(a) * q]; }, N = 22, arc = f => Array.from({ length: N + 1 }, (_, i) => f(-.98 + 1.96 * i / N));
      if (!L.lamp && !L.city) for (let i = 0; i < 5; i++) { const q = G.project(cam, -150 + i * 78 + this.rnd(i) * 30, 62 + this.rnd(i + 9) * 34, -330); if (q[2] > 0) { x.fillStyle = 'rgba(255,255,255,.42)'; for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(q[0] + (k - 1.5) * w * .035, q[1] + (k % 2) * w * .006, w * .038, w * .013, 0, 0, 7); x.fill(); } } }
      // 遠くの山、または町
      if (L.city) for (let i = 0; i < 26; i++) { const a = -.98 + i * .078, H = 16 + this.rnd(i + 30) * 30, r = 190, W = 6; this.poly([[Math.sin(a) * r, 0, -Math.cos(a) * r], [Math.sin(a) * r, H, -Math.cos(a) * r], [Math.sin(a) * r + W * 2, H, -Math.cos(a) * r], [Math.sin(a) * r + W * 2, 0, -Math.cos(a) * r]], i % 2 ? L.far : '#a9b6c0'); }
      else this.poly([...arc(a => [Math.sin(a) * 300, 16 + 15 * Math.sin(a * 5.2 + 1) + 7 * Math.sin(a * 13), -Math.cos(a) * 300]), [260, -2, -180], [-260, -2, -180]], L.far);
      // 地面
      this.poly([[-260, 0, 5], [260, 0, 5], [260, 0, -260], [-260, 0, -260]], L.near);
      if (L.stand) { for (let k = 0; k < 2; k++) this.poly([...arc(a => wallP(a, 2.4 + k * 6.5, 3 + k * 9)), ...arc(a => wallP(a, 8.4 + k * 6.5, 13 + k * 9)).reverse()], k ? G.hex ? L.stand : L.stand : L.stand); } else this.poly([...arc(a => wallP(a, 0, 6)), ...arc(a => wallP(a, 6.5 + 2.2 * Math.sin(a * 31) + 1.4 * Math.sin(a * 53 + 2), 8)).reverse()], '#33522f');
      this.crowd.forEach(q => { const k = q.s, r = L.stand ? 3 + k * 19 : 4, y = L.stand ? 2.9 + k * 12.5 : 3.2, p = wallP(q.a, y, r), s = G.project(cam, ...p); if (s[2] > 0) { const z = Math.max(1, cam.k * .55 / s[2]); x.fillStyle = q.c; x.fillRect(s[0] - z / 2, s[1] - z, z, z * 1.25); } });
      if (L.lamp) for (const a of [-.62, -.22, .22, .62]) { const p = wallP(a, 34, 30), s = G.project(cam, ...p), b = G.project(cam, p[0], 6, p[2]), z = cam.k / s[2]; if (s[2] > 0) { x.strokeStyle = '#4a5468'; x.lineWidth = Math.max(1, z * .8); x.beginPath(); x.moveTo(s[0], s[1]); x.lineTo(b[0], b[1]); x.stroke(); x.fillStyle = '#5a657b'; x.fillRect(s[0] - z * 4, s[1] - z * 2.4, z * 8, z * 4.8); x.fillStyle = '#f3ecd0'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) x.fillRect(s[0] - z * 3.4 + i * z * 1.85, s[1] - z * 1.8 + j * z * 2.1, z * 1.25, z * 1.4); } }
      // 外野の芝（刈り跡）と、フェンス
      const field = (r, col) => this.poly([[0, .004, 2], ...arc(a => { const q = Math.min(r, FR(a)); return [Math.sin(a * .81) * q, .004, -Math.cos(a * .81) * q]; })], col); for (let r = 126, i = 0; r > 20; r -= 9, i++) field(r, L.grass[i % 2]);
      for (let i = 0; i < N; i++) { const a = -.80 + 1.6 * i / N, b = -.80 + 1.6 * (i + 1) / N; this.poly([wallP(a, 0), wallP(a, 2.7), wallP(b, 2.7), wallP(b, 0)], L.wall); } this.poly([[-9 + -22, 3.4, -118], [-9 + -22, 11.4, -118], [-9 + 2, 11.4, -118], [-9 + 2, 3.4, -118]], '#18211c'); for (let i = 0; i < 9; i++) this.poly([[-28 + i * 1.9, 7.6, -117.9], [-28 + i * 1.9, 9.6, -117.9], [-26.9 + i * 1.9, 9.6, -117.9], [-26.9 + i * 1.9, 7.6, -117.9]], '#d9c98a');
      // 内野
      const R = 29, S0 = -18.4, sk = []; for (let i = 0; i <= 20; i++) { const a = Math.PI * (-.01 + 1.02 * i / 20), px = Math.cos(a) * R, pz = S0 - Math.sin(a) * R; sk.push([px, .008, Math.min(pz, -Math.abs(px) + 1.5)]); } this.poly([[0, .008, 3.2], [2.5, .008, 1.5], ...sk, [-2.5, .008, 1.5]], L.dirt); this.poly([[0, .010, -3.2], [BX - 2.6, .010, -BX], [0, .010, -BX * 2 + 2.6], [-BX + 2.6, .010, -BX]], L.grass[0]); this.ring(0, 0, 4.2, L.dirt); this.ring(0, -18.4, 2.75, L.dirt, .013); this.ring(0, -18.6, 1.7, G.hex ? shade(L.dirt, 1.08) : L.dirt, .02);
      const W = 'rgba(244,240,228,.92)'; for (const s of [1, -1]) { this.line([s * .9, 0, -.9], [s * 66, 0, -66], .12, W); const e = s * .33; for (const [a, b] of [[[e + s * .15, 0, .95], [e + s * 1.35, 0, .95]], [[e + s * .15, 0, -.95], [e + s * 1.35, 0, -.95]], [[e + s * .15, 0, .95], [e + s * .15, 0, -.95]], [[e + s * 1.35, 0, .95], [e + s * 1.35, 0, -.95]]]) this.line(a, b, .07, W); this.poly([[s * BX - .22, .03, -BX], [s * BX, .03, -BX - .22], [s * BX + .22, .03, -BX], [s * BX, .03, -BX + .22]], W); } this.poly([[0, .03, -BX * 2 - .25], [.25, .03, -BX * 2], [0, .03, -BX * 2 + .25], [-.25, .03, -BX * 2]], W); this.poly([[-.21, .03, -.2], [.21, .03, -.2], [.21, .03, .02], [0, .03, .24], [-.21, .03, .02]], W); this.poly([[-.3, .28, -18.44], [.3, .28, -18.44], [.3, .28, -18.29], [-.3, .28, -18.29]], W);
    }
    blob(p, r) { const s = G.project(this.cam, p[0], .02, p[2]); if (s[2] < .3) return; const k = this.cam.k / s[2] * r; this.x.fillStyle = 'rgba(20,24,14,.30)'; this.x.beginPath(); this.x.ellipse(s[0], s[1], k, k * .34, 0, 0, 7); this.x.fill(); }
    figs(L) { L.forEach(f => this.blob([f.x, 0, -f.y], .52)); this.sheet.clear(); L.forEach(f => this.sheet.fig(f, this.cam, { sun: this.L.sun, tone: this.L.tone, detail: f.far ? .6 : 1 })); this.x.drawImage(this.sheet.done(), 0, 0); }
    // 帯：点の並びを、奥行きに合わせた太さで描く
    band(P, w, col, al = 1, a0 = 0, min = this.w / 480) { const x = this.x, n = P.length; if (n < 2) return; x.lineCap = 'round'; x.strokeStyle = col; for (let i = 1; i < n; i++) { const a = G.project(this.cam, ...P[i - 1]), b = G.project(this.cam, ...P[i]); if (a[2] < .2 || b[2] < .2) continue; x.globalAlpha = al * (a0 + (1 - a0) * i / n); x.lineWidth = Math.max(min, this.cam.k * w / b[2]); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } x.globalAlpha = 1; }
    dots(P, col, al) { const x = this.x; x.globalAlpha = al; x.fillStyle = col; P.forEach((p, i) => { if (i % 2) return; const s = G.project(this.cam, ...p); if (s[2] > .3) { x.beginPath(); x.arc(s[0], s[1], Math.max(1.3, this.cam.k * .022 / s[2]), 0, 7); x.fill(); } }); x.globalAlpha = 1; }
    ball(p, k = 1) { const s = G.project(this.cam, ...p); if (s[2] < .2) return; const r = Math.max(2.6 * this.w / 780, this.cam.k * .037 / s[2] * k), x = this.x; if (p[1] > .1) this.blob(p, .09 * k); x.fillStyle = '#f7f3e6'; x.beginPath(); x.arc(s[0], s[1], r, 0, 7); x.fill(); x.fillStyle = 'rgba(60,50,40,.28)'; x.beginPath(); x.arc(s[0], s[1], r, .3, 2.6); x.fill(); }
    net() { const x = this.x, w = this.w, h = this.h, s = w / 34; x.strokeStyle = 'rgba(16,20,24,.13)'; x.lineWidth = Math.max(1, w / 700); x.beginPath(); for (let i = -h; i < w + h; i += s) { x.moveTo(i, 0); x.lineTo(i + h, h); x.moveTo(i, h); x.lineTo(i + h, 0); } x.stroke(); }
  }
  const shade = (c, k) => { const v = G.hex(c); return `rgb(${v.map(q => Math.min(255, Math.round(q * k))).join()})`; };

  // ---------- 1球 ----------
  const MITT = [.05, .62, .72], REL = .605;
  // 投球の道。普通に落ちる線（base）と、実際の線
  // ・直球：途中までは普通の線と同じで、ミットの手前で離れて上へ行く。変化球：普通の直球の線から離れて、下と横へ落ちる
  function path(o, from, lefty) {
    const s = lefty ? -1 : 1, rise = [0, .30, .66][o.lv], fast = o.kind === 'fast', drop = [.30, .62, 1.05][o.lv], slip = [.16, .34, .58][o.lv], st = [.12, .34, .50][o.lv], end = fast ? [MITT[0], .92 - rise, MITT[2]] : [MITT[0] - slip * .5 * s, 1.36, MITT[2]], fall = u => .56 * u * (1 - u), base = u => { const p = mix3(from, end, u); p[1] += fall(u); return p; };
    const at = fast ? u => { const p = base(u); p[1] += rise * sm(.42, 1.02, u); return p; } : u => { const p = base(u), k = Math.pow(clamp((u - st) / (1 - st), 0, 1), 1.7); p[1] -= drop * k; p[0] += slip * s * k; return p; }; return { at, base, to: at(1) };
  }
  // 打球の道
  function fly(o, hit) { const a = o.side, th = o.ang * Math.PI / 180, H = o.dist * Math.tan(th) / 4 * (o.kind === 'line' ? .8 : 1); return u => { const d = o.dist * Math.pow(u, .92), y = hit[1] * (1 - u) + 4 * H * u * (1 - u) * (1 + .22 * (2 * u - 1)); return [hit[0] + Math.sin(a) * d, Math.max(.05, y), hit[2] - Math.cos(a) * d]; }; }
  const KIT = { hs: ['#23305c', '#8a2430', '#2a5a46', '#3c3f46', '#1d5f8a', '#7a4a1f', '#4a2f63', '#a03a1e'], univ: ['#1c3f73', '#6d1f38', '#3a2f63', '#1f5b4a', '#8a5a14', '#2f3440'], corp: ['#0f4c81', '#7a1f1f', '#205b46', '#8a4a12', '#38404c'], ind: ['#a0421c', '#24506b', '#5a3a70', '#2c6b3f'] }, colorOf = c => { const K = KIT[c.cat] || KIT.hs; return K[Math.floor(dice(c.id0 || c.id, 1) * K.length)]; }; // 学校・会社の色（架空）。顔の帽子の色とも同じ

  // 数字の札。押し終わったら show() で出す
  function reader(box, c, H, gl) {
    const pit = c.m === 'p', read = document.createElement('div'); read.className = `svr ${pit ? (c.hand === '左' && !gl ? 'svp l' : 'svp') : 'svb'}`; read.innerHTML = pit ? `<span class="gun"><small>スピードガン</small><b>---</b><i>km/h</i></span>` : `<dl><div><dt>角度</dt><dd>--</dd></div><div><dt>推定飛距離</dt><dd>--</dd></div><div><dt>滞空</dt><dd>--</dd></div></dl>`; box.appendChild(read);
    return () => { if (read.classList.contains('on')) return; read.classList.add('on'); if (pit) read.querySelector('b').textContent = H.kmh; else { const q = read.querySelectorAll('dd'); q[0].textContent = `${H.ang}°`; q[1].textContent = `${H.dist}m`; q[2].textContent = `${H.hang}秒`; } };
  }
  // box：置く場所。c：候補。o：{ n 何回目, fast, reduce, wood 木製, hint 手がかりの代わり, at { color, vs, time, fill } 球場の代わり, sound:{mitt, bat}, stop(止める手を渡す), sign 看板 }。返す：終わりを待つ約束（手がかり）
  // 立体の球場（js/career-gl.js）で見せる。使えない端末では、軽い絵で見せる
  let told = ''; // 簡易表示の理由は、最初の1回だけ出す
  async function play(box, c, o = {}) {
    const GL = root.CareerGL; if (!GL || o.step || o.flat) return flat(box, c, o); const H = o.hint || hint(c, o.n || 1), at = o.at || {}, metal = c.cat === 'hs' && !o.wood && !o.at, snd = o.sound || {}, TM = { hs: 'day', univ: 'day', corp: 'night', ind: 'sunset' }, FL = { hs: .10, univ: .26, corp: .22, ind: .07 }; let show = null, cut = null, want = 0; const stop = () => { want = 1; if (cut) cut(); }; box.addEventListener('click', stop); if (o.stop) o.stop(stop);
    const ph = at.photo && root.CareerShotStill && root.CareerShotStill.has(c, at.time); /* 海外の球場は、立体の端末でも写真のコマで見せる（国ごとの球場を作ってあるため） */ const ok = !ph && await GL.seat(box, H, c, { color: at.color || colorOf(c), vs: at.vs || '#5b616b', time: at.time || TM[c.cat] || 'day', fill: at.fill !== undefined ? at.fill : o.wood ? .05 : FL[c.cat] || .1, sign: { CF: o.sign || ['PLAY BALL', ''], LF: ['', ''], RF: ['', ''] }, rate: o.fast ? 3.2 : 1, reduce: o.reduce, show: () => { show = show || reader(box, c, H, 1); show(); }, mitt: snd.mitt, bat: lv => snd.bat && snd.bat(metal, lv), bind: f => { cut = f; if (want) f(); } }); if (!ok) { // 立体を出せないとき：前もって撮った写真のコマで見せる。写真が届かなければ、軽い絵
      const st = root.CareerShotStill, tm = at.time || TM[c.cat] || 'day'; let on = false; if (st && !want && st.has(c, tm)) { const why = ph ? '' : GL.note(); if (why && told !== why) { told = why; const e = document.createElement('p'); e.className = 'svn'; e.textContent = why; box.appendChild(e); } on = await st.play(box, c, H, { color: at.color || colorOf(c), time: tm, full: at.fill === 1, lead: at.lead, skin: at.skin, rate: o.fast ? 3.2 : 1, reduce: o.reduce, show: () => { show = show || reader(box, c, H, 1); show(); }, mitt: snd.mitt, bat: lv => snd.bat && snd.bat(metal, lv), bind: f => { cut = f; if (want) f(); } }); } box.removeEventListener('click', stop); if (on) { if (!show) reader(box, c, H, 1)(); } else if (!want) return flat(box, c, o); else reader(box, c, H)(); if (on && o.reduce) await new Promise(r => setTimeout(r, 500)); return H;
    } box.removeEventListener('click', stop); if (o.reduce) await new Promise(r => setTimeout(r, 500)); return H;
  }
  // 軽い絵（Canvas）
  function flat(box, c, o = {}) {
    const H = o.hint || hint(c, o.n || 1), at = o.at || {}, W = Math.max(260, box.clientWidth), Hh = Math.max(180, box.clientHeight), dpr = Math.min(2, root.devicePixelRatio || 1), cv = document.createElement('canvas'), pit = c.m === 'p', left = c.hand === '左', me = { main: at.color || colorOf(c) }, foe = { main: at.vs || '#54585f', body: '#cfd2d6' }, snd = o.sound || {}; cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); cv.className = 'svc'; box.prepend(cv); const P = new Park(cv, o.at ? (at.time === 'night' ? 'corp' : 'ind') : c.cat), asp = W / Hh, metal = c.cat === 'hs' && !o.wood && !o.at;
    const show = reader(box, c, H), why = root.CareerGL && !o.step ? root.CareerGL.note() : ''; if (why) { const e = document.createElement('p'); e.className = 'svn'; e.textContent = why; box.appendChild(e); }
    const T = pit ? { wind: .42, fly: .50, end: 1.55 } : { wind: .16, fly: .34, end: 1.75 }, rate = o.fast ? 3.2 : 1, trail = [], out = []; let from = null, road = null, hitT = 0, go = null, big = null, sounded = 0; const L = !pit && left ? -1 : 1;
    const wide = clamp(1.35 / asp, .8, 1.25), cam0 = [pit ? (left ? -1.25 : 1.25) : .95 * L * -1, 2.75, 7.6], cam1 = [-Math.sign(H.side) * 21, 8.5, 15];
    const frame = t => {
      const f = pit ? T.wind + T.fly : T.wind + T.fly, after = Math.max(0, t - f), bt = pit ? 0 : sm(0, .75, after), aim0 = [0, 1.0, -9], tan0 = .205 * wide; let aim = aim0, tan = tan0, camP = cam0; if (!pit && bt) { camP = mix3(cam0, cam1, bt); const mid = go ? go(.52) : aim0; aim = mix3(aim0, [mid[0] * .92, H.kind === 'fly' ? mid[1] * .60 : 3.4, mid[2] * .92], bt); tan = lerp(tan0, (H.kind === 'fly' ? .34 : .22) * wide, bt); }
      P.back(G.camera(camP, aim, tan, P.w, P.h, .5));
      const pp = t < T.wind ? lerp(pit ? .40 : .52, REL, t / T.wind) : Math.min(1, REL + (t - T.wind) * .5), pi = { x: 0, y: 18.3, gy: .25, h: 0, p: G.pose('pitch', { p: pp, rel: REL }, pit && left), role: 'p', kit: pit ? me : foe, glove: pit && left ? 'R' : 'L', far: 0 }, sw = pit ? (H.lv === 2 ? sm(.30, 1.05, (t - T.wind) / T.fly) * .5 + (after > 0 ? Math.min(.5, after) : 0) : 0) : (u => (u < .4 ? 0 : u < 1 ? lerp(0, .385, (u - .4) / .6) : Math.min(1, .385 + (u - 1) * T.fly * 1.5)))((t - T.wind) / T.fly), ba = { x: -.82 * (pit ? 1 : L), y: .1, h: Math.PI / 2 * (pit ? 1 : L), p: sw > .01 ? G.pose('swing', { p: sw }, !pit && L < 0) : G.pose('stance', { t: t * 1000 }, !pit && L < 0), role: 'b', kit: pit ? foe : me, bat: 1, lefty: !pit && L < 0 };
      const u = (t - T.wind) / T.fly, tgt = road ? road.to : MITT, mk = sm(.1, .8, u), aimM = pit ? [lerp(MITT[0], tgt[0], H.kind === 'brk' || !H.lv ? mk : 1), lerp(MITT[1], tgt[1], mk)] : MITT, ca = { x: 0, y: -1.25, h: Math.PI, p: G.pose('squatCatch', { aim: [-aimM[0], aimM[1] + .1] }), role: 'c', kit: pit ? me : foe, glove: 'L', mitt: [.92, 1.12, 1.36] }, fl = [[-7.5, 34], [8, 34]].map(([x, y]) => ({ x, y, h: Math.atan2(-x, y), p: G.pose('ready'), role: 'p', kit: pit ? me : foe, glove: 'L', far: 1 })); if (!pit) fl.push({ x: 3, y: 88, h: 0, p: G.pose(after > .2 && H.kind === 'fly' ? 'lookup' : 'ready'), role: 'p', kit: foe, glove: 'L', far: 1 });
      const order = [...fl, pi, ba, ca]; P.figs(order); if (t >= T.wind && !from) { from = [pit && left ? .42 : -.42, 1.78, -16.85]; road = path(pit ? H : { kind: 'fast', lv: 0 }, from, pit && left); }
      if (from && u <= 1) { if (pit) { const B = Array.from({ length: 30 }, (_, i) => road.base(i / 29 * Math.min(1, u + .02))); if (H.lv) P.dots(B, '#fff0c4', .75); } trail.push(road.at(clamp(u, 0, 1))); }
      const COL = pit ? (H.kind === 'fast' ? ['#e9d6a2', '#f0a33c', '#e2512a'] : ['#cfe0d8', '#4fb3a4', '#2f86c9'])[H.lv] : '#ef8f2f';
      if (pit) {
        const R = Array.from({ length: 34 }, (_, i) => road ? road.at(i / 33 * clamp(u, 0, 1)) : null).filter(Boolean); if (R.length && u > 0) { if (after && H.lv) P.dots(Array.from({ length: 30 }, (_, i) => road.base(i / 29)), '#fff0c4', .95); P.band(R, .05 + .012 * H.lv, COL, .85, .25); if (H.lv === 2) for (const s of [0, Math.PI]) P.band(R.map((p, i) => [p[0] + Math.cos(i * .9 + s) * .075, p[1] + Math.sin(i * .9 + s) * .075, p[2]]), .012, COL, .7, .2); P.ball(road.at(clamp(u, 0, 1)), 1.15); }
        if (u >= 1) { if (!sounded) { sounded = 1; if (snd.mitt) snd.mitt(H.kmh); } show(); }
      } else {
        if (u > 0 && u < 1 && road) P.ball(road.at(u)); if (u >= .985 && !go) { const hit = [.05 * L, .95, -.45]; go = fly(H, hit); if (!sounded) { sounded = 1; if (snd.bat) snd.bat(metal, H.lv); } }
        if (go) { const v = clamp(after / .92, 0, 1), k = 1 - Math.pow(1 - v, 1.6), R = Array.from({ length: 44 }, (_, i) => go(i / 43 * k)); P.band(R, .10, COL, .95, .55, P.w / 130); P.band(R, .035, '#f8d79a', .8, .4, P.w / 420); P.ball(go(k), 2.2); if (v >= .8) show(); }
      }
      P.net();
    };
    return new Promise(res => {
      let t = 0, last = 0, raf = 0, over = false, nf = 0, sum = 0; const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); for (; t < T.end; t += .1) frame(t); frame(T.end); show(); box.removeEventListener('click', tap); res(H); }, tap = () => end(); box.addEventListener('click', tap); if (o.stop) o.stop(end);
      if (o.reduce) { for (; t < T.end; t += .05) frame(t); show(); setTimeout(end, 500); return; } if (o.step) { o.step(d => { t = Math.min(T.end, t + d); frame(t); if (t >= T.end) end(); return t; }); return; }
      const f = now => { if (over) return; if (!box.isConnected) { over = true; res(H); return; } const d = last ? Math.min(.09, (now - last) / 1000) : .016; last = now; t += d * rate; const a = performance.now(); frame(Math.min(t, T.end)); const q = performance.now() - a; if (o.cost) o.cost.push(q); if (++nf <= 6) { sum += q; if (nf === 6 && sum / 6 > 17) P.size(Math.round(P.w * .6), Math.round(P.h * .6)); } /* 重い端末では、細かさを下げて続ける */ if (t >= T.end) return end(); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); setTimeout(() => { if (!over && document.hidden) end(); }, 4000);
    });
  }
  // 調査書を開いたときに、その選手の1球の写真を先に読む（立体で見せる端末では読まない）
  const ahead = c => { const GL = root.CareerGL, st = root.CareerShotStill; if (st && !(GL && GL.state() === 'ok')) st.ahead(c, { hs: 'day', univ: 'day', corp: 'night', ind: 'sunset' }[c.cat] || 'day'); };
  root.CareerShot = { play, ahead, hint, SAY, path, fly, dice, KIT, colorOf, REL, MITT };
})(window);
