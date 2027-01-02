// STEEL STAGE（試作）：自分で組み立てる障害物の計算（画面を持たない。node でも動く）
// ・横から見た格子（1マス 0.6m）に部品を置く。i：左からのマス、j：手前の足場からの高さ、d：向き、n：長さ
// ・部品の並びから、足場・つかまる所・登る所をつなぎ、挑戦者が渡る道すじ（1手ごとの一覧）を探す。道すじの通りに走らせる
// ・core.js より先に読み込む。core.js が、名前（KIT）・寸法（geo）・動き（sims）を取り込む
(function (root) {
  'use strict';
  const U = 0.6, W0 = 5, W1 = 14, H1 = 4, J1 = 8, MAX = 60, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  // ---------- 部品 ----------
  // g：棚の組（0 骨組み・1 足で渡る・2 腕で渡る・3 じゃま）、d：置ける向き（0 右・1 上・2 右上・3 右下・4 下・なし 点）、n：長さの下限と上限、c：はじめの色
  const PART = {
    S: { name: '鉄骨', g: 0, d: [0, 1, 2, 3], n: [1, 10], say: '床や鉄棒を支える骨組み。下まで届くと立つ' },
    F: { name: '床板', g: 1, d: [0], n: [1, 8], say: '走って渡れる' },
    B: { name: '細い梁', g: 1, d: [0], n: [2, 8], say: '傾きを戻しながら渡る。長いほどむずかしい' },
    T: { name: '跳ね床', g: 1, d: [], n: [1, 1], say: '沈んだ瞬間に踏み切ると、高く遠くへ跳べる' },
    W: { name: '傾く板', g: 1, d: [0], n: [3, 5], say: '真ん中を越えると、反対へ傾く' },
    M: { name: '動く床', g: 1, d: [0], n: [4, 8], say: '左右に動く。近づいた時に跳び乗る' },
    P: { name: '壁の箱', g: 1, d: [1], n: [1, 3], say: '道をふさぐ。よじ登って越える' },
    N: { name: '登り網', g: 1, d: [1], n: [2, 7], say: '上の段へ登る。下りるのにも使える' },
    H: { name: '鉄棒', g: 2, d: [], n: [1, 1], say: '前に振れた時に、次へ飛ぶ' },
    R: { name: '振り綱', g: 2, d: [4], n: [2, 5], say: '長いほど大きく振れて、遠くへ飛べる' },
    L: { name: '指の縁', g: 2, d: [0], n: [1, 6], say: '指でぶら下がり、横へ進む' },
    A: { name: '回る腕', g: 3, d: [], n: [1, 1], say: '下の床を通る人をはじく。床から2〜3マス上に置く' },
    D: { name: '振り子', g: 3, d: [4], n: [2, 6], say: '下の床や梁を、横から打つ。先が床から1マス上に来るように' },
    X: { name: '照明', g: 0, d: [], n: [1, 1], say: '下を照らす' },
    Y: { name: '旗', g: 0, d: [], n: [1, 1], say: '飾り。風で揺れる' }
  }, KEYS = Object.keys(PART), DIR = [[1, 0], [0, 1], [1, 1], [1, -1], [0, -1]];
  const ends = p => { const v = DIR[p.d] || [0, 0]; return [p.i + v[0] * p.n, p.j + v[1] * p.n]; };
  // 部品が通る格子の点
  function dots(p) { if (p.k === 'T') return [[p.i - 1, p.j], [p.i, p.j], [p.i + 1, p.j]]; if (p.k === 'P') { const r = []; for (let q = 0; q <= p.n; q++) r.push([p.i, p.j + q], [p.i + 1, p.j + q]); return r; } if (p.k === 'W') return [[p.i + Math.floor(p.n / 2), p.j], [p.i + Math.ceil(p.n / 2), p.j]]; if (p.k === 'D' || p.k === 'R') return [[p.i, p.j]]; const v = DIR[p.d], r = []; if (!PART[p.k].d.length) return [[p.i, p.j]]; for (let q = 0; q <= p.n; q++) r.push([p.i + v[0] * q, p.j + v[1] * q]); return r; }
  // 格子からはみ出していないか
  function fits(p, D) { const K = PART[p.k]; if (!K || p.n < K.n[0] || p.n > K.n[1] || (K.d.length ? !K.d.includes(p.d) : false)) return false; const [i, j] = ends(K.d.length ? p : { ...p, d: 9 }), x1 = p.k === 'P' ? p.i + 1 : Math.max(p.i, i) + (p.k === 'T' ? 1 : 0), x0 = Math.min(p.i, i) - (p.k === 'T' ? 1 : 0); return x0 >= 0 && x1 <= D.w && Math.min(p.j, j) >= 0 && Math.max(p.j, j) <= J1; }
  const same = (a, b) => a.k === b.k && a.i === b.i && a.j === b.j && a.d === b.d && a.n === b.n;

  // ---------- 符号 ----------
  // 版1文字・幅・先の足場の高さ、そのあと部品1つにつき4文字（種類と色・i・j・向きと長さ）
  const A62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const enc = D => '1' + A62[D.w] + A62[D.h] + D.p.map(p => A62[KEYS.indexOf(p.k) * 4 + (p.c || 0)] + A62[p.i] + A62[p.j] + A62[(PART[p.k].d.length ? p.d : 0) * 12 + p.n - 1]).join('');
  function dec(t) {
    if (typeof t !== 'string' || !/^1[0-9a-zA-Z]{2}([0-9a-zA-Z]{4}){0,60}$/.test(t)) return null; const v = k => A62.indexOf(t[k]), D = { w: v(1), h: v(2), p: [] }; if (D.w < W0 || D.w > W1 || D.h > H1) return null;
    for (let k = 3; k < t.length; k += 4) { const a = v(k), e = v(k + 3), K = KEYS[a >> 2], p = { k: K, c: a & 3, i: v(k + 1), j: v(k + 2), d: Math.floor(e / 12), n: e % 12 + 1 }; if (!K) return null; if (!PART[K].d.length) p.d = 0; if (!fits(p, D) || D.p.some(q => same(p, q))) return null; D.p.push(p); } return D;
  }
  const idOf = code => { let a = 2166136261; for (let i = 0; i < code.length; i++) { a ^= code.charCodeAt(i); a = Math.imul(a, 16777619); } a >>>= 0; let s = ''; for (let i = 0; i < 7; i++) { s += String.fromCharCode(97 + a % 26); a = Math.floor(a / 26); } return 'z' + s; };
  const clean = n => String(n || '').replace(/[<>&"'`\\_.~\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12) || '自作の仕掛け';

  // ---------- 支え ----------
  // 両岸か、水の底に届く鉄骨まで、つながっていない部品の番号
  function loose(D) {
    const at = new Map(), up = D.p.map((_, i) => i), f = i => (up[i] === i ? i : (up[i] = f(up[i]))), ok = new Set(); D.p.forEach((p, n) => dots(p).forEach(([i, j]) => { const k = i + ',' + j; if (at.has(k)) up[f(n)] = f(at.get(k)); else at.set(k, n); }));
    D.p.forEach((p, n) => { const L = dots(p); if ((p.k === 'S' && L.some(q => q[1] === 0)) || L.some(([i, j]) => (i === 0 && j === 0) || (i === D.w && j === D.h))) ok.add(f(n)); }); const roots = new Set(D.p.map((_, n) => f(n)).filter(r => !ok.has(r))); return [...roots].map(r => D.p.map((_, n) => n).filter(n => f(n) === r));
  }
  // 浮いている部品に、下まで届く柱を足す。足した数を返す（無理なら -1）
  function prop(D) {
    let add = 0; for (let t = 0; t < 30; t++) { const G = loose(D)[0]; if (!G) return add; const L = G.flatMap(n => dots(D.p[n])), xs = [...new Set(L.map(q => q[0]))].sort((a, b) => a - b), wide = xs[xs.length - 1] - xs[0]; const pick = wide > 4 ? [xs[0], xs[xs.length - 1]] : [xs[Math.floor(xs.length / 2)]]; let n = 0; for (const i of pick) { const j = Math.min(...L.filter(q => q[0] === i).map(q => q[1])); const p = j ? { k: 'S', c: 0, i, j: 0, d: 1, n: j } : { k: 'S', c: 0, i, j: 0, d: 1, n: 1 }; if (D.p.length >= MAX) return -1; if (D.p.some(q => same(q, p))) continue; D.p.push(p); add++; n++; } if (!n) return -1; } return add;
  }

  // ---------- 道すじ ----------
  const GAP = 2.45, SWG = 1.85, RCH = 2.45, WT = { leg: [1, 2.3], arm: [2.1, 0.7], all: [1, 1] };
  function world(D) {
    const P = D.p, F = [{ k: 'deck', i0: -2, i1: 0, j: 0, p: -1 }, { k: 'deck', i0: D.w, i1: D.w + 1, j: D.h, p: -2 }], H = [], N = [], Z = [], box = [];
    P.forEach((p, n) => { const q = { k: p.k, i0: p.i, i1: p.i + p.n, j: p.j, p: n }; if ('FBWM'.includes(p.k)) F.push(q); else if (p.k === 'T') F.push({ ...q, i0: p.i - 1, i1: p.i + 1 }); else if (p.k === 'P') { F.push({ k: 'P', i0: p.i, i1: p.i + 1, j: p.j + p.n, p: n }); box.push({ i: p.i, j0: p.j, j1: p.j + p.n, p: n }); } else if (p.k === 'H') H.push({ k: 'H', i0: p.i, i1: p.i, x: p.i * U, y: p.j * U, p: n }); else if (p.k === 'R') H.push({ k: 'R', i0: p.i, i1: p.i, x: p.i * U, y: (p.j - p.n) * U + 0.35, top: p.j * U, L: p.n * U - 0.35, p: n }); else if (p.k === 'L') H.push({ k: 'L', i0: p.i, i1: p.i + p.n, x: p.i * U, y: p.j * U, p: n }); else if (p.k === 'N') N.push({ i: p.i, j0: p.j, j1: p.j + p.n, p: n }); else if (p.k === 'A' || p.k === 'D') Z.push({ k: p.k, i: p.i, j: p.k === 'D' ? p.j - p.n : p.j, p: n }); });
    return { D, F, H, N, Z, box };
  }
  // type：leg 足の道を選ぶ人・arm 腕の道を選ぶ人・all その間
  function path(D, type = 'all', V = world(D)) {
    const { F, H, N, Z, box } = V, [wl, wa] = WT[type], X = i => i * U;
    // 人の通る線（体の真ん中）を、床や箱がふさいでいないか
    const cross = (x0, y0, x1, y1, skip) => { const T = [...F.filter(f => f.k !== 'deck').map(f => [X(f.i0), X(f.i1), f.j * U - 0.1, f.j * U, f.p]), ...box.map(b => [X(b.i), X(b.i + 1), b.j0 * U, b.j1 * U, b.p])]; for (const [a, b, c, d, p] of T) { if (skip.includes(p)) continue; for (let q = 1; q < 12; q++) { const x = lerp(x0, x1, q / 12), y = lerp(y0, y1, q / 12); if (x > a + 0.04 && x < b - 0.04 && y + 0.62 > c && y - 0.55 < d) return true; } } return false; };
    const shut = (f, i) => F.some(c => c !== f && c.i0 <= i && c.i1 >= i + 1 && c.j > f.j && c.j < f.j + 3) || box.some(b => b.p !== f.p && b.i === i && b.j1 > f.j && b.j0 < f.j + 3); // 床 f の i〜i+1 が通れない
    const room = (f, i) => (i > f.i0 && !shut(f, i - 1)) || (i < f.i1 && !shut(f, i)); // そこに立てるか
    const hot = (f, i) => Z.filter(z => z.i === i && f.i0 < i && f.i1 > i && (z.k === 'A' ? z.j - f.j >= 2 && z.j - f.j <= 3 : z.j - f.j >= 0 && z.j - f.j <= 2)), body = h => !F.some(f => X(f.i0) - 0.2 < h.x && X(f.i1) + 0.2 > h.x && h.k !== 'L' && f.j * U > h.y - 1.45 && f.j * U < h.y + 0.05) && !box.some(b => h.k !== 'L' && X(b.i) - 0.2 < h.x && X(b.i + 1) + 0.2 > h.x && b.j1 * U > h.y - 1.45 && b.j0 * U < h.y); const HO = H.map(body);
    const ends2 = f => f.k === 'W' || f.k === 'M', St = (f, i) => `F${f}:${i}`;
    // s：いまの場所。次に行ける所を全部返す
    function next(s) {
      const R = [], go = (to, c, st) => R.push({ to, c, st });
      const toHold = (x, y, r, a, max, t, o) => H.forEach((h, n) => { if (!HO[n]) return; const dx = h.x - x, e = h.y - y; if (dx < a || dx > max(e) || !r(e) || cross(x, y + 1, h.x, h.y - 1, [o.p])) return; if (o.h === n) return; go(h.k === 'L' ? `L${n}:${h.i0}` : 'H' + n, (1 + 1.1 * (dx / Math.max(0.1, max(e))) ** 2) * wa, { t, ...o, x0: x, y0: y, x1: h.x, y1: h.y, to: 'h', q: h.p, gap: dx, dem: clamp(dx / max(e)) }); });
      const toFloor = (x, y, o) => F.forEach((g, m) => { if (m === o.f || g === F[0]) return; const gy = g.j * U, dy = gy - y, gx = X(g.i0), gap = gx - x; if (o.boost ? dy > 2.45 : dy > 0.65) return; if (dy < -2.45) return; const mx = GAP + (o.boost ? 0.65 : 0) + (dy < 0 ? Math.min(0.6, -dy * 0.3) : -dy * (o.boost ? 0.35 : 0.9)); let i = g.i0; if (gap < 0.01) { if (ends2(g) && gap < -0.01) return; i = Math.max(g.i0, Math.round(x / U) + (gap < -0.01 ? 1 : 0)); if (i > g.i1 || (gap < -0.01 && dy >= 0)) return; } else if (gap > mx) return; if (!room(g, i)) return; const d = Math.max(0, gap), tx = gap < -0.01 ? X(i) - 0.1 : gx + 0.12; if (cross(x, y + 1, tx, gy + 1, [o.p, g.p])) return; const mv = g.k === 'M' ? 1 : 0, easy = d < 0.05 && dy <= 0.65 && dy >= -1.25 && !o.boost && !mv && F[o.f].k !== 'M'; go(St(m, i), easy ? 0.5 * wl : (1 + 1.4 * (d / mx) ** 2) * wl, { t: easy ? 'hop' : 'jump', ...o, x0: x, y0: y, x1: tx, y1: gy, to: 'f', g: m, q: g.p, cart: mv, gap: d, dem: clamp(Math.max(d / mx, o.boost && dy > 1.3 ? dy / 2.9 : 0)) }); });
      if (s[0] === 'F') {
        const [a, b] = s.slice(1).split(':').map(Number), f = F[a], x = X(b), y = f.j * U, o = { f: a, p: f.p, boost: f.k === 'T' ? 1 : 0 };
        if (ends2(f)) { if (b === f.i0) { let ok = true; for (let i = f.i0; i < f.i1; i++) if (shut(f, i)) ok = false; if (ok) go(St(a, f.i1), (f.k === 'W' ? 2 : 2.4) * wl, { t: f.k === 'W' ? 'tip' : 'ride', f: a, p: f.p, x0: x, x1: X(f.i1), y0: y, y1: y }); return R; } }
        else if (b < f.i1 && !shut(f, b)) { const z = hot(f, b + 1).length; go(St(a, b + 1), ((f.k === 'B' ? 0.7 : 0.25) + z * 1.4) * wl, { t: 'walk', f: a, p: f.p, x0: x, x1: X(b + 1), y0: y, y1: y }); }
        const ex = f.k === 'M' ? X(f.i1) - 0.1 : x; if (b === f.i1) toFloor(ex, y, o);
        // よじ登る：2〜3マス高い床の、左の端へ
        if (!ends2(f) && f.k !== 'T') F.forEach((g, m) => { const e = g.j - f.j, d = g.i0 - b; if (m === a || g.k === 'M' || g.k === 'W' || e < 2 || e > 3 || d < 0 || d > 1 || (d === 1 && b !== f.i1) || !room(g, g.i0) || F.some(c => c !== g && c.i0 < g.i0 && c.i1 > b - 1 && c.j > f.j + 1 && c.j < g.j + 3 && c !== f)) return; go(St(m, g.i0), (1.3 + 0.35 * e) * wl, { t: 'vault', f: a, p: f.p, x0: X(g.i0) - 0.42, y0: y, x1: X(g.i0) + 0.3, y1: g.j * U, to: 'f', g: m, q: g.p, e, lip: X(g.i0) }); });
        F.forEach((g, m) => { const e = g.j - f.j; if (m === a || e !== 1 || g.i0 !== b || f.k === 'T' || ends2(f) || ends2(g) || !room(g, b)) return; go(St(m, b), 0.5 * wl, { t: 'hop', f: a, p: f.p, x0: x - 0.3, y0: y, x1: x + 0.15, y1: g.j * U, to: 'f', g: m, q: g.p, gap: 0, dem: 0 }); });
        if (f.k === 'T') toHold(ex, y, e => e >= 1.75 && e <= 4.3, 0.1, () => 1.9, 'leap', o); else if (!ends2(f) || b === f.i1) { toHold(ex, y, e => e >= 1.75 && e <= RCH, -0.05, () => 0.65, 'reach', o); toHold(ex, y, e => e >= 1.75 && e <= 3.05, b === f.i1 ? 0.1 : 0.5, e => 1.95 - Math.max(0, e - 2.1) * 0.6, 'leap', o); }
        if (b === f.i1 && f.k !== 'T') N.forEach((n, m) => { const dx = X(n.i) - ex, j = Math.max(n.j0, Math.min(n.j1 - 2, f.j)); if (dx < 0.7 || dx > 1.95 || Math.abs(j - f.j) > 1 || cross(ex, y + 1, X(n.i), j * U + 1, [f.p, n.p])) return; go(`N${m}:${j}`, (1 + 1.1 * (dx / 1.95) ** 2) * lerp(wl, wa, 0.4), { t: 'leap', ...o, x0: ex, y0: y, x1: X(n.i), y1: j * U, to: 'n', q: n.p, gap: dx, dem: clamp(dx / 1.95) }); });
        N.forEach((n, m) => { if (n.i < b || n.i > b + (b === f.i1 ? 1 : 0) || f.j < n.j0 - 1 || f.j >= n.j1 + 1) return; go(`N${m}:${Math.max(n.j0, Math.min(n.j1, f.j))}`, 0.4 * wl, { t: 'on', f: a, p: f.p, x0: x, y0: y, x1: X(n.i), y1: Math.max(n.j0, Math.min(n.j1, f.j)) * U, q: n.p }); });
      } else if (s[0] === 'N') {
        const [a, b] = s.slice(1).split(':').map(Number), n = N[a], x = X(n.i), y = b * U;
        for (const d of [1, -1]) if (b + d >= n.j0 && b + d <= n.j1 ) go(`N${a}:${b + d}`, 0.45 * lerp(wl, wa, 0.3), { t: 'climb', p: n.p, x0: x, x1: x, y0: y, y1: y + d * U });
        F.forEach((g, m) => { if (!m || ends2(g) || g.i0 > n.i + 1 || g.i1 < n.i + 1 || Math.abs(g.j - b) > 0) return; const i = Math.max(g.i0, n.i); if (!room(g, i)) return; go(St(m, i), 0.4 * wl, { t: 'off', p: n.p, x0: x, y0: y, x1: Math.max(X(g.i0) + 0.12, x + 0.12), y1: g.j * U, q: g.p, g: m, to: 'f' }); });
        H.forEach((h, m) => { const dx = h.x - x, e = h.y - y; if (!HO[m] || dx < 0.3 || dx > 1.25 || e < 1.1 || e > 2.5) return; go(h.k === 'L' ? `L${m}:${h.i0}` : 'H' + m, 0.9 * wa, { t: 'reach', p: n.p, x0: x, y0: y, x1: h.x, y1: h.y, to: 'h', q: h.p }); });
      } else {
        const [a, b] = s.slice(1).split(':').map(Number), h = H[a], x = h.k === 'L' ? X(b) : h.x, y = h.y, o = { h: a, p: h.p }, rope = h.k === 'R', fa = rope ? Math.min(1.5, h.L * 0.55) : 0; if (h.k === 'L' && b < h.i1) { go(`L${a}:${b + 1}`, 0.7 * wa, { t: 'side', p: h.p, x0: x, x1: X(b + 1), y0: y, y1: y }); return R; }
        H.forEach((g, n) => { if (n === a || !HO[n]) return; const dx = g.x - x, e = g.y - y; if (dx > -0.01 && dx < 0.65 && e > 0.5 && e < 0.68 && !rope && g.k !== 'R') { if (!cross(x, y - 1, g.x, g.y - 1, [h.p, g.p])) go(g.k === 'L' ? `L${n}:${g.i0}` : 'H' + n, 1.5 * wa, { t: 'pull', ...o, x0: x, y0: y, x1: g.x, y1: g.y, to: 'h', q: g.p }); return; }
          const mx = SWG + fa - Math.max(0, e) * 1.1 + Math.min(0.3, Math.max(0, -e) * 0.25); if (dx < 0.35 || dx > mx || e > 0.68 || e < -1.35 || cross(x, y - 1, g.x, g.y - 1, [h.p, g.p])) return; go(g.k === 'L' ? `L${n}:${g.i0}` : 'H' + n, (rope ? 1.3 : 0.9 + 1.1 * (dx / mx) ** 2) * wa, { t: rope ? 'swing' : 'bar', ...o, x0: x, y0: y, x1: g.x, y1: g.y, to: 'h', q: g.p, gap: dx, dem: clamp(dx / mx), L: h.L, top: h.top }); });
        F.forEach((g, m) => { if (!m || g.k === 'M') return; const gy = g.j * U, e = y - gy, gap = X(g.i0) - x; if (e < 1.15 || e > 4.3) return; if (gap > 0.01) { const mx = SWG + 0.15 + fa - Math.max(0, 1.95 - e) * 0.9; if (gap > mx || !room(g, g.i0) || cross(x, y - 1, X(g.i0) + 0.15, gy + 1, [h.p, g.p])) return; go(St(m, g.i0), (rope ? 1.2 : 0.9 + 0.9 * (gap / mx) ** 2) * lerp(wa, wl, 0.3), { t: rope ? 'swing' : 'bar', ...o, x0: x, y0: y, x1: X(g.i0) + 0.15, y1: gy, to: 'f', g: m, q: g.p, gap, dem: clamp(gap / mx), L: h.L, top: h.top }); }
          else { if (ends2(g) || e < 1.9 || e > 3.8) return; const i = Math.round(x / U) + (rope ? 1 : 0); if (i > g.i1 || i < g.i0 || !room(g, i) || cross(x, y - 1, X(i), gy + 1, [h.p, g.p])) return; go(St(m, i), 0.6 * lerp(wa, wl, 0.5), { t: 'drop', ...o, x0: x, y0: y, x1: X(i) + 0.05, y1: gy, to: 'f', g: m, q: g.p }); } });
        N.forEach((n, m) => { const dx = X(n.i) - x; if (dx < 0.35 || dx > SWG + fa) return; const j = Math.round((y - 1.9) / U); if (j < n.j0 - 1 || j > n.j1 - 1) return; go(`N${m}:${Math.max(n.j0, j)}`, 1.3 * wa, { t: rope ? 'swing' : 'bar', ...o, x0: x, y0: y, x1: X(n.i), y1: Math.max(n.j0, j) * U, to: 'n', q: n.p, gap: dx, dem: clamp(dx / (SWG + fa)), L: h.L, top: h.top }); });
      }
      return R;
    }
    const d = { 'F0:0': 0 }, from = {}, Q = [['F0:0', 0]], seen = new Set(), goal = St(1, D.w); while (Q.length) { let k = 0; for (let i = 1; i < Q.length; i++) if (Q[i][1] < Q[k][1]) k = i; const [s, c] = Q.splice(k, 1)[0]; if (seen.has(s)) continue; seen.add(s); if (s === goal) break; for (const e of next(s)) { const n = c + e.c + 1e-4; if (d[e.to] === undefined || n < d[e.to]) { d[e.to] = n; from[e.to] = [s, e.st]; Q.push([e.to, n]); } } }
    if (!seen.has(goal)) { // 道が途切れた所
      let b = null; for (const s of seen) { const q = s.slice(1).split(':').map(Number), at = s[0] === 'F' ? { x: X(q[1]), y: F[q[0]].j * U, f: F[q[0]] } : s[0] === 'N' ? { x: X(N[q[0]].i), y: q[1] * U, n: 1 } : { x: s[0] === 'L' ? X(q[1]) : H[q[0]].x, y: H[q[0]].y, h: H[q[0]] }; if (!b || at.x > b.x + 0.01 || (Math.abs(at.x - b.x) < 0.01 && at.h && !b.h)) b = at; } return { ok: false, stop: { x: b.x, y: b.y, h: b.h ? 1 : 0, ...whyStop(V, b) }, cost: 0 };
    }
    const L = []; for (let s = goal; from[s]; s = from[s][0]) L.unshift(from[s][1]); return { ok: true, L, cost: d[goal] };
  }
  const m1 = v => (Math.round(v * 10) / 10).toFixed(1) + 'm';
  function whyStop({ F, H }, b) {
    const y = b.h ? b.y - 1.95 : b.y, N = F.slice(1).filter(f => f.i0 * U > b.x - 0.01 && f !== b.f).map(f => ({ m: f.k === 'M', n: f.k === 'deck' ? '向こう岸' : PART[f.k].name, gap: f.i0 * U - b.x, dy: f.j * U - y, at: [f.i0 * U, f.j * U] })).concat(H.filter(h => h.x > b.x + 0.01 && h !== b.h).map(h => ({ n: PART[h.k].name, gap: h.x - b.x, dy: h.y - 1.95 - y, h: 1, at: [h.x, h.y] }))).sort((p, q) => Math.hypot(p.gap, p.dy) - Math.hypot(q.gap, q.dy))[0]; if (!N) return { say: 'この先に、渡る部品がない' }; const S = say => ({ say, to: N.at }); if (b.h && N.m) return S('ぶら下がったまま、動く床へは移れない。手前に床がいる');
    const mx = b.h ? (b.h.k === 'R' ? SWG + Math.min(1.5, b.h.L * 0.55) : SWG) : N.h ? 1.95 : GAP; if (N.gap > mx) return S(`次の${N.n}まで${m1(N.gap)}。ここから届くのは${m1(mx)}まで`); if (N.dy > 0.6) return S(`次の${N.n}が高すぎる。${b.h ? '1マス上まで' : N.h ? '床から5マスまで' : '3マスまで'}なら届く`); if (N.dy < -2.4) return S(`次の${N.n}が低すぎる`); return S(`次の${N.n}との間を、ほかの部品がふさいでいる`);
  }

  // 道すじを、遊びの1手ごとの一覧にする
  const AC = { jump: 1, leap: 1, vault: 1, dodge: 1 };
  function steps(D, type, V = world(D)) {
    const r = path(D, type, V); if (!r.ok) return r; const { F, Z } = V, O = [];
    for (const e of r.L) { const l = O[O.length - 1]; if (e.t === 'walk' && l && l.t === 'walk' && l.f === e.f) { l.x1 = e.x1; continue; } if ((e.t === 'climb' || e.t === 'side') && l && l.t === e.t && l.p === e.p && (e.t === 'side' || Math.sign(l.y1 - l.y0) === Math.sign(e.y1 - e.y0))) { l.x1 = e.x1; l.y1 = e.y1; continue; } if (e.t === 'walk' && l && l.t === 'walk' && F[l.f].k !== 'B' && F[e.f].k !== 'B') { l.x1 = e.x1; l.f = e.f; continue; } O.push({ ...e }); }
    // 床の上のじゃま：手前で待ち、すき間を抜ける
    const Q = []; for (const e of O) { if (e.t !== 'walk') { Q.push(e); continue; } const f = F[e.f], bm = f.k === 'B', L = Z.filter(z => { const x = z.i * U, h = z.j - f.j; return x > e.x0 + 0.01 && x < e.x1 - 0.01 && (z.k === 'A' ? h >= 2 && h <= 3 : h >= 0 && h <= 2); }).sort((a, b) => a.i - b.i); let x = e.x0; const walk = to => { if (to > x + 0.01) Q.push({ t: bm ? 'beam' : 'run', p: f.p, x0: x, x1: to, y0: e.y0, y1: e.y0 }); x = Math.max(x, to); }; for (const z of L) { const hx = z.i * U, w = z.k === 'A' ? [0.95, 0.80] : [0.70, 0.62]; walk(Math.max(x, hx - w[0])); const to = Math.min(e.x1, hx + w[1]); Q.push({ t: 'dodge', z: z.k, p: z.p, x0: x, x1: to, y0: e.y0, y1: e.y0, bm, hx }); x = to; } walk(e.x1); }
    Q.unshift({ t: 'run', p: -1, x0: -0.35, x1: 0, y0: 0, y1: 0 });
    // 踏み切りの前の走りは、踏み切りとひと続きにする
    const R = []; for (const e of Q) { const l = R[R.length - 1]; if (AC[e.t] && l && l.t === 'run' && (e.t === 'dodge' || Math.abs(l.x1 - e.x0) < 0.75)) { R.pop(); e.ax = l.x0; } R.push(e); }
    R.forEach((e, n) => { e.n = n; }); return { ok: true, L: R, cost: r.cost };
  }
  // 足の手・腕の手の数
  const ARM = { bar: 1, swing: 1, side: 1, pull: 1, leap: 1, reach: 1, drop: 1 }, MOVE = { run: 0, hop: 0, on: 0, off: 0, reach: 0, drop: 0 }, count = L => { let a = 0, f = 0; for (const e of L) if (MOVE[e.t] === undefined) ARM[e.t] ? a++ : f++; return [f, a]; };
  function ways(D) { const V = world(D), leg = steps(D, 'leg', V); if (!leg.ok) return { ok: false, stop: leg.stop }; const arm = steps(D, 'arm', V), all = steps(D, 'all', V), key = r => r.L.map(e => e.t + e.p + '/' + e.q).join(); const [f, a] = count(all.L); return { ok: f + a > 0, leg: leg.L, arm: arm.L, all: all.L, two: key(leg) !== key(arm), n: [f, a], easy: f + a === 0 }; }

  // ---------- 登録 ----------
  const REG = {}; let KIT = null; const has = id => !!REG[id], get = id => REG[id];
  function reg(code, name, soft) { // soft：もうある物の名前は変えない
    const id = idOf(code); if (REG[id] && REG[id].code === code) { if (name && !soft) { REG[id].name = clean(name); if (KIT[id]) KIT[id].name = KIT[id].s = REG[id].name; } return id; } const D = dec(code); if (!D || loose(D).length) return null; const w = ways(D); if (!w.ok) return null;
    const hang = w.n[1] > w.n[0], top = Math.max(D.h + 3, ...D.p.map(p => Math.max(p.j, ends(p)[1]) + (p.k === 'F' || p.k === 'B' ? 2 : 0))) * U, nm = clean(name); REG[id] = { id, code, name: nm, D, w };
    KIT[id] = { name: nm, s: nm, how: '部品ごとに、動きが変わる', act: '進む', by: w.two ? '足の道と腕の道' : hang ? '腕と握力' : w.n[1] ? '足と腕の両方' : '足と体幹', hang: hang ? 1 : 0, st: 'tap', own: 1, eh: Math.max(1.2, top * 0.42), th: top + 0.5, lab: ['動きがゆっくり', 'ふつうの速さ', '動きが速い'] }; return id;
  }
  const WHY = { ball: { f: ['振り子に打たれた'], s: ['見えてたんですけど、足が先に出ました', '横から来るのは、こわいです', '重さが、思っていたのと違いました'] } };
  const drop = id => { delete REG[id]; if (KIT) delete KIT[id]; };
  // 組み立てている途中の形を、立体で見るためだけに置く（まだ渡れなくてもよい）
  function draft(D) { const id = 'zdraft'; REG[id] = { id, code: '', name: '', D: JSON.parse(JSON.stringify(D)), w: null, tmp: 1 }; KIT[id] = { name: '', s: '', how: '', act: '', by: '', hang: 0, st: 'tap', own: 1, eh: 1, th: 5, lab: ['', '', ''] }; return id; }

  // ---------- 置く場所 ----------
  // 棚から出した部品を、どこに置くか。道が途切れた先に、つながる形で置く。じゃまは、床の上に置く
  const DEF = { S: [1, 3], F: [0, 3], B: [0, 4], T: [0, 1], W: [0, 4], M: [0, 5], P: [1, 1], N: [1, 4], H: [0, 1], R: [4, 3], L: [0, 2], A: [0, 1], D: [4, 4], X: [0, 1], Y: [0, 1] }; // はじめの向きと長さ
  function spot(D, k) {
    if (D.p.length >= MAX) return null; const [d, n0] = DEF[k], K = PART[k], t0 = Date.now(), mk = (i, j, n = n0) => ({ k, c: 0, i, j, d, n }), ok = p => fits(p, D) && !D.p.some(q => same(p, q)), busy = new Map(); D.p.forEach(p => { if (p.k !== 'S') dots(p).concat(p.k === 'R' || p.k === 'D' ? [[p.i, p.j - p.n]] : []).forEach(q => busy.set(q + '', 1)); }); const hit = p => dots(p).filter(q => busy.has(q + '')).length, mid = D.w / 2, C = [], put = (p, s) => { if (ok(p)) C.push([s + hit(p) * 4, p]); };
    if (k === 'S') { const E = JSON.parse(JSON.stringify(D)); if (prop(E) > 0 || E.p.length > D.p.length) return E.p[D.p.length]; for (let i = 0; i <= D.w; i++) put(mk(i, 0), Math.abs(i - mid)); }
    else if (k === 'X') for (let i = 1; i < D.w; i++) put(mk(i, J1 - 1), Math.abs(i - mid));
    else if (k === 'Y') D.p.filter(p => p.k === 'S').flatMap(dots).concat([[0, 2]]).forEach(([i, j]) => put(mk(i, j), -j));
    else {
      const r = path(D), V = world(D), far = q => (q.ok ? D.w * U + 1 : q.stop.x), R0 = far(r), gate = p => { if (Date.now() - t0 > 120) return 0; const e = far(path({ ...D, p: [...D.p, p] })); return e - R0; };
      if (K.g === 3 || k === 'P') V.F.filter(f => (f.k === 'F' || f.k === 'B') && f.i1 - f.i0 > 1).forEach(f => { for (let i = f.i0 + 1; i < f.i1 - (k === 'P' ? 1 : 0); i++) { const p = mk(i, k === 'A' ? f.j + 2 : k === 'D' ? f.j + 1 + n0 : f.j); if (!ok(p)) continue; put(p, Math.abs(i - (f.i0 + f.i1) / 2) + (V.Z.some(z => Math.abs(z.i - i) < 2) ? 3 : 0) - (f.i1 - f.i0) * 0.1 + (gate(p) < -0.01 ? 30 : 0)); } });
      else if (!r.ok) {
        const s = r.stop, x = s.x / U, y = (s.h ? s.y - 1.95 : s.y) / U, arm = K.g === 2, dx = { F: 2, B: 2, T: 2, W: 1, M: 1, N: 2, H: 2, R: 2, L: 2 }[k] - (s.x < 0.01 && !arm ? 1 : 0), dy = arm ? (s.h ? s.y / U : y + 5) : Math.round(y);
        for (let i = Math.floor(x); i <= x + 5; i++) for (let j = 0; j <= J1; j++) for (const n of [n0, n0 - 1, n0 - 2]) { if (n < K.n[0]) continue; const p = mk(i, j, n); if (!ok(p)) continue; const top = k === 'R' ? j - n + 0.58 : j, w = Math.abs(i - x - dx - (k === 'T' ? 1 : 0)) + Math.abs(top - dy) * 0.8 + (n0 - n) * 0.7; if (w > 7) continue; put(p, w + (gate(p) > 0.01 ? 0 : 20)); }
      }
      if (!C.length) for (let i = 0; i <= D.w; i++) for (let j = 0; j <= J1; j++) { const p = mk(i, j); if (ok(p)) put(p, Math.abs(i + (d ? 0 : n0 / 2) - mid) + Math.abs(j - (K.g === 2 ? 5 : 2)) + (gate(p) < -0.01 ? 30 : 0)); }
    }
    C.sort((a, b) => a[0] - b[0]); return C.length ? C[0][1] : null;
  }
  // ---------- 寸法 ----------
  const TM = [1.16, 1, 0.86];
  function geo(lv, g, D) { for (const id in lv) { const r = REG[id]; if (!r) continue; const e = r.D.w * U, h = r.D.h * U, l = (lv[id] || 2) - 1; (g.OWN = g.OWN || {})[id] = { ...r, tm: TM[l], end: e, y1: h }; g.at[id] = D(0, e, 1.1, 0.9, -0.35, 0, e, 0, h); g.w[id] = [1.08, 0.84, 0.66][l]; g.dr[id] = 1; } }
  // 動く部品の、時刻 t の様子（計算と絵の両方が使う）
  const cart = (p, t, tm) => { const P = (2.4 + 0.35 * p.n) * tm, a = (p.n * U - 1.2) / 2; return { P, x: (p.i + p.n / 2) * U - a * Math.cos(t / P * Math.PI * 2) }; }, beat = (p, tm) => (p.k === 'A' ? 1.55 : 1.15 + 0.10 * p.n) * tm, phase = p => ((p.i * 7 + p.j * 3) % 10) / 10;

  // ---------- 動き ----------
  function sims(X, G) {
    const out = {}, { S, T, R, ev, judge, drain, resting, left, fail: dropOut, pass, win, DT, BEST, OK, TAU } = X, sin = Math.sin, cos = Math.cos, V = () => 3.6 * (0.72 + 0.28 * T.run);
    for (const id in G.OWN || {}) out[id] = () => play(G.OWN[id]);
    function play(Q) {
      const L = T.run < 0.95 ? Q.w.arm : T.run > 1.04 ? Q.w.leg : Q.w.all, tm = Q.tm, P = Q.D.p; let n = -1, t0 = 0, A = null, on = false;
      const solid = [[-3, 0, 1.28, 0], [Q.end, Q.end + 3, 1.28, Q.y1]]; P.forEach(p => { if ('FBWTP'.includes(p.k)) solid.push(p.k === 'T' ? [(p.i - 1) * U, (p.i + 1) * U, 0.6, p.j * U] : p.k === 'P' ? [p.i * U, (p.i + 1) * U, 0.6, (p.j + p.n) * U] : [p.i * U, (p.i + p.n) * U, p.k === 'B' ? 0.07 : 0.55, p.j * U]); });
      const fail = (why, v) => { S.v0 = v; S.at = L[n] ? { n, p: L[n].p } : null; root.SteelMore.steer(solid, S.b, S.v0, w => { S.v0 = w; }); return dropOut(why, Math.max(0.1, Q.end - S.b.x)); }, B2 = w => BEST * win() * w, O2 = w => OK * win() * w;
      const fwd = () => { n++; t0 = S.now; if (n >= L.length) { S.b = { ...S.b, k: 'land', x: Q.end + 0.15, y: Q.y1, z: 0, p: 0.3 }; ev('land', 2); pass(); A = null; return; } S.step = n; A = M[L[n].t](L[n]); }, list = (due, w, P2) => ({ t: 'notes', list: (P2 ? [0, 1] : [0]).map(k => ({ at: due() + k * (P2 || 0) - S.now })), best: B2(w), ok: O2(w) }), none = { t: 'none' }, width = d => lerp(1.32, 0.62, d * d);
      // 飛んで移る。to：f 床・h つかまる所・n 網
      function air(s, x, y, o = {}) { const a = S.now, D = o.D || 0.36 + 0.10 * Math.max(0.4, s.gap || 0), h = o.h === undefined ? 0.26 + 0.10 * (s.gap || 0) + Math.max(0, s.y1 - (o.hand ? y - 1.95 : y)) * 0.25 : o.h; ev(o.hand ? 'air' : 'takeoff'); return { tick() { const u = (S.now - a) / D, v = clamp(u), cx = s.cart ? cart(P[s.q], S.now, tm).x - 0.15 : s.x1; if (s.to === 'h') { S.b = o.hand ? { k: 'ohang', hand: 1, x: lerp(x, s.x1, sm(v)), y: lerp(y, s.y1, v) + 0.16 * 4 * v * (1 - v), z: 0, sw: lerp(0.45, -0.22, v), c: 0.3 * sin(Math.PI * v), fl: 1, fast: 1 } : { k: 'reach', x: lerp(x, s.x1 - 0.06, v), y: lerp(y, s.y1 - 1.95, v) + h * 4 * v * (1 - v), z: 0, p: v, fast: 1 }; } else { const y0 = o.hand ? y - 1.9 : y; S.b = { k: o.boost ? 'spring' : 'fly', x: lerp(x + (o.hand ? 0.22 : 0), cx, v), y: lerp(y0, s.y1, o.hand ? v * v : v) + h * 4 * v * (1 - v), z: 0, p: v, hi: 1, fast: o.boost ? 1 : 0 }; } if (u >= 1) { if (s.to === 'h') ev('grab'); else ev('land', 1); fwd(); } }, meter: () => none, hg: !!o.hand }; }
      // 決まった時刻に押す手。due：次の正しい時刻、P2：くり返しの間（なければ1回）
      function timed(s, w, due, P2, pose, ok, o = {}) { let bad = 0, used = -9; return { press() { let e = S.now - due(); if (P2 && e < -P2 / 2) e += P2; if (S.now < used || e < -0.36 || e > 0.42) return; const q = judge(e, w * (bad ? 0.95 : 1)); used = S.now + 0.3; if (q) return ok(q); this.miss(e < 0 ? 'early' : 'late'); }, miss(k) { bad++; if (bad > (o.n || 1)) return o.fall(k); o.slip(k); }, tick() { pose(S.now - due()); if (A !== this) return; if (!P2 && S.now > due() + O2(w)) { judge(9, w); this.miss('late'); } }, meter: () => list(due, w, P2), get bad() { return bad; }, hg: !!o.hand }; }
      const M = {
        run(s) { const v = V(), x0 = Math.max(s.x0, S.b.k === 'stand' ? -0.35 : s.x0); return { tick() { const x = Math.min(s.x1, x0 + v * (S.now - t0)); S.b = { k: 'run', x, y: s.y0, z: 0, p: S.now * 2.5, v }; if (x >= s.x1) fwd(); }, meter: () => none }; },
        hop(s) { const D = 0.34; return { tick() { const v = clamp((S.now - t0) / D); S.b = { k: 'fly', x: lerp(s.x0, s.x1, v), y: lerp(s.y0, s.y1, v) + 0.18 * 4 * v * (1 - v), z: 0, p: v, fast: 1 }; if (v >= 1) fwd(); }, meter: () => none }; },
        // 踏み切り：走ってきて、端で押す。跳ね床は沈んだ底で、動く床は近づいた時に
        jump(s) { return s.boost ? boing(s) : s.cart || (s.p >= 0 && P[s.p].k === 'M') ? timing(s) : leap(s); }, leap: s => (s.boost ? boing(s) : s.p >= 0 && P[s.p].k === 'M' ? timing(s) : leap(s)),
        // よじ登る：溜めて跳び、縁に手をかける
        vault(s) { const ax = s.ax === undefined ? S.b.x : s.ax, v = V(), T0 = t0 + Math.max(0.15, (s.x0 - ax) / v, (ax - s.x0) / 1.6), C0 = 0.44 + 0.07 * ((s.q + 9) % 4); let ph = 'run', c = 0, tr = 0, at = 0, q = 0; return { press() { if (ph === 'set') ph = 'load'; }, release() { if (ph !== 'load') return; const e = c - C0; q = judge(e * 0.9, s.e > 2 ? 0.95 : 1.25); ph = 'up'; at = S.now; ev('takeoff'); tr++; }, tick() { const u = S.now - at; if (ph === 'run') { const x = ax > s.x0 ? Math.max(s.x0, ax - 1.6 * (S.now - t0)) : Math.min(s.x0, ax + v * (S.now - t0)); S.b = { k: x < s.x0 ? 'run' : 'wait', x, y: s.y0, z: 0, p: S.now * 2.5, v }; if (S.now >= T0) ph = 'set'; } else if (ph === 'set' || ph === 'load') { if (ph === 'set' && S.held) ph = 'load'; if (ph === 'load') c = Math.min(1.1, c + 0.95 * DT); S.b = { k: 'sink', x: s.x0, y: s.y0, z: 0, p: ph === 'load' ? clamp(c * 1.3) : 0, fast: 1 }; } else if (ph === 'up') { const H = s.y1 - s.y0, v2 = clamp(u / 0.34), top = q ? Math.max(0, H - 1.95) : Math.max(0, H - 1.95) * 0.5; S.b = { k: 'reach', x: s.x0 + 0.06 * v2, y: s.y0 + top * sin(v2 * Math.PI / (q ? 2 : 1)), z: 0, p: v2, fast: 1 }; if (v2 >= 1) { if (q) { ph = 'top'; at = S.now; ev('grab'); } else if (tr > 4) return fail('tired', { x: -0.3, y: 0.3, z: 1.6 }); else { ph = 'set'; c = 0; ev('stumble'); } } } else { const v2 = clamp(u / (0.42 + 0.14 * s.e)); S.b = { k: 'vault', x: s.lip, y: s.y1, y0: Math.max(s.y0, s.y1 - 1.95), z: 0, p: v2, fast: 1 }; if (v2 >= 1) { S.b = { k: 'land', x: s.x1, y: s.y1, z: 0, p: 0.8 }; fwd(); } } }, meter: () => (ph === 'set' || ph === 'load' ? { t: 'charge', v: ph === 'load' ? c : 0, c: C0, best: B2(1), ok: O2(s.e > 2 ? 0.95 : 1.25), max: 1.1 } : none) }; },
        on(s) { const x0 = S.b.x; return { tick() { const v = clamp((S.now - t0) / 0.3); S.b = { k: 'ladder', x: lerp(x0, s.x1, v), y: lerp(s.y0, s.y1, v), z: 0, q: v, fast: 1 }; if (v >= 1) { ev('grab'); fwd(); } }, meter: () => none }; },
        climb(s) { const up = Math.sign(s.y1 - s.y0), k = 'n' + s.p; let y = s.y0; return { tick() { if (S.held) { y += up * (up > 0 ? 1.05 : 1.5) * DT; drain(1.9 * DT, 0.8 * DT); } const rest = !S.held && resting(k, 2); S.b = { k: 'ladder', x: s.x0, y, z: 0, q: 1, mv: S.held ? 1 : 0, rest: rest ? 1 : 0, fast: 1 }; if (S.grip <= 0) return fail('grip', { x: -0.4, y: 0, z: 1.2 }); if ((s.y1 - y) * up <= 0) { S.b.y = s.y1; S.hits++; S.good++; fwd(); } }, meter: () => ({ t: 'go', hold: S.held, rest: left(k, 2) }), hg: false }; },
        off(s) { const D = 0.36; return { tick() { const v = clamp((S.now - t0) / D); S.b = { k: v < 0.5 ? 'ladder' : 'fly', x: lerp(s.x0, s.x1, v), y: s.y0 + 0.10 * 4 * v * (1 - v), z: 0, q: 1, p: v, fast: 1 }; if (v >= 1) fwd(); }, meter: () => none }; },
        reach(s) { const x0 = S.b.x, y0 = S.b.y; return { tick() { const v = clamp((S.now - t0) / 0.42); S.b = { k: 'reach', x: lerp(x0, s.x1 - 0.06, sm(v)), y: lerp(y0, s.y1 - 1.95, sm(v)), z: 0, p: v, fast: 1 }; if (v >= 1) { ev('grab'); fwd(); } }, meter: () => none }; },
        drop(s) { const a = { x: S.b.x, y: S.b.hand ? S.b.y - 1.95 : S.b.y }, D = 0.28 + 0.16 * Math.sqrt(Math.max(0, a.y - s.y1)); return { tick() { const v = clamp((S.now - t0) / D); S.b = { k: 'fly', x: lerp(a.x, s.x1, v), y: lerp(a.y, s.y1, v * v), z: 0, p: v }; if (v >= 1) { ev('land', 1); fwd(); } }, meter: () => none }; },
        // 細い梁：押すと右、離すと左
        beam(s) { const K = 2.9 + 0.12 * Math.min(6, (s.x1 - s.x0)), N = 1.25 / tm, f = R() * 6, W2 = s.x1 - s.x0; let a = 0, w = 0, x = s.x0; return { tick() { const m = 0.5 + 2 * clamp((x - s.x0) / W2) * (1 - clamp((x - s.x0) / W2)); w += (K * a + (S.held ? 3.0 : -3.0) + N * m * (sin(S.now * 1.9 + f) + 0.7 * sin(S.now * 3.3 + f * 2))) * DT; w *= 1 - 1.5 * DT; a += w * DT; x += (0.45 + 1.0 * (1 - Math.abs(a))) * (0.75 + 0.25 * T.run) * DT; S.b = { k: 'beam', x: Math.min(x, s.x1), y: s.y0, z: 0, p: x * 1.35, a, fast: 1 }; if (Math.abs(a) > 0.6 + 0.4 * win()) return fail('tilt', { x: 0.3, y: 0.5, z: a > 0 ? 1.5 : -1.5 }); if (x >= s.x1) { S.hits++; S.good++; fwd(); } }, meter: () => ({ t: 'tilt', v: a, lim: 1, warn: 0, wt: 0 }) }; },
        // 傾く板：真ん中までは進み、傾く間は止まる
        tip(s) { const c = (s.x0 + s.x1) / 2, hw = (s.x1 - s.x0) / 2, h = 0.26, ang = Math.atan(h / hw), tt = 0.72 * tm, tx = c + 0.24, v0 = 2.2 * (0.7 + 0.3 * T.run), lim = () => 0.21 * win(); let x = s.x0, v = 0, ph = 0, at = -9, sl = 0, th = ang; const need = () => ph !== 1, left1 = () => (ph === 1 ? at + tt - S.now : ((ph ? s.x1 : tx) - x) / v0); return { get th() { return th; }, tick() { const nd = need(), ok = S.held === nd || Math.abs(left1()) < 0.07 || S.now - at < 0.07 || (ph === 2 && S.now - at - tt < 0.09); v += ((nd ? (S.held ? v0 : 0) : S.held ? v0 * 0.45 : 0) - v) * DT * 9; x += v * DT; sl = clamp(sl + (ok ? -0.08 : nd ? 0.55 : 1) * DT, 0, 9); if (!ph && x >= tx) { ph = 1; at = S.now; ev('creak'); } if (ph === 1) { const u = clamp((S.now - at) / tt); th = lerp(ang, -ang, u * u * (1.6 - 0.6 * u)); if (u >= 1) { ph = 2; ev('clang', 1); } } this.a = th; const y = s.y0 + (x - c) * Math.tan(th); S.b = ph === 1 || v < 0.5 ? { k: 'tipw', x, y, z: 0, a: th, p: S.now, slip: clamp(sl / lim()), tilt: ph === 1 ? 1 : 0, fast: 1, tp: s.p } : { k: 'run', x, y, z: 0, p: S.now * 2.3, v: 2.9, a: th, tp: s.p }; if (sl > lim()) return fail('rock', { x: 0.9, y: 1.0, z: 1.9 }); if (x >= s.x1) { S.hits++; S.good++; S.b.y = s.y0; fwd(); } }, meter() { const B = []; let t = left1(); if (ph === 0) B.push({ a: -1, b: t }, { a: t + tt, b: t + tt + (s.x1 - tx) / v0 }); else if (ph === 1) B.push({ a: t, b: t + (s.x1 - tx) / v0 }); else B.push({ a: -1, b: t }); return { t: 'bars', list: B, slip: clamp(sl / lim()), hold: S.held, need: need() }; } }; },
        // 動く床に乗っている間は、待つだけ（降りる合図は、次の手が出す）
        ride() { return { tick() { fwd(); }, meter: () => none }; },
        // じゃま：来る間を見切って抜ける
        dodge(s) { const p = P[s.p], Pn = beat(p, tm), f = phase(p), D = (s.z === 'A' ? 0.50 : 0.42) + 0.06 * (s.x1 - s.x0), LD = s.z === 'A' ? 0.22 : 0.20, ax = s.ax === undefined ? s.x0 : s.ax, v = V(); let ph = 'run', at = S.now, hit = 0, lock = 0; const due = () => { const k = Math.max(Math.ceil((S.now - 0.20 + LD) / Pn + f - 0.5), 0); return (k + 0.5 - f) * Pn - LD; }, W = s.z === 'A' ? 1.0 : 0.95; return { press() { if (ph !== 'wait' || S.now < lock) return; const d = due(), e0 = S.now - d, e = Math.abs(e0) < Math.abs(e0 + Pn) ? e0 : e0 + Pn, q = judge(e, W); at = S.now; if (q) { ph = 'go'; ev('takeoff'); } else { ph = 'hit'; hit++; ev('arm', hit); } }, tick() { const u = S.now - at; if (ph === 'run') { const x = Math.min(s.x0, ax + v * u); S.b = { k: 'run', x, y: s.y0, z: 0, p: S.now * 2.5, v }; if (x >= s.x0) { ph = 'wait'; lock = S.now + 0.05; } } else if (ph === 'wait') S.b = { k: s.bm ? 'teeter' : 'wait', x: s.x0, y: s.y0, z: 0, p: s.bm ? 0.55 : 0 }; else if (ph === 'go') { const a = clamp(u / D); S.b = { k: s.z === 'A' ? 'dive' : 'run', x: lerp(s.x0, s.x1, a), y: s.y0, z: 0, p: s.z === 'A' ? a : S.now * 2.6, v: 4, fast: 1 }; if (a >= 1) fwd(); } else { const w = clamp(u / 0.6); S.b = { k: 'hit', x: s.x0 + 0.25 * (1 - sm(w * 1.4)), y: s.y0, z: 0.22 * sin(Math.PI * w), s: 1 - w }; if (hit > 1 || (s.bm && hit)) return fail(s.z === 'A' ? 'arm' : 'ball', { x: -0.4, y: 0.6, z: 1.9 }); if (w >= 1) { ph = 'wait'; lock = S.now + 0.1; } } }, meter() { if (ph !== 'wait') return none; const d = due(); return { t: 'notes', list: [0, 1].map(k => ({ at: d + k * Pn - S.now })), best: B2(W), ok: O2(W) }; } }; },
        // 鉄棒・縁から、前に振れた時に次へ
        bar(s) { const P2 = 1.24 * tm, T0 = t0 + 0.42, w = width(s.dem) * (s.to === 'f' ? 1.1 : 1); let push = 0; const due = () => T0 + Math.max(0, Math.ceil((S.now - T0 - O2(w)) / P2)) * P2, sw = () => 0.40 * cos((S.now - T0) / P2 * TAU) * clamp(0.5 + (S.now - t0)), led = s.p >= 0 && P[s.p].k === 'L'; return timed(s, w, due, P2, () => { if (drain(2.7 * DT, 1.2 * DT)) return fail('grip', { x: 0.3, y: 0 }); const a = sw(); S.b = led ? { k: 'ledge', hand: 1, ck: 1, x: s.x0, y: s.y0, z: 0, sw: a * 0.9, p: 0, mv: 0 } : { k: 'ohang', hand: 1, ck: 1, x: s.x0, y: s.y0, z: 0, sw: a, c: push, fast: 1 }; }, q => { drain(q === 2 ? 2.6 : 4.2, 2); A = air(s, s.x0, s.y0, { hand: 1, D: s.to === 'h' ? 0.34 + 0.05 * s.gap : 0.50 + 0.06 * s.gap, h: 0.22 }); }, { hand: 1, slip: () => { ev('slip'); drain(7, 6); if (S.grip <= 0) fail('grip', { x: 0.3, y: 0 }); }, fall: k => fail(k, { x: 0.8, y: 0.1 }) }); },
        // 振り綱：いちばん前で離す
        swing(s) { const P2 = (1.45 + 0.42 * s.L) * tm, Am = 0.62, w = width(s.dem) * 1.15, T0 = t0 + P2 * 0.25, due = () => T0 + Math.max(0, Math.ceil((S.now - T0 - O2(w)) / P2)) * P2, th = () => Am * sin((S.now - t0) / P2 * TAU), at = a => [s.x0 + s.L * sin(a), s.top - s.L * cos(a)]; return timed(s, w, due, P2, () => { if (drain(2.5 * DT, 1.0 * DT)) return fail('grip', { x: 0.3, y: 0 }); const a = th(), h = at(a); S.b = { k: 'vine', hand: 1, ck: 1, x: h[0], y: h[1], z: 0, a, i: s.p, rp: s.p, fast: 1 }; }, q => { const h = at(th()); drain(q === 2 ? 2 : 3.6, 2); A = air({ ...s, gap: Math.max(0.3, s.x1 - h[0]) }, h[0], h[1], { hand: 1, D: 0.40 + 0.08 * s.gap, h: 0.24 }); }, { hand: 1, slip: () => { ev('slip'); drain(6, 5); }, fall: k => fail(k, { x: 1.0, y: 0.4 }) }); },
        // 指の縁：押している間、横へ
        side(s) { const k = 'l' + s.p; let x = s.x0; return { tick() { if (S.held) x += 0.66 * DT; const r = !S.held && resting(k, 2.2); if (!r && drain((S.held ? 4.6 : 2.6) * DT, (S.held ? 1.6 : 0.8) * DT)) return fail('grip', { x: 0, y: 0 }); S.b = { k: 'ledge', hand: 1, x: Math.min(x, s.x1), y: s.y0, z: 0, p: x * 1.7, mv: S.held ? 1 : 0, sw: S.held ? 0.05 * sin(x * 10) : 0, rest: r ? 1 : 0, ck: S.held ? 0 : 1 }; if (x >= s.x1) { S.hits++; S.good++; fwd(); } }, meter: () => ({ t: 'go', hold: S.held, rest: left(k, 2.2) }), hg: true }; },
        // 引きつけて、1段上へ
        pull(s) { const C0 = 0.46 + 0.06 * ((s.p + 3) % 4); let ph = 'load', c = 0, at = 0, q = 0, bad = 0, on2 = false; return { press() { if (ph === 'load') on2 = true; }, release() { if (ph !== 'load' || !on2) return; on2 = false; const e = c - C0; q = judge(e, 1.1); this.w = e < 0 ? 'low' : 'over'; ph = 'up'; at = S.now; drain(3, 2); ev('air'); }, tick() { if (drain(2.9 * DT, 1.3 * DT)) return fail('grip', { x: 0, y: 0 }); if (ph === 'load') { if (S.held) on2 = true; c = on2 && S.held ? Math.min(1.05, c + 0.95 * DT) : Math.max(0, c - 2 * DT); S.b = { k: 'ohang', hand: 1, ck: 1, x: s.x0, y: s.y0, z: 0, sw: 0.05 * sin(S.now * 2), c, fast: 1 }; return; } const u = clamp((S.now - at) / 0.32); S.b = { k: 'ohang', hand: 1, x: q ? lerp(s.x0, s.x1, sm(u)) : s.x0, y: q ? lerp(s.y0, s.y1, sm(u)) + 0.06 * sin(Math.PI * u) : s.y0 + 0.18 * sin(Math.PI * u), z: 0, sw: 0.1, c: lerp(c, 0.1, u), fl: 1, fast: 1 }; if (u >= 1) { ev('clang', q ? 2 : 0); if (q) { ev('grab'); return fwd(); } bad++; if (bad > 2) return fail(this.w, { x: 0.1, y: 0 }); ph = 'load'; c = 0; } }, meter: () => (ph === 'load' ? { t: 'charge', v: on2 ? c : 0, c: C0, best: B2(1.1), ok: O2(1.1), max: 1.05 } : none), hg: true }; }
      };
      const floorX = s => (s.ax === undefined ? s.x0 - (S.b.x < s.x0 - 0.05 ? Math.min(0.6, s.x0 - S.b.x) : 0) : s.ax);
      function leap(s) { const v = V(), w = width(s.dem) * (s.to === 'h' ? 1.05 : 1); let x0 = floorX(s), ts = t0, rb = 0, at = t0 + Math.max(0.46, (s.x0 - x0) / v + 0.06); // rb：踏み外して、端でこらえ始める時刻
        return timed(s, w, () => at, 0, () => { if (rb && S.now >= rb + 0.5) { x0 = s.x0 - 0.1; ts = rb + 0.5; rb = 0; } const x = Math.min(s.x0, x0 + v * (S.now - ts)), near = x >= s.x0 - 0.01; S.b = rb && S.now >= rb ? { k: 'teeter', x: s.x0 - 0.1 * clamp((S.now - rb) * 6), y: s.y0, z: 0, p: clamp((S.now - rb) / 0.5) } : { k: near ? 'sink' : 'run', x, y: s.y0, z: 0, p: near ? clamp((S.now - at + 0.2) / 0.2) : S.now * 2.6, v, fast: 1 }; }, () => { A = air(s, Math.min(s.x0, S.b.x), s.y0); }, { slip: () => { ev('stumble'); rb = Math.max(S.now, ts + (s.x0 - x0) / v); at = rb + 0.95; }, fall: k => fail(k, { x: 1.1, y: 1.3 }) }); }
      function timing(s) { // 動く床へ（から）：左の端・右の端に来た時
        const inn = s.cart, p = P[inn ? s.q : s.p], w = width(s.dem) * 1.15, c = () => cart(p, S.now, tm), P2 = c().P, due = () => { const o = inn ? 0 : 0.5, k = Math.ceil((S.now - O2(w)) / P2 - o); return (k + o) * P2; }, ax = inn ? floorX(s) : 0, v = V(); return timed(s, w, due, P2, () => { if (inn) { const x = Math.min(s.x0, ax + v * (S.now - t0)); S.b = { k: x < s.x0 - 0.01 ? 'run' : 'wait', x, y: s.y0, z: 0, p: S.now * 2.5, v }; } else S.b = { k: 'wait', x: lerp(S.b.x, c().x + 0.15, clamp((S.now - t0) * 6)), y: s.y0, z: 0, p: 0, fast: 1 }; }, () => { A = air(s, S.b.x, s.y0); }, { n: 1, slip: () => { ev('stumble'); }, fall: k => fail(k, { x: 1.0, y: 1.2 }) });
      }
      function boing(s) { const c = s.p >= 0 ? P[s.p].i * U : s.x0, w = width(s.dem) * 1.05; let ts = t0, x0 = S.b.x, at = t0 + 0.50, h = 0.36; return timed(s, w, () => at, 0, () => { const u = (S.now - ts) / (at - ts), v = clamp(u); S.b = u < 1 ? { k: 'spring', x: lerp(x0, c, v), y: s.y0 + h * 4 * v * (1 - v), z: 0, p: v, hi: 0.35, tp: s.p, fast: 1 } : { k: 'sink', x: c, y: s.y0 - 0.18 * sin(clamp((S.now - at) / 0.11) * Math.PI / 2), z: 0, p: clamp((S.now - at) / 0.11), tp: s.p, fast: 1 }; }, q => { ev('boing', q); A = air(s, c, s.y0, { boost: s.to === 'f' ? 1 : 0, D: 0.62 + 0.07 * s.gap, h: 0.55 + Math.max(0, s.y1 - (s.to === 'h' ? 1.95 : 0) - s.y0) * 0.45 }); }, { slip: () => { ev('stumble'); x0 = c; ts = S.now; at = S.now + 0.70; h = 0.42; }, fall: k => fail(k, { x: 0.9, y: 1.7, z: 1.6 }) }); }
      S.b = { k: 'stand', x: -0.35, y: 0, z: 0, p: 0 }; S.step = -1;
      return { get a() { return A && A.a; }, get step() { return n < 0 ? null : L[n]; }, get n() { return n; }, press() { if (!on) { on = true; fwd(); return; } if (A && A.press) A.press(); }, release() { if (A && A.release) A.release(); }, tick() { if (A) A.tick(); }, chalked() { }, meter() { const m = A ? A.meter() : none; return A && A.hg !== undefined ? { ...m, hg: A.hg } : m; }, rem: () => Math.max(0.1, Q.end - S.b.x), x: () => S.b.x };
    }
    return out;
  }
  root.SteelOwn = { WHY, U, W0, W1, H1, J1, MAX, PART, KEYS, DIR, TM, ends, dots, fits, same, enc, dec, idOf, clean, loose, prop, draft, spot, DEF, world, path, steps, ways, reg, has, get, drop, geo, sims, cart, beat, phase, link: k => { KIT = k; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SteelOwn;
})(typeof window !== 'undefined' ? window : globalThis);
