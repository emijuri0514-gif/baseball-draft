// STEEL STAGE（試作）：音。すべてその場で作る（音のファイルは読まない）。最初は消音
(function (root) {
  'use strict';
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  let X = null, out, bus, mus, nz, on = false, loopT = 0, beat = 0, hbT = 0, crT = 0, crowd, crG, wind, wiG, mode = null, st = {};
  function init() {
    const A = root.AudioContext || root.webkitAudioContext; if (!A) return false; X = new A(); out = X.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 8; out.attack.value = 0.001; const m = X.createGain(); m.gain.value = 0.85; out.connect(m); m.connect(X.destination); bus = X.createGain(); bus.connect(out); mus = X.createGain(); mus.gain.value = 0.62; mus.connect(out);
    nz = X.createBuffer(1, X.sampleRate * 2, X.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 歓声（ざわめき）と風：ずっと鳴らし、大きさだけ変える
    const bed = (f, q, ty) => { const s = X.createBufferSource(), b = X.createBiquadFilter(), g = X.createGain(); s.buffer = nz; s.loop = true; b.type = ty; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(); return [b, g]; }; [crowd, crG] = bed(900, 0.5, 'bandpass'); [wind, wiG] = bed(240, 0.8, 'lowpass'); return true;
  }
  const t0 = () => X.currentTime + 0.005;
  function env(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(f, v, d, o = {}) { const t = (o.t || t0()), s = X.createOscillator(), g = X.createGain(); s.type = o.w || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.dt || d)); env(g, t, o.a || 0.004, v, d); let n = s; if (o.lp) { const b = X.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = o.lp; s.connect(b); n = b; } n.connect(g); g.connect(o.bus || bus); s.start(t); s.stop(t + d + 0.1); }
  function noise(v, d, f, o = {}) { const t = (o.t || t0()), s = X.createBufferSource(), b = X.createBiquadFilter(), g = X.createGain(); s.buffer = nz; b.type = o.ty || 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = o.q || 1; env(g, t, o.a || 0.003, v, d); s.connect(b); b.connect(g); g.connect(o.bus || bus); s.start(t, Math.random()); s.stop(t + d + 0.1); }
  // 金属の音：ずれた倍音を重ねる
  const metal = (f, v, d, t) => [1, 2.76, 5.4, 8.93].forEach((k, i) => tone(f * k, v / (1 + i * 1.4), d / (1 + i * 0.7), { t, a: 0.002 }));
  const SFX = {
    horn() { [0, 0.6, 1.2].forEach(k => tone(440, 0.16, 0.16, { w: 'square', lp: 1800, t: t0() + k })); tone(880, 0.2, 0.75, { w: 'square', lp: 2600, t: t0() + 1.8 }); },
    tick(n) { tone(n <= 3 ? 1320 : 990, 0.42, 0.07, { w: 'square', lp: 3200 }); }, step(k = 1) { noise(0.16 * k, 0.07, 260, { ty: 'lowpass' }); tone(95, 0.16 * k, 0.08, { to: 60 }); },
    takeoff() { noise(1.6, 0.14, 420, { q: 0.7 }); tone(150, 1.3, 0.18, { to: 60 }); noise(0.34, 0.25, 1200, { to: 300, a: 0.03 }); }, land() { tone(115, 1.0, 0.22, { to: 45 }); noise(0.9, 0.12, 300, { ty: 'lowpass' }); },
    best() { metal(1180, 0.24, 0.45); }, good() { tone(620, 0.16, 0.07, { w: 'triangle' }); noise(0.5, 0.05, 1800); }, miss() { noise(0.9, 0.18, 500, { to: 160 }); tone(150, 0.55, 0.2, { w: 'sawtooth', to: 80, lp: 500 }); },
    clang(q) { metal(q === 2 ? 620 : 470, q ? 0.30 : 0.36, q === 2 ? 0.8 : 0.45); noise(0.20, 0.05, 3200); if (!q) metal(333, 0.10, 0.5, t0() + 0.07); }, grab() { noise(2.6, 0.07, 1500, { q: 0.7 }); noise(2.2, 0.13, 380, { q: 0.7 }); tone(190, 0.5, 0.09, { to: 95 }); }, creak(k = 1) { const f = 300 + Math.random() * 320; tone(f, 0.055 * k, 0.28 + Math.random() * 0.3, { w: 'sawtooth', to: f * (0.72 + Math.random() * 0.5), a: 0.06, lp: 1500 }); }, skin() { noise(0.22, 0.16, 2600, { q: 3, to: 1500, a: 0.03 }); },
    arm() { noise(1.2, 0.2, 260, { ty: 'lowpass' }); tone(90, 1.1, 0.22, { to: 42 }); }, whoosh(k = 1) { noise(0.34 * k, 0.34, 360, { to: 900, a: 0.12, q: 1.2 }); }, lamp() { tone(740, 0.14, 0.11, { w: 'square', lp: 2200 }); tone(740, 0.14, 0.11, { w: 'square', lp: 2200, t: t0() + 0.17 }); }, gust() { metal(210, 0.30, 0.7); noise(0.3, 0.3, 180, { ty: 'lowpass' }); },
    splash() { noise(1.5, 0.8, 900, { to: 260, q: 0.4, a: 0.01 }); noise(0.9, 1.6, 2600, { to: 700, q: 0.5, a: 0.06 }); tone(120, 0.5, 0.35, { to: 38 }); for (let i = 0; i < 9; i++) tone(500 + Math.random() * 900, 0.02, 0.07, { t: t0() + 0.3 + Math.random() * 1.0, to: 300 }); }, slideRope() { noise(0.8, 1.3, 1900, { q: 2, to: 700, a: 0.05 }); }, chalk() { noise(0.18, 0.10, 3800, { q: 0.6 }); noise(0.18, 0.12, 3400, { q: 0.6, t: t0() + 0.2 }); noise(0.05, 0.6, 700, { t: t0() + 0.45, a: 0.25 }); }, breath() { noise(0.26, 0.45, 900, { a: 0.2, q: 0.8 }); noise(0.26, 0.5, 600, { a: 0.1, t: t0() + 0.5, q: 0.8 }); }, lift() { noise(0.6, 0.4, 200, { ty: 'lowpass', a: 0.08 }); metal(120, 0.05, 0.5); },
    boing() { noise(0.5, 0.06, 700, { q: 0.8 }); tone(118, 0.9, 0.30, { to: 205, dt: 0.16 }); tone(236, 0.16, 0.22, { w: 'triangle', to: 420, dt: 0.16 }); },
    buzz() { tone(220, 0.25, 1.2, { w: 'square', lp: 1300 }); tone(277, 0.18, 1.2, { w: 'square', lp: 1300 }); }, timeup() { tone(185, 0.3, 1.5, { w: 'sawtooth', lp: 900 }); tone(196, 0.3, 1.5, { w: 'sawtooth', lp: 900 }); }, heart() { tone(62, 0.6, 0.13, { to: 42 }); tone(56, 0.45, 0.15, { to: 38, t: t0() + 0.17 }); }, press() { noise(0.10, 0.04, 2200); },
    fanfare() { const n = [392, 523, 659, 784, 659, 784, 1047], d = [0, 0.16, 0.32, 0.48, 0.78, 0.94, 1.1]; n.forEach((f, i) => [1, 1.004, 2].forEach((k, j) => tone(f * k, j === 2 ? 0.03 : 0.085, i === 6 ? 1.6 : 0.24, { w: 'sawtooth', lp: 2400, t: t0() + d[i], a: 0.015, bus: mus }))); [0, 0.48, 1.1].forEach(k => SFX.drum(t0() + k, 1)); }, win() { [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => [1, 1.005, 0.5].forEach((k, j) => tone(f * k, j === 2 ? 0.07 : 0.08, i === 7 ? 2.6 : 0.34, { w: 'sawtooth', lp: 2600, t: t0() + i * 0.24, a: 0.02, bus: mus }))); for (let i = 0; i < 9; i++) SFX.drum(t0() + i * 0.24, 1); },
    beat() { SFX.drum(t0(), 1); }, drum(t, k = 1, f = 78) { tone(f * 2, 0.42 * k, 0.24, { to: f * 0.62, dt: 0.10, t, bus: mus }); noise(0.10 * k, 0.05, 240, { ty: 'lowpass', t, bus: mus }); }
  };
  // 仕掛けごとの音。k：合図（takeoff 踏み切る・land 着く・grab つかむ・clang 当たる・step 進む）
  const wood = (f, v) => { tone(f, v, 0.10, { to: f * 0.55 }); noise(v * 1.1, 0.05, 700, { q: 0.7 }); }, rope = v => { noise(v, 0.20, 900, { q: 2.2, to: 420, a: 0.02 }); noise(v * 0.5, 0.10, 2400, { q: 3 }); }, thud = (f, v) => { tone(f, v, 0.20, { to: f * 0.45 }); noise(v * 1.2, 0.09, 260, { ty: 'lowpass' }); };
  let rung = 0; const PART = {
    beam: { takeoff() { wood(230, 0.8); }, land() { wood(180, 0.9); } }, vine: { grab() { rope(1.9); thud(130, 0.5); }, takeoff() { rope(2.6); }, air() { noise(0.6, 0.45, 420, { to: 1100, a: 0.15, q: 1 }); } },
    tip: { creak() { SFX.creak(1.9); tone(96, 0.34, 0.30, { to: 62, a: 0.05 }); }, land() { wood(150, 1.1); metal(260, 0.14, 0.4); } }, kick: { step() { thud(170, 1.0); noise(0.9, 0.08, 1300); }, takeoff() { thud(150, 1.0); } },
    mill: { takeoff() { noise(2.6, 0.22, 500, { to: 240, q: 0.7 }); thud(120, 0.5); }, arm() { thud(110, 1.3); metal(190, 0.16, 0.5); } }, net: { step() { rope(2.0); }, slide() { rope(2.0); SFX.miss(); }, land() { thud(120, 0.9); } },
    haul: { clang(q) { for (let i = 0; i < 4; i++) metal(520, 0.13, 0.07, t0() + i * 0.055); metal(150, q ? 0.16 : 0.07, 0.6, t0() + 0.20); rope(1.1); } }, disc: { takeoff() { SFX.takeoff(); metal(310, 0.10, 0.3); }, land() { thud(125, 0.9); metal(240, 0.13, 0.5); } },
    pole: { grab() { thud(140, 0.8); SFX.creak(2.6); }, takeoff() { SFX.takeoff(); SFX.creak(2.2); } }, ring: { grab() { metal(1240, 0.24, 0.35); rope(0.9); }, clang() { metal(1480, 0.24, 0.45); } }, wheel: { grab() { thud(150, 0.5); [0, 1, 2, 3].forEach(i => tone(1500 - i * 90, 0.10, 0.03, { w: 'square', lp: 3200, t: t0() + i * 0.07 })); }, clang() { metal(700, 0.26, 0.4); } },
    steps: { clang() { metal(430 + 38 * (rung++ % 9), 0.30, 0.30); noise(0.8, 0.05, 1500); }, grab() { rung = 0; SFX.grab(); metal(430, 0.2, 0.3); } }, scale: { grab() { metal(260, 0.24, 0.7); SFX.creak(2.4); }, creak() { SFX.creak(3.2); metal(205, 0.10, 0.5); } }, ball: { grab() { thud(210, 1.0); tone(420, 0.22, 0.10, { w: 'triangle', to: 300 }); } }
  };
  // その場で鳴り続けるもの：羽根の風切り・円盤のうなり・一本橋の足音
  let ambT = 0; const AMB = { mill: [0.62, () => noise(0.55, 0.34, 300, { to: 760, a: 0.14, q: 1.1 })], disc: [0.48, () => tone(84, 0.14, 0.55, { w: 'triangle', a: 0.18 })], beam: [0.37, () => wood(210 + Math.random() * 40, 0.30)], wheel: [0.16, () => tone(1420, 0.045, 0.025, { w: 'square', lp: 3000 })], pole: [0.9, () => SFX.creak(0.9)] };
  // 伴奏：残り時間が減るほど速い。3rd はほぼ無音で、心拍と軋みだけ
  function music(t, step) {
    const S = st.stage, hot = st.hot || 0; if (S === 2) { if (step % 16 === 0) tone(55, 0.05, 2.2, { w: 'triangle', t, bus: mus, a: 0.5 }); if (step % 16 === 10) tone(58.3, 0.035, 1.8, { w: 'triangle', t, bus: mus, a: 0.5 }); return; }
    const s = step % 16, root0 = [55, 55, 49, 58.3][(step >> 4) % 4]; if (S === 3) { if (s % 4 === 0) SFX.drum(t, 0.7, 64); if (s === 14 || s === 15) SFX.drum(t, 0.4 + 0.3 * hot, 84); if (s === 0) [1, 1.5, 2].forEach((k, i) => tone(root0 * k, 0.045, 1.7, { w: 'sawtooth', lp: 420 + 700 * hot, t, a: 0.25, bus: mus })); if (hot > 0.5 && s % 2 === 0) noise(0.045, 0.03, 6000, { t, bus: mus }); return; }
    if (s % 4 === 0 || (hot > 0.55 && s % 4 === 2)) SFX.drum(t, s === 0 ? 0.85 : 0.6); if (s === 6 || s === 14 || (hot > 0.3 && s === 11)) SFX.drum(t, 0.42, 108); if (s % 2 === 1 || hot > 0.7) noise(0.03 + 0.02 * hot, 0.03, 7200, { t, bus: mus }); if ([0, 3, 6, 8, 11, 14].includes(s)) tone(root0 * (s === 11 ? 1.5 : s === 6 ? 2 : 1), 0.11, 0.17, { w: 'sawtooth', lp: 380 + 900 * hot, t, bus: mus }); if (S === 1 && s % 8 === 4) metal(880, 0.018, 0.2, t);
  }
  // 電話などで止められた音は、次に画面へ触れた時に戻す
  // （指を離した時・押した時にも試す。端末によっては、触れた瞬間だけでは鳴らせない）
  ['pointerdown', 'touchend', 'click'].forEach(k => root.addEventListener(k, () => { if (X && on && X.state !== 'running') X.resume(); }, true));
  const API = {
    get on() { return on; }, get ok() { return !!(root.AudioContext || root.webkitAudioContext); },
    toggle(v) { on = v === undefined ? !on : v; if (on && !X && !init()) { on = false; return false; } if (X) { if (on) { X.resume(); loopT = X.currentTime + 0.1; } else X.suspend(); } return on; }, pause(h) { if (X && on) h ? X.suspend() : X.resume(); },
    play(k, v) { if (on && X && SFX[k]) SFX[k](v); },
    // その仕掛けだけの音があれば鳴らして true
    part(id, k, v) { const f = PART[id] && PART[id][k]; if (!f) return false; if (on && X) f(v); return true; },
    // s：{ stage, run（競技中か）, hot 0〜1（残り時間や終盤の近さ）, grip, cheer 0〜1, still（3rd の静けさ）}
    frame(dt, s) {
      st = s; if (!on || !X) return; const t = X.currentTime, bpm = s.stage === 3 ? 104 + 44 * s.hot : s.stage === 1 ? 138 + 34 * s.hot : 124 + 48 * s.hot, sp = 60 / bpm / 4; if (loopT < t - 0.3) loopT = t + 0.05; while (loopT < t + 0.14) { if (s.run) music(loopT, beat); beat++; loopT += sp; }
      const hb = s.run && ((s.stage >= 2 && s.grip < 45) || (s.stage < 2 && s.hot > 0.6)); hbT -= dt; if (hb && hbT <= 0) { SFX.heart(); hbT = s.stage >= 2 ? 0.55 + 0.012 * s.grip : 0.85 - 0.35 * s.hot; } crT -= dt; if (s.run && s.stage === 2 && crT <= 0) { Math.random() < 0.5 ? SFX.creak(s.grip < 40 ? 1.5 : 0.9) : SFX.skin(); crT = 0.6 + Math.random() * (s.grip < 40 ? 0.9 : 2.0); }
      ambT -= dt; const am = s.run && AMB[s.id]; if (am && ambT <= 0) { am[1](); ambT = am[0]; } const c = clamp(s.cheer); crG.gain.setTargetAtTime((s.stage === 2 && s.run ? 0.006 : 0.022) + 0.24 * c * c, t, 0.25); crowd.frequency.setTargetAtTime(760 + 700 * c, t, 0.3); wiG.gain.setTargetAtTime(s.stage >= 2 ? 0.06 : 0.02, t, 0.8);
    }
  };
  root.SteelSound = API;
})(window);
