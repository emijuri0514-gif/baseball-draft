// 試合の立体表示：選手の体。1つの形を全員で使い回し、骨の動きをテクスチャで渡して1回の命令でまとめて描く
// ・姿勢は「腰・背骨・頭の傾き」と「両手・両足をどこに置くか」で決める。ひじとひざの曲がりは、手足の位置から計算する
// ・顔や背番号は描かない（実在の選手の似顔や番号の間違いを避けるため）
(function (root) {
  'use strict';
  const BONES = 16, MAX = 30, ZONES = 14;
  const J = { hip: [0, 0.95, 0], chest: [0, 1.06, 0], neck: [0, 1.50, 0], SL: [0.185, 1.42, 0], EL: [0.2, 1.14, 0], WL: [0.205, 0.885, 0], HL: [0.095, 0.91, 0], KL: [0.1, 0.49, 0.01], AL: [0.1, 0.085, -0.01] };
  const mir = p => [-p[0], p[1], p[2]]; J.SR = mir(J.SL); J.ER = mir(J.EL); J.WR = mir(J.WL); J.HR = mir(J.HL); J.KR = mir(J.KL); J.AR = mir(J.AL);
  // 部位の色の番号
  const Z = { jersey: 0, sleeve: 1, skin: 2, pants: 3, shin: 4, shoe: 5, cap: 6, hair: 7, front: 8, tool: 9, trim: 10, brim: 11, face: 12, flap: 13 };

  function bodyGeometry(THREE, detail = 1) {
    const sg = n => Math.max(5, Math.round(n * detail)); // 俯瞰と影では、輪の数を減らして軽くする
    const P = [], B = [], I = [];
    // 輪を積み上げて筒を作る。ring: { c:中心, r:[横, 前後], b:[骨1, 骨2, 骨2の重み], z:色, ex:角ばり }
    const loft = (rings, seg = 14, capA = true, capB = true, zf) => { seg = sg(seg);
      const start = P.length / 3; rings.forEach(R => { for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = R.ex || 1, x = Math.sign(c) * Math.pow(Math.abs(c), e) * R.r[0], y = Math.sign(s) * Math.pow(Math.abs(s), e) * R.r[1]; const ux = R.u || [1, 0, 0], uz = R.v || [0, 0, 1]; P.push(R.c[0] + ux[0] * x + uz[0] * y, R.c[1] + ux[1] * x + uz[1] * y, R.c[2] + ux[2] * x + uz[2] * y); B.push(R.b[0], R.b[1], R.b[2], zf ? zf(R, c, s) : R.z); } });
      for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < seg; k++) { const a = start + j * seg + k, b = start + j * seg + (k + 1) % seg; I.push(a, a + seg, b, b, a + seg, b + seg); }
      const cap = (j, up) => { const R = rings[j], c = P.length / 3; P.push(...R.c); B.push(R.b[0], R.b[1], R.b[2], R.z); for (let k = 0; k < seg; k++) { const a = start + j * seg + k, b = start + j * seg + (k + 1) % seg; if (up) I.push(a, c, b); else I.push(b, c, a); } }; if (capA) cap(0, false); if (capB) cap(rings.length - 1, true);
    };
    const ell = (c, r, bone, z, seg = 14, n = 8, y0 = -1, y1 = 1, zf) => { n = Math.max(3, Math.round(n * Math.min(1, detail * 1.3))); const rings = []; for (let i = 0; i <= n; i++) { const t = y0 + (y1 - y0) * i / n, q = Math.sin(t * Math.PI / 2), k = Math.sqrt(Math.max(0, 1 - q * q)); rings.push({ c: [c[0], c[1] + q * r[1], c[2]], r: [r[0] * k + 1e-4, r[2] * k + 1e-4], b: [bone, bone, 0], z }); } loft(rings, seg, true, true, zf); };
    // 胴（ズボン → ベルト → 上着）。前側だけ色を変えられる（捕手・球審の胸当て）
    const r = (y, x, d, b, z, dz = 0, ex = 0.86) => ({ c: [0, y, dz], r: [x, d], b, z, ex });
    loft([r(0.80, 0.150, 0.082, [0, 0, 0], Z.pants), r(0.87, 0.168, 0.112, [0, 0, 0], Z.pants), r(0.94, 0.176, 0.13, [0, 0, 0], Z.pants), r(1.0, 0.168, 0.122, [0, 1, 0.3], Z.pants), r(1.012, 0.166, 0.121, [0, 1, 0.35], Z.hair), r(1.05, 0.164, 0.12, [0, 1, 0.5], Z.hair), r(1.044, 0.176, 0.13, [0, 1, 0.5], Z.jersey), r(1.09, 0.174, 0.13, [0, 1, 0.75], Z.jersey), r(1.17, 0.176, 0.128, [1, 1, 0], Z.jersey), r(1.27, 0.19, 0.133, [1, 1, 0], Z.jersey, 0.004), r(1.36, 0.2, 0.132, [1, 1, 0], Z.jersey, 0.002), r(1.425, 0.188, 0.118, [1, 1, 0], Z.jersey, -0.004), r(1.468, 0.15, 0.1, [1, 1, 0], Z.jersey, -0.01, 0.95), r(1.497, 0.085, 0.078, [1, 1, 0], Z.jersey, -0.012, 1), r(1.505, 0.066, 0.066, [1, 1, 0], Z.jersey, -0.012, 1), r(1.505, 0.064, 0.063, [1, 2, 0.3], Z.skin, -0.012, 1), r(1.55, 0.059, 0.061, [1, 2, 0.7], Z.skin, -0.006, 1), r(1.60, 0.055, 0.06, [2, 2, 0], Z.skin, 0.0, 1)], 20);
    // 頭・髪・帽子
    ell([0, 1.643, 0.014], [0.079, 0.118, 0.095], 2, Z.face, 16, 10, -1, 1, (R, c, s) => (s > -0.25 ? Z.face : Z.skin)); ell([0, 1.654, -0.022], [0.082, 0.106, 0.09], 2, Z.hair, 16, 8, -0.3, 0.7);
    for (const s of [1, -1]) ell([s * 0.083, 1.63, 0.012], [0.017, 0.056, 0.044], 15, Z.flap, 10, 6); // 打者のヘルメットの耳当て（投手側だけ残す）
    ell([0, 1.686, 0.002], [0.0945, 0.098, 0.111], 15, Z.cap, 18, 7, -0.06, 1);
    { const s0 = P.length / 3, n = detail < 1 ? 5 : 11; for (const [k, y] of [[0, 1.678], [1, 1.67]]) for (let i = 0; i <= n; i++) { const a = -1.12 + 2.24 * i / n, sx = Math.sin(a), cz = Math.cos(a); P.push(sx * 0.093, y, 0.0 + cz * 0.109); B.push(15, 15, 0, Z.brim); P.push(sx * 0.098, y - 0.02 - 0.012 * sx * sx, 0.02 + Math.pow(cz, 0.75) * 0.178); B.push(15, 15, 0, Z.brim); } const w = 2 * (n + 1); for (let i = 0; i < n; i++) { const a = s0 + i * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); I.push(a + w, a + w + 2, a + w + 1, a + w + 2, a + w + 3, a + w + 1); } }
    // 腕と脚
    for (const s of [1, -1]) {
      const m = p => (s > 0 ? p : mir(p)), bu = s > 0 ? 3 : 5, bf = bu + 1, bt = s > 0 ? 7 : 9, bs = bt + 1, bft = s > 0 ? 11 : 12, q = (c, a, d, b, z) => ({ c: m(c), r: [a, d], b, z });
      loft([q([0.148, 1.452, -0.004], 0.052, 0.064, [1, bu, 0.2], Z.jersey), q([0.186, 1.438, 0], 0.062, 0.071, [bu, 1, 0.35], Z.jersey), q([0.195, 1.395, 0], 0.064, 0.071, [bu, bu, 0], Z.jersey), q([0.197, 1.3, 0], 0.063, 0.069, [bu, bu, 0], Z.jersey), q([0.199, 1.212, 0], 0.0622, 0.067, [bu, bf, 0.08], Z.jersey), q([0.199, 1.211, 0], 0.0622, 0.067, [bu, bf, 0.08], Z.trim), q([0.199, 1.184, 0], 0.061, 0.066, [bu, bf, 0.1], Z.trim), q([0.199, 1.184, 0], 0.045, 0.047, [bu, bf, 0.15], Z.sleeve), q([0.2, 1.14, 0], 0.042, 0.045, [bu, bf, 0.5], Z.sleeve), q([0.201, 1.07, 0.002], 0.044, 0.045, [bf, bf, 0], Z.sleeve), q([0.203, 0.97, 0], 0.036, 0.037, [bf, bf, 0], Z.sleeve), q([0.204, 0.9, 0], 0.029, 0.03, [bf, bf, 0], Z.sleeve), q([0.204, 0.9, 0], 0.027, 0.03, [bf, bf, 0], Z.skin), q([0.205, 0.86, 0.004], 0.033, 0.044, [bf, bf, 0], Z.skin), q([0.205, 0.81, 0.008], 0.03, 0.042, [bf, bf, 0], Z.skin), q([0.205, 0.775, 0.01], 0.016, 0.026, [bf, bf, 0], Z.skin)], 12);
      loft([q([0.086, 0.945, 0], 0.082, 0.1, [0, bt, 0.45], Z.pants), q([0.098, 0.86, 0.002], 0.09, 0.103, [bt, 0, 0.18], Z.pants), q([0.1, 0.74, 0.004], 0.083, 0.094, [bt, bt, 0], Z.pants), q([0.1, 0.6, 0.006], 0.068, 0.077, [bt, bt, 0], Z.pants), q([0.1, 0.52, 0.01], 0.061, 0.068, [bt, bs, 0.28], Z.pants), q([0.1, 0.46, 0.008], 0.059, 0.065, [bs, bt, 0.28], Z.pants), q([0.1, 0.4, -0.002], 0.058, 0.065, [bs, bs, 0], Z.pants), q([0.1, 0.392, -0.002], 0.053, 0.061, [bs, bs, 0], Z.shin), q([0.1, 0.32, -0.008], 0.055, 0.064, [bs, bs, 0], Z.shin), q([0.1, 0.2, -0.008], 0.045, 0.05, [bs, bs, 0], Z.shin), q([0.1, 0.1, -0.008], 0.038, 0.042, [bs, bft, 0.3], Z.shin)], 14);
      const ft = (z, y, a, d) => ({ c: m([0.1, y, z]), r: [a, d], u: [1, 0, 0], v: [0, 1, 0], b: [bft, bft, 0], z: Z.shoe }); const fr = [ft(-0.085, 0.052, 0.018, 0.022), ft(-0.075, 0.056, 0.036, 0.048), ft(-0.03, 0.06, 0.042, 0.058), ft(0.05, 0.05, 0.046, 0.046), ft(0.13, 0.036, 0.048, 0.034), ft(0.18, 0.03, 0.036, 0.026), ft(0.2, 0.028, 0.012, 0.012)]; if (true) loft(fr, 12);
    }
    // グラブ（左手の位置に作り、使う手へ動かす）とバット
    ell([0.205, 0.775, 0.03], [0.055, 0.125, 0.1], 13, Z.tool, 12, 7); loft([[0, 0.012, 0.022], [0.02, 0.012, 0.022], [0.03, 0.012, 0.0135], [0.3, 0, 0.0135], [0.45, 0, 0.018], [0.6, 0, 0.029], [0.78, 0, 0.0335], [0.84, 0, 0.032], [0.865, 0, 0.02]].map(([y, _, rr]) => ({ c: [0, y, 0], r: [rr, rr], b: [14, 14, 0], z: Z.tool })), 10);
    // 法線：同じ場所の点はまとめて、なめらかに
    const n = P.length / 3, N = new Float32Array(n * 3), key = {}, id = new Int32Array(n); for (let i = 0; i < n; i++) { const k = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]].map(v => Math.round(v * 5000)).join(); id[i] = key[k] === undefined ? (key[k] = i) : key[k]; }
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], g = (i, j) => P[i * 3 + j], u = [0, 1, 2].map(j => g(b, j) - g(a, j)), w = [0, 1, 2].map(j => g(c, j) - g(a, j)), f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const v of [a, b, c]) for (let j = 0; j < 3; j++) N[id[v] * 3 + j] += f[j]; }
    for (let i = 0; i < n; i++) { const s = id[i] * 3, l = Math.hypot(N[s], N[s + 1], N[s + 2]) || 1; if (id[i] === i) { N[s] /= l; N[s + 1] /= l; N[s + 2] /= l; } } for (let i = 0; i < n; i++) if (id[i] !== i) for (let j = 0; j < 3; j++) N[i * 3 + j] = N[id[i] * 3 + j];
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(B), 4)); g.setIndex(I); const fi = new Float32Array(MAX); for (let i = 0; i < MAX; i++) fi[i] = i; g.setAttribute('aF', new THREE.InstancedBufferAttribute(fi, 1)); g.instanceCount = 0; g.tris = I.length / 3; return g;
  }

  // ---------- 小さな行列（3×4、行ごと） ----------
  const mul = (A, B) => { const o = new Array(12); for (let i = 0; i < 3; i++) { const a = A[i * 4], b = A[i * 4 + 1], c = A[i * 4 + 2]; o[i * 4] = a * B[0] + b * B[4] + c * B[8]; o[i * 4 + 1] = a * B[1] + b * B[5] + c * B[9]; o[i * 4 + 2] = a * B[2] + b * B[6] + c * B[10]; o[i * 4 + 3] = a * B[3] + b * B[7] + c * B[11] + A[i * 4 + 3]; } return o; };
  const ap = (A, p) => [A[0] * p[0] + A[1] * p[1] + A[2] * p[2] + A[3], A[4] * p[0] + A[5] * p[1] + A[6] * p[2] + A[7], A[8] * p[0] + A[9] * p[1] + A[10] * p[2] + A[11]];
  const rx = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }, ry = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }, rz = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; };
  const about = (R, from, to) => { const p = ap([...R.slice(0, 3), 0, ...R.slice(4, 7), 0, ...R.slice(8, 11), 0], from); return [R[0], R[1], R[2], to[0] - p[0], R[4], R[5], R[6], to[1] - p[1], R[8], R[9], R[10], to[2] - p[2]]; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // a の向きを b の向きへ回す
  const align = (a, b) => { a = nrm(a); b = nrm(b); const v = crs(a, b), c = dot(a, b); if (c < -0.9999) return rz(Math.PI); const k = 1 / (1 + c); return [v[0] * v[0] * k + c, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], 0, v[1] * v[0] * k + v[2], v[1] * v[1] * k + c, v[1] * v[2] * k - v[0], 0, v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], v[2] * v[2] * k + c, 0]; };
  // 付け根 S から先 W へ。曲がる側は pole
  function limb(S, W, l1, l2, pole) { let d = sub(W, S), L = len(d); const mx = (l1 + l2) * 0.995; if (L > mx) { d = d.map(v => v * mx / L); L = mx; W = [S[0] + d[0], S[1] + d[1], S[2] + d[2]]; } if (L < 0.08) L = 0.08; const u = nrm(d), a = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); let p = sub(pole, u.map(v => v * dot(pole, u))); p = nrm(p); return { E: [S[0] + u[0] * a + p[0] * h, S[1] + u[1] * a + p[1] * h, S[2] + u[2] * a + p[2] * h], W }; }
  const L1 = len(sub(J.EL, J.SL)), L2 = len(sub(J.WL, J.EL)), T1 = len(sub(J.KL, J.HL)), T2 = len(sub(J.AL, J.KL));

  // ---------- 姿勢 ----------
  // [腰x,y,z, 腰の前傾,向き,横傾き, 背の前傾,ひねり,横傾き, 頭の上下,向き, 左手xyz, 右手xyz, 左足xyz つま先,向き, 右足xyz つま先,向き, バットの向きxyz]
  const K = { hip: 0, hr: 3, sp: 6, hd: 9, L: 11, R: 14, fL: 17, fR: 22, bat: 27, gl: 30, two: 32, el: 33, N: 35 };
  const CARRY = [0, -0.93, 0.36]; // バットを片手に下げる向き
  const pose = o => { const p = new Float32Array(K.N); const s = (k, v) => v && p.set(v, k); s(K.hip, o.hip); s(K.hr, o.hr); s(K.sp, o.sp); s(K.hd, o.hd); s(K.L, o.L); s(K.R, o.R); s(K.fL, o.fL); s(K.fR, o.fR); s(K.bat, o.bat || CARRY); s(K.gl, o.gl); p[K.two] = o.bat ? 1 : 0; s(K.el, o.el); return p; };
  const mirror = p => { const o = new Float32Array(p); const sw = (a, b, n) => { for (let i = 0; i < n; i++) { o[a + i] = p[b + i]; o[b + i] = p[a + i]; } }; sw(K.L, K.R, 3); sw(K.fL, K.fR, 5); sw(K.el, K.el + 1, 1); for (const i of [0, 4, 5, 7, 8, 10, K.L, K.R, K.fL, K.fL + 4, K.fR, K.fR + 4, K.bat]) o[i] = -o[i]; return o; };
  const lerpP = (a, b, t, o) => { o = o || new Float32Array(K.N); for (let i = 0; i < K.N; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };
  // 決めた姿勢のあいだを、止まらずになめらかにつなぐ（行きすぎない曲線）
  const slope = (a, b) => (a * b <= 0 ? 0 : 2 * a * b / (a + b));
  const keys = (L, t, o) => {
    o = o || new Float32Array(K.N); let i = 0; while (i < L.length - 2 && t > L[i + 1][0]) i++;
    const A = L[i][1], B = L[i + 1][1], P = i ? L[i - 1][1] : A, Q = i + 2 < L.length ? L[i + 2][1] : B, h = L[i + 1][0] - L[i][0], h0 = i ? L[i][0] - L[i - 1][0] : 1, h2 = i + 2 < L.length ? L[i + 2][0] - L[i + 1][0] : 1, u = Math.min(1, Math.max(0, (t - L[i][0]) / h)), u2 = u * u, u3 = u2 * u;
    for (let k = 0; k < K.N; k++) { const d = (B[k] - A[k]) / h, m = slope((A[k] - P[k]) / h0, d) * h, n = slope(d, (Q[k] - B[k]) / h2) * h; o[k] = (2 * u3 - 3 * u2 + 1) * A[k] + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * B[k] + (u3 - u2) * n; } return o;
  };
  const stand = pose({ hip: [0, 0.945, 0], sp: [0.04, 0, 0], hd: [0.02, 0], L: [0.27, 0.87, 0.06], R: [-0.27, 0.87, 0.06], fL: [0.13, 0.085, 0, 0, 0.2], fR: [-0.13, 0.085, -0.02, 0, -0.2] });
  const ready = pose({ hip: [0, 0.76, -0.14], hr: [0.34, 0, 0], sp: [0.42, 0, 0], hd: [-0.5, 0], L: [0.2, 0.58, 0.42], R: [-0.2, 0.58, 0.42], fL: [0.31, 0.085, 0.02, 0, 0.25], fR: [-0.31, 0.085, -0.02, 0, -0.25] });
  const ease2 = pose({ hip: [0, 0.89, -0.04], hr: [0.12, 0, 0], sp: [0.2, 0, 0], hd: [-0.22, 0], L: [0.22, 0.86, 0.2], R: [-0.22, 0.86, 0.2], fL: [0.2, 0.085, 0.03, 0, 0.2], fR: [-0.2, 0.085, -0.03, 0, -0.2] });
  const squat = pose({ hip: [0, 0.43, -0.16], hr: [0.14, 0, 0], sp: [0.26, 0, 0], hd: [-0.24, 0], L: [0.05, 0.52, 0.5], R: [-0.22, 0.44, -0.06], gl: [1, 0.35], fL: [0.27, 0.1, 0.07, 0.25, 0.5], fR: [-0.27, 0.1, 0.03, 0.25, -0.5] });
  const crouch = pose({ hip: [0, 0.74, -0.2], hr: [0.36, 0, 0], sp: [0.28, 0, 0], hd: [-0.42, 0], L: [0.22, 0.56, 0.12], R: [-0.22, 0.56, 0.12], fL: [0.25, 0.085, 0.08, 0, 0.3], fR: [-0.25, 0.085, -0.08, 0, -0.3] });
  const PITCH = [
    [0, pose({ hip: [0, 0.93, 0], hr: [0, -1.45, 0], sp: [0.08, 0, 0], hd: [0.02, 1.3], L: [-0.3, 1.2, 0.05], R: [-0.3, 1.18, -0.01], fL: [-0.03, 0.085, 0.26, 0, -1.45], fR: [0, 0.085, -0.04, 0, -1.5] })],
    [0.29, pose({ hip: [0, 0.94, -0.04], hr: [-0.06, -1.74, 0], sp: [0.08, 0.02, 0], hd: [0.02, 1.42], L: [-0.27, 1.28, 0.02], R: [-0.27, 1.26, -0.05], fL: [-0.36, 0.64, 0.05, 0.5, -1.7], fR: [0, 0.085, -0.04, 0, -1.5] })],
    [0.42, pose({ hip: [0.01, 0.8, 0.36], hr: [0.04, -1.58, 0.1], sp: [0.02, -0.16, -0.06], hd: [0.05, 1.4], L: [-0.02, 1.16, 0.82], R: [-0.22, 0.86, -0.2], fL: [-0.06, 0.2, 0.86, 0, -1.0], fR: [0, 0.09, -0.03, 0.05, -1.5], el: [0.5, 0.4] })],
    [0.515, pose({ hip: [0.02, 0.69, 0.82], hr: [0.02, -0.92, 0.04], sp: [-0.12, -0.36, 0], hd: [0, 1.06], L: [0.14, 1.16, 1.28], R: [-0.25, 1.45, 0.40], fL: [0.05, 0.085, 1.42, 0, -0.12], fR: [-0.01, 0.13, 0.0, 0.6, -1.4], el: [0.4, 1] })],
    [0.572, pose({ hip: [0.02, 0.69, 0.93], hr: [0.08, -0.16, 0.02], sp: [-0.24, -0.26, 0.05], hd: [0.02, 0.36], L: [0.34, 1.02, 1.2], R: [-0.44, 1.36, 0.7], fL: [0.05, 0.085, 1.42, 0, 0], fR: [-0.03, 0.19, 0.06, 0.9, -1.1], el: [0.2, 1] })],
    [0.61, pose({ hip: [0.02, 0.7, 1.0], hr: [0.24, 0.2, 0], sp: [0.2, 0.22, 0.2], hd: [-0.3, -0.16], L: [0.3, 0.98, 1.1], R: [-0.4, 1.52, 1.44], fL: [0.05, 0.085, 1.42, 0, 0], fR: [-0.06, 0.28, 0.16, 1.05, -0.8], el: [0, 0.9] })],
    [0.655, pose({ hip: [0.03, 0.71, 1.06], hr: [0.44, 0.46, 0], sp: [0.5, 0.36, 0.1], hd: [-0.6, -0.42], L: [0.38, 0.88, 1.0], R: [0.06, 0.96, 1.78], fL: [0.05, 0.085, 1.42, 0, 0], fR: [-0.16, 0.46, 0.28, 1.2, -0.5], el: [0, 0.3] })],
    [0.72, pose({ hip: [0.04, 0.73, 1.1], hr: [0.56, 0.56, 0], sp: [0.64, 0.38, 0], hd: [-0.78, -0.55], L: [0.4, 0.84, 0.92], R: [0.34, 0.58, 1.56], fL: [0.05, 0.085, 1.42, 0, 0], fR: [-0.3, 0.56, 0.52, 1.2, -0.3] })],
    [0.86, pose({ hip: [0.0, 0.78, 1.14], hr: [0.38, 0.2, 0], sp: [0.46, 0.1, 0], hd: [-0.62, -0.2], L: [0.28, 0.74, 1.42], R: [0.04, 0.68, 1.54], fL: [0.1, 0.085, 1.42, 0, 0.1], fR: [-0.36, 0.2, 1.05, 0.3, -0.2] })],
    [1, pose({ hip: [0, 0.8, 1.12], hr: [0.28, 0, 0], sp: [0.36, 0, 0], hd: [-0.44, 0], L: [0.2, 0.66, 1.5], R: [-0.2, 0.64, 1.48], fL: [0.24, 0.085, 1.34, 0, 0.2], fR: [-0.3, 0.085, 1.16, 0, -0.2] })]
  ];
  const stance = pose({ hip: [-0.02, 0.85, -0.08], hr: [0.14, -0.1, 0], sp: [0.24, -0.2, 0], hd: [-0.05, 1.36], L: [-0.2, 1.3, 0.24], R: [-0.27, 1.37, 0.19], fL: [0.36, 0.085, 0.02, 0, 0.35], fR: [-0.36, 0.085, -0.02, 0, 0], bat: [-0.34, 0.86, -0.36] });
  const SWING = [
    [0, stance],
    [0.13, pose({ hip: [-0.1, 0.86, -0.08], hr: [0.12, -0.3, 0], sp: [0.2, -0.34, 0], hd: [-0.05, 1.5], L: [-0.3, 1.32, 0.18], R: [-0.36, 1.38, 0.12], fL: [0.32, 0.2, 0.05, 0.2, 0.2], fR: [-0.36, 0.085, -0.02, 0, 0], bat: [-0.1, 0.86, -0.5] })],
    [0.25, pose({ hip: [0.02, 0.83, -0.05], hr: [0.12, 0.2, 0], sp: [0.2, -0.16, 0], hd: [-0.02, 1.2], L: [-0.16, 1.18, 0.26], R: [-0.24, 1.22, 0.2], fL: [0.54, 0.085, 0.05, 0, 0.6], fR: [-0.36, 0.09, -0.02, 0.1, 0.4], bat: [-0.72, 0.42, -0.55] }), 2],
    [0.38, pose({ hip: [0.1, 0.83, 0], hr: [0.08, 1.05, 0], sp: [0.16, 0.3, 0], hd: [0.1, 0.3], L: [0.24, 0.93, 0.5], R: [0.16, 0.95, 0.47], fL: [0.54, 0.085, 0.05, 0, 0.8], fR: [-0.32, 0.12, 0, 0.5, 0.9], bat: [0.18, -0.14, 0.97] }), 1],
    [0.48, pose({ hip: [0.12, 0.84, 0], hr: [0.05, 1.32, 0], sp: [0.08, 0.5, 0], hd: [0.02, 0.0], L: [0.58, 1.10, 0.30], R: [0.53, 1.10, 0.36], el: [0.3, 0.5], fL: [0.54, 0.085, 0.05, 0, 0.9], fR: [-0.3, 0.14, 0, 0.7, 1.1], bat: [0.95, 0.1, -0.1] }), 1],
    [0.64, pose({ hip: [0.12, 0.86, 0], hr: [0, 1.5, 0], sp: [-0.04, 0.72, 0], hd: [0.0, -0.4], L: [0.46, 1.42, -0.30], R: [0.49, 1.39, -0.15], el: [0.6, 0.8], fL: [0.54, 0.085, 0.05, 0, 1.0], fR: [-0.28, 0.15, 0.02, 0.8, 1.2], bat: [-0.1, 0.32, -0.94] }), 3],
    [1, pose({ hip: [0.12, 0.88, 0], hr: [0, 1.5, 0], sp: [-0.04, 0.6, 0], hd: [0.0, -0.4], L: [0.43, 1.40, -0.34], R: [0.47, 1.37, -0.20], el: [0.6, 0.8], fL: [0.54, 0.085, 0.05, 0, 1.0], fR: [-0.24, 0.12, 0.04, 0.6, 1.2], bat: [-0.5, 0.12, -0.85] })]
  ];
  const THROW = [
    [0, pose({ hip: [0, 0.86, 0], hr: [0.05, -1.15, 0], sp: [0.05, -0.2, 0], hd: [0, 1.2], L: [0.12, 1.3, 0.56], R: [-0.36, 1.36, -0.3], el: [0.3, 1], fL: [0.1, 0.16, 0.34, 0, -0.5], fR: [-0.08, 0.085, -0.14, 0, -1.3] })],
    [0.34, pose({ hip: [0, 0.8, 0.3], hr: [0.1, -0.5, 0], sp: [-0.05, -0.3, 0], hd: [0, 0.6], L: [0.28, 1.16, 0.62], R: [-0.44, 1.5, 0.02], el: [0.2, 1], fL: [0.12, 0.085, 0.82, 0, -0.1], fR: [-0.08, 0.1, -0.12, 0.4, -1.1] }), 2],
    [0.46, pose({ hip: [0, 0.82, 0.42], hr: [0.26, 0.15, 0], sp: [0.24, 0.3, 0.1], hd: [-0.3, -0.1], L: [0.34, 1.0, 0.4], R: [-0.36, 1.62, 0.84], el: [0, 0.8], fL: [0.12, 0.085, 0.82, 0, 0], fR: [-0.1, 0.2, -0.02, 0.9, -0.6] }), 1],
    [0.66, pose({ hip: [0, 0.82, 0.52], hr: [0.42, 0.4, 0], sp: [0.4, 0.25, 0], hd: [-0.6, -0.4], L: [0.36, 0.92, 0.3], R: [0.22, 0.7, 1.0], fL: [0.12, 0.085, 0.82, 0, 0], fR: [-0.22, 0.4, 0.22, 1.0, -0.3] }), 3],
    [1, pose({ hip: [0, 0.88, 0.4], hr: [0.14, 0, 0], sp: [0.18, 0, 0], hd: [-0.2, 0], L: [0.22, 0.9, 0.66], R: [-0.2, 0.88, 0.62], fL: [0.16, 0.085, 0.6, 0, 0.1], fR: [-0.2, 0.085, 0.3, 0, -0.1] })]
  ];
  const scoop = pose({ hip: [0, 0.52, -0.16], hr: [0.62, 0, 0], sp: [0.62, 0, 0], hd: [-0.7, 0], L: [0.08, 0.16, 0.56], R: [-0.1, 0.3, 0.5], fL: [0.36, 0.085, 0.14, 0, 0.35], fR: [-0.34, 0.085, -0.16, 0, -0.35] });
  const high = pose({ hip: [0, 0.93, -0.02], hr: [-0.06, 0, 0], sp: [-0.14, 0, 0], hd: [-0.72, 0], L: [0.1, 1.98, 0.26], R: [-0.1, 1.72, 0.3], gl: [1, -0.55], fL: [0.17, 0.085, 0.08, 0, 0.2], fR: [-0.17, 0.085, -0.1, 0, -0.2] });
  const grab = pose({ hip: [0, 0.86, -0.04], hr: [0.08, 0, 0], sp: [0.1, 0, 0], hd: [-0.05, 0], L: [0.06, 1.24, 0.5], R: [-0.12, 1.16, 0.38], gl: [1, 0.05], fL: [0.2, 0.085, 0.1, 0, 0.2], fR: [-0.2, 0.085, -0.1, 0, -0.2] });
  const dive = pose({ hip: [0, 0.34, -0.1], hr: [1.32, 0, 0], sp: [0.06, 0, 0], hd: [-0.95, 0], L: [0.14, 0.24, 1.12], R: [-0.24, 0.16, 0.78], fL: [0.13, 0.24, -0.92, 1.5, 0], fR: [-0.13, 0.34, -0.88, 1.5, 0] });
  const slide = pose({ hip: [0, 0.2, -0.1], hr: [-0.92, 0, 0.18], sp: [0.2, 0, 0], hd: [0.45, 0], L: [0.46, 0.42, -0.5], R: [-0.38, 0.98, -0.2], fL: [0.08, 0.13, 0.74, -0.2, 0], fR: [-0.14, 0.13, 0.26, 0.6, 0.9] });
  const stretch = pose({ hip: [0, 0.58, 0.5], hr: [0.2, 0, 0], sp: [0.3, 0, 0], hd: [-0.4, 0], L: [0.08, 1.02, 1.3], R: [-0.32, 1.0, 0.62], gl: [1, 0.55], fL: [0.1, 0.085, 1.12, -0.1, 0], fR: [-0.06, 0.1, -0.12, 0.8, -0.3] });
  const tag = pose({ hip: [0, 0.6, -0.08], hr: [0.45, 0, 0], sp: [0.5, 0, 0], hd: [-0.4, 0], L: [0.1, 0.26, 0.5], R: [-0.22, 0.6, 0.34], fL: [0.3, 0.085, 0.08, 0, 0.3], fR: [-0.3, 0.085, -0.08, 0, -0.3] });
  const safe = pose({ hip: [0, 0.88, 0], hr: [0.1, 0, 0], sp: [0.1, 0, 0], L: [0.74, 1.24, 0.14], R: [-0.74, 1.24, 0.14], fL: [0.24, 0.085, 0, 0, 0.2], fR: [-0.24, 0.085, 0, 0, -0.2] });
  const outUp = pose({ hip: [0, 0.88, 0], hr: [0.04, 0.35, 0], sp: [0.06, 0.3, 0], hd: [0, -0.5], L: [0.2, 1.02, 0.2], R: [-0.2, 1.42, 0.5], fL: [0.24, 0.085, 0.12, 0, 0.3], fR: [-0.22, 0.085, -0.1, 0, -0.3] }), outDn = pose({ hip: [0, 0.83, -0.04], hr: [0.06, -0.55, 0], sp: [0.06, -0.45, 0], hd: [0, 0.9], L: [0.3, 1.12, 0.34], R: [-0.44, 1.2, 0.02], el: [0, 0.8], fL: [0.28, 0.085, 0.16, 0, 0.1], fR: [-0.26, 0.085, -0.14, 0, -0.5] });
  const OUTCALL = [[0, ease2], [0.2, outUp], [0.27, outUp], [0.4, outDn], [0.78, outDn], [1, ease2]];
  const look = pose({ hip: [0, 0.94, 0], sp: [-0.06, 0, 0], hd: [-0.62, 0], L: [0.27, 0.88, 0.06], R: [-0.27, 0.88, 0.06], fL: [0.15, 0.085, 0.06, 0, 0.2], fR: [-0.15, 0.085, -0.06, 0, -0.2] });
  // 走る：phase は1歩（左右で2歩）を 0〜1、k は速さ（0〜1）
  function runPose(ph, k, o, walk) {
    o = o || new Float32Array(K.N); const aw = walk ? 0.42 : 1, a = ph * Math.PI * 2, st = 0.2 + 0.33 * k, foot = (q, i, s) => { const w = Math.sin(q), z = -Math.cos(q) * st, up = w > 0 ? w : 0; o[i] = s * 0.075; o[i + 1] = 0.085 + up * (0.08 + 0.36 * k) * (0.72 + 0.5 * Math.max(0, Math.cos(q))); o[i + 2] = z + 0.05 * k - up * 0.08 * k; o[i + 3] = w > 0 ? 1.1 * k * Math.max(0, Math.cos(q)) - 0.2 * Math.max(0, -Math.cos(q)) : 0.35 * k * Math.max(0, Math.cos(q)); o[i + 4] = 0; };
    foot(a, K.fL, 1); foot(a + Math.PI, K.fR, -1); o[0] = 0; o[1] = 0.915 - 0.035 * k + 0.03 * k * Math.abs(Math.cos(a)); o[2] = 0; o[3] = 0.16 * k; o[4] = 0.16 * k * Math.cos(a) * -1; o[5] = 0; o[6] = 0.05 + 0.14 * k; o[7] = 0.3 * k * Math.cos(a); o[8] = 0; o[9] = -0.16 * k; o[10] = -0.1 * k * Math.cos(a);
    const hand = (c, i, s) => { const f = c; o[i] = s * (0.27 - 0.09 * Math.max(0, f) * k * aw); o[i + 1] = (walk ? 0.875 : 0.92) + (0.10 + 0.20 * Math.max(0, f)) * k * aw; o[i + 2] = 0.06 + 0.1 * k * aw + (f > 0 ? 0.24 : 0.36) * f * (0.4 + 0.6 * k) * (walk ? 0.55 : 1); }; hand(Math.cos(a), K.L, 1); hand(-Math.cos(a), K.R, -1); for (let i = 0; i < 3; i++) o[K.bat + i] = CARRY[i]; for (let i = K.gl; i < K.N; i++) o[i] = 0; return o;
  }
  const MOVES = {
    pitch: p => { const q = p.rel || 0.605, u = p.p; return keys(PITCH, u < q ? u / q * 0.61 : 0.61 + (u - q) / (1 - q) * 0.39); },
    stance: p => { const o = lerpP(stance, stance, 0); const w = Math.sin(p.t * 0.0042); o[K.L + 1] += w * 0.012; o[K.R + 1] += w * 0.012; o[K.bat] += w * 0.07; o[K.bat + 2] += Math.cos(p.t * 0.0033) * 0.06; return o; }, swing: p => keys(SWING, p.p), throw: p => keys(THROW, p.p),
    scoop: () => scoop, high: () => high, catch: () => grab, dive: () => dive, slide: () => slide, stretch: () => stretch, tag: () => tag, safe: () => safe, outcall: p => keys(OUTCALL, p.p), lookup: () => look, squat: () => squat, squatCatch: p => { const o = new Float32Array(squat), a = p.aim; o[K.L] = a ? a[0] : 0.05; o[K.L + 1] = a ? a[1] - 0.1 : 0.66; o[K.L + 2] = 0.52; o[K.gl + 1] = 0.05; return o; }, crouch: () => crouch, ready: () => ready, ease: () => ease2, stand: () => stand
  };

  // 姿勢から、全部の骨の行列を書き込む
  function solve(p, rootM, out, off, opt) {
    const put = (i, m, s) => { const k = off + i * 12; if (s === 0) { for (let j = 0; j < 12; j++) out[k + j] = 0; out[k + 3] = m[3]; out[k + 7] = m[7]; out[k + 11] = m[11]; } else for (let j = 0; j < 12; j++) out[k + j] = m[j]; };
    const R3 = (a, b, c) => mul(ry(b), mul(rx(a), rz(c))), hipM = about(R3(p[3], p[4], p[5]), J.hip, [p[0], p[1], p[2]]), chL = about(R3(p[6], p[7], p[8]), J.chest, J.chest), chM = mul(hipM, chL), hdM = mul(chM, about(mul(ry(p[10]), rx(p[9])), J.neck, J.neck));
    const W = m => mul(rootM, m); put(0, W(hipM)); put(1, W(chM)); put(2, W(hdM)); const cap = opt.capScale || 1, cm = [cap, 0, 0, 0, 0, cap, 0, 1.68 * (1 - cap), 0, 0, cap, 0]; put(15, W(mul(hdM, cm)));
    const hands = []; [['S', 'E', 'W', 'L', K.L, 3, 1], ['S', 'E', 'W', 'R', K.R, 5, -1]].forEach(([s, e, w, side, k, b, sg]) => { const S = ap(chM, J[s + side]), T = [p[k], p[k + 1], p[k + 2]], fw = ap(chM, [J[s + side][0] + sg * 0.45, J[s + side][1] - 1, J[s + side][2] - 0.55]), pw = p[K.el + (b === 3 ? 0 : 1)], fo0 = sub(fw, S), so = sub(ap(chM, [J[s + side][0] + sg, J[s + side][1] + 0.12, J[s + side][2] - 0.1]), S), q = limb(S, T, L1, L2, pw > 0 ? [0, 1, 2].map(i => fo0[i] * (1 - pw) + so[i] * pw) : fo0); const up = about(align(sub(J[e + side], J[s + side]), sub(q.E, S)), J[s + side], S), fo = about(align(sub(J[w + side], J[e + side]), sub(q.W, q.E)), J[e + side], q.E); put(b, W(up)); put(b + 1, W(fo)); hands.push({ m: fo, W: q.W, d: nrm(sub(q.W, q.E)) }); });
    [['L', K.fL, 7, 11, 1], ['R', K.fR, 9, 12, -1]].forEach(([side, k, b, f, sg]) => { const S = ap(hipM, J['H' + side]), T = [p[k], p[k + 1], p[k + 2]], fy = p[k + 4], q = limb(S, T, T1, T2, [Math.sin(fy) * 0.8 + sg * 0.12, 0.05, Math.cos(fy)]); put(b, W(about(align(sub(J['K' + side], J['H' + side]), sub(q.E, S)), J['H' + side], S))); put(b + 1, W(about(align(sub(J['A' + side], J['K' + side]), sub(q.W, q.E)), J['K' + side], q.E))); put(f, W(about(mul(ry(fy), rx(p[k + 3])), J['A' + side], q.W))); });
    const gh = opt.glove; if (gh) {
      const right = gh === 'R', h = hands[right ? 1 : 0], g = opt.mitt || [1.12, 1.12, 1.12], w = p[K.gl], jw = J[right ? 'WR' : 'WL']; let Q = h.m;
      if (w > 0.01) { const a = p[K.gl + 1], c = Math.cos(a), s = Math.sin(a), X = right ? [0, -s, c] : [0, s, -c], Y = [0, -c, -s], cx = [0, 1, 2].map(i => Q[i * 4] * (1 - w) + X[i] * w), cy = [0, 1, 2].map(i => Q[i * 4 + 1] * (1 - w) + Y[i] * w), u = nrm(cy), v = nrm(sub(cx, u.map(k => k * dot(cx, u)))), z = crs(v, u); Q = about([v[0], u[0], z[0], 0, v[1], u[1], z[1], 0, v[2], u[2], z[2], 0], jw, h.W); }
      const m = right ? mul(Q, [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]) : Q; put(13, W(mul(m, [g[0], 0, 0, J.WL[0] * (1 - g[0]), 0, g[1], 0, J.WL[1] * (1 - g[1]), 0, 0, g[2], 0])));
    } else put(13, W(chM), 0);
    if (opt.bat) { const lo = opt.lefty ? hands[1] : hands[0], hi = opt.lefty ? hands[0] : hands[1], w2 = p[K.two], mid = [0, 1, 2].map(i => (lo.W[i] + lo.d[i] * 0.06) * (1 - 0.38 * w2) + (hi.W[i] + hi.d[i] * 0.06) * 0.38 * w2), d = nrm([p[K.bat], p[K.bat + 1], p[K.bat + 2]]), R = align([0, 1, 0], d); put(14, W(about(R, [0, 0.1, 0], mid))); } else put(14, W(chM), 0);
  }
  // 地面に置いたバットだけを描く（ほかの骨は、つぶして見えなくする）
  function solveBat(rootM, out, off, d, at) { for (let i = 0; i < BONES * 12; i++) out[off + i] = 0; for (let i = 0; i < BONES; i++) for (let j = 0; j < 3; j++) out[off + i * 12 + j * 4 + 3] = rootM[j * 4 + 3]; const m = mul(rootM, about(align([0, 1, 0], nrm(d)), [0, 0.1, 0], at)); for (let j = 0; j < 12; j++) out[off + 14 * 12 + j] = m[j]; }
  root.MatchFigure = { solveBat, BONES, MAX, ZONES, Z, K, bodyGeometry, solve, runPose, MOVES, mirror, lerpP, pose };
})(typeof window !== 'undefined' ? window : globalThis);
