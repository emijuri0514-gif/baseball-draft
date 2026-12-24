// スカウト20年記：選手の体を、Canvas だけで立体に描く（WebGL も three.js も使わない）
// ・体の形と動きは、試合の立体表示と同じ部品（js/match-figure.js）。ここでは、点を動かして、面を1枚ずつ塗る
// ・使うところ：視察の「ネット裏の席」（js/career-shot.js）と、教え子カードの絵（js/career-cards.js）
(function (root) {
  'use strict';
  const F = root.MatchFigure, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), dark = (c, k) => c.map(v => v * k);
  // match-figure.js が作る入れ物の代わり（中身の配列だけを受け取る）
  const Attr = function (a, n) { this.array = a; this.itemSize = n; }, Box = function () { this.a = {}; this.setAttribute = (k, v) => { this.a[k] = v; }; this.setIndex = i => { this.i = i; }; }, FAKE = { InstancedBufferGeometry: Box, BufferAttribute: Attr, InstancedBufferAttribute: Attr };
  const geo = {}, body = d => geo[d] || (geo[d] = (g => ({ P: g.a.position.array, N: g.a.normal.array, B: g.a.aB.array, I: Uint32Array.from(g.i) }))(F.bodyGeometry(FAKE, d)));

  // 部位ごとの色。kit：{ main 帽子・袖の色, body 上下の色, line 脚の色 }、role：b 打者・p 投手・c 捕手
  function colors(k, role, skin) {
    const Z = F.Z, o = [], m = hex(k.main), b = hex(k.body || '#e9e4d8'), s = hex(skin || '#c98f68'), t = role === 'b' ? hex('#c99a5f') : role === 'c' ? hex('#7b4522') : hex('#a5662f'); o[Z.jersey] = b; o[Z.sleeve] = m; o[Z.skin] = s; o[Z.pants] = b; o[Z.shin] = role === 'c' ? m : dark(m, .85); o[Z.shoe] = [34, 34, 38]; o[Z.cap] = m; o[Z.hair] = [30, 25, 22]; o[Z.front] = role === 'c' ? m : b; o[Z.tool] = t; o[Z.trim] = m; o[Z.brim] = dark(m, .8); o[Z.face] = role === 'c' ? [48, 50, 56] : s; o[Z.flap] = role === 'b' ? m : null; return o;
  }
  // 顔の陰影（大きく描くときだけ）：帽子のつばの影・目・まゆ・鼻の横・口。返すのは明るさの倍率
  const soft = (a, b, v) => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };
  function feature(x, y, z) { if (z < .02) return 1; const u = Math.abs(x); let k = 1 - .34 * soft(1.640, 1.672, y); const e = Math.hypot((u - .031) / .0125, (y - 1.6455) / .0050); if (e < 1.5) k *= .24 + .76 * soft(.75, 1.5, e); if (u > .014 && u < .050 && Math.abs(y - 1.6625 + (u - .014) * .05) < .0032) k *= .42; const n = Math.hypot((u - .012) / .007, (y - 1.612) / .006); if (n < 1.4) k *= .62 + .38 * soft(.5, 1.4, n); if (u < .024 && Math.abs(y - 1.5845) < .0030) k *= .50; return k; }
  const mats = new Float32Array(F.BONES * 12);
  // カメラ：{ p 位置, r 右, u 上, f 奥, k 倍率（画面の高さの半分／tan）, cx, cy }
  function camera(pos, aim, tan, w, h, cy = .5) { const n = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, f = n([aim[0] - pos[0], aim[1] - pos[1], aim[2] - pos[2]]), r = n([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]].map(v => v); return { p: pos, f, r, u, k: h / 2 / tan, cx: w / 2, cy: h * cy, w, h }; }
  const project = (c, x, y, z) => { const a = x - c.p[0], b = y - c.p[1], d = z - c.p[2], D = a * c.f[0] + b * c.f[1] + d * c.f[2]; return [c.cx + (a * c.r[0] + b * c.r[1] + d * c.r[2]) * c.k / D, c.cy - (a * c.u[0] + b * c.u[1] + d * c.u[2]) * c.k / D, D]; };

  // 1枚の絵。選手だけを、透明な板に描く
  class Sheet {
    constructor(w, h) { this.cv = document.createElement('canvas'); this.size(w, h); }
    size(w, h) { this.w = this.cv.width = w; this.h = this.cv.height = h; this.x = this.cv.getContext('2d'); this.img = this.x.createImageData(w, h); this.d = new Uint32Array(this.img.data.buffer); this.z = new Float32Array(w * h); this.clear(); }
    clear() { this.d.fill(0); this.z.fill(0); }
    // f：{ x, y（奥が正）, h 向き, p 姿勢, role, kit, skin, lefty, bat, glove, mitt }。sun：光の向き。o：{ detail, rim ふちの光, tone 明るさ }
    fig(f, c, o = {}) {
      const g = body(o.detail || 1), P = g.P, N = g.N, B = g.B, I = g.I, n = P.length / 3, cs = Math.cos(f.h), sn = Math.sin(f.h), W = this.w, H = this.h, S = this.s && this.s.length >= n * 6 ? this.s : (this.s = new Float32Array(n * 6)), sun = o.sun || [.45, .75, .48], col = colors(f.kit, f.role, f.skin);
      F.solve(f.p, [cs, 0, sn, f.x, 0, 1, 0, f.gy || 0, -sn, 0, cs, -f.y], mats, 0, { glove: f.glove || null, mitt: f.mitt || null, bat: !!f.bat, lefty: !!f.lefty, capScale: f.role === 'b' || f.role === 'c' ? 1.09 : 1 });
      const c9 = [c.p[0], c.p[1], c.p[2]], R = c.r, U = c.u, E = c.f, K = c.k;
      for (let i = 0; i < n; i++) {
        const a = i * 3, b = i * 4, x = P[a], y = P[a + 1], z = P[a + 2], m1 = B[b] * 12, m2 = B[b + 1] * 12, w2 = B[b + 2], w1 = 1 - w2; let X = 0, Y = 0, Z0 = 0, A = 0, C = 0, D = 0; const nx = N[a], ny = N[a + 1], nz = N[a + 2];
        X = (mats[m1] * x + mats[m1 + 1] * y + mats[m1 + 2] * z + mats[m1 + 3]) * w1; Y = (mats[m1 + 4] * x + mats[m1 + 5] * y + mats[m1 + 6] * z + mats[m1 + 7]) * w1; Z0 = (mats[m1 + 8] * x + mats[m1 + 9] * y + mats[m1 + 10] * z + mats[m1 + 11]) * w1; A = (mats[m1] * nx + mats[m1 + 1] * ny + mats[m1 + 2] * nz) * w1; C = (mats[m1 + 4] * nx + mats[m1 + 5] * ny + mats[m1 + 6] * nz) * w1; D = (mats[m1 + 8] * nx + mats[m1 + 9] * ny + mats[m1 + 10] * nz) * w1;
        if (w2) { X += (mats[m2] * x + mats[m2 + 1] * y + mats[m2 + 2] * z + mats[m2 + 3]) * w2; Y += (mats[m2 + 4] * x + mats[m2 + 5] * y + mats[m2 + 6] * z + mats[m2 + 7]) * w2; Z0 += (mats[m2 + 8] * x + mats[m2 + 9] * y + mats[m2 + 10] * z + mats[m2 + 11]) * w2; A += (mats[m2] * nx + mats[m2 + 1] * ny + mats[m2 + 2] * nz) * w2; C += (mats[m2 + 4] * nx + mats[m2 + 5] * ny + mats[m2 + 6] * nz) * w2; D += (mats[m2 + 8] * nx + mats[m2 + 9] * ny + mats[m2 + 10] * nz) * w2; }
        const p = X - c9[0], q = Y - c9[1], r = Z0 - c9[2], d = p * E[0] + q * E[1] + r * E[2], s = i * 6, l = Math.hypot(A, C, D) || 1; S[s] = c.cx + (p * R[0] + q * R[1] + r * R[2]) * K / d; S[s + 1] = c.cy - (p * U[0] + q * U[1] + r * U[2]) * K / d; S[s + 2] = 1 / d; S[s + 3] = A / l; S[s + 4] = C / l; S[s + 5] = D / l;
      }
      const d32 = this.d, zb = this.z, rim = o.rim || 0, tone = o.tone || 1, amb = o.amb === undefined ? .42 : o.amb, warm = o.warm || [1.04, 1, .94];
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t] * 6, b = I[t + 1] * 6, e = I[t + 2] * 6, zone = B[I[t] * 4 + 3], base = col[zone], fc = o.face && zone === F.Z.face ? [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3] : null; if (!base) continue; const x0 = S[a], y0 = S[a + 1], x1 = S[b], y1 = S[b + 1], x2 = S[e], y2 = S[e + 1], area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!(Math.abs(area) > 1e-6) || S[a + 2] <= 0 || S[b + 2] <= 0 || S[e + 2] <= 0) continue;
        const X0 = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)), X1 = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2) - .5)), Y0 = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), Y1 = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2) - .5)), ia = 1 / area;
        for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
          const px = x + .5, py = y + .5, w0 = ((x1 - px) * (y2 - py) - (x2 - px) * (y1 - py)) * ia, w1 = ((x2 - px) * (y0 - py) - (x0 - px) * (y2 - py)) * ia, w2 = 1 - w0 - w1; if (w0 < 0 || w1 < 0 || w2 < 0) continue; const z = w0 * S[a + 2] + w1 * S[b + 2] + w2 * S[e + 2], i = y * W + x; if (z <= zb[i]) continue; zb[i] = z;
          let nx = w0 * S[a + 3] + w1 * S[b + 3] + w2 * S[e + 3], ny = w0 * S[a + 4] + w1 * S[b + 4] + w2 * S[e + 4], nz = w0 * S[a + 5] + w1 * S[b + 5] + w2 * S[e + 5]; const vw = -(nx * E[0] + ny * E[1] + nz * E[2]); if (vw < 0) { nx = -nx; ny = -ny; nz = -nz; } const L = Math.max(0, nx * sun[0] + ny * sun[1] + nz * sun[2]), sky = .5 + .5 * ny, k = (amb * (.55 + .45 * sky) + L * .78) * tone, rm = rim ? Math.pow(1 - Math.min(1, Math.abs(vw)), 3) * rim * (.4 + .6 * sky) * 255 : 0, q = fc ? feature(w0 * P[fc[0]] + w1 * P[fc[1]] + w2 * P[fc[2]], w0 * P[fc[0] + 1] + w1 * P[fc[1] + 1] + w2 * P[fc[2] + 1], w0 * P[fc[0] + 2] + w1 * P[fc[1] + 2] + w2 * P[fc[2] + 2]) : 1, r = base[0] * k * warm[0] * q + rm, gg = base[1] * k * warm[1] * q + rm, bb = base[2] * k * warm[2] * q + rm; d32[i] = 0xff000000 | ((bb > 255 ? 255 : bb) << 16) | ((gg > 255 ? 255 : gg) << 8) | (r > 255 ? 255 : r);
        }
      }
    }
    done() { this.x.putImageData(this.img, 0, 0); return this.cv; }
    // 手・バットの場所（直前に描いた選手のもの）。世界の座標
    spot(bone, p) { const m = bone * 12; return [mats[m] * p[0] + mats[m + 1] * p[1] + mats[m + 2] * p[2] + mats[m + 3], mats[m + 4] * p[0] + mats[m + 5] * p[1] + mats[m + 6] * p[2] + mats[m + 7], mats[m + 8] * p[0] + mats[m + 9] * p[1] + mats[m + 10] * p[2] + mats[m + 11]]; }
  }
  const pose = (kind, o, lefty) => { const q = F.MOVES[kind](o || {}); return lefty ? F.mirror(q) : q; };
  root.CareerFigure = { Sheet, camera, project, pose, hex };
})(window);
