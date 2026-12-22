// ドラフト候補ガチャ（draft-candidate.html）の画面の動き。1つのページの中で画面を順に切り替える（1画面に出す情報は1つか2つ）。
// 計算は js/scout-core.js、ドラフト会議の指名は js/scout-draft-engine.js、1年の成績は js/gacha-core.js、シェアの画像は js/scout-share.js
// ・遊んでいる途中の状態（run）は、画面を変えるたびに localStorage に置く。抽選やドラフトの結果は見せる前に決めて入れてあるので、
//   読み直しても「戻る」を押しても、結果は変わらず続きから始まる
(function () {
  'use strict';
  const SC = window.ScoutCore, GC = window.GachaCore, Engine = window.ScoutDraftEngine, Safety = window.PickCardSafety;
  const $ = id => document.getElementById(id);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nameHTML = n => esc(n).replace(/・/g, '・<wbr>');
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const store = {
    get(k, area = localStorage) { try { return JSON.parse(area.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v, area) { try { (area || localStorage).setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* 消せなくても続ける */ } }
  };

  // ---------- 効果音（短い音だけ。曲は流さない） ----------
  const sfx = {
    on: store.get('dt9_scout_sound_v1') !== false, ctx: null,
    init() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!this.ctx && AC) this.ctx = new AC();
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      } catch (e) { /* 音が出なくても続ける */ }
    },
    tone(f, f2, dur, type = 'triangle', vol = 0.2, delay = 0) {
      if (!this.on || !this.ctx) return;
      try {
        const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(f, t);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
      } catch (e) { /* 音が出なくても続ける */ }
    },
    tick() { this.tone(750, 320, 0.03, 'triangle', 0.06); },
    stamp(big) { this.tone(big ? 150 : 195, 48, big ? 0.19 : 0.13, 'triangle', big ? 0.34 : 0.22); if (big) this.tone(880, 1320, 0.16, 'sine', 0.14, 0.05); },
    letter() { this.tone(660, 990, 0.12, 'sine', 0.13); },
    call() { this.tone(520, null, 0.16, 'triangle', 0.13); },
    rewrite() { this.tone(180, 1480, 0.38, 'sawtooth', 0.12); },
    drum() { for (let i = 0; i < 22; i++) this.tone(120, 60, 0.07, 'triangle', 0.1 + i * 0.006, i * 0.06); },
    omen() { this.tone(70, 62, 1.3, 'sine', 0.3); this.tone(140, 118, 1.3, 'triangle', 0.1); },
    rush() { for (let i = 0; i < 7; i++) this.tone(520 + i * 130, 760 + i * 150, 0.12, 'sawtooth', 0.1, i * 0.07); [1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, null, 0.5, 'triangle', 0.18, 0.5 + i * 0.06)); },
    heart() { [0, 0.95].forEach(d => { this.tone(62, 38, 0.13, 'sine', 0.5, d); this.tone(56, 36, 0.16, 'sine', 0.36, d + 0.2); }); },
    read() { this.tone(392, null, 0.1, 'sine', 0.12); this.tone(523, null, 0.16, 'sine', 0.1, 0.09); },
    ring() { [0, 0.75].forEach(d => { for (let i = 0; i < 9; i++) this.tone(i % 2 ? 1480 : 1180, null, 0.045, 'square', 0.045, d + i * 0.055); }); },
    seat() { this.tone(130, 70, 0.1, 'triangle', 0.16); },
    // ざらっとした音。長さ・高さ・鋭さ・大きさ・立ち上がり
    noise(dur, freq, q, vol, delay = 0, up = 0.01) {
      if (!this.on || !this.ctx) return;
      try {
        const c = this.ctx, t = c.currentTime + delay, n = c.createBufferSource(), b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), x = b.getChannelData(0), f = c.createBiquadFilter(), g = c.createGain();
        for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
        f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + up); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        n.buffer = b; n.connect(f).connect(g).connect(c.destination); n.start(t); n.stop(t + dur);
      } catch (e) { /* 音が出なくても続ける */ }
    },
    cheer() { this.noise(1.9, 620, 0.7, 0.32, 0, 0.25); }, // 壁の向こうの歓声：こもったざわめき
    pen() { this.noise(0.2, 3100, 1.4, 0.2, 0, 0.05); this.noise(0.2, 3700, 1.4, 0.18, 0.24, 0.05); },
    lights() { [0, 0.26].forEach(d => { this.tone(95, 32, 0.3, 'triangle', 0.45, d); this.noise(0.12, 900, 1, 0.16, d); }); },
    // 大勢の足音が近づいてくる
    mob() { for (let i = 0; i < 26; i++) { const d = i * 0.055, v = 0.06 + i * 0.013; this.tone(88 + (i % 3) * 14, 44, 0.07, 'sine', v, d); if (i % 2) this.tone(210 + (i % 5) * 30, 90, 0.04, 'triangle', v * 0.35, d + 0.02); } },
    shutter() { [0, 0.09, 0.2, 0.27, 0.41, 0.5, 0.66, 0.74].forEach(d => { this.tone(3200, 1500, 0.025, 'square', 0.05, d); this.tone(1900, 800, 0.03, 'square', 0.04, d + 0.03); }); this.tone(130, 45, 0.5, 'sawtooth', 0.2); },
    push() { [0, 0.34, 0.68].forEach(d => { this.tone(74, 46, 0.16, 'sine', 0.42, d); this.tone(62, 40, 0.14, 'sine', 0.3, d + 0.14); }); },
    whistle() { this.tone(2300, 2380, 0.5, 'sine', 0.13); this.tone(2380, 2300, 0.4, 'sine', 0.1, 0.1); },
    hit() { this.tone(180, 40, 0.5, 'sawtooth', 0.22); this.tone(90, 35, 0.6, 'sine', 0.35); },
    spin() { for (let i = 0; i < 9; i++) this.tone(300 + i * 40, 160, 0.09, 'triangle', 0.09, i * 0.09); this.tone(110, 45, 0.4, 'sine', 0.4, 0.86); },
    miss() { this.tone(330, 160, 0.5, 'sine', 0.18); },
    fanfare() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, null, 0.48, 'triangle', 0.2, i * 0.075)); }
  };

  // ---------- 決まった言葉 ----------
  const BATTER_POS = ['捕手', '一塁', '二塁', '三塁', '遊撃', '左翼', '中堅', '右翼', 'DH'];
  const PITCHER_ROLES = ['先発', '中継ぎ', '抑え'];
  const HANDS = ['右投右打', '右投左打', '左投左打', '左投右打', '右投両打'];
  const backOfRun = () => (run.back === undefined ? BackName.of(run.name).text : run.back); // 背ネーム（前の版の記録には入っていない）
  const posLabel = p => (['一塁', '二塁', '三塁', '遊撃', '左翼', '中堅', '右翼'].includes(p) ? p + '手' : p);
  const STAGE = {
    hs: { when: '高校3年', school: '高校', age: 18, next: 'univ', go: '大学に進学する', years: 4 },
    univ: { when: '大学4年', school: '大学', age: 22, next: 'indie', go: '社会人野球に進む', years: 3 },
    indie: { when: '社会人3年目', school: '社会人', age: 25, next: 'dokuritsu', go: '独立リーグに進む', years: 1 },
    dokuritsu: { when: '独立リーグ', school: '独立リーグ', age: 26, next: null, years: 1 }
  };
  // 球団の色は AIドラフト本編（index.html の TEAM_STYLE）と同じ
  const TEAM = {
    '巨人': ['#f97316', '#fff'], '阪神': ['#eab308', '#111827'], 'DeNA': ['#0ea5e9', '#fff'], 'ヤクルト': ['#22c55e', '#fff'], '中日': ['#2563eb', '#fff'], '広島': ['#dc2626', '#fff'],
    'オリックス': ['#0f172a', '#fff'], 'ロッテ': ['#6b7280', '#fff'], 'ソフトバンク': ['#fde047', '#111827'], '楽天': ['#9f1239', '#fff'], '日本ハム': ['#7dd3fc', '#111827'], '西武': ['#06b6d4', '#fff']
  };
  const teamCss = n => { const c = TEAM[n] || ['#334155', '#fff']; return `background:${c[0]};color:${c[1]}`; };
  const cats = m => (m === 'batter' ? GC.BAT_CATS : GC.PIT_CATS);
  const valText = p => (p.kmh ? `${p.kmh}km/h` : String(p.val));
  const valHTML = p => (p.kmh ? `${p.kmh}<small>km/h</small>` : String(p.val));

  // ---------- 状態 ----------
  const RUN_KEY = 'dt9_scout_run_v1';
  let data = null, realNames = null;
  let form = { mode: 'batter', name: '', back: '', backMine: false, position: '遊撃', hand: '右投左打', focus: 'pow' };
  let run = null;           // 遊んでいる1人分
  let screen = 'setup1';    // 今の画面
  let backTo = 'setup1';    // スクラップ帳を開く前の画面
  let token = 0;            // 画面を変えたら増やす。前の画面の演出はこれを見て止まる
  let hurry = null;         // 演出の待ち時間を今すぐ終わらせる関数
  const save = () => { if (run) { run.screen = screen === 'collection' ? backTo : screen; store.set(RUN_KEY, run); } };
  function track(name) { try { if (typeof gtag === 'function') gtag('event', name); } catch (e) { /* 記録できなくても続ける */ } }

  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 待つ。画面をタップすると、その待ちだけ短くなる
  function wait(ms) {
    return new Promise(res => {
      const end = () => { clearTimeout(t); if (hurry === end) hurry = null; res(); };
      const t = setTimeout(end, ms); hurry = end;
    });
  }

  // ---------- 名前 ----------
  function nameProblem(raw) {
    if (!raw) return null;
    const r = Safety.check(raw, realNames);
    return r === 'real_name' ? '実在の選手名は使えません' : r === 'banned_word' ? '使えない言葉が含まれています' : null;
  }
  // 背ネーム：名前から自動で入れる。自分で直したら、名前を変えるまでそのまま
  function fillBack() {
    const b = BackName.of(form.name); form.back = b.text; form.backMine = false; $('backInput').value = b.text;
    const n = $('backNote'); n.hidden = b.sure; n.textContent = b.text ? '読みは推測です。ちがうときは直せます' : '読めない漢字があります。ローマ字で入れてください';
  }
  function randomName(mode) {
    for (let i = 0; i < 20; i++) { const n = GachaNames.random(mode); if (!Safety.check(n, realNames) && Safety.countChars(n) <= 12) return n; }
    return '神宮 太郎';
  }

  // ---------- 1人分の計算 ----------
  const trendOf = (stage = run.stage) => SC.TRENDS.find(t => t.key === run.trends[stage]) || SC.TRENDS[0];
  function inquiry() {
    return SC.computeInquiry({ mode: run.mode, data, parts: run.parts, stageKey: run.stage, focusKey: run.focus, position: run.position, handedness: run.hand, trend: trendOf(), seed: run.seed, penalty: run.penalty });
  }
  const newSeed = () => Math.floor(Math.random() * 100000) + 1;
  function otherTrend(key) { return pick(SC.TRENDS.filter(t => t.key !== key)).key; }
  function startRun() {
    const hs = pick(SC.TRENDS).key, univ = otherTrend(hs), indie = otherTrend(univ), dokuritsu = otherTrend(indie);
    const name = form.name || randomName(form.mode);
    run = { v: 3, mode: form.mode, name, back: form.name || form.backMine ? form.back.trim() : BackName.of(name).text, position: form.position, hand: form.hand, focus: form.focus,
      stage: 'hs', path: ['hs'], seed: newSeed(), shot: Math.random() < 0.5 ? 0 : 1, trends: { hs, univ, indie, dokuritsu }, penalty: 0, entryAge: null, bound: 'any', revenge: false, boost: false };
    run.parts = SC.rollStageParts(run.mode, data, 'hs', run.focus, false);
    run.before = null; run.rolled = null; run.rollDone = false; run.lettersDone = false; run.hasRoll = true;
    track('scout_play');
    Engine.load().catch(() => {}); // ドラフト会議で使う AIドラフトと、写真を先に読み込んでおく
    preloadPhotos();
    go('roll');
  }
  // 次の進路へ：能力を新しく引く。このあと「入れ替える能力」の画面で、前の能力とどれを入れ替えるかを選ぶ
  function moveStage(focus) {
    const next = STAGE[run.stage].next;
    run.before = run.parts; run.stage = next; run.path.push(next); run.focus = focus;
    if (next === 'dokuritsu') run.trends.dokuritsu = otherTrend(run.trends.dokuritsu);
    run.rolled = SC.rollStageParts(run.mode, data, next, focus, run.boost);
    // はじめは、上がり幅の大きい順に選んでおく。全部入れ替えた方が強いときは「全部」
    const max = SC.STAGE_META[next].maxSwaps;
    run.swap = run.before.map((b, i) => ({ i, d: run.rolled[i].val - b.val })).sort((a, b) => b.d - a.d).slice(0, max).map(x => x.i);
    run.swapAll = GC.scoreOf(run.rolled) > GC.scoreOf(SC.swapParts(run.before, run.rolled, run.swap));
    run.parts = swapped(); run.rollDone = false; run.lettersDone = false; run.hasRoll = true;
    run.boost = false; run.bound = 'any'; run.draft = null; run.result = null; run.entryAge = null;
    go('roll');
  }
  const swapped = () => (run.swapAll ? run.rolled : SC.swapParts(run.before, run.rolled, run.swap));
  // 縛りで断った：独立リーグで1年待ち、能力はそのままで翌年のドラフトへ
  function waitOneYear() {
    run.entryAge = (run.entryAge || STAGE[run.stage].age) + 1;
    run.stage = 'dokuritsu'; run.path.push('dokuritsu'); run.trends.dokuritsu = otherTrend(run.trends.dokuritsu);
    run.penalty = SC.TUNE.boundMissPenalty; run.revenge = true; run.boost = false; run.seed = newSeed();
    run.bound = 'any'; run.draft = null; run.result = null; run.lettersDone = false; run.hasRoll = false; run.before = null; run.rolled = null;
    go('letters');
  }
  function playerOf() {
    const avg = GC.scoreOf(run.parts), rar = SC.rarityOf(run.mode, avg);
    return { mode: run.mode, name: run.name, position: run.position, handedness: run.hand, career: run.stage, entryAge: run.entryAge || undefined, draftBound: run.bound,
      careerPathLabel: run.path.map(k => SC.STAGE_META[k].short).join('→'), careerShort: SC.STAGE_META[run.stage].short,
      finalParts: run.parts, finalAvg: avg, rarity: rar, epithet: GC.epithet(run.mode, run.parts, run.position),
      draftResult: run.result && run.result.kind === 'pro' ? run.result : null, isRevengeSuccess: run.revenge };
  }

  // ---------- 画面の切り替えと「戻る」 ----------
  const PHASE = { setup1: 0, setup2: 0, roll: 1, swap: 1, letters: 2, course: 3, trend: 3, bound: 3, advance: 3, draft: 4, paper: 4, result: 4, season: 5, legend: 5, career: 5, finish: 5, collection: -1 };
  function backOf(s) {
    switch (s) {
      case 'setup2': return 'setup1';
      case 'swap': return 'roll';
      case 'letters': return run.rolled ? 'swap' : run.hasRoll ? 'roll' : null;
      case 'course': return 'letters';
      case 'trend': case 'bound': return 'course';
      case 'advance': return run.result ? 'result' : 'course';
      case 'season': return 'result';
      case 'legend': return 'season';
      case 'career': return 'season';
      case 'finish': return run.career ? 'career' : 'result';
      case 'collection': return backTo;
      default: return null;
    }
  }
  function go(s) {
    const same = s === screen, y = window.scrollY; // 同じ画面の描き直し（選び直しなど）では、見ている位置を変えない
    if (s === 'collection' && !same) backTo = screen;
    token++; hurry = null; screen = s; save();
    if (s === 'letters' || s === 'draft') [...Object.values(PHOTO.room), PHOTO.cheer, PHOTO.hall].forEach(u => { new Image().src = u; }); // 会議の待ち時間の写真を先に
    if (s === 'letters' && STAGE[run.stage].next) new Image().src = PHOTO.next[STAGE[run.stage].next]; // 進学の画面の写真を先に
    guard();
    document.body.classList.toggle('is-draft', s === 'draft');
    const bar = $('steps'); bar.innerHTML = PHASE[s] < 0 ? '' : [0, 1, 2, 3, 4, 5].map(i => `<span class="${i <= PHASE[s] ? 'on' : ''}"></span>`).join('');
    const app = $('app'); app.innerHTML = `<section class="sg-screen" data-screen="${s}">${VIEW[s]()}</section>`;
    window.scrollTo(0, same ? y : 0);
    if (AFTER[s]) AFTER[s](token);
  }
  // スマホの「戻る」：ページの外に出さず、1つ前の画面に戻す。戻れない画面（抽選・ドラフトの後など）では、その画面のまま
  let guarded = false;
  function guard() { if (screen !== 'setup1' && !guarded) { history.pushState({ scout: 1 }, ''); guarded = true; } }
  window.addEventListener('popstate', () => {
    if (!guarded) return;
    guarded = false;
    const t = backOf(screen);
    if (t) go(t); else { guard(); toast('この場面からは戻れません。進み具合はそのままです'); }
  });
  let toastTimer = null;
  function toast(msg, ms = 2600) {
    const el = $('toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }
  function flash() { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

  // ---------- 部品 ----------
  const btn = (act, label, sub = '', cls = 'primary', attr = '') => `<button type="button" class="sg-btn ${cls}" data-act="${act}" ${attr}><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</button>`;
  const backLink = () => '<button type="button" class="sg-link" data-act="back">← 戻る</button>';
  const chips = (act, list, cur, cls = '') => `<div class="sg-chips ${cls}">${list.map(([v, l]) => `<button type="button" class="sg-chip ${v === cur ? 'on' : ''}" data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const weapons = m => SC.FOCUS_WEAPONS[m].map(w => [w.key, w.key === 'any' ? '🎲 おまかせ' : w.label.replace(/（.*）/, '')]);
  const weaponCat = key => { const c = cats(run ? run.mode : form.mode).find(x => x.key === key); return c ? c.label : ''; };
  const restart = () => '<button type="button" class="sg-link quiet" data-act="restart">最初からやり直す</button>';
  const rankChip = v => { const r = SC.letterRank(v); return `<b class="sg-rank" style="background:${r.hex};color:${r.ink}">${r.rank}</b>`; };
  // 現役の選手と比べて、上から何番目くらいか
  const versus = p => `現役の${p.role}${p.total}人と比べると：<b>${p.rank > p.total ? 'まだ届かない' : p.rank === 1 ? 'いちばん上' : `上から${p.rank}番目くらい`}</b>`;
  const statB = v => `<b class="${String(v).length > 6 ? 'long' : ''}">${v}</b>`; // 長い数字（108勝53敗など）は少し小さく
  const stageLine = () => `${STAGE[run.stage].when}${run.entryAge ? `・${run.entryAge}歳` : ''}`;

  const VIEW = {
    // 1. 登録：名前、野手か投手か
    setup1() {
      const old = !run && store.get(RUN_KEY);
      return `<div class="scout-paper sg-card">
          <div class="sg-hero"><h1>1人のアマチュア選手を、<br><em>ドラフト指名</em>まで導け</h1></div>
          <label class="sg-label" for="nameInput">名前<small>空欄ならおまかせ</small></label>
          <div class="sg-row"><input id="nameInput" class="sg-input" type="text" autocomplete="off" placeholder="例：神宮 太郎" value="${esc(form.name)}"><button type="button" class="sg-mini" data-act="random">おまかせ</button></div>
          <div class="sg-back"><label for="backInput">背ネーム</label><input id="backInput" class="sg-input" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="例：JINGU" value="${esc(form.back)}"></div>
          <p id="backNote" class="sg-note" hidden></p>
          <p id="nameError" class="sg-error" hidden></p>
          <div class="sg-label">野手か投手か</div>
          <div class="sg-two">${[['batter', '野手'], ['pitcher', '投手']].map(([v, l]) => `<button type="button" class="sg-pick ${form.mode === v ? 'on' : ''}" data-act="mode" data-v="${v}">${l}</button>`).join('')}</div>
        </div>
        ${btn('toSetup2', '次へ')}
        ${old && old.v === 3 && old.name && VIEW[old.screen] ? btn('resume', '前回の続きから', `${esc(old.name)}（${esc(posLabel(old.position))}）`, 'ghost') : ''}
        <div class="sg-links"><a class="sg-link" href="draft-candidate-howto.html">📖 遊び方</a><button type="button" class="sg-link" data-act="collection">📒 スクラップ帳・保存した選手</button></div>`;
    },
    // 2. 登録：守備位置と投打、伸ばす武器
    setup2() {
      const list = form.mode === 'batter' ? BATTER_POS : PITCHER_ROLES;
      return `<div class="scout-paper sg-card">
          <div class="sg-label">${form.mode === 'batter' ? '守備位置' : '起用'}</div>${chips('pos', list.map(p => [p, posLabel(p)]), form.position)}
          <div class="sg-label">投打</div>${chips('hand', HANDS.map(h => [h, h]), form.hand)}
          <div class="sg-label">伸ばす武器<small>高い値が出やすくなる</small></div>${chips('focus', weapons(form.mode), form.focus, 'c2')}
        </div>
        ${btn('start', 'この選手で始める', '', 'primary', data ? '' : 'disabled')}${backLink()}`;
    },
    // 3. 能力値の抽選：能力値だけ
    roll() {
      return `<div class="scout-paper sg-card sg-roll">
          <div class="sg-top"><span class="red">${stageLine()}</span><span>${esc(posLabel(run.position))}・${esc(run.hand)}</span></div>
          <div class="sg-name">${esc(run.name)}</div>
          <div id="rows">${rollParts().map((p, i) => rollRow(p, i)).join('')}</div>
          ${run.rolled ? '' : `<div class="sg-total"><span>総合</span><b id="total">${run.rollDone ? totalHTML(run.parts) : '<i>査定中…</i>'}</b></div>`}
        </div>
        <div class="sg-foot" id="rollFoot">${run.rollDone ? rollNext() : '<p class="sg-hint">タップで早送り</p>'}</div>`;
    },
    // 3のあと（進学・再挑戦のとき）：入れ替える能力を選ぶ
    swap() {
      const max = SC.STAGE_META[run.stage].maxSwaps, ready = run.swapAll || run.swap.length === max;
      return `<div class="scout-paper sg-card">
          <div class="sg-label">入れ替える能力<small>${run.swapAll ? '全部入れ替える' : run.swap.length < max ? `あと${max - run.swap.length}つ選ぶ` : `${max}つ選びました`}</small></div>
          <div class="sg-swaps">${run.before.map((b, i) => { const n = run.rolled[i], on = run.swapAll || run.swap.includes(i), d = b.kmh ? n.kmh - b.kmh : n.val - b.val;
        return `<button type="button" class="${on ? 'on' : ''}" data-act="swap" data-v="${i}"><span>${b.label}</span><b class="${on ? 'old' : ''}">${b.kmh || b.val}</b><em>→</em><b class="${on ? '' : 'off'}">${n.kmh || n.val}</b><i class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${d}</i><u>${on ? '✓' : ''}</u></button>`; }).join('')}</div>
          <button type="button" class="sg-all ${run.swapAll ? 'on' : ''}" data-act="swapAll">5つとも全部入れ替える</button>
          <div class="sg-total"><span>総合<small>前は ${GC.scoreOf(run.before)}点</small></span><b>${ready ? totalHTML(swapped()) : '<i>—</i>'}</b></div>
        </div>
        ${btn('swapDone', 'これで決める', '', 'primary', ready ? '' : 'disabled')}${backLink()}`.replace('5つとも', run.mode === 'batter' ? '5つとも' : '4つとも');
    },
    // 4. 調査書：何球団から・どの球団か
    letters() {
      const q = inquiry(), done = run.lettersDone;
      return `<div class="scout-paper sg-card">
          <div class="sg-top"><span class="red">${stageLine()}</span><span>${esc(run.name)}</span></div>
          <div class="sg-ph sg-count" style="background-image:url('${PHOTO.letters}')"><span>調査書</span><b id="letterCount">${done ? q.count : 0}</b><span>/ 12球団</span></div>
          <div class="sg-letters">${q.teams.map((t, i) => `<div id="lt-${i}" class="${done ? letterCls(t) : ''}"><i>${done ? letterIcon(t) : ''}</i>${t.name}</div>`).join('')}</div>
          <p class="sg-note">✉️ 調査書が届いた球団<br>🧧 1位で指名するかもしれない球団</p>
        </div>
        <div class="sg-foot" id="letterFoot">${done ? btn('toCourse', '進路を決める') : '<p class="sg-hint">タップで早送り</p>'}</div>`;
    },
    // 5. 進路を選ぶ
    course() {
      const q = inquiry(), st = STAGE[run.stage], swaps = st.next ? SC.STAGE_META[st.next].maxSwaps : 0;
      const canGo = run.stage === 'hs' || run.stage === 'univ';
      return `<div class="scout-paper sg-card">
          <div class="sg-top"><span class="red">${stageLine()}・進路を決める</span></div>
          <div class="sg-count"><span>調査書</span><b>${q.count}</b><span>/ 12球団</span>${q.hotCount ? `<em>🧧 ${q.hotCount}球団</em>` : ''}</div>
          <p class="sg-fore">見込み：${esc(SC.forecastOf(q).text)}</p>
          <p class="sg-vs">${versus(q.pro)}</p>
        </div>
        ${btn('toDraft', '🎤 ドラフトに挑む', run.stage === 'dokuritsu' ? 'これが最後のチャンス' : 'プロ志望届を出す（次に縛りを選べます）')}
        ${canGo ? btn('toAdvance', `${run.stage === 'hs' ? '🎓' : '🏢'} ${st.go}`, `${st.years}年後に、能力を${swaps}つ入れ替えられる`, 'blue') : ''}
        ${btn('toTrend', '📰 今年の指名傾向を見る', '', 'ghost')}<div class="sg-links">${backLink()}${restart()}</div>`;
    },
    // 5の別画面：ドラ1タイムズ
    trend() {
      const q = inquiry(), t = q.trend, f = q.trendFit;
      return `<article class="sg-paper">
          <header><span>${stageLine()}・秋</span><span>ドラフト市場 特集</span></header>
          <div class="photo ${shotOf(0)}${isLefty() !== (shotOf(0) === 'batter2') ? ' flip' : ''}"><b class="mast">ドラ１タイムズ</b><p class="tag">${esc(t.tag)}</p></div>
          <h2>${esc(t.headline.replace(/[『』]/g, ''))}</h2>
          <p>${esc(t.summary)}</p>
          <p class="sg-fit ${f.tone}">${esc(run.name)}には：${esc(f.badge)}</p>
        </article>
        ${btn('back', '読み終わった（進路を選ぶ）')}`;
    },
    // 6. ドラフトに挑む：縛り
    bound() {
      const b = SC.TUNE.bound, pct = k => Math.round((b[k].salaryMult - 1) * 100);
      const list = [['any', '縛りなし', '育成でも、指名されたら入団する'],
        ['top3', '上位縛り（3位以内）', `3位以内なら契約金+${b.top3.bonusMan.toLocaleString()}万円、年俸ずっと${pct('top3')}%増し（1年目は1,600万円まで）`],
        ['shihaika', '支配下縛り', `支配下なら年俸ずっと${pct('shihaika')}%増し`]];
      return `<div class="scout-paper sg-card">
          <div class="sg-label">入団する条件を付ける？</div>
          ${list.map(([v, l, d]) => `<button type="button" class="sg-option ${run.bound === v ? 'on' : ''}" data-act="bound" data-v="${v}"><b>${l}</b><small>${d}</small></button>`).join('')}
          <p class="sg-note" id="boundNote">${boundNote()}</p>
        </div>
        ${btn('declare', '🎤 プロ志望届を出す')}${backLink()}`;
    },
    // 7. 進学・再挑戦：伸ばす武器を選んで、もう一度能力値の抽選へ
    advance() {
      const st = STAGE[run.stage], next = st.next, max = SC.STAGE_META[next].maxSwaps;
      if (!run.plan || run.plan.stage !== next) run.plan = { stage: next, focus: run.focus };
      return `<div class="scout-paper sg-card">
          <div class="sg-ph sg-road" style="background-image:url('${PHOTO.next[next]}')"><p><b>${STAGE[next].school}へ</b><small>${st.years === 1 ? '翌年' : st.years + '年後'}のドラフトを目指す</small></p></div>
          <div class="sg-label">今の能力</div>
          <div class="sg-now">${run.parts.map(p => `<div><small>${p.label}</small>${rankChip(p.val)}<b>${p.kmh || p.val}</b></div>`).join('')}</div>
          <div class="sg-label">伸ばす武器<small>高い値が出やすくなる</small></div>${chips('planFocus', weapons(run.mode), run.plan.focus, 'c2')}
          <p class="sg-note">新しい能力を引いて、そのうち${max}つを今の能力と入れ替えられます。${run.boost ? '指名漏れの悔しさをバネに、2回引いて良い方が残ります。' : ''}</p>
        </div>
        ${btn('move', '能力値の抽選へ')}${backLink()}`;
    },
    // 8. ドラフト会議（中身は下の playDraft）
    draft: () => `<div class="dr"><div class="dr-top"><span>あなた：${esc(run.name)}（${STAGE[run.stage].school}・${esc(posLabel(run.position))}）</span><button type="button" data-act="sound" class="dr-snd" aria-label="音のオン・オフ">${sfx.on ? '🔊' : '🔇'}</button></div>
        <h2 id="drTitle">ドラフト会議</h2><div id="drStage"><p class="dr-wait">12球団が会場に入っています…</p></div><p id="drStatus" aria-live="polite"></p><div id="drFoot"></div></div>`,
    // 8のあと：号外（スポーツ紙の一面）
    paper: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ 号外"></div>${btn('toResult', '指名の結果へ')}`,
    // 11の前：大記録を残した選手だけ、引退の一面
    legend: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ 引退特別号"></div>${btn('toTotals', '引退までの通算を見る')}${backLink()}`,
    // 9. 指名の結果
    result() {
      const r = run.result, q = r.letters;
      if (r.kind === 'pro') {
        const p = playerOf(), ok = run.bound !== 'any';
        return `<div class="sg-won"><div class="team" style="${teamCss(r.team)}">${r.team}</div>
            <div class="ph"><div class="jersey" id="jersey" role="img" aria-label="入団会見。背番号${r.jerseyNo} ${esc(backOfRun())}" style="background-image:url('${PHOTO.sign}')"></div></div><div class="body"><p class="rank">${r.rankLabel}</p><p class="who">${esc(run.name)}</p>
            <dl><div><dt>背番号</dt><dd>${r.jerseyNo}</dd></div><div><dt>契約金</dt><dd>${SC.yen(SC.contractOf(p))}</dd></div><div><dt>1年目の年俸</dt><dd>${SC.yen(SC.rookiePay(p))}</dd></div></dl>
            ${ok ? `<p class="ok">${run.bound === 'top3' ? '上位縛り' : '支配下縛り'}が実った！ 年俸はずっと${Math.round((SC.TUNE.bound[run.bound].salaryMult - 1) * 100)}%増し${run.bound === 'top3' ? '（1年目は1,600万円まで）' : ''}</p>` : ''}
            <p class="quote">スカウト「${esc(r.quote)}」</p></div></div>
          ${btn('toSeason', '1年目の成績へ')}`;
      }
      if (r.kind === 'refused') {
        const age = (run.entryAge || STAGE[run.stage].age) + 1;
        return `<div class="scout-paper sg-card sg-msg"><h2>入団を断った</h2>
            <p>${r.team}の指名は<b>${r.rankLabel}</b>。「${run.bound === 'top3' ? '上位縛り（3位以内）' : '支配下縛り'}」の条件に届きませんでした。</p>
            <p>独立リーグで1年待ち、<b>${age}歳</b>で翌年のドラフトに出ます。能力はそのままで、各球団の評価は少し下がります。</p></div>
          ${btn('waitYear', '独立リーグで1年待つ')}`;
      }
      if (r.kind === 'last') return `<div class="scout-paper sg-card sg-msg"><h2>育成の最後の枠</h2><p>名前は呼ばれませんでした。それでも、調査書を送ってくれた<b>${r.team}</b>が、育成の最後の枠で手を挙げています。</p></div>${btn('takeLast', '🌱 育成の最後の枠でプロ入りする')}`;
      if (r.kind === 'ended') return `<div class="scout-paper sg-card sg-msg"><h2>現役を終える</h2><p>独立リーグでの最後の挑戦でしたが、${q ? `調査書は${q}通だけ。手を挙げる球団は現れませんでした` : '調査書は1通も届きませんでした'}。</p><p>プロ入りはならなかった。それでも、ここまで追いかけた日々は消えない。</p></div>${btn('toFinish', '選手を保存する・次の候補生へ')}`;
      const st = STAGE[run.stage], nx = STAGE[st.next];
      return `<div class="scout-paper sg-card sg-msg"><h2>指名漏れ</h2><p>${esc(run.name)}の名前は、最後まで呼ばれませんでした。</p><p>${st.next === 'dokuritsu' ? '独立リーグに進み、翌年のドラフトを目指します。これが最後のチャンスです。' : `${nx.school}に進み、${st.years}年後のドラフトを目指します。`}<br>悔しさをバネに、次の能力は2回引いて良い方が残ります。</p></div>
        ${btn('toAdvance', `${nx.school}で出直す`)}`;
    },
    // 10. 1年目の成績
    season() {
      const s = run.season;
      return `<div class="scout-paper sg-card">
          <div class="sg-top"><span class="red">プロ1年目の成績</span><span>${run.result.team}・${esc(run.name)}</span></div>
          ${s.none ? `<div class="sg-none ${run.mode}" style="background-image:url('${PHOTO.farm[run.mode]}')"><b>一軍出場なし</b><p>プロの壁は厚く、二軍で力をつける1年になった。</p></div>`
        : `${s.titles.length || s.metrics.some(m => m.hi) ? `<div class="sg-ph sg-star" style="background-image:url('${PHOTO.star}')"><p>${s.titles.length ? '1年目からタイトル獲得！' : '1年目から一軍で活躍！'}</p></div>` : ''}<div class="sg-stats">${s.metrics.map(m => `<div class="${m.hi ? 'hi' : ''}"><small>${m.label}</small>${statB(m.value)}</div>`).join('')}</div>
          <p class="sg-titles">${s.titles.length ? s.titles.map(t => `<span>🏆 ${esc(t)}</span>`).join('') : '<i>タイトルなし</i>'}</p>`}
          <div class="sg-total"><span>年俸</span><b>${s.salary}</b></div>
          ${s.next ? `<p class="sg-next">来季の年俸 → <b>${s.next}</b></p>` : ''}
        </div>
        ${btn('toCareer', '引退までの通算を見る')}${backLink()}`;
    },
    // 11. 引退までの通算
    career() {
      const c = run.career, m = careerMetrics(c);
      return `<div class="scout-paper sg-card">
          <div class="sg-top"><span class="red">引退までの通算</span><span>${c.entryAge}歳〜${c.retireAge}歳・${c.yearsCount}年</span></div>
          <div class="sg-bye" style="background-image:url('${c.best.summary ? PHOTO.retire : PHOTO.field}')"><p>${esc(careerHeadline(c))}</p></div>
          <div class="sg-stats">${m.map(x => `<div class="${x.hi ? 'hi' : ''}"><small>${x.label}</small>${statB(x.value)}</div>`).join('')}</div>
          <div class="sg-total"><span>生涯年俸<small>契約金こみ</small></span><b>${SC.yen(c.totalManYen)}</b></div>
          <p class="sg-note">${c.best.summary ? `いちばん良かった年：${esc(c.best.summary)}` : '一軍のレギュラーには届かなかった'}</p>
        </div>
        ${btn('toFinish', '保存・シェアへ')}${backLink()}`;
    },
    // 12. 保存とシェア
    finish() {
      const pro = !!run.career;
      return `<div class="scout-paper sg-card">
          <div class="sg-label">${esc(run.name)}を保存する<small>AIドラフトに連れていける</small></div>
          ${btn('save', run.savedSid ? '✓ 保存しました' : '🗄️ この選手を保存する', '', 'dark', run.savedSid ? 'disabled' : '')}
          <p class="sg-note" id="saveNote" ${run.savedSid ? '' : 'hidden'}><a href="/">AIドラフト</a>の最初の画面で選べます</p>
          <ul class="sg-saved" id="fullList" hidden></ul>
        </div>
        ${pro ? `<div class="scout-paper sg-card">
          <div class="sg-label">シェアする</div>
          ${chips('format', [['wide', '新聞・横長'], ['tall', '新聞・縦長'], ['card', '調査書だけ']], shareFormat, 'c3')}
          <img id="shareImg" class="${shareFormat}" alt="シェア用の画像">
          <div class="sg-two">${btn('saveImage', '画像を保存', '', 'dark')}${btn('postX', 'Xに投稿', '', 'dark')}</div>
          <button type="button" class="sg-link" data-act="copy">投稿の文をコピー</button>
        </div>` : ''}
        ${btn('again', '次の候補生を育てる')}
        <div class="sg-links"><button type="button" class="sg-link" data-act="collection">📒 スクラップ帳・保存した選手</button></div>${backLink()}`;
    },
    collection() {
      const sb = loadScrap(), list = loadSaved();
      return `<div class="scout-paper sg-card">
          <div class="sg-label">ドラフト1位を出した球団<small>${NPB12.filter(n => sb.teams1st[n]).length}/12</small></div>
          <div class="sg-stamps">${NPB12.map(n => `<span class="${sb.teams1st[n] ? 'on' : ''}">${n}</span>`).join('')}</div>
          <div class="sg-label">実績<small>${BADGES.filter(b => sb.badges[b.id]).length}/${BADGES.length}</small></div>
          <ul class="sg-badges">${BADGES.map(b => `<li class="${sb.badges[b.id] ? 'on' : ''}"><i>${sb.badges[b.id] ? b.icon : '🔒'}</i><div><b>${b.title}</b><small>${b.desc}</small></div></li>`).join('')}</ul>
          <button type="button" class="sg-link quiet" data-act="resetScrap">スクラップ帳の記録を消す</button>
        </div>
        <div class="scout-paper sg-card">
          <div class="sg-label">保存した選手<small>${list.length}/${SAVE_MAX}</small></div>
          <ul class="sg-saved">${list.length ? list.map(e => savedRow(e, 'delSaved', '消す')).join('') : '<li class="none">まだいません</li>'}</ul>
        </div>${backLink()}`;
    }
  };

  // ---------- 3. 能力値の抽選 ----------
  // 80以上の能力に、赤ペンで二重丸を付ける
  const penCircle = still => `<svg class="pen ${still ? 'still' : ''}" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M44 5C80 0 99 14 97 31C95 49 73 59 48 57C20 55 2 46 3 29C4 13 24 3 58 6"/><path pathLength="1" d="M58 11C80 12 91 21 90 32C88 45 69 51 48 50C27 49 11 42 11 30C12 18 30 9 52 11"/></svg>`;
  function rollRow(p, i) {
    const done = run.rollDone;
    return `<div class="sg-ab ${done ? 'set' : ''} ${done && p.kind === 'rush' ? 'rush' : done && p.val >= 80 ? 'great' : ''}" id="ab-${i}"><span class="lb">${p.label}</span><span class="who" id="abWho-${i}">${done ? whoHTML(p, i) : 'このあと'}</span><span id="abRank-${i}">${done ? rankChip(p.val) : ''}</span><b id="abVal-${i}">${done ? valHTML(p) + (p.val >= 80 ? penCircle(true) : '') : '—'}</b></div>`;
  }
  function whoHTML(p, i) {
    const b = run.before && run.before[i];
    const top = b ? `前は ${valText(b)}` : esc(p.team);
    return `<small>${p.kind === 'rush' ? '⚡覚醒ラッシュ　' : ''}${top}</small>${nameHTML(p.name)}<small class="kyu">${p.like ? 'タイプ' : '級'}</small>`; // プロにはいない低い値のときは「級」ではなく「タイプ」
  }
  const rollParts = () => run.rolled || run.parts; // 抽選の画面に出す能力（進学・再挑戦のときは新しく引いた方）
  const rollNext = () => (run.rolled ? btn('toSwap', '入れ替える能力を選ぶ') : btn('toLetters', '調査書を見る'));
  const totalHTML = ps => { const a = GC.scoreOf(ps); return `${a}<small>点</small><em>${SC.rarityOf(run.mode, a).code}</em>`; };
  function setRow(i, p, final) {
    const row = $(`ab-${i}`); if (!row) return;
    row.className = `sg-ab set ${final && p.kind === 'rush' ? 'rush' : final && p.val >= 80 ? 'great' : ''}`;
    $(`abWho-${i}`).innerHTML = whoHTML(p, i); $(`abRank-${i}`).innerHTML = rankChip(p.val); $(`abVal-${i}`).innerHTML = valHTML(p) + (final && p.val >= 80 ? penCircle() : '');
    if (final && p.val >= 80) sfx.pen();
  }
  async function playRoll(tok) {
    if (run.rollDone) return;
    const pool = run.mode === 'batter' ? data.batters : data.pitchers;
    const list = rollParts(); let cur = -1, mobbed = false;
    const timer = setInterval(() => {
      if (tok !== token) { clearInterval(timer); return; }
      if (cur < 0) return;
      const key = list[cur].key, r = pick(pool);
      $(`abVal-${cur}`).innerHTML = key === 'vel' ? `${r.kmh || 148}<small>km/h</small>` : String(r[key] == null ? '--' : r[key]);
      sfx.tick();
    }, 70);
    await wait(500);
    for (let i = 0; i < list.length; i++) {
      if (tok !== token) break;
      const p = list[i], inRush = p.kind === 'rush', was = i > 0 && list[i - 1].kind === 'rush';
      $(`ab-${i}`).className = 'sg-ab now'; $(`abWho-${i}`).textContent = '視察中…'; cur = i;
      // 記者とスカウトの殺到：ラッシュの前か、84以上の飛び抜けた値の前だけ。1回の抽選で1度まで
      const mob = !was && !mobbed && (inRush ? Math.random() < MOB.rush : p.kind === 'odd' && p.val >= 84 && Math.random() < MOB.odd);
      if (mob) {
        mobbed = true; await wait(450); if (tok !== token) break;
        $(`abWho-${i}`).textContent = '…足音が近づいてくる'; $('rows').parentElement.classList.add('omen'); sfx.omen(); await wait(700); if (tok !== token) break;
        cur = -1; await stampede(inRush && Math.random() < MOB.gold); if (tok !== token) break;
        $('rows').parentElement.classList.remove('omen');
      } else if (!was && (inRush || p.kind === 'odd' && p.val >= 80 && Math.random() < 0.75)) {
        // 空気が変わった：出たら必ず、80以上か覚醒ラッシュ
        await wait(600); if (tok !== token) break;
        await omenScene(i); if (tok !== token) break;
      } else await wait(850);
      cur = -1; if (tok !== token) break;
      if (inRush) { await rushBanner(was ? 'ラッシュ継続！！' : '覚醒ラッシュ突入！！', was ? 900 : 1700); if (tok !== token) break; $('rows').parentElement.classList.add('rushing'); }
      else if (was) { $('rows').parentElement.classList.remove('rushing'); await rushBanner('ラッシュ終了', 700, true); if (tok !== token) break; }
      // 80以上は、低い値を見せてから書き直すことがある
      if (p.val >= 80 && !inRush && Math.random() < 0.5) {
        const lows = pool.filter(x => x[p.key] != null && x[p.key] <= 66);
        if (lows.length) {
          const f = pick(lows); setRow(i, { ...p, name: f.n, team: f.t, val: f[p.key], kmh: p.kmh ? f.kmh : undefined }, false); sfx.stamp(false);
          await wait(650); if (tok !== token) break;
          // 赤ペンで消して、数字が駆け上がる
          $(`abVal-${i}`).insertAdjacentHTML('beforeend', '<svg class="pen strike" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M3 38C30 30 66 24 98 19"/><path pathLength="1" d="M4 48C34 40 68 35 96 30"/></svg>'); $(`abWho-${i}`).innerHTML = '<em class="wait">待った！ 書き直し</em>'; sfx.pen(); await wait(800);
          if (tok !== token) break;
          $(`ab-${i}`).className = 'sg-ab now up'; const lo = p.kmh ? f.kmh : f[p.key], hi = p.kmh || p.val; sfx.rewrite();
          for (let s = 1; s <= 9; s++) { const v = Math.round(lo + (hi - lo) * s / 9); $(`abVal-${i}`).innerHTML = p.kmh ? `${v}<small>km/h</small>` : String(v); await wait(55); if (tok !== token) break; }
          if (tok !== token) break;
        }
      }
      setRow(i, p, true); if (inRush) sfx.fanfare(); else sfx.stamp(p.val >= 80); if (p.val >= 80) flash();
      await wait(p.val >= 80 ? 700 : 380);
    }
    clearInterval(timer);
    if (tok !== token) return;
    $('rows').parentElement.classList.remove('rushing', 'omen');
    run.rollDone = true; save();
    if ($('total')) $('total').innerHTML = totalHTML(run.parts);
    $('rollFoot').innerHTML = rollNext();
  }

  // 照明が落ちて、いま決まる能力だけが照らされる
  async function omenScene(i) {
    const row = $(`ab-${i}`), r = row.getBoundingClientRect(), y = r.top + r.height / 2, el = document.createElement('div');
    el.className = `sg-omen ${y > window.innerHeight * 0.5 ? 'above' : ''}`; el.style.setProperty('--y', `${y}px`); el.style.setProperty('--h', `${r.height}px`);
    el.innerHTML = '<i class="dark"></i><i class="beam a"></i><i class="beam b"></i><i class="ring"></i>'; $('app').appendChild(el); sfx.lights(); await wait(620); if (!el.isConnected) return;
    el.insertAdjacentHTML('beforeend', '<p><b>空気が、変わった！</b><small>大物の予感</small></p>'); el.classList.add('hit'); sfx.omen(); sfx.hit(); await wait(1350); el.remove();
  }
  // 殺到の出やすさ（見せ方だけで、能力値は変えない）。高校の抽選では、出たときの約5割が覚醒ラッシュ、残りは84以上の飛び抜けた値。gold はラッシュ確定の形
  const MOB = { rush: 0.9, odd: 0.27, gold: 0.33 };
  // 群れが画面を横切り、正面から押し寄せる
  async function stampede(gold) {
    const el = document.createElement('div'); el.className = `sg-mob ${gold ? 'gold' : ''}`;
    if (!reduced()) {
      el.innerHTML = `<div class="run">${['back', 'mid', 'front'].map(k => `<div class="${k}"><i style="background-image:url('${PHOTO.mobRun}')"></i></div>`).join('')}</div>`;
      $('app').appendChild(el); sfx.mob(); await wait(1500);
      if (!el.isConnected) return;
    } else $('app').appendChild(el);
    el.innerHTML = `<div class="come"><i style="background-image:url('${gold ? PHOTO.mobGold : PHOTO.mobFront}')"></i></div><p>${gold ? '<small>覚醒ラッシュ確定</small><b>報道陣に囲まれた！！</b>' : '<b>記者・スカウト殺到！！</b>'}</p>`;
    flash(); sfx.shutter(); await wait(gold ? 1900 : 1500); el.remove();
  }
  async function rushBanner(text, ms, dull) {
    const el = document.createElement('div'); el.className = `sg-rush ${dull ? 'dull' : run.mode}`; el.innerHTML = `${dull ? '' : `<i style="background-image:url('${PHOTO.rush}')"></i>`}<b>${text}</b>`;
    $('app').appendChild(el); if (!dull) { flash(); sfx.rush(); }
    await wait(ms); el.remove();
  }

  // ---------- 4. 調査書 ----------
  const letterCls = t => (t.hot ? 'hot' : t.arrived ? 'yes' : 'no');
  const letterIcon = t => (t.hot ? '🧧' : t.arrived ? '✉️' : '');
  async function playLetters(tok) {
    if (run.lettersDone) return;
    const q = inquiry(); let n = 0;
    await wait(500);
    for (let i = 0; i < q.teams.length; i++) {
      if (tok !== token) return;
      const t = q.teams[i], el = $(`lt-${i}`);
      el.className = letterCls(t); el.firstElementChild.textContent = letterIcon(t);
      if (t.arrived) { n++; $('letterCount').textContent = n; sfx.letter(); }
      await wait(t.arrived ? 330 : 140);
    }
    if (tok !== token) return;
    run.lettersDone = true; save();
    $('letterFoot').innerHTML = btn('toCourse', '進路を決める');
  }

  function boundNote() {
    if (run.bound === 'any') return '条件を付けても、指名のされ方は変わりません。';
    return `${run.bound === 'top3' ? '4位以下' : '育成'}なら入団を断り、独立リーグで1年待ちます（能力はそのまま、評価は少し下がる）。取り消しはできません。`;
  }

  // ---------- 8. ドラフト会議（見せ方は AIドラフト本編の「開票」と「ウェーバー指名」と同じ。決め方は js/scout-draft-engine.js） ----------
  const GAP = { normal: 500, letter: 1400, hold: 680, openGap: 560, openLetter: 1300, openHold: 260 };
  async function decide() {
    const q = inquiry(), stats = {}; run.parts.forEach(x => { stats[x.key] = x.val; });
    let out;
    try {
      const w = await Engine.load();
      out = Engine.simulate(w, { entry: { sid: 'scout', mode: run.mode, name: run.name, position: run.position, rarity: q.rar.code, stats }, inquiry: q, stage: run.stage });
    } catch (e) {
      // AIドラフトを読み込めないときは、調査書の表で決める（発表するのは作った選手の指名だけ）
      const d = SC.decideDraft(q); if (run.stage === 'indie' && d.finalRound === 7) { d.finalRound = 8; d.winner = null; } // 社会人は育成では指名されない
      const me = { name: run.name, pos: posLabel(run.position), from: '', isMe: true };
      const team = d.winner ? d.winner.name : d.bidders.length ? pick(d.bidders).name : null, ts = d.bidders.length ? d.bidders.map(t => t.name) : team ? [team] : [], r = d.finalRound;
      const events = r <= 1.5 ? [{ type: 'bids', lap: r === 1 ? 0 : 1, bids: ts.map(t => ({ team: t, ...me })) }].concat(ts.length > 1 ? [{ type: 'lot', lap: 0, ...me, teams: ts, win: team }] : [])
        : r <= 6 ? [{ type: 'pick', round: r, team, ...me }] : [{ type: 'ikusei', order: NPB12.slice(), team: r === 7 ? team : null }];
      out = { events, finalRound: r, team, bidCount: d.bidCount };
    }
    run.draft = { events: out.events, finalRound: out.finalRound, team: out.team, bidCount: out.bidCount, letters: q.count, i: 0, sv: STEPS_V };
    save();
  }
  // 会議の見せ方の並び。調査書をくれた球団は1つずつ、ほかの球団は3つずつまとめて流す（まとめ方は、自分が呼ばれるかどうかに関係なく決める）
  const STEPS_V = 2;
  function draftSteps(d, letters, hot) {
    const steps = []; let buf = [];
    const flush = () => { for (let i = 0; i < buf.length; i += 3) steps.push({ k: 'flash', rk: buf[0].round, evs: buf.slice(i, i + 3) }); buf = []; };
    d.events.forEach(ev => {
      if (ev.type !== 'pick') flush();
      if (ev.type === 'bids') {
        const idx = ev.bids.map((_, n) => n), quick = idx.filter(n => !letters.has(ev.bids[n].team) && !ev.bids[n].isMe);
        const slow = idx.filter(n => !quick.includes(n)).sort((a, b) => hot.has(ev.bids[a].team) - hot.has(ev.bids[b].team) || a - b);
        steps.push({ k: 'grid', rk: 1, ev }, { k: 'burst', rk: 1, ev, ns: quick, last: !slow.length });
        slow.forEach((n, j) => steps.push({ k: 'open', rk: 1, ev, n, hot: hot.has(ev.bids[n].team), hots: slow.filter(m => hot.has(ev.bids[m].team)).length, last: j === slow.length - 1, isMe: ev.bids[n].isMe }));
        const mine = ev.bids.filter(b => b.isMe).length, lots = d.events.filter(x => x.type === 'lot' && x.lap === ev.lap && !x.isMe);
        if (lots.length) steps.push({ k: 'lots', rk: 1, lots });
        if (mine === 1) steps.push({ k: 'named', rk: 1, isMe: true });
      } else if (ev.type === 'lot') {
        if (ev.isMe) steps.push({ k: 'mylot', rk: 1, ev, isMe: true }, { k: 'named', rk: 1, isMe: true });
      } else if (ev.type === 'pick') {
        if (buf.length && buf[0].round !== ev.round) flush();
        if (!letters.has(ev.team) && !ev.isMe) { buf.push(ev); return; }
        flush(); steps.push({ k: 'pick', rk: ev.round, ev, isMe: ev.isMe });
        if (ev.isMe) steps.push({ k: 'named', rk: ev.round, isMe: true });
      } else {
        steps.push({ k: 'seats', rk: 7, order: ev.order }); let g = null;
        for (const t of ev.order) {
          const me = t === ev.team;
          if (letters.has(t) || me) { g = null; steps.push({ k: 'leave', rk: 7, teams: [t], slow: letters.has(t), isMe: me }); } else if (g && g.teams.length < 3) g.teams.push(t); else { g = { k: 'leave', rk: 7, teams: [t] }; steps.push(g); }
          if (me) break;
        }
        steps.push(ev.team ? { k: 'named', rk: 7, isMe: true } : { k: 'none', rk: 7, isMe: true });
      }
    });
    flush();
    // 最初の会場と、巡の切れ目の控室を挟む
    const out = [{ k: 'opening', rk: 0 }]; let last = null;
    steps.forEach(st => { if (last !== null && st.rk !== last) out.push({ k: 'between', rk: st.rk, done: last }); out.push(st); last = st.rk; });
    return out;
  }
  // ドラフト中の演出（見せ方だけ。指名の結果は変えない）
  const PHOTO = { stage: 'images/hero-draft-stage.webp', wait: 'images/candidate/waiting.webp', called: 'images/candidate/called.webp', push: 'images/candidate/draft-push.webp', time: 'images/candidate/draft-time.webp', draw: 'images/candidate/lottery-draw.webp', miss: { batter: 'images/candidate/not-picked.webp', pitcher: 'images/candidate/not-picked-p.webp' }, farm: { batter: 'images/candidate/farm-batter.webp', pitcher: 'images/candidate/farm-pitcher.webp' }, field: 'images/candidate/farm-field.webp', retire: 'images/candidate/paper-retire.webp', rival: 'images/candidate/rival-first.webp',
    letters: 'images/candidate/letters.webp', next: { univ: 'images/candidate/next-univ.webp', indie: 'images/candidate/next-indie.webp', dokuritsu: 'images/candidate/next-dokuritsu.webp' }, sign: 'images/candidate/uniform-back.webp', star: 'images/candidate/hero-interview.webp', rush: 'images/candidate/rush.webp',
    mobRun: 'images/candidate/mob-run.webp', mobFront: 'images/candidate/mob-front.webp', mobGold: 'images/candidate/mob-gold.webp' };
  PHOTO.room = { wait: PHOTO.wait, coach: 'images/candidate/wait-coach.webp', family: 'images/candidate/wait-family.webp', mates: 'images/candidate/wait-mates.webp', last: 'images/candidate/wait-last.webp' }; PHOTO.cheer = 'images/candidate/next-room.webp'; PHOTO.hall = 'images/candidate/draft-hall.webp';
  // 一面の写真は2種類。指名傾向の紙面と号外で、同じ写真が続かないようにする
  const shotOf = n => run.mode + (((run.shot || 0) + n) % 2 ? '2' : '');
  // 左の選手は、写真を裏返して合わせる
  const isLefty = () => (run.mode === 'pitcher' ? /^左投/ : /左打/).test(run.hand || '');
  function preloadPhotos() { window.ScoutPaper.preload(shotOf(1)); [PHOTO.mobRun, PHOTO.mobFront, PHOTO.mobGold, PHOTO.rush, PHOTO.letters, PHOTO.stage, PHOTO.wait, PHOTO.called, PHOTO.push, PHOTO.time, PHOTO.draw, PHOTO.miss[run.mode], PHOTO.rival].forEach(u => { new Image().src = u; }); }
  const RIVAL = { '捕手': [['捕'], '捕手'], '一塁': [['一'], '一塁手'], '二塁': [['二'], '二塁手'], '三塁': [['三'], '三塁手'], '遊撃': [['遊'], '遊撃手'], '左翼': [['外', '左', '中', '右'], '外野手'], '中堅': [['外', '左', '中', '右'], '外野手'], '右翼': [['外', '左', '中', '右'], '外野手'],
    '先発': [['先発'], '先発投手'], '中継ぎ': [['中継'], '中継ぎ投手'], '抑え': [['抑え'], '抑え投手'] };
  const isRival = e => !e.isMe && !!RIVAL[run.position] && RIVAL[run.position][0].includes(e.bp);
  // 画面を横切る帯。写真の上に大きな文字
  async function cutin(kind, img, text, sub, ms) {
    const el = document.createElement('div'); el.className = `dr-cut ${kind}`;
    el.innerHTML = `<div class="band"><i style="background-image:url('${img}')"></i><div class="tx"><b>${text}</b><span>${sub}</span></div></div>`;
    $('app').appendChild(el); await wait(ms); el.classList.add('out'); await wait(reduced() ? 0 : 160); el.remove();
  }
  // 控室の場面（巡の切れ目ごと）。[写真, 小さい文]
  const ROOM = {
    1: [['coach', '監督が、黙って肩に手を置いた'], ['wait', '「まだ、始まったばかりだ」と監督']],
    2: [['family', '家では、母がテレビに背を向けている'], ['family', '父は、同じ新聞を何度も読んでいる']],
    3: [['mates', '仲間たちが、黙り込んだ'], ['mates', 'だれも、冗談を言わなくなった']],
    4: [['wait', '組んだ両手に、力が入る'], ['coach', '監督の手は、肩に置かれたまま']],
    5: [['family', '母が、手を合わせた'], ['mates', '仲間が、小さくうなずいた']],
    6: [['last', '記者が、1人、また1人と帰っていく'], ['last', '控室に、テレビの音だけが残った']]
  };
  const CALLS = [['母', 'まだ？'], ['父', '録画、できてるかな'], ['おばあちゃん', 'ごはん、食べたかい'], ['弟', 'さっきテレビに映ってたよ！'], ['妹', 'サインの練習、しといてね'], ['幼なじみ', '既読つけてよ〜'], ['小学校のコーチ', '見てるぞ！ …切るぞ！']];
  // 着信：家族や友だちから。指名の知らせではない
  async function phoneCall() {
    const [who, msg] = pick(CALLS), el = document.createElement('div'); el.className = 'dr-phone';
    el.innerHTML = '<div class="ph ring"><small>着信中…</small><i>？</i><b>だれかから、電話だ</b><p><s class="ng"></s><s class="ok"></s></p></div>'; $('app').appendChild(el); sfx.ring(); await wait(1700); if (!el.isConnected) return;
    el.innerHTML = `<div class="ph talk"><small>${who}</small><b>「${msg}」</b><p>…球団からでは、なかった</p></div>`; sfx.call(); await wait(1800); el.remove();
  }
  async function playDraft(tok) {
    if (!run.draft) { await decide(); if (tok !== token) return; }
    const d = run.draft; if (d.sv !== STEPS_V) { d.sv = STEPS_V; d.i = 0; } // 前の並びの途中だったときは、会議の頭から（結果は同じ）
    const q = inquiry(), letters = new Set(q.teams.filter(t => t.arrived).map(t => t.name)), hot = new Set(q.teams.filter(t => t.arrived && t.hot).map(t => t.name)), tmap = Object.fromEntries(q.teams.map(t => [t.name, t]));
    const steps = draftSteps(d, letters, hot);
    const stage = $('drStage'), title = $('drTitle'), status = $('drStatus'), foot = $('drFoot'), board = stage.parentElement;
    let fast = false, skipKey = null, lastKey = null, recent = [], rivals = 0, cut = { key: null, rival: 0 }, gone = new Set(), slowSet = new Set(), extra = null, shown = 0, phoned = false, cheers = 0;
    const lastLetter = steps.reduce((a, s, i) => (s.k === 'pick' && s.rk === 6 && letters.has(s.ev.team) ? i : a), -1); // 6巡目で最後に番が来る、調査書の球団
    // 読み直したときは、その巡（1巡目はその回の開票）の頭から早送りで並べ直して、続きから
    const resume = Math.min(d.i || 0, steps.length - 1), same = { open: ['open', 'burst'], burst: ['open', 'burst'], pick: ['pick', 'flash'], flash: ['pick', 'flash'], leave: ['leave'] }[steps[resume].k];
    let start = resume;
    if (same) { while (start > 0 && same.includes(steps[start - 1].k) && steps[start - 1].rk === steps[resume].rk) start--; if (!same.includes('pick') && start > 0) start--; }
    const pause = ms => (fast ? Promise.resolve() : wait(ms));
    const next = label => new Promise(res => { foot.innerHTML = btn('drNext', label); drNext = res; });
    const mark = t => (letters.has(t) ? '<i class="mark">📨</i>' : '');
    const fromOf = b => (b.isMe ? STAGE[run.stage].school : b.from);
    const kindOf = p => (/投手|先発|中継|抑え/.test(p) ? '投手' : /捕手/.test(p) ? '捕手' : /外野|左翼|中堅|右翼/.test(p) ? '外野手' : '内野手'), myKind = kindOf(posLabel(run.position));
    const seats = () => `<div class="dr-seats"><p>${gone.size ? `指名を終えた球団が、席を立つ　残り<b>${12 - gone.size}</b>球団` : 'この巡で、支配下の指名は終わり'}</p><div>${NPB12.map(t => `<i class="${gone.has(t) ? 'off' : ''}" style="${teamCss(t)}">${t}</i>`).join('')}</div></div>`;
    // 心音と、球団の色の暗がり。調査書をくれた球団の番だけ
    const focus = t => { board.style.setProperty('--tc', t ? TEAM[t][0] : 'transparent'); board.classList.toggle('focus', !!t); };
    drSkip = () => { skipKey = lastKey; if (hurry) hurry(); };
    // 次に呼ぶ球団の予想。見せ方だけで、指名の結果は変えない
    const ask = async first => {
      if (letters.size < 2 || d.noGuess) return;
      foot.innerHTML = `<div class="dr-guess"><p>${first ? 'あなたを呼ぶのは、どの球団？' : '次に呼ぶのは？<small>（変えてもOK）</small>'}</p><div>${NPB12.filter(t => letters.has(t)).map(t => `<button type="button" data-act="guess" data-v="${t}" class="${d.guess === t ? 'on' : ''}" style="${teamCss(t)}">${hot.has(t) ? '🧧' : ''}${t}</button>`).join('')}</div>${first ? '<button type="button" class="no" data-act="guess" data-v="">予想しないで見る</button>' : '<span class="bar"></span>'}</div>`;
      if (first) await new Promise(res => { drGuess = v => { drGuess = null; if (v) d.guess = v; else d.noGuess = true; save(); res(); }; });
      else { drGuess = v => { d.guess = v; save(); foot.querySelectorAll('[data-act=guess]').forEach(x => x.classList.toggle('on', x.dataset.v === v)); if (hurry) hurry(); }; await wait(4600); drGuess = null; if (tok === token) await wait(d.guess ? 260 : 0); }
    };

    for (let i = start; i < steps.length; i++) {
      if (tok !== token) return;
      const st = steps[i];
      if (i >= resume && i !== d.i) { d.i = i; save(); }
      if (st.rk !== lastKey) {
        lastKey = st.rk; recent = []; shown = 0;
        // この巡でじっくり見せる球団（予想した球団と、くじで2つ）と、途中で挟む場面。どちらも、自分が呼ばれるかどうかは見ないで決める
        slowSet = new Set([d.guess, ...[...letters].sort(() => Math.random() - 0.5).slice(0, letters.size > 3 ? 2 : 3)]);
        const r = Math.random(); extra = st.rk >= 2 && st.rk <= 6 ? { at: 1 + Math.floor(Math.random() * 4), kind: r < 0.3 && !phoned ? 'phone' : r < 0.66 && cheers < 2 ? 'cheer' : '' } : null;
      }
      fast = i < resume || (!st.isMe && skipKey === st.rk);
      if (st.isMe) skipKey = null; // 自分が呼ばれる所では必ず止める
      focus(null);
      foot.innerHTML = st.k === 'opening' || st.k === 'between' || (st.isMe && !['open', 'pick', 'leave'].includes(st.k)) ? '' : `<button type="button" class="dr-skip" data-act="drSkip">⏩ ${st.rk === 7 ? '最後まで進む' : '次の巡まで進む'}</button>`;

      if (st.k === 'opening') {
        title.textContent = '';
        stage.innerHTML = `<div class="dr-scene ${letters.size > 1 ? 'short' : ''}" style="background-image:url('${PHOTO.stage}')"><p><small>プロ志望届は、出した</small><b>あとは、名前が<br>呼ばれるのを待つだけ</b></p></div>`;
        status.textContent = ''; if (letters.size === 1) d.guess = [...letters][0];
        if (letters.size > 1) await ask(true); else await pause(2300);
      } else if (st.k === 'between') {
        const left = 6 - st.done, line = [0, '1位では呼ばれなかった。<br>勝負は2巡目から', '上位の候補が、<br>次々と消えていく', '控室の空気が、<br>重くなってきた', '支配下は、残り2巡', '次が、支配下の<br>最後の巡', '支配下では呼ばれなかった。<br>望みは、育成ドラフト'][st.done], [ph, small] = pick(ROOM[st.done]), asks = letters.size > 1 && !d.noGuess && skipKey === null && st.done < 6;
        title.textContent = `第${st.done}巡 終了`; sfx.hit();
        stage.innerHTML = `<div class="dr-scene wait ${ph} ${asks ? 'short' : ''}" style="background-image:url('${PHOTO.room[ph]}')"><p><small>${small}</small><b>${line}</b><span>${letters.size ? `調査書をくれた球団 📨${letters.size}` : '調査書は、届いていない'}${left > 0 ? `　残り${left}巡` : ''}</span></p></div>`;
        status.textContent = ''; if (asks) await ask(false); else await pause(skipKey === null ? 2700 : 1000);
      } else if (st.k === 'grid') {
        title.textContent = st.ev.lap ? '第1巡 外れ1位の入札' : '第1巡 選択希望選手';
        stage.innerHTML = `<div class="dr-grid">${st.ev.bids.map((b, n) => `<div class="dr-card ${d.guess === b.team && letters.size > 1 ? 'aim' : ''}" id="dc-${n}"><div class="tm" style="${teamCss(b.team)}">${mark(b.team)}${b.team}</div><div class="bd" style="border-color:${TEAM[b.team][0]}"><div class="cover">開票中</div><p class="nm">${nameHTML(b.name)}</p><p class="ps">${esc(b.pos)}</p><p class="fr">${esc(fromOf(b))}</p></div></div>`).join('')}</div>`;
        status.textContent = st.ev.lap ? '抽選に外れた球団が、もう一度入札します' : '12球団の1位指名が、出そろいました';
        await pause(900);
      } else if (st.k === 'burst') {
        for (const n of st.ns) {
          $(`dc-${n}`).classList.add('opened'); if (!fast) sfx.tick();
          if (isRival(st.ev.bids[n])) { $(`dc-${n}`).classList.add('rival'); if (!fast) status.innerHTML = `<b class="red">同じ${RIVAL[run.position][1]}のライバル、${esc(st.ev.bids[n].name)}が1位指名</b>`; }
          await pause(130); if (tok !== token) return;
        }
        await pause(st.last ? 1100 : st.ns.length ? 700 : 0);
      } else if (st.k === 'open') {
        const b = st.ev.bids[st.n], card = $(`dc-${st.n}`), cover = card.querySelector('.cover'), big = st.hot || d.guess === b.team;
        document.querySelectorAll('.dr-card.now').forEach(c => c.classList.remove('now'));
        card.classList.add('now'); status.textContent = `${b.team}、開票…`;
        if (!fast) card.scrollIntoView({ block: 'nearest' });
        if (big && !fast) {
          focus(b.team); sfx.heart(); await pause(Math.max(480, 900 - 60 * Math.max(0, st.hots - 4))); if (tok !== token) return;
          cover.textContent = `${kindOf(b.pos)}…`; cover.classList.toggle('same', kindOf(b.pos) === myKind); sfx.read(); await pause(st.hots > 6 ? 380 : 560);
        } else await pause(400);
        if (tok !== token) return;
        card.classList.add('opened'); if (!fast) sfx.call(); focus(null);
        await pause(big ? 260 : 160); if (tok !== token) return;
        if (b.isMe && i < resume) card.classList.add('me');
        else if (b.isMe) {
          await wait(450); if (tok !== token) return;
          card.classList.add('me'); card.parentElement.classList.add('has-me'); flash(); sfx.fanfare(); status.innerHTML = `<b class="gold">${b.team}が、${esc(run.name)}を${st.ev.lap ? '外れ1位' : '1位'}指名！</b>`;
          await wait(2300); if (tok !== token) return;
        }
        if (isRival(b)) { card.classList.add('rival'); if (!fast) status.innerHTML = `<b class="red">同じ${RIVAL[run.position][1]}のライバル、${esc(b.name)}が1位指名</b>`; await pause(650); if (tok !== token) return; }
        if (st.last) { card.classList.remove('now'); if (!b.isMe) status.textContent = ''; await pause(700); }
      } else if (st.k === 'lots') {
        title.textContent = '第1巡 重なった選手の抽選';
        stage.innerHTML = `<ul class="dr-lots">${st.lots.map((l, n) => `<li id="dl-${n}"><b>${nameHTML(l.name)}</b><span>${l.teams.map(t => `<i style="${teamCss(t)}">${t}</i>`).join('')}</span><em>抽選…</em></li>`).join('')}</ul>`;
        status.textContent = '';
        await pause(600);
        for (let n = 0; n < st.lots.length; n++) {
          if (tok !== token) return;
          const li = $(`dl-${n}`), l = st.lots[n]; li.classList.add('done');
          li.querySelector('em').textContent = `${l.win}が交渉権を獲得`;
          li.querySelectorAll('i').forEach((x, k) => { if (l.teams[k] !== l.win) x.classList.add('lose'); });
          if (!fast) sfx.call();
          await pause(420);
        }
        await pause(700);
      } else if (st.k === 'mylot') {
        await playMyLottery(st.ev, tok, { stage, title, status, next }); if (tok !== token) return;
      } else if (st.k === 'flash') {
        // 速報：調査書のない球団は、3つずつ流す
        title.textContent = `第${st.rk}巡 指名速報`; status.innerHTML = '';
        const prev = recent.slice(st.evs.length - 3).filter(() => st.evs.length < 3);
        stage.innerHTML = `<ul class="dr-flash">${prev.map(x => `<li class="old"><i style="${teamCss(x[0])}">${x[0]}</i><b>${x[2]}</b><small>${x[3]}</small></li>`).join('')}${st.evs.map((e, n) => `<li id="df-${n}"><i style="${teamCss(e.team)}">${e.team}</i><b>${nameHTML(e.name)}</b><small>${esc(e.pos)}</small></li>`).join('')}</ul>${st.rk === 6 ? seats() : ''}`;
        let hit = null;
        for (let n = 0; n < st.evs.length; n++) {
          const e = st.evs[n], li = $(`df-${n}`); li.classList.add('in'); if (!fast) sfx.tick();
          if (isRival(e)) { rivals++; hit = e; li.classList.add('rival'); }
          if (st.rk === 6) gone.add(e.team);
          recent.push([e.team, `${nameHTML(e.name)}（${esc(e.pos)}）`, nameHTML(e.name), esc(e.pos)]);
          await pause(240); if (tok !== token) return;
        }
        if (hit) {
          status.innerHTML = `<b class="red">同じ${RIVAL[run.position][1]}が指名された（${rivals}人目）</b>`;
          if (!fast && i >= resume && rivals === 1 && cut.rival < 4 && cut.last !== st.rk) { cut.rival++; cut.last = st.rk; await pause(300); if (tok !== token) return; sfx.hit(); await cutin('rival', PHOTO.rival, 'ライバルが先に指名！', `同じ${RIVAL[run.position][1]}の${esc(hit.name)}が、${hit.team}へ`, 2100); if (tok !== token) return; }
        }
        await pause(720);
      } else if (st.k === 'pick') {
        const e = st.ev, mine = letters.has(e.team), aim = d.guess === e.team && letters.size > 1, t = tmap[e.team] || {}, dice = Math.random(), slow = mine && slowSet.has(e.team);
        title.textContent = `第${e.round}巡 選択希望選手`;
        stage.innerHTML = `<div class="dr-one ${mine ? 'letter' : ''} ${aim ? 'aim' : ''}"><div class="tm" style="${teamCss(e.team)}">${e.team}${mine ? '<i class="mark">📨 調査書</i>' : ''}</div><div class="bd" id="oneBody" style="border-color:${TEAM[e.team][0]}"><p class="gap">選択希望選手…</p></div></div>
          ${st.rk === 6 ? seats() : `<ul class="dr-recent">${recent.slice(-3).reverse().map(x => `<li><span>${x[0]}</span><b>${x[1]}</b></li>`).join('')}</ul>`}`;
        status.innerHTML = mine ? `<span class="gold">${i === lastLetter && st.rk === 6 ? '調査書をくれた球団は、これが最後' : aim ? 'あなたが予想した球団の番です' : '調査書をくれた球団の番です'}</span>` : '';
        // 調査書をくれた球団の番だけ、ときどき演出が入る。入っても呼ばれるとは限らない
        let hype = '';
        if (mine && !fast && i >= resume && (st.isMe || cut.key !== st.rk)) hype = dice < (st.isMe ? 0.5 : t.hot ? 0.24 : 0.11) ? 'push' : dice > (st.isMe ? 0.78 : 0.92) ? 'time' : '';
        if (slow && !fast) { focus(e.team); sfx.heart(); await pause(hype ? 650 : 950); } else await pause(hype ? 650 : mine ? 480 : 380);
        if (tok !== token) return;
        if (hype) {
          cut.key = st.rk;
          if (hype === 'push') { sfx.push(); await cutin('push', PHOTO.push, '担当スカウト猛プッシュ！', `${e.team}が${esc(run.name)}を強く推している`, 2100); }
          else { sfx.whistle(); await cutin('time', PHOTO.time, 'タイム！', `${e.team}のテーブルで、話し合いが続いている`, 2100); }
          if (tok !== token) return; status.innerHTML = `<span class="gold">${hype === 'push' ? '猛プッシュは、届くのか…' : 'まもなく、指名が決まる…'}</span>`; if (!slow) focus(e.team); sfx.heart(); await pause(800); if (tok !== token) return;
        }
        // 読み上げ：ポジションを先に、名前はあとから
        if (!fast) {
          const k = kindOf(e.pos), hit = k === myKind; $('oneBody').innerHTML = `<p class="read ${hit ? 'same' : ''}">${k}…</p>`; sfx.read();
          await pause(slow || hype ? (hit ? 1150 : 700) : 360); if (tok !== token) return;
        }
        $('oneBody').innerHTML = `<p class="nm">${nameHTML(e.name)}</p><p class="ps">${esc(e.pos)}</p><p class="fr">${esc(fromOf(e))}</p>`; focus(null);
        if (!fast) sfx.call();
        if (st.rk === 6 && !e.isMe) gone.add(e.team);
        if ((hype || aim) && !e.isMe && !fast) { status.innerHTML = `<b class="red">${aim ? `${e.team}が呼んだのは、別の選手だった` : '呼ばれたのは、別の選手だった'}</b>`; sfx.miss(); await pause(650); if (tok !== token) return; }
        if (isRival(e)) {
          rivals++; const w = RIVAL[run.position][1];
          if (!fast && i >= resume && cut.rival < 4 && cut.last !== st.rk) {
            cut.rival++; cut.last = st.rk; await pause(350); if (tok !== token) return; sfx.hit();
            await cutin('rival', PHOTO.rival, 'ライバルが先に指名！', `同じ${w}の${esc(e.name)}。${e.team}からの指名は、遠のいたか…`, 2100); if (tok !== token) return;
          } else if (!hype && !aim) status.innerHTML = `<b class="red">同じ${w}が指名された（${rivals}人目）</b>`;
        }
        recent.push([e.team, `${nameHTML(e.name)}（${esc(e.pos)}）`, nameHTML(e.name), esc(e.pos)]);
        await pause(slow ? 620 : 460);
      } else if (st.k === 'seats') {
        gone = new Set(); title.textContent = '育成ドラフト';
        stage.innerHTML = `<div class="dr-hall" style="background-image:url('${PHOTO.hall}')"><p id="hallMsg">会場に、12球団が残っている</p><div>${st.order.map(t => `<i id="ht-${t}" class="${letters.has(t) ? 'letter' : ''} ${d.guess === t && letters.size > 1 ? 'aim' : ''}" style="${teamCss(t)}">${mark(t)}${t}</i>`).join('')}</div><b id="hallLeft">残り<em>12</em>球団</b></div>`;
        status.textContent = '選択を終えた球団から、席を立ちます'; await pause(1500);
      } else if (st.k === 'leave') {
        const t = st.teams[0], el = $(`ht-${t}`);
        if (st.slow && !fast) { document.querySelectorAll('.dr-hall .now').forEach(x => x.classList.remove('now')); el.classList.add('now'); $('hallMsg').textContent = `${t}、育成の指名は…`; if (slowSet.has(t)) { focus(t); sfx.heart(); } await pause(slowSet.has(t) ? 1500 : 700); if (tok !== token) return; }
        if (!st.isMe) {
          for (const x of st.teams) { const w = $(`ht-${x}`); w.classList.remove('now'); w.classList.add('off'); gone.add(x); $('hallMsg').textContent = `${x}、選択終了`; $('hallLeft').innerHTML = `残り<em>${12 - gone.size}</em>球団`; if (!fast) sfx.seat(); await pause(st.slow ? 480 : 230); if (tok !== token) return; }
          await pause(st.slow ? 200 : 260);
        } else if (!st.slow) await pause(300);
      } else if (st.k === 'named') {
        const label = d.finalRound === 1 ? '1位' : d.finalRound === 1.5 ? '外れ1位' : d.finalRound === 7 ? '育成1位' : `${d.finalRound}位`;
        title.textContent = ''; status.textContent = '';
        stage.innerHTML = `<div class="dr-named" style="--tc:${TEAM[d.team][0]};background-image:url('${PHOTO.called}')"><div class="confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, n) => `<i style="left:${(n * 29) % 100}%;background:${['#facc15', '#ef4444', '#38bdf8', '#fff', TEAM[d.team][0]][n % 5]};animation-delay:${(n % 9) * 0.13}s"></i>`).join('')}</div>
          <div class="tm" style="${teamCss(d.team)}">${d.team}</div><p class="rk">${label}指名</p><p class="nm">${nameHTML(run.name)}</p><p class="tx">${guessHit() ? '予想どおりの球団に、名前が呼ばれた！' : '名前が、呼ばれた！'}</p></div>`;
        flash(); sfx.fanfare();
        await next(SC.boundMissed(run.bound, d.finalRound) ? '返事をする' : '号外を見る'); if (tok !== token) return;
      } else {
        title.textContent = '全球団、選択終了'; status.textContent = ''; sfx.miss();
        stage.innerHTML = `<div class="dr-scene wait miss ${run.mode}" style="background-image:url('${PHOTO.miss[run.mode]}')"><p><small>ドラフト会議、終了</small><b>${esc(run.name)}の名前は、<br>最後まで呼ばれなかった</b></p></div>`;
        await next('結果へ'); if (tok !== token) return;
      }
      // 巡の途中の場面（着信・隣の歓声）。決めておいた番目を過ぎたら挟む
      if (['flash', 'pick'].includes(st.k) && !st.isMe && extra && ++shown === extra.at && !fast && i >= resume && steps[i + 1] && steps[i + 1].rk === st.rk) {
        const e = st.evs ? st.evs[st.evs.length - 1] : st.ev; await pause(200); if (tok !== token) return;
        if (extra.kind === 'phone') { phoned = true; await phoneCall(); } else if (extra.kind === 'cheer' && cut.last !== st.rk) { cheers++; sfx.cheer(); await cutin('cheer', PHOTO.cheer, '隣の控室から、歓声', `呼ばれたのは、${esc(e.name)}`, 2000); }
        if (tok !== token) return;
      }
    }
    finishDraft();
  }
  // 自分で選んだ予想の球団から指名されたか
  const guessHit = () => !!(run.draft && run.draft.guess && run.draft.letters > 1 && !run.draft.noGuess && run.draft.guess === run.draft.team);
  let drNext = null, drSkip = null, drGuess = null;
  // 自分の指名が重なったときの抽選。封筒は選ばず、球団が引く結果を見守る
  async function playMyLottery(ev, tok, ui) {
    const winIdx = ev.teams.indexOf(ev.win), quiet = reduced();
    ui.title.textContent = ''; ui.status.textContent = '';
    ui.stage.innerHTML = `<div class="lo"><div class="lo-live"><b>● LIVE</b><span>AIドラフト会議</span><i>第1巡 抽選</i></div>
      <div class="lo-name"><small>競合発生 ─ 抽選へ</small><div><b>${nameHTML(run.name)}</b><em>${ev.teams.length}球団競合</em></div></div>
      <p id="loMsg">球団の代表が、封筒を引いていきます</p>
      <div class="lo-envs ${ev.teams.length > 4 ? 'many' : ''}">${ev.teams.map((t, n) => `<div class="lo-slot" id="ls-${n}"><div class="lo-env"><div class="body"></div><div class="flap"></div><div class="letter">${n === winIdx ? '<span class="stamp">交渉権<br>確定</span>' : ''}</div><div class="pocket"></div></div><div class="who" style="${teamCss(t)}">${t}</div></div>`).join('')}</div></div>`;
    sfx.push(); await cutin('draw', PHOTO.draw, '運命の抽選！', `${ev.teams.length}球団が、${esc(run.name)}の交渉権をかけて箱の前へ`, 2200); if (tok !== token) return;
    await wait(500);
    for (let n = 0; n < ev.teams.length; n++) { if (tok !== token) return; $(`ls-${n}`).classList.add('drawn'); $('loMsg').textContent = `${ev.teams[n]}が引いた`; sfx.call(); await wait(650); }
    if (tok !== token) return;
    $('loMsg').textContent = '一斉に、開封！'; if (!quiet) sfx.drum();
    await wait(1700); if (tok !== token) return;
    const slots = ev.teams.map((t, n) => $(`ls-${n}`));
    slots.forEach(s => s.classList.add('open')); await wait(quiet ? 200 : 900); if (tok !== token) return;
    slots.forEach((s, n) => s.classList.add(n === winIdx ? 'win' : 'lose'));
    slots[winIdx].scrollIntoView({ block: 'nearest' });
    flash(); sfx.stamp(true); $('loMsg').innerHTML = `<b class="gold">${ev.win}が、交渉権を獲得！</b>`;
    await wait(1900); if (tok !== token) return;
  }
  function finishDraft() {
    const d = run.draft, r = d.finalRound, q = inquiry();
    if (r === 8) {
      if (run.stage !== 'dokuritsu') { run.result = { kind: 'miss', letters: d.letters }; run.boost = true; run.revenge = true; run.seed = newSeed(); run.plan = null; }
      else if (d.letters >= SC.TUNE.lastStandLetters) run.result = { kind: 'last', letters: d.letters, team: q.sortedTeams[0].name };
      else run.result = { kind: 'ended', letters: d.letters };
    } else if (SC.boundMissed(run.bound, r)) run.result = { kind: 'refused', letters: d.letters, team: d.team, finalRound: r, rankLabel: SC.roundLabel(r, d.bidCount) };
    else turnPro(d.team, r, SC.roundLabel(r, d.bidCount), d.bidCount, q);
    go(run.result.kind === 'pro' ? 'paper' : 'result');
  }
  // プロ入り：1年目の成績と引退までの通算を、ここで1回だけ決める（通算の1年目は、画面に出す1年目の成績そのもの）
  function turnPro(team, finalRound, rankLabel, bidCount, q) {
    const pit = run.mode === 'pitcher';
    const nos = finalRound === 7 ? [121, 125, 128, 132] : finalRound <= 1.5 ? (pit ? [11, 17, 18, 19, 21] : [1, 3, 5, 7, 8, 9, 55]) : (pit ? [28, 34, 41, 46, 47, 54] : [25, 31, 38, 44, 51, 61]);
    const kind = run.revenge ? 'grit' : finalRound <= 1 ? 'star' : finalRound === 7 || run.stage === 'hs' ? 'raw' : q.maxPart.val >= 80 ? 'tool' : 'ready';
    run.result = { kind: 'pro', team, finalRound, rankLabel, bidCount, letters: q.count, trendTone: q.trendFit.tone, jerseyNo: pick(nos), quote: SC.scoutQuote(kind) };
    const p = playerOf();
    run.career = SC.simulateCareer(p, data);
    run.season = run.career.first;
  }

  // ---------- 11. 通算の見せ方 ----------
  const f3 = v => v.toFixed(3).replace(/^0/, '');
  function careerMetrics(c) {
    const t = c.tot, era = t.ip > 0 ? (t.er * 9 / t.ip) : 0;
    return run.mode === 'batter' ? [
      { label: '安打', value: t.h.toLocaleString(), hi: t.h >= 2000 }, { label: '本塁打', value: t.hr, hi: t.hr >= 400 }, { label: '打点', value: t.rbi.toLocaleString(), hi: t.rbi >= 1000 },
      { label: '打率', value: t.ab ? f3(t.h / t.ab) : '—', hi: t.h / Math.max(1, t.ab) >= 0.285 }, { label: '盗塁', value: t.sb, hi: t.sb >= 300 }, { label: 'タイトル', value: `${c.titles}回`, hi: c.titles >= 3 }
    ] : [
      { label: '勝敗', value: `${t.w}勝${t.l}敗`, hi: t.w >= 200 }, { label: '防御率', value: t.ip ? era.toFixed(2) : '—', hi: t.ip > 0 && era <= 2.6 }, { label: 'セーブ', value: t.sv, hi: t.sv >= 250 },
      { label: 'ホールド', value: t.hld, hi: t.hld >= 250 }, { label: '奪三振', value: t.so.toLocaleString(), hi: t.so >= 2000 }, { label: 'タイトル', value: `${c.titles}回`, hi: c.titles >= 3 }
    ];
  }
  function careerHeadline(c) {
    if (!c.tot.g) return '⚾ 一軍の舞台には、最後まで立てなかった';
    const rec = (c.legends.length ? c.legends : c.records)[0];
    if (c.isLegend) return `👑 伝説級！ ${rec ? rec + 'を達成' : '球史に名を刻む'}`;
    if (c.isRecord) return `🏆 金字塔！ ${rec}を達成`;
    if (c.titles >= 3 || c.totalManYen >= 200000) return '🌟 球界を代表するスターになった';
    if (c.yearsCount >= 12 && c.best.summary) return '🔥 長く一軍で戦い抜いた';
    return `⚾ ${c.yearsCount}年のプロ野球人生を駆け抜けた`;
  }
  const careerLine = c => { const t = c.tot; return run.mode === 'batter' ? `通算${t.h.toLocaleString()}安打・${t.hr}本塁打・${t.rbi.toLocaleString()}打点` : `通算${t.w}勝${t.l}敗・${t.sv}S・${t.hld}H・${t.so.toLocaleString()}奪三振`; };

  // ---------- スクラップ帳（この端末だけに置く） ----------
  const SCRAP_KEY = 'dt9_scout_scrapbook_v1';
  const NPB12 = ['巨人', '阪神', 'DeNA', '広島', 'ヤクルト', '中日', 'ソフトバンク', '日本ハム', 'ロッテ', '楽天', 'オリックス', '西武'];
  const BADGES = [ // id は保存済みの記録とそろえるため変えない
    { id: 'bid_monster', icon: '👑', title: '競合の怪物', desc: '3球団以上の1位指名が重なる' },
    { id: 'full_inquiry', icon: '✉️', title: '全球団から調査書', desc: '12球団すべてから調査書が届いてプロ入り' },
    { id: 'gekokujo', icon: '⚡', title: '下克上', desc: '4位以下・育成から、1年目にタイトル' },
    { id: 'rank_bound_win', icon: '⚖️', title: '強気の交渉', desc: '上位縛りで、3位以内の指名' },
    { id: 'indie_revenge', icon: '🔥', title: '逆襲のプロ入り', desc: '指名漏れや入団拒否から、出直してプロ入り' },
    { id: 'trend_rider', icon: '📰', title: '時代の寵児', desc: 'その年の指名傾向が追い風で、1位指名' },
    { id: 'meikyukai', icon: '🏆', title: '金字塔', desc: '2000安打・400本塁打・300盗塁・200勝・250セーブ・250ホールド・2000奪三振のどれか' },
    { id: 'yomi', icon: '🔮', title: '読みどおり', desc: '予想した球団から指名される' },
    { id: 'legend_dna', icon: '🌟', title: '伝説のDNA', desc: 'Sランクの能力か、OBの能力を2つ以上' }
  ];
  function loadScrap() {
    const r = store.get(SCRAP_KEY) || {}, o = x => (x && typeof x === 'object' ? x : {});
    return { teams1st: o(r.teams1st), badges: o(r.badges) };
  }
  function unlock(withCareer) {
    const sb = loadScrap(), r = run.result, got = [];
    if (r.finalRound <= 1.5 && NPB12.includes(r.team) && !sb.teams1st[r.team]) { sb.teams1st[r.team] = run.name; got.push(`${r.team}のドラフト1位`); }
    const add = (id, ok) => { if (ok && !sb.badges[id]) { sb.badges[id] = true; got.push(`「${BADGES.find(b => b.id === id).title}」`); } };
    add('bid_monster', r.bidCount >= 3); add('full_inquiry', r.letters >= 12); add('gekokujo', r.finalRound >= 4 && run.season.titles.length > 0);
    add('rank_bound_win', run.bound === 'top3' && r.finalRound <= 3); add('indie_revenge', run.revenge); add('yomi', guessHit()); add('trend_rider', r.finalRound <= 1.5 && r.trendTone === 'good');
    add('legend_dna', run.parts.some(p => p.val >= 90) || run.parts.filter(p => p.team && p.team.includes('OB')).length >= 2);
    add('meikyukai', withCareer && run.career.isRecord);
    if (got.length) { store.set(SCRAP_KEY, sb); toast(`📒 スクラップ帳に追加：${got.join('、')}`, 3600); }
  }

  // ---------- 選手の保存（10人まで。AIドラフト〔index.html〕の「ガチャの選手も入れる」で読む。形を変えるときは index.html の読み込み側も直す） ----------
  const SAVE_KEY = 'dt9_gacha_saved_v1', SAVE_MAX = 10;
  const loadSaved = () => { const a = store.get(SAVE_KEY); return Array.isArray(a) ? a.filter(x => x && x.sid && x.name && x.stats) : []; };
  function entryOf() {
    const p = playerOf(), stats = {};
    p.finalParts.forEach(x => { if (['meet', 'pow', 'run', 'def', 'con', 'sta'].includes(x.key)) stats[x.key] = x.val; });
    return { sid: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), savedAt: new Date().toISOString().slice(0, 10), mode: p.mode, name: p.name, position: p.position, handedness: p.handedness,
      rarity: p.rarity.code, score: p.finalAvg, epithet: p.epithet, career: p.careerPathLabel, draftMemo: p.draftResult ? `${p.draftResult.team} ${p.draftResult.rankLabel}` : '', src: 'scout', stats };
  }
  function savedRow(e, act, label) {
    const st = e.stats, s = e.mode === 'pitcher' ? `球威${st.pow}・制球${st.con}・スタ${st.sta}` : `ミ${st.meet}・パ${st.pow}・走${st.run}・守${st.def}`;
    return `<li><div><b>${esc(e.name)}</b><small>${esc(e.position)}・${esc(s)}</small></div><button type="button" class="sg-mini" data-act="${act}" data-v="${esc(e.sid)}">${label}</button></li>`;
  }
  function saveRun(replaceSid) {
    if (run.savedSid) return;
    let list = loadSaved();
    if (replaceSid) list = list.filter(x => x.sid !== replaceSid);
    if (list.length >= SAVE_MAX) {
      const ul = $('fullList'); ul.hidden = false;
      ul.innerHTML = `<li class="none">保存は${SAVE_MAX}人までです。入れ替える選手を選んでください（選んだ選手は消えます）</li>${list.map(e => savedRow(e, 'swapSaved', '入れ替える')).join('')}`;
      return;
    }
    const e = entryOf(); list.push(e);
    if (!store.set(SAVE_KEY, list)) { toast('このブラウザでは保存できませんでした'); return; }
    run.savedSid = e.sid; save(); track('scout_save'); sfx.stamp(true);
    go('finish'); toast(`保存しました（${list.length}/${SAVE_MAX}）`);
  }

  // ---------- シェア ----------
  let shareFormat = 'wide', shareUrl = '';
  const lineOfPart = p => ({ label: p.label, name: `${p.name}${p.like ? 'タイプ' : '級'}`, value: p.kmh ? `${p.kmh}km` : String(p.val), hot: p.val >= 80 });
  // 一面の中身。kind：draft（指名の号外）・share（1年目と通算まで入れる）・legend（引退の特別号）
  function newsOf(kind) {
    const p = playerOf(), r = run.result, pro = SC.proCompare(run.mode, data, run.parts, run.position), c = run.career, s = run.season, top = run.parts.slice().sort((a, b) => b.val - a.val)[0];
    const label = r.finalRound === 1 ? '1位' : r.finalRound === 1.5 ? '外れ1位' : r.finalRound === 7 ? '育成1位' : `${r.finalRound}位`, who = `${p.name}（${p.careerShort}・${posLabel(p.position)}）`, weapon = `${top.name}${top.like ? 'タイプ' : '級'}の${top.label}`;
    const o = { mode: run.mode, photo: shotOf(1), lefty: isLefty(), color: TEAM[r.team][0], name: p.name, tableTitle: `${p.name}の能力`, parts: run.parts.map(lineOfPart), top: 'ドラフト会議 特別号外', main: `${r.team}${label.length > 2 ? ' ' : ''}${label}`,
      kicker: run.revenge ? `${p.careerShort}から逆襲のプロ入り` : r.bidCount >= 2 ? `${r.bidCount}球団競合！ 運命の抽選` : r.finalRound === 1 ? '単独1位！ 鮮やか一本釣り' : r.finalRound === 1.5 ? '外れ1位で射止めた大器' : r.finalRound <= 3 ? '上位指名！ 期待の星' : r.finalRound <= 6 ? 'プロの門をこじ開けた' : '育成から下克上へ',
      sub: pro.rank === 1 ? `現役の${pro.role}${pro.total}人と比べても「いちばん上」` : pro.rank <= pro.total * 0.45 ? `現役の${pro.role}${pro.total}人と比べて上から${pro.rank}番目級` : `武器は${weapon}`,
      lead: run.revenge ? '涙の指名' : r.finalRound <= 1.5 ? '控室に歓声' : r.finalRound === 7 ? '三ケタ番号の出発' : '控室に笑顔' };
    const pick1 = r.bidCount >= 2 ? `${r.bidCount}球団の1位指名が重なった${who}は、抽選の末に${r.team}へ。` : `${r.team}が${label}で${who}を指名した。`;
    o.body = `${pick1}武器は${weapon}。${run.revenge ? '一度は呼ばれなかった名前が、ついに会場に響いた。' : '控室で名前を聞くと、静かに拳を握った。'}背番号は${r.jerseyNo}。契約金${SC.yen(SC.contractOf(p))}、1年目の年俸は${SC.yen(SC.rookiePay(p))}。`;
    if (kind === 'share') o.body = `${pick1}1年目は${s.none ? '一軍出場なし' : s.summary}。${c.yearsCount}年の現役で${careerLine(c)}、生涯年俸は${SC.yen(c.totalManYen)}。`;
    if (kind === 'legend' || (kind === 'share' && c.isRecord)) {
      const rec = c.legends[0] || c.records[0];
      Object.assign(o, { photo: 'retire', badge: '特別号', main: rec, kicker: c.isLegend ? '球史に刻む伝説' : '金字塔！ 大記録達成', sub: `${r.team}ひと筋${c.yearsCount}年、${c.retireAge}歳で引退`, lead: 'さらばスター', top: '引退 特別号', body: `${r.team}の${p.name}が${c.retireAge}歳でユニフォームを脱いだ。${r.rankLabel.replace(/（.*）/, '')}で入団して${c.yearsCount}年。${careerLine(c)}を残し、獲得したタイトルは${c.titles}回。いちばん良かった年は${c.best.summary}。` });
    }
    return o;
  }
  async function showNews(kind, tok) {
    [PHOTO.sign, run.season.none ? PHOTO.farm[run.mode] : PHOTO.star, PHOTO.retire, PHOTO.field].forEach(u => { new Image().src = u; }); // このあとの画面の写真
    const cv = document.createElement('canvas'); await window.ScoutPaper.draw(cv, newsOf(kind), 'tall'); if (tok !== token) return;
    const im = $('newsImg'); im.src = cv.toDataURL('image/jpeg', 0.9); await im.decode().catch(() => {}); if (tok !== token) return;
    im.classList.add('in'); sfx.spin(); setTimeout(() => { if (tok === token) flash(); }, reduced() ? 0 : 860);
  }
  function shareData() {
    const p = playerOf(), r = run.result, s = run.season;
    return { rarity: p.rarity.code, inquiryCount: r.letters, careerPath: p.careerPathLabel, playResult: `${r.team} ${r.rankLabel}（#${r.jerseyNo}）`, catchphrase: p.epithet, name: p.name, roleLabel: `${p.mode === 'batter' ? '野手' : '投手'}・${posLabel(p.position)}`, handedness: p.handedness,
      overallScore: p.finalAvg, salary: s.salary, seasonYear: 1, parts: p.finalParts.map(x => ({ catLabel: x.label, name: x.name, team: x.team, kmh: x.kmh, val: x.val, originLabel: x.originLabel || '' })), stats: s.metrics.slice(0, 6), titles: s.titles.map(t => t.replace(/^\S+\s/, '')), scoutNote: '' };
  }
  async function renderShare() {
    const tok = token, f = shareFormat, cv = $('shareCanvas');
    if (f === 'card') window.ScoutShareCard.draw(cv, shareData()); else await window.ScoutPaper.draw(cv, newsOf('share'), f);
    if (tok !== token || f !== shareFormat) return;
    shareUrl = cv.toDataURL('image/png'); const im = $('shareImg'); im.src = shareUrl; im.className = f;
  }
  // スマホは <a download> だと写真に入らないので、まず OS の共有シートを開く（「画像を保存」で写真に入る）。使えない端末だけダウンロード
  function saveImage() {
    const name = `dreamteam9-candidate${shareFormat === 'wide' ? '' : '-' + shareFormat}.png`;
    try {
      const bin = atob(shareUrl.split(',')[1]), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const file = new File([arr], name, { type: 'image/png' });
      if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
    } catch (e) { /* 共有できなければダウンロードにする */ }
    const a = document.createElement('a'); a.href = shareUrl; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  function shareText() {
    const r = run.result, c = run.career;
    return `【ドラフト候補ガチャ】\n${run.name}（${SC.STAGE_META[run.stage].short}・${posLabel(run.position)}・総合${GC.scoreOf(run.parts)}点）\n✉️ 調査書 ${r.letters}/12球団 → ${r.team} ${r.rankLabel}\n📊 1年目 ${run.season.summary}\n🏆 ${careerLine(c)}${c.isRecord ? `【${(c.legends[0] || c.records[0])}】` : ''}\nhttps://dreamteam9.com/draft-candidate.html`;
  }

  // ---------- 画面を出した後の動き ----------
  const AFTER = {
    setup1() {
      const inp = $('nameInput');
      inp.addEventListener('input', () => {
        let v = Safety.sanitizeTyping(inp.value);
        if (Safety.countChars(v) > 12) v = Safety.truncateChars(v, 12);
        if (v !== inp.value) inp.value = v;
        form.name = v; $('nameError').hidden = true; fillBack();
      });
      const bk = $('backInput');
      bk.addEventListener('input', e => { if (e.isComposing) return; const v = BackName.clean(bk.value); if (v !== bk.value) bk.value = v; form.back = v; form.backMine = true; $('backNote').hidden = $('nameError').hidden = true; });
      bk.addEventListener('compositionend', () => { const w = BackName.romaji(bk.value.trim()) || bk.value; form.back = bk.value = BackName.clean(w); form.backMine = true; $('backNote').hidden = true; });
    },
    roll: playRoll, letters: playLetters, draft: playDraft, paper(t) { showNews('draft', t); ScoutJersey.prepare(PHOTO.sign).catch(() => {}); }, legend: t => showNews('legend', t),
    result(t) { if (run.result.kind === 'pro') ScoutJersey.draw($('jersey'), { src: PHOTO.sign, name: backOfRun(), no: run.result.jerseyNo, team: run.result.team }).then(() => setTimeout(() => { if (t === token) sfx.stamp(true); }, reduced() ? 0 : 640)); }, // 背番号が付いたら音
    season() { unlock(false); if (run.season.titles.length) sfx.fanfare(); else sfx.stamp(true); },
    career() { unlock(true); if (run.career.isRecord) { sfx.fanfare(); flash(); } else sfx.stamp(true); },
    finish() { if (run.career) renderShare(); }
  };

  // ---------- 押したときの動き ----------
  const ACT = {
    sound(el) { sfx.on = !sfx.on; store.set('dt9_scout_sound_v1', sfx.on); $('soundBtn').textContent = sfx.on ? '🔊 音 オン' : '🔇 音 オフ'; if (el.classList.contains('dr-snd')) el.textContent = sfx.on ? '🔊' : '🔇'; },
    back() { const t = backOf(screen); if (t) go(t); },
    random() { form.name = randomName(form.mode); $('nameInput').value = form.name; $('nameError').hidden = true; fillBack(); },
    mode(el) {
      form.mode = el.dataset.v; form.position = form.mode === 'batter' ? '遊撃' : '先発'; form.focus = form.mode === 'batter' ? 'pow' : 'vel';
      document.querySelectorAll('.sg-pick').forEach(b => b.classList.toggle('on', b === el));
    },
    toSetup2() {
      const n = Safety.sanitize(form.name).trim(), bad = nameProblem(n) || (Safety.hasBannedWord(form.back) ? '使えない言葉が含まれています' : null);
      if (bad) { const e = $('nameError'); e.textContent = bad; e.hidden = false; return; }
      form.name = n; go('setup2');
    },
    pos(el) { form.position = el.dataset.v; go('setup2'); }, hand(el) { form.hand = el.dataset.v; go('setup2'); }, focus(el) { form.focus = el.dataset.v; go('setup2'); },
    start() { if (data) startRun(); },
    resume() { run = store.get(RUN_KEY); if (run) go(run.screen); },
    collection() { go('collection'); },
    toLetters() { go('letters'); }, toCourse() { go('course'); }, toTrend() { go('trend'); }, toAdvance() { go('advance'); },
    toDraft() { if (run.stage === 'dokuritsu') { run.bound = 'any'; go('draft'); } else go('bound'); },
    bound(el) { run.bound = el.dataset.v; save(); document.querySelectorAll('.sg-option').forEach(b => b.classList.toggle('on', b === el)); $('boundNote').textContent = boundNote(); },
    declare() { sfx.stamp(true); go('draft'); },
    swap(el) {
      const i = Number(el.dataset.v), max = SC.STAGE_META[run.stage].maxSwaps;
      if (run.swapAll) { run.swapAll = false; run.swap = [i]; }
      else if (run.swap.includes(i)) run.swap = run.swap.filter(x => x !== i);
      else { if (run.swap.length >= max) run.swap.shift(); run.swap.push(i); }
      go('swap');
    },
    swapAll() { run.swapAll = !run.swapAll; go('swap'); }, toSwap() { go('swap'); },
    swapDone() { const p = swapped(); if (JSON.stringify(p) !== JSON.stringify(run.parts)) run.lettersDone = false; run.parts = p; sfx.stamp(true); go('letters'); },
    planFocus(el) { run.plan.focus = el.dataset.v; go('advance'); },
    move() { const f = run.plan.focus; run.plan = null; moveStage(f); },
    drNext() { if (drNext) { const f = drNext; drNext = null; f(); } }, drSkip() { if (drSkip) drSkip(); }, guess(el) { if (drGuess) drGuess(el.dataset.v); },
    waitYear: waitOneYear,
    takeLast() { const q = inquiry(); turnPro(run.result.team, 7, '育成ドラフト最終枠', 0, q); go('paper'); },
    toSeason() { go('season'); }, toCareer() { go(run.career.isRecord ? 'legend' : 'career'); }, toTotals() { go('career'); }, toResult() { go('result'); }, toFinish() { go('finish'); },
    save() { saveRun(); }, swapSaved(el) { saveRun(el.dataset.v); },
    delSaved(el) { const l = loadSaved(), e = l.find(x => x.sid === el.dataset.v); if (e && confirm(`${e.name} を消しますか？`)) { store.set(SAVE_KEY, l.filter(x => x !== e)); go('collection'); } },
    resetScrap() { if (confirm('スクラップ帳の記録を消しますか？（保存した選手は消えません）')) { store.del(SCRAP_KEY); go('collection'); } },
    format(el) { shareFormat = el.dataset.v; document.querySelectorAll('[data-act=format]').forEach(b => b.classList.toggle('on', b === el)); renderShare(); },
    saveImage() { track('scout_image_save'); saveImage(); },
    postX() { track('scout_share_x'); window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText())}`, '_blank', 'noopener,noreferrer'); },
    copy() { if (navigator.clipboard) navigator.clipboard.writeText(shareText()).then(() => toast('投稿の文をコピーしました')).catch(() => {}); },
    again() { store.del(RUN_KEY); run = null; form.name = form.back = ''; form.backMine = false; go('setup1'); },
    restart() { if (confirm('この候補生をやめて、最初からやり直しますか？')) ACT.again(); }
  };
  document.addEventListener('click', e => {
    sfx.init();
    const el = e.target.closest('[data-act]');
    if (el) { if (el.disabled) return; if (!['drNext', 'drSkip', 'sound', 'start', 'declare'].includes(el.dataset.act)) sfx.tick(); ACT[el.dataset.act](el); return; }
    if (['roll', 'letters', 'draft'].includes(screen) && hurry && !e.target.closest('a')) hurry();
  });

  // ---------- はじめ ----------
  document.addEventListener('DOMContentLoaded', () => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    $('soundBtn').textContent = sfx.on ? '🔊 音 オン' : '🔇 音 オフ';
    const old = store.get(RUN_KEY);
    let sameTab = false; try { sameTab = sessionStorage.getItem('dt9_scout_tab') === '1'; sessionStorage.setItem('dt9_scout_tab', '1'); } catch (e) { /* 使えなくても続ける */ }
    const ready = fetch('data/gacha-players.json').then(r => { if (!r.ok) throw new Error('http-' + r.status); return r.json(); }).then(d => { data = d; realNames = Safety.buildRealNameSet(d.realNames || []); });
    if (old && old.v === 3 && sameTab && VIEW[old.screen]) {
      // 読み直し・戻って来たとき：続きの画面から
      ready.then(() => { run = old; if (run.stage) { Engine.load().catch(() => {}); preloadPhotos(); } go(run.screen); }).catch(fail);
    } else { go('setup1'); ready.then(() => { if (screen === 'setup2') go('setup2'); }).catch(fail); }
    function fail(e) { console.error(e); $('app').innerHTML = '<div class="scout-paper sg-card"><p>選手のデータを読み込めませんでした。時間をおいて、もう一度開いてください。</p></div>'; }
  });
  window.ScoutApp = { get run() { return run; }, get screen() { return screen; }, get data() { return data; }, go, draftSteps, inquiry, GAP };
})();
