// STEEL STAGE（試作）：AIの挑戦者の頭の中。人と同じ目安（meter）だけを見て、遅れて気づき、ずれて押す
// ・1/60秒ずつ step() で進む。同じ種なら、何度走らせても同じ走りになる（中継は、この走り直しをそのまま映す）
// ・腕前：sd 押す瞬間のずれ（秒）、mu くせ（遅れ）、lapse 大きく外す割合、rx 気づくまでの遅れ、wise 待つ・休む判断のうまさ
(function (root) {
  'use strict';
  const C = root.SteelCore, DT = 1 / 60, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  // o：{ T, sk, arm, leg, memo, seed, stages, stage, area, goal }　arm・leg：ぶら下がり／足の仕掛けの、ずれの倍率
  function runner(o) {
    const R = C.rng((o.seed || 1) * 7919 + 13), G = () => { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) / Math.SQRT1_2; }, g = C.make({ T: o.T, type: o.type, seed: o.seed, memo: o.memo, stages: o.stages, stage: o.stage }), S = g.S, sk = o.sk; let plan = null, wait = 0, seen = -1, hist = [], t = 0, n = 0, one = o.area !== undefined, sd = sk.sd, started = false; const at = (d, f) => { plan = { d, f }; };
    const rush = () => { const L = g.stage().limit; return L && L - S.t < 10 ? 1.35 : 1; }, err = () => (sk.mu + G() * sd * rush()) * (R() < sk.lapse ? 3 : 1), tune = h => { const a = g.area(), m = (o.memo && o.memo[a.id]) || { n: 0 }; sd = sk.sd * ((h === undefined ? a.hang : h) || g.stage().tower ? o.arm || 1 : o.leg || 1) * (1 - 0.06 * Math.min(5, m.n)); }; let hg; tune();
    // 考える：いまの目安を見て、次の一手を決める
    function think() {
      if (S.ph === 'ready') { const k = S.st * 10 + S.ar; if (seen !== k) { seen = k; tune(); wait = g.stage().limit ? 0.35 + R() * 0.5 * (1.5 - sk.wise) : 0.6 + R() * 0.6; if (g.canChalk() && R() < sk.wise * (g.area().hang ? 0.3 : 0.12)) { g.chalk(); wait += 1.0; } return; }
        const id = g.area().id, s0 = g.area().st; if (id !== 'chain' && id !== 'arms' && s0 !== 'wait') { g.press(); if (s0 !== 'hold' && !['rung', 'door', 'face', 'post', 'rope', 'log', 'wall', 'pillar', 'cling'].includes(id)) at(0.06, () => g.release()); return; } }
      if (S.ph !== 'go' && S.ph !== 'ready') { if (S.held) g.release(); return; }
      const m = g.meter(); if (S.busy > 0) return; const id = g.area().id, hang = m.hg === undefined ? g.area().hang : m.hg; if (m.hg !== hg) { hg = m.hg; tune(hg); } const mo = !!g.area().st; // mo：more.js の仕掛け
      if (hang && g.canChalk() && S.grip < 30 + 25 * sk.wise && R() < 0.05 && (m.t !== 'swing' || S.grip < 30)) { g.chalk(); return; }
      const rest = m.rest > 0.03 && S.core > 32 && R() < 0.5 + sk.wise; if (rest && !S.held && S.grip < 82 && (m.t !== 'calm' || m.A < 0.8)) return; if (rest && S.held && S.grip < 78 && m.t === 'go') { g.release(); return; }
      switch (m.t) {
        case 'keep': if (!S.held) at(Math.max(0, 0.10 + G() * sd + (R() < sk.lapse * 0.5 ? 0.35 : 0)), () => { if (!S.held) g.press(); }); return;
        case 'arms': { const nx = m.list.find(q => !q.past); let go = true; if (nx) { const d = (nx.x - m.v) * 7, V = 3 * (0.7 + 0.3 * S.T.run), v0 = S.b.k === 'run' ? Math.max(0, S.b.v) : 0, tr = D => { let x = 0, v = v0, q = 0; while (x < D && q < 2) { v += (V - v) / 120 * 7; x += v / 120; q += 1 / 120; } return q; }; if (d < 1.55) { const a = tr(Math.max(0, d - 0.3)), b = tr(d + 0.3), w = nx.at + G() * sd * 2.4 + sk.rx * 0.4; let hit = false; for (let k = -1; k < 4; k++) { const h = w + k * nx.P; if (h > a - 0.11 - 0.03 * sk.wise && h < b + 0.11 + 0.03 * sk.wise) hit = true; } go = !hit || d < 0.3; } } if (go !== S.held) at(sk.rx * 0.4 + Math.abs(G()) * 0.02, () => (go ? g.press() : g.release())); return; }
        case 'notes': { if (!m.list.length) return; if (m.up ? !S.held : S.held && id !== 'rope') { if (m.up) { if (id === 'pillar' || id === 'chain' || mo) g.press(); } else g.release(); return; } const q = m.list[0]; if (q.at < 0.45 && q.at > -0.05) at(Math.max(0, q.at + err()), () => { if (m.up) g.release(); else { g.press(); if (id !== 'chain' && m.word !== '長押し') at(0.07, () => { if (S.held) g.release(); }); } }); return; }
        case 'bars': { if (m.need === undefined) { if (!S.held) g.press(); return; } const B = m.list.flatMap(q => [[q.a, 1], [q.b, 0]]).filter(q => q[0] > -0.10 && q[1] !== (S.held ? 1 : 0)).sort((x, y) => x[0] - y[0])[0]; if (B && B[0] < 0.30) { const f = B[1]; at(Math.max(0, B[0] + err()), () => (f ? g.press() : g.release())); } else if (m.need !== S.held && !(B && B[0] < 0.5)) at(sk.rx, () => { if (g.meter().need !== S.held) S.held ? g.release() : g.press(); }); return; }
        case 'charge': if (!S.held) at(0.05 + R() * 0.08 * (1.6 - sk.wise), () => g.press()); else if (m.v > 0) at(Math.max(0, m.c + err() * 0.9 - m.v), () => { if (S.held) g.release(); }); return;
        case 'tilt': { hist.push([t, m.v]); const q0 = hist.find(h => h[0] >= t - sk.rx) || [t, m.v]; while (hist.length && hist[0][0] < t - sk.rx) hist.shift(); const q = hist.length > 3 ? (hist[3][1] - hist[0][1]) / (3 / 60) : 0; let aim = 0; if (m.warn && sk.wise > R() * 0.9) aim = -0.32 * m.warn; const w = q0[1] + q * 0.20 + G() * sd * 1.2 - aim < 0; if (w !== S.held) w ? g.press() : g.release(); return; }
        case 'lift': if (!S.held && m.v < 0.02) g.press(); else if (S.held && m.v > m.line + 0.01 + Math.abs(G()) * sd * 1.6 - (R() < sk.lapse ? 0.15 : 0)) g.release(); return;
        case 'go': if (m.rest > 0.03 && S.held && S.core > 32 && S.grip < 80 && R() < sk.wise * 0.5) g.release(); else if (!S.held && !(S.grip < 30 && R() < 0.5)) g.press(); return;
        case 'swing': { if (S.held) { g.release(); return; } const ok = m.reach >= m.need || (m.top >= m.need && R() < 0.5 * (1 - sk.wise) + 0.1) || (R() > sk.wise && m.reach > m.need - 0.16 && R() < 0.25) || m.k > 5; if (m.at < 0.45 && m.at > -0.02) { if (ok) at(Math.max(0, m.at + err()), () => { g.press(); at(0.07, () => { if (S.held) g.release(); }); }); else wait = 0.4; } return; }
        case 'calm': { const goal = 0.22 + 0.22 * (1 - sk.wise) + R() * 0.1; if (m.A > goal + 0.1 && !S.held && S.grip > 12) g.press(); else if (S.held && m.A < goal) { g.release(); wait = 0.05; } else if (!S.held && Math.abs(m.v) < m.band * 0.9) at(0.05 + Math.abs(G()) * 0.03, () => { g.press(); at(0.06, () => g.release()); }); return; }
        case 'climb': { const lim = 0.35 + 0.3 * sk.wise + (1 - sk.wise) * 0.7, low = S.grip < 18 + 16 * sk.wise; if (S.held && m.hT > lim * (low ? 0.7 : 1)) { g.release(); wait = low ? 0.55 + 0.3 * sk.wise : 0.22; } else if (!S.held) g.press(); return; }
        default: if (S.held && id !== 'chain' && id !== 'wall') { if (!mo || S.ph === 'go') g.release(); } else if (id === 'wall' && S.A.ph === 'set' && !S.held) at(0.25 + R() * 0.5, () => g.press()); // 反り返る壁は、落ちても走り直す
      }
    }
    return {
      g, S, get n() { return n; }, get t() { return t; },
      // 1/60秒進める。起きたことの一覧を返す。終わっていれば null
      step() {
        if (S.ph === 'out') return null; n++; t += DT; let dt = DT; if (!started) { started = true; if (one) g.warp(o.area); else g.go(); wait = 0.25 + R() * 0.4; } else if (S.ph === 'intro') { g.go(); wait = 0.3 + R() * 0.4; }
        if (S.ph === 'clear') { g.next(); plan = null; return g.take(); }
        if (plan) { if (plan.d <= dt) { const d = Math.max(0, plan.d), f = plan.f; g.advance(d); plan = null; f(); dt -= d; } else plan.d -= dt; } if (dt > 0) g.advance(dt);
        const E = g.take(); for (const e of E) if (e.k === 'area') { plan = null; if (S.held) g.release(); } if (wait > 0) { wait -= DT; return E; } if (!plan) think(); return E.length ? E.concat(g.take()) : g.take();
      }
    };
  }
  root.SteelBot = { runner, DT, clamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SteelBot;
})(typeof window !== 'undefined' ? window : globalThis);
