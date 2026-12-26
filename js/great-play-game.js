// 「あの神プレーを体験しよう」の1場面の進み方と判定。画面の部品（説明・結果・ボタン）は js/great-play-app.js、描画は js/great-play-stage.js
// ・時計：毎コマ、過ぎた時間だけ進める。重くてコマが飛んだときは、時計のほうを待たせる（見えていない間に球を進めない）
// ・判定：指が触れた時刻（event.timeStamp）を、最後に描いたコマの時計に直して比べる。画面に出るまでの遅れ（LAG）も引く
(function (root) {
  'use strict';
  const M = root.GreatPlayModels, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out3 = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3), mix = M.mix, add = M.add, sub = M.sub, nrm = M.nrm;
  const LAG = 0.02, STEP = 0.05, LEAD = 1.55, RING = 0.85, FOV = 72;

  // ---------- 打球 ----------
  function ballAt(B, t) { // 捕る所までの場所
    const pts = [[0, 0, 0.95, -0.35], ...B.hops.map(h => [h[0], h[1], 0.037, h[2]]), B.catchAt]; let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), h = B.tops[i] || 0; return [lerp(a[1], b[1], u), lerp(a[2], b[2], u) + 4 * h * u * (1 - u) * (i ? 1 : 0.55), lerp(a[3], b[3], u)];
  }
  function ballPast(B, t) { // 捕れなかったあと
    const c = B.catchAt, pts = [c, ...B.past.map(h => [h[0], h[1], 0.037, h[2]])]; let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1], u = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), h = [0.12, 0.35, 0.12, 0.03][i] || 0, e = i === pts.length - 2 ? 1 - Math.pow(1 - u, 1.8) : u; return [lerp(a[1], b[1], e), lerp(a[2], b[2], u) + 4 * h * u * (1 - u), lerp(a[3], b[3], e)];
  }
  // 点の並びをなめらかにたどる。K：[時刻, 値…]
  function track(K, t) { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h, 0, 1), p = K[i - 1] || a, q = K[i + 2] || b, o = []; for (let k = 1; k < a.length; k++) { const d = (b[k] - a[k]) / h, m0 = i ? (b[k] - p[k]) / (b[0] - p[0]) : 0, m1 = i + 2 < K.length ? (q[k] - a[k]) / (q[0] - a[0]) : d * 0.4, c = v => (d === 0 || v * d <= 0 ? 0 : Math.abs(v) > 2.6 * Math.abs(d) ? 2.6 * d : v), u2 = u * u, u3 = u2 * u; o.push((2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * c(m0) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * c(m1)); } return o; }

  // ---------- 選手1人 ----------
  const MF = () => root.MatchFigure;
  class Actor {
    constructor(d) { this.d = d; this.x = d.at[0]; this.z = d.at[1]; this.y = d.y || 0; this.pose = d.pose; this.t0 = -99; this.dur = 1; this.bat = !!d.bat; this.i = 0; this.ph = 0; this.face = d.face; this.yaw = Math.atan2(d.face[0] - this.x, d.face[1] - this.z); this.cur = null; this.shift = [0, 0]; this.speed = 0; }
    start(m, t, late) { this.pose = m.pose || this.pose; this.t0 = t - late; this.dur = m.dur || 1; if (m.bat !== undefined) this.bat = m.bat; this.from = null; if (m.to) this.from = [this.x, this.z, m.to[0], m.to[1]]; if (m.face) this.face = m.face; this.mv = m; this.old = this.cur ? new Float32Array(this.cur) : null; this.tb = t; this.done = 0; }
    step(t, dt, G) {
      // 始められる動きのうち、いちばん後ろの1つに移る（先に予定した動きは、次の出来事が起きたら飛ばす）
      const ev = G.ev, L = this.d.moves; for (let n = L.length - 1; n >= this.i; n--) { const m = L[n]; if (m.if && (ev.got === undefined || (m.if === 'ok') !== G.good)) continue; const s = m.on === 'prev' ? (n && this.i === n && this.mv === L[n - 1] && t >= this.t0 + this.dur ? this.t0 + this.dur : undefined) : ev[m.on]; if (s === undefined || t < s + (m.at || 0)) continue; this.start(m, t, t - s - (m.at || 0)); if (m.lag !== undefined) this.dur = Math.max(Math.hypot(m.to[0] - this.x, m.to[1] - this.z) / m.vmax, G.fly + m.lag, 0.2); this.i = n + 1; break; }
      const F = MF(), V = F.MOVES, q = clamp((t - this.t0) / this.dur, 0, 1); let nx = this.x, nz = this.z; if (this.from) { const [a, b, c, d] = this.from, e = this.pose === 'run' || this.pose === 'reachrun' ? q : this.pose === 'slide' ? 1 - Math.pow(1 - q, 1.7) : sm(q); nx = lerp(a, c, e); nz = lerp(b, d, e); } const v = Math.hypot(nx - this.x, nz - this.z); this.speed += ((dt > 0 ? v / dt : 0) - this.speed) * Math.min(1, dt * 12);
      let want = Math.atan2(this.face[0] - nx, this.face[1] - nz); const go = this.from && q < 1; if (go && (this.pose === 'run' || this.pose === 'slide')) want = Math.atan2(this.from[2] - this.from[0], this.from[3] - this.from[1]); if (this.pose === 'throw' || this.pose === 'gather' || this.pose === 'reachrun') want = Math.atan2(this.face[0] - nx, this.face[1] - nz); let dy = want - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * Math.min(1, dt * (this.pose === 'run' ? 9 : 11));
      this.x = nx; this.z = nz; if (this.pose === 'slide' && this.mv.dust && !this.done) { this.done = 1; G.st.burst([nx, 0, nz], 16, [Math.sin(this.yaw), 0, Math.cos(this.yaw)], G.st.look.dirt, 1.5); }
      let p; const name = this.pose; if ((name === 'run' || name === 'reachrun') && (go || this.speed > 1.2)) { this.ph += v / (1.5 + 0.27 * this.speed); p = F.runPose(this.ph, clamp(this.speed / 7.5, 0.25, 1)); } else if (name === 'run' || name === 'reachrun' || name === 'ease') p = V.ease(); else if (name === 'receive' || name === 'gather') p = V.catch(); else if (name === 'fist') p = FIST(F); else if (name === 'stance') p = V.stance({ t: (t + 9) * 1000 }); else p = (V[name] || V.stand)({ p: q, t: t * 1000, rel: 0.605 });
      p = new Float32Array(p); const b = clamp((t - this.tb) / 0.16, 0, 1); if (this.old && b < 1) p = F.lerpP(this.old, p, sm(b)); this.cur = p; return p;
    }
    // 手を、場所 w へ伸ばす（ひじは自動で曲がる）
    reach(side, w, k, gl) { const K = MF().K, c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = w[0] - this.X, dz = w[2] - this.Z, l = [c * dx - s * dz, w[1] - this.y, s * dx + c * dz], i = side === 'L' ? K.L : K.R, p = this.cur; if (side === 'L') { l[1] -= 0.10; l[2] -= 0.05; } for (let j = 0; j < 3; j++) p[i + j] = lerp(p[i + j], l[j], k); if (side === 'L' && gl) { p[K.gl] = lerp(p[K.gl], 1, k); p[K.gl + 1] = lerp(p[K.gl + 1], 0.12, k); } }
    handAt(side) { const K = MF().K, i = side === 'L' ? K.L : K.R, p = this.cur, c = Math.cos(this.yaw), s = Math.sin(this.yaw), y = p[i + 1] + (side === 'L' ? 0.10 : -0.02), z = p[i + 2] + (side === 'L' ? 0.08 : 0.06); return [this.X + c * p[i] + s * z, this.y + y, this.Z - s * p[i] + c * z]; }
    get X() { return this.x + this.shift[0]; } get Z() { return this.z + this.shift[1]; }
  }
  let fist; const FIST = F => fist || (fist = F.pose({ hip: [0, 0.86, 0], hr: [0.04, 0, 0], sp: [-0.06, 0, 0], hd: [-0.18, 0], L: [0.26, 1.02, 0.30], R: [-0.24, 1.40, 0.40], fL: [0.22, 0.085, 0.1, 0, 0.25], fR: [-0.22, 0.085, -0.08, 0, -0.25] }));

  // ---------- 1場面 ----------
  class Game {
    constructor(stage, scene, hooks) { this.st = stage; this.S = scene; this.hooks = hooks || {}; this.reset(); }
    reset() {
      this.tap2 = null; this.nc = null; this.fc = null; this.rc = null; this.rf = null; this.rb = null; this.rd = 0; this.hitDone = 0; this.stepCue = 0; this.qc = null; this.rk = 0; this.lr = null; this.vs = 0;
      const S = this.S, st = this.st; st.setLook(S.look, S.ground); st.setGlove(S.glove); this.t = -3; this.wait = 0; this.state = 'idle'; this.ev = {}; this.good = false; this.tap = null; this.sw = null; this.drag = null; this.res = null; this.over = false; this.slow = 1; this.actors = S.actors.map(a => new Actor(a)); st.dress(S.actors); st.drawTrail(false); st.parts.forEach(p => { p.l = 0; });
      this.Tc = S.ball.catchAt[0]; this.Tt = this.Tc - S.catch.reach; this.Ts = S.step ? this.Tc + S.step.after : 0; this.C = S.ball.catchAt.slice(1); this.look = null; this.eye = null; this.roll = 0; this.fov = FOV; this.step = 0; this.jx = (Math.random() - 0.5) * 0.24; this.arms = null; this.shake = 0; this.pre = 0; this.update(0); }
    go() { this.reset(); this.state = 'play'; this.t = -LEAD - Math.random() * 0.5; this.ev.hit = 0; this.emit('ready'); }
    emit(k, v) { if (this.hooks[k]) this.hooks[k](v); }

    // ---------- 指の入力。at：指が触れた時刻（performance.now と同じ時計） ----------
    timeOf(at) { return this.t + clamp((at - this.stamp) / 1000, -0.1, STEP) * this.slow - LAG; }
    down(x, y, at) {
      if (this.state !== 'play') return;
      if (this.S.step && this.ev.catch !== undefined && !this.tap2 && !this.ev.fail) { const t = this.timeOf(at), e = t - this.Ts, p = this.S.step, ms = Math.round(e * 1000), a = Math.abs(ms); if (e < -0.4) return; this.tap2 = { t, ms, grade: a <= p.good ? 2 : a <= p.fair ? 1 : 0, at: this.t, now: this.stamp, px: this.st.project(p.at) }; if (!this.tap2.grade) this.failStep(); this.emit('tap', this.tap2); return; }
      if (this.ev.aim === undefined && !this.tap) { const t = this.timeOf(at), e = t - this.Tt; if (e < -0.6) return; const c = this.S.catch, ms = Math.round(e * 1000), a = Math.abs(ms); if (ms > 600) return; if (this.ev.fail) { this.tap = { t, ms, grade: 0, at: this.t, now: this.stamp, px: [0, 0] }; this.emit('late0'); return; } this.tap = { t, ms, grade: a <= c.good ? 2 : a <= c.fair ? 1 : 0 }; this.tap.at = this.t; this.tap.now = this.stamp; this.tap.px = this.st.project(this.ball); this.eye0 = this.eye.slice(); this.emit('tap', this.tap); }
      this.drag = { x, y, x0: x, y0: y, at0: at, q: [[x, y, at]], ok: this.canAim() };
    }
    failStep() { this.ev.fail = 'step'; this.ev.failAt = this.t; this.ev.got = this.t; this.emit('late'); }
    canAim() { return this.S.throw && this.ev.aim !== undefined && this.ev.rel === undefined && !this.ev.fail; }
    move(x, y, at) { const d = this.drag; if (!d) return; if (!d.ok && this.canAim()) { d.ok = true; d.x0 = d.x; d.y0 = d.y; d.at0 = at; d.q = []; } d.x = x; d.y = y; d.q.push([x, y, at]); while (d.q.length > 2 && at - d.q[0][2] > 90) d.q.shift(); const L = Math.hypot(x - d.x0, y - d.y0); if (d.ok && L > this.st.h * 0.24) this.release(at); }
    up(at) { const d = this.drag; if (!d) return; if (d.ok && Math.hypot(d.x - d.x0, d.y - d.y0) > 28) this.release(at); else this.drag = null; }
    speedOf(d) { const a = d.q[0], b = d.q[d.q.length - 1]; if (!a || b[2] - a[2] < 8) return 0; return Math.hypot(b[0] - a[0], b[1] - a[1]) / (b[2] - a[2]) * 1000 / this.st.h; }
    release(at) {
      const d = this.drag, S = this.S, T = S.throw; this.drag = null; if (!this.canAim()) return; const P = this.st.project(this.goal()), B = this.st.project(this.ball), far = Math.hypot(P[0] - d.x0, P[1] - d.y0) > 70, o = far ? [d.x0, d.y0] : B, a = Math.atan2(d.y - d.y0, d.x - d.x0), g = Math.atan2(P[1] - o[1], P[0] - o[0]); let e = (a - g) * 180 / Math.PI; e = ((e + 540) % 360) - 180;
      const used = Math.max(0, this.t - this.ev.aim), pw = this.speedOf(d), lim = this.limit, dir = Math.abs(e) <= T.good ? 2 : Math.abs(e) <= T.fair ? 1 : 0, power = !T.power ? 0 : pw < T.power[0] ? -1 : pw > T.power[1] ? 1 : 0, late = used > lim;
      this.sw = { deg: Math.round(e), dir, pw, power, used, late, line: [d.x0, d.y0, d.x, d.y] }; this.good = dir > 0 && !power && !late; this.ev.rel = this.t; this.from = this.ball.slice(); this.fly = T.fly * (power < 0 ? (T.kind === 'arm' ? 1.5 : 1.35) : 1);
      // 球が向かう先：向きのずれを、的の横のずれに直す。捕れる幅の中なら受け手が合わせる
      const r = this.st.dirWorld([1, 0, 0]), k = Math.abs(e) <= T.fair ? T.swing * Math.abs(e) / T.fair : T.swing + 0.45 + Math.min(4, (Math.abs(e) - T.fair) * (T.kind === 'arm' ? 0.16 : 0.055)), off = k * Math.sign(e), mt = this.meet(), f = nrm([mt[0] - this.from[0], 0, mt[2] - this.from[2]]); let to = add(mt, [r[0], 0, r[2]], off); this.mt = mt; this.off = [r[0] * off, r[2] * off];
      if (power < 0 && T.kind !== 'arm') { to = add(to, f, -1.15); to[1] = 0.06; } if (power > 0) { to[1] += 0.95; } this.to = to; this.dirF = f; this.emit('swipe', this.sw);
    }
    get limit() { const T = this.S.throw; return T.limit * (this.tap && this.tap.grade === 1 ? 0.85 : 1) * (this.tap2 && this.tap2.grade === 1 ? 0.9 : 1); }
    goal() { // いま的になっている所
      const T = this.S.throw, a = this.rc; if (!T.lead || !a) return T.at; return this.leadAt(a.x, a.z);
    }
    leadAt(x, z) { const L = this.S.throw.lead, a = this.rc, c = Math.cos(a.yaw), s = Math.sin(a.yaw); return [x - c * L[0] + s * L[2], L[1], z + s * L[0] + c * L[2]]; }
    // 球が届く時に、受け手の手がある所
    meet() { const T = this.S.throw, a = this.rc; if (!T.lead) return T.at; const f = a.from, q = clamp((this.t + this.fly - a.t0) / a.dur, 0, 1); return f ? this.leadAt(lerp(f[0], f[2], q), lerp(f[1], f[3], q)) : this.goal(); }

    // ---------- 毎コマ ----------
    frame(now, dt) { this.stamp = now; this.st.raise(Math.min(dt, STEP)); const k = Math.min(dt, STEP); if (this.state === 'idle') { this.idle = (this.idle || 0) + k; this.update(k); } else { this.t += k * this.slow; this.update(k); } }
    update(dt) {
      const S = this.S, st = this.st, ev = this.ev, C = S.catch, T = S.throw, t = this.t, caught = this.tap && this.tap.grade > 0;
      // 進み具合
      if (this.state === 'play') {
        if (!this.pre && t > -0.5) { this.pre = 1; } if (!this.hitDone && t >= 0) { this.hitDone = 1; this.emit('bat'); }
        if (ev.catch === undefined && !ev.fail && t >= this.Tc) { if (caught) { ev.catch = this.Tc; this.emit('catch', this.tap); this.shake = 1; if (C.kind === 'dive') st.burst(add(this.C, [0.3, 0, -0.2]), 34, [-0.9, 0, -0.4], S.ground === 'turf' ? '#27342b' : st.look.dirt, 1.2); if (C.kind === 'scoop') st.burst(this.C, 12, [0, 0, 1], C.dust ? st.look.dirt : st.look.grass[0], 0.7); } else if (t >= this.Tt + C.fair / 1000 + 0.02 || this.tap) { ev.fail = 'catch'; ev.failAt = t; this.emit('miss'); if (this.tap && C.kind === 'dive') st.burst(add(this.C, [0.4, 0, -0.2]), 26, [-0.9, 0, -0.4], '#27342b', 1.1); } }
        if (S.step && ev.catch !== undefined && !ev.fail) {
          if (!this.stepCue && t > ev.catch + 0.12) { this.stepCue = 1; this.emit('stepCue'); }
          if (ev.step === undefined && this.tap2 && this.tap2.grade && t >= Math.max(this.Ts, this.tap2.at)) { ev.step = t; this.emit('step', this.tap2); st.burst([S.step.at[0], 0, S.step.at[2]], 12, [0.4, 0, 0.2], st.look.dirt, 0.7); }
          if (!this.tap2 && t > this.Ts + S.step.fair / 1000 + 0.03) this.failStep();
        }
        const T0 = S.step ? ev.step : ev.catch, H0 = S.step ? S.step.hold : C.hold;
        if (T0 !== undefined && ev.aim === undefined && !ev.fail && t >= T0 + H0) { if (T) { ev.aim = T0 + H0; this.emit('aim'); } else { this.good = true; ev.got = ev.catch; } }
        if (ev.aim !== undefined && ev.rel === undefined && !ev.fail && t > ev.aim + this.limit + 0.45) { ev.fail = 'time'; ev.failAt = t; ev.got = t; this.emit('late'); }
        if (ev.rel !== undefined && ev.got === undefined && t >= ev.rel + this.fly) { ev.got = ev.rel + this.fly; this.emit(this.good ? 'got' : 'wide', this.sw); if (this.good && S.relay) { ev.rel2 = ev.got + S.relay.wait; ev.relay = ev.rel2 + S.relay.fly; } }
        if (ev.relay !== undefined && !this.rd && t >= ev.relay) { this.rd = 1; this.emit('relay'); }
        const end = ev.fail === 'catch' ? ev.failAt + 1.7 : ev.fail === 'step' ? ev.failAt + 1.2 : ev.fail === 'time' ? ev.failAt + 0.9 : ev.relay !== undefined ? ev.relay + 1.5 : ev.got !== undefined ? ev.got + (this.good ? 2.0 : 1.7) : 1e9; if (!this.over && t > end) { this.over = true; this.finish(); }
      }
      // 手を出してから捕るまでは、少しゆっくり見せる（判定は、その前に終わっている）
      this.slow = this.state === 'play' && this.tap && ev.fail === undefined && t < this.Tc + 0.12 ? (C.slow || 0.45) : 1; this.shake = Math.max(0, this.shake - dt * 2.6);
      this.actorsStep(t, dt); this.ballStep(t); this.camStep(t, dt); this.armStep(t, dt); this.draw(dt);
    }
    finish() { const S = this.S, s = this.sw, r = { grade: this.ev.fail === 'catch' ? 0 : this.good ? 2 : 1, tap: this.tap, tap2: this.tap2, sw: s, limit: this.limit, say: '' }; r.say = r.grade === 2 ? S.say.ok : r.grade === 0 ? S.say.far : this.ev.fail === 'step' ? S.say.step : !s || s.late ? S.say.late : !s.dir ? S.say.near : s.power < 0 ? S.say.weak : s.power > 0 ? S.say.strong : S.say.near; this.res = r; this.state = 'end'; this.emit('end', r); this.state = 'end'; }

    actorsStep(t, dt) {
      const S = this.S, T = S.throw, ev = this.ev; for (const a of this.actors) a.step(t, dt, this);
      if (!T) return; const rc = this.actors.find(a => a.d.id === T.target.id), hd = T.target.hand;
      if (rc) {
        const live = ev.aim !== undefined || ['receive', 'reachrun', 'stretch', 'tag'].includes(rc.pose); if (ev.rel !== undefined && (this.good || (this.sw && this.sw.dir))) { const k = sm((t - ev.rel) / (this.fly * 0.9)); rc.shift = [this.off[0] * 0.72 * k, this.off[1] * 0.72 * k]; }
        this.rk = clamp((this.rk || 0) + (live && ev.got === undefined ? dt * 5 : 0), 0, 1); if (!live) this.rk = 0;
        if (ev.got === undefined || t < ev.got + 0.10 || (this.good && !S.relay)) { this.rc = rc; const g0 = this.goal(), w = ev.rel === undefined ? 0 : sm((t - ev.rel) / this.fly), to = ev.rel === undefined ? g0 : mix(g0, this.good ? this.to : mix(this.mt, this.to, 0.45), w); if (live) rc.reach(hd, to, this.rk, true); }
      }
      if (S.relay && this.good && ev.rel2 !== undefined) { const b = this.actors.find(a => a.d.id === S.relay.to); this.rb = b; const k = sm((t - ev.rel2 - S.relay.fly * 0.35) / 0.3); if (t < ev.relay + 1.2) b.reach('L', S.relay.at, k, true); }
    }

    ballStep(t) {
      const S = this.S, B = S.ball, ev = this.ev, T = S.throw; let p, on = true, held = null;
      if (this.state === 'idle' || t < -0.5) { on = false; p = [0, 1.7, -17.2]; } else if (t < 0) { const u = (t + 0.5) / 0.5; p = [lerp(-0.45, 0, u), lerp(1.75, 0.95, u) + 0.25 * u * (1 - u), lerp(-16.9, -0.35, u)]; }
      else if (ev.catch === undefined || t < ev.catch) p = t <= this.Tc ? ballAt(B, t) : ballPast(B, t); else if (ev.rel === undefined) { held = 'me'; p = this.ball || this.C; } else if (ev.got === undefined) p = this.flyAt((t - ev.rel) / this.fly);
      else if (this.good) { if (S.relay && t >= ev.rel2) { if (t < ev.relay) { const u = (t - ev.rel2) / S.relay.fly, a = this.rf || (this.rf = this.rc.handAt('R')), b = S.relay.at; p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + 4 * 1.1 * u * (1 - u), lerp(a[2], b[2], u)]; } else p = this.rb.handAt('L'); } else { p = this.rc.handAt(T.target.hand); if (S.relay && t < ev.got + 0.08) p = mix(this.to, p, (t - ev.got) / 0.08); } }
      else { const u = t - ev.got, s = this.fly ? Math.hypot(this.to[0] - this.from[0], this.to[2] - this.from[2]) / this.fly * 0.62 : 0, d = nrm([this.to[0] - this.from[0], 0, this.to[2] - this.from[2]]); if (this.ev.fail === 'time') { held = 'me'; p = this.ball; } else { const g = this.to[1], tt = Math.sqrt(2 * g / 9.8), y = u < tt ? g - 4.9 * u * u : Math.max(0.037, 0.35 * Math.abs(Math.sin((u - tt) * 5)) * Math.exp(-(u - tt) * 2.4)); p = [this.to[0] + d[0] * s * (1 - Math.exp(-u * 1.1)) / 1.1, Math.max(0.037, y), this.to[2] + d[2] * s * (1 - Math.exp(-u * 1.1)) / 1.1]; } }
      this.ball = p; this.ballOn = on; this.held = held;
    }
    flyAt(u) { const T = this.S.throw, s = this.sw, a = this.from, b = this.to; u = clamp(u, 0, 1); let h = T.arc; if (T.kind === 'arm') { h = s.power < 0 ? T.weakArc : T.arc; if (s.power < 0) { const c = 0.62; if (u > c) { const w = (u - c) / (1 - c), m = mix(a, b, 0.72); m[1] = 0.04; const e = mix(m, b, w); return [e[0], 0.04 + 4 * 0.9 * w * (1 - w) + b[1] * 0.35 * w, e[2]]; } const w = u / c, m = mix(a, b, 0.72), e = mix(a, m, w); return [e[0], lerp(a[1], 0.04, w) + 4 * h * w * (1 - w), e[2]]; } } const e = mix(a, b, u); e[1] += 4 * h * 0.5 * u * (1 - u) * (T.kind === 'arm' ? 1.0 : 1.6); return e; }

    // ---------- 目の位置と向き ----------
    camStep(t, dt) {
      const S = this.S, C = S.catch, T = S.throw, ev = this.ev, caught = this.tap && this.tap.grade > 0; let e, look, roll = 0, fov = FOV, k = 13;
      const run = track(S.run, t), v = this.eye ? Math.hypot(run[0] - (this.lr || run)[0], run[2] - (this.lr || run)[2]) / Math.max(dt, 1e-3) : 0; this.lr = run; this.vs = (this.vs || 0) + (Math.min(v, 9) - (this.vs || 0)) * Math.min(1, dt * 10); this.step += dt * (1.2 + this.vs * 0.24) * (this.vs > 0.8 ? 1 : 0); const a = clamp(this.vs / 7, 0, 1), bob = [Math.sin(this.step * Math.PI * 2 * 0.5) * 0.018 * a, Math.abs(Math.sin(this.step * Math.PI)) * 0.040 * a];
      if (this.state === 'idle' || t < this.Tt - 0.0 && !this.tap) { e = [run[0], run[1] + bob[1], run[2]]; const b = t < 0 ? [0, 1.1, -1] : this.ball, near = clamp((t - this.Tt + 0.75) / 0.75, 0, 1); look = mix(b, C.see, near * near * 0.42); k = t < 0 ? 5 : 15; }
      else if (this.tap && (caught || C.kind !== 'none')) {
        const u = clamp((t - this.tap.at) / Math.max(0.12, this.Tc - this.tap.at), 0, 1), h = clamp((t - this.Tc) / (S.step ? S.step.after : C.hold * 0.62), 0, 1), w = C.kind === 'dive' ? out3(u * 0.9) / out3(0.9) : sm(u); e = mix(this.eye0 || run, C.eye, w); if (C.kind === 'dive') e[1] = lerp((this.eye0 || run)[1], C.eye[1], u * u) + 0.10 * Math.sin(u * Math.PI); e = mix(e, C.rest, C.kind === 'scoop' ? sm(clamp((t - this.Tc) / (S.step ? S.step.after : C.hold), 0, 1)) : out3(h)); if (C.rise && t > this.Tc) e[1] = lerp(e[1], C.rise, sm((t - this.Tc - C.hold * 0.42) / (C.hold * 0.45)) * (1 - sm((t - (ev.rel !== undefined ? ev.rel : (ev.aim || 1e9) + 0.25)) / 0.5))); roll = C.roll * sm(u) * (1 - 0.45 * sm(h)); look = mix(mix(this.ball, C.see, 0.3), C.see, sm((u - 0.22) / 0.72)); k = t < this.Tc ? 30 : 9; if (C.after && t > this.Tc + 0.05) look = mix(C.see, C.after, sm((t - this.Tc) / (C.hold * 0.4)));
        if (S.step && t > this.Tc + 0.10) { look = mix(C.see, S.step.at, sm((t - this.Tc - 0.10) / 0.34)); k = 9; }
      } else { e = [run[0], run[1] + bob[1], run[2]]; look = this.ball; k = 12; }
      if (ev.fail === 'catch') { look = [this.ball[0], Math.max(0.2, this.ball[1]), this.ball[2]]; k = 6; roll *= 0.5; fov = 60; }
      const T1 = S.step ? ev.step : ev.catch, H1 = S.step ? S.step.hold : C.hold;
      if (T1 !== undefined && T && t > T1 + H1 * (C.kind === 'dive' ? 0.44 : 0.18)) { // 投げる先へ向く
        const g = ev.rel !== undefined ? this.mt : this.goal(), tn = Math.tan(T.fov * Math.PI / 360), asp = this.st.cam.aspect, dx = Math.atan((T.frame[0] + this.jx) * tn * asp), dy = Math.atan(T.frame[1] * tn), r = T.roll, ox = dx * Math.cos(r) - dy * Math.sin(r), oy = dx * Math.sin(r) + dy * Math.cos(r), d = sub(g, e), L = Math.hypot(d[0], d[2]), yaw = Math.atan2(d[0], d[2]) + ox, pit = Math.atan2(d[1], L) - oy, w = sm((t - T1 - H1 * 0.4) / (H1 * 0.6)); look = add(e, [Math.sin(yaw) * Math.cos(pit) * 5, Math.sin(pit) * 5, Math.cos(yaw) * Math.cos(pit) * 5]); k = 11; roll = lerp(roll, T.roll, w); fov = lerp(FOV, T.fov, w);
        const sway = Math.sin(t * 2.3) * 0.012; e = [e[0], e[1] + sway * (C.kind === 'dive' ? 0.3 : 1), e[2]];
        if (T.kind === 'arm') { const f = nrm([d[0], 0, d[2]]), q = ev.rel === undefined ? 0 : sm((t - ev.rel) / 0.3), s2 = ev.rel === undefined ? sm((t - T1 - H1 * 0.5) / 0.7) : 1; e = add(e, f, 0.5 * s2 + 0.9 * q); e[1] += 0.05 * Math.sin(s2 * Math.PI) - 0.05 * q; }
        if (ev.rel !== undefined) { const u = clamp((t - ev.rel) / this.fly, 0, 1), b = ev.got === undefined ? mix(this.ball, g, 0.35 + 0.5 * u) : [g[0], 0.9, g[2]]; look = b; k = 7; if (T.kind === 'arm') { fov = lerp(T.fov, T.zoom || 9.5, sm((t - ev.rel) / (this.fly * 0.9))); k = 9; } else { fov = lerp(T.fov, T.fov * 0.72, sm(u)); roll = T.roll * (1 - 0.5 * sm(u)); }
          if (!this.good && ev.got !== undefined && T.kind !== 'arm') look = mix(look, [this.ball[0], 0.5, this.ball[2]], 0.6); if (!this.good && T.kind === 'arm' && ev.got === undefined) look = mix(this.ball, g, 0.55); }
        if (S.relay && this.good && ev.got !== undefined) { const w2 = sm((t - ev.got) / 0.35), R = S.relay, s = [this.rc.X, 1.15, this.rc.Z]; look = mix(this.mt, s, w2); fov = lerp(T.fov * 0.72, 56, w2); k = 9; if (t > ev.rel2) { const u = clamp((t - ev.rel2) / R.fly, 0, 1); look = mix(mix(s, this.ball, 0.7), R.at, sm(u)); fov = lerp(56, R.fov, sm(u * 1.1)); k = 9; } }
      }
      if (!this.look || dt === 0) { this.look = nrm(sub(look, e)); this.fov = fov; this.roll = roll; } else { const f = 1 - Math.exp(-dt * k), d = nrm(sub(look, e)); this.look = nrm(mix(this.look, d, f)); this.fov += (fov - this.fov) * (1 - Math.exp(-dt * 11)); this.roll += (roll - this.roll) * (1 - Math.exp(-dt * 13)); }
      this.eye = e; const q = this.shake * this.shake * (this.calm ? 0.2 : 1) * (C.kind === 'dive' ? 1 : 0.4), n = t * 47; const eye = [e[0] + Math.sin(n) * 0.012 * q, e[1] + Math.sin(n * 1.3 + 1) * 0.016 * q, e[2] + Math.sin(n * 0.9 + 2) * 0.012 * q]; this.st.setCam(eye, add(eye, this.look), (this.roll + (this.calm ? 0 : bob[0] * 0.35)) * (this.calm ? 0.4 : 1), this.fov);
    }

    // ---------- 手元。位置と向きは、目から見た座標（右・上・手前）で決める ----------
    armStep(t, dt) {
      const S = this.S, C = S.catch, T = S.throw, ev = this.ev, st = this.st, a = clamp((this.vs || 0) / 7, 0, 1), w = Math.sin(this.step * Math.PI), toCam = p => { const c = st.cam, v = new st.T.Vector3(...p).applyMatrix4(c.matrixWorldInverse); return [v.x, v.y, v.z]; };
      // 構え：グラブは左下、右手は右下。走るあいだは交互に振る
      let G = { p: [-0.135 - 0.03 * a, -0.46 + 0.05 * w * a, -0.60 - 0.07 * w * a], n: [0.18, 0.30, -0.94], f: [0.16, 0.92, 0.36] }, R = { p: [0.20, -0.48 - 0.06 * w * a, -0.50 + 0.10 * w * a], n: [-0.55, -0.15, -0.8], f: [-0.2, 0.86, -0.47], g: 'open' }, k = 16;
      if (this.state === 'idle' || t < 0) { G = { p: [-0.10, -0.47, -0.62], n: [0.12, 0.45, -0.88], f: [0.14, 0.88, 0.45] }; R = { p: [0.19, -0.50, -0.55], n: [-0.4, 0.2, -0.88], f: [-0.2, 0.85, 0.3], g: 'open' }; k = 8; }
      const hit = this.tap && this.tap.grade > 0, u = this.tap ? clamp((t - this.tap.at) / Math.max(0.12, this.Tc - this.tap.at), 0, 1) : 0;
      let snap = 0, B = null;
      if (this.tap && ev.aim === undefined) { // 捕りに行く。ポケットの真ん中が、球の来る所に重なるように手首を決める
        const inc = nrm(sub(ballAt(S.ball, this.Tc - 0.06), this.C)), dn = this.dirCam(inc), cc = this.C.slice(); if (!hit) { const bd = nrm([C.rest[0] - C.eye[0] || -1, 0, C.rest[2] - C.eye[2]]), m = this.tap.ms < 0 ? 0.34 : -0.42; cc[0] += bd[0] * m; cc[2] += bd[2] * m; cc[1] += C.kind === 'backhand' ? 0.10 : 0.02; }
        let f = C.kind === 'dive' ? this.dirCam(nrm([-0.86, 0.10, 0.12])) : C.kind === 'scoop' ? this.dirCam(nrm(add([0, -0.93, 0], inc, 0.25))) : this.dirCam(nrm([-0.62, -0.42, 0.10]));
        let n = nrm(mix(dn, [0, 0, -1], 0.10)); if ((ev.catch !== undefined || ev.fail === 'catch') && this.nc) { n = this.nc; f = this.fc; } else { this.nc = n; this.fc = f; } const P = this.inView(toCam(cc), u); let q = this.wrist(P, n, f); const hold = ev.catch !== undefined || ev.fail === 'catch'; if (hold && this.qc) q = this.qc; else this.qc = q; const e = C.kind === 'dive' ? out3(u) : sm(u * 1.05); B = { p: mix(this.g0 || G.p, q, e), n: nrm(mix(this.gn || G.n, n, e)), f: nrm(mix(this.gf || G.f, f, e)) }; snap = 1;
        if (C.kind === 'dive') R = { p: [0.20, lerp(-0.62, -0.37, u * u), -0.42], n: [0.1, -0.9, -0.4], f: [-0.2, 0.3, -0.93], g: 'open' }; if (C.kind === 'scoop') R = { p: [Math.max(q[0] + 0.13, 0.17), q[1] + 0.10, q[2] + 0.04], n: [-0.75, -0.35, -0.55], f: [-0.25, -0.2, -0.95], g: 'open' };
        if (ev.catch !== undefined) { const h = sm((t - ev.catch - C.hold * 0.22) / (C.hold * 0.6)), A = this.aimPose(t, 0); B = { p: mix(q, A.G.p, h), n: nrm(mix(n, A.G.n, h)), f: nrm(mix(f, A.G.f, h)) }; if (h > 0) R = { p: mix(R.p, A.R.p, h), n: nrm(mix(R.n, A.R.n, h)), f: nrm(mix(R.f, A.R.f, h)), g: h > 0.6 ? A.R.g : R.g }; }
        if (ev.fail === 'catch') { const h = sm((t - ev.failAt) / 0.7); B = { p: mix(B.p, [-0.12, -0.44, -0.62], h), n: nrm(mix(B.n, [0.2, 0.5, -0.8], h)), f: nrm(mix(B.f, [0.2, 0.9, -0.3], h)) }; }
      } else if (ev.aim !== undefined) { const A = this.aimPose(t, 1); B = A.G; R = A.R; snap = 0; k = 20; }
      if (B) G = B; const A = this.arms || (this.arms = { G: { p: G.p.slice(), n: G.n.slice(), f: G.f.slice() }, R: { p: R.p.slice(), n: R.n.slice(), f: R.f.slice() } }), q = dt === 0 ? 1 : 1 - Math.exp(-dt * k), gq = snap ? 1 : q; A.G.p = mix(A.G.p, G.p, gq); A.G.n = nrm(mix(A.G.n, G.n, gq)); A.G.f = nrm(mix(A.G.f, G.f, gq)); A.R.p = mix(A.R.p, R.p, q); A.R.n = nrm(mix(A.R.n, R.n, q)); A.R.f = nrm(mix(A.R.f, R.f, q)); if (!this.tap) { this.g0 = A.G.p.slice(); this.gn = A.G.n.slice(); this.gf = A.G.f.slice(); }
      const zs = Math.tan(st.cam.fov * Math.PI / 360) / Math.tan(FOV * Math.PI / 360), mw = new st.T.Matrix4().makeScale(zs, zs, 1).premultiply(st.cam.matrixWorld), m = this.m4 || (this.m4 = new st.T.Matrix4()); this.near = mw; st.basis(A.G.p, A.G.n, A.G.f, m); this.gm = m.clone(); st.glove.matrix.multiplyMatrices(mw, m); const m2 = st.basis(A.R.p, A.R.n, A.R.f, new st.T.Matrix4()); st.hand.matrix.multiplyMatrices(mw, m2); st.hand.geometry = st.handG[R.g]; this.hm = m2;
      st.limb(st.armL, [-0.21, -0.30, 0.08], add(A.G.p, A.G.f.map(v => -v), 0.012), [-0.55, -0.75, 0.2], mw); st.limb(st.armR, [0.21, -0.30, 0.08], add(A.R.p, A.R.f.map(v => -v), 0.010), [0.6, -0.7, 0.2], mw);
      // 塁を踏む足
      if (S.step && ev.catch !== undefined && t > this.Ts - 0.30 && t < this.Ts + 0.5 && !(ev.fail === 'step' && t > ev.failAt + 0.35)) { const p = S.step.at, E = this.eye, dir = nrm([p[0] - E[0], 0, p[2] - E[2]]), u = clamp((t - this.Ts + 0.30) / 0.30, 0, 1), out = ev.step !== undefined ? 0 : clamp((t - this.Ts) / 0.3, 0, 1), a0 = [E[0] - dir[0] * 0.10, 0.12, E[2] - dir[2] * 0.10], a1 = [p[0] - dir[0] * 0.10, p[1] + 0.088, p[2] - dir[2] * 0.10], A = mix(a0, a1, sm(u)); A[1] += 0.16 * Math.sin(sm(u) * Math.PI); if (out) A[0] += 0.22 * out; const lift = ev.step !== undefined ? sm((t - ev.step - 0.12) / 0.3) : 0; st.step([E[0] + dir[2] * -0.10, Math.min(0.80, E[1] - 0.60), E[2] + dir[0] * 0.10], add(A, [0, 0.0, 0], 1), dir); if (lift > 0.98) st.showLeg(false); } else st.showLeg(false);
      // 手に持った球
      if (this.held === 'me') { const inG = this.pocket(), inH = this.inHand(), h = T && T.kind === 'arm' ? sm((t - (ev.catch + C.hold * 0.55)) / 0.18) : 0; this.ball = mix(inG, inH, h); }
    }
    // 手を出し始めは、球の来る所がまだ視界の外にある。グラブが画面から消えないよう、視界の端で待ってから本当の場所へ重ねる
    inView(P, u) { const d = -P[2], z = clamp(d, 0.62, 0.80), k = d > 0.15 ? P[0] / d : Math.sign(P[0]) * 9, y = d > 0.15 ? P[1] / d : -0.4, Q = [clamp(k, -0.26, 0.26) * z, clamp(y, -0.44, 0.3) * z, -z]; return mix(Q, P, sm((u - 0.35) / 0.55)); }
    dirCam(d) { const q = this.iq || (this.iq = new this.st.T.Quaternion()), v = new this.st.T.Vector3(...d); q.copy(this.st.cam.quaternion).invert(); v.applyQuaternion(q); return [v.x, v.y, v.z]; }
    // ポケットの真ん中が P に来る手首の場所
    wrist(P, n, f) { const m = this.st.basis([0, 0, 0], n, f, new this.st.T.Matrix4()), v = new this.st.T.Vector3(...POCKET).applyMatrix4(m); return [P[0] - v.x, P[1] - v.y, P[2] - v.z]; }
    pocket() { const v = new this.st.T.Vector3(...POCKET).applyMatrix4(this.gm).applyMatrix4(this.near); return [v.x, v.y, v.z]; }
    inHand() { const v = new this.st.T.Vector3(-0.002, 0.101, -0.051).applyMatrix4(this.hm).applyMatrix4(this.near); return [v.x, v.y, v.z]; }
    aimPose(t, on) {
      const S = this.S, T = S.throw, ev = this.ev, r = ev.rel === undefined ? -1 : t - ev.rel; if (!T) return { G: { p: [0, -0.25, -0.55], n: [0, 0.3, 0.95], f: [0.2, 0.95, 0] }, R: { p: [0.2, -0.5, -0.5], n: [0, 0, -1], f: [0, 1, 0], g: 'open' } };
      if (T.kind === 'flip') {
        const low = S.catch.kind === 'dive', b = Math.sin(t * 2.6) * 0.006, G0 = low ? { p: [0.035, -0.245 + b, -0.58], n: [-0.06, 0.55, 0.83], f: [0.30, 0.84, -0.44] } : { p: [0.02, -0.36 + b, -0.60], n: [-0.20, 0.55, 0.80], f: [0.10, 0.90, -0.42] }, R = { p: low ? [0.27, -0.40, -0.42] : [0.24, -0.46, -0.50], n: [0, -0.95, -0.3], f: [-0.3, 0.2, -0.93], g: 'open' }; if (r < 0) return { G: G0, R };
        const P = this.dirCam(nrm(sub(this.to, this.from))), dn = 0.62 * sm((r - 0.15) / 0.26), q = r < 0.13 ? sm(r / 0.13) : 1 - 0.55 * sm((r - 0.2) / 0.5), G1 = { p: add(add(G0.p, P, 0.26), [0, 0.03, 0]), n: nrm(add(P, [0, 0.35, 0.1])), f: nrm([P[0] * 0.8 + 0.1, 0.55, -0.7]) }; return { G: { p: add(mix(G0.p, G1.p, q), [-0.1, -1, 0], dn), n: nrm(mix(G0.n, G1.n, q)), f: nrm(mix(G0.f, G1.f, q)) }, R: { ...R, p: add(R.p, [0, -1, 0], dn) } };
      }
      const G = { p: [-0.17, -0.45, -0.60], n: [0.55, 0.25, 0.80], f: [0.30, 0.90, -0.30] }, wind = sm((t - ev.catch - S.catch.hold * 0.75) / 0.35), meet = { p: [0.02, -0.34, -0.46], n: [-0.5, -0.2, -0.85], f: [-0.5, 0.75, -0.3], g: 'ball' }, cock = { p: [0.165, -0.24 + Math.sin(t * 3) * 0.006, -0.60], n: [-0.25, -0.12, -0.96], f: [-0.10, 0.99, 0.10], g: 'ball' }; let R = { p: mix(meet.p, cock.p, wind), n: nrm(mix(meet.n, cock.n, wind)), f: nrm(mix(meet.f, cock.f, wind)), g: 'ball' }, L = { p: mix([-0.05, -0.36, -0.52], G.p, wind), n: G.n, f: G.f };
      if (r >= 0) { const a = [[0, cock.p, cock.f], [0.05, [0.18, -0.02, -0.66], [-0.1, 0.8, -0.6]], [0.12, [0.06, -0.22, -0.72], [-0.3, 0.05, -0.95]], [0.24, [-0.12, -0.50, -0.62], [-0.45, -0.75, -0.45]], [0.6, [-0.10, -0.85, -0.45], [-0.3, -0.8, -0.4]]], i = Math.max(0, a.findIndex((q, j) => j && r < q[0]) - 1), A = r >= 0.6 ? a[4] : a[i], B = r >= 0.6 ? a[4] : a[i + 1], u = r >= 0.6 ? 1 : (r - A[0]) / (B[0] - A[0]); R = { p: mix(A[1], B[1], u), n: nrm([-0.2, -0.4, -0.9]), f: nrm(mix(A[2], B[2], u)), g: 'open' }; L = { p: mix(G.p, [-0.24, -0.85, -0.45], sm(r / 0.45)), n: G.n, f: G.f }; }
      return { G: L, R };
    }

    draw(dt) {
      const S = this.S, T = S.throw, st = this.st, ev = this.ev, t = this.t, list = [], bl = [];
      for (const a of this.actors) { list.push({ pose: a.cur, x: a.X, y: a.y, z: a.Z, yaw: a.yaw, glove: a.d.side === 'd' ? 'L' : null, bat: a.bat, helmet: a.d.side === 'o', mitt: a.d.id === 'c' ? [1.3, 1.15, 1.3] : null }); const c = a.cur, s = Math.sin(a.yaw), k = Math.cos(a.yaw), lay = a.pose === 'slide' ? 1.5 : 1; bl.push([a.X + s * c[2], a.Z + k * c[2], 0.52 * lay, 0.62]); }
      st.drawFigs(list); const free = this.held !== 'me' && this.ballOn, last = S.actors.length; if (this.ballOn && this.ball[1] < 14) bl.push([this.ball[0], this.ball[2], free ? 0.13 + this.ball[1] * 0.05 : 0.1, clamp(0.85 - this.ball[1] * 0.10, 0.25, 0.85)]);
      const E = this.eye; bl.push([E[0], E[2], E[1] < 0.8 ? 0.62 : 0.42, 0.5]); while (bl.length > 20) bl.splice(3, 1); st.shadows(bl);
      // 捕る所の印
      const show = this.state === 'play' && t > 0.12 && t < this.Tc && !ev.fail && !(this.tap && !this.tap.grade); st.mark(this.C[0], this.C[2], 0.24, show ? sm((t - 0.12) / 0.2) * (this.tap ? 1 - sm((t - this.tap.at) / 0.12) : 1) : 0);
      const mp = this.held === 'me' ? 0 : t < this.Tc ? 3.6 : 3.2; const zs = Math.tan(st.cam.fov * Math.PI / 360) / Math.tan(FOV * Math.PI / 360), far = this.held === 'me' ? 0 : clamp((Math.hypot(this.ball[0] - E[0], this.ball[2] - E[2]) - 1) / 7, 0, 1); st.putBall(this.ball, this.ballOn, mp, lerp(zs, 1, far)); const mv = free && t > 0 && (ev.got === undefined || (S.relay && ev.rel2 !== undefined && t > ev.rel2 && t < ev.relay)) && !(this.good && ev.got !== undefined && !S.relay); st.drawTrail(mv, this.ball, st.ballR || 0.04, T && T.kind === 'arm' && ev.rel !== undefined ? 1 : 0.5); if (free) { st.ball.rotation.x += dt * 19; st.ball.rotation.z += dt * 7; }
      st.render(dt * (this.slow || 1));
    }
    // 画面に重ねる印のための値
    cue() {
      const t = this.t, ev = this.ev; if (this.state !== 'play') return null; if (!this.tap && !ev.fail && t > this.Tt - RING && t < this.Tt + this.S.catch.fair / 1000 + 0.03) { const p = this.st.project(this.ball); return { kind: 'ring', x: p[0], y: p[1], k: (this.Tt - t) / RING }; }
      if (this.S.step && ev.catch !== undefined && !this.tap2 && !ev.fail && t > ev.catch + 0.10) { const p = this.st.project(this.S.step.at); if (p[2] > 0) return { kind: 'ring', x: p[0], y: p[1], k: (this.Ts - t) / RING, r: 40 }; return null; }
      if (this.tap2 && this.stamp - this.tap2.now < 700 && ev.aim === undefined) return { kind: 'hit', tap: this.tap2, age: (this.stamp - this.tap2.now) / 1000, x: this.tap2.px[0], y: this.tap2.px[1] };
      if (this.tap && this.stamp - this.tap.now < 900 && ev.aim === undefined && !(this.S.step && ev.catch !== undefined)) return { kind: 'hit', tap: this.tap, age: (this.stamp - this.tap.now) / 1000, x: this.st.project(this.ball)[0], y: this.st.project(this.ball)[1] };
      if (this.canAim()) { const p = this.st.project(this.goal()); return { kind: 'aim', x: p[0], y: p[1], left: clamp(1 - (t - ev.aim) / this.limit, 0, 1), drag: this.drag && this.drag.ok ? this.drag : null, pw: this.drag && this.drag.ok ? this.speedOf(this.drag) : 0 }; } return null;
    }
  }
  const POCKET = [0.012, 0.128, -0.052];
  root.GreatPlayGame = { Game, ballAt, track, FOV };
})(window);
