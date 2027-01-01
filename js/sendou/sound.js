// 扇動者（試作）：音。録音は使わず、その場で作る。最初は消してあり、押したら鳴る。歓声は熱量に合わせて大きく・高くなる
(function (root) {
  'use strict';
  const A = { on: false }; let ac, out, nb, hum, roar, hiss, humF, roarF, last = 0;
  function noise(sec) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; p = p * 0.97 + w * 0.03; d[i] = w * 0.5 + p * 3; } return b; }
  function loop(f, q, type) { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; s.loopStart = Math.random(); s.playbackRate.value = 0.8 + Math.random() * 0.4; const fl = ac.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(0, Math.random() * 3); return [g, fl]; }
  A.toggle = function (v) {
    A.on = v === undefined ? !A.on : v; if (A.on && !ac) { const C = root.AudioContext || root.webkitAudioContext; if (!C) { A.on = false; return false; } ac = new C(); const cp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = 0; out.connect(cp).connect(ac.destination); nb = noise(4); [hum, humF] = loop(320, 0.6); [roar, roarF] = loop(850, 0.7); [hiss] = loop(2600, 0.5); }
    if (ac) { if (A.on) ac.resume(); out.gain.setTargetAtTime(A.on ? 0.8 : 0, ac.currentTime, 0.12); if (!A.on) setTimeout(() => { if (!A.on) ac.suspend(); }, 500); } return A.on;
  };
  A.pause = h => { if (!ac || !A.on) return; if (h) ac.suspend(); else ac.resume(); };
  // 電話などで止められた音は、次に画面へ触れた時に戻す
  // （指を離した時・押した時にも試す。端末によっては、触れた瞬間だけでは鳴らせない）
  ['pointerdown', 'touchend', 'click'].forEach(k => root.addEventListener(k, () => { if (ac && A.on && ac.state !== 'running') ac.resume(); }, true));
  const ok = () => A.on && ac && ac.state === 'running';
  A.crowd = function (h, boo) { if (!ok()) return; const t = ac.currentTime, k = h / 100; hum.gain.setTargetAtTime(0.05 + k * 0.12, t, 0.4); humF.frequency.setTargetAtTime(boo > 0.15 ? 190 : 300 + k * 120, t, 0.5); roar.gain.setTargetAtTime(k * k * 0.42, t, 0.3); roarF.frequency.setTargetAtTime(boo > 0.15 ? 420 : 700 + k * 500, t, 0.5); hiss.gain.setTargetAtTime(k * k * 0.10, t, 0.3); };
  function burst(t, f, q, g, d, type) { const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = nb; fl.type = type || 'bandpass'; fl.frequency.value = f; fl.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(fl).connect(v).connect(out); s.start(t, Math.random() * 3); s.stop(t + d + 0.02); }
  function tone(t, f0, f1, g, d, type) { const o = ac.createOscillator(), v = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(v).connect(out); o.start(t); o.stop(t + d + 0.02); }
  A.clap = n => { if (!ok()) return; const t = ac.currentTime; burst(t, 1500, 1.2, 0.5, 0.05); for (let i = 0; i < Math.min(14, n); i++) burst(t + Math.random() * 0.05, 1000 + Math.random() * 1400, 1.4, 0.10, 0.05 + Math.random() * 0.03); };
  // 客席の手拍子：拍ごとに、乗っている人数ぶん
  A.beat = h => { if (!ok() || h < 6) return; const t = ac.currentTime, n = Math.min(22, 3 + h * 0.3); for (let i = 0; i < n; i++) burst(t + Math.random() * 0.07, 900 + Math.random() * 1500, 1.2, 0.035 + h * 0.0006, 0.06); };
  A.drum = () => { if (!ok()) return; const t = ac.currentTime; tone(t, 150, 62, 0.9, 0.28); burst(t, 420, 0.7, 0.30, 0.06); };
  A.voice = c => { if (!ok()) return; const t = ac.currentTime; for (const [f, g] of [[520, 0.5], [980, 0.35], [2300, 0.10]]) burst(t, f, 3.5, g * (0.5 + c * 0.6), 0.35 + c * 0.5); };
  A.crack = () => { if (!ok()) return; const t = ac.currentTime; burst(t, 2100, 2.5, 0.8, 0.06); tone(t, 900, 420, 0.30, 0.05, 'triangle'); };
  A.balloon = () => { if (!ok()) return; const t = ac.currentTime; for (let i = 0; i < 16; i++) tone(t + Math.random() * 1.3, 700 + Math.random() * 900, 1500 + Math.random() * 900, 0.022, 0.9 + Math.random() * 0.8, 'sawtooth'); };
  A.whistle = () => { if (!ok()) return; const t = ac.currentTime; for (const d of [0, 0.22]) { tone(t + d, 2350, 2380, 0.12, 0.16, 'square'); burst(t + d, 2600, 6, 0.2, 0.15); } };
  A.hush = () => { if (!ok()) return; burst(ac.currentTime, 4200, 0.8, 0.22, 0.7); };
  root.SendouSound = A;
})(window);
