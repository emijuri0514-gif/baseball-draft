// 高校野球パックの音（Web Audio でその場で作る。音のファイルはない）
(function (root) {
  'use strict';
  let ctx = null, out = null, nb = null, rip = null; const S = { on: true };
  const init = () => { try { const A = root.AudioContext || root.webkitAudioContext; if (!ctx && A) { ctx = new A(); out = ctx.createDynamicsCompressor(); out.connect(ctx.destination); nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume(); } catch (e) { ctx = null; } return S.on && ctx; };
  const env = (v, a, d, t) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g; };
  const tone = (f, f2, type, v, a, d, w = 0) => { const t = ctx.currentTime + w, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + a + d); o.connect(env(v, a, d, t)); o.start(t); o.stop(t + a + d + .05); };
  const hiss = (f, q, v, a, d, w = 0, f2 = f, type = 'bandpass') => { const t = ctx.currentTime + w, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = nb; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + a + d); s.connect(b); b.connect(env(v, a, d, t)); s.start(t); s.stop(t + a + d + .05); };
  const play = f => (...a) => { if (init()) f(...a); };
  Object.assign(S, {
    init, tap: play(() => tone(660, 520, 'sine', .08, .004, .06)), slide: play(() => hiss(2600, .8, .05, .02, .12, 0, 1500)),
    // ふちを切る音：指が進むほど高く
    cut: play(p => { const t = ctx.currentTime; if (rip && t - rip < .028) return; rip = t; hiss(2400 + p * 2600, 1.2, .16, .003, .045); }),
    tear: play(() => { hiss(3200, .7, .34, .01, .34, 0, 900); hiss(900, .6, .12, .02, .5, .08, 300); }),
    // 光の色が上がる音。n：0（白）〜3（虹）
    light: play(n => { [0, 7, 12, 16].slice(0, n + 1).forEach((k, i) => { const f = 523 * Math.pow(2, (k + n * 2) / 12); tone(f, f, 'sine', .06 + n * .012, .01, .35 + n * .12, i * .045); }); hiss(5200, 1.4, .02 + n * .012, .03, .3, 0, 8200); }),
    // 5枚が飛び出す音
    pop: play(n => { hiss(420, .7, .2, .01, .5, .02, 4200); for (let i = 0; i < 5; i++) { hiss(2100 + i * 260, 1, .11, .004, .08, .15 + i * .075, 1100); tone(330 * Math.pow(2, i * 2 / 12), 330 * Math.pow(2, i * 2 / 12), 'triangle', .05, .004, .1, .15 + i * .075); } if (n >= 2) [0, 4, 7, 12].forEach((k, i) => { const f = 392 * Math.pow(2, (k + (n - 2) * 3) / 12); tone(f, f, 'triangle', .1, .01, .7, .5 + i * .05); }); hiss(1500, .9, .14, .004, .1, 1.36, 700); }),
    flip: play(() => { hiss(1900, 1, .16, .004, .08, 0, 900); tone(210, 150, 'triangle', .08, .004, .08, .05); }),
    think: play(i => tone(196 + i * 24, 196 + i * 24, 'sine', .07, .02, .22)),
    // 昇格。k：いまの段（1〜4）
    up: play(k => { hiss(500, .7, .2, .01, .5, 0, 3800); [0, 4, 7, 12].slice(0, k + 1).forEach((n, i) => { const f = 392 * Math.pow(2, (n + k * 2) / 12); tone(f, f, 'triangle', .13, .008, .5, i * .06); tone(f * 2, f * 2, 'sine', .04, .008, .4, i * .06); }); }),
    // OBのカットイン。k：1（青）〜5（虹）
    cutin: play(k => { hiss(700 + k * 260, .8, .1 + k * .02, .004, .12, 0, 2600); [0, 7, 12, 16, 19].slice(0, k).forEach((n, i) => { const f = 330 * Math.pow(2, n / 12); tone(f, f, i % 2 ? 'sine' : 'triangle', .1, .005, .18 + k * .07, i * .055); }); if (k >= 3) { tone(2100, 1500, 'square', .06, .001, .05, .02); hiss(3600, 1.5, .2, .001, .07, .02); } }),
    // 試合の始まりと終わりに鳴るサイレン
    siren: play((v = 1) => { const t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 1500; o.type = 'sawtooth'; o2.type = 'square'; [[o, 1], [o2, 1.004]].forEach(([x, k]) => { x.frequency.setValueAtTime(190 * k, t); x.frequency.exponentialRampToValueAtTime(560 * k, t + .9); x.frequency.setValueAtTime(560 * k, t + 1.7); x.frequency.exponentialRampToValueAtTime(200 * k, t + 3); x.connect(f); x.start(t); x.stop(t + 3.05); }); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.075 * v, t + .5); g.gain.setValueAtTime(.075 * v, t + 1.8); g.gain.exponentialRampToValueAtTime(.0001, t + 3); f.connect(g); g.connect(out); }),
    crowd: play((v = 1) => { hiss(950, .5, .16 * v, .3, 1.7, 0, 1300); hiss(520, .6, .12 * v, .4, 1.9); }), bat: play(() => { tone(2100, 1500, 'square', .09, .001, .05); hiss(3600, 1.5, .3, .001, .07); }), count: play(() => tone(1250, 1250, 'square', .018, .002, .02)), done: play(() => { tone(523, 523, 'triangle', .1, .005, .25); tone(784, 784, 'triangle', .1, .005, .4, .1); })
  });
  // 電話などで止められた音は、次に画面へ触れた時に戻す
  // （指を離した時・押した時にも試す。端末によっては、触れた瞬間だけでは鳴らせない）
  ['pointerdown', 'touchend', 'click'].forEach(k => root.addEventListener(k, () => { if (ctx && S.on && ctx.state !== 'running') init(); }, true));
  root.PackSound = S;
})(window);
