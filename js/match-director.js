// 試合の立体表示：選手と球の動きを決める（描くのは別。3D の js/match-view3d.js と 2D の js/match-view2d.js が同じ動きを使う）
// ・座標はメートル。本塁が (0,0)、x は一塁側が正、y は中堅方向が正、z は高さ
// ・MatchEvents.derive() の1打席ぶんを渡すと、その間の全員の位置と動作を、時刻から引ける形にする
(function (root) {
  'use strict';
  const S = Math.SQRT1_2, BASE = 27.43 * S;
  const BASES = [[BASE, BASE], [0, BASE * 2], [-BASE, BASE], [0, 0]];          // 一・二・三・本
  const MOUND = [0, 18.44];
  // フェンスとスタンドの内側の線（右半分。左は裏返し）。両翼100m・中堅122m
  const HALF = [[0, -16.5], [9, -15.4], [17.5, -9.5], [24.4, -1.2], [32, 8.6], [41, 20], [50.4, 33.4], [59.6, 47.6], [67, 60.4], [70.9, 70.9], [63.6, 83.2], [54.2, 96], [40.4, 109.4], [21.4, 119], [0, 122]];
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function wallLine(n = 8) {
    const c = HALF.concat(HALF.slice(1, -1).reverse().map(p => [-p[0], p[1]])), N = c.length, out = [];
    for (let i = 0; i < N; i++) {
      const p0 = c[(i + N - 1) % N], p1 = c[i], p2 = c[(i + 1) % N], p3 = c[(i + 2) % N];
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3))); }
    }
    return out;
  }
  const WALL = wallLine();
  // 本塁から見た向き（中堅が0、一塁側が正。ラジアン）の、フェンスまでの距離
  function fenceR(a) {
    const dx = Math.sin(a), dy = Math.cos(a); let best = 122;
    for (let i = 0; i < WALL.length; i++) {
      const p = WALL[i], q = WALL[(i + 1) % WALL.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
      const r = (p[0] * ey - p[1] * ex) / den, s = (p[0] * dy - p[1] * dx) / den; if (r > 20 && s >= 0 && s <= 1) best = r;
    }
    return best;
  }
  const polar = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
  // マウンドの高さ（中心からの距離で決まる）
  const PROF = [[0, 0.254], [0.9, 0.254], [1.5, 0.19], [2.1, 0.09], [2.74, 0.004]];
  const moundH = (x, y) => { const r = Math.hypot(x, y - 18.44); if (r >= 2.74) return 0; let i = 0; while (r > PROF[i + 1][0]) i++; return lerp(PROF[i][1], PROF[i + 1][1], (r - PROF[i][0]) / (PROF[i + 1][0] - PROF[i][0])); };
  const HOME = { 投: [0, 18.3], 捕: [0, -1.25], 一: [21.2, 26.6], 二: [11.4, 39.6], 三: [-20.6, 26.2], 遊: [-12.2, 40.2], 左: [-37, 80], 中: [0, 96], 右: [37, 80] };
  const FIELD = ['投', '捕', '一', '二', '三', '遊', '左', '中', '右'];
  const UMP = [[-0.35, -2.15], [23.6, 24.6], [-7.4, 46.2], [-23.6, 24.6]];
  const SIDE = [[20.9, 13.6], [-20.9, 13.6], [12.2, -6.7]]; // 一塁・三塁コーチ、次の打者（攻撃側のベンチ寄り）
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const xy = a => (Array.isArray(a) ? a : a.x === undefined ? [a[0], a[1]] : [a.x, a.y]), dist = (a, b) => { a = xy(a); b = xy(b); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  // 走り出しと止まり際だけゆるめ、間は同じ速さ
  function run(u, a = 0.16, b = 0.14) { u = clamp(u, 0, 1); const v = 1 / (1 - a / 2 - b / 2); if (u < a) return v * u * u / (2 * a); if (u > 1 - b) { const w = 1 - u; return 1 - v * w * w / (2 * b); } return v * (u - a / 2); }

  class Actor {
    constructor(id, role, side, x, y) { Object.assign(this, { id, role, side, x, y, h: 0, legs: [], acts: [], face: null, fadeIn: null, fadeOut: null, on: true, hand: 'R', name: null, odo: 0, lead: 0, bat: false, dropAt: Infinity }); }
    pos() { return [this.x, this.y]; }
    // その打席の動きを積む。pts は通る点。t は 0〜1 ではなくミリ秒
    // 途中の動きを t で打ち切り、そこから次の動きへ（瞬間移動をさせない）
    cut(t) { const q = this.at(t); this.legs = this.legs.filter(l => l.t0 < t); this.legs.forEach(l => { if (l.t1 > t && !(l.stop <= t)) l.stop = t; }); this.tip = [q.x, q.y]; return this; }
    go(t0, t1, pts, o = {}) { const last = this.legs[this.legs.length - 1]; if (last && !last.stop && last.t1 > t0 + 0.01) this.cut(t0); const from = this.tip || (last ? last.pts.slice(-1)[0] : this.pos()); this.tip = null; this.legs.push({ t0, t1: Math.max(t1, t0 + 1), pts: [from, ...pts], a: o.a, b: o.b, slide: o.slide, walk: o.walk }); return this; }
    act(kind, t0, t1, o) { this.acts.push({ kind, t0, t1: Math.max(t1, t0 + 1), ...o }); return this; }
    at(t) {
      let x = this.x, y = this.y, sp = 0, dirx = 0, diry = 0, slide = 0, walk = false, odo = this.odo;
      for (const L of this.legs) {
        if (t < L.t0) break;
        if (!L.len) { L.seg = L.pts.slice(1).map((p, i) => dist(p, L.pts[i])); L.len = L.seg.reduce((a, b) => a + b, 0) || 1e-6; }
        const T1 = L.stop !== undefined && t > L.stop ? L.stop : t, u = (T1 - L.t0) / (L.t1 - L.t0), s = run(u, L.a, L.b) * L.len; let r = s, i = 0; while (i < L.seg.length - 1 && r > L.seg[i]) r -= L.seg[i++];
        const p = L.pts[i], q = L.pts[i + 1], k = L.seg[i] ? clamp(r / L.seg[i], 0, 1) : 1; x = lerp(p[0], q[0], k); y = lerp(p[1], q[1], k);
        if (u < 1 && T1 === t) { const e = 8 / (L.t1 - L.t0); sp = (run(u + e, L.a, L.b) - run(u - e, L.a, L.b)) / (2 * e) * L.len / (L.t1 - L.t0) * 1000; dirx = q[0] - p[0]; diry = q[1] - p[1]; walk = !!L.walk; if (L.slide) slide = clamp((u - 0.8) / 0.2, 0, 1); } else { sp = 0; if (L.slide && L.stop === undefined && t < L.t1 + 160) slide = 1; }
        odo += s;
      }
      let kind = null, p = 0, extra = null; for (const A of this.acts) if (t >= A.t0 && t < A.t1) { kind = A.kind; p = (t - A.t0) / (A.t1 - A.t0); extra = A; }
      let fade = 1; if (this.fadeIn) fade = Math.min(fade, sm((t - this.fadeIn[0]) / (this.fadeIn[1] - this.fadeIn[0]))); if (this.fadeOut) fade = Math.min(fade, 1 - sm((t - this.fadeOut[0]) / Math.max(1, this.fadeOut[1] - this.fadeOut[0])));
      return { a: this, x, y, sp, dirx, diry, slide, walk, odo, kind, p, extra, fade };
    }
    settle(t) { const s = this.at(t); this.x = s.x; this.y = s.y; this.odo = s.odo; this.legs = []; this.tip = null; this.acts = []; this.fadeIn = null; if (this.fadeOut) { this.fadeOut = null; this.on = false; } }
    // アウトになった打者・走者は、次の打席が始まってもベンチへ向かって歩き、画面から静かに消える
    leave(t, side) { const s = this.at(t), f = this.fadeOut, rem = f[1] - t; if (this.role !== '去') { this.role = '去'; if (t >= this.dropAt) this.bat = false; this.dropAt = Infinity; } Object.assign(this, { x: s.x, y: s.y, odo: s.odo, legs: [], tip: null, acts: [], fadeIn: null, fadeOut: [f[0] - t, rem] }); const b = [side * 23, 4.5], home = Math.hypot(s.x, s.y) < 6, d = dist(s, b); this.go(0, Math.max(rem, d * 110), home ? [[s.x * 0.3, -4.6], b] : [b], { walk: true, a: 0.02 }); }
  }

  const mitt0 = (t0, d) => t0 + d * 0.3;
  class Director {
    constructor(seed = 1) {
      this.seed = seed; this.n = 0; this.def = FIELD.map((r, i) => new Actor(i, r, 1, ...HOME[r])); this.by = Object.fromEntries(this.def.map(a => [a.role, a]));
      this.umps = UMP.map((p, i) => new Actor(9 + i, i ? '塁審' : '球審', 2, ...p)); this.side = SIDE.map((p, i) => new Actor(13 + i, i < 2 ? 'コーチ' : '次', 0, ...p)); this.side[2].bat = true; this.props = []; this.bases = [null, null, null]; this.batter = null; this.gone = []; this.nextId = 20; this.ball = []; this.T = 0; this.isTop = null;
    }
    actors() { return [...this.def, ...this.umps, ...this.side, ...this.bases.filter(Boolean), ...(this.batter ? [this.batter] : []), ...this.gone]; }
    newBatter(name, hand) { const L = hand === 'L', a = new Actor(this.nextId++, '打', 0, L ? 0.81 : -0.81, 0.12); a.hand = hand || 'R'; a.name = name; a.bat = true; return a; }
    lead(i) { const b = BASES[i], c = BASES[(i + 1) % 4], d = dist(b, c), k = [3.4, 4.4, 3.2][i] / d; return [lerp(b[0], c[0], k) + (i === 1 ? -0.4 : 0), lerp(b[1], c[1], k)]; }

    // 攻守交代：全員を守備位置へ（画面の側で場面を切り替えるあいだに呼ぶ）
    resetSides(isTop) { this.isTop = isTop; this.side[2].x = isTop ? -12.2 : 12.2; this.bases = [null, null, null]; this.batter = null; this.gone = []; this.props = []; this.ball = []; this.def.forEach(a => { [a.x, a.y] = HOME[a.role]; a.legs = []; a.tip = null; a.acts = []; }); }

    // o: { ms: 長さ, pre: 投球にかける時間, hands: { bat, pit }, defense: [{ name, pos }] }
    begin(ev, o) {
      const R = this.rnd = rng(this.seed * 7919 + this.n++ * 104729 + 17), T = this.T = o.ms, prevT = this.lastT || 0; this.ev = ev; this.lastT = T;
      const side0 = this.isTop ? -1 : 1; this.actors().forEach(a => { if (a.fadeOut && a.fadeOut[1] > prevT + 30 && !this.cleared) a.leave(prevT, side0); else a.settle(prevT); }); this.gone = this.gone.filter(a => a.on); this.ball = []; this.props = []; this.cleared = !!ev.change; this.quick = !(o.pre > 0); this.marks = []; this.hr = null; this.contact = null; this.swing = false; this.shots = null;
      if (this.isTop !== ev.isTop) this.resetSides(ev.isTop);
      this.by['投'].hand = (o.hands && o.hands.pit) || 'R'; this.bases.forEach(b => { if (b) b.role = '走'; });
      // 塁の人と、計算の側の塁を合わせる（早送りや途中からの表示でもずれないように）
      const occ = (ev.steal ? [{ name: ev.steal.name }, null, ev.basesAtBat[2]] : ev.basesAtBat);
      for (let i = 0; i < 3; i++) { if (!occ[i]) this.bases[i] = null; else if (!this.bases[i]) { const p = this.lead(i), a = this.bases[i] = new Actor(this.nextId++, '走', 0, p[0], p[1]); a.name = occ[i].name; } }
      this.hold = o.hold || 0; const live = Math.min(o.pre, T), slowly = o.slow || o.pre > 1000, back = slowly ? 1500 : Math.min(420, T * 0.42);
      this.def.forEach(a => { const h = this.spot(a.role); if (dist(a.pos(), h) > 0.3) a.go(0, clamp(slowly ? Math.max(dist(a.pos(), h) * 115, Math.min(dist(a.pos(), h) * 330, 640)) : dist(a.pos(), h) * 12, 120, Math.max(back, live * 0.95, slowly ? T * 0.9 : T * 0.6)), [h]); });
      this.bases.forEach((a, i) => { if (a) { const p = this.lead(i); if (dist(a.pos(), p) > 0.3) a.go(0, back, [p], { walk: true }); } });

      const L = o.hands && o.hands.bat === 'L', um = this.umps[0], ux = L ? 0.35 : -0.35; if (Math.abs(um.x - ux) > 0.05 || Math.abs(um.y - UMP[0][1]) > 0.05) um.go(0, slowly ? 700 : 160, [[ux, UMP[0][1]]], { walk: true });
      let t = 0;
      if (ev.steal) t = this.playSteal(ev, 0, ev.play ? Math.min(MatchPace.steal(o), T * 0.45) : T, o); this.stealEnd = t;
      if (ev.play) this.playBat(ev, t, T, o, live);
      return this;
    }
    spot(role) { const h = HOME[role]; if (role === '一' && this.bases[0] && !this.bases[1]) return [BASE - 1.1, BASE + 1.5]; if (this.bases[0] && (role === '二' || role === '遊')) return [h[0] * 0.92, h[1] - 1.8]; return h; }
    addBall(t0, t1, a, b, o = {}) { this.ball.push({ t0, t1: Math.max(t1, t0 + 1), a, b, ...o }); }
    throwTo(t0, t1, from, to, role) { const d = dist(from, to); this.addBall(t0, t1, [from[0], from[1], 1.7], [to[0], to[1], 1.35], { kind: 'throw', apex: clamp(d * 0.045, 0.2, 4.2) }); if (role) this.by[role].act('throw', t0 - Math.min(90, (t1 - t0) * 0.6), t0 + Math.min(180, (t1 - t0) * 0.7), { to }); }

    playSteal(ev, t0, t1, o) {
      ev.side = ev.isTop ? 1 : -1; const d = t1 - t0, r = this.bases[0]; if (!r) return t1; const ok = ev.steal.ok, cover = this.rnd() < 0.5 ? '遊' : '二', bag = BASES[1], side = cover === '遊' ? -0.5 : 0.5;
      const hand = (o.hands && o.hands.bat) || 'R', w = this.batter = this.newBatter(ev.play ? ev.play.batter : null, hand); w.fadeIn = [t0 - 1, t0 + Math.min(110, d * 0.2)]; w.act('stance', t0 - 1, t1 + 1); this.umps[0].act('crouch', t0 - 1, t0 + d * 0.5); this.by['捕'].act('squat', t0 - 1, mitt0(t0, d)); if (!ev.play) { w.fadeOut = [t1 - 60, t1]; this.gone.push(w); this.batter = null; }
      const at = t0 + d * (ok ? 0.76 : 0.88), rel = t0 + d * 0.06, mitt = t0 + d * 0.3; this.by['投'].act('pitch', t0 - d * 0.1, t0 + d * 0.4, { quick: true });
      this.addBall(rel, mitt, [0, 16.9, 1.85], [0.1, -0.9, 1.1], { kind: 'pitch', apex: 0.12 }); this.throwTo(mitt + d * 0.1, t0 + d * 0.8, [0.1, -0.7], [bag[0] + side * 0.4, bag[1] - 0.4], '捕');
      this.by[cover].go(t0 + d * 0.12, t0 + d * 0.6, [[bag[0] + side, bag[1] + 0.2]]); this.by[cover].act('tag', t0 + d * 0.72, t0 + d * 1.0);
      r.go(t0 + d * 0.02, at, [[bag[0] + 0.3, bag[1] - 0.35]], { slide: true, a: 0.2, b: 0.05 });
      this.umps[2].act(ok ? 'safe' : 'outcall', at + 20, t1 + 200);
      if (ok) { this.bases[1] = r; this.bases[0] = null; } else { this.bases[0] = null; r.go(t1, t1 + 900, [[-ev.side * 8, 26]], { walk: true, a: 0.1 }); r.fadeOut = [t1 + 200, t1 + 620]; this.gone.push(r); if (!ev.play) r.fadeOut = [t1 - 120, t1]; }
      return t1;
    }

    playBat(ev, t0, T, o, live) {
      const p = ev.play, R = this.rnd, hand = (o.hands && o.hands.bat) || 'R', pre = Math.min(live, (T - t0) * (p.kind === 'so' || p.kind === 'bb' ? 0.7 : 0.5)), tc = t0 + pre, end = T - (o.hold || 0) - (ev.change ? o.change || 0 : 0), D = Math.max(60, end - tc);
      const stay = this.batter, b = this.batter = stay || this.newBatter(p.batter, hand), pit = this.by['投'], cat = this.by['捕']; b.name = p.batter; if (!stay) b.fadeIn = [t0, t0 + Math.min(150, pre * 0.7) + 1];
      const slow = pre > 1000, fl = slow ? 470 : pre * 0.46, rel = tc - fl, U = u => tc + D * u;
      if (slow && !stay) { const bx = [b.x, b.y]; b.x *= 2.5; b.y = -0.9; b.fadeIn = [t0 - 200, t0]; b.go(t0, t0 + 700, [bx], { walk: true, a: 0.05, b: 0.3 }); }
      b.act('stance', slow && !stay ? t0 + 660 : t0 - 1, tc - (slow ? 160 : fl * 0.5)); pit.act('pitch', slow ? rel - 880 : t0, rel + (slow ? 620 : pre * 0.55), { rel: slow ? 880 / 1500 : (rel - t0) / (rel + pre * 0.55 - t0) }); cat.act('squat', t0 - 1, tc + (p.kind === 'so' ? D * 1.2 : p.kind === 'bb' ? D * 0.55 : D * 0.05)); this.umps[0].act('crouch', t0 - 1, tc + D * 0.1); pit.act('ready', rel + (slow ? 500 : pre * 0.5), T + 1);
      const ux = hand === 'L' ? 1 : -1;
      const px = (pit.hand === 'L' ? 0.45 : -0.45), swingAt = tc, sw = slow ? 420 : clamp(pre * 0.9, 90, 260); this.contact = tc; this.release = rel;
      const zone = p.kind === 'bb' ? [hand === 'L' ? -0.62 : 0.62, 0.95] : [(R() - 0.5) * 0.3, 0.72 + R() * 0.32];
      if (p.kind === 'so' || p.kind === 'bb') {
        this.addBall(rel, tc + fl * 0.09, [px, 16.8, 1.85], [zone[0], -0.8, zone[1]], { kind: 'pitch', apex: 0.1 }); cat.act('catch', tc - fl * 0.7, tc + Math.min(D * 0.6, 520), { aim: zone });
      } else this.addBall(rel, tc, [px, 16.8, 1.85], [zone[0], 0.55, zone[1]], { kind: 'pitch', apex: 0.1 });
      if (p.kind !== 'bb') { b.act('swing', swingAt - sw * 0.38, swingAt + sw * 0.62 + (p.kind === 'so' ? D * 0.25 : 0), { miss: p.kind === 'so' }); this.swing = true; }
      const c = [zone[0], 0.55, zone[1]];
      const reach = { '1b': 1, '2b': 2, '3b': 3, hr: 4, bb: 1, error: 1 }[p.kind];
      const drop = t => { b.dropAt = t; if (!this.quick) { const q = b.at(t); this.props.push({ t0: t, x: q.x + ux * 0.25, y: q.y - 0.55, side: ux }); } };
      // 三振：捕手は構えたまま、球審が横へ半歩出て拳を引く
      if (p.kind === 'so') { const u = this.umps[0]; u.go(U(0.06), U(0.26), [[-ux * 0.95, UMP[0][1] + 0.1]], { walk: true }); u.act('outcall', U(0.22), U(1.05)); b.go(U(0.42), U(1.1), [[b.x + ux * 2.6, b.y - 1.6]], { walk: true, a: 0.1, b: 0.05 }); b.fadeOut = slow ? [U(0.93), T + 20] : [U(0.9), T + 420]; if (ev.change) b.fadeOut = [U(0.72) + this.hold, U(1) + this.hold]; this.gone.push(b); this.batter = null; pit.go(U(0.45), U(1.1), [[0.7, 16.4]], { walk: true }); return; }
      drop(p.kind === 'bb' ? U(0.12) : swingAt + sw * 0.62);
      // 打った後の捕手：走路をあけて、本塁の前（本塁打なら脇）へ
      if (p.kind === 'hr') cat.go(U(0.1), U(0.4), [[-2.7, -1.5]], { walk: true }); else if (p.kind !== 'bb' && !(p.hit && p.hit.pos === '捕')) cat.go(U(0.05), U(0.3), [[1.15, 1.2]]);
      if (p.kind === 'hr') this.umps[0].go(U(0.12), U(0.45), [[2.2, -3.2]], { walk: true }); else if (p.kind !== 'bb') this.umps[0].go(U(0.1), U(0.38), [[-2.3, -2.3]], { walk: true });

      // ---- 打球 ----
      let play = null; const H = p.hit;
      if (p.kind === 'bb') play = null;
      else if (p.kind === 'hr') play = this.flyHR(c, U);
      else if (reach && p.kind !== 'error') play = this.hitBall(p.kind, c, U, ev);
      else play = this.fielded(p, H || this.guess(p, o), c, U, ev, end);

      // ---- 走者 ----
      const mv = ev.moves.slice(), arr = play && play.arrive;
      for (const m of mv) {
        const r = m.from < 0 ? b : this.bases[m.from]; if (!r) continue; const n = m.to - m.from, pts = []; for (let i = m.from + 1; i <= m.to; i++) pts.push(BASES[i]);
        const jog = p.kind === 'bb', from0 = r.pos();
        if (m.out || !pts.length) continue; // 併殺は fielded の中で動かす。押し出されない走者はそのまま
        const t1 = p.kind === 'hr' ? U(clamp(0.46 + 0.135 * n, 0, 0.99)) : jog ? U(0.98) : U(clamp((arr && arr[m.from]) || (0.5 + 0.17 * n), 0.5, 0.97));
        const path = this.round(from0, pts, m.to); 
        if (m.to === 3) r.home = t1; r.go(m.from < 0 ? U(jog ? 0.16 : 0.05) : U(0.0), t1, path, { a: 0.12, b: m.to === 3 ? 0.05 : 0.16, walk: jog, slide: !jog && p.kind !== 'hr' && m.to > 0 && R() < 0.35 && m.from < 0 });
      }
      const nb = [null, null, null]; if (reach) { for (const m of mv) { const r = m.from < 0 ? b : this.bases[m.from]; if (!r) continue; if (m.to === 3) { const h1 = r.home || U(0.9), t2 = T + (ev.change ? 0 : 420); if (t2 - h1 > 40) r.go(h1, h1 + (slow ? 1500 : 420), [[2.6, -2.6]], { walk: true, a: 0.01, b: 0.2 }); const f1 = Math.max(t2, h1 + 200); r.fadeOut = [Math.min(Math.max(U(0.92), h1 + (slow ? 500 : 120)), f1 - 120), f1]; this.gone.push(r); } else nb[m.to] = r; } this.bases = nb; this.batter = null; }
    }
    // 走者の通り道：塁をふくらんで回る
    round(from, pts, to) { const out = []; let prev = from; pts.forEach((b, i) => { const last = i === pts.length - 1; if (!last) { const nx = pts[i + 1], dx = b[0] - prev[0], dy = b[1] - prev[1], l = Math.hypot(dx, dy) || 1; const cx = b[0] - (S * 0), ox = b[0] - 0, oy = b[1] - BASE, ol = Math.hypot(ox, oy) || 1; const m = [b[0] - dx / l * 6 + ox / ol * 2.1, b[1] - dy / l * 6 + oy / ol * 2.1], q = [b[0] + (nx[0] - b[0]) * 0.14 + ox / ol * 1.3, b[1] + (nx[1] - b[1]) * 0.14 + oy / ol * 1.3]; out.push(m, [b[0] + ox / ol * 0.15, b[1] + oy / ol * 0.15], q); } else out.push(to === 3 ? [b[0] + 0.05, b[1] + 0.05] : [b[0], b[1]]); prev = b; }); return out; }

    near(x, y, roles) { let best = null, bd = 1e9; (roles || FIELD).forEach(r => { const a = this.by[r], d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = r; } }); return best; }
    // 打球を追う野手：t0 から走り、t1 までに着く。ほかの外野手は少し寄る
    chase(role, t0, t1, to, o) { const a = this.by[role]; a.go(t0, t1, [to], { a: 0.2, b: 0.12, ...o }); return a; }
    drift(t0, t1, to, except, k = 0.16) { FIELD.forEach(r => { if (except.includes(r) || r === '捕') return; const a = this.by[r]; const p = [lerp(a.x, to[0], k * (r === '投' ? 0.3 : 1)), lerp(a.y, to[1], k * (r === '投' ? 0.2 : 1))]; a.go(t0, t1, [p]); }); }

    flyHR(c, U) {
      const R = this.rnd; let a; do a = (R() - 0.5) * 1.36; while (Math.abs(a) < 0.17); const fr = fenceR(a), r = fr + 7 + R() * 13, h = 6.2 + (r - fr) * 0.52, to = polar(a, r), role = a < -0.24 ? '左' : a > 0.24 ? '右' : '中', apex = 17 + R() * 6;
      this.addBall(U(0), U(0.6), c, [to[0], to[1], h], { kind: 'fly', apex, hr: true }); const w = polar(a, fr - 1.7); this.chase(role, U(0.05), U(0.5), w); this.by[role].act('lookup', U(0.5), U(1)); this.drift(U(0.05), U(0.5), to, [role], 0.1);
      this.hr = { t: U(0.6), x: to[0], y: to[1], z: h, a }; this.marks.push({ t: U(0.6), x: to[0], y: to[1], z: h + 0.2, stand: true }); return {};
    }
    hitBall(kind, c, U, ev) {
      const R = this.rnd, sgn = R() < 0.5 ? -1 : 1; let a, land, stop, apex, tl, tf, ground = false;
      if (kind === '1b') { ground = R() < 0.42; if (ground) { a = [-0.56, -0.17, 0.06, 0.5][Math.floor(R() * 4)] + (R() - 0.5) * 0.1; land = 24 + R() * 8; stop = 62 + R() * 8; apex = 1.2; tl = 0.13; tf = 0.52; } else { a = (R() - 0.5) * 1.2; land = 54 + R() * 14; stop = land + 9; apex = 5 + R() * 8; tl = 0.36; tf = 0.52; } }
      else if (kind === '2b') { const line = R() < 0.4; a = line ? sgn * (0.7 + R() * 0.05) : sgn * (0.2 + R() * 0.22); const f = fenceR(a); land = f * (line ? 0.7 : 0.8) + R() * 6; stop = f - 2.2 - R() * 4; apex = 11 + R() * 8; tl = 0.36; tf = 0.58; }
      else { a = sgn * (R() < 0.6 ? 0.62 + R() * 0.12 : 0.18 + R() * 0.12); const f = fenceR(a); land = f * 0.82; stop = f - 1.5; apex = 13 + R() * 7; tl = 0.33; tf = 0.6; }
      const L = polar(a, land), E = polar(a + (kind === '3b' ? sgn * -0.05 : 0), stop), role = this.near(E[0], E[1], ['左', '中', '右']);
      this.addBall(U(0), U(tl), c, [L[0], L[1], 0.05], { kind: ground ? 'ground' : 'fly', apex }); this.addBall(U(tl), U(tf), [L[0], L[1], 0.05], [E[0], E[1], 0.05], { kind: 'bounce', apex: ground ? 0.7 : 2.6 }); this.marks.push({ t: U(tl), x: L[0], y: L[1], soft: ground });
      this.chase(role, U(0.04), U(tf + 0.02), E); this.by[role].act('scoop', U(tf - 0.05), U(tf + 0.1));
      if (ground) { const near = polar(a, 41), inf = this.near(near[0], near[1], ['一', '二', '三', '遊']), i = this.by[inf], dp = Math.hypot(i.x, i.y) + 1, on = polar(a, dp), gd = dist(on, i), k = clamp((gd - 1.5) / Math.max(gd, 0.1), 0, Math.min(1, 6.5 / Math.max(gd, 0.1))), q = [lerp(i.x, on[0], k), lerp(i.y, on[1], k)]; this.chase(inf, U(0.02), U(0.19), q); i.act('dive', U(0.15), U(0.42), { to: on }); this.drift(U(0.05), U(0.45), E, [role, inf]); } else this.drift(U(0.05), U(0.5), E, [role]);
      // 返球：本塁を狙う走者がいれば本塁へ、いなければ先の塁へ
      const home = ev.moves.some(m => m.to === 3 && m.from >= 0 && m.from < 2 && kind !== '3b'), HP = [1.05, 1.1], bi = home ? 3 : Math.min(2, { '1b': 1, '2b': 1, '3b': 2 }[kind]), tgt = bi === 3 ? HP : BASES[bi], cov = ['一', a > 0 ? '遊' : '二', '三', '捕'][bi];
      if (bi < 3) this.chase(cov, U(0.12), U(0.5), [tgt[0] + (tgt[0] ? -Math.sign(tgt[0]) * 0.4 : 0), tgt[1] + 0.3]);
      if (kind !== '1b' || home) { const v = [tgt[0] - E[0], tgt[1] - E[1]], l = Math.hypot(v[0], v[1]) || 1; this.chase('投', U(0.12), U(0.72), [tgt[0] + v[0] / l * 8.5, tgt[1] + v[1] / l * 8.5]); }
      const dd = dist(E, tgt); if (dd > 62) { const mid = [lerp(E[0], tgt[0], 0.45), lerp(E[1], tgt[1], 0.45)], cut = a < 0 ? '遊' : '二', cc = cut === cov ? (cut === '遊' ? '二' : '遊') : cut; this.chase(cc, U(0.1), U(0.62), mid); this.throwTo(U(tf + 0.07), U(tf + 0.2), E, mid, role); this.throwTo(U(tf + 0.24), U(0.97), mid, tgt, cc); } else this.throwTo(U(tf + 0.08), U(0.94), E, tgt, role);
      this.by[cov].act('catch', U(0.86), U(1.05)); this.umps[bi === 3 ? 0 : bi + 1].act('safe', U(0.96), U(1.12));
      return { arrive: { '-1': { '1b': 0.72, '2b': 0.9, '3b': 0.94 }[kind], 0: 0.9, 1: 0.88, 2: 0.6 } };
    }
    guess(p, o) { const d = (o.defense || []).find(x => x.name === p.fielder), pos = d && FIELD.includes(d.pos) && d.pos !== '捕' ? d.pos : ['二', '遊', '中', '左', '右'][Math.floor(this.rnd() * 5)]; return { pos, type: '左中右'.includes(pos) ? 'ライナー' : (this.rnd() < 0.5 ? 'ゴロ' : 'ライナー') }; }

    // 野手がさばく打球（アウト・併殺・失策・ファインプレー）
    fielded(p, hit, c, U, ev, end) {
      const T = this.T, R = this.rnd, b = this.batter, { pos, type } = hit, a = this.by[pos], h = this.spot(pos), first = [BASE - 0.35, BASE + 0.25], fine = p.kind === 'fine', err = p.kind === 'error', of = '左中右'.includes(pos), lane = [BASE + 0.45, BASE + 0.1], gone = (u0, u1) => { b.fadeOut = ev.change ? [U(u0) + this.hold, U(u1) + this.hold] : [T + 160, T + 560]; this.gone.push(b); this.batter = null; };
      const fair = q => { const m = Math.max(1, q[1] - 0.7); return [clamp(q[0], -m, m), q[1]]; }, jitter = k => [(R() - 0.5) * k, (R() - 0.5) * k];
      if (type === 'ゴロ') {
        const e = pos === '捕' ? [(R() < 0.5 ? -1 : 1) * (1.6 + R() * 2), 4 + R() * 2.4] : fair([h[0] + jitter(fine ? 9 : 5)[0], h[1] - 2.2 + jitter(3)[1]]), tg = pos === '捕' ? 0.36 : p.kind === 'dp' ? 0.27 : 0.38;
        this.addBall(U(0), U(tg), c, [e[0], e[1], 0.22], { kind: 'ground', apex: 1.0 }); this.marks.push({ t: U(tg), x: e[0], y: e[1], soft: true }); this.chase(pos, U(0.02), U(tg), e); a.act(fine ? 'dive' : 'scoop', U(tg - (fine ? 0.08 : 0.07)), U(tg + 0.09), { to: e }); this.drift(U(0.05), U(0.45), e, [pos, '一', '二', '遊'], 0.1);
        if (err) { const q = [e[0] + (e[0] < 0 ? -1 : 1) * (2.2 + R() * 3), e[1] + 3 + R() * 4]; this.addBall(U(tg), U(tg + 0.24), [e[0], e[1], 0.3], [q[0], q[1], 0.06], { kind: 'bounce', apex: 0.9 }); this.chase(pos, U(tg + 0.14), U(tg + 0.42), q); a.act('scoop', U(tg + 0.38), U(1)); if (pos !== '一') this.chase('一', U(0.06), U(0.4), first); this.umps[1].act('safe', U(0.86), U(1.1)); return { arrive: { '-1': 0.82, 0: 0.84, 1: 0.84, 2: 0.7 } }; }
        if (p.kind === 'dp') {
          const cov = pos === '遊' || pos === '三' ? '二' : '遊', bag = [cov === '二' ? 0.7 : -0.7, BASE * 2 - 0.3], r = this.bases[0]; this.chase(cov, U(0.02), U(0.36), bag); this.throwTo(U(0.34), U(0.47), e, bag, pos); this.by[cov].act('catch', U(0.42), U(0.5));
          if (pos === '一') this.chase('投', U(0.05), U(0.62), first); else this.chase('一', U(0.03), U(0.4), first); this.throwTo(U(0.54), U(0.76), bag, first, cov); this.by[pos === '一' ? '投' : '一'].act('stretch', U(0.66), U(0.95));
          if (r) { r.go(U(0), U(0.54), [[0.4, BASE * 2 - 0.9]], { slide: true, a: 0.1, b: 0.05 }); r.fadeOut = ev.change ? [U(0.72) + this.hold, U(0.98) + this.hold] : [T + 120, T + 520]; this.gone.push(r); this.bases[0] = null; } this.umps[2].act('outcall', U(0.52), U(0.95)); this.umps[1].act('outcall', U(0.8), U(1.15)); b.go(U(0.05), U(0.84), [lane], { a: 0.12, b: 0.02 }).go(U(0.84), U(1), [[lane[0] + 4.4, lane[1] + 4.6]], { a: 0.01, b: 0.6 }); gone(0.8, 1.0); return {};
        }
        // 一塁へ（一塁走者は飛び出し、打者がアウトになってから塁へ戻る）
        if (this.bases[0] && !this.bases[1]) { const r = this.bases[0], q = this.lead(0); r.go(U(0.02), U(0.4), [[q[0] - 2.6, q[1] + 2.6]]).go(U(0.72), U(0.99), [[q[0] + 1.2, q[1] - 1.2]]); }
        if (pos === '一') { this.chase('一', U(tg + 0.08), U(0.68), first); b.go(U(0.05), U(0.76), [lane], { a: 0.12, b: 0.02 }); } else { this.chase('一', U(0.03), U(0.42), first); this.throwTo(U(tg + 0.12), U(0.72), e, first, pos); this.by['一'].act('stretch', U(0.6), U(0.92)); b.go(U(0.05), U(0.78), [lane], { a: 0.12, b: 0.02 }); }
        b.go(U(0.78), U(1), [[lane[0] + 4.8, lane[1] + 5]], { a: 0.01, b: 0.6 }); this.umps[1].act('outcall', U(0.76), U(1.15)); gone(0.78, 1.0); return {};
      }
      // フライ・ライナー
      let e, apex, tg;
      if (type === 'フライ') { const foul = !of && R() < 0.45; if (pos === '捕') e = [(R() - 0.5) * 12, -6 + R() * 9]; else if (of) e = [h[0] + jitter(26)[0], h[1] + jitter(20)[1] - 1]; else e = [h[0] + (foul ? Math.sign(h[0]) * 8 : jitter(8)[0]), h[1] + jitter(12)[1] - (foul ? 6 : 0)]; apex = of ? 17 + R() * 8 : 15 + R() * 7; tg = of ? 0.74 : 0.7; if (of) { const an = Math.atan2(e[0], e[1]), m = fenceR(an) - 2.2, rr = Math.hypot(e[0], e[1]); if (rr > m) e = polar(an, m); } }
      else { const j = of ? 15 : 5; e = fair([h[0] + jitter(j)[0], h[1] + jitter(j)[1] - (of ? 6 : 1)]); apex = of ? 4.5 : 0.7; tg = of ? 0.42 : 0.24; }
      const hz = type === 'フライ' ? 2.25 : fine ? 0.5 : 1.5; this.addBall(U(0), U(tg), c, [e[0], e[1], err ? 0.6 : hz], { kind: 'fly', apex }); this.marks.push({ t: U(tg), x: e[0], y: e[1], soft: !of });
      this.chase(pos, U(0.03), U(Math.max(0.12, tg - 0.03)), e, { b: fine ? 0.02 : 0.2 }); a.act(fine ? 'dive' : type === 'フライ' ? 'high' : 'catch', U(tg - (type === 'フライ' ? 0.24 : 0.1)), U(Math.min(1.05, tg + (fine ? 0.34 : 0.14))), { to: e }); const cv = of ? (e[0] > 0 ? '遊' : '二') : null; this.drift(U(0.05), U(0.55), e, cv ? [pos, cv] : [pos], 0.12); if (cv) { this.chase(cv, U(0.08), U(0.66), [cv === '遊' ? -0.5 : 0.5, BASE * 2 + 0.35]); if (!err) this.by[cv].act('catch', U(0.88), U(1.1)); }
      if (err) { const q = [e[0] + jitter(5)[0], e[1] + 3 + R() * 3]; this.addBall(U(tg), U(tg + 0.2), [e[0], e[1], 0.6], [q[0], q[1], 0.05], { kind: 'bounce', apex: 0.8 }); this.chase(pos, U(tg + 0.1), U(tg + 0.32), q); a.act('scoop', U(tg + 0.28), U(1)); this.umps[1].act('safe', U(0.86), U(1.1)); return { arrive: { '-1': 0.82, 0: 0.84, 1: 0.84, 2: 0.74 } }; }
      b.go(U(0.05), U(0.8), [[BASE * (of ? 0.86 : 0.55), BASE * (of ? 0.84 : 0.52)]], { a: 0.12, b: 0.4 }); if (of) this.throwTo(U(Math.min(0.84, tg + 0.12)), U(0.99), e, [BASES[1][0], BASES[1][1] + 0.3], pos); (of ? this.umps[2] : this.umps[1]).act('outcall', U(tg + 0.06), U(1.1)); gone(0.76, 1.0); return {};
    }

    // ---- 時刻から、全員と球を引く ----
    ballAt(t) {
      let s = null; for (const b of this.ball) if (t >= b.t0) s = b; if (!s) return null; const u = (t - s.t0) / (s.t1 - s.t0); if (u > 1.0001) { return s.hr && u < 1.02 ? { x: s.b[0], y: s.b[1], z: s.b[2], seg: s, u: 1 } : null; } return this.ballOn(s, u);
    }
    ballOn(s, u) {
      u = clamp(u, 0, 1);
      const k = s.kind === 'fly' ? 1 - Math.pow(1 - u, 1.18) : s.kind === 'bounce' ? 1 - Math.pow(1 - u, 1.7) : s.kind === 'ground' ? 1 - Math.pow(1 - u, 1.25) : u; let z;
      if (s.kind === 'ground') { const w = Math.min(1, u * 5.2); z = u < 0.19 ? lerp(s.a[2], 0.06, w * w) : 0.06 + s.apex * (1 - u) * Math.abs(Math.sin((u - 0.19) * Math.PI * 4.6)) * 0.62; }
      else if (s.kind === 'bounce') z = 0.05 + s.apex * Math.pow(1 - u, 1.5) * Math.abs(Math.sin(Math.min(u, 0.999) * Math.PI * 3)); else z = lerp(s.a[2], s.b[2], u) + 4 * s.apex * u * (1 - u);
      return { x: lerp(s.a[0], s.b[0], k), y: lerp(s.a[1], s.b[1], k), z: Math.max(0.05, z), seg: s, u };
    }
    frame(t) { return { t, props: this.props.filter(q => t >= q.t0), ball: this.ballAt(t), actors: this.actors().filter(a => a.on).map(a => a.at(t)), marks: this.marks.filter(m => t >= m.t), hr: this.hr && t >= this.hr.t ? this.hr : null }; }
  }
  const MatchPace = { steal: o => (o.pre > 1000 ? 1400 : o.ms <= 260 ? o.ms * 0.45 : 520) };

  root.MatchField = { BASES, BASE, MOUND, WALL, fenceR, wallLine, HOME, FIELD, polar, moundH, PROF };
  root.MatchDirector = Director;
})(typeof window !== 'undefined' ? window : globalThis);
