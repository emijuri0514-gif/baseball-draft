// 「あの神プレーを体験しよう」の画面：場面の一覧 → 説明 → プレイ → 結果。立体の描画と判定は js/great-play-stage.js・js/great-play-game.js
(function (root) {
  'use strict';
  const $ = (s, e = document) => e.querySelector(s), SC = root.GreatPlayData.SCENES, GRADE = ['届かなかった', 'あと一歩', '神プレー成功'], clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const THREE_SRC = 'js/vendor/three-r128.min.js';
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };

  // ---------- 音（最初は切ってある） ----------
  const Snd = { on: false, c: null,
    set(v) { this.on = v; if (v && !this.c) { const A = root.AudioContext || root.webkitAudioContext; if (!A) { this.on = false; return; } const c = this.c = new A(), n = c.sampleRate * 2, b = this.nb = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let s = 1; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } this.out = c.createGain(); this.out.gain.value = 0.5; this.out.connect(c.destination); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.5; this.cg = c.createGain(); this.cg.gain.value = 0; const src = c.createBufferSource(); src.buffer = b; src.loop = true; src.connect(f).connect(this.cg).connect(this.out); src.start(); } if (this.c) { if (v) this.c.resume(); this.crowd(v ? 0.035 : 0, 0.2); } },
    noise(f, q, g, d, type = 'bandpass') { if (!this.on) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(); s.buffer = this.nb; F.type = type; F.frequency.value = f; F.Q.value = q; G.gain.setValueAtTime(g, t); G.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(F).connect(G).connect(this.out); s.start(t, Math.random()); s.stop(t + d + 0.02); },
    tone(f0, f1, g, d) { if (!this.on) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), G = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); G.gain.setValueAtTime(g, t); G.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(G).connect(this.out); o.start(t); o.stop(t + d + 0.02); },
    crowd(g, s) { if (!this.c) return; const t = this.c.currentTime; this.cg.gain.cancelScheduledValues(t); this.cg.gain.setTargetAtTime(this.on ? g : 0, t, s); },
    bat() { this.noise(2100, 1.2, 0.9, 0.07); this.tone(900, 260, 0.5, 0.06); this.crowd(0.07, 0.5); }, pop(k = 1) { this.noise(420, 0.8, 1.0 * k, 0.10, 'lowpass'); this.noise(1500, 0.9, 0.55 * k, 0.05); }, step() { this.noise(180, 0.8, 0.9, 0.12, 'lowpass'); this.noise(700, 0.8, 0.2, 0.08); }, slide() { this.noise(900, 0.5, 0.35, 0.45); }, throwIt() { this.noise(1300, 0.7, 0.22, 0.18); }, cheer() { this.crowd(0.34, 0.12); setTimeout(() => this.crowd(0.10, 1.3), 1500); }, sigh() { this.crowd(0.02, 0.5); }
  };

  const when = S => S.when.split('　').map(t => `<i>${t}</i>`).join('　'); // 区切りの所でだけ折り返す

  // ---------- 作戦図：場面のデータから、上から見た図を描く ----------
  function plan(S) {
    const C = S.ball.catchAt, T = S.throw, far = Math.max(52, -C[3] + 8), k = 100 / (far + 6), X = x => 50 + x * k, Y = z => 101 + z * k, p = (x, z) => `${X(x).toFixed(1)} ${Y(z).toFixed(1)}`, B = S.run[0], hb = [[0, 0], [19.4, -19.4], [0, -38.8], [-19.4, -19.4]];
    let s = `<svg viewBox="0 0 100 106" role="img" aria-label="${S.name}の動きを上から見た図"><path d="M${p(0, 0)}L${p(52, -52)}M${p(0, 0)}L${p(-52, -52)}" class="g-l"/><path d="M${hb.map(q => p(...q)).join('L')}Z" class="g-l"/>`; for (const q of hb) s += `<rect x="${X(q[0]) - 1.7}" y="${Y(q[1]) - 1.7}" width="3.4" height="3.4" transform="rotate(45 ${p(...q)})" class="g-b"/>`;
    s += `<path d="M${p(0, -1)}L${p(C[1], C[3])}" class="g-ball"/><path d="M${p(B[1], B[3])}L${p(C[1], C[3])}" class="g-run"/>`; if (T) { const x0 = X(C[1]), y0 = Y(C[3]), x1 = X(T.at[0]), y1 = Y(T.at[2]), L = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, 11 / L); s += arrow(x1 + (x0 - x1) * k, y1 + (y0 - y1) * k, x1, y1); } // 近いトスは、矢印が見える長さに伸ばす if (S.relay) s += arrow(X(T.at[0]), Y(T.at[2]), X(S.relay.at[0]), Y(S.relay.at[2])); s += `<circle cx="${X(B[1])}" cy="${Y(B[3])}" r="2.6" class="g-me"/>`; return s + '</svg>';
  }
  function arrow(x0, y0, x1, y1) { const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), h = Math.min(4.4, L * 0.6), q = (r, d) => `${(x1 - Math.cos(a + d) * r).toFixed(1)} ${(y1 - Math.sin(a + d) * r).toFixed(1)}`; return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)}L${q(h * 0.7, 0)}" class="g-t"/><path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${q(h, 0.48)}L${q(h, -0.48)}Z" class="g-th"/>`; }

  // ---------- 結果のものさし ----------
  // v：ずれ、good・fair：ぴったり／捕れる幅、max：目盛りの端
  function ruler(name, val, v, good, fair, max, ends) {
    const x = q => 50 + clamp(q / max, -1, 1) * 48, w = q => q / max * 96; return `<div class="gp-m"><div class="gp-mh"><span>${name}</span><b>${val}</b></div><svg viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="3" width="96" height="3" class="m0"/><rect x="${50 - w(fair) / 2 * 1}" y="3" width="${w(fair)}" height="3" class="m1"/><rect x="${50 - w(good) / 2}" y="3" width="${w(good)}" height="3" class="m2"/><rect x="${x(v) - 0.7}" y="0" width="1.4" height="9" class="mk"/></svg><div class="gp-me"><span>${ends[0]}</span><span>${ends[1]}</span></div></div>`;
  }
  function bar(name, val, v, a, b, max, ends) { const x = q => 2 + clamp(q / max, 0, 1) * 96; return `<div class="gp-m"><div class="gp-mh"><span>${name}</span><b>${val}</b></div><svg viewBox="0 0 100 9" preserveAspectRatio="none" aria-hidden="true"><rect x="2" y="3" width="96" height="3" class="m0"/><rect x="${x(a)}" y="3" width="${x(b) - x(a)}" height="3" class="m1"/><rect x="${x(v) - 0.7}" y="0" width="1.4" height="9" class="mk"/></svg><div class="gp-me"><span>${ends[0]}</span><span>${ends[1]}</span></div></div>`; }
  const msText = t => (Math.abs(t) < 8 ? 'ぴったり' : `${Math.abs(t)}ms ${t < 0 ? '早い' : '遅い'}`);

  class App {
    constructor() {
      this.home = $('#gp-home'); this.box = $('#gp-play'); this.view = $('#gp-view'); this.fx = $('#gp-fx'); this.x = this.fx.getContext('2d'); this.sheet = $('#gp-sheet'); this.cueE = $('#gp-cue'); this.list(); this.calm = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('#gp-quit').onclick = () => this.back(); $('#gp-snd').onclick = () => { Snd.set(!Snd.on); this.sndLabel(); }; this.sndLabel();
      const pt = e => { const r = this.view.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, V = this.view;
      V.addEventListener('pointerdown', e => { if (!this.game || e.button > 0 || this.pid !== undefined) return; e.preventDefault(); this.pid = e.pointerId; try { V.setPointerCapture(e.pointerId); } catch (x) { /* 使えない環境ではそのまま */ } const p = pt(e); this.game.down(p[0], p[1], e.timeStamp); });
      V.addEventListener('pointermove', e => { if (!this.game || e.pointerId !== this.pid) return; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of L.length ? L : [e]) { const p = pt(q); this.game.move(p[0], p[1], q.timeStamp || e.timeStamp); } });
      const up = e => { if (e.pointerId !== this.pid) return; this.pid = undefined; if (this.game) this.game.up(e.timeStamp); }; V.addEventListener('pointerup', up); V.addEventListener('pointercancel', up); V.addEventListener('contextmenu', e => e.preventDefault()); V.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
      root.addEventListener('keydown', e => { if (!this.game || this.game.state !== 'play' || e.repeat) return; if (e.code === 'Space') { e.preventDefault(); this.game.down(this.st.w / 2, this.st.h * 0.8, e.timeStamp); this.game.drag = null; } });
      root.addEventListener('resize', () => this.fit()); document.addEventListener('visibilitychange', () => { this.last = 0; });
      const idle = root.requestIdleCallback || (f => setTimeout(f, 900)); if (this.can()) idle(() => this.three().catch(() => {}));
    }
    can() { return this.okGL === undefined ? (this.okGL = root.GreatPlayStage.supported()) : this.okGL; }
    three() { if (root.THREE) return Promise.resolve(); return this.tp || (this.tp = new Promise((ok, ng) => { const s = el('script'); s.src = THREE_SRC; s.onload = ok; s.onerror = () => { this.tp = null; s.remove(); ng(new Error('three')); }; document.head.appendChild(s); })); }
    sndLabel() { const b = $('#gp-snd'); b.textContent = Snd.on ? '音 入' : '音 切'; b.setAttribute('aria-pressed', Snd.on); }

    list() {
      const L = $('#gp-list'); L.innerHTML = ''; SC.forEach(S => { const b = el('button', 'gp-row', `<span class="gp-plan">${plan(S)}</span><span class="gp-tx"><span class="gp-who">${S.who}</span><span class="gp-name p-mincho">${S.name}</span><span class="gp-when">${when(S)}</span><span class="gp-do">${S.ops.map(o => o.how).join('　')}</span></span>`); b.type = 'button'; b.dataset.id = S.id; b.onclick = () => this.open(S); const li = el('li'); li.appendChild(b); L.appendChild(li); });
    }
    async open(S) {
      this.S = S; this.home.hidden = true; this.box.hidden = false; document.documentElement.classList.add('gp-lock'); this.cue(''); $('#gp-title').textContent = S.name; this.intro(S, true);
      if (!this.can()) return this.noGL('お使いのブラウザでは、この立体の映像（WebGL）を表示できません。');
      try { await this.three(); if (this.S !== S || this.box.hidden) return; if (!this.st) { this.st = new root.GreatPlayStage.Stage($('#gp-gl'), () => this.lost()); } this.fit(); this.game = new root.GreatPlayGame.Game(this.st, S, this.hooks()); this.game.calm = this.calm; this.last = 0; this.slowN = 0; if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t)); this.intro(S, false); }
      catch (e) { this.err = e; this.noGL(root.THREE ? '立体の映像を準備できませんでした。' : '映像の部品を読み込めませんでした。通信の状態を確かめて、もう一度選んでください。'); }
    }
    noGL(t) { this.stop(); this.sheet.className = 'gp-sheet is-mid'; this.sheet.innerHTML = `<h2 class="p-mincho">映像を表示できません</h2><p class="gp-p">${t}</p><div class="gp-bt"><button type="button" class="p-btn b-ink" data-a="back">場面の一覧へ戻る</button></div>`; this.bind(); }
    lost() { const s = this.st; this.st = null; if (s) s.cv.remove(); this.noGL('映像が止まりました。場面を選び直すと、もう一度始められます。'); }
    stop() { this.game = null; if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; this.cue(''); this.x.clearRect(0, 0, this.fx.width, this.fx.height); }
    back() { this.stop(); this.box.hidden = true; this.home.hidden = false; document.documentElement.classList.remove('gp-lock'); Snd.crowd(0, 0.2); const b = $(`[data-id="${this.S.id}"]`); if (b) b.focus({ preventScroll: true }); }
    fit() { if (this.st) this.st.resize(); const d = Math.min(root.devicePixelRatio || 1, 2), w = this.view.clientWidth, h = this.view.clientHeight; if (this.fx.width !== Math.round(w * d) || this.fx.height !== Math.round(h * d)) { this.fx.width = Math.round(w * d); this.fx.height = Math.round(h * d); } this.x.setTransform(d, 0, 0, d, 0, 0); this.w = w; this.h = h; }
    bind() { this.sheet.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => this[b.dataset.a](b); }); }

    intro(S, wait) { this.sheet.className = 'gp-sheet'; this.sheet.hidden = false; this.sheet.innerHTML = `<p class="gp-when">${when(S)}</p><h2 class="p-mincho">${S.who}<br>「${S.name}」</h2><p class="gp-p">${S.lead.join('<br>')}</p><ol class="gp-ops">${S.ops.map(o => `<li><b>${o.how}</b><span>${o.what}</span></li>`).join('')}</ol><div class="gp-bt"><button type="button" class="p-btn b-shu" data-a="start"${wait ? ' disabled' : ''}>${wait ? '準備しています' : '始める'}</button></div>`; this.bind(); if (!wait) { const b = $('[data-a="start"]', this.sheet); b.focus({ preventScroll: true }); this.liftFor(true); } }
    // 札の高さに合わせて、映像を上へずらす
    liftFor(on) { if (this.st) this.st.liftTo = on ? Math.min(this.sheet.offsetHeight, this.h * 0.7) * 0.5 : 0; }
    start() { this.sheet.hidden = true; this.liftFor(false); this.pid = undefined; Snd.crowd(0.035, 0.4); this.game.go(); this.last = 0; }
    retry() { this.start(); }
    next() { const i = SC.indexOf(this.S); this.open(SC[(i + 1) % SC.length]); }
    async copy(b) { const t = `${this.S.who}「${this.S.name}」　${GRADE[this.res.grade]}`; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.appendChild(a); a.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } a.remove(); } b.textContent = ok ? 'コピーしました' : 'コピーできませんでした'; clearTimeout(this.ct); this.ct = setTimeout(() => { b.textContent = '結果をコピー'; }, 1800); }

    hooks() {
      const vib = n => { try { if (navigator.vibrate) navigator.vibrate(n); } catch (e) { /* なくてよい */ } }, S = this.S;
      return { ready: () => { this.cue(S.cue.catch); }, bat: () => Snd.bat(), tap: () => { this.cue(''); if (S.catch.kind === 'dive') Snd.slide(); }, catch: () => { Snd.pop(); vib(18); }, stepCue: () => this.cue(S.cue.step), step: () => { this.cue(''); Snd.step(); vib(16); }, miss: () => { this.cue(''); Snd.sigh(); }, aim: () => { this.cue(S.cue.aim, S.throw.power); }, swipe: () => { this.cue(''); Snd.throwIt(); vib(10); }, got: () => { Snd.pop(0.8); vib(14); if (!S.relay) Snd.cheer(); else setTimeout(() => Snd.throwIt(), 620); }, relay: () => { Snd.pop(0.6); Snd.cheer(); }, wide: () => Snd.sigh(), late: () => { this.cue(''); Snd.sigh(); }, end: r => this.result(r) };
    }
    cue(t, pw) { const c = this.cueE; c.hidden = !t; if (!t) return; c.innerHTML = `<span>${t}</span>${pw ? `<span class="gp-pw"><i style="left:${this.px(pw[0])}%;width:${this.px(Math.min(pw[1], PMAX)) - this.px(pw[0])}%"></i><b hidden></b></span><span class="gp-pe"><small>弱い</small><small>強い</small></span>` : ''}`; this.pin = $('.gp-pw b', c); }
    px(v) { return clamp(v / PMAX, 0, 1) * 100; }

    result(r) {
      this.res = r; const S = this.S, C = S.catch, T = S.throw, m = []; if (r.tap) m.push(ruler(C.label, msText(r.tap.ms), r.tap.ms, C.good, C.fair, 300, ['早い', '遅い'])); else m.push(`<div class="gp-m"><div class="gp-mh"><span>${C.label}</span><b>タップなし</b></div></div>`);
      if (S.step && r.tap && r.tap.grade) m.push(r.tap2 ? ruler(S.step.label, msText(r.tap2.ms), r.tap2.ms, S.step.good, S.step.fair, 300, ['早い', '遅い']) : `<div class="gp-m"><div class="gp-mh"><span>${S.step.label}</span><b>タップなし</b></div></div>`);
      const s = r.sw; if (s) { m.push(ruler(T.label, Math.abs(s.deg) < 1 ? 'ぴったり' : `${Math.abs(s.deg)}度 ${s.deg < 0 ? '左' : '右'}`, s.deg, T.good, T.fair, 40, ['左', '右'])); if (T.power) m.push(bar('強さ', s.power < 0 ? '弱い' : s.power > 0 ? '強い' : 'とどく強さ', s.pw, T.power[0], Math.min(T.power[1], PMAX), PMAX, ['弱い', '強い'])); }
      if (T && r.tap && r.tap.grade && (!S.step || (r.tap2 && r.tap2.grade))) m.push(`<div class="gp-m"><div class="gp-mh"><span>投げるまで</span><b>${s ? `${s.used.toFixed(1)}秒` : '投げられず'}<small>（${r.limit.toFixed(1)}秒以内）</small></b></div></div>`);
      this.sheet.className = `gp-sheet is-res g${r.grade}`; this.sheet.hidden = false; this.sheet.innerHTML = `<h2 class="p-mincho">${GRADE[r.grade]}</h2><p class="gp-p">${r.say}</p><div class="gp-ms">${m.join('')}</div><div class="gp-bt"><button type="button" class="p-btn b-shu" data-a="retry">もう一度</button><button type="button" class="p-btn b-ghost" data-a="back">場面を選ぶ</button><button type="button" class="p-btn b-ghost" data-a="copy">結果をコピー</button><button type="button" class="p-btn b-ghost" data-a="next">次の場面</button></div>`; this.bind(); $('[data-a="retry"]', this.sheet).focus({ preventScroll: true }); this.liftFor(true);
    }

    tick(now) {
      this.raf = requestAnimationFrame(t => this.tick(t)); const g = this.game; if (!g || !this.st || this.manual) return; const dt = this.last ? (now - this.last) / 1000 : 0.016; this.last = now; this.fit(); g.frame(now, Math.max(0.001, dt)); this.overlay();
      // 重い端末では、描く細かさを下げる
      if (g.state === 'play') { this.slowN = dt > 0.026 ? this.slowN + 1 : Math.max(0, this.slowN - 0.5); if (this.slowN > 24 && this.st.dpr > 1) { this.st.dpr = Math.max(1, this.st.dpr - 0.5); this.slowN = 0; this.st.resize(); } }
    }
    // 輪・的・指の跡。明るい所でも暗い所でも読めるように、墨の線の上に紙の色の線を重ねる
    overlay() {
      const x = this.x, g = this.game, c = g.cue(); x.clearRect(0, 0, this.w, this.h); if (!c) return; const line = (w, f) => { x.lineCap = 'butt'; x.lineWidth = w + 3; x.strokeStyle = '#232320'; f(); x.stroke(); x.lineWidth = w; x.strokeStyle = '#F4F1E8'; f(); x.stroke(); }, arc = (r, a = 0, b = Math.PI * 2) => () => { x.beginPath(); x.arc(c.x, c.y, r, a, b); }, u = Math.min(this.w, 460) / 390, tag = (t, y) => { x.font = `700 ${Math.round(15 * u)}px "Hiragino Sans","Noto Sans JP","Noto Sans CJK JP","Yu Gothic Medium","Meiryo",sans-serif`; const w = Math.min(x.measureText(t).width, this.w * 0.6) + 18 * u, h = 26 * u, l = clamp(c.x - w / 2, 8, this.w - w - 8); x.fillStyle = '#FFFEFA'; x.fillRect(l, y, w, h); x.fillStyle = '#232320'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, l + w / 2, y + h / 2 + 1, w - 8); };
      if (c.kind === 'ring') { const r = c.r || 27; line(3, arc(r * u)); if (c.k > 0) line(2.5, arc((r + 118 * c.k) * u)); else line(5, arc(r * u)); }
      else if (c.kind === 'hit') { const G = c.tap.grade; if (c.age < 0.16) line(5, arc(27 * u)); c.x = this.w / 2; tag(G === 2 ? 'ぴったり' : c.tap.ms < 0 ? '早い' : '遅い', this.h * 0.2); }
      else if (c.kind === 'aim') { const r = 31 * u; line(2, arc(r)); x.lineWidth = 6; x.strokeStyle = c.left < 0.3 ? '#C9402F' : '#F4F1E8'; x.beginPath(); x.arc(c.x, c.y, r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c.left); x.stroke(); line(2, () => { x.beginPath(); x.moveTo(c.x - 7, c.y); x.lineTo(c.x + 7, c.y); x.moveTo(c.x, c.y - 7); x.lineTo(c.x, c.y + 7); }); const d = c.drag; if (d) line(4, () => { x.beginPath(); x.moveTo(d.x0, d.y0); x.lineTo(d.x, d.y); }); if (this.pin) { this.pin.hidden = !d; this.pin.style.left = `${this.px(c.pw)}%`; } }
    }
  }
  const PMAX = 4;
  root.GreatPlay = { app: new App(), Snd };
})(window);
