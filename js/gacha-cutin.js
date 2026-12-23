// 能力値ガチャのカットイン（タップしてから、バットを振る・投げるまでの間に入る絵）。見せ方だけで、抽選・確率・レア度には触らない。
// 段階（tier）ごとに、大きさ・入り方・抜け方・長さ・音を変える。色を見なくても、音がなくても、熱さが分かるようにする
//   blue（0.85秒）・green（1.1秒）：球場の画面の下に、細い帯。暗くしない
//   red（1.7秒）：球場の画面を斜めの板がふさぐ
//   gold（2.8秒）：いちど全部が暗くなり、金の扉が左右に開く。画面いっぱい。数字は十の位が先に止まる
//   rainbow（3.6秒）：いちど全部が暗くなり、7色の応援幕が1枚ずつ下りる。選手の全身が立ち、最後に「UR確定」の判（UR が決まっているときだけ）
// 画面を押すとすぐに終わる（赤・金・虹は、押し間違いを防ぐため出始めの0.3秒だけ受け付けない）。「演出を飛ばす」は、いつでも効く。
// 動かすのは transform・opacity・clip-path だけ。遅い端末では、枚数と動きを減らす（lite）
(function (root) {
  'use strict';
  const TIME = { blue: 850, green: 1100, red: 1700, gold: 2800, rainbow: 3600 };
  const OPEN = { gold: 620, rainbow: 1240 }; // 絵が開く瞬間。音楽はここまで静かにしておき、ここで切り替える
  const LEAVE = { blue: 140, green: 180, red: 210, gold: 360, rainbow: 430 }, GUARD = 300;
  const FLAGS = ['#b3281d', '#d9691a', '#dba91f', '#2f8049', '#2563a8', '#4a3f94', '#9c3a72'];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduced = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (cls, html) => { const e = document.createElement('div'); e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const once = f => { let done = !f; return () => { if (!done) { done = true; f(); } }; };
  const OUT = 'cubic-bezier(.16,1,.3,1)', IN = 'cubic-bezier(.7,0,.84,0)', SLAM = 'cubic-bezier(.2,1.25,.35,1)', HIT = 'cubic-bezier(.5,0,1,.6)';

  // ---------- 端末の速さ：直前の球場の動きで測る ----------
  let lite = false;
  const PICS = ['cut-batter', 'cut-batter-rim', 'cut-pitcher', 'cut-pitcher-rim'];
  function probe() {
    PICS.forEach(n => { new Image().src = `images/gacha/${n}.webp`; }); // カットインの絵を先に読んでおく
    const t = []; let last = 0, n = 0;
    const f = now => { if (last) t.push(now - last); last = now; if (++n < 46) requestAnimationFrame(f); else { t.sort((a, b) => a - b); lite = t[Math.floor(t.length / 2)] > 34; } };
    requestAnimationFrame(f);
  }

  // ---------- 押したとき ----------
  // カットインが消えたあとに、同じ指の「クリック」が下のボタンに届かないように、1回だけ止める
  function eatClick() {
    const f = e => { e.stopPropagation(); e.preventDefault(); off(); }, off = () => { document.removeEventListener('click', f, true); clearTimeout(t); }, up = () => setTimeout(off, 350);
    let t = setTimeout(off, 4000); document.addEventListener('click', f, true); ['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, up, { once: true, capture: true }));
  }
  // 画面・キー・「演出を飛ばす」を受ける。戻り値で外す
  function listen(box, o, guard, end) {
    const t0 = performance.now(), early = () => performance.now() - t0 < guard;
    const skip = () => { if (o.skip) o.skip(); end(); };
    box.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target.closest('.gc-skip')) { eatClick(); skip(); return; } e.preventDefault(); if (early()) return; eatClick(); end(); });
    box.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('.gc-skip')) skip(); });
    const key = e => { if (!['Space', 'Enter', 'Escape'].includes(e.code)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') skip(); else if (!early()) end(); };
    root.addEventListener('keydown', key, true); const w = setInterval(() => { if (o.skipped()) end(); }, 40);
    return () => { root.removeEventListener('keydown', key, true); clearInterval(w); };
  }
  const SKIP = '<button type="button" class="gc-skip">演出を飛ばす</button>';

  // ---------- 音：ページの音の部品（sfx）と同じ鳴らし方。途中でまとめて止められるように、つまみを1つ通す ----------
  function voice(s) {
    const none = { tone() {}, noise() {}, stop() {} }; try { s.init(); } catch (e) { return none; } const c = s.ctx; if (!s.enabled || !c) return none;
    const bus = c.createGain(); bus.connect(c.destination); let off = false;
    const env = (v, t, d) => { const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); g.connect(bus); return g; };
    return {
      tone(f, f2, d, type, v, at = 0) { if (off) return; const t = c.currentTime + at, q = c.createOscillator(); q.type = type; q.frequency.setValueAtTime(f, t); if (f2) q.frequency.exponentialRampToValueAtTime(f2, t + d); q.connect(env(v, t, d)); q.start(t); q.stop(t + d + .02); },
      noise(d, f, v, type = 'bandpass', at = 0) { if (off) return; const t = c.currentTime + at, n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), h = b.getChannelData(0); for (let i = 0; i < n; i++) h[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * .45)); const q = c.createBufferSource(), k = c.createBiquadFilter(); q.buffer = b; k.type = type; k.frequency.setValueAtTime(f, t); q.connect(k).connect(env(v, t, d)); q.start(t); },
      stop() { if (off) return; off = true; const t = c.currentTime; bus.gain.setValueAtTime(1, t); bus.gain.linearRampToValueAtTime(0, t + .06); setTimeout(() => bus.disconnect(), 150); }
    };
  }
  const seq = (s, list) => list.forEach(a => s.tone(...a));
  // 数字の歯車。止まる瞬間にだけ、少し高い音
  const gears = (s, from, to, n) => { for (let i = 0; i < n; i++) s.tone(860 - i * 16, null, .035, 'square', .045, from + (to - from) * i / n); };
  // 小さいスピーカーでも聞こえるように、低い音には中くらいの音と短い雑音を重ねる
  const thump = (s, f, at, v = 1) => { s.tone(f, f * .62, .18, 'sine', .5 * v, at); s.tone(f * 3.4, f * 3, .16, 'triangle', .13 * v, at); s.noise(.05, 700, .11 * v, 'bandpass', at); };
  const SOUND = {
    blue(s) { seq(s, [[392, null, .09, 'triangle', .14, 0], [523, null, .12, 'triangle', .12, .08]]); },
    green(s) { s.noise(.12, 1400, .09); seq(s, [[392, null, .1, 'triangle', .16, 0], [523, null, .1, 'triangle', .16, .09], [784, null, .2, 'triangle', .16, .18]]); },
    // 風を切る → 板がぶつかる → 数字 → ランクの札
    red(s) { s.noise(.18, 900, .2, 'bandpass', .02); seq(s, [[110, 42, .32, 'sine', .5, .2], [220, 70, .16, 'sawtooth', .14, .2], [349, null, .3, 'sawtooth', .1, .25], [523, null, .34, 'sawtooth', .1, .25], [698, null, .3, 'triangle', .12, .25], [150, 50, .16, 'triangle', .36, .48]]); s.noise(.08, 1500, .14, 'bandpass', .2); },
    // 静けさ → 扉が開く → 歯車（十の位・一の位）→ 着地
    gold(s) { thump(s, 58, .1, .8); s.noise(.6, 4200, .13, 'highpass', .6); seq(s, [[92, 34, .5, 'sine', .55, .7], [262, null, .9, 'sawtooth', .09, .68], [392, null, .9, 'sawtooth', .09, .68], [523, null, 1, 'triangle', .14, .68]]); gears(s, .88, 1.46, 11); seq(s, [[196, 98, .1, 'triangle', .26, 1.2], [130, 44, .24, 'sine', .5, 1.5], [784, null, .5, 'triangle', .15, 1.52], [1046, null, .6, 'triangle', .13, 1.58]]); s.noise(.07, 1500, .14, 'bandpass', 1.5); },
    // 鼓動2回 → 応援幕が1枚ずつ（音階が上がる）→ 選手が立つ → 歯車 → 判 → 余韻
    rainbow(s, tell) { thump(s, 62, .02); thump(s, 56, .2, .8); [262, 294, 330, 349, 392, 440, 494].forEach((f, i) => { s.tone(f, null, .22, 'triangle', .17, .4 + i * .055); s.tone(f * 2, null, .16, 'sine', .08, .4 + i * .055); }); s.noise(.9, 4600, .16, 'highpass', 1.02); seq(s, [[96, 34, .5, 'sine', .6, 1.2], [262, null, 1.1, 'sawtooth', .08, 1.22], [392, null, 1.1, 'sawtooth', .08, 1.22], [523, null, 1.2, 'sawtooth', .08, 1.22], [784, null, 1, 'triangle', .13, 1.22], [1046, null, 1.1, 'triangle', .12, 1.22]]); gears(s, 1.38, 1.9, 10); seq(s, [[196, 98, .1, 'triangle', .26, 1.66], [130, 44, .24, 'sine', .5, 1.92], [150, 46, .22, 'triangle', .55, 2.18]]); s.noise(.09, 1300, .2, 'bandpass', 2.18); if (!tell) seq(s, [[784, null, .16, 'triangle', .16, 2.26], [1046, null, .16, 'triangle', .16, 2.36], [1568, null, .8, 'triangle', .15, 2.46]]); },
    slash(s) { s.noise(.16, 2600, .18); }, mitt(s) { s.tone(190, 60, .1, 'triangle', .4, .2); s.noise(.08, 900, .26, 'bandpass', .2); }, rise(s) { s.noise(.38, 1900, .13); }
  };

  // ---------- 中身の部品 ----------
  // 数字の歯車（金・虹）：左の位から順に止まり、最後の位だけ長く回る。止まる前に答えが見えないよう、別の数から回し始める
  const unit = p => (p.kmh ? '<small>km/h</small>' : '');
  const reel = p => { const a = [...String(p.kmh || p.val)]; return a.map((d, i) => `<span class="gc-reel" style="--t:${i === a.length - 1 ? 620 : 240 + i * 100}ms"><i>${Array.from({ length: 10 }, (_, k) => (+d + 4 + k) % 10).join('<br>')}<br>${d}</i></span>`).join('') + unit(p); };
  const rankTag = r => `<b class="gc-rank" style="background:${r.hex};color:${r.rank === 'S' || r.rank === 'D' || r.rank === 'E' ? '#14161b' : '#fff'}">${r.rank}</b>`;
  // 名前は1行。長いときは、文字数（--n）に合わせて CSS で小さくする
  const who = p => `<div class="gc-name"><b style="--n:${[...p.name].length}">${esc(p.name)}</b><span>${esc(p.team || '')}</span></div>`;
  // 金の背景：球場の照明塔と客席（面だけの絵）
  const TOWER = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-3 0h6l5 190h-16z"/><path d="M-34-46h68v46h-68z"/>${[0, 1, 2].map(r => [0, 1, 2, 3, 4].map(c => `<circle cx="${-26 + c * 13}" cy="${-37 + r * 14}" r="4.600" class="l"/>`).join('')).join('')}</g>`;
  const PARK = `<svg class="gc-park" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice">${TOWER(112, 92, .8)}${TOWER(300, 70, .92)}<path d="M0 214C90 176 310 168 400 196V300H0z"/></svg>`;
  const FIG = '<div class="gc-fig"><i></i><u></u></div>', FLAG = `<div class="gc-flags">${FLAGS.map(c => `<i style="--c:${c}"></i>`).join('')}</div>`;

  // 1回ぶん。o：{ tier, mode（batter/pitcher）, part（name・team・label・val・kmh）, rank（rank・hex）, stage（球場の画面）, sfx,
  //   skipped（飛ばすボタンが押されたか）, skip（飛ばす）, open（絵が開いた瞬間に呼ぶ。金・虹）, tell（確定の知らせ。札や判が押される瞬間に呼ぶ） }
  function play(o) {
    const { tier, mode, part: p, rank: r } = o, full = tier === 'gold' || tier === 'rainbow', T = TIME[tier], calm = reduced(), s = voice(o.sfx), opened = once(o.open), told = once(o.tell);
    const box = el(`gc gc-${tier} ${mode} ${full ? 'full' : ''} ${lite ? 'lite' : ''} ${calm ? 'calm' : ''}`);
    const num = `<div class="gc-num ${p.kmh ? 'kmh' : ''}">${full ? reel(p) : `<span class="gc-cnt">${p.kmh || p.val}</span>${unit(p)}`}</div>`, hd = `<div class="gc-hd">${rankTag(r)}<em>${esc(p.label)}</em></div>`;
    const wrap = html => `<div class="gc-shade"></div>${tier === 'gold' ? `<div class="gc-pre">${esc(p.label)}</div>` : ''}<div class="gc-clip"><div class="gc-panel">${html}</div></div>${full ? SKIP : ''}`, plate = tag => `<div class="gc-plate">${who(p)}<span class="gc-tag">${tag}</span></div>`;
    box.innerHTML = {
      blue: () => `<div class="gc-bar">${rankTag(r)}<div class="gc-l"><em>${esc(p.label)}</em>${who(p)}</div>${num}</div>`,
      green: () => `<div class="gc-bar"><div class="gc-cut">${FIG}</div><div class="gc-l">${hd}${who(p)}</div>${num}</div>`,
      red: () => wrap(`<div class="gc-bg"></div>${FIG}<div class="gc-txt">${hd}${num}</div>${plate('チャンス')}`),
      gold: () => wrap(`<div class="gc-bg"></div>${PARK}${FIG}<div class="gc-txt">${hd}${num}</div>${plate('大チャンス')}`),
      rainbow: () => wrap(`${FLAG}${FIG}<div class="gc-seal">UR<br>確定</div><div class="gc-deck"><div class="gc-txt">${hd}${num}</div>${who(p)}</div>`)
    }[tier]();
    (full ? document.body : o.stage).appendChild(box);

    const timers = [], at = (ms, f) => timers.push(setTimeout(f, ms)), $ = q => box.querySelector(q);
    const an = (q, k, dur, delay = 0, ease = OUT) => { const e = typeof q === 'string' ? $(q) : q; if (e) e.animate(k, { duration: calm ? 1 : dur, delay: calm ? 0 : delay, easing: ease, fill: 'both' }); };
    const dir = mode === 'batter' ? -1 : 1; // 打者は左から、投手は右から入る
    const shake = (px, delay) => { const e = $('.gc-panel'); if (e && !lite && !calm) e.animate([{ translate: '0 0' }, { translate: `${px}px ${-px * .6}px` }, { translate: `${-px * .7}px ${px * .5}px` }, { translate: `${px * .35}px 0` }, { translate: '0 0' }], { duration: 240, delay }); };
    const count = (from, ms, delay) => { const e = $('.gc-cnt'), to = p.kmh || p.val, n = 9; if (!e || calm) return; e.textContent = to - from; for (let i = 1; i <= n; i++) at(delay + ms * i / n, () => { e.textContent = Math.round(to - from * (1 - i / n)); }); };
    const up = [{ transform: 'translateY(20px)', opacity: 0 }, { transform: 'none', opacity: 1 }], stamp = (z, a) => [{ transform: `scale(${z}) rotate(${a * 2.6}deg)`, opacity: 0 }, { transform: `scale(1) rotate(${a}deg)`, opacity: 1 }];

    if (tier === 'blue') {
      an('.gc-bar', [{ clipPath: dir < 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }], 170);
    } else if (tier === 'green') {
      an('.gc-bar', [{ transform: `translateX(${dir * 104}%) skewY(-3deg)` }, { transform: 'translateX(0) skewY(-3deg)' }], 240);
      an('.gc-fig', [{ transform: `translateX(${dir * 60}px)` }, { transform: 'none' }], 520, 60); count(8, 260, 140);
    } else if (tier === 'red') { // 板は加速して入り、急に止まる
      an('.gc-shade', [{ opacity: 0 }, { opacity: 1 }], 120);
      an('.gc-clip', [{ transform: `translateX(${dir * 118}%)` }, { transform: 'none' }], 180, 30, HIT); shake(10, 210);
      an('.gc-fig', [{ transform: `translateX(${dir * 130}px)` }, { transform: `translateX(${dir * 14}px)`, offset: .2 }, { transform: 'none' }], 1600, 60, 'linear');
      an('.gc-txt em', up, 170, 220); an('.gc-num', [{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200, 260, SLAM); an('.gc-plate', [{ transform: `translateX(${-dir * 110}%)` }, { transform: 'none' }], 240, 330);
      an('.gc-rank', stamp(2.2, 0), 180, 440, SLAM); an('.gc-tag', [{ opacity: 0 }, { opacity: 1 }], 120, 560); shake(5, 500);
    } else if (tier === 'gold') {
      an('.gc-shade', [{ opacity: 0 }, { opacity: 1 }], 160);
      an('.gc-pre', [{ opacity: 0, transform: 'scale(1.25)' }, { opacity: 1, transform: 'scale(1)' }], 260, 130); at(860, () => { const e = $('.gc-pre'); if (e) e.remove(); });
      an('.gc-clip', [{ clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0 0 0 0)' }], 250, OPEN.gold - 20, 'cubic-bezier(.5,0,.2,1)'); shake(12, 750);
      an('.gc-fig', [{ transform: `scale(1.26) translateX(${dir * 26}px)` }, { transform: `scale(1.04) translateX(${dir * 5}px)`, offset: .2 }, { transform: 'none' }], 1900, 600, 'linear');
      box.style.setProperty('--roll', '870ms'); an('.gc-num', [{ opacity: 0 }, { opacity: 1 }], 60, 860); an('.gc-txt em', up, 200, 780); an('.gc-plate', [{ transform: 'translateY(110%)' }, { transform: 'none' }], 280, 1020);
      an('.gc-rank', stamp(2.4, -5), 200, 1490, SLAM); shake(8, 1520); an('.gc-tag', [{ opacity: 0 }, { opacity: 1 }], 140, 1620); at(1540, told);
    } else {
      an('.gc-shade', [{ opacity: 0 }, { opacity: 1 }], 200);
      box.querySelectorAll('.gc-flags i').forEach((f, i) => an(f, [{ transform: 'translateY(-103%)' }, { transform: 'none' }], lite ? 220 : 300, 320 + (lite ? 0 : i * 55), 'cubic-bezier(.3,0,.2,1)'));
      an('.gc-fig', [{ transform: 'translateY(158%)' }, { transform: 'none' }], 250, 1000, 'cubic-bezier(.3,.6,.4,1)'); an('.gc-fig i', [{ transform: 'scale(1.07)' }, { transform: 'none' }], 2500, 1000, 'cubic-bezier(.2,.5,.4,1)'); an('.gc-fig u', [{ transform: 'scale(1.07)' }, { transform: 'none' }], 2500, 1000, 'cubic-bezier(.2,.5,.4,1)'); shake(13, 1230);
      box.style.setProperty('--roll', '1370ms'); an('.gc-deck', [{ transform: 'translateY(105%)' }, { transform: 'none' }], 260, 1150); an('.gc-num', [{ opacity: 0 }, { opacity: 1 }], 60, 1360); an('.gc-deck em', up, 200, 1300); an('.gc-deck .gc-name', up, 220, 1420);
      an('.gc-rank', stamp(2.4, -5), 200, 1920, SLAM); an('.gc-seal', stamp(2.8, -11), 200, 2110, SLAM); shake(9, 2170); at(2200, told);
    }
    if (full) at(calm ? 0 : OPEN[tier], opened);
    SOUND[tier](s, o.tell);

    return new Promise(res => {
      let over = false; const kill = () => { box.remove(); res(); };
      // 終わり方：赤と金の打者はバットの軌道で板が切れ、投手は球がミットに収まる。虹は応援幕が1枚ずつ上がる
      const leave = fast => {
        if (over) return; over = true; timers.forEach(clearTimeout); unbind(); const d = fast ? 110 : LEAVE[tier]; if (!o.skipped()) { if (full) opened(); told(); }
        if (fast || calm) s.stop();
        const go = (e, k, ms, delay = 0, ease = IN) => e && e.animate(k, { duration: ms, delay, easing: ease, fill: 'both' });
        if (calm || fast || tier === 'blue' || tier === 'green') { go(box, [{ opacity: 1 }, { opacity: 0 }], d, 0, 'linear'); setTimeout(kill, d); return; }
        const pn = $('.gc-panel'), sh = $('.gc-shade'), sk = $('.gc-skip'); if (sk) sk.remove();
        if (tier === 'rainbow') {
          sh.style.display = 'none'; ['.gc-deck', '.gc-fig', '.gc-seal'].forEach(q => $(q).animate([{ translate: '0 0' }, { translate: '0 105vh' }], { duration: 260, easing: IN, fill: 'both' }));
          box.querySelectorAll('.gc-flags i').forEach((f, i) => go(f, [{ transform: 'none' }, { transform: 'translateY(-104%)' }], 160, i * 45)); SOUND.rise(s);
        } else {
          const hold = tier === 'gold' ? 120 : 0, ms = d - hold; go(sh, [{ opacity: 1 }, { opacity: 0 }], ms, hold, 'linear');
          if (mode === 'batter') {
            const twin = pn.cloneNode(true), y = tier === 'red' ? ['0 9%,100% 0', '100% 91%,0 100%'] : ['0 0,100% 0', '100% 100%,0 100%']; twin.classList.add('still'); pn.parentNode.appendChild(twin);
            pn.style.clipPath = `polygon(${y[0]},100% 38.4%,0 62.4%)`; twin.style.clipPath = `polygon(0 62%,100% 38%,${y[1]})`;
            go(pn, [{ transform: 'none' }, { transform: 'translate(-9%,-108%) rotate(-7deg)' }], ms, hold); go(twin, [{ transform: 'none' }, { transform: 'translate(9%,108%) rotate(-7deg)' }], ms, hold); setTimeout(() => SOUND.slash(s), hold);
          } else {
            const b = box.getBoundingClientRect(), c = $('.gc-clip').getBoundingClientRect(), z = o.stage.getBoundingClientRect(), x = z.left + z.width / 2, y = z.top + z.height * .52, ball = el('gc-ball'); ball.style.left = x - b.left + 'px'; ball.style.top = y - b.top + 'px'; box.appendChild(ball);
            const q = `${x - c.left}px ${y - c.top}px`, R = Math.hypot(c.width, c.height) * .8; $('.gc-clip').animate([{ clipPath: `circle(${R}px at ${q})` }, { clipPath: `circle(24px at ${q})`, offset: .82 }, { clipPath: `circle(0px at ${q})` }], { duration: ms, delay: hold, easing: 'cubic-bezier(.5,0,.8,.7)', fill: 'both' });
            go(ball, [{ transform: 'scale(5)', opacity: 0 }, { transform: 'scale(2.4)', opacity: 1, offset: .45 }, { transform: 'scale(1)', opacity: 1, offset: .82 }, { transform: 'scale(.1)', opacity: 1 }], ms, hold, 'linear'); setTimeout(() => SOUND.mitt(s), Math.max(0, d - 230));
          }
        }
        setTimeout(kill, d);
      };
      const unbind = listen(box, o, full || tier === 'red' ? GUARD : 0, () => leave(true));
      at(calm ? Math.min(T, 1400) : T - LEAVE[tier], () => leave(false));
    });
  }

  // 監督リクエストのカットイン。赤（1.5秒）＝通るかどうかはこれから。後ろの掲示板が透ける。虹（2.1秒）＝必ず入れ替わる。応援幕で画面をふさぐ
  // o：{ rainbow, img, quote, sfx, skipped, skip }
  function manager(o) {
    const rb = o.rainbow, T = rb ? 2100 : 1500, calm = reduced(), s = voice(o.sfx), on = rb ? 420 : 60;
    const box = el(`gc full gm ${rb ? 'gm-rainbow' : 'gm-red'} ${lite ? 'lite' : ''}`, `<div class="gc-shade"></div>${rb ? FLAG : ''}<div class="gm-in"><div class="gm-pic"><img src="${o.img}" alt=""></div><div class="gm-t"><b>監督、リクエスト！</b><span>${esc(o.quote)}</span></div><div class="gm-odds">${rb ? '能力の入れ替え、確定' : '通れば、能力が上がる'}</div></div>${SKIP}`);
    document.body.appendChild(box); const an = (q, k, d, delay = 0, ease = OUT) => { const e = typeof q === 'string' ? box.querySelector(q) : q; if (e) e.animate(k, { duration: calm ? 1 : d, delay: calm ? 0 : delay, easing: ease, fill: 'both' }); };
    an('.gc-shade', [{ opacity: 0 }, { opacity: 1 }], 120); if (rb) box.querySelectorAll('.gc-flags i').forEach((f, i) => an(f, [{ transform: 'translateY(-103%)' }, { transform: 'none' }], 260, 30 + (lite ? 0 : i * 45), 'cubic-bezier(.3,0,.2,1)'));
    an('.gm-pic', [{ clipPath: 'inset(50% 0 50% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 220, on, 'cubic-bezier(.6,0,.1,1)'); an('.gm-pic img', [{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], T, on, 'cubic-bezier(.1,.6,.3,1)');
    an('.gm-t', [{ transform: 'translateX(-105%)' }, { transform: 'none' }], 220, on + 150); an('.gm-odds', [{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200, on + 430, SLAM);
    const a = on / 1000; if (rb) [262, 294, 330, 349, 392, 440, 494].forEach((f, i) => s.tone(f, null, .18, 'triangle', .16, .03 + i * .045)); thump(s, 100, a + .05); (rb ? [523, 784, 1046] : [349, 415, 523]).forEach(f => s.tone(f, null, .5, 'sawtooth', .08, a + .1)); s.tone(150, 50, .16, 'triangle', .42, a + .46); if (rb) [784, 1046].forEach((f, i) => s.tone(f, null, .5, 'triangle', .15, a + .58 + i * .1));
    return new Promise(res => {
      let over = false; const end = fast => {
        if (over) return; over = true; clearTimeout(tm); unbind(); const d = fast ? 90 : 160; if (fast || calm) s.stop();
        if (fast || calm) box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: d, fill: 'forwards' });
        else { box.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(50% 0 50% 0)' }], { duration: d, easing: IN, fill: 'forwards' }); s.noise(.12, 1100, .14); }
        setTimeout(() => { box.remove(); res(); }, d);
      };
      const unbind = listen(box, o, GUARD, () => end(true)), tm = setTimeout(() => end(false), (calm ? Math.min(T, 1400) : T) - 160);
    });
  }

  root.GachaCutin = { play, manager, probe, TIME, OPEN, get lite() { return lite; }, set lite(v) { lite = !!v; } };
})(window);
