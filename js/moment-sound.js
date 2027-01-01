// 極限の0.15秒：音（Web Audio でその場で作る。音のファイルは使わない）
(function (root) {
  'use strict';
  let ctx = null, on = true, bed = null, beat = 0, held = false; const want = { c: 0, b: 0 };
  const init = () => { try { const A = root.AudioContext || root.webkitAudioContext; if (!ctx && A) ctx = new A(); if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); } catch (e) { /* 音が出なくても続ける */ } };
  function tone(f, f2, dur, type = 'triangle', vol = .2, at = 0) { if (!on || !ctx) return; try { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + .02); } catch (e) { /* 続ける */ } }
  function noise(dur, freq, q, vol, at = 0, up = .01, to) { if (!on || !ctx) return; try { const t = ctx.currentTime + at, n = ctx.createBufferSource(), b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), x = b.getChannelData(0), f = ctx.createBiquadFilter(), g = ctx.createGain(); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q; g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(vol, t + up); g.gain.exponentialRampToValueAtTime(.001, t + dur); n.buffer = b; n.connect(f).connect(g).connect(ctx.destination); n.start(t); n.stop(t + dur); } catch (e) { /* 続ける */ } }
  // 観客のざわめき（場面のあいだ、小さく流す）
  function bedTo(v) { if (!ctx) return; try { if (!bed) { const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), x = b.getChannelData(0), f = ctx.createBiquadFilter(), g = ctx.createGain(); let q = 0; for (let i = 0; i < x.length; i++) { q = q * .97 + (Math.random() * 2 - 1) * .03; x[i] = q * 6 * (.8 + .2 * Math.sin(i / 9000)); } f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .6; g.gain.value = .0001; n.buffer = b; n.loop = true; n.connect(f).connect(g).connect(ctx.destination); n.start(); bed = g; } bed.gain.cancelScheduledValues(ctx.currentTime); bed.gain.linearRampToValueAtTime(on ? Math.max(.0001, v) : .0001, ctx.currentTime + .35); } catch (e) { /* 続ける */ } }
  const crowd = v => { want.c = v; if (!held) bedTo(v); }, pulse = b => { clearInterval(beat); beat = 0; if (b) { S.heart(.8); beat = setInterval(() => S.heart(.8), 60000 / b); } };
  const S = {
    init, crowd, get on() { return on; }, set(v) { on = v; bedTo(v && !held ? want.c : 0); },
    // 画面が隠れている間は止め、戻ったら続きから鳴らす
    hold(h) { if (h === held) return; held = h; if (h) { bedTo(0); pulse(0); } else { init(); bedTo(want.c); pulse(want.b); } },
    heart(k = 1) { tone(60, 38, .13, 'sine', .42 * k); tone(54, 35, .16, 'sine', .3 * k, .17); },
    // 心拍を続けて鳴らす。bpm を渡すと始まり、0 で止まる
    beat(bpm) { want.b = bpm; if (!held) pulse(bpm); },
    tap() { tone(720, 360, .03, 'triangle', .06); }, ink() { noise(.13, 2600, 1.2, .16, 0, .02, 1500); }, erase() { noise(.09, 3600, 1.4, .09, 0, .02); }, voice() { tone(330, 300, .09, 'sine', .1); tone(247, 220, .13, 'sine', .08, .07); }, page() { noise(.2, 1700, .8, .13, 0, .05, 4200); },
    wind() { noise(.32, 700, .8, .11, 0, .2, 1700); }, slow() { tone(190, 64, .5, 'sine', .26); }, lock() { tone(140, 46, .34, 'sawtooth', .17); tone(92, 38, .44, 'sine', .32); }, whiff() { noise(.2, 900, 1, .22, 0, .05, 2700); },
    bat(p = 1) { tone(1250, 520, .055, 'square', .10 * p); noise(.07, 2100, .9, .4 * p); tone(330, 140, .12, 'triangle', .26 * p); }, tip() { noise(.05, 3300, 2, .22); tone(900, 700, .04, 'square', .05); }, thud() { tone(170, 70, .1, 'triangle', .22); noise(.05, 900, .8, .2); }, mitt() { noise(.09, 760, .8, .46); tone(150, 55, .12, 'triangle', .3); },
    cheer(k = 1) { noise(2.2, 760, .6, .34 * k, 0, .35, 1100); noise(1.7, 1500, .7, .15 * k, .1, .3); }, sigh() { noise(1.3, 700, .7, .2, 0, .25, 260); }, stamp() { tone(170, 48, .15, 'triangle', .3); noise(.05, 500, .7, .22); }, good() { [523, 659, 784].forEach((f, i) => tone(f, null, .32, 'triangle', .13, i * .07)); }, up() { [392, 523, 659, 784].forEach((f, i) => tone(f, null, .4, 'triangle', .15, i * .09)); }, down() { [330, 277, 220].forEach((f, i) => tone(f, null, .36, 'triangle', .14, i * .13)); }, tick() { tone(1100, 900, .018, 'square', .025); }
  };
  // 電話などで止められた音は、次に画面へ触れた時に戻す
  // （指を離した時・押した時にも試す。端末によっては、触れた瞬間だけでは鳴らせない）
  ['pointerdown', 'touchend', 'click'].forEach(k => root.addEventListener(k, () => { if (ctx && on && ctx.state !== 'running') init(); }, true));
  root.MomentSound = S;
})(window);
