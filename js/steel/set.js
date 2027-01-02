// STEEL STAGE（試作）：コースの形。鉄骨・足場・水場・照明を、部品の一覧（prims）にする
// ・立体の画面（view.js）も、図面の画面（flat.js）も、この同じ一覧から描く
// ・部品：b 箱（中心・大きさ・回転z/x）／p 管（2点・太さ）／t 角トラス（2点・幅）。m は材質の名前
(function (root) {
  'use strict';
  const WY0 = -1.5; // 水面の高さ（ステージの座標）
  function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // wy：その部品の座標で見た、水面の高さ
  function builder(wy) {
    const WY = wy === undefined ? WY0 : wy, L = [], lamps = [], B = {
      L, lamps, dyn: {}, groups: [],
      // 動く部品：id、その時の場所と向きを返す関数 at(遊び, 体, 時刻, 覚え書き, 秒) → [x, y, z, rx, ry, rz]、形（置き場所は部品の中の座標）
      group(id, at, f) { const g = builder(WY); f(g); B.groups.push({ id, at, L: g.L }); return B; },
      // 三角の屋根形：頂上の幅 t、底の半分の幅 w、高さ h、奥行き d
      wedge(x, y, z, w, h, d, m, o) { L.push({ t: 'w', c: [x, y, z], s: [w, h, d], m, ...(o || {}) }); return B; },
      box(x, y, z, sx, sy, sz, m, o) { L.push({ t: 'b', c: [x, y, z], s: [sx, sy, sz], m, ...(o || {}) }); return B; },
      pipe(a, b, r, m, o) { L.push({ t: 'p', a, b, r, m, ...(o || {}) }); return B; },
      // 角トラス：4本の柱と、斜めの筋
      truss(a, b, w, m = 'steel', step = 1) {
        const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.hypot(...d), u = d.map(v => v / n), v = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], ql = Math.hypot(...q), e = q.map(k => k / ql), f = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]], h = w / 2, at = (k, i, j) => [0, 1, 2].map(c => a[c] + u[c] * k + e[c] * h * i + f[c] * h * j), C4 = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
        C4.forEach(([i, j]) => B.pipe(at(0, i, j), at(n, i, j), w * 0.085, m, { seg: 6 })); const k = Math.max(1, Math.round(n / (w * 1.25 * step))), s = n / k; for (let i = 0; i < k; i++) for (let c = 0; c < 4; c++) { const p = C4[c], r = C4[(c + 1) % 4], fl = (i + c) % 2; B.pipe(at(i * s, ...(fl ? p : r)), at((i + 1) * s, ...(fl ? r : p)), w * 0.045, m, { seg: 4, thin: 1 }); if (i) B.pipe(at(i * s, ...p), at(i * s, ...r), w * 0.045, m, { seg: 4, thin: 1 }); } return B;
      },
      // 足場：踏み板、縁、下の筋交い
      deck(x0, x1, y, zw = 1.3, o = {}) {
        const c = (x0 + x1) / 2, L0 = x1 - x0; B.box(c, y - 0.05, 0, L0, 0.10, zw * 2, 'deck', { top: 1 }); B.box(c, y - 0.17, zw - 0.03, L0, 0.15, 0.06, 'steel'); B.box(c, y - 0.17, -zw + 0.03, L0, 0.15, 0.06, 'steel'); B.box(x0 + 0.03, y - 0.17, 0, 0.06, 0.15, zw * 2, 'panel2'); B.box(x1 - 0.03, y - 0.17, 0, 0.06, 0.15, zw * 2, 'panel2');
        const n = Math.max(1, Math.round(L0 / 2.2)), b = o.base === undefined ? WY - 0.6 : o.base; for (let i = 0; i <= n; i++) { const x = x0 + 0.12 + (L0 - 0.24) * i / n; for (const z of [zw - 0.12, -zw + 0.12]) { B.pipe([x, y - 0.1, z], [x, b, z], 0.045, 'steel', { seg: 6 }); } B.pipe([x, y - 0.35, zw - 0.12], [x, b + 0.3, -zw + 0.12], 0.022, 'steel', { seg: 4, thin: 1 }); if (i < n) { const x2 = x0 + 0.12 + (L0 - 0.24) * (i + 1) / n; for (const z of [zw - 0.12, -zw + 0.12]) { const H = y - 0.3 - b, k = Math.max(1, Math.round(H / 1.6)); for (let j = 0; j < k; j++) { const ya = b + 0.3 + (H - 0.3) * j / k, yb = b + 0.3 + (H - 0.3) * (j + 1) / k, f = (i + j) % 2; B.pipe([f ? x : x2, ya, z], [f ? x2 : x, yb, z], 0.022, 'steel', { seg: 4, thin: 1 }); B.pipe([x, yb, z], [x2, yb, z], 0.022, 'steel', { seg: 4, thin: 1 }); } } } } return B;
      },
      rail(x0, x1, y, z) { const n = Math.max(1, Math.round((x1 - x0) / 1.4)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; B.pipe([x, y, z], [x, y + 1.02, z], 0.02, 'steel', { seg: 5, thin: 1 }); } B.pipe([x0, y + 1.02, z], [x1, y + 1.02, z], 0.024, 'steel', { seg: 5 }); B.pipe([x0, y + 0.55, z], [x1, y + 0.55, z], 0.016, 'steel', { seg: 4, thin: 1 }); return B; },
      // 門：2本の塔と、上の梁、投光器
      gate(x, h, z = 2.7, o = {}) { const w = o.w || 0.42; B.truss([x, WY - 0.6, -z], [x, h, -z], w); if (!o.back) B.truss([x, WY - 0.6, z + (o.front || 5.0)], [x, h, z + (o.front || 5.0)], w); B.truss([x, h, -z - 0.3], [x, h, (o.back ? 0.9 : z + (o.front || 5.0)) + 0.3], w); const ls = o.lamps || [-1.8, 0, 1.8]; ls.forEach(k => B.lamp(x, h - 0.38, k, o.dir || [-0.25, -1, 0.05])); if (o.red) B.lamps.push({ k: 'red', p: [x, WY + 0.35, -z], r: 4.2, i: 1.6 }); return B; },
      lamp(x, y, z, d) { B.box(x, y, z, 0.30, 0.16, 0.34, 'dark'); lamps.push({ k: 'flood', p: [x, y - 0.1, z], d: d || [0, -1, 0], r: 9, i: 1.0 }); return B; },
      beacon(x, y, z) { B.pipe([x, y, z], [x, y + 0.10, z], 0.05, 'dark', { seg: 8 }); lamps.push({ k: 'beacon', p: [x, y + 0.18, z], r: 3.5, i: 1.2 }); return B; }
    }; return B;
  }
  // 両岸：コンクリートの縁と、客席
  function banks(B, x0, x1, o = {}) {
    const WY = WY0;
    const c = (x0 + x1) / 2, L = x1 - x0; B.box(c, WY + 0.05, -5.0, L, 1.1, 0.6, 'conc', { top: 1 }); B.box(c, WY + 0.05, 6.2, L, 1.1, 0.6, 'conc', { top: 1 }); B.box(c, WY - 1.2, 0.6, L, 0.1, 11, 'pool'); for (let x = x0 + 1; x < x1; x += 2.1) B.pipe([x, WY + 0.6, -4.95], [x, WY + 1.5, -4.95], 0.022, 'steel', { seg: 4, thin: 1 }); B.pipe([x0, WY + 1.5, -4.95], [x1, WY + 1.5, -4.95], 0.026, 'steel', { seg: 5 }); B.pipe([x0, WY + 1.05, -4.95], [x1, WY + 1.05, -4.95], 0.018, 'steel', { seg: 4, thin: 1 });
    B.crowd = { x0, x1, z: -6.4, y: WY + 0.7, rows: o.rows || 7 }; B.x0 = x0; B.x1 = x1;
  }

  const cos = Math.cos, sin = Math.sin, TAU = Math.PI * 2, idx = (sim, id) => sim.stage().areas.findIndex(a => a.id === id), at = (sim, id) => sim.area().id === id, past = (sim, id) => sim.S.ar > idx(sim, id);
  const near = (m, v, k) => { m.v = m.v === undefined ? v : m.v + (v - m.v) * Math.min(1, k); return m.v; };
  const uprights = (B, x, zs, y0, y1, w = 0.24) => zs.forEach(z => B.truss([x, y0, z], [x, y1, z], w));
  // ---------- 仕掛けごとの部品。座標は core.js の、その仕掛けの座標。足場の板は build が間をつなぐ ----------
  const PART = {
    plate(B, G, WY) {
B.gate(G.PLATE[2] + 0.95, 5.6, 2.7, { red: 1 });
      for (let i = 1; i < 5; i++) { const x = G.PLATE[i], h = 0.62, top = G.PY[i]; B.group('roof' + i, (sim, b, now, m, dt) => { const q = at(sim, 'plate') && sim.S.A && sim.S.A.tl; let a = 0.022 * sin(now * 1.3 + i * 2); if (q && q[0] === i) { const t = sim.S.now - q[2]; a += -q[1] * 0.34 * Math.exp(-t * 1.5) * cos(t * 6.5); } return [x, top - h - 0.02, 0, 0, 0, near(m, a, dt * 22)]; }, g => { g.wedge(0, 0, 0, 0.70, h, 0.86, 'panel3', { top: 0.11 }); g.box(0, h + 0.012, 0, 0.24, 0.030, 1.72, 'panel2'); for (const s of [-1, 1]) { g.box(s * 0.70, 0.0, 0, 0.07, 0.07, 1.76, 'steel'); g.box(s * 0.41, 0.315, 0.872, 0.03, 0.03, 0.03, 'steel'); } g.pipe([0, 0.12, -1.9], [0, 0.12, 0.98], 0.07, 'dark', { seg: 10 }); g.box(0, 0.12, 0.99, 0.20, 0.20, 0.05, 'steel'); });
        B.truss([x, WY - 0.6, -2.05], [x, -0.10, -2.05], 0.34); B.box(x, -0.40, -1.62, 0.36, 0.30, 0.50, 'dark'); B.pipe([x, WY + 0.1, -2.0], [x, -0.50, -1.45], 0.04, 'steel', { seg: 6 }); }
      // 次に踏む頂上だけを朱にする。着地が近づくと太くなる
      B.group('cue', (sim, b, now, m) => { const A = sim.S.A; if (!at(sim, 'plate') || !A || !A.next) return [0, -9, 0, 0, 0, 0]; const i = Math.max(1, Math.min(4, A.next())), d = A.due ? A.due() : 1, near0 = A.next() === i && d < 0.32 && d > -0.2; if (A.next() > 4) return [0, -9, 0, 0, 0, 0]; return [G.PLATE[i], G.PY[i] + 0.006, 0, 0, 0, 0, near0 ? 1.9 : 1]; }, g => { g.box(0, 0.012, 0, 0.13, 0.034, 1.73, 'redglow'); });
    },
    log(B, G, WY) {
      for (let x = 17.4; x < 13.5 + G.HE; x += 6.2) B.gate(x, 5.8, 2.7, { red: 1 });
      const HX = 13.5, NH = G.HUMP.length - 1; B.dyn.rollers = { hill: G.hill, x0: HX, n: Math.round(G.HE / 0.16), step: G.HE / Math.round(G.HE / 0.16), r: 0.076, w: 0.92 }; for (const z of [-0.98, 0.98]) { let p = null; for (let q = 0; q <= G.HE + 0.01; q += G.HE / 40) { const k = [HX + q, G.hill(Math.min(q, G.HE))[1] - 0.17, z]; if (p) B.pipe(p, k, 0.05, 'steel', { seg: 5 }); p = k; } for (let i = 0; i <= NH; i++) { B.pipe([HX + G.HUMP[i], -0.2, z], [HX + G.HUMP[i], WY - 0.6, z], 0.05, 'steel', { seg: 6 }); if (i < NH) { const a = HX + G.HUMP[i], e = HX + G.HUMP[i + 1], t = a + (e - a) * G.UPK[i]; for (const k of [-0.34, 0.34]) { B.pipe([t + k, G.HILL - 0.2, z], [t + k, WY - 0.6, z], 0.05, 'steel', { seg: 6 }); } B.pipe([a, WY + 0.3, z], [t - 0.34, 0.45, z], 0.026, 'steel', { seg: 4, thin: 1 }); B.pipe([t + 0.34, 0.45, z], [e, WY + 0.3, z], 0.026, 'steel', { seg: 4, thin: 1 }); B.pipe([a, -0.3, z], [t - 0.34, WY + 0.5, z], 0.026, 'steel', { seg: 4, thin: 1 }); B.pipe([t + 0.34, WY + 0.5, z], [e, -0.3, z], 0.026, 'steel', { seg: 4, thin: 1 }); } } }
    },
    arms(B, G, WY) {
      for (let i = 0; i < 11; i++) { const x = 28.78 + i * 0.635; B.pipe([x, WY - 0.6, 0], [x, -0.02, 0], 0.285, 'wood', { seg: 16, cap: 1 }); B.pipe([x, -0.16, 0], [x, -0.09, 0], 0.296, 'dark', { seg: 16 }); B.pipe([x, WY + 0.25, 0], [x + 0.6, WY + 0.25, 0], 0.05, 'dark', { seg: 6 }); }
      B.truss([27.6, 2.86, -0.0], [36.0, 2.86, 0.0], 0.30); uprights(B, 27.6, [-1.9], WY - 0.6, 2.9, 0.34); uprights(B, 36.0, [-1.9], WY - 0.6, 2.9, 0.34); for (const x of [27.6, 36.0]) B.truss([x, 2.9, -1.9], [x, 2.9, 0.15], 0.30);
      G.ARMS.forEach((q, i) => B.group('arm' + i, (sim, b, now, m) => { let t; if (at(sim, 'arms') && sim.S.A && sim.S.A.near) t = -sim.S.A.near(q) / q.P; else t = (now + i * 0.37) / q.P; m.t = t; return [q.x, 2.50, 0, -t * TAU, 0, 0]; }, g => { g.pipe([-0.30, 0, 0], [0.30, 0, 0], 0.13, 'dark', { seg: 12, cap: 'dark' }); for (let k = 0; k < 3; k++) { const x = (k - 1) * 0.19, a = (k - 1) * 0.13, y = cos(a), z = -sin(a); g.pipe([x, -0.1 * y, 0.1 * z], [x, -1.05 * y, 1.05 * z], 0.030, 'steel', { seg: 7 }); g.pipe([x, -0.92 * y, 0.92 * z], [x, -2.26 * y, 2.26 * z], 0.088, 'bone', { seg: 12, cap: 1 }); g.pipe([x, 0.1 * y, -0.1 * z], [x, 0.62 * y, -0.62 * z], 0.030, 'steel', { seg: 7 }); g.pipe([x, 0.50 * y, -0.50 * z], [x, 0.78 * y, -0.78 * z], 0.085, 'dark', { seg: 10, cap: 'dark' }); } }));
      B.gate(31.0, 6.0, 2.9, { lamps: [-1.9, 1.9], red: 1 });
    },
    chain(B, G, WY) {
      const GX = G.GL.edge - 0.35; B.group('spring', (sim, b, now, m, dt) => [GX, near(m, b.k === 'hopping' ? Math.min(0, b.y * 1.4 - 0.02) : 0, dt * 40) + 0.0, 0, 0, 0, b.k === 'hopping' && b.y < 0.02 ? -0.05 : 0], g => { g.box(0, -0.03, 0, 0.66, 0.05, 1.20, 'pad', { top: 1 }); g.box(0, -0.07, 0.60, 0.72, 0.07, 0.05, 'red'); g.box(0, -0.07, -0.60, 0.72, 0.07, 0.05, 'red'); g.box(0.34, -0.07, 0, 0.05, 0.07, 1.22, 'red'); }); for (const z of [-0.5, 0.5]) for (const x of [-0.25, 0.25]) { B.pipe([GX + x, -0.20, z], [GX + x, WY - 0.6, z], 0.045, 'steel', { seg: 6 }); for (let k = 0; k < 3; k++) B.pipe([GX + x - 0.05, -0.19 + k * 0.04, z], [GX + x + 0.05, -0.17 + k * 0.04, z], 0.016, 'steel', { seg: 4, thin: 1 }); }
      G.GLIDE.forEach((c, n) => { for (const z of [-0.66, 0.66]) { let p = null; for (let i = 0; i <= 14; i++) { const u = i / 14, q = [lerp(c.a - 0.25, c.b + 0.3, u), c.y + 0.15 - c.d * Math.min(1, u * 1.02) * Math.min(1, u * 1.02) * (1.5 - 0.5 * u) + 0.06 * sin(u * TAU * 1.5) * (1 - u), z]; if (p) B.pipe(p, q, 0.032, 'steel', { seg: 7 }); p = q; } B.box(c.b + 0.32, c.y - c.d + 0.13, z, 0.06, 0.24, 0.12, 'red'); for (const x of [c.a, (c.a + c.b) / 2, c.b]) B.pipe([x, c.y + 0.1 - c.d * (x > c.a ? 0.5 : 0) * (x === c.b ? 2 : 1) * (x === c.b ? 1 : 0.7), z], [x, 4.55, z], 0.028, 'steel', { seg: 5 }); }
        B.group('glide' + n, (sim, b, now, m, dt) => { const A = sim.S.A, on = at(sim, 'chain') && A && A.n === n && A.riding; if (on) m.p = [b.x, b.y]; else if (!past(sim, 'chain') && !(at(sim, 'chain') && A && A.n > n) && !(at(sim, 'chain') && b.k === 'reach' && m.p && m.p[0] > c.a + 1)) m.p = m.p && m.p[0] > c.a + 2 && at(sim, 'chain') ? m.p : [c.a, c.y]; const p = m.p || [c.a, c.y]; return [p[0], p[1], 0, 0, 0, on ? b.sw * 0.6 : near(m, 0, dt * 5)]; }, g => { g.pipe([0, 0, -0.60], [0, 0, 0.60], 0.024, 'red', { seg: 9 }); for (const z of [-0.60, 0.60]) { g.box(0, 0.085, z, 0.05, 0.19, 0.03, 'steel'); g.pipe([0, 0.19, z - 0.03], [0, 0.19, z + 0.12], 0.045, 'dark', { seg: 10, cap: 'dark' }); } }); });
      for (const z of [-0.66, 0.66]) B.truss([37.6, 4.7, z], [G.GL.land - 0.9, 4.7, z], 0.26); for (const x of [38.0, 42.0, G.GL.land - 1.3]) { uprights(B, x, [-2.3], WY - 0.6, 4.7, 0.34); B.truss([x, 4.7, -2.3], [x, 4.7, 0.9], 0.30); B.lamps.push({ k: 'red', p: [x, WY + 0.35, -2.3], r: 4.2, i: 1.5 }); } B.lamp(39.8, 4.48, 0, [0.1, -1, 0]); B.lamp(44.2, 4.48, 0, [0.1, -1, 0]);
      B.box(G.GL.land + 0.25, 0.03, 0, 1.0, 0.06, 2.1, 'pad', { top: 1 });
    },
    wall(B, G, WY) {
      for (let k = 0; k < 5; k++) B.box(G.WALL.line - 0.4, 0.004, -0.9 + k * 0.45, 0.16, 0.012, 0.40, 'redglow');
      { const W0 = G.WALL.line + 0.4; let y = 0, p = [W0 - 0.05, 0], arc = 0; const X = y2 => Math.min(W0 + Math.sqrt(Math.max(0, 9 - Math.pow(3 - Math.min(3, y2), 2))) * 0.6, G.WALL.lip - 0.15); for (let i = 1; i <= 26; i++) { y = G.WALL.h * Math.pow(i / 26, 1.25); const q = [X(y), y], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), a = Math.atan2(dy, dx); B.box((p[0] + q[0]) / 2 + Math.sin(a) * 0.04, (p[1] + q[1]) / 2 - Math.cos(a) * 0.04, 0, L + 0.012, 0.08, 2.5, i % 7 === 0 ? 'panel2' : 'panel', { rz: a, wall: 1, arc }); arc += L; p = q; } B.box(G.WALL.lip - 0.05, G.WALL.h - 0.06, 0, 0.24, 0.16, 2.6, 'red'); const E = G.WALL.lip + 0.2; for (const z of [-1.32, 1.32]) { let a = [W0 - 0.1, -0.05, z]; for (let i = 1; i <= 12; i++) { const y2 = G.WALL.h * i / 12, b = [X(y2) + 0.06, y2, z]; B.pipe(a, b, 0.05, 'steel', { seg: 6 }); a = b; } B.truss([E, WY - 0.6, z], [E, G.WALL.h - 0.1, z], 0.34); for (let i = 1; i < 5; i++) B.pipe([X(G.WALL.h * i / 5) + 0.08, G.WALL.h * i / 5, z], [E - 0.15, G.WALL.h * i / 5 - 0.1, z], 0.025, 'steel', { seg: 4, thin: 1 }); } }
      B.gate(50.6, 6.2, 2.9, { lamps: [-1.9, 0, 1.9], dir: [0.8, -1, 0], red: 1 });
    },
    cling(B, G, WY) {
      const R = G.LOGR;
      { const a = [R.a - 0.35, R.ya + 0.02, 0], b = [R.b + 0.45, R.yb - 0.06, 0], dy = R.r + 0.16; for (const z of [-1.28, 1.28]) { B.truss([a[0], a[1] - dy, z], [b[0], b[1] - dy, z], 0.26); for (const x of [R.a - 0.1, (R.a + R.b) / 2, R.b + 0.2]) { const y = lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])) - dy - 0.14; B.truss([x, WY - 0.6, z], [x, y, z], 0.24); } B.box(b[0], b[1] + 0.02, z, 0.10, 0.42, 0.26, 'panel2'); }
        B.group('log', (sim, b) => { const on = b.k === 'cling', p = past(sim, 'cling') || (at(sim, 'cling') && b.k === 'land'); return on ? [b.x, b.y, 0, 0, 0, -b.th] : [p ? R.b : R.a, p ? R.yb : R.ya, 0, 0, 0, p ? -0.6 : 0]; }, g => { g.pipe([0, 0, -1.16], [0, 0, 1.16], R.r, 'wood', { seg: 16, cap: 'wood' }); for (const z of [-1.28, 1.28]) { g.pipe([0, 0, z - 0.07], [0, 0, z + 0.07], R.r + 0.03, 'dark', { seg: 16, cap: 'dark' }); g.pipe([0, 0, z - 0.11], [0, 0, z + 0.11], 0.05, 'steel', { seg: 8, cap: 'steel' }); } for (const z of [-0.62, 0.62]) g.pipe([0, 0, z - 0.02], [0, 0, z + 0.02], R.r + 0.008, 'dark', { seg: 16 }); }); }
      B.gate(5.6, 5.4, 2.7, { red: 1 });
    },
    rung(B, G, WY) {
      const L2 = G.LAD;
      for (const [x, n0, n1] of [[L2.x, 0, L2.u], [L2.x2, 1, L2.u]]) for (const z of [-0.72, 0.72]) { B.truss([x + 0.13, WY - 0.6, z * 1.12], [x + 0.13, 4.9, z * 1.12], 0.24); for (let i = n0; i <= n1; i++) { const y = L2.y0 + L2.d * i; B.box(x - 0.01, y - 0.055, z, 0.15, 0.045, 0.09, 'panel2'); B.box(x - 0.09, y - 0.015, z, 0.035, 0.07, 0.09, 'panel2'); } } B.truss([L2.x + 0.13, 4.9, -1.1], [L2.x + 0.13, 4.9, 1.1], 0.24); B.truss([L2.x2 + 0.13, 4.9, -1.1], [L2.x2 + 0.13, 4.9, 1.1], 0.24); for (const z of [-0.81, 0.81]) B.truss([L2.x, 4.9, z], [L2.x2 + 0.2, 4.9, z], 0.24); B.lamp((L2.x + L2.x2) / 2, 4.72, 0, [-0.15, -1, 0]); bar(B, 'x', L2.x, L2.y0);
      B.lamps.push({ k: 'red', p: [L2.x + 0.6, WY + 0.35, -1.0], r: 4.2, i: 1.4 });
    },
    span(B, G, WY) {
      const SP = G.SPAN; B.deck(14.3, SP.x0 + 0.02, SP.y); B.box(14.14, 0.15, 0, 0.32, 0.30, 1.8, 'panel2'); { const c = (SP.x0 + SP.x1) / 2, L = SP.x1 - SP.x0, y0 = SP.y - 0.1, h = 2.5; for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) B.box(SP.x0 + L * (i + 0.5) / 4, y0 + h / 2, s * 0.765, L / 4 - 0.02, h, 0.07, i % 2 ? 'panel3' : 'panel', { wall: 1 }); B.box(c, y0 + h + 0.03, s * 0.78, L, 0.07, 0.14, 'panel2'); B.box(c, y0 - 0.04, s * 0.78, L, 0.07, 0.14, 'steel'); for (let i = 0; i <= 4; i++) { const x = SP.x0 + 0.1 + (L - 0.2) * i / 4; B.pipe([x, y0 + h, s * 0.86], [x, WY - 0.6, s * 0.86], 0.05, 'steel', { seg: 6 }); B.pipe([x, 0.6, s * 0.86], [x, WY + 0.1, s * 1.6], 0.026, 'steel', { seg: 4, thin: 1 }); } } for (const x of [SP.x0 + 1.5, SP.x1 - 1.6]) { B.beacon(x, y0 + h + 0.05, -0.9); B.beacon(x, y0 + h + 0.05, 0.9); } }
      B.gate((SP.x0 + SP.x1) / 2, 6.2, 2.4, { lamps: [-1.3, 1.3], red: 1, dir: [0.25, -1, 0] }); B.box(SP.x1 + 1.1, 0.03, 0, 1.0, 0.06, 2.0, 'pad', { top: 1 });
    },
    belt(B, G, WY) {
      { const a = 24.15, e = 32.05, c = (a + e) / 2; B.box(c, -0.045, 0, e - a, 0.05, 0.98, 'dark', { top: 1 }); for (const z of [-0.54, 0.54]) { B.box(c, -0.09, z, e - a, 0.18, 0.07, 'steel'); } for (const x of [a, e]) B.pipe([x, -0.06, -0.52], [x, -0.06, 0.52], 0.06, 'steel', { seg: 10 }); for (let i = 0; i < 5; i++) { const x = a + 0.3 + i * (e - a - 0.6) / 4; for (const z of [-0.5, 0.5]) B.pipe([x, -0.15, z], [x, WY - 0.6, z], 0.05, 'steel', { seg: 6 }); }
        for (let i = 0; i <= 10; i++) { const x = a + 0.1 + i * (e - a - 0.2) / 10; let p = null; for (let k = 0; k <= 9; k++) { const t = Math.PI * k / 9, q = [x, 0.16 + 0.95 * Math.pow(sin(t), 0.8), 0.62 * cos(t)]; if (p) B.pipe(p, q, i % 5 ? 0.017 : 0.03, 'steel', { seg: 5, thin: 1 }); p = q; } for (const z of [-0.62, 0.62]) B.pipe([x, 0.16, z], [x, -0.1, z * 0.92], 0.02, 'steel', { seg: 5, thin: 1 }); } for (let k = 0; k <= 9; k++) { const t = Math.PI * k / 9; B.pipe([a + 0.1, 0.16 + 0.95 * Math.pow(sin(t), 0.8), 0.62 * cos(t)], [e - 0.1, 0.16 + 0.95 * Math.pow(sin(t), 0.8), 0.62 * cos(t)], 0.009, 'steel', { seg: 4, thin: 1 }); }
        const N = 18, st = (e - a) / N; B.group('slats', (sim, b, now) => [a - ((now * G.BELT.v) % st), 0, 0, 0, 0, 0], g => { for (let i = 1; i <= N; i++) g.box(i * st, -0.012, 0, 0.055, 0.022, 0.94, i % 3 ? 'steel' : 'bone', { top: 1 }); }); }
      B.gate(27.2, 5.4, 2.6, { lamps: [-1.2, 1.2], red: 1 });
    },
    door(B, G, WY) {
      G.DOOR.forEach(d => { for (const z of [-0.98, 0.98]) { B.box(d.x, 1.45, z, 0.26, 2.9, 0.18, 'steel'); B.box(d.x - 0.14, 1.45, z, 0.02, 2.7, 0.10, 'panel2'); } B.box(d.x, 2.98, 0, 0.34, 0.26, 2.2, 'steel'); B.truss([d.x, 3.28, -1.05], [d.x, 3.28, 1.05], 0.30); B.lamp(d.x - 0.3, 2.84, 0, [-0.7, -1, 0]); }); B.dyn.doors = G.DOOR.map(d => d.x); B.dyn.kg = G.KG;
      B.gate(37.0, 5.0, 2.6, { lamps: [-1.5, 1.5], red: 1 });
    },
    cradle(B, G, WY) {
      const H = G.HY, TY = top(B, G.at.cradle, WY);
      G.CRADLE.forEach(x => { for (const z of [-0.62, 0.62]) { B.box(x, (H + TY) / 2 - 0.06, z * 1.06, 0.07, TY - H - 0.10, 0.07, 'steel'); B.pipe([x, TY - 0.2, z * 1.06], [x - 0.55, TY - 0.05, z * 1.06], 0.03, 'steel', { seg: 5 }); B.box(x - 0.085, H + 0.005, z, 0.14, 0.045, 0.13, 'red', { rz: -0.62 }); B.box(x + 0.085, H + 0.005, z, 0.14, 0.045, 0.13, 'red', { rz: 0.62 }); B.box(x, H - 0.05, z, 0.07, 0.05, 0.13, 'steel'); B.box(x, H + 0.05, z * 1.13, 0.10, 0.26, 0.03, 'dark'); } }); bar(B, 'x', G.CRADLE[0], H + 0.01);
    },
    pillar(B, G, WY) {
      const TY = top(B, G.at.pillar, WY);
      G.PIL.forEach((p, i) => { B.truss([p.x, TY, -1.5], [p.x, TY, 0.95], 0.30); B.group('pil' + i, (sim, b, now, m, dt) => { const on = b.k === 'hug' && b.n === i; if (on) { m.a = b.a; m.s = b.sink || 0; } else { m.a = (m.a || 0) - (p.rot ? dt * TAU / p.P : 0); if (!past(sim, 'pillar') && !at(sim, 'pillar')) m.s = 0; } return [p.x, -(m.s || 0), 0, 0, m.a, 0]; }, g => { const y0 = 2.02, y1 = 5.30; g.pipe([0, y0, 0], [0, y1, 0], G.PR, 'panel', { seg: 22, cap: 'panel' }); g.pipe([0, y1, 0], [0, y1 + 0.05, 0], G.PR + 0.09, 'steel', { seg: 20, cap: 'steel' }); g.pipe([0, y1, 0], [0, y1 + 1.2, 0], 0.045, 'dark', { seg: 8 }); g.pipe([0, 3.30, 0], [0, 3.36, 0], G.PR + 0.006, 'dark', { seg: 22 }); for (let k = 0; k < 4; k++) { const a = TAU * k / 4 + 0.35; g.box(sin(a) * (G.PR + 0.004), 3.95, cos(a) * (G.PR + 0.004), 0.05, 2.5, 0.05, 'panel2'); } }); });
    },
    ledge(B, G, WY) {
      top(B, G.at.ledge, WY);
      G.LEDGE.forEach((q, i) => { const L = q[1] - q[0], c = (q[0] + q[1]) / 2, f = g => { g.box(c, i === 1 ? -0.035 : -0.022, i === 1 ? -0.270 : -0.285, L, i === 1 ? 0.07 : 0.045, i === 1 ? 0.10 : 0.06, i === 1 ? 'bone' : 'red'); g.box(c, 0.10, -0.40, L + 0.12, 0.62, 0.17, 'panel3', { wall: 1 }); g.box(c, 0.43, -0.40, L + 0.16, 0.05, 0.22, 'steel'); g.box(c, -0.23, -0.40, L + 0.16, 0.05, 0.22, 'steel'); for (const x of [q[0] + 0.15, q[1] - 0.15]) { g.pipe([x, 0.45, -0.40], [x, 1.5, -0.40], 0.035, 'steel', { seg: 6 }); g.pipe([x, 0.5, -0.40], [x + 0.3, 1.4, -0.40], 0.016, 'steel', { seg: 4, thin: 1 }); } }; B.group('ledge' + i, sim => [0, q[2] + (i === 2 ? 0.10 * sin(sim.S.now * 2.1) : 0), 0, 0, 0, 0], f); });
    },
    edge(B, G, WY) {
      const H = G.HY, TY = top(B, G.at.edge, WY);
      G.EDGE.slice(0, -1).forEach((x, i) => { const w = 0.66, f = g => { g.box(0, -0.10, -0.36, w, 0.54, 0.09, 'panel3', { wall: 1 }); g.box(0, -0.012, -0.300, w - 0.10, i === 2 ? 0.05 : 0.024, i === 2 ? 0.07 : 0.042, i === 2 ? 'bone' : G.ETILT[i] ? 'steel' : 'red'); g.box(0, 0.19, -0.36, w + 0.05, 0.05, 0.13, 'steel'); g.box(0, -0.39, -0.36, w + 0.05, 0.05, 0.13, G.ETILT[i] ? 'panel2' : 'steel'); if (G.ETILT[i]) { g.pipe([0, 0.45, -0.48], [0, 0.45, -0.20], 0.07, 'dark', { seg: 12, cap: 'dark' }); g.box(0, 0.31, -0.36, 0.06, 0.28, 0.06, 'steel'); } else for (const k of [-0.24, 0.24]) g.box(k, 0.55, -0.40, 0.05, 0.74, 0.05, 'steel'); }; B.group('edge' + i, (sim, b, now, m, dt) => { const a = b.k === 'edge' && b.i === i && G.ETILT[i] ? b.sw * 0.55 : 0; return [x, H, 0, 0, 0, near(m, a, dt * 9)]; }, f); if (G.ETILT[i]) B.box(x, H + 0.95, -0.40, 0.07, 1.1, 0.07, 'steel'); B.box(x, TY - 0.45, -0.9, 0.06, 0.06, 1.1, 'steel'); });
    },
    pipe(B, G, WY) {
      const H = G.HY, TY = top(B, G.at.pipe, WY);
      const X1 = G.PIPE.rail + 0.2; for (const z of [-0.58, 0.58]) { B.pipe([33.2, H - 0.045, z], [X1, H - 0.045, z], 0.030, 'steel', { seg: 9 }); B.pipe([G.PIPE.from - 0.3, H - 0.045, z], [G.PIPE.from + 0.5, H - 0.045, z], 0.036, 'bone', { seg: 9 }); for (const x of [33.4, 33.4 + (X1 - 33.5) / 3, 33.4 + (X1 - 33.5) * 2 / 3, X1 - 0.1]) { B.pipe([x, H - 0.05, z * 1.06], [x, TY - 0.1, z * 1.06], 0.026, 'steel', { seg: 5 }); B.box(x, H - 0.05, z * 1.06, 0.08, 0.10, 0.07, 'dark'); } B.box(X1, H, z, 0.08, 0.20, 0.12, 'red'); } B.group('pipe', (sim, b, now, m) => { if (b.k === 'pipe') m.x = b.x; else if (!at(sim, 'pipe')) m.x = G.PIPE.from; const x = m.x || G.PIPE.from; return [x, H, 0, 0, 0, -x * 20]; }, g => g.pipe([0, 0, -0.72], [0, 0, 0.72], 0.025, 'steel', { seg: 10, cap: 'steel' })); B.box(G.PIPE.land + 0.5, 2.05, 0, 1.0, 0.10, 2.1, 'red', { top: 1 });
    },
  };
  // ---------- FINAL の塔 ----------
  function tower(G) {
      const B = builder(); B.box(0, -0.30, 0, 40, 0.6, 40, 'conc', { top: 1 }); B.box(0, 0.05, 0.2, 3.0, 0.10, 2.4, 'deck', { top: 1 }); const H = 23.5; for (const [x, z] of [[-1.75, -1.5], [1.75, -1.5], [-1.75, 1.5], [1.75, 1.5]]) { B.truss([x, 0, z], [x, H, z], 0.44); B.lamps.push({ k: 'red', p: [x, 0.5, z], r: 5.5, i: 1.6 }); } for (let y = 3.2; y < H; y += 3.35) { B.truss([-1.75, y, -1.5], [1.75, y, -1.5], 0.26); for (const x of [-1.75, 1.75]) B.truss([x, y, -1.5], [x, y, 1.5], 0.26); if (y > 3) { B.lamp(-1.55, y - 0.3, 1.35, [0.5, 0.4, -1]); B.lamp(1.55, y - 0.3, 1.35, [-0.5, 0.4, -1]); } }
      // 裾の足場：左右へ広がる
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = s * (1.75 + 1.9 * (k + 1)), h = [13.4, 9.0, 4.8][k]; for (const z of [-1.5, 1.2]) B.pipe([x, 0, z], [x, h, z], 0.05, 'steel', { seg: 6 }); for (let y = 1.5; y < h; y += 2.2) { B.pipe([x - s * 1.9, y, -1.5], [x, y, -1.5], 0.032, 'steel', { seg: 5, thin: 1 }); B.pipe([x - s * 1.9, y + (y % 4.4 < 2.2 ? 0 : 2.1), -1.5], [x, y + (y % 4.4 < 2.2 ? 2.1 : 0), -1.5], 0.024, 'steel', { seg: 4, thin: 1 }); B.pipe([x, y, -1.5], [x, y, 1.2], 0.026, 'steel', { seg: 4, thin: 1 }); } B.lamp(x, h - 0.2, 0.9, [-s * 0.5, 0.25, -0.6]); }
      // 垂直の登り壁と突起
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) B.box(s * 0.525, 0.10 + 0.71 + i * 1.42, -0.34, 1.035, 1.405, 0.08, (i + (s > 0 ? 1 : 0)) % 2 ? 'wallf' : 'wallf2', { wall: 1 }); for (const s of [-1, 1]) { B.box(s * 1.08, 4.36, -0.33, 0.06, 8.52, 0.14, 'steel'); for (let i = 0; i < 5; i++) B.pipe([s * 0.9, 0.9 + i * 1.8, -0.4], [s * 1.6, 1.3 + i * 1.8, -1.35], 0.03, 'steel', { seg: 5 }); } B.box(0, 8.65, -0.34, 2.2, 0.06, 0.16, 'panel2');
      G.HOLD.forEach((h, i) => { const a = ((i * 37) % 11) / 11 - 0.5; B.box(h[0], h[1], -0.265, 0.17, 0.062, 0.075, 'red', { rz: a * 0.9 }); B.box(h[0] + a * 0.05, h[1] - 0.03, -0.285, 0.11, 0.075, 0.035, 'red', { rz: a * 1.6 }); });
      // 塔の鉄棒
      const PO = G.POST; for (const x of [-0.70, 0.70]) { B.truss([x * 1.14, 8.6, -0.16], [x * 1.14, 11.9, -0.16], 0.22); for (let i = 0; i <= PO.s.length; i++) { const y = PO.y0 + PO.d * i; B.box(x, y - 0.055, 0.01, 0.09, 0.045, 0.16, 'panel2'); B.box(x, y - 0.015, 0.095, 0.09, 0.07, 0.035, 'panel2'); } B.pipe([x * 1.14, 11.8, -0.16], [x * 2.3, 11.9, -1.3], 0.03, 'steel', { seg: 5 }); } bar(B, 'z', 0, PO.y0);
      // 綱と頂上
      B.dyn.rope = { y0: 9.6, y1: 22.6 }; B.box(0, 22.7, 0, 3.6, 0.16, 0.3, 'steel'); for (let i = 0; i < 3; i++) B.box(-1.46, 12.95 + i * 3, 1.52, 0.06, 0.34, 0.5, 'sign', { sign: (8 - i * 3) + 'm', face: 'z', w: 0.5, h: 0.34 });
      B.box(0.17, 21.235, -0.04, 0.24, 0.10, 0.24, 'dark'); B.pipe([0.17, 21.27, -0.04], [0.17, 22.65, -0.04], 0.03, 'steel', { seg: 6 }); B.dyn.button = { p: [0.17, 21.165, -0.04], up: 1 }; for (const x of [-1.2, 0, 1.2]) B.lamp(x, 23.1, 0.6, [0, -1, 0.1]); B.box(0, 23.5, -1.5, 3.9, 0.5, 0.5, 'steel'); B.box(0, 23.1, 1.76, 2.9, 0.62, 0.08, 'sign', { sign: 'FINAL STAGE', face: 'z', w: 2.9, h: 0.62 }); for (const s of [-1, 1]) B.pipe([s * 1.75, H, 1.5], [s * 0.9, H + 2.2, 0], 0.06, 'steel', { seg: 6 }); B.truss([-0.95, H + 2.2, 0], [0.95, H + 2.2, 0], 0.30); B.beacon(0, H + 2.4, 0);
      B.crowd = { x0: -22, x1: 22, z: -9, y: 0.2, rows: 9, ring: 1 }; B.tower = H; B.x0 = -12; B.x1 = 12; return B;
    }
  // ---------- ステージを組む ----------
  // 返すもの：base（両岸・足場・門・ゴール）と、parts（仕掛け。dx・dy だけずらして置く）
  const made = {}; let made2 = 0, tmpN = 0;
  function part(id, lv, dy) { const k = id + lv + '/' + dy.toFixed(2), O = root.SteelOwn.get(id); if (made[k] && !(O && O.tmp)) return made[k]; if (O && ++made2 > 120) { made2 = 0; for (const q in made) delete made[q]; } const WY = WY0 - dy, B = builder(WY), G = root.SteelCore.geo({ [id]: lv }); if (PART[id]) PART[id](B, G, WY); else root.SteelOwnLook.draw(B, G.OWN[id], WY, id); if (O && O.tmp) return { key: k + '~' + ++tmpN, tmp: 1, id, B }; return (made[k] = { key: k, id, B }); }
  const parts = st => st.areas.map((a, n) => ({ ...part(a.id, a.lv, a.dy), dx: a.dx, dy: a.dy, n }));
  function build(st, i) {
    if (st.tower) { const B = tower(st.geo); return { tower: B.tower, x0: B.x0, x1: B.x1, crowd: B.crowd, base: null, parts: [{ key: 'tower' + st.lv, id: 'tower', dx: 0, dy: 0, B }] }; }
    const B = builder(), E = st.end + 1.6, last = st.decks[st.decks.length - 1]; banks(B, -7, E + 5); st.decks.forEach(([a, b, y], n) => B.deck(a, b, y, 1.28)); B.rail(-3.0, 1.6, st.y, -1.25); gateSign(B, 0.2, st.y + (st.areas[0].id === 'span' ? 1.9 : 0), st.name); B.rail(Math.max(last[0] + 0.2, st.goal.x - 1.4), last[1] - 0.1, st.goal.y, -1.25); goal(B, st.goal.x, st.goal.y); B.gate(st.goal.x + 1.5, st.goal.y + 4.9, 2.6, { lamps: [-1.5, 0, 1.5], dir: [-0.8, -1, 0], red: 1 });
    return { x0: B.x0, x1: B.x1, crowd: B.crowd, base: B, parts: parts(st) };
  }
  // ぶら下がる仕掛けの、上の梁と両端の柱
  function top(B, k, WY) { const TY = 5.85, a = k.eL - 0.55, b = k.eR + 0.55; for (const z of [-1.5, 0.95]) B.truss([a, TY, z], [b, TY, z], 0.36, 'steel', 1.5); for (const x of [a + 0.2, b - 0.2]) { B.truss([x, WY - 0.6, -1.5], [x, TY - 0.15, -1.5], 0.36); B.truss([x, TY, -1.5], [x, TY, 0.95], 0.36); B.lamps.push({ k: 'red', p: [x, WY + 0.35, -1.5], r: 4.2, i: 1.3 }); } const n = Math.max(1, Math.round((b - a) / 5)); for (let i = 0; i < n; i++) { const x = a + (b - a) * (i + 0.5) / n; B.lamp(x, TY - 0.28, 0.55, [0, -1, -0.15]); B.pipe([x, TY, -1.5], [x, TY, 0.95], 0.05, 'steel', { seg: 6 }); } return TY; }
  const lerp = (a, b, t) => a + (b - a) * t;
  // 手で跳ね上げる鉄棒。ax：棒の向き。使う前は最初の場所、使い終わったら最後の場所に残る
  function bar(B, ax, x0, y0) { const z = ax === 'z', len = z ? 0.80 : 0.86; B.group('bar', (sim, b, now, m, dt) => { const use = b.k === 'bar' || (b.k === 'fall' && m.p); if (b.k === 'bar') { m.p = [b.x, b.y]; m.q = (b.tilt || 0) * 0.055 / 0.24; } else if (!use && sim.S.ph === 'intro') m.p = null; const p = m.p || [x0, y0], q = near(m, m.p ? Math.atan(m.q || 0) : 0, dt * 30), c = b.k === 'bar' ? 0.018 * (b.c || 0) : 0; return z ? [p[0], p[1] - c * 0.2, 0, 0, 0, -q] : [p[0], p[1] - 0.005, 0, q, 0, 0]; }, g => { g.pipe(z ? [-len, 0, 0] : [0, 0, -len], z ? [len, 0, 0] : [0, 0, len], 0.021, 'steel', { seg: 10, cap: 'steel' }); for (const s of [-1, 1]) g.pipe(z ? [s * len * 0.93, 0, 0] : [0, 0, s * len * 0.93], z ? [s * len, 0, 0] : [0, 0, s * len], 0.027, 'red', { seg: 10, cap: 'red' }); }); }
  // ステージ名の門。奥の2本の塔から、梁を前へ張り出す（手前に柱を立てると、挑戦者が隠れる）。2枚の壁は真後ろの高い所から写すので、最初に置いた時だけ門を高くする
  function gateSign(B, x, y, s) { const WY = WY0; for (const k of [-0.45, 0.45]) { B.truss([x + k, WY - 0.6, -2.5], [x + k, y + 3.7, -2.5], 0.30); B.truss([x + k, y + 3.5, -2.7], [x + k, y + 3.5, 1.9], 0.26); } B.pipe([x - 0.45, y + 2.2, -2.5], [x - 0.45, y + 3.4, -1.3], 0.04, 'steel', { seg: 6 }); B.pipe([x + 0.45, y + 2.2, -2.5], [x + 0.45, y + 3.4, -1.3], 0.04, 'steel', { seg: 6 }); for (const z of [-1.2, 1.2]) B.pipe([x - 0.45, y + 3.36, z], [x - 0.45, y + 3.2, z], 0.02, 'steel', { seg: 4 }); B.box(x - 0.45, y + 2.95, 0, 0.10, 0.50, 2.8, 'sign', { sign: s, face: 'x' }); B.lamp(x, y + 3.26, -0.9, [0.4, -1, 0]); B.lamp(x, y + 3.26, 0.9, [0.4, -1, 0]); }
  // ゴールの台とボタン
  function goal(B, x, y) { B.box(x, y + 0.48, 0, 0.34, 0.96, 0.44, 'steel'); B.box(x, y + 0.985, 0, 0.44, 0.05, 0.54, 'red'); B.dyn.button = { p: [x - 0.02, y + 1.03, 0] }; }
  Object.assign(PART, root.SteelMoreLook.set({ top, at, past, near, lerp, uprights }));
  root.SteelSet = { WY: WY0, build, parts, rng };
})(window);
