// 「あの神プレーを体験しよう」の手元の形：グラブ・素手・腕・球。どれもコードだけで組み立てる（画像・外部モデルは使わない）
// ・面の数を抑えた、折り紙のような形。向きは、手首が原点、指先が +Y、手のひらが -Z（自分から見ると、手の甲が手前）
// ・左手のグラブは親指が +X、右手の素手は親指が -X
(function (root) {
  'use strict';
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
  const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return a.map(v => v / l); }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // 三角形をためて、1つの形にする。面ごとに、色をほんの少しだけ変える
  class Poly {
    constructor(seed = 7, vary = 0.07) { this.p = []; this.c = []; this.r = rng(seed); this.v = vary; }
    tri(a, b, c, col) { const k = 1 + (this.r() - 0.5) * this.v; this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(col[0] * k, col[1] * k, col[2] * k); }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    // 輪（点の並び）をつないで筒にする
    skin(rings, col, a = true, b = true) {
      const of = typeof col === 'function' ? col : () => col;
      for (let j = 0; j < rings.length - 1; j++) for (let k = 0, n = rings[j].length; k < n; k++) { const l = (k + 1) % n; this.quad(rings[j][k], rings[j][l], rings[j + 1][l], rings[j + 1][k], of(j, k)); }
      const cap = (R, c) => { const m = R.reduce((s, q) => add(s, q), [0, 0, 0]).map(v => v / R.length); for (let k = 0; k < R.length; k++) this.tri(m, R[k], R[(k + 1) % R.length], c); };
      if (a) cap(rings[0], of(0, 0)); if (b) cap(rings[rings.length - 1], of(rings.length - 2, 0));
    }
    // 折れ線に沿った筒。pts：[x, y, z, 横の太さ, 奥行き]。up は断面の「奥行き」の向き
    tube(pts, col, n = 6, up = [0, 0, 1], a = true, b = true, turn = 0) {
      const rings = pts.map((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)], d = nrm(sub(q, o)), x = nrm(crs(d, up)), z = crs(x, d), R = []; for (let k = 0; k < n; k++) { const t = (k + turn) / n * Math.PI * 2; R.push(add(add(p, x, Math.cos(t) * p[3]), z, Math.sin(t) * p[4])); } return R; });
      this.skin(rings, col, a, b);
    }
    // 2点を結ぶ細い帯（革ひも・網）
    strip(a, b, w, t, col, up = [0, 0, 1]) { this.tube([[...a, w / 2 * 1.3, t / 2 * 1.3], [...b, w / 2 * 1.3, t / 2 * 1.3]], col, 4, up, true, true, 0.5); }
    geo(T) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(this.c), 3)); return g; }
  }

  // グラブの面の反り：指先と左右の端ほど、手のひら側へ曲がる
  const cup = (x, y) => -2.6 * x * x - (y > 0.1 ? (y - 0.1) * (y - 0.1) * 2.6 : 0);
  function glove(T, color) {
    const P = new Poly(11, 0.09), L = hex(color), D = L.map(v => v * 0.66), I = L.map(v => v * 0.8), lace = mix(L, [0.93, 0.84, 0.66], 0.62), dark = [0.13, 0.10, 0.085];
    // 手のひら：手前（甲）と奥（ポケット）の2枚。奥は真ん中をくぼませる
    const nu = 8, nv = 5, half = v => 0.056 + 0.034 * Math.sin(Math.min(1, v * 1.5) * Math.PI / 2) - 0.012 * v * v, at = (i, j, front) => { const u = i / nu * 2 - 1, v = j / nv, x = u * half(v) - 0.008, y = -0.02 + v * 0.15; const e = Math.abs(u); return [x, y, cup(x, y) + (front ? -(0.010 + 0.024 * Math.pow(e, 1.8) * (1 - 0.55 * v * v) + 0.016 * (1 - v) * (1 - v)) : 0.020 * (1 - 0.55 * e * e))]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { P.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), L); P.quad(at(i, j, 1), at(i, j + 1, 1), at(i + 1, j + 1, 1), at(i + 1, j, 1), I); }
    for (let j = 0; j < nv; j++) for (const i of [0, nu]) P.quad(at(i, j), at(i, j + 1), at(i, j + 1, 1), at(i, j, 1), D);
    for (let i = 0; i < nu; i++) for (const j of [0, nv]) P.quad(at(i, j), at(i + 1, j), at(i + 1, j, 1), at(i, j, 1), D);
    // 指の4本：小指から人さし指。先へ行くほど細く、手のひら側へ反る
    const F = [[-0.074, -0.093, 0.226], [-0.036, -0.044, 0.262], [0.004, 0.004, 0.272], [0.043, 0.051, 0.264]], tips = [];
    F.forEach(([x0, x1, y1], n) => {
      const pts = []; for (let i = 0; i <= 5; i++) { const t = [0, 0.25, 0.5, 0.75, 0.93, 1.01][i], x = x0 + (x1 - x0) * t, y = 0.080 + (y1 - 0.080) * t, r = [0.0215, 0.0250, 0.0245, 0.0225, 0.0165, 0.0065][i]; pts.push([x, y, cup(x, y) - (i ? 0.005 : 0.012), r, r * 0.84]); } tips.push(pts);
      P.tube(pts, j => (j >= 3 ? L.map(v => v * 0.94) : L), 8, [0, 0, 1], false, true, 0.5);
    });
    // 親指
    const th = [[0.052, 0.012, -0.010, 0.030, 0.026], [0.098, 0.058, -0.026, 0.030, 0.026], [0.130, 0.116, -0.050, 0.026, 0.022], [0.143, 0.168, -0.076, 0.022, 0.019], [0.144, 0.192, -0.090, 0.016, 0.014], [0.143, 0.201, -0.096, 0.006, 0.006]];
    P.tube(th, j => (j === 3 ? L.map(v => v * 0.92) : L), 8, [0, 0, 1], true, true, 0.5);
    // 網：人さし指と親指のあいだ。上の横帯・縦2本・下の横帯。すき間から球が見える
    const ix = (t, k = 0) => { const a = tips[3], i = Math.min(3, Math.floor(t * 4)), f = Math.min(1, t * 4 - i); return [a[i][0] + (a[i + 1][0] - a[i][0]) * f + 0.017 + k, a[i][1] + (a[i + 1][1] - a[i][1]) * f, a[i][2] + (a[i + 1][2] - a[i][2]) * f - 0.006]; };
    const tx = t => { const i = Math.min(3, Math.floor(t * 4)), f = t * 4 - i; return [th[i][0] + (th[i + 1][0] - th[i][0]) * f - 0.014, th[i][1] + (th[i + 1][1] - th[i][1]) * f + 0.004, th[i][2] + (th[i + 1][2] - th[i][2]) * f - 0.004]; };
    const m = (a, b, t) => mix(a, b, t), top = [ix(0.93), tx(0.92)], low = [ix(0.42), tx(0.5)], crotch = [ix(0.08), tx(0.22)];
    P.strip(top[0], top[1], 0.030, 0.012, D); P.strip(low[0], low[1], 0.016, 0.009, D);
    for (const t of [0.30, 0.70]) P.strip(m(top[0], top[1], t), m(crotch[0], crotch[1], t), 0.018, 0.009, D);
    P.strip(m(top[0], top[1], 0.06), m(crotch[0], crotch[1], 0.4), 0.006, 0.006, lace); P.strip(m(top[0], top[1], 0.94), m(crotch[0], crotch[1], 0.6), 0.006, 0.006, lace);
    // 指と指を結ぶひも・土手のひも
    for (let n = 0; n < 3; n++) { const a = tips[n][3], b = tips[n + 1][3]; P.strip(add(a, [0.004, 0.002, 0.021]), add(b, [-0.004, 0.0, 0.021]), 0.007, 0.006, lace); P.strip(add(a, [0.004, 0.002, -0.020]), add(b, [-0.004, 0, -0.020]), 0.007, 0.006, lace); }
    for (let i = 1; i < nu; i++) { const a = at(i, 0), b = at(i, 0, 1); if (i % 2) P.strip(add(a, [0, 0.014, 0.002]), add(b, [0, 0.012, -0.002]), 0.007, 0.004, lace, [1, 0, 0]); }
    // 甲の開いた所と、手首のバンド
    const o = (x, y, k) => [x, y, cup(x, y) + 0.0215 + k]; const eye = [[-0.030, 0.052], [0.0, 0.040], [0.030, 0.052], [0.034, 0.080], [0.0, 0.092], [-0.034, 0.080]]; for (let i = 0; i < 6; i++) { const a = eye[i], b = eye[(i + 1) % 6]; P.tri(o(0, 0.066, 0.001), o(a[0], a[1], 0.001), o(b[0], b[1], 0.001), dark); P.strip(o(a[0], a[1], 0.001), o(b[0], b[1], 0.001), 0.006, 0.005, D); }
    { const band = []; for (let i = 0; i <= 8; i++) { const a = -1.75 + 3.5 * i / 8; band.push([Math.sin(a) * 0.066 - 0.006, 0.012 - 0.004 * Math.cos(a), Math.cos(a) * 0.040 - 0.012]); } for (let i = 0; i < 8; i++) { const a = band[i], b = band[i + 1], u = [0, 0.017, 0], out = q => nrm([q[0] + 0.006, 0, q[2] + 0.012]).map(v => v * 0.006); P.quad(add(a, u), add(b, u), sub(b, u), sub(a, u), D); const a2 = add(a, out(a)), b2 = add(b, out(b)); P.quad(add(a2, u), add(b2, u), sub(b2, u), sub(a2, u), D); P.quad(add(a, u), add(b, u), add(b2, u), add(a2, u), L); P.quad(sub(a, u), sub(b, u), sub(b2, u), sub(a2, u), L); } }
    return P.geo(T);
  }

  // 右の素手。curl：指の曲げ（0で伸ばす、1でにぎる）。spread：指の開き
  function hand(T, curl, spread, skin = '#c98f6b') {
    const P = new Poly(23, 0.05), C = hex(skin), S = C.map(v => v * 0.9), rot = (v, a) => [v[0], v[1] * Math.cos(a) + v[2] * Math.sin(a), v[2] * Math.cos(a) - v[1] * Math.sin(a)];
    P.tube([[0, -0.012, 0, 0.027, 0.020], [0.002, 0.012, 0, 0.032, 0.020], [0.003, 0.048, 0.001, 0.041, 0.0185], [0.002, 0.088, 0.001, 0.042, 0.015], [0.001, 0.098, 0, 0.038, 0.011]], C, 8, [0, 0, 1], true, true, 0.5);
    [[-0.0285, 0.090, 0.073, -0.09], [-0.0095, 0.095, 0.081, -0.02], [0.0098, 0.093, 0.075, 0.05], [0.0280, 0.085, 0.060, 0.13]].forEach(([x, y, l, sp], n) => {
      const c = Array.isArray(curl) ? curl[n] : curl, r = n === 3 ? 0.0088 : 0.0102; let p = [x, y, 0], a = -c * 0.75, pts = [[...p, r * 1.05, r]]; const side = sp * spread;
      for (const f of [0.44, 0.31, 0.25]) { const d = rot([Math.sin(side), Math.cos(side), 0], a); p = add(p, d, l * f); pts.push([...p, r * (f > 0.4 ? 0.98 : f > 0.3 ? 0.9 : 0.62), r * (f > 0.4 ? 0.95 : f > 0.3 ? 0.88 : 0.6)]); a -= c * 0.95; }
      P.tube(pts, j => (j === 2 ? S : C), 6, [1, 0, 0]);
    });
    const tc = curl[4] === undefined ? (Array.isArray(curl) ? 0.4 : curl) : curl[4]; let q = [-0.026, 0.020, -0.004]; const pts = [[...q, 0.014, 0.012]]; const base = tc > 0.9 ? 0.75 : 0.95 * (0.5 + 0.5 * spread) * (1 - 0.35 * tc); [[0.036, base, 0.25 + 0.5 * tc], [0.032, tc > 0.9 ? 0.05 : base * 0.7, 0.35 + 0.8 * tc], [0.024, tc > 0.9 ? -0.35 : base * 0.45, 0.35 + 0.9 * tc]].forEach(([l, sd, fw], i) => { q = add(q, nrm([-Math.sin(sd), Math.cos(sd), -fw]), l); pts.push([...q, [0.0118, 0.0105, 0.0066][i], [0.0108, 0.0098, 0.0062][i]]); }); P.tube(pts, C, 6, [0.4, 0, 1]);
    return P.geo(T);
  }

  // 腕：原点から +Y へ長さ1の筒（使うときに長さを合わせる）。先は手首側
  function arm(T, kind) {
    const P = new Poly(kind === 'fore' ? 31 : 37, 0.05), skin = hex('#c98f6b'), under = hex('#2b2f36'), jersey = hex('#ddd6c4');
    if (kind === 'fore') P.tube([[0, 0, 0, 0.040, 0.038], [0, 0.12, 0, 0.042, 0.040], [0, 0.34, 0, 0.041, 0.038], [0, 0.62, 0, 0.034, 0.031], [0, 0.86, 0, 0.0300, 0.0262], [0, 0.865, 0, 0.0262, 0.0220], [0, 1, 0, 0.0256, 0.0208]], j => (j < 4 ? under : j === 4 ? under.map(v => v * 0.8) : skin), 10, [0, 0, 1], false, true);
    else P.tube([[0, 0, 0, 0.075, 0.075], [0, 0.3, 0, 0.074, 0.072], [0, 0.66, 0, 0.071, 0.068], [0, 0.665, 0, 0.053, 0.050], [0, 1, 0, 0.048, 0.046]], j => (j < 2 ? jersey : j === 2 ? jersey.map(v => v * 0.7) : under), 10, [0, 0, 1], false, false);
    return P.geo(T);
  }
  // 足：もも・すね（長さ1の筒）と、スパイク（足首が原点、つま先が +Z）
  function leg(T, kind) {
    const P = new Poly(kind === 'shoe' ? 53 : 47, 0.05), pants = hex('#dad2bf'), sock = hex('#1f3f30'), ink = hex('#23252a');
    if (kind === 'thigh') P.tube([[0, 0, 0, 0.088, 0.092], [0, 0.4, 0, 0.080, 0.084], [0, 1, 0, 0.060, 0.064]], pants, 10, [0, 0, 1], false, false);
    else if (kind === 'shin') P.tube([[0, 0, 0, 0.060, 0.064], [0, 0.28, 0, 0.064, 0.068], [0, 0.52, 0, 0.056, 0.058], [0, 0.53, 0, 0.049, 0.052], [0, 0.8, 0, 0.040, 0.043], [0, 1, 0, 0.037, 0.041]], j => (j < 2 ? pants : j === 2 ? pants.map(v => v * 0.7) : sock), 10, [0, 0, 1], false, false);
    else { const r = (z, y0, y1, w) => [[-w, y0, z], [w, y0, z], [w * 1.04, y0 + 0.018, z], [w * 0.92, (y0 + y1) / 2 + 0.008, z], [w * 0.45, y1, z], [-w * 0.45, y1, z], [-w * 0.92, (y0 + y1) / 2 + 0.008, z], [-w * 1.04, y0 + 0.018, z]]; const cream = [0.86, 0.83, 0.75]; P.skin([r(-0.075, -0.085, -0.02, 0.026), r(-0.058, -0.088, 0.018, 0.038), r(0.0, -0.088, 0.022, 0.041), r(0.055, -0.088, -0.006, 0.043), r(0.115, -0.088, -0.028, 0.049), r(0.165, -0.086, -0.044, 0.043), r(0.195, -0.078, -0.058, 0.024)], (j, k) => (k === 0 ? ink.map(v => v * 0.7) : k === 1 || k === 7 ? cream : ink)); for (let i = 0; i < 4; i++) P.strip([-0.022, 0.012 - i * 0.013, 0.040 + i * 0.018], [0.022, 0.012 - i * 0.013, 0.040 + i * 0.018], 0.006, 0.005, cream, [0, 1, 0]); }
    return P.geo(T);
  }
  root.GreatPlayModels = { leg, Poly, glove, hand, arm, hex, rng, mix, add, sub, nrm, crs, len };
})(window);
