// スカウト20年記の立体の場面に出る人の形。丸や筒をなめらかにつないだ式から、面を作る（画像も模型のファイルも使わない）
// ・元の式は、ドラフト会場の代表（js/draft-crew.js）と同じ。帽子・女性の髪・丸刈り・長い髪を足している
// ・画面が固まらないように、裏側（Worker）で計算して渡す。Worker が使えないブラウザでは、画面の側で少しずつ計算する
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1), io = t => t * t * (3 - 2 * t);

  // ---------- 形の式 ----------
  const sm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, sx = (a, b, k) => -sm(-a, -b, k);
  const ell = (x, y, z, cx, cy, cz, a, b, c) => { x -= cx; y -= cy; z -= cz; const k0 = Math.sqrt(x * x / (a * a) + y * y / (b * b) + z * z / (c * c)), k1 = Math.sqrt(x * x / (a * a * a * a) + y * y / (b * b * b * b) + z * z / (c * c * c * c)); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
  const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az, h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - ra - (rb - ra) * h; };
  const tab = (t, y) => { if (y <= t[0][0]) return t[0].slice(1); for (let i = 1; i < t.length; i++) if (y <= t[i][0]) { const a = t[i - 1], b = t[i], k = io((y - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => lerp(v, b[j + 1], k)); } return t[t.length - 1].slice(1); };
  const JT = [[.77, .172, .124], [.92, .168, .121], [1.06, .152, .111], [1.20, .164, .121], [1.32, .172, .125], [1.42, .150, .104], [1.47, .098, .080], [1.52, .074, .070]];
  const jacket = (x, y, z) => { const [a, b] = tab(JT, y), q = z - .004, k = Math.hypot(x / a, q / b); let d = (k - 1) * Math.min(a, b) * (k > 1 ? .9 : 1); const X = Math.abs(x); d = sm(d, cap(X, y, z, .045, 1.460, -.014, .146, 1.404, -.010, .046, .052), .045); d = sx(d, .765 - y, .012); return sx(d, y - 1.470 + z * .42, .034); };
  const upper = (x, y, z) => sm(cap(x, y, z, 0, 0, 0, 0, -.285, 0, .056, .046), ell(x, y, z, .002, -.05, 0, .055, .085, .059), .03);
  const fore = (x, y, z) => { const s = Math.max(cap(x, y, z, 0, 0, 0, 0, -.25, 0, .0465, .0355), -.244 - y); return Math.min(s, Math.max(Math.hypot(x, z) - .0315, -.257 - y, y + .20)); };
  const fist = (x, y, z) => { let d = ell(x, y, z, 0, -.045, 0, .022, .050, .042); d = sm(d, cap(x, y, z * .82, 0, .02, 0, 0, -.03, 0, .0255, .026), .02); for (let i = 0; i < 4; i++) { const q = .031 - i * .0205, r = i === 3 ? .0095 : .0108, l = i === 1 || i === 2 ? .003 : 0; let f = cap(x, y, z, -.010, -.082 - l, q, .022, -.092 - l, q, r, r); f = sm(f, cap(x, y, z, .022, -.092 - l, q, .032, -.062, q, r, r), .006); f = sm(f, cap(x, y, z, .032, -.062, q, .016, -.050, q, r, r * .9), .006); d = sm(d, f, .006); } const t = Math.min(cap(x, y, z, .004, -.026, .036, .026, -.050, .043, .013, .012), cap(x, y, z, .026, -.050, .043, .044, -.066, .018, .012, .0105)); return sm(d, t, .009); };
  const hand = (x, y, z) => { let d = ell(x, y, z, 0, -.045, 0, .0175, .050, .040); d = sm(d, cap(x, y, z * .82, 0, .02, 0, 0, -.03, 0, .0245, .024), .02); for (let i = 0; i < 4; i++) { const q = .029 - i * .0190, l = i === 1 || i === 2 ? .007 : i === 3 ? -.008 : 0; let f = cap(x, y, z, -.002, -.082, q, .008, -.112 - l, q * .96, .0098, .0090); f = sm(f, cap(x, y, z, .008, -.112 - l, q * .96, .024, -.140 - l, q * .90, .0090, .0075), .006); d = sm(d, f, .007); } return sm(d, Math.min(cap(x, y, z, .004, -.026, .034, .020, -.060, .044, .0125, .0110), cap(x, y, z, .020, -.060, .044, .028, -.086, .036, .0110, .0090)), .010); }; // 力を抜いた手
  // 頭：首の付け根が原点。あごの先が .065、頭のてっぺんが .29
  const skull = (x, y, z) => {
    const X = Math.abs(x); let d = ell(x, y, z, 0, .200, -.012, .0735, .088, .093); d = sm(d, ell(x, y, z, 0, .152, .016, .062, .080, .070), .03); d = sm(d, ell(x, y, z, 0, .108, .026, .049, .036, .050), .03); d = sm(d, ell(x, y, z, 0, .082, .058, .021, .017, .019), .025);
    d = sm(d, ell(X, y, z, .044, .156, .046, .021, .015, .022), .025); d = sm(d, cap(X, y, z, 0, .193, .078, .040, .194, .061, .009, .008), .018); d = -sm(-d, ell(X, y, z, .031, .1755, .095, .019, .012, .016), .014); d = sm(d, ell(X, y, z, .031, .1745, .0705, .0150, .0100, .0125), .005);
    d = sm(d, cap(x, y, z, 0, .186, .083, 0, .150, .101, .0065, .0105), .012); d = sm(d, ell(X, y, z, .0115, .1455, .0905, .0085, .0075, .010), .007); d = sm(d, ell(x, y, z, 0, .1165, .079, .025, .0052, .0115), .007); d = sm(d, ell(x, y, z, 0, .1070, .0775, .021, .0058, .0115), .007);
    const e = ell(X, y, z, .0755 + (y - .16) * .08, .163, -.012, .0075, .030, .018); d = sm(d, -sm(-e, ell(X, y, z, .090, .166, -.004, .008, .020, .011), .005), .008); return sm(d, cap(x, y, z, 0, -.06, -.014, 0, .10, -.012, .053, .048), .025);
  };
  const LINE = [[-.12, .078], [-.07, .092], [-.035, .150], [.000, .176], [.016, .158], [.026, .172], [.042, .222], [.070, .240], [.12, .246]];
  const HAIR = [ // 髪型：0 横分け・1 短髪・2 後ろへ流した髪・3 薄くなった髪・4 下ろした前髪・5 横を刈り上げた髪・6 ゆるい巻き毛
    (x, y, z) => { const l = tab(LINE, z)[0] - (x > .02 ? .006 : 0), p = Math.exp(-Math.pow((x + .038) * 46, 2)) * .007 * (z > -.02 ? 1 : 0); let d = ell(x, y, z, .004, .2075, -.014, .0855, .0985, .1035) + p; d = sm(d, ell(x, y, z, .012, .272, .055, .050, .022, .040), .02); return sx(d, (l - y) * .8, .008) - .0011 * Math.sin(x * 260 + z * 60 + Math.sin(z * 50) * 1.6); },
    (x, y, z) => { const l = tab(LINE, z)[0] + .004; return sx(ell(x, y, z, 0, .2045, -.013, .0785, .0925, .0985), (l - y) * .8, .005) - .0005 * Math.sin(x * 700) * Math.sin(z * 700); },
    (x, y, z) => { const l = tab(LINE, z)[0] + (z > .03 ? .010 : 0); return sx(ell(x, y, z, 0, .2065, -.018, .0835, .0965, .1055), (l - y) * .8, .008) - .0012 * Math.sin(x * 230 + Math.sin(z * 24) * 1.2); },
    (x, y, z) => { const X = Math.abs(x), l = tab(LINE, z)[0] + (z > -.01 ? io(seg(z, -.01, .05)) * (.024 + .016 * Math.exp(-Math.pow((X - .040) * 42, 2))) : .004); return sx(ell(x, y, z, 0, .2025, -.014, .0775, .0915, .0985), (l - y) * .8, .006) - .0006 * Math.sin(x * 420 + z * 90); },
    (x, y, z) => { const X = Math.abs(x), l = tab(LINE, z)[0] - (z > .015 ? .0235 * io(seg(z, .015, .055)) - .010 * Math.exp(-Math.pow((x - .012) * 60, 2)) : .012) - .012 * seg(X, .06, .08); let d = ell(x, y, z, 0, .2085, -.010, .0880, .0985, .1060); d = sm(d, ell(x, y, z, -.006, .232, .052, .056, .030, .044), .03); return sx(d, (l - y) * .8, .006) - .0013 * Math.sin(x * 190 + Math.sin(z * 40 + y * 30) * 1.5); },
    (x, y, z) => { const l = tab(LINE, z)[0], side = sx(ell(x, y, z, 0, .2035, -.013, .0768, .0915, .0975), (l + .004 - y) * .8, .005); let top = ell(x, y, z, 0, .262, .004, .064, .040, .084); top = sm(top, ell(x, y, z, .006, .270, .062, .046, .026, .030), .02); return sm(side, sx(top, (.232 - y) * .8, .008), .008) - .0014 * Math.sin(x * 250 + z * 120 + Math.sin(y * 90) * 1.4); },
    (x, y, z) => { const l = tab(LINE, z)[0] - (z > .02 ? .010 : .006); return sx(ell(x, y, z, 0, .2100, -.012, .0885, .1010, .1070), (l - y) * .8, .010) - .0042 * Math.sin(x * 118 + z * 40) * Math.sin(y * 96 + x * 30) * Math.sin(z * 104 + 1.2); },
    // 7 耳にかかる長さの女性の髪・8 丸刈り・9 肩にかかる波打つ髪
    (x, y, z) => { const X = Math.abs(x), l = tab(LINE, z)[0] - .012 - .030 * seg(z, .015, .055) * (x < .022 ? seg(.022 - x, 0, .085) : seg(x - .022, 0, .045)); let d = sx(ell(x, y, z, 0, .2040, -.014, .0870, .0960, .1060), (l - y) * .8, .008); d = sm(d, cap(X, y, z, .0720, .200, .000, .0745, .090, .004, .0185, .0110), .022); d = sm(d, sx(ell(x, y, z, 0, .150, -.056, .0830, .105, .066), .066 - y, .02), .02); return d - .0011 * Math.sin((x - .022) * 190 + z * 60 + Math.sin(y * 30) * 1.4); },
    (x, y, z) => { const l = tab(LINE, z)[0] + .006; return sx(ell(x, y, z, 0, .2025, -.0125, .0756, .0898, .0954), (l - y) * .8, .004); },
    (x, y, z) => { const X = Math.abs(x), l = tab(LINE, z)[0] + (z > .03 ? .006 : 0), w = .0022 * Math.sin(X * 150 + Math.sin(z * 26 + y * 34) * 1.6) + .0030 * Math.sin(y * 92 + X * 26 + 1) * seg(y, .20, .12); let d = sx(ell(x, y, z, 0, .2085, -.020, .0870, .1000, .1090), (l - y) * .8, .008); d = sm(d, cap(X, y, z, .0660, .185, -.062, .0700, .058, -.052, .0240, .0150), .030); d = sm(d, sx(ell(x, y, z, 0, .125, -.078, .0800, .130, .046), .030 - y, .02), .022); return d - w; },
    // 10 まん中を立てた髪・11 まん中分け・12 角刈り・13 刈り上げて横へ流す・14 丸く下ろした髪・15 大きい巻き毛・16 細かい編み込み・17 後ろで結んだ髪
    (x, y, z) => { const l = tab(LINE, z)[0] + .005, side = sx(ell(x, y, z, 0, .2030, -.0125, .0762, .0905, .0962), (l - y) * .8, .004); return sm(side, sx(ell(x, y, z, 0, .258, .002, .031, .054 + .010 * seg(z, -.02, .06), .092), .225 - y, .010), .016) - .0024 * Math.sin(z * 170 + x * 120) * seg(y, .25, .29); },
    (x, y, z) => { const X = Math.abs(x), l = tab(LINE, z)[0] - (z > .015 ? .034 * io(seg(z, .015, .055)) * seg(X, .010, .046) - .008 * (1 - seg(X, 0, .014)) : .014) - .012 * seg(X, .06, .08), g = .0085 * Math.exp(-Math.pow(x * 85, 2)) * seg(z, -.05, .03) * seg(y, .19, .24); return sx(ell(x, y, z, 0, .2085, -.010, .0890, .0990, .1070), (l - y) * .8, .006) + g - .0012 * Math.sin(X * 210 + y * 60 + Math.sin(z * 30) * 1.2); },
    (x, y, z) => { const l = tab(LINE, z)[0] + .004; return sx(sx(ell(x, y, z, 0, .2150, -.0125, .0812, .1200, .1010), (l - y) * .8, .005), y - .2985 - z * .04, .012) - .0007 * Math.sin(x * 640) * Math.sin(z * 640); },
    (x, y, z) => { const l = tab(LINE, z)[0], side = sx(ell(x, y, z, 0, .2030, -.013, .0762, .0905, .0968), (l + .006 - y) * .8, .005); let top = ell(x, y, z, .004, .258, .002, .069, .046, .090); top = sm(top, ell(x, y, z, .034, .250, .056, .046, .036, .040), .024); return sm(side, sx(top, (.222 - .014 * seg(x, .0, .06) - y) * .8, .008), .006) - .0017 * Math.sin(z * 210 + x * 70 + Math.sin(x * 60) * 1.2); },
    (x, y, z) => { const l = tab([[-.12, .085], [-.06, .102], [-.020, .146], [.012, .158], [.034, .176], [.055, .1885], [.12, .1905]], z)[0] - .003 * Math.cos(x * 70); return sx(ell(x, y, z, 0, .2050, -.0085, .0925, .1030, .1100), (l - y) * .8, .010) - .0010 * Math.sin(x * 240 + Math.sin(y * 40) * 1.2) * (z > -.02 ? 1 : .4); },
    (x, y, z) => { const l = tab(LINE, z)[0] - (z > .02 ? .006 : .010); return sx(ell(x, y, z, 0, .2100, -.013, .0930, .1030, .1120), (l - y) * .8, .012) - .0064 * Math.sin(x * 92 + z * 20) * Math.sin(y * 88 + x * 24) * Math.sin(z * 90 + .8); },
    (x, y, z) => { const l = tab(LINE, z)[0] + .004; return sx(ell(x, y, z, 0, .2030, -.0125, .0765, .0905, .0962), (l - y) * .8, .004) - .0036 * Math.abs(Math.sin(x * 150)) * seg(y, .16, .20); },
    (x, y, z) => { const l = tab(LINE, z)[0] + (z > .03 ? .010 : 0); let d = sx(ell(x, y, z, 0, .2055, -.0165, .0815, .0950, .1030), (l - y) * .8, .008) - .0011 * Math.sin(x * 240 + Math.sin(z * 24) * 1.2); d = sm(d, ell(x, y, z, 0, .252, -.122, .027, .029, .024), .010); return d; }];
  // 帽子の頭の部分
  const crown = (x, y, z) => { let d = ell(x, y, z, 0, .222, -.010, .0880, .0880, .1080); d = sm(d, ell(x, y, z, 0, .262, .030, .058, .045, .058), .02); return sx(d, (.196 + (z > 0 ? z * .16 : z * .06) - y), .004); };

  // ---------- 式から面を作る ----------
  // 少しずつ進められる形（yield）にしておく
  function* net(f, lo, hi, h, mat) {
    const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, v = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k), B = 4;
    for (let k = 0; k < nz; k += B, yield) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { // 表面から遠いところは、まとめて飛ばす
      const c = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), far = Math.abs(c) > h * 4.2; for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) v[I(a, b, c2)] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h); }
    const id = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], M = [], ix = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], c = new Float32Array(8), e = h * .25;
    for (let k = 0; k < nz - 1; k++, yield) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let m = 0; for (let q = 0; q < 8; q++) { c[q] = v[I(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) m++; } if (!m || m === 8) continue; let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); n++; }
      x = lo[0] + (i + x / n) * h; y = lo[1] + (j + y / n) * h; z = lo[2] + (k + z / n) * h; let gx, gy, gz; for (let r = 0; r < 2; r++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const L = Math.hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L; if (!r) { const d = clamp(f(x, y, z), -h * .6, h * .6); x -= gx * d; y -= gy * d; z -= gz * d; } } id[I(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz); M.push(mat ? mat(x, y, z) : 0); }
    const Q = (a, b, c2, d, s) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; s ? ix.push(a, b, c2, a, c2, d) : ix.push(a, c2, b, a, d, c2); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = v[I(i, j, k)] < 0; if (a !== v[I(i + 1, j, k)] < 0) Q(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], a); if (a !== v[I(i, j + 1, k)] < 0) Q(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], a); if (a !== v[I(i, j, k + 1)] < 0) Q(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], a); }
    return { P: new Float32Array(P), N: new Float32Array(N), M: new Float32Array(M), I: new Uint32Array(ix) };
  }
  const PARTS = {
    jacket: () => net(jacket, [-.26, .75, -.17], [.26, 1.53, .17], .0125), upper: () => net(upper, [-.09, -.36, -.09], [.09, .09, .09], .0125), fore: () => net(fore, [-.07, -.27, -.07], [.07, .07, .07], .0095), fist: () => net(fist, [-.05, -.12, -.06], [.07, .03, .07], .0048), hand: () => net(hand, [-.04, -.17, -.06], [.06, .03, .07], .0048),
    skull: () => net(skull, [-.108, -.07, -.135], [.108, .325, .125], .0060), cap: () => net(crown, [-.108, .165, -.135], [.108, .325, .120], .0056), ...Object.fromEntries(HAIR.map((f, i) => ['hair' + i, () => net(f, [-.118, i === 9 ? .0 : .055, i === 17 ? -.155 : -.140], [.118, .330, .125], .0062, () => 1)]))
  };
  // 顔は1つの形を全員で使う。髪からの離れ具合（生え際の色に使う）だけ、髪型ごとに持つ
  const rim = (m, f) => { const o = new Float32Array(m.P.length / 3); for (let i = 0; i < o.length; i++) o[i] = Math.min(-.0001, -f(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2])); return o; };
  const KEYS = Object.keys(PARTS);
  function* all() { const made = {}; for (const k of KEYS) made[k] = yield* PARTS[k](); HAIR.forEach((f, i) => { made['rim' + i] = rim(made.skull, f); }); return made; }

  if (typeof document === 'undefined') { // 裏側：全部作って渡す
    root.onmessage = () => { const g = all(); let q; do q = g.next(); while (!q.done); const L = []; Object.values(q.value).forEach(m => { if (m.P) L.push(m.P.buffer, m.N.buffer, m.M.buffer, m.I.buffer); else L.push(m.buffer); }); root.postMessage(q.value, L); };
    return;
  }
  const src = document.currentScript && document.currentScript.src; let job = null;
  // 画面の側で、1回5ミリ秒ずつ作る
  const slow = () => new Promise(ok => { const g = all(), f = () => { const t = performance.now(); let q; do q = g.next(); while (!q.done && performance.now() - t < 5); if (q.done) ok(q.value); else setTimeout(f, 20); }; f(); });
  root.CareerBody = { load: () => job || (job = new Promise(ok => { let w = null; const back = () => { if (w) w.terminate(); w = null; slow().then(ok); }; try { w = new Worker(src); w.onmessage = e => { w.terminate(); ok(e.data); }; w.onerror = back; w.postMessage(1); } catch (e) { back(); } })) };
})(typeof window !== 'undefined' ? window : self);
