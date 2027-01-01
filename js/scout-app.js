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

  const TEST = document.body.dataset.test === '1', K = k => `dt9_scout_${TEST ? 'next_' : ''}${k}`; // 確認用のページ：記録を別に置く。二刀流の素質を必ず出す設定も使える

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
  // 投手は打席を出さない（右投げ・左投げだけ）
  const HANDS_P = [['右投右打', '右投げ'], ['左投左打', '左投げ']], handText = (m, h) => (m === 'pitcher' ? (/^左投/.test(h || '') ? '左投げ' : '右投げ') : h || '');
  // 顔写真：野手0〜23・投手24〜47。1人につき高校・大学・社会人の3枚が横に並んだ画像。続けて育てても、同じ顔が出ないようにする
  const FACES_KEY = 'dt9_scout_faces_v1', FACE_POS = { hs: 0, univ: 1, indie: 2, dokuritsu: 2 }, faceSrc = id => `images/candidate/face/${id}.webp`;
  function newFace(mode) { const from = mode === 'pitcher' ? 24 : 0, old = store.get(FACES_KEY) || [], list = Array.from({ length: 24 }, (_, i) => from + i), free = list.filter(i => !old.includes(i)), id = pick(free.length ? free : list); store.set(FACES_KEY, old.filter(i => i !== id).concat(id).slice(-36)); return id; }
  const faceHTML = (stage = run.stage, cls = '') => (run.face === undefined ? '' : `<span class="sg-face ${cls}"><img src="${faceSrc(run.face)}" alt="" style="margin-left:-${FACE_POS[stage] * 100}%" onerror="this.parentNode.remove()"></span>`);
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
  const RUN_KEY = K('run_v1');
  let data = null, realNames = null;
  let form = { mode: 'batter', name: '', back: '', backMine: false, position: '遊撃', hand: '右投左打', focus: 'pow' };
  let run = null;           // 遊んでいる1人分
  let screen = 'setup1';    // 今の画面
  let backTo = 'setup1';    // スクラップ帳を開く前の画面
  let token = 0;            // 画面を変えたら増やす。前の画面の演出はこれを見て止まる
  let hurry = null;         // 演出の待ち時間を今すぐ終わらせる関数
  let paperBack = false;    // まとめから号外を見ているとき
  let allOut = false;       // 「全部出す」を押したあと
  const OVER = ['collection', 'share', 'stats']; // 遊んでいる画面の上に開く画面。閉じると元の画面に戻る
  const save = () => { if (run) { run.screen = OVER.includes(screen) ? backTo : screen; store.set(RUN_KEY, run); } };
  function track(name) { try { if (typeof gtag === 'function') gtag('event', name); } catch (e) { /* 記録できなくても続ける */ } }

  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 早送り（オンにすると、次に開いたときもオンのまま）：待ち時間を短くし、途中の演出を省く。覚醒ラッシュだけは見せる
  // 速さ：n ふつう、x2 演出は全部見せたまま2倍の速さで、質問のない画面は自動で次へ、fast 早送り（途中の演出を省く）
  let speed = store.get('dt9_scout_speed_v1') || (store.get('dt9_scout_fast_v2') === true ? 'fast' : 'n'), fastOn = speed === 'fast', dbl = speed === 'x2';
  const SPEEDS = { n: ['ふつう', '速さを「ふつう」にしました'], x2: ['2倍', '演出を見せたまま、2倍の速さで進みます。質問のない画面は自動で次へ進みます'], fast: ['早送り', '早送りにしました。途中の演出を省きます'] };
  function setSpeed(v) { speed = v; fastOn = v === 'fast'; dbl = v === 'x2'; store.set('dt9_scout_speed_v1', v); document.documentElement.classList.toggle('sg-x2', dbl); if (show) show.rate = dbl ? 2 : 1; }
  // 2倍のときは、画面の動き（CSS）も2倍にする
  ['animationstart', 'transitionrun'].forEach(k => document.addEventListener(k, e => { if (!dbl || !e.target.getAnimations) return; try { e.target.getAnimations({ subtree: false }).concat(e.pseudoElement ? e.target.getAnimations({ subtree: true }) : []).forEach(a => { a.playbackRate = 2; }); } catch (x) { /* 速さが変えられない端末では、ふつうの速さのまま */ } }, true));
  // 待つ。画面をタップすると、その待ちだけ短くなる。full は早送りでも短くしない
  function wait(ms, full) {
    return new Promise(res => {
      const end = () => { clearTimeout(t); if (!$('sheet').hidden) { t = setTimeout(end, 200); return; } if (hurry === end) hurry = null; res(); };
      let t = setTimeout(end, (fastOn || allOut) && !full ? (allOut ? 12 : ms >= 1300 ? 420 : Math.max(16, ms * 0.16)) : dbl ? ms * 0.5 : ms); hurry = end;
    });
  }

  // カットインなど、読み切ってほしい場面の待ち。keep のあいだは、画面を押しても飛ばない
  async function hold(ms, keep = 1300) { hurry = null; await new Promise(r => setTimeout(r, dbl ? keep * 0.5 : keep)); await wait(ms - keep); }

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
  function randomName() {
    for (let i = 0; i < 20; i++) { const n = AmateurNames.random(); if (!Safety.check(n, realNames) && Safety.countChars(n) <= 12) return n; }
    return '神宮 太郎';
  }

  // ---------- 二刀流 ----------
  // run.two：もう片方の能力 { state, mode, position, parts, focus, at（見つかった進路）, before・rolled・rollDone・swap（進学のときの、もう片方の抽選と入れ替え） }。state：found（どうするか、まだ決めていない）／two（二刀流）／one（片方に絞った）
  // 二刀流のあいだは、評価の高いほうをいつも run の側（本職）に置く（leadTwo）。ドラフト会議や一面の写真は、そちらで決まる
  const MODE_NAME = { pitcher: '投手', batter: '野手' }, WAY_NAME = { two: '二刀流', pitcher: '投手', batter: '野手' };
  const twoOn = () => !!(run && run.two && run.two.state === 'two');
  const proWay = () => (run.result && ['pro', 'usa'].includes(run.result.kind) && run.result.way) || null; // プロでの使われ方
  const twoPro = () => !!(run && run.career && run.career.way); // 二刀流で入団した
  // ---------- 直接メジャーへ（計算は js/scout-usa.js） ----------
  // run.press.kind === 'us'：会見でメジャー挑戦を表明した。run.us：{ at, clubs, test, tested, sel, focus, odds }（声をかけている球団）。run.result.kind：'usgo'（指名なし）・'raid'（強行指名）・'usa'（契約した）
  // run.promise：強行指名の交渉で約束してもらったこと。run.past：アメリカから帰った選手の、向こうでの年。run.usDone：帰国の前までの歩み（帰国後に指名されなかったときは、これがまとめになる）
  const USA = SC.usa, usOn = () => !!(run && run.press && run.press.kind === 'us'), isUsa = () => !!(run && run.result && run.result.kind === 'usa'), LVN = i => USA.LV[i];
  const oneIn = p => (p < 0.015 ? 'ほとんどない' : p >= 0.67 ? '3人に2人より多い' : `約${Math.max(2, Math.round(1 / p))}人に1人`);
  const sideOf = m => (!run.two || run.mode === m ? run : run.two), evSide = x => SC.proCompare(x.mode, data, x.parts, x.position);
  const posText = () => (twoOn() ? `${posLabel(sideOf('pitcher').position)}／${posLabel(sideOf('batter').position)}` : posLabel(run.position)), posLong = () => (twoOn() ? `二刀流（${posText().replace('／', '・')}）` : posText());
  const handNow = () => handText(twoOn() ? 'batter' : run.mode, run.hand);
  function flip() { const t = run.two, a = { mode: run.mode, position: run.position, parts: run.parts, focus: run.focus }; run.mode = t.mode; run.position = t.position; run.parts = t.parts; run.focus = t.focus; Object.assign(t, a); run.before = run.rolled = t.before = t.rolled = null; }
  function leadTwo() { if (twoOn() && evSide(run.two).z > evSide(run).z + 1e-9) flip(); }
  // いま抽選の画面に出しているほう。roll は本職、roll2 と spark はもう片方。どちらも同じ演出で出す
  const reel = () => (run.two && (screen === 'roll2' || screen === 'spark') ? run.two : run);
  const pairOn = () => twoOn() && !!run.rolled && !!run.two.rolled; // 投手と野手を、続けて引いた進路
  const pairMax = (stage = run.stage) => SC.TWO.swaps[stage] || 0;
  // 二刀流の入れ替え：投手と野手を合わせて max つまで。2つの評価の合計が、いちばん上がる選び方
  function bestPair(max) {
    const side = x => { const up = x.before.map((_, i) => i).filter(i => x.rolled[i].val > x.before[i].val), L = []; for (let m = 0; m < 1 << up.length; m++) { const idx = up.filter((_, k) => m >> k & 1); L.push({ idx, z: SC.proCompare(x.mode, data, SC.swapParts(x.before, x.rolled, idx), x.position).z }); } return L; }, A = side(run), B = side(run.two);
    let best = null; A.forEach(a => B.forEach(b => { const n = a.idx.length + b.idx.length, v = a.z + b.z - n * 1e-6; if (n <= max && (!best || v > best.v)) best = { a: a.idx, b: b.idx, v }; })); return best;
  }
  // 抽選のあと：まだなら素質が見つかるかを引き、二刀流ならもう片方も引く
  function lookForTwo() {
    const t = run.two, now = run.rolled ? SC.swapParts(run.before, run.rolled, run.swap || []) : run.parts;
    if (t && t.state === 'two') {
      t.before = t.parts; t.rolled = SC.rollSecond(t.mode, data, run.stage, t.focus, run.boost, Math.random, t.parts); t.rollDone = false;
      const b = bestPair(pairMax()); run.swap = b.a; t.swap = b.b; run.swapMode = b.a.length + b.b.length ? 'pick' : 'none'; run.swapBest = run.swapMode; return;
    }
    if (t || !(run.wantTwo || SC.findTwo(run.rolled || run.parts))) return;
    const mode = SC.otherSide(run.mode), position = mode === 'pitcher' ? '先発' : 'DH', focus = pick(mode === 'pitcher' ? ['con', 'pow', 'vel'] : ['pow', 'meet']);
    run.two = { state: 'found', mode, position, focus, at: run.stage, rollDone: false, parts: SC.rollSecond(mode, data, run.stage, focus, false, Math.random, null, { mode: run.mode, parts: now, position: run.position }, position) };
  }
  // 抽選（と入れ替え）のあとに進む画面：素質が見つかったとき → もう片方の抽選、そうでなければ調査書
  const afterRoll = () => (run.two && run.two.state === 'found' ? 'spark' : 'letters');
  function chooseWay(w) {
    const t = run.two; track(`scout_way_${w}`);
    if (w === 'two') t.state = 'two'; else { if (w !== run.mode) { flip(); run.focus0 = 'any'; } t.state = 'one'; }
    run.lettersDone = false; leadTwo();
  }
  const partChips = ps => ps.map(p => `<div><small>${p.label}</small>${rankChip(p.val)}<b>${p.kmh || p.val}</b></div>`).join('');
  const twoStrip = () => ['pitcher', 'batter'].map(m => { const x = sideOf(m), e = evSide(x); return `<div class="sg-side"><p><b>${MODE_NAME[m]}</b><span>評価 ${e.v.toFixed(1)}<small>（目安 ${e.line.toFixed(1)}）</small></span></p><div class="sg-now">${partChips(x.parts)}</div></div>`; }).join('');
  // 球団の考え：二刀流で・投手で・野手で
  const wayTag = w => (w ? `<em class="way ${w}">${WAY_NAME[w]}</em>` : '');
  const waysLine = q => (q.ways && q.count ? `<div class="sg-ways">${['two', 'pitcher', 'batter'].map(w => `<span class="${w}"><small>${WAY_NAME[w]}で</small><b>${q.ways[w]}</b>球団</span>`).join('')}</div>` : '');
  // 二刀流の特徴を、評価の高さで短く言う
  const twoCall = () => { const lo = Math.min(evSide(run).z, evSide(run.two).z), hi = Math.max(evSide(run).z, evSide(run.two).z); return lo >= 0.3 ? '投打の怪物' : hi >= 0.6 ? '投げて打てる主役' : lo >= -1 ? '投打の二刀流' : '二刀流の原石'; };
  // 号外・調査書に出す能力：投手と野手から、高いものを合わせて5つ（どちらも2つは入れる）
  function topParts() {
    if (!twoOn()) return run.parts;
    const cut = m => sideOf(m).parts.slice().sort((a, b) => b.val - a.val), p = cut('pitcher'), b = cut('batter'), rest = p.slice(2).concat(b.slice(2)).sort((x, y) => y.val - x.val)[0], has = x => x === rest;
    return p.slice(0, 2).concat(p.slice(2).filter(has), b.slice(0, 2), b.slice(2).filter(has));
  }
  // 球団との話し合い（run.result.nego）。材料は、弱いほう（球団が使うつもりのないほう）の力・年齢・スタミナ・指名の順位
  function negoCtx() {
    const r = run.result, x = sideOf(SC.otherSide(r.way)), e = evSide(x), sta = sideOf('pitcher').parts.find(p => p.key === 'sta');
    return { low: r.low || 0, round: r.finalRound, sta: sta ? sta.val : 60, top: x.parts.slice().sort((a, b) => b.val - a.val)[0], gap: e.line - e.v, side: MODE_NAME[x.mode], age: run.entryAge || STAGE[run.stage].age, press: !!(run.press && run.press.kind === 'two'), bound: run.bound === 'two' };
  }
  // 返事が出たあと。認められたら二刀流、だめなら片方だけ（「二刀流でないと断る」と決めていたら、入団しない）
  function negoEnd() {
    const r = run.result, q = r.nego; r.asked = true; if (q.used.includes('cond')) r.cut = 0.8; if (q.used.includes('vow')) r.vow = true;
    if (q.st === 'ok') { settleWay('two'); return; } if (run.bound !== 'two') { settleWay(r.way); return; }
    run.result = { kind: 'refused', letters: r.letters, team: r.team, finalRound: r.finalRound, rankLabel: r.rankLabel, wish: null, twoNo: r.way }; run.career = run.season = null; leadTwo(); if (logNow()) logNow().out = `${r.team} ${r.rankLabel}を断る`;
  }
  function settleWay(way) { // プロでの使われ方を決めて、引退までを計算し直す
    const r = run.result; r.way = way; r.wayDone = true; if (way !== 'two') run.two.state = 'one';
    run.career = SC.simulateCareer(playerOf(), data); run.season = run.career.first; run.careerDone = false; run.yearsShown = 0; run.ddSeen = false;
  }
  // プロの歩みが止まる所：二桁勝利・二桁本塁打の号外、二刀流を続けるかの分かれ道、引退を選ぶ年、メジャーのオファー、FA。早い順（同じ年なら、引退するかを先に聞く）
  function stopOf(c) {
    const dd = c.way && !run.ddSeen ? c.seasons.findIndex(SC.isDD) : -1;
    return [dd >= 0 && { k: 'dd', i: dd }, c.call && !run.callSeen && { k: 'call', i: c.call.i }, c.wall && { k: 'wall', i: c.wall.i }, c.cut && { k: 'cut', i: c.cut.i }, c.fork && { k: 'fork', i: c.fork.i }, c.last && { k: 'last', i: c.last.i }, c.offer && { k: 'major', i: c.offer.i }, c.fa && { k: 'fa', i: c.fa.i }].filter(Boolean).sort((a, b) => a.i - b.i)[0] || null;
  }
  const FORK_SAY = { weak: f => `${MODE_NAME[f.weak]}では、2年続けて一軍に定着できていない。球団から「${MODE_NAME[f.keep]}に専念してはどうか」と話があった。`, hurt: () => 'けがで長く離れた。投げて打つ体への負担は大きい。片方に絞る道もある。', age: () => '30代も半ば。両方の練習を続けるのが、きつくなってきた。' };
  const bestFork = f => (f.why === 'hurt' ? 'two' : f.keep);
  const pitchRole = () => sideOf('pitcher').position;

  // ---------- 1人分の計算 ----------
  const trendOf = (stage = run.stage) => SC.TRENDS.find(t => t.key === run.trends[stage]) || SC.TRENDS[0];
  function inquiry(pressed = true) { // pressed：記者会見のあとの熱心さで見る（false は、会見の前）
    return SC.computeInquiry({ mode: run.mode, data, parts: run.parts, stageKey: run.stage, focusKey: run.focus, position: run.position, handedness: run.hand, trend: trendOf(), seed: run.seed, penalty: run.penalty, press: pressed ? pressNow() : null, wish: run.wish, two: twoOn() ? { mode: run.two.mode, parts: run.two.parts, focus: run.two.focus, position: run.two.position } : null, sure: run.usSure });
  }
  // ドラフト前の記者会見。run.press：null（まだ決めていない）／{ kind: 'none' | 'all' | 'two' | 'love' | 'no', teams, done }。teams：意中の球団（love）か、断る球団（no）。1〜3つ
  const pressNow = () => (run.press && run.press.kind !== 'none' ? run.press : null), loves = () => (run.press && run.press.kind === 'love' ? SC.pressTeams(run.press) : []), bans = () => (run.press && run.press.kind === 'no' ? SC.pressTeams(run.press) : []), isLove = t => loves().includes(t), isBan = t => bans().includes(t);
  // 前のドラフトから待っている球団（意中縛りで断った後）と、断ると決めたままの球団
  const wishes = () => [].concat(run.wish || []), ors = L => L.join('か'), ands = L => L.join('と');
  const newSeed = () => Math.floor(Math.random() * 100000) + 1;
  function otherTrend(key) { return pick(SC.TRENDS.filter(t => t.key !== key)).key; }
  // 「おまかせ」は、その場で武器を1つ選ぶ
  const realFocus = f => (f === 'any' ? pick(cats(form.mode)).key : f);
  // 候補生を1人作る（最初の抽選の結果まで決める）
  function makeRun() {
    const hs = pick(SC.TRENDS).key, univ = otherTrend(hs), indie = otherTrend(univ), dokuritsu = otherTrend(indie);
    const name = form.name || randomName();
    run = { v: 3, wish: null, mode: form.mode, name, back: form.name || form.backMine ? form.back.trim() : BackName.of(name).text, position: form.position, hand: form.hand, focus: realFocus(form.focus), focus0: form.focus,
      stage: 'hs', path: ['hs'], seed: newSeed(), shot: Math.random() < 0.5 ? 0 : 1, face: newFace(form.mode), trends: { hs, univ, indie, dokuritsu }, penalty: 0, entryAge: null, bound: 'any', revenge: false, boost: false, log: [], orig: { mode: form.mode, position: form.position }, wantTwo: TEST && !!form.two, usSure: TEST && !!form.us };
    run.parts = SC.rollStageParts(run.mode, data, 'hs', run.focus, false);
    if (run.usSure) run.parts.forEach(x => { const v = 73 + Math.floor(Math.random() * 11); if (x.val < v) { if (x.kmh) x.kmh = Math.min(162, Math.round(x.kmh + (v - x.val) * 0.45)); x.val = v; } });
    run.before = null; run.rolled = null; run.rollDone = false; run.lettersDone = false; run.hasRoll = true; lookForTwo();
    track('scout_play');
    Engine.load().catch(() => {}); // ドラフト会議で使う AIドラフトと、写真を先に読み込んでおく
    preloadPhotos();
  }
  // 次の進路へ：能力を新しく引く。このあと「入れ替える能力」の画面で、前の能力とどれを入れ替えるかを選ぶ
  function stepStage(f0, to, f2) {
    if (twoOn()) run.two.focus = !f2 || f2 === 'any' ? pick(cats(run.two.mode)).key : f2;
    const focus = f0 === 'any' ? pick(cats(run.mode)).key : f0;
    const next = to || STAGE[run.stage].next, age = ageAt(next);
    // 縛りで断った後に進学・就職したとき：年数がたつので、評価の下がり方は独立リーグで待つときの半分。球団の好みは新しい年のものになる
    if (run.result && run.result.kind === 'refused') { run.penalty = Math.round(SC.TUNE.boundMissPenalty / 2); run.revenge = true; run.seedNext = newSeed(); }
    if (!run.result && logNow()) logNow().out = `${STAGE[next].school}へ`;
    run.before = run.parts; run.stage = next; run.path.push(next); run.focus = focus;
    if (next === 'dokuritsu') run.trends.dokuritsu = otherTrend(run.trends.dokuritsu);
    run.rolled = SC.rollStageParts(run.mode, data, next, focus, run.boost, Math.random, run.before);
    // はじめは、スカウトの評価がいちばん高くなる選び方にしておく：入れ替えない／選んで何つか／全部
    const best = bestSwap(run.before, run.rolled, SC.STAGE_META[next].maxSwaps); run.swap = best.idx; run.swapMode = best.mode;
    run.swapBest = run.swapMode; run.swapSet = false;
    run.rollDone = false; run.lettersDone = false; run.hasRoll = true;
    if (run.seedNext) { run.seed = run.seedNext; run.seedNext = null; }
    lookForTwo();
    run.boost = false; run.press = null; run.pressSel = null; run.bound = 'any'; run.boundSet = false; run.draft = null; run.result = null; run.entryAge = age === STAGE[next].age ? null : age; run.plan = null; run.went = null;
  }
  const evalOf = (ps, x = run) => SC.proCompare(x.mode, data, ps, x.position).v;
  function bestSwap(a, b, max, x = run) {
    let best = { mode: 'none', idx: [], v: evalOf(a, x) }; const up = a.map((x, i) => i).filter(i => b[i].val > a[i].val);
    for (let m = 1; m < 1 << up.length; m++) { const idx = up.filter((_, k) => m >> k & 1); if (idx.length > max) continue; const v = evalOf(SC.swapParts(a, b, idx), x); if (v > best.v + 1e-9) best = { mode: 'pick', idx, v }; }
    const all = evalOf(b, x); return all > best.v + 1e-9 || (up.length === a.length && all >= best.v) ? { mode: 'all', idx: best.idx, v: all } : best;
  }
  // おすすめの理由：評価がいちばん上がる組み合わせ。伸びたのに選んでいない能力があれば、なぜかを書く
  function swapWhy(gain, max, sg) {
    const nm = i => run.before[i].label, role = SC.proCompare(run.mode, data, run.before, run.position).role;
    if (run.swapBest === 'none') return `おすすめは「入れ替えない」。どれを入れ替えても、${role}としてのスカウトの評価は上がらない。`;
    if (run.swapBest === 'all') return `おすすめは「全部入れ替える」。${role}としてのスカウトの評価が、いちばん上がる。`;
    const best = bestSwap(run.before, run.rolled, max).idx, off = run.before.map((_, i) => i).filter(i => run.rolled[i].val > run.before[i].val && !best.includes(i)).sort((a, b) => run.rolled[b].val - run.before[b].val - (run.rolled[a].val - run.before[a].val))[0];
    return `おすすめは${best.map(nm).join('と')}。${role}としてのスカウトの評価が、いちばん上がる選び方（${max}つまで）。${off === undefined ? '' : `${nm(off)}は+${run.before[off].kmh ? run.rolled[off].kmh - run.before[off].kmh : run.rolled[off].val - run.before[off].val}でも、評価は${sg(gain[off])}なので外してある。`}`;
  }
  // 全部が前より下がっていないときは、入れ替えを選ばなくてよい
  const allUp = () => !!run.rolled && run.rolled.every((x, i) => x.val >= run.before[i].val);
  // 入れ替えたあとの能力。swapMode：none＝入れ替えない、pick＝選んだものだけ、all＝全部
  const swapped = (x = run) => (run.swapMode === 'all' ? x.rolled : SC.swapParts(x.before, x.rolled, run.swapMode === 'pick' ? x.swap : []));
  function fixSwap() { const two = pairOn(), p = swapped(); if (two) run.two.parts = swapped(run.two); if (two || JSON.stringify(p) !== JSON.stringify(run.parts)) run.lettersDone = false; run.parts = p; run.swapSet = true; if (two) leadTwo(); }
  // 縛りで断った後、ふつうに進める先（高校→大学、大学→社会人）。社会人の次は独立リーグだけ
  // 進める先：高校からは大学・社会人・独立リーグ、大学からは社会人・独立リーグ。かかる年数は行き先で決まる
  const ROADS = { hs: ['univ', 'indie', 'dokuritsu'], univ: ['indie', 'dokuritsu'], indie: ['dokuritsu'] }, ROAD_YEARS = { univ: 4, indie: 3, dokuritsu: 1 };
  const ageAt = to => (run.entryAge || STAGE[run.stage].age) + ROAD_YEARS[to];
  const schoolNext = () => (['hs', 'univ'].includes(run.stage) ? STAGE[run.stage].next : null);
  // 縛りで断った：独立リーグで1年待ち、能力はそのままで翌年のドラフトへ
  function stepWait() {
    run.entryAge = (run.entryAge || STAGE[run.stage].age) + 1;
    run.stage = 'dokuritsu'; run.path.push('dokuritsu'); run.trends.dokuritsu = otherTrend(run.trends.dokuritsu);
    run.penalty = SC.TUNE.boundMissPenalty; run.revenge = true; run.boost = false; run.seed = newSeed();
    run.press = null; run.pressSel = null; run.bound = 'any'; run.draft = null; run.result = null; run.lettersDone = false; run.hasRoll = false; run.before = null; run.rolled = null;
  }

  // ---------- これまでの道のり（進路ごとの総合・調査書・結果） ----------
  const logNow = () => (run.log || [])[run.path.length - 1];
  function logStage() {
    const q = inquiry(), old = logNow() || {}, k = run.path.length - 1; run.log = run.log || [];
    run.log[k] = { st: run.stage, when: stageLine(), avg: q.avg, rar: q.rar.code, n: usOn() ? inquiry(false).count : q.count, pn: Math.max(0, q.count - inquiry(false).count), hot: usOn() ? inquiry(false).hotCount : q.hotCount, v: q.pro.v, z: q.pro.z, tr: q.trendFit.delta || 0, tag: q.trend.tag, pen: run.penalty || 0, vals: run.parts.map(p => p.kmh || p.val), out: old.out || '', m: run.mode, ...(twoOn() ? { two: ['pitcher', 'batter'].map(m => evSide(sideOf(m)).v), ways: q.ways } : {}) };
  }
  const prevLog = () => (run.log || []).slice(0, run.path.length - 1).filter(x => x && (!x.m || x.m === run.mode)).pop(); // 投手と野手が入れ替わったときは、評価の物差しが違うので比べない
  // 前の進路と比べて、調査書が増えた・減った理由。調査書の点の内訳（能力・指名傾向・入団拒否）の差を、大きい順に
  function whyMoved(q, prev) {
    const T = SC.TUNE, list = [
      { d: T.slope * (q.pro.z - prev.z), t: `スカウトの評価が ${prev.v.toFixed(1)} → ${q.pro.v.toFixed(1)}${q.count <= prev.n && q.pro.z > prev.z ? (q.pro.v < q.pro.line ? `。それでも支配下の目安 ${q.pro.line.toFixed(1)} には、あと${Math.max(0.1, q.pro.line - q.pro.v).toFixed(1)}届かない` : '') : ''}` },
      { d: T.trendScale * ((q.trendFit.delta || 0) - prev.tr), t: q.trendFit.delta < 0 && q.trendFit.delta > prev.tr ? '指名傾向の不利が、前のときより小さい' : q.trendFit.delta > 0 && q.trendFit.delta < prev.tr ? '指名傾向の追い風が、前のときより弱い' : q.trendFit.delta ? SC.trendSay(q.trend, q.trendFit, run.mode, run.stage) : prev.tr < 0 ? '前のときの、指名傾向の不利がなくなった' : '前のときの、指名傾向の追い風がなくなった' },
      { d: prev.pen - (run.penalty || 0), t: '入団を断ったことで、評価が下がった' },
      { d: prev.pn && !pressNow() ? -1.5 - prev.pn : 0, t: `前の記者会見で増えた${prev.pn || 0}球団ぶんは、もう数えない` }];
    const out = list.filter(x => Math.abs(x.d) >= 1.5).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)), move = q.count - prev.n;
    // 上の3つと逆に動いたときは、残りの1つ「球団ごとの好み」が動かしている
    if (move && !out.some(x => x.d > 0 === move > 0)) out.unshift({ d: move, t: move > 0 ? '好みに合う球団が増えた（球団の好みは毎年変わる）' : '好みに合う球団が減った（球団の好みは毎年変わる）' });
    return out;
  }
  function movedBox(q) {
    const p = prevLog(); if (!p) return '';
    const why = whyMoved(q, p), d = q.count - p.n, near = q.sortedTeams[0]; if (!q.count && near) why.push({ d: -1, t: `いちばん熱心な${near.name}でも ${near.heat}。64に届くと、調査書が来る` });
    return `<div class="sg-moved"><p>${p.when}のときは <b>${p.n}球団</b>${p.hot ? `（${envIcon(true)}${p.hot}）` : ''} → いま <b class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${q.count}球団</b>${q.hotCount ? `（${envIcon(true)}${q.hotCount}）` : ''}</p>${why.length ? `<ul>${why.map(x => `<li class="${x.d > 0 ? 'up' : 'down'}">${x.t}</li>`).join('')}</ul>` : '<ul><li>評価は、ほとんど変わっていない</li></ul>'}</div>`;
  }
  const got1 = k => !!(run.promise && run.promise.includes(k)) || undefined, shortOf = () => (run.past ? 'アメリカ帰り' : SC.STAGE_META[run.stage].short);
  function playerOf() {
    const avg = GC.scoreOf(run.parts), rar = SC.rarityOf(run.mode, avg);
    return { ...(twoOn() && (!proWay() || proWay() === 'two') ? { sub: { mode: run.two.mode, position: run.two.position, finalParts: run.two.parts } } : {}),
      mode: run.mode, name: run.name, position: run.position, handedness: handNow(), career: run.stage, entryAge: run.entryAge || undefined, draftBound: run.bound,
      careerPathLabel: run.path.map((k, i) => (run.past && i === run.path.length - 1 ? '米マイナー' : SC.STAGE_META[k].short)).join('→') + (isUsa() ? '→米マイナー' : ''), careerShort: shortOf(),
      early: got1('post'), first: got1('first'), cash: got1('cash'), past: run.past ? { seasons: run.past.seasons, bonus: run.past.bonus, major: run.past.major } : null,
      finalParts: run.parts, finalAvg: avg, rarity: rar, epithet: twoOn() ? twoCall() : GC.epithet(run.mode, run.parts, run.position),
      draftResult: run.result && run.result.kind === 'pro' ? run.result : null, isRevengeSuccess: run.revenge,
      club: run.result ? run.result.team : '', love: loves().length ? loves() : wishes().length ? wishes() : null, ban: bans().length ? bans() : run.ban || null, suitors: [...new Set(((run.draft || {}).events || []).filter(e => e.type === 'bids').flatMap(e => e.bids.filter(b => b.isMe).map(b => b.team)))] }; // love・suitors：FA で手を挙げやすい球団（会見で名前を挙げた球団・ドラフトで競合した球団）
  }

  // ---------- 画面の切り替えと「戻る」 ----------
  const PHASE = { setup1: 0, setup2: 0, roll: 1, roll2: 1, swap: 1, spark: 1, way: 1, letters: 2, course: 3, trend: 3, press: 3, meet: 3, bound: 3, advance: 3, draft: 4, paper: 4, result: 4, policy: 4, legend: 5, usa: 3, raidnews: 4, raid: 4, usdeals: 4, usspot: 4, usfocus: 4, usnews: 5, call: 5, wall: 5, cut: 5, feat: 5, fork: 5, career: 5, major: 5, deals: 5, moved: 5, fa: 5, fadeals: 5, fatalk: 5, fasign: 5, finish: 5, rush: 4, share: -1, collection: -1, stats: -1 };
  function backOf(s) {
    switch (s) {
      case 'setup2': return 'setup1';
      case 'swap': return pairOn() ? 'roll2' : 'roll';
      case 'roll2': return run.two.rollDone ? 'roll' : null;
      case 'letters': return run.two && run.two.at === run.stage || twoOn() ? null : run.rolled ? (run.lettersDone ? null : 'swap') : run.hasRoll ? 'roll' : null; // 調査書が届いたら、入れ替えはやり直せない
      case 'course': return 'letters';
      case 'trend': case 'press': return 'course';
      case 'bound': return pressNow() ? null : 'press'; // 会見で話したことは、取り消せない
      case 'advance': return run.result ? 'result' : 'course';
      case 'usa': return 'course';
      case 'usdeals': return run.result && run.result.kind !== 'raid' ? 'result' : null;
      case 'usspot': return 'usdeals';
      case 'usfocus': return usPick().test ? 'usdeals' : 'usspot';
      case 'wall': case 'cut': case 'call': return 'career';
      case 'career': return isUsa() ? null : 'result';
      case 'legend': return 'career';
      case 'major': case 'fork': case 'last': case 'feat': return 'career';
      case 'policy': return 'result';
      case 'deals': return run.career.offer && run.career.offer.kind === 'usfa' ? 'career' : 'major';
      case 'fa': return 'career';
      case 'fadeals': return run.career.fa && run.career.fa.clubs.some(x => x.n) ? null : 'fa'; // 話を始めたら、宣言は取り消せない
      case 'fatalk': return 'fadeals';
      case 'finish': return run.career ? 'career' : 'result';
      case 'collection': case 'share': case 'stats': return backTo;
      default: return null;
    }
  }
  function go(s) {
    const same = s === screen, y = window.scrollY; // 同じ画面の描き直し（選び直しなど）では、見ている位置を変えない
    if (OVER.includes(s) && !OVER.includes(screen)) backTo = screen;
    token++; hurry = null; allOut = false; if (s !== 'paper') paperBack = false; screen = s; save(); if (s !== 'draft') closeShow();
    if (s === 'letters' || s === 'draft') [...Object.values(PHOTO.room), PHOTO.cheer].forEach(u => { new Image().src = u; }); // 会議の待ち時間の写真を先に
    if (s === 'letters' && STAGE[run.stage].next) new Image().src = PHOTO.next[STAGE[run.stage].next]; // 進学の画面の写真を先に
    guard();
    document.body.classList.toggle('is-draft', s === 'draft'); document.body.dataset.screen = s;
    const bar = $('steps'); bar.innerHTML = PHASE[s] < 0 ? '' : [0, 1, 2, 3, 4, 5].map(i => `<span class="${i <= PHASE[s] ? 'on' : ''}"></span>`).join('');
    tools(s); closeSheet();
    const app = $('app'); app.innerHTML = `<section class="sg-screen" data-screen="${s}">${VIEW[s]()}</section>`;
    adsFor(app, s);
    window.scrollTo(0, same ? y : 0);
    if (AFTER[s]) AFTER[s](token);
  }
  // 広告の枠は、それぞれの画面のいちばん下（会議の画面を除く）と、まとめの画面の最初のカードの後ろ。画面を描き直しても広告が消えないよう、枠は #app の外に置いてあり、カードより後ろを #app2 に移す
  const AD_OF = { usa: 'choice', raidnews: 'result', raid: 'choice', usdeals: 'choice', usspot: 'choice', usfocus: 'choice', usnews: 'result', call: 'result', wall: 'choice', cut: 'choice', fa: 'choice', fadeals: 'choice', fatalk: 'choice', fasign: 'result', stats: 'career', spark: 'roll', way: 'choice', roll2: 'roll', policy: 'choice', fork: 'choice', last: 'choice', feat: 'result', setup2: 'menu', share: 'menu', collection: 'menu', roll: 'roll', swap: 'roll', letters: 'letters', course: 'choice', trend: 'choice', press: 'choice', meet: 'choice', bound: 'choice', advance: 'choice', paper: 'result', result: 'result', career: 'career', legend: 'career', rush: 'career', finish: 'finish', major: 'choice', deals: 'choice', moved: 'result' };
  function adsFor(app, s) {
    const rest = $('app2'), ads = window.dtAds; if (!rest) return;
    rest.innerHTML = '';
    if (s === 'finish') { const sec = document.createElement('section'), from = app.firstElementChild; sec.className = 'sg-screen'; while (from.children[1]) sec.appendChild(from.children[1]); rest.appendChild(sec); }
    if (!ads) return;
    new Set(Object.values(AD_OF)).forEach(k => ads[k === AD_OF[s] ? 'show' : 'hide'](`candidate_${k}`));
    ads[s === 'setup1' || (AD_OF[s] && AD_OF[s] !== 'roll' && s !== 'rush') ? 'show' : 'hide']('candidate_side'); // 横の枠：抽選と会議の画面では出さない
  }
  // スマホの「戻る」：ページの外に出さず、1つ前の画面に戻す。戻れない画面（抽選・ドラフトの後など）では、その画面のまま
  let guarded = false;
  function guard() { if (screen !== 'setup1' && !guarded) { history.pushState({ scout: 1 }, ''); guarded = true; } }
  window.addEventListener('popstate', () => {
    if (!guarded) return;
    guarded = false;
    const t = backOf(screen);
    if (t) go(t); else { guard(); toast(screen === 'letters' ? '調査書が届いたので、入れ替えは決まりました' : 'この場面からは戻れません。進み具合はそのままです'); }
  });
  let toastTimer = null;
  function toast(msg, ms = 2600) {
    const el = $('toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  // ---------- 遊んでいるあいだの道具（画面のいちばん上） ----------
  function tools(s) {
    const el = $('tools'), show = !!run && PHASE[s] > 0 && !['finish', 'rush'].includes(s); el.hidden = !show; if (!show) return;
    el.innerHTML = `<button type="button" data-act="fast" aria-label="速さを変える。いまは${SPEEDS[speed][0]}">速さ<b class="${speed}">${SPEEDS[speed][0]}</b></button><button type="button" data-act="askRush">結果まで一気に</button><button type="button" data-act="menu">シェア・やり直す</button>`;
  }
  function openSheet(html, label) { const el = $('sheet'); el.innerHTML = `<div class="bg" data-act="sheetClose"></div><div class="box" role="dialog" aria-modal="true" aria-label="${label}">${html}${btn('sheetClose', '閉じる', '', 'ghost')}</div>`; el.hidden = false; const f = el.querySelector('.box button'); if (f) f.focus({ preventScroll: true }); }
  function closeSheet() { const el = $('sheet'); if (el) { el.hidden = true; el.innerHTML = ''; } }
  const rolling = () => !!run && run.hasRoll && (!run.rollDone || pairOn() && !run.two.rollDone || !!run.two && run.two.state === 'found' && !run.two.rollDone); // 抽選の結果がまだ出ていないあいだは、シェアや保存で先に見えないように

  // ---------- 部品 ----------
  // 調査書の封筒。hot（1位で指名するかもしれない球団）は赤い封筒
  const envIcon = hot => `<svg class="env${hot ? ' hot' : ''}" viewBox="0 0 30 21" aria-hidden="true"><rect x="1" y="1" width="28" height="19" rx="2.5"/><path d="M2 3l13 9.5L28 3"/></svg>`;
  const btn = (act, label, sub = '', cls = 'primary', attr = '') => `<button type="button" class="sg-btn ${cls}" data-act="${act}" ${attr}><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}</button>`;
  // 「全部出す」が次のボタンに替わった直後は、少しのあいだ押せない（替わる瞬間に押して、結果を見ないまま進むのを防ぐ）
  function foot(id, html) { const e = $(id); e.innerHTML = html; e.classList.add('wait'); setTimeout(() => e.classList.remove('wait'), 420); }
  // 速さが2倍のとき：質問のない画面は、読む時間をおいて自動で次へ進む。画面に触ると、その画面では止まる
  const AUTO = { toLetters: 1900, toSwap: 1700, toCourse: 2300, pressNext: 2300, toResult: 3200, toCareer: 2900, toLegend: 3000, toFinish: 3000, drNext: 3400 };
  let autoAt = null;
  function autoTick() {
    const go1 = dbl && !paperBack && $('sheet').hidden && !document.hidden, b = !go1 ? null : screen === 'draft' ? document.querySelector('[data-act=drNext]') : ['roll', 'letters', 'meet', 'paper', 'result', 'career', 'legend'].includes(screen) ? document.querySelector('#app .sg-btn.primary') : null, a = b && b.dataset.act;
    if (!b || b.disabled || !AUTO[a] || (screen === 'paper' && !$('newsImg').classList.contains('in'))) { autoAt = null; return; }
    if (!autoAt || autoAt.b !== b) { autoAt = { b, t: performance.now(), k: token, off: false }; b.classList.add('auto'); b.style.setProperty('--auto', AUTO[a] + 'ms'); return; }
    if (!autoAt.off && autoAt.k === token && performance.now() - autoAt.t >= AUTO[a]) { autoAt.off = true; b.click(); }
  }
  setInterval(autoTick, 120);
  ['touchmove', 'wheel'].forEach(k => document.addEventListener(k, () => { if (autoAt && !autoAt.off) { autoAt.off = true; autoAt.b.classList.remove('auto'); } }, { passive: true }));
  const backLink = () => '<button type="button" class="sg-link" data-act="back">← 戻る</button>';
  const chips = (act, list, cur, cls = '') => `<div class="sg-chips ${cls}">${list.map(([v, l]) => `<button type="button" class="sg-chip ${v === cur ? 'on' : ''}" data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const weapons = m => SC.FOCUS_WEAPONS[m].map(w => { const c = cats(m).find(x => x.key === w.key); return [w.key, w.key === 'any' ? 'おまかせ<small>1つ選ばれる</small>' : `${w.label.replace(/^[^\p{L}]+/u, '').replace(/（.*）/, '')}<small>${w.key === 'eye' ? '四球・出塁' : c.label}</small>`]; });
  const weaponCat = key => { const c = cats(run ? run.mode : form.mode).find(x => x.key === key); return c ? c.label : ''; };
  const rankChip = v => { const r = SC.letterRank(v); return `<b class="sg-rank" style="background:${r.hex};color:${r.ink}">${r.rank}</b>`; };
  // 現役の選手と比べて、上から何番目くらいか
  const versus = p => `現役の${p.role}${p.total}人と比べると：<b>${p.rank > p.total ? 'まだ届かない' : p.rank === 1 ? 'いちばん上' : `上から${p.rank}番目くらい`}</b>`;
  const statB = v => `<b class="${String(v).length > 6 ? 'long' : ''}">${v}</b>`; // 長い数字（108勝53敗など）は少し小さく
  // 総合とレアリティ：区切りは野手と投手で違う
  function rarBar(avg) {
    const cut = SC.RARITY_CUTS[run.mode], lv = SC.rarityOf(run.mode, avg).level, nm = ['N', 'R', 'SR', 'SSR', 'UR'], next = cut[lv + 1];
    return `<div class="sg-rar"><div>${nm.map((x, i) => `<span class="${i === lv ? 'on' : ''}"><b>${x}</b><small>${i ? `${cut[i].toFixed(1)}〜` : `${cut[1].toFixed(1)}未満`}</small></span>`).join('')}</div><p>${next ? `いまの総合は${avg.toFixed(1)}。${nm[lv + 1]}まで、あと${Math.max(0.1, next - avg).toFixed(1)}点` : `いまの総合は${avg.toFixed(1)}。いちばん上のランク`}<small>区切りは野手と投手で違う。いまは${run.mode === 'pitcher' ? '投手の区切り（野手は67.6でR。投手は総合が高めに出るので、線も高い）' : '野手の区切り（投手は73.2でR）'}</small></p></div>`;
  }
  const rarNext = avg => { const cut = SC.RARITY_CUTS[run.mode], lv = SC.rarityOf(run.mode, avg).level, nm = ['N', 'R', 'SR', 'SSR', 'UR'], who = run.mode === 'pitcher' ? '投手' : '野手'; return cut[lv + 1] ? `${who}は${cut[lv + 1].toFixed(1)}で${nm[lv + 1]}` : `${who}のいちばん上のランク`; };
  // 総合とスカウトの評価は、別の数字。2つが並ぶ所では、何の数字かを必ず書く
  const twoScores = q => `<div class="sg-two2"><div><small>総合</small><b>${q.avg.toFixed(1)}</b><em>${q.rar.code}</em><span>${rarNext(q.avg)}</span></div><div><small>スカウトの評価</small><b>${q.pro.v.toFixed(1)}</b><span>${q.pro.role}に大事な能力を重くした点</span></div></div>`;
  // スカウトの評価：総合とは別の物差し。支配下の目安と比べる
  function gauge(q) {
    const p = q.pro, at = z => Math.max(2, Math.min(98, (z + 4) / 6.5 * 100)).toFixed(1), gap = p.line - p.v;
    return `${twoScores(q)}<div class="sg-gauge"><p><em class="${gap > 0 ? 'down' : 'up'}">評価は、${gap > 0 ? `支配下の目安まで、あと${Math.max(0.1, gap).toFixed(1)}` : `支配下の目安を${(-gap).toFixed(1)}上回る`}</em></p>
        <div class="bar"><i style="left:${at(0)}%"></i><b style="left:${at(p.z)}%"></b><small style="left:${at(0)}%">目安 ${p.line.toFixed(1)}</small></div>
        <p class="how">${p.role === '野手' ? 'パワーとミート' : p.role === '先発' ? '制球とスタミナ' : '球威と制球'}を伸ばすと、上がりやすい</p></div>`;
  }
  // 評価の配分（くわしく知りたい人だけが開く所に出す）
  const gaugeHow = q => `評価の配分は、${SC.WEIGHTS[q.pro.role].map(([k, n]) => `${weaponCat(k)}${n}%`).join('・')}。80を超える一芸と、${run.mode === 'pitcher' ? '球威より高い最速' : 'ミートより高い選球眼'}は上乗せ`;
  const focusNote = (mode, stage, key, x = run) => {
    const f = key !== 'any' && SC.focusInfo(mode, stage, key, data), c = cats(mode).find(x => x.key === key), two = 'ほかの能力は、2回引いて良い方になる';
    if (stage !== 'hs') return !f ? `武器が1つ選ばれて、その能力は必ず上がる。${two}` : `<b>${c.label}</b>は${x.parts.find(p => p.key === key).val >= f.top ? '、もういちばん上の値' : '必ず上がる'}。${two}`;
    if (!f) return '武器が1つ選ばれて、その能力が高く出やすくなる';
    return `<b>${c.label}</b>を選ぶと、出る値の<b>平均</b>が ${f.midKmh ? `${f.midKmh}km/h` : f.mid} から <b>${f.upKmh ? `${f.upKmh}km/h` : f.up}</b> に上がる（1人ずつの値は、上下に散らばる）。ほかの能力は変わらない`;
  };
  // 12球団の熱心さ。高い順。sel：選ぶ画面のときの、いま選んでいる球団（null なら選べない）。mode：before・after は、会見の前と後
  function heatList(q, sel, mode, ng) { // sel：選んだ球団の配列（null は選べない）。ng：断る球団を選んでいる
    const on = t => !!sel && sel.includes(t.name), full = !!sel && sel.length >= SC.TUNE.pressMax;
    const base = inquiry(false).sortedTeams.map(t => q.teams.find(x => x.name === t.name));
    return `<div class="sg-heat ${q.ways ? 'two' : ''}" id="heatList">${base.map(t => {
      const h = mode === 'before' ? t.heat0 : t.heat, st = mode === 'before' ? (t.heat0 >= SC.TUNE.hot ? 'hot' : t.heat0 >= SC.TUNE.arrive ? 'yes' : t.heat0 >= SC.TUNE.near ? 'near' : 'no') : letterCls(t), d = t.heat - t.heat0;
      const w = q.ways && (st === 'hot' || st === 'yes') ? (mode === 'before' ? t.way0 : t.way) : null, inner = `<span class="${t.name.length > 5 ? 'long' : ''}">${st === 'hot' || st === 'yes' ? envIcon(st === 'hot') : ''}${t.name}${(t.love && mode === 'after') || (on(t) && !ng) ? '<em>♥</em>' : ''}${(t.no && mode === 'after') || (on(t) && ng) ? '<em>✕</em>' : ''}${w ? wayTag(w) : ''}</span><b>${h}</b>${mode === 'after' && d ? `<i class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</i>` : '<i></i>'}<u><s style="width:${h}%"></s></u>`;
      return sel === null ? `<div class="${st}" data-t="${t.name}">${inner}</div>` : `<button type="button" class="${st} ${on(t) ? `on ${ng ? 'ng' : ''}` : full ? 'off' : ''}" data-act="pressTeam" data-v="${t.name}" aria-pressed="${on(t)}">${inner}</button>`; }).join('')}</div>`;
  }
  // 封筒の説明は、いま届いているものだけ出す
  const letterKey = q => `<span class="heat"><s></s>球団の熱心さ（64で調査書）</span>${q && q.count > q.hotCount ? `<span>${envIcon()}調査書が届いた</span>` : ''}${q && q.hotCount ? `<span>${envIcon(true)}1位で指名するかも</span>` : ''}`;
  // 会見で並ぶマイク（写真の手前に描く）
  const MICS = `<svg class="mics" viewBox="0 0 360 92" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${[[74, 46, 24, '#4b4b52'], [128, 30, 11, '#27303f'], [180, 20, 0, '#5b5b63'], [232, 31, -10, '#2c2c31'], [288, 47, -23, '#4b4b52']].map(([x, y, r, c]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-7 34h14l4 70h-22z" fill="#17171a" stroke="#6b6b73" stroke-opacity=".5"/><rect x="-11" y="33" width="22" height="9" rx="3" fill="#8a8a92"/><rect x="-14" y="-10" width="28" height="46" rx="14" fill="${c}"/><path d="M-14 8h28M-14 16h28M-12-1h24M-13 24h26" stroke="#000" stroke-opacity=".35" stroke-width="2"/><rect x="-10" y="-6" width="5" height="34" rx="2.5" fill="#fff" fill-opacity=".22"/></g>`).join('')}</svg>`;
  const pressSay = () => (usOn() ? '「日本ではなく、<wbr><b>メジャー</b>に挑戦します。<wbr>指名されても、行きません」' : run.press && run.press.kind === 'two' ? '「投げて、打つ。<wbr>どちらも<b>あきらめません</b>」' : loves().length ? `「${loves().map(t => `<b>${t}</b>`).join('か<wbr>')}に、<wbr>行きたいです」` : bans().length ? `「${bans().map(t => `<b>${t}</b>`).join('と<wbr>')}以外なら、<wbr>どこへでも行きます」` : '「<b>12球団OK</b>です。<wbr>どこへでも行きます」');
  const foreHTML = q => esc(SC.forecastOf(q).text).replace('（', '<wbr>（').replace(/（.*）/, m => `<span class="nb">${m}</span>`);
  // 縛り：調査書が5球団以上なら順位の縛り、会見で意中の球団を話していれば「意中の球団だけ」も選べる。独立リーグは最後のチャンスなので、選べない
  const meetNext = q => (needBound(q) ? '次へ（入団の条件）' : usOn() && !q.count ? 'ドラフト会議の日' : 'ドラフト会議へ');
  const needBound = q => !usOn() && run.stage !== 'dokuritsu' && (q.count >= BOUND_FROM || !!loves().length || !!bans().length || twoOn());
  const boundName = () => ({ top3: '上位縛り', shihaika: '支配下縛り', love: '意中縛り', no: '拒否縛り', two: '二刀流縛り' })[run.bound], boundOut = d => SC.boundMissed(run.bound, d.finalRound, !!d.team && isLove(d.team), !!d.team && isBan(d.team));
  function meetSum(q) {
    if (usOn()) { const b = q.teams.filter(t => t.arrived).map(t => t.name), n0 = inquiry(false).count; return `<div class="sg-moved"><p>${n0 ? `指名を考えていた球団 <b class="down">${n0} → ${b.length}球団</b>` : '指名を考えていた球団は、もともとなかった'}</p><ul>${b.length ? `<li class="up"><b>${ands(b)}</b>は、方針を変えていない。「いちばん欲しい選手を、指名する」</li><li>指名されたら、球団との直接交渉になる。入団するかどうかは、自分で決められる</li>` : '<li>12球団とも、指名を見送る。志望届を出しても、名前は呼ばれないはずだ</li>'}</ul></div>`; }
    const f = q.teams.filter(t => t.fresh).map(t => t.name), ls = q.teams.filter(t => t.love), ns = q.teams.filter(t => t.no), mv = (L, c) => L.map(t => `<span class="nb">${t.name} <b class="${c}">${t.heat0} → ${t.heat}</b></span>`).join('・<wbr>'), tw = run.press && run.press.kind === 'two', turn = tw ? q.teams.filter(t => t.arrived && t.way === 'two' && t.way0 !== 'two').map(t => t.name) : [];
    return `<div class="sg-moved"><p>${ls.length ? `意中の球団の熱心さが、${mv(ls, 'up')}` : ns.length ? `断ると話した球団の熱心さが、${mv(ns, 'down')}` : tw ? `「二刀流で」の球団は <b class="up">${inquiry(false).ways.two === q.ways.two ? `${q.ways.two}球団のまま` : `${inquiry(false).ways.two} → ${q.ways.two}`}</b>` : '12球団の熱心さが、そろって上がった'}</p><ul>${turn.length ? `<li class="up">${turn.join('・')}が、二刀流を認めると決めた</li>` : ''}${f.length ? `<li class="up">調査書 <b>${q.count - f.length} → ${q.count}球団</b>。会見を見て、${f.join('・')}から新しく届いた</li>` : `<li>新しい調査書は、来なかった（${q.count}球団のまま）</li>`}${ls.length ? `<li class="down">ほかの${12 - ls.length}球団は、少し熱が冷めた。届いた調査書は、なくならない</li>` : ns.length ? `<li class="up">ほかの${12 - ns.length}球団は、少し熱心になった</li><li class="down">断ると話しても、指名されることはある</li>` : tw && q.ways.two < q.count ? '<li class="down">片方で使いたい球団は、少し熱が冷めた。届いた調査書は、なくならない</li>' : ''}<li>見込み：${foreHTML(q)}</li></ul></div>`;
  }
  const nowStrip = () => (twoOn() ? twoStrip() : `<div class="sg-now">${run.parts.map(p => `<div><small>${p.label}</small>${rankChip(p.val)}<b>${p.kmh || p.val}</b></div>`).join('')}</div>`);
  const stageLine = () => `${run.past ? 'アメリカ帰り' : STAGE[run.stage].when}${run.entryAge ? `・${run.entryAge}歳` : ''}`;

  // ---------- 直接メジャーへ：部品 ----------
  // 声をかけている球団は、その年に1回だけ決める（画面を戻っても変わらない）
  const usCtx = () => ({ mode: run.mode, data, parts: run.parts, position: run.position, stage: run.stage, seed: run.seed, entryAge: run.entryAge, two: twoOn() ? { mode: run.two.mode, parts: run.two.parts, position: run.two.position } : null });
  function usScouts() { const at = `${run.path.length}:${run.stage}:${run.mode}`; if (!run.us || run.us.at !== at) { const s = USA.scouts(usCtx()); run.us = { at, clubs: s.clubs, test: s.test }; } return run.us; }
  // どのクラスから始めるか。lvOf：選んだ球団で始めるクラス、fromOf：歩みの中で始めたクラス
  const usPick = () => { const u = usScouts(); return u.clubs[u.sel || 0] || u.clubs[0]; }, fromOf = c => (c.direct && c.direct.lv) || 0, SPOT = USA.SPOT, spotLeft = () => SPOT.max - (usScouts().asked || 0), spotSay = p => (p >= 0.65 ? '通りそう' : p >= 0.4 ? '五分五分' : p >= 0.15 ? '難しい' : 'まず通らない');
  function usOdds() { const u = usScouts(); if (u.odds === undefined) { u.odds = USA.odds({ ...playerOf(), past: null }, data, { team: 'カブス', type: 'money', lv: 0, bonus: 0, ...(twoOn() ? { way: 'two' } : {}) }, run.focus); save(); } return u.odds; }
  const usBtn = late => { if (run.past || (run.us && run.us.failed === run.path.length)) return ''; const n = usScouts().clubs.length; return btn(late ? 'toUsDeals' : 'toUsa', late ? 'アメリカへ渡る' : 'メジャーに直接挑戦する', n ? `メジャーの${n}球団が、声をかけている` : late ? 'メジャー球団の、入団テストを受ける' : 'マイナーから這い上がる', 'us'); };
  const raidCtx = () => { const r = run.result; return { round: r.finalRound, heat: r.heat, z: evSide(run).z, stage: run.stage, two: twoOn() && r.way !== 'two' }; };
  // 6段の階段。now：いまの段（-1 なら印なし）、top：いちばん上まで行った段
  const ladder = (now, top) => `<ol class="sg-ladder" aria-label="いまは${now < 0 ? '契約なし' : LVN(now)}。いちばん上は${LVN(top)}">${USA.SHORT.map((n, i) => `<li class="${i === now ? 'now' : ''} ${i <= top ? 'on' : ''}"><i></i><span>${n}</span></li>`).join('')}</ol>`;

  const ladderNow = (c, done) => { const L = done ? c.seasons : c.seasons.slice(0, shownYears()), lvs = L.map(x => (x.us ? 5 : x.mi)); return ladder(lvs.length ? lvs[lvs.length - 1] : 0, lvs.length ? Math.max(...lvs) : 0); };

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
        <div class="sg-links"><a class="sg-link" href="draft-candidate-howto.html">遊び方</a><button type="button" class="sg-link" data-act="collection">スクラップ帳・保存した選手</button></div>`;
    },
    // 2. 登録：守備位置と投打、伸ばす武器
    setup2() {
      const list = form.mode === 'batter' ? BATTER_POS : PITCHER_ROLES;
      return `<div class="scout-paper sg-card">
          <div class="sg-label">${form.mode === 'batter' ? '守備位置' : '起用'}</div>${chips('pos', list.map(p => [p, posLabel(p)]), form.position)}
          <div class="sg-label">${form.mode === 'pitcher' ? '投げる手' : '投打'}</div>${form.mode === 'pitcher' ? chips('hand', HANDS_P, /^左投/.test(form.hand) ? '左投左打' : '右投右打', 'c2') : chips('hand', HANDS.map(h => [h, h]), form.hand)}
          <div class="sg-label">伸ばす武器<small>選んだ能力だけに効く</small></div>${chips('focus', weapons(form.mode), form.focus)}
          <p class="sg-note" id="focusNote">高校では、${focusNote(form.mode, 'hs', form.focus)}</p>
          ${TEST ? `<div class="sg-label">確認用<small>本番では出ません</small></div>${chips('wantTwo', [['', 'ふつう<small>まれに見つかる</small>'], ['1', '二刀流の素質を<br>必ず出す']], form.two ? '1' : '', 'c2')}${chips('wantUs', [['', 'ふつう<small>強さは抽選どおり</small>'], ['1', '強い選手で始める<small>メジャー表明で強行指名</small>']], form.us ? '1' : '', 'c2')}` : ''}
        </div>
        ${btn('start', 'この選手で始める', '', 'primary', data ? '' : 'disabled')}${btn('startRush', '結果まで一気に見る', '進路と入れ替えは、おすすめで決まる', 'ghost', data ? '' : 'disabled')}${backLink()}`;
    },
    // 3. 能力値の抽選：能力値だけ
    roll() {
      const x = reel(), two = pairOn(), other = MODE_NAME[SC.otherSide(x.mode)];
      return `<div class="scout-paper sg-card sg-roll">
          <div class="sg-who">${faceHTML()}<div><p><b>${stageLine()}</b><span>${esc(posLong())}・${handNow()}</span></p><div class="sg-name">${esc(run.name)}</div></div></div>
          ${two ? `<div class="sg-turn"><b class="${x.mode}">${MODE_NAME[x.mode]}の抽選</b><small>${x === run ? `このあと、${other}も引く` : `${other}は、もう引いた`}</small></div>` : ''}
          <div id="rows">${rollParts().map((p, i) => rollRow(p, i)).join('')}</div>
          ${x.rolled ? '' : `<div class="sg-total"><span>総合</span><b id="total">${x.rollDone ? totalHTML(x.parts, x.mode) : '<i>査定中…</i>'}</b></div>`}
          <div id="rollNote">${x.rollDone ? rollNote() : ''}</div>
        </div>
        <div class="sg-foot" id="rollFoot">${x.rollDone ? rollNext() : btn('allOut', '全部出す', '', 'ghost')}</div>`;
    },
    // 3のつづき（二刀流の進学のとき）：もう片方の抽選。画面も演出も、本職とまったく同じ
    roll2: () => VIEW.roll(),
    // 3のあと（進学・再挑戦のとき）：入れ替える能力を選ぶ
    swap() {
      if (pairOn()) return swapPair();
      const max = SC.STAGE_META[run.stage].maxSwaps, m = run.swapMode, all = run.before.length, ps = swapped(), a0 = GC.scoreOf(run.before), a1 = GC.scoreOf(ps);
      const e0 = evalOf(run.before), gain = run.before.map((b, i) => evalOf(SC.swapParts(run.before, run.rolled, [i])) - e0), sg = v => (Math.abs(v) < 0.05 ? '±0' : (v > 0 ? '+' : '') + v.toFixed(1));
      const mode = (v, l, s) => `<button type="button" class="sg-chip ${m === v ? 'on' : ''}" data-act="swapMode" data-v="${v}" aria-pressed="${m === v}">${l}<small>${run.swapBest === v ? 'おすすめ' : s}</small></button>`;
      return `<div class="scout-paper sg-card">
          <div class="sg-label">新しい能力と、どれを入れ替える？</div>
          <div class="sg-chips c3 sg-modes">${mode('none', '入れ替えない', '前のまま')}${mode('pick', `${max}つまで選ぶ`, '下から選ぶ')}${mode('all', '全部<wbr>入れ替える', `${all}つとも`)}</div>
          <div class="sg-swaps">${run.before.map((b, i) => { const n = run.rolled[i], on = m === 'all' || (m === 'pick' && run.swap.includes(i)), d = b.kmh ? n.kmh - b.kmh : n.val - b.val;
        return `<button type="button" class="${on ? 'on' : ''}" data-act="swap" data-v="${i}" aria-pressed="${on}"><span>${b.label}</span><b class="${on ? 'old' : 'keep'}">${b.kmh || b.val}</b><em>→</em><b class="${on ? 'keep' : 'off'}">${n.kmh || n.val}</b><i class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${d}<small>評価 ${sg(gain[i])}</small></i><u>${on ? '✓' : ''}</u></button>`; }).join('')}</div>
          <p class="sg-note sg-why">${swapWhy(gain, max, sg)}</p>
          <div class="sg-total"><span>総合<small>前は ${a0.toFixed(1)}点</small></span><b>${totalHTML(ps)}<i class="${a1 > a0 ? 'up' : a1 < a0 ? 'down' : ''}">${a1 === a0 ? '±0' : (a1 > a0 ? '+' : '') + (a1 - a0).toFixed(1)}</i></b></div>
          <div class="sg-total ev"><span>スカウトの評価<small>前は ${evalOf(run.before).toFixed(1)}</small></span><b>${evalOf(ps).toFixed(1)}<small>／目安 ${SC.proCompare(run.mode, data, ps, run.position).line.toFixed(1)}</small></b></div>
        </div>
        ${btn('swapDone', m === 'all' ? `${all}つとも入れ替えて決める` : m === 'pick' && run.swap.length ? `${run.swap.slice().sort().map(i => run.before[i].label).join('と')}を入れ替えて決める` : '入れ替えずに決める')}${backLink()}`;
    },
    // 3のあと：もう片方の素質が見つかった
    spark() {
      const t = run.two, done = t.rollDone, pit = t.mode === 'pitcher';
      return `<div class="scout-paper sg-card sg-roll">
          <div class="sg-who">${faceHTML()}<div><p><b>${pit ? 'マウンドでも、目を引いた' : '打席でも、目を引いた'}</b><span>${MODE_NAME[t.mode]}・${esc(posLabel(t.position))}</span></p><div class="sg-name">${esc(run.name)}</div></div></div>
          <div id="rows">${t.parts.map((p, i) => rollRow(p, i)).join('')}</div>
          <div id="rollNote">${done ? rollNote() : ''}</div>
        </div>
        <div class="sg-foot" id="rollFoot">${done ? rollNext() : btn('allOut', '全部出す', '', 'ghost')}</div>`;
    },
    // 二刀流で行くか、片方に絞るか
    way() {
      const one = m => { const x = sideOf(m), e = evSide(x), up = e.z >= evSide(sideOf(SC.otherSide(m))).z, d = e.v - e.line; return [m, `${MODE_NAME[m]}に絞る${up ? '（有利なほう）' : ''}`, `評価は、支配下の目安${Math.abs(d) < 0.05 ? 'ちょうど' : d > 0 ? `を${d.toFixed(1)}上回る` : `まで、あと${(-d).toFixed(1)}`}。プロでは、1年を通して働ける`]; };
      if (!run.waySel) run.waySel = 'two';
      return `<div class="scout-paper sg-card">
          <div class="sg-label">どちらで勝負する？</div>
          ${twoStrip()}
          <div class="sg-opts">${[['two', '二刀流で行く', '投げて、打つ。めったに見られない記録が狙える。そのかわり、出番は専門の選手より少なく、けがも増える'], one('pitcher'), one('batter')].map(([v, l, d]) => `<button type="button" class="sg-option ${run.waySel === v ? 'on' : ''}" data-act="waySel" data-v="${v}" aria-pressed="${run.waySel === v}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>
        </div>
        ${btn('wayGo', run.waySel === 'two' ? '二刀流で行く' : `${MODE_NAME[run.waySel]}に絞る`, run.waySel === 'two' ? '球団によって、考えが分かれる' : '一度絞ると、戻せない')}`;
    },
    // 4. 調査書：何球団から・どの球団か
    letters() {
      const q = inquiry(), done = run.lettersDone;
      return `<div class="scout-paper sg-card">
          <div class="sg-top"><span class="red">${stageLine()}</span><span>${esc(run.name)}</span></div>
          <div class="sg-ph sg-count" style="background-image:url('${PHOTO.letters}')"><span>調査書</span><b id="letterCount">${done ? q.count : 0}</b><span>/ 12球団</span></div>
          <div id="letterWays">${done ? waysLine(q) : ''}</div><div class="sg-letters ${q.ways ? 'two' : ''}">${q.teams.map((t, i) => `<div id="lt-${i}" class="${done ? letterCls(t) : ''}"><i>${done ? letterIcon(t) : ''}</i>${t.name}${done && t.arrived ? wayTag(t.way) : ''}<s style="width:${done ? t.heat : 0}%"></s></div>`).join('')}</div>
          <p class="sg-note sg-key" id="letterKey">${letterKey(done ? q : null)}</p>
          <div id="letterMoved">${done ? movedBox(q) : ''}</div>
        </div>
        <div class="sg-foot" id="letterFoot">${done ? btn('toCourse', '進路を決める') : btn('allOut', '全部出す', '', 'ghost')}</div>`;
    },
    // 5. 進路を選ぶ
    course() {
      const q = inquiry(), st = STAGE[run.stage];
      const canGo = run.stage === 'hs' || run.stage === 'univ';
      const go1 = canGo && q.count < RUSH_LETTERS, next = canGo ? (cls, tag) => btn('toAdvance', st.go + tag, `${st.years}年後のドラフトへ。伸ばす武器は必ず上がる`, cls) : null; // 調査書が少ないうちは、進学をすすめる
      const draft = (cls, main) => btn('toDraft', main ? 'ドラフトに挑む' : 'それでもドラフトに挑む', run.past ? '日本のプロ野球に入るには、指名が必要' : run.stage === 'dokuritsu' ? 'これが最後のチャンス' : q.count >= BOUND_FROM ? 'プロ志望届を出す（次に条件を選べます）' : 'プロ志望届を出す', cls);
      return `<div class="scout-paper sg-card">
          <div class="sg-top"><span class="red">${stageLine()}・進路を決める</span></div>
          <div class="sg-count"><span>調査書</span><b>${q.count}</b><span>/ 12球団</span>${q.hotCount ? `<em>${envIcon(true)}1位かも ${q.hotCount}球団</em>` : q.nearCount && q.count < 5 ? `<em class="near">あと少し ${q.nearCount}球団</em>` : ''}</div>
          <p class="sg-fore">見込み：${foreHTML(q)}</p>
          ${twoOn() ? waysLine(q) : ''}
          ${nowStrip()}
          ${twoOn() ? '' : gauge(q)}
          <button type="button" class="sg-news1" data-act="toTrend"><span>${esc(SC.trendSay(q.trend, q.trendFit, run.mode, run.stage))}</span><u>新聞を読む</u></button>
          <details class="sg-more" ${run.moreOpen ? 'open' : ''}><summary data-act="more">調査書の決まり方</summary><p class="sg-vs">${versus(q.pro)}</p>
            <ul><li>見込みの割合は、同じ数の調査書で12球団AIの会議を約7,000回試して数えたもの</li><li>いちばん大きいのは、上の「スカウトの評価」。高いほど多くの球団から届く</li><li>${gaugeHow(q)}</li><li>球団ごとの好みもある（毎年変わる）</li><li>評価は毎年つけ直される。進学すると、今の調査書は残らない</li></ul></details>
        </div>
        ${go1 ? next('primary', '（おすすめ）') + draft('ghost2', false) : draft('primary', true) + (next ? next('blue', '') : '')}
        ${usBtn()}
        <div class="sg-links">${backLink()}</div>`;
    },
    // 5の別画面：ドラ1タイムズ
    trend() {
      const q = inquiry(), t = q.trend, f = q.trendFit;
      return `<article class="sg-paper">
          <header><span>${stageLine()}・秋</span><span>ドラフト市場 特集</span></header>
          <div class="photo ${shotOf(0)}"><img src="images/candidate/paper-${shotOf(0)}.webp" alt="" class="${isLefty() !== (shotOf(0) === 'batter2') ? 'flip' : ''}" onerror="this.parentNode.classList.add('none')"><b class="mast">ドラ１タイムズ</b></div>
          <p class="tag">${esc(t.tag)}</p>
          <h2>${esc(t.headline.replace(/[『』]/g, ''))}</h2>
          <p>${esc(t.summary)}</p>
          <p class="sg-fit ${f.tone}">${esc(run.name)}には：${esc(f.badge)}</p>
          <p class="more">${esc(t.detail || '')}</p>
          <div class="hotrow"><b>いま熱心な球団</b>${q.sortedTeams.slice(0, 3).map(x => `<span><i>${x.name}</i><u><s style="width:${x.heat}%"></s></u><em>${x.heat}</em></span>`).join('')}<small>熱心さ64で調査書、88で1位候補</small></div>
        </article>
        ${btn('back', '読み終わった（進路を選ぶ）')}`;
    },
    // 6. ドラフトに挑む：記者会見を開くか、何を話すか
    press() {
      const q = inquiry(false), s = run.pressSel || (run.pressSel = wishes().length ? { kind: 'love', teams: wishes() } : run.ban ? { kind: 'no', teams: run.ban.slice() } : { kind: twoOn() ? 'two' : 'all', teams: [] }), P = SC.TUNE.press, M = SC.TUNE.pressMax, love = s.kind === 'love', no = s.kind === 'no', L = SC.pressTeams(s), nth = Math.max(0, L.length - 1), kept = L.length && L.join() === (love ? wishes() : run.ban || []).join();
      return `<div class="scout-paper sg-card">
          <div class="sg-ph sg-road sg-press" style="background-image:url('${PHOTO.meet}')"><p><b>ドラフト前の記者会見</b><small>何を話すかで、球団の熱心さが変わる</small></p></div>
          <div class="sg-tri c2">${[...(twoOn() ? [['two', '二刀流で', '認める球団が<wbr>増えて、上がる']] : []), ['all', '12球団OK', '全球団が<wbr>上がる'], ['love', '意中の球団', `${M}つまで。<wbr>大きく上がる`], ['no', '断る球団', `${M}つまで。<wbr>ほかは上がる`], ['none', '開かない', '何も<wbr>変わらない']].map(([v, l, d]) => `<button type="button" class="sg-option ${v === 'two' ? 'wide' : ''} ${s.kind === v ? 'on' : ''}" data-act="pressKind" data-v="${v}" aria-pressed="${s.kind === v}"><b>${l}</b><small>${d}</small></button>`).join('')}</div>
          <div class="sg-label">${love || no ? `${love ? 'どの球団に行きたい？' : '指名されても断る球団は？'}<small>${kept ? (love ? '前のドラフトから待っている球団。' : '前のドラフトでも断ると話した球団。') : ''}${L.length ? `${love ? `選んだ球団は+${P.loves[nth]}、ほかは${P.rest}` : `選んだ球団は${P.no}、ほかは+${P.noRest[nth]}`}${L.length < M ? `（あと${M - L.length}つ選べる）` : ''}` : `下から${M}つまで選ぶ`}</small>` : `いまの熱心さ<small>${s.kind === 'all' ? `会見を開くと、全球団が+${P.all}` : s.kind === 'two' ? `二刀流で使う球団は+${P.two}、ほかは${P.twoRest}` : '64で調査書、88で1位候補'}</small>`}</div>
          ${heatList(q, love || no ? L : null, undefined, no)}
        </div>
        ${s.kind === 'none' ? btn('pressGo', '会見を開かずに進む') : btn('pressGo', love || no ? (!L.length ? '球団を選んでください' : love ? (L.length > 2 ? `${L.length}球団のどこかに行きたいと話す` : `${ors(L)}に行きたいと話す`) : L.length > 2 ? `選んだ${L.length}球団以外なら行くと話す` : `${ands(L)}以外なら行くと話す`) : s.kind === 'two' ? '「二刀流で勝負したい」と話す' : '「12球団OK」と話す', '話したことは、取り消せない', 'primary', (love || no) && !L.length ? 'disabled' : '')}${backLink()}`;
    },
    // 6の続き：会見の場面と、そのあとの熱心さ
    meet() {
      const q = inquiry(), done = !!(run.press && run.press.done);
      return `<div class="sg-meet ${done ? 'done' : ''}" id="meet"><i class="pic" style="background-image:url('${PHOTO.mobFront}')"></i><i class="fl a"></i><i class="fl b"></i><i class="fl c"></i>${MICS}
          <p class="q" id="meetQ">${done ? '' : '記者会見、始まる'}</p><p class="a" id="meetA">${done ? pressSay() : ''}</p></div>
        <div class="scout-paper sg-card">
          <div class="sg-label">12球団の熱心さ<small>64で調査書、88で1位候補</small></div>
          ${heatList(q, null, done ? 'after' : 'before')}
          <div id="meetSum">${done ? meetSum(q) : ''}</div>
        </div>
        <div class="sg-foot" id="meetFoot">${done ? btn('pressNext', meetNext(q)) : ''}</div>`;
    },
    // 6の次：縛り
    bound() {
      const b = SC.TUNE.bound, pct = k => Math.round((b[k].salaryMult - 1) * 100);
      const corp = run.stage === 'indie', LV = loves(), NG = bans(), love = LV.length, lvPct = Math.round((SC.TUNE.loveMult[Math.max(0, love - 1)] - 1) * 100), rank = inquiry().count >= BOUND_FROM, list = [['any', love || NG.length ? 'どこの何位でも入団する' : '何位でも入団する', corp ? '指名されたら、必ず入団する' : '育成でも、指名されたら入団する'],
        ...(twoOn() ? [['two', '二刀流でないと断る（二刀流縛り）', '片方だけで使いたい球団に決まったら、3回まで話し合う。認められなければ、入団しない']] : []),
        ...(love ? [['love', `${ors(LV)}だけ（意中縛り）`, `${love > 1 ? 'どれかに' : `${LV[0]}に`}入れたら、年俸ずっと${lvPct}%増し（1年目は1,600万円まで）。ほかの球団なら、断って待つ`]] : []),
        ...(NG.length ? [['no', `${ands(NG)}なら断る（拒否縛り）`, `ほかの${12 - NG.length}球団なら、何位でも入団する。年俸は変わらない`]] : []),
        ...(rank ? [['top3', '3位以内だけ（上位縛り）', `3位以内なら契約金+${b.top3.bonusMan.toLocaleString()}万円、年俸ずっと${pct('top3')}%増し（1年目は1,600万円まで）`]] : []),
        ...(corp || !rank ? [] : [['shihaika', '支配下だけ（支配下縛り）', `6位までなら年俸ずっと${pct('shihaika')}%増し`]])]; // 社会人は育成では指名されないので、支配下縛りは出さない
      return `<div class="scout-paper sg-card">
          <div class="sg-label">${love || NG.length || twoOn() ? 'どんな指名なら、入団する？' : '何位までなら入団する？'}</div>
          ${list.map(([v, l, d]) => `<button type="button" class="sg-option ${run.bound === v ? 'on' : ''}" data-act="bound" data-v="${v}"><b>${l}</b><small>${d}</small></button>`).join('')}
          <p class="sg-note" id="boundNote">${boundNote()}</p>
        </div>
        ${btn('declare', 'プロ志望届を出す')}${backLink()}`;
    },
    // 7. 進学・再挑戦：伸ばす武器を選んで、もう一度能力値の抽選へ
    advance() {
      const roads = ROADS[run.stage]; if (!run.plan || !roads.includes(run.plan.stage)) run.plan = { stage: roads[0], focus: run.focus };
      const two = twoOn(), next = run.plan.stage, max = two ? pairMax(next) : SC.STAGE_META[next].maxSwaps, y = ROAD_YEARS[next];
      if (two && !run.plan.focus2) run.plan.focus2 = run.two.focus;
      const arm = m => { const main = run.mode === m; return `<div class="sg-label">${MODE_NAME[m]}で伸ばす武器</div>${chips(main ? 'planFocus' : 'planFocus2', weapons(m), main ? run.plan.focus : run.plan.focus2)}<p class="sg-note">${focusNote(m, next, main ? run.plan.focus : run.plan.focus2, sideOf(m))}</p>`; };
      return `<div class="scout-paper sg-card">
          <div class="sg-ph sg-road" style="background-image:url('${PHOTO.next[next]}')"><p><b>${STAGE[next].school}へ</b><small>${y === 1 ? '翌年' : y + '年後'}・${ageAt(next)}歳のドラフトを目指す</small></p></div>
          ${roads.length > 1 ? `<div class="sg-label">進む先</div>${chips('road', roads.map((k, i) => [k, `${STAGE[k].school}<small>${ROAD_YEARS[k]}年後</small>${i ? '' : '<small>おすすめ</small>'}`]), next, roads.length > 2 ? 'c3' : 'c2')}<p class="sg-note">${{ univ: `能力を引き直して、${two ? '投手と野手を合わせて' : ''}${max}つまで入れ替えられる。いちばん伸ばしやすい道`, indie: `能力を引き直して、${two ? '投手と野手を合わせて' : ''}${max}つまで入れ替えられる。社会人は育成では指名されない`, dokuritsu: '1年で次のドラフトに出られる。そのかわり、これが最後のチャンスになる' }[next]}</p>` : ''}
          <div class="sg-label">今の能力</div>
          ${nowStrip()}
          ${two ? arm('pitcher') + arm('batter') : `<div class="sg-label">伸ばす武器<small>選んだ能力だけに効く</small></div>${chips('planFocus', weapons(run.mode), run.plan.focus)}
          <p class="sg-note">${STAGE[next].school}では、${focusNote(run.mode, next, run.plan.focus)}</p>`}
          <p class="sg-note">${two ? `投手と野手の抽選を、続けて行います。入れ替えは、見てから選べます（合わせて${max}つまで）。` : `入れ替えるかどうかは、新しい能力を見てから選べます（${max}つまで・全部・なし）。`}${run.boost ? '<b>指名漏れの悔しさをバネに、飛び抜けた能力が出やすくなっています。</b>' : run.result && run.result.kind === 'refused' ? '<b>入団を断ったことで、各球団の評価は少し下がります。</b>' : ''}</p>
        </div>
        ${btn('move', '能力値の抽選へ', twoOn() ? '投手と野手の、2回' : '')}${backLink()}`;
    },
    // 8. ドラフト会議（中身は下の playDraft）
    draft: () => '<div class="dr-wait" id="drWait"><p>12球団が、会場に入っています</p></div>',
    // 8のあと：号外（スポーツ紙の一面）
    paper: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ 号外"></div>${btn(paperBack ? 'toFinish' : 'toResult', paperBack ? 'まとめに戻る' : '指名の結果へ')}`,
    // 10のあと：大記録を残した選手だけ、引退の一面
    legend: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ 引退特別号"></div>${btn('toFinish', 'まとめ・保存・シェアへ')}${backLink()}`,
    // 9. 指名の結果
    result() {
      const r = run.result, q = r.letters;
      if (r.kind === 'usgo') return `<div class="scout-paper sg-card sg-msg"><div class="sg-ph sg-road" style="background-image:url('${PHOTO.field}')"><p><b>指名は、なかった</b><small>${stageLine()}・ドラフト会議のあと</small></p></div><p>12球団は、${esc(run.name)}の指名を見送りました。これで、メジャーの球団と交渉できます。</p></div>${btn('toUsDeals', 'アメリカの話を聞く')}`;
      if (r.kind === 'raid') return VIEW.raid();
      if (r.kind === 'usfail') return `<div class="scout-paper sg-card sg-msg"><h2>入団テスト、不合格</h2><p>契約してくれる球団は、ありませんでした。${ROADS[run.stage] ? '日本で力をつけて、出直します。' : ''}</p></div>${ROADS[run.stage] ? btn('toAdvance', '次の進路を選ぶ', `${ROADS[run.stage].map(k => STAGE[k].school).join('・')}から`) : btn('toFinish', 'この候補生のまとめへ')}`;
      if (r.kind === 'pro') {
        const p = playerOf(), ok = !['any', 'two', 'no'].includes(run.bound);
        return `<div class="sg-won"><div class="team" style="${teamCss(r.team)}">${r.team}</div>
            <div class="ph"><div class="jersey" id="jersey" role="img" aria-label="入団会見。背番号${r.jerseyNo} ${esc(backOfRun())}" style="background-image:url('${PHOTO.sign}')"></div></div><div class="body"><p class="rank">${r.rankLabel}</p><p class="who">${esc(run.name)}</p>
            <dl><div><dt>背番号</dt><dd>${r.jerseyNo}</dd></div><div><dt>契約金</dt><dd>${SC.yen(SC.contractOf(p))}</dd></div><div><dt>1年目の年俸</dt><dd>${SC.yen(SC.rookiePay(p))}</dd></div></dl>
            ${ok ? `<p class="ok">${boundName()}が実った！ 年俸はずっと${Math.round((SC.boundMult(p) - 1) * 100)}%増し${run.bound === 'shihaika' ? '' : '（1年目は1,600万円まで）'}</p>` : ''}
            ${r.raid ? `<p class="ok love">メジャー志望から一転、入団を決めた${(run.promise || []).length ? `<br>約束：${run.promise.map(k => USA.RAID.ASK[k].got).join('・')}` : ''}</p>` : ''}${r.no ? `<p class="ok ng">断ると話していた${r.team}からの指名。それでも、入団を決めた</p>` : ''}${r.love ? `<p class="ok love">♥ ${wishes().includes(r.team) ? `待ち続けた${r.team}から、ついに指名された` : '相思相愛！ 会見で名前を出した球団から指名された'}</p>` : ''}
            ${r.way ? `<p class="ok way">${r.wayDone && r.asked ? (r.way === 'two' ? '話し合いで、二刀流を認めてもらった！' : `二刀流は認められなかった。${WAY_NAME[r.way]}で勝負する`) : r.way === 'two' ? '球団の方針：二刀流で育てる' : r.wayDone ? `${WAY_NAME[r.way]}一本で勝負する` : `球団の方針：${WAY_NAME[r.way]}として育てる`}</p>` : ''}
            <p class="quote">スカウト「${esc(r.quote)}」</p></div></div>
          ${r.way && !r.wayDone ? btn('toPolicy', '球団と、使い方を話し合う', run.bound === 'two' ? '入団の条件は「二刀流でないと断る」' : '') : btn('toCareer', 'プロの歩みへ')}`;
      }
      if (r.kind === 'refused') {
        const W = [].concat(r.wish || []), age = (run.entryAge || STAGE[run.stage].age) + 1, sn = schoolNext(), wait1 = `1年後・${age}歳。能力はそのまま。評価は大きく下がる`;
        return `<div class="scout-paper sg-card sg-msg"><h2>入団を断った</h2>
            <p>${r.team}の指名は<b>${r.rankLabel}</b>。${r.wish ? `「${ors(W)}だけ」と決めていたので、入団しません。` : r.no ? `「${ands(r.no)}なら断る」と決めていたので、入団しません。` : r.twoNo ? `3回話し合ったが、${WAY_NAME[r.twoNo]}だけで使う方針は変わりませんでした。「二刀流でないと断る」と決めていたので、入団しません。` : `「${run.bound === 'top3' ? '上位縛り（3位以内）' : '支配下縛り'}」の条件に届きませんでした。`}</p>
            ${sn ? `<p>${esc(run.name)}は、次の進路を決めます。断ったことで、${r.wish ? `ほかの${12 - W.length}球団の評価は下がります。<b>${ands(W)}は、待っていることを知っていて、前より熱心になります。</b>` : '各球団の評価は下がります。'}</p>` : `<p>独立リーグで1年待ち、<b>${age}歳</b>で翌年のドラフトに出ます。能力はそのままで、${r.wish ? `ほかの${12 - W.length}球団の評価は少し下がります。<b>${ands(W)}は、前より熱心になります。</b>独立リーグでは、指名されたらどこでも入団します。` : '各球団の評価は少し下がります。'}</p>`}</div>
          ${sn ? btn('toAdvance', STAGE[run.stage].go, `${STAGE[run.stage].years}年後・${STAGE[sn].age}歳。能力を引き直す。評価は少し下がる`) + btn('waitYear', '独立リーグで1年待つ', wait1, 'ghost') : btn('waitYear', '独立リーグで1年待つ')}${usBtn(true)}`;
      }
      if (r.kind === 'last') return `<div class="scout-paper sg-card sg-msg"><h2>育成の最後の枠</h2><p>名前は呼ばれませんでした。それでも、調査書を送ってくれた<b>${r.team}</b>が、育成の最後の枠で手を挙げています。</p></div>${btn('takeLast', '育成の最後の枠でプロ入りする')}`;
      if (r.kind === 'ended') return `<div class="scout-paper sg-card sg-msg"><h2>現役を終える</h2><p>${run.past ? 'アメリカから帰って、日本のドラフトに挑みました' : '独立リーグでの最後の挑戦でした'}が、${q ? `調査書は${q}通だけ。手を挙げる球団は現れませんでした` : '調査書は1通も届きませんでした'}。</p><p>${run.past ? '日本のプロ野球には届かなかった。それでも、海を渡った日々は消えない。' : 'プロ入りはならなかった。それでも、ここまで追いかけた日々は消えない。'}</p>${missWhy()}</div>${btn('toFinish', 'この候補生のまとめへ')}${run.past ? '' : usBtn(true)}`;
      const st = STAGE[run.stage], nx = STAGE[st.next];
      return `<div class="scout-paper sg-card sg-msg"><h2>指名漏れ</h2><p>${esc(run.name)}の名前は、最後まで呼ばれませんでした。</p><p>${st.next === 'dokuritsu' ? '独立リーグに進み、翌年のドラフトを目指します。これが最後のチャンスです。' : `${ROADS[run.stage].map(k => STAGE[k].school).join('・')}のどれかに進んで、次のドラフトを目指します。`}<br>悔しさをバネに、次は飛び抜けた能力が出やすくなります。</p>${missWhy()}</div>
        ${btn('toAdvance', st.next === 'dokuritsu' ? `${nx.school}で出直す` : '次の進路を選ぶ', st.next === 'dokuritsu' ? '' : `${ROADS[run.stage].map(k => STAGE[k].school).join('・')}から`)}${usBtn(true)}`;
    },
    // 9のあと：片方だけで使いたい球団に決まったとき。受け入れるか、3回まで話し合うか
    policy() {
      const r = run.result, q = r.nego, must = run.bound === 'two', w = WAY_NAME[r.way], pic = (t, s) => `<div class="sg-ph sg-road" style="background-image:url('${PHOTO.talk}')"><p><b>${t}</b><small>${s}</small></p></div>`;
      if (!q) return `<div class="scout-paper sg-card sg-msg">${pic(`${r.team}の方針は、${w}`, r.rankLabel)}
          <p><b>${r.team}</b>は、${esc(run.name)}を<b>${w}</b>として育てるつもりです。二刀流を認めてもらえるよう、<b>3回まで</b>話し合えます。</p>
          <p>${must ? '入団の条件は「二刀流でないと断る」。<b>認められなければ、入団しません。</b>' : `認められなければ、${w}で勝負します。`}${r.finalRound <= 1.5 ? '上位で指名した選手の言葉は、軽くない。' : ''}</p></div>
        ${btn('negoGo', '二刀流をやらせてほしいと話す', '11月から12月まで、3回')}${must ? '' : btn('takeWay', `${w}一本で勝負する`, '1年を通して働ける', 'ghost')}`;
      const c = negoCtx(), i = q.st === 'ask' ? q.n : q.n - 1, end = q.st === 'ok' || q.st === 'no', T = NEGO_TALK[i], top = `<div class="sg-top"><span class="red">${r.team}との話し合い　${NEGO_WHEN[i]}</span><span>${i + 1}／3回</span></div>`;
      if (end) return `<div class="scout-paper sg-card sg-msg sg-nego">${pic('球団からの返事', `${r.team}　${r.rankLabel}`)}<div class="ans"><p>「コーチとも、何度も話しました」</p><p>${q.st === 'ok' ? '「うちで、投げて、打ってください」' : `「やはり、${w}として迎えたい」`}</p><b class="${q.st}">${q.st === 'ok' ? '二刀流、承諾' : must ? '入団を断る' : '認められず'}</b></div></div>
        ${btn('negoDone', q.st === 'ok' ? '入団の発表へ' : must ? '入団を断る' : `${w}で勝負する`)}`;
      const needle = needleHTML(q.m, q.st === 'ask' ? q.m + (q.us || 0) : q.m - q.d, w);
      if (q.st === 'said') return `<div class="scout-paper sg-card sg-msg sg-nego">${top}${needle}<p class="say">${q.said}</p><p class="hear">${q.t}</p></div>${q.n < SC.nego.MAX ? btn('negoNext', '次の話し合いへ', NEGO_WHEN[q.n]) : btn('negoAns', '返事を聞く')}`;
      return `<div class="scout-paper sg-card sg-msg sg-nego">${top}${needle}<h2>${T[0](w)}</h2><p>${T[1](w)}</p></div>
        <div class="sg-tko">${SC.nego.menu(q).map(k => btn('negoSay', SC.nego.CARD[k].t(c), SC.nego.CARD[k].n(c), 'ghost', `data-v="${k}"`)).join('')}</div>${btn('negoOwn', '自分の言葉で話す', '', 'dark')}`;
    },
    // 10の途中：二刀流を続けるか、片方に絞るか
    fork() {
      const f = run.career.fork, c = run.career, s = c.seasons[f.i], best = bestFork(f), vow = f.why === 'weak' && !!run.result.vow;
      const opt = (v, l, d) => btn('forkGo', l, d, v === best ? 'primary' : 'ghost', `data-v="${v}"`), list = [...(vow ? [] : [['two', '二刀流を続ける', f.why === 'weak' ? `いまの${MODE_NAME[f.weak]}の力では、一軍で投げて打つのは難しい` : '出番は少なめでも、どちらもあきらめない']]), [f.keep, `${MODE_NAME[f.keep]}に専念する`, '来年から、1年を通して働ける'], ...(f.why === 'weak' ? [] : [[f.weak, `${MODE_NAME[f.weak]}に専念する`, '来年から、1年を通して働ける']])];
      return `<div class="scout-paper sg-card sg-major">
          <div class="sg-bye" style="background-image:url('${PHOTO.field}')"><p>二刀流を、続けるか</p></div>
          <p class="n">プロ${f.year}年目・${f.age}歳のオフ。<br>${FORK_SAY[f.why](f)}${vow ? '<b>入団の話し合いで約束したとおり、片方に絞ります。</b>' : ''}</p>
          <p class="sg-note">今年の成績：${s.line ? s.line.split('／').map(esc).join('<br>') : '一軍出場なし'}</p>
        </div>
        ${list.sort((a, b) => (b[0] === best) - (a[0] === best)).map(x => opt(...x)).join('')}`;
    },
    // 10の途中：引退の年齢が来ても、まだ一軍で戦えるとき。燃え尽きるまで続けるか、余力を残して引退するか
    last() {
      const c = run.career, o = c.last, s = c.seasons[o.i], top = s.us ? 'メジャー' : '一軍', near = nearMark(c, o.i);
      return `<div class="scout-paper sg-card sg-major">
          <div class="sg-bye" style="background-image:url('${PHOTO.retire}')"><p>引き際を、自分で決める</p></div>
          <p class="n">プロ${o.year}年目・${o.age}歳のオフ。<br>体は、若いころのようには動かない。それでも、${top}で戦える力は残っている。</p>
          <p class="sg-note">今年の成績：${s.line ? s.line.split('／').map(esc).join('<br>') : `${top}出場なし`}<br>ここまでの通算：${esc(lineUpTo(c, o.i))}</p>
          ${near ? `<p class="sg-note sg-high"><b>${near.text}まで、あと${near.left.toLocaleString()}${near.unit}</b></p>` : ''}
        </div>
        ${btn('lastGo', '燃え尽きるまで、続ける', `${top}で戦えなくなるまで。成績は落ちていく`, 'primary', 'data-v="burn"')}${btn('lastGo', '余力を残して、引退する', '惜しまれながら、ユニフォームを脱ぐ', 'ghost', 'data-v="leave"')}`;
    },
    // 10の途中：二桁勝利・二桁本塁打の号外
    feat: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ 二桁勝利・二桁本塁打の号外"></div>${btn('toCareer', 'プロの歩みの続きへ')}<div class="sg-two">${btn('saveImage', '号外を保存', '', 'dark')}${btn('postX', 'Xに投稿', '', 'dark')}</div>`,
    // 10. プロの歩み：1年ごとに1行ずつ流して、最後に通算
    career() {
      const c = run.career, m = careerMetrics(c), done = run.careerDone, us = c.major;
      return `<div class="scout-paper sg-card">
          <div class="sg-who one">${faceHTML(run.stage, 'sm')}<div><p><b>${c.direct ? 'アメリカでの歩み' : 'プロの歩み'}</b><span>${clubsOf(c).join('→')}・${esc(run.name)}</span></p></div></div>
          ${c.direct ? ladderNow(c, done) : ''}<ol class="sg-years" id="years">${yearRows().slice(0, done ? undefined : shownYears()).map(x => x.html).join('')}</ol>
          <div id="careerSum" ${done ? '' : 'hidden'}>
            <div class="sg-bye" style="background-image:url('${c.best.summary ? PHOTO.retire : PHOTO.field}')"><p>${esc(careerHeadline(c))}</p></div>
            ${c.ended ? `<p class="sg-note"><b>${lastSay(c)}</b></p>` : ''}
            ${c.way ? `<p class="sg-note">${[SC.feats('two', c).dd ? `<b>二桁勝利・二桁本塁打 ${SC.feats('two', c).dd}回</b>` : '', c.titles ? `タイトル ${c.titles}回` : '', c.turned ? `${c.turned.age + 1}歳から${MODE_NAME[c.turned.way]}に専念` : c.way === 'two' ? '最後まで二刀流を貫いた' : ''].filter(Boolean).join('／')}</p>` : ''}
            ${c.best.summary ? `<p class="sg-note sg-high"><b>キャリアハイは${esc(c.best.summary)}</b>${c.direct ? HIGH_WHY().replace('一軍', 'メジャー') : HIGH_WHY()}</p>` : ''}
            <div class="sg-stats">${(c.direct && !usGames(c) ? [{ label: 'いちばん上', value: USA.SHORT[USA.best(c)], hi: USA.best(c) >= 4 }, { label: 'マイナー', value: `${c.seasons.length}年` }, { label: '昇格', value: `${c.seasons.filter(x => x.up).length}回` }] : m).map(x => `<div class="${x.hi ? 'hi' : ''}"><small>${x.label}</small>${statB(x.value)}</div>`).join('')}</div>
            ${c.direct ? `<p class="sg-note"><b>${roadText(c)}</b>${us && us.titles.length || us && us.ws ? `<br>${esc([...new Set(us.titles)].concat(us.ws ? ['世界一'] : []).join('・'))}` : ''}</p>` : c.past ? `<p class="sg-note"><b>その前に、アメリカで${c.past.length}年</b>${us && us.tot.g ? `：メジャーで${us.line}` : `（最高は${LVN(run.past.best)}）`}</p>` : us && us.tot.g ? `<p class="sg-note"><b>うちメジャー${us.years}年</b>：${us.line}<br>渡る前の3年 → メジャー：${usCompare(c)}${us.titles.length || us.ws ? `<br>${esc([...new Set(us.titles)].map(k => { const n = us.titles.filter(x => x === k).length; return n > 1 ? `${k}${n}回` : k; }).concat(us.ws ? [`世界一${us.ws > 1 ? us.ws + '回' : ''}`] : []).join('・'))}` : ''}</p>` : ''}
            <div class="sg-total"><span>生涯年俸<small>${c.yearsCount}年・契約金こみ</small></span><b>${SC.yen(c.totalManYen)}</b></div>
            ${c.tot.g ? '<button type="button" class="sg-recgo" data-act="toStats">年ごとの成績を見る</button>' : ''}
          </div>
        </div>
        <div class="sg-foot" id="careerFoot">${done ? careerNext() : btn('allOut', '全部出す', '', 'ghost')}</div>`;
    },
    // 10-2. メジャー挑戦：話が来た年に、挑戦するか、日本に残るか
    major() {
      const c = run.career, o = c.offer, s = c.seasons[o.i], best = Object.entries(c.seasons.slice(0, o.i + 1).reduce((a, x) => { x.won.forEach(k => { a[k] = (a[k] || 0) + 1; }); return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 2), fa = o.kind === 'fa';
      return `<div class="scout-paper sg-card sg-major">
          <div class="sg-bye" style="background-image:url('${PHOTO.star}')"><p>${fa ? '海外FAの権利を手にした' : 'ポスティングで、メジャーへ'}</p></div>
          <p class="n">プロ${o.year}年目・${o.age}歳のオフ。${best.length ? `${esc(best.map(([k, n]) => `${k}${n > 1 ? n + '回' : ''}`).join('・'))}。` : ''}${c.seasons.slice(0, o.i + 1).reduce((a, x) => a + x.won.filter(k => k !== 'ゴールデン・グラブ賞').length, 0) >= 3 ? '日本でやれることは、やった。' : ''}<br>メジャーの<b>${o.n}球団</b>から、オファーが届きました。</p>
          <p class="clubs">${o.deals.map(d => `<span>${d.team}</span>`).join('')}</p>
          <p class="sg-note">今年の成績：${esc(s.line)}</p>
          ${c.way === 'two' ? `<p class="sg-note"><b>二刀流で使うと言う球団は、${o.deals.filter(d => d.way === 'two').length}球団</b></p>` : ''}
        </div>
        ${btn('toDeals', 'メジャーに挑戦する', `${o.deals.length > 1 ? `${o.deals.length}球団の中から選ぶ` : '条件を見る'}`)}${btn('stayJapan', '日本に残る', fa ? 'メジャーへの道は、これが最後' : `${run.result.team}で続ける。一軍で${SC.MAJOR.faYears}年働くと、もう一度だけオファーが来ることがある`, 'ghost')}`;
    },
    // 10-3. 届いた条件から、1つ選ぶ
    deals() {
      const o = run.career.offer, SAY = { long: '不振でも、年俸は保証', high: '短く高い。活躍で次も上がる', play: '最初の2年は、出番を約束' };
      if (run.deal === undefined || !o.deals[run.deal]) run.deal = 0;
      return `<div class="scout-paper sg-card sg-major"><div class="sg-label">${o.kind === 'usfa' ? 'メジャーで6年働き、FAになった' : 'どの球団と契約する？'}<small>${o.deals.length}球団からのオファー</small></div>
          ${o.deals.map((d, i) => `<button type="button" class="sg-option ${run.deal === i ? 'on' : ''}" data-act="deal" data-v="${i}"><b>${d.team}<i>${dealText(d)}</i></b><small>${d.way ? `<em class="use ${d.way}">${d.way === 'two' ? '二刀流で使う' : `${WAY_NAME[d.way]}だけで使う`}</em>` : ''}年${(d.pay / 10000).toFixed(1)}億円。${SAY[d.key]}</small></button>`).join('')}
          <p class="sg-note">${o.kind === 'usfa' ? 'ここまでの6年は、球団が決めた年俸。ここからは、自分で選べる' : usWhy()}</p></div>
        ${btn('signMajor', `${o.deals[run.deal].team}と契約する`, dealText(o.deals[run.deal]))}${backLink()}`;
    },
    // 10-4. 号外：メジャーへ
    moved: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ メジャー挑戦の号外"></div>${btn('toCareer', run.career.direct ? '歩みの続きへ' : 'メジャーでの歩みへ')}<div class="sg-two">${btn('saveImage', '号外を保存', '', 'dark')}${btn('postX', 'Xに投稿', '', 'dark')}</div>`,
    // 10-5. 国内FA：権利を取った年に、宣言して話を聞くか、宣言せずに残るか
    fa() {
      const c = run.career, f = c.fa, s = c.seasons[f.i], ot = f.clubs.filter(x => !x.own), own = f.clubs.find(x => x.own), love = ot.find(x => x.love), ex = ot.filter(x => x.ex);
      return `<div class="scout-paper sg-card sg-major sg-fa">
          <div class="sg-bye" style="background-image:url('${PHOTO.star}')"><p>国内FAの権利を手にした</p></div>
          <p class="n">プロ${f.year}年目・${f.age}歳のオフ。${f.again ? 'FAのあとも' : ''}一軍で${f.n}年働きました。<br><b>${ot.length}球団</b>が、獲得に手を挙げています。</p>
          <p class="clubs">${ot.map(x => `<span style="${teamCss(x.team)}">${x.team}</span>`).join('')}</p>
          ${love ? `<p class="sg-note"><b>${love.team}は、${wishes().includes(love.team) ? '「ここだけ」と決めていた球団' : 'ドラフト前の会見で「行きたい」と話した球団'}</b></p>` : ex.length ? `<p class="sg-note"><b>${ex.map(x => x.team).join('・')}は、ドラフトで競合した球団</b></p>` : ''}
          <p class="sg-note">今年：${esc(s.line).replace('／', '<br>')}<br>いまの年俸：${SC.yen(s.salary)}</p>
        </div>
        ${btn('faGo', 'FAを宣言する', '条件を聞いて、年俸と年数を交渉する')}${btn('faStay', '宣言せずに残る', `${own.team}で続ける。年俸は、毎年の成績で決まる`, 'ghost')}`;
    },
    // 10-6. どの球団と話すか。今の球団も、宣言したうえで話せる
    fadeals() {
      const f = run.career.fa;
      return `<div class="scout-paper sg-card sg-major sg-fa"><div class="sg-label">どの球団と話す？<small>交渉は1球団に${SC.fa.FA.rounds}回まで</small></div>
          ${f.clubs.map((x, i) => `<button type="button" class="sg-option" data-act="faTalk" data-v="${i}" ${x.st === 'out' ? 'disabled' : ''}><b><span class="tm" style="${teamCss(x.team)}">${x.team}</span><i>${faText(x)}</i></b><small>${x.st === 'out' ? '話し合いは、終わった' : `年${faShort(x.pay)}<br><em>${x.st === 'ok' ? '希望どおりで合意' : x.own ? 'いまの球団' : ['', '様子見', '熱心', 'とても熱心'][x.heat] || '様子見'}</em>${x.love ? '会見で名前を挙げた球団' : x.home ? 'プロ入りした、古巣の球団' : x.ex ? 'ドラフトで競合した球団' : FA_PITCH[x.own ? 'own' : x.type][0]}${x.n && x.st !== 'ok' ? `。交渉 ${x.n}／${SC.fa.FA.rounds}回` : ''}`}</small></button>`).join('')}
          <p class="sg-note">長い契約は、不振でも年俸が下がらない。活躍しても、契約が終わるまでは上がらない</p></div>
        ${f.clubs.some(x => x.n) ? '' : backLink()}`;
    },
    // 10-7. 交渉：年俸と年数の希望を伝える
    fatalk() {
      const f = run.career.fa, x = f.clubs[run.faSel], q = run.faAsk, open = SC.fa.open(x), same = q.pay === x.pay && q.years === x.years, riv = faRival(), g = SC.fa.guess(x, q.pay, q.years);
      const step = (k, v, lo, hi) => `<div class="row"><span>${k}</span><button type="button" data-act="faStep" data-v="${k}-" aria-label="${k}を下げる" ${lo ? 'disabled' : ''}>−</button><b>${v}</b><button type="button" data-act="faStep" data-v="${k}+" aria-label="${k}を上げる" ${hi ? 'disabled' : ''}>＋</button></div>`;
      return `<div class="scout-paper sg-card sg-fa sg-fatalk">
          <p class="res" style="${teamCss(x.team)}"><b>${x.team}</b><span>${x.st === 'ok' ? '合意' : open ? `交渉 ${x.n + 1}／${SC.fa.FA.rounds}回目` : '最後の提示'}</span></p>
          <div class="sg-ph sg-road" style="background-image:url('${PHOTO.fa}')"><p><b>「${faSay(x)}」</b></p></div>
          <p class="now"><span>${x.st === 'ok' ? '合意した条件' : '球団の提示'}</span><b>${faText(x)}</b><small>年${faShort(x.pay)}</small></p>
          ${open ? `<div class="ask"><div class="sg-label">こちらの希望</div>${step('年数', `${q.years}年`, q.years <= 1, q.years >= 7)}${step('年俸', SC.yen(q.pay), q.pay <= x.pay * 0.7, q.pay >= Math.min(SC.fa.FA.max, x.pay * 2.2))}
          <p class="sum"><b>${faText(q)}</b>${same ? '<span>＋と−で、希望を決める</span>' : `<span class="${g}">番記者の見立て：${{ easy: '通りそう', half: '五分五分', hard: 'きびしい' }[g]}</span>`}</p></div>` : ''}
        </div>
        ${open ? `${btn('faAsk', 'この希望を伝える', '', 'primary', same ? 'disabled' : '')}${riv ? btn('faTell', `${riv.team}の条件を伝える`, `${faText(riv)}（年${faShort(riv.pay)}）と言われている`, 'dark') : ''}` : ''}
        ${btn('faSign', x.own ? `この条件で${x.team}に残る` : `この条件で${x.team}に決める`, `${faText(x)}`, open ? 'ghost' : 'primary')}
        <div class="sg-links"><button type="button" class="sg-link" data-act="faList">ほかの球団の話を聞く</button></div>`;
    },
    // 10-8. 号外：FA の決着
    fasign: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ FAの号外"></div>${btn('toCareer', 'プロの歩みの続きへ')}<div class="sg-two">${btn('saveImage', '号外を保存', '', 'dark')}${btn('postX', 'Xに投稿', '', 'dark')}</div>`,
    // ---------- 直接メジャーへ ----------
    // 表明する前：どういう道かと、いまの力での見込み
    usa() {
      const u = usScouts(), n = u.clubs.length;
      return `<div class="scout-paper sg-card sg-usa">
          <div class="sg-ph sg-road" style="background-image:url('${PHOTO.field}')"><p><b>直接、アメリカへ</b><small>ふつうは、いちばん下のルーキーリーグから</small></p></div>
          ${ladder(0, 0)}
          <p class="big">${n ? `メジャーの<b>${n}球団</b>が、声をかけている` : '声をかけている球団は、<b>まだない</b>'}</p>
          <p class="big">メジャーに上がれる見込み<b>${oneIn(usOdds())}</b></p>
          <ul><li>志望届は出す。12球団に指名されることもある</li><li>${n ? '契約金と、始めるクラスの話は、ドラフト会議のあと' : `ドラフトのあと、入団テストを受ける。合格は${oneIn(u.test)}`}</li><li>日本に戻るには、ドラフトでの指名が必要</li></ul>
        </div>
        ${btn('usDeclare', '会見で、メジャー挑戦を表明する', '話したことは、取り消せない')}${backLink()}`;
    },
    raidnews: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ 強行指名の号外"></div>${btn('toRaid', `${run.result.team}が、会いに来る`)}<div class="sg-two">${btn('saveImage', '号外を保存', '', 'dark')}${btn('postX', 'Xに投稿', '', 'dark')}</div>`,
    // 強行指名した球団との交渉：3回まで。毎回1つ、約束してほしいことを伝える
    raid() {
      const r = run.result, q = r.raid || (r.raid = USA.RAID.open()), R = USA.RAID, c = raidCtx(), said = !!q.last && !r.heard, i = Math.min(R.max - 1, said ? q.n - 1 : q.n), menu = R.menu(q, c), end = !said && (q.n >= R.max || !menu.length), top = `<div class="sg-top"><span class="red">${r.team}との交渉　${NEGO_WHEN[i]}</span><span>${i + 1}／${R.max}回</span></div>`;
      const got = q.got.length ? `<p class="got">約束してもらえたこと<b>${q.got.map(k => R.ASK[k].got).join('・')}</b></p>` : '';
      if (said) return `<div class="scout-paper sg-card sg-msg sg-nego">${top}<h2>「${R.ASK[q.last.k].t}」</h2><p class="hear">${q.last.ok ? '担当者は、うなずいた。' : '担当者は、しばらく黙っていた。'}</p><p class="say">${R.ASK[q.last.k][q.last.ok ? 'ok' : 'no']}</p>${got}</div>${btn('raidNext', q.n >= R.max || !menu.length ? '返事を決める' : '次の交渉へ', q.n >= R.max || !menu.length ? '' : NEGO_WHEN[q.n])}`;
      if (end) return `<div class="scout-paper sg-card sg-msg sg-nego">${top.replace(/<span>[^<]*<\/span><\/div>$/, '<span>返事の日</span></div>')}<div class="sg-ph sg-road" style="background-image:url('${PHOTO.talk}')"><p><b>「返事を、<br>聞かせてください」</b><small>${r.team}　${r.rankLabel}</small></p></div>${got || '<p class="got">約束してもらえたことは、なかった</p>'}<p>直接アメリカに渡って、メジャーに上がれる見込みは<b>${oneIn(usOdds())}</b>。</p></div>
        ${btn('raidYes', `${r.team}に入団する`, q.got.length ? '約束を信じて、日本で始める' : '日本で、プロとして始める')}${btn('raidNo', '断って、アメリカへ行く', 'マイナーから、メジャーを目指す', 'dark')}`;
      const T = [['「夢は、分かっています」', `球団の調べでは、いまの力で直接渡って、メジャーに上がれるのは<b>${oneIn(usOdds())}</b>。「日本で力をつけてからでも、遅くない」と話している。`], ['監督も、一緒に来た', '「うちで、チームの顔になってほしい」。入団するなら、もう1つ約束してほしいことを伝えられる。'], ['最後の交渉', '「次に会うときに、返事をください」。伝えられるのは、これが最後になる。']][i];
      return `<div class="scout-paper sg-card sg-msg sg-nego">${top}${q.n ? '' : `<div class="sg-ph sg-road" style="background-image:url('${PHOTO.talk}')"><p><b>${r.team}が、会いに来た</b><small>${r.rankLabel}</small></p></div>`}<h2>${T[0]}</h2><p>${T[1]}</p>${got}</div>
        <div class="sg-tko">${menu.map(k => btn('raidAsk', R.ASK[k].t, R.ASK[k].n, 'ghost', `data-v="${k}"`)).join('')}</div>
        <div class="sg-links"><button type="button" class="sg-link" data-act="raidNo">話はここまでにして、アメリカへ行く</button></div>`;
    },
    // 契約する球団を選ぶ。声がかかっていなければ、入団テスト
    usdeals() {
      const u = usScouts(), L = u.clubs;
      if (!L.length) return `<div class="scout-paper sg-card sg-msg sg-usa"><div class="sg-ph sg-road" style="background-image:url('${PHOTO.field}')"><p><b>入団テスト</b><small>声をかけてくれる球団は、なかった</small></p></div><p>アメリカで、メジャーの球団の入団テストを受けます。受かれば、いちばん下のルーキーリーグから。受けられるのは、1回だけです。</p><p class="big">合格の見込み<b>${oneIn(u.test)}</b></p></div>${btn('usTest', '入団テストを受ける')}`;
      if (u.sel === undefined || !L[u.sel]) u.sel = 0; const d = L[u.sel];
      return `<div class="scout-paper sg-card sg-major sg-usa"><div class="sg-label">${u.passed ? '合格！ この球団と契約できる' : 'どの球団と契約する？'}<small>${u.passed ? 'テストの合格者は、ルーキーリーグから' : u.asked ? '断られた球団は、契約金が下がる' : 'はじめの提示は、どこもルーキーリーグから'}</small></div>
          ${L.map((x, i) => `<button type="button" class="sg-option ${u.sel === i ? 'on' : ''}" data-act="usSel" data-v="${i}" aria-pressed="${u.sel === i}"><b>${x.team}<i>契約金 ${SC.yen(x.bonus)}</i></b><small>${x.lv ? `<em class="use from">${LVN(x.lv)}から</em>` : ''}${x.way ? `<em class="use ${x.way}">${x.way === 'two' ? '二刀流で育てる' : `${WAY_NAME[x.way]}だけで育てる`}</em>` : ''}${USA.TYPES[x.type]}</small></button>`).join('')}</div>
        ${d.test ? btn('toUsFocus', `${d.team}と契約する`, 'マイナー契約') : btn('toUsSpot', `${d.team}と話を進める`, 'どのクラスから始めるかを決める')}`;
    },
    // どのクラスから始めるか。上のクラスを頼めるのは、全部の球団をあわせて3回まで
    usspot() {
      const u = usScouts(), d = usPick(), ctx = usCtx(), n = u.clubs.length, left = spotLeft(), said = !!u.said && d.last, menu = left > 0 ? SPOT.menu(ctx, d) : [], top = `<div class="sg-top"><span class="red">${d.team}と交渉</span><span>${left ? `あと${left}回頼める` : 'もう頼めない'}</span></div>`;
      if (said) { const l = d.last; return `<div class="scout-paper sg-card sg-msg sg-usa sg-nego">${top}<h2>「${LVN(l.lv)}から、始めたい」</h2><p class="hear">${l.ok ? '担当者は、すぐに本部へ電話をかけた。' : '担当者は、首を横に振った。'}</p><p class="say">${l.ok ? ['', '「1Aから、見せてもらおう」', '「ハイAの席を、1つ空けておく」', '「2Aに行ってもらう。すぐに、結果を求められるぞ」'][l.lv] : `「まだ早い。${d.lv ? `約束できるのは、${LVN(d.lv)}までだ` : 'まずは、ルーキーリーグで見せてほしい'}」`}</p>${ladder(d.lv, d.lv)}${l.ok ? '' : `<p class="got">契約金が下がった<b>${SC.yen(l.was)} → ${SC.yen(d.bonus)}</b></p>`}</div>${btn('spotNext', '次へ')}`; }
      return `<div class="scout-paper sg-card sg-msg sg-usa sg-nego">${top}<h2>${d.lv ? `${LVN(d.lv)}から、始められる` : '「まずは、<br>ルーキーリーグから」'}</h2>${ladder(d.lv, d.lv)}
          ${menu.length ? `<p>上から始めるほど、メジャーは近い。ただし、相手も強い。</p><p class="sg-note">断られると、${d.team}の契約金（${SC.yen(d.bonus)}）が下がる${n > 1 ? `。ほかに${n - 1}球団の声があるぶん、話は通りやすい` : ''}</p>` : `<p class="sg-note">${d.team}と決められるのは、ここまで</p>`}</div>
        ${btn('toUsFocus', `${LVN(d.lv)}から始める`, `${d.team}・契約金 ${SC.yen(d.bonus)}`)}
        ${menu.length ? `<div class="sg-tko">${menu.map(lv => btn('spotAsk', `${LVN(lv)}からにしてほしい`, spotSay(SPOT.p(ctx, d, lv, n)), 'ghost', `data-v="${lv}"`)).join('')}</div>` : ''}${n > 1 ? '<div class="sg-links"><button type="button" class="sg-link" data-act="toUsDeals">ほかの球団の話を聞く</button></div>' : ''}`;
    },
    // アメリカで磨く武器
    usfocus() {
      const u = usScouts(), m = u.clubs[u.sel].way && u.clubs[u.sel].way !== 'two' ? u.clubs[u.sel].way : run.mode, W = weapons(m).filter(([k]) => k !== 'any'); if (!W.some(([k]) => k === u.focus)) u.focus = W.some(([k]) => k === run.focus) ? run.focus : W[0][0];
      return `<div class="scout-paper sg-card"><div class="sg-label">アメリカで磨く武器<small>3年かけて、少しずつ伸びる</small></div>${chips('usFocus', W, u.focus)}<p class="sg-note">ほかの能力も、25歳までは少しずつ伸びる。伸び悩むこともある。</p></div>
        ${btn('usSign', '海を渡る', `${u.clubs[u.sel].team}の${LVN(u.clubs[u.sel].lv)}へ`)}${backLink()}`;
    },
    usnews: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ 直接メジャーの号外"></div>${btn('toCareer', 'アメリカでの歩みへ')}<div class="sg-two">${btn('saveImage', '号外を保存', '', 'dark')}${btn('postX', 'Xに投稿', '', 'dark')}</div>`,
    call: () => `<div class="sg-news"><img id="newsImg" alt="ドラ1タイムズ メジャー初昇格の号外"></div>${btn('toCareer', 'メジャーでの歩みへ')}<div class="sg-two">${btn('saveImage', '号外を保存', '', 'dark')}${btn('postX', 'Xに投稿', '', 'dark')}</div>`,
    // 同じ段で2年続けて上がれない：正念場
    wall() {
      const c = run.career, w = c.wall, s = c.seasons[w.i], st = c.way && c.way !== 'two' ? c.way === 'pitcher' : c.way === 'two' || run.mode === 'pitcher', starter = st && pitchRole() === '先発', used = c.how || [];
      const L = [['move', '別の球団に移る', '環境を変えて、もう一度。力も少し伸びやすい'], ['form', 'フォームを作り直す', '大きく伸びるか、崩れるか。当たり外れが大きい'], ...(starter ? [['relief', '先発をやめて、救援に回る', '短い回に、全力で投げる']] : []), ...(w.age < USA.U.back ? [['home', '日本に戻って、ドラフトを受ける', '指名されれば、プロ野球へ']] : [])].filter(([k]) => k !== 'relief' || !used.includes('relief'));
      return `<div class="scout-paper sg-card sg-major sg-usa"><div class="sg-bye" style="background-image:url('${PHOTO.field}')"><p>${LVN(w.lv)}で、足踏みが続く</p></div>
          ${ladder(w.lv, USA.best(c))}<p class="n">${w.age}歳。${LVN(w.lv)}で、2年続けて上に呼ばれませんでした。次も上がれなければ、<b>契約は切れます。</b></p><p class="sg-note">今年の成績：${esc(s.ml).replace('／', '<br>')}</p></div>
        ${L.map(([k, l, d], i) => btn('wallGo', l, d, i ? 'ghost' : 'primary', `data-v="${k}"`)).join('')}`;
    },
    // 契約が切れた：日本のドラフトを受けるか、引退するか
    cut() {
      const c = run.career, w = c.cut, up = USA.best(c), us = c.major && c.major.tot.g, back = w.home && c.seasons[w.i].z > -2.5;
      return `<div class="scout-paper sg-card sg-major sg-usa"><div class="sg-bye" style="background-image:url('${us ? PHOTO.star : PHOTO.field}')"><p>契約が、切れた</p></div>
          ${ladder(-1, up)}<p class="n">${w.age}歳のオフ。${us ? `メジャーで${c.major.years}年、${c.major.line}。` : `いちばん上は、${LVN(up)}まででした。`}${w.why === 'end' ? '次の契約を出す球団は、ありませんでした。' : w.why === 'big' ? '2年続けてメジャーに残れず、球団を離れます。' : '球団を離れます。'}</p>${back ? '<p class="sg-note">日本のプロ野球に入るには、ドラフトで指名される必要がある</p>' : ''}</div>
        ${back ? btn('cutHome', '日本に戻って、ドラフトを受ける', `${w.age + 1}歳で、プロ野球を目指す`) : ''}${btn('cutEnd', 'ここで、引退する', '', back ? 'ghost' : 'primary')}`;
    },
    // 結果まで一気に進む：道のりを1行ずつ出していく
    rush: () => `<div class="scout-paper sg-card"><div class="sg-top"><span class="red">結果まで一気に</span><span>${esc(posLong())}・${handNow()}</span></div><div class="sg-name">${esc(run.name)}</div><ol class="sg-trail" id="rushList"></ol><p class="sg-note" id="rushNote">12球団の会議を進めています…</p></div>`,
    // 12. まとめ：道のり・もう1人・保存・シェア
    finish() {
      const pro = !!run.career, rows = trail();
      return `<div class="scout-paper sg-card sg-sum">
          <div class="sg-who">${faceHTML()}<div><p><b>この候補生のまとめ</b><span>${esc(posLong())}・${handNow()}</span></p><div class="sg-name">${esc(run.name)}</div></div></div>
          ${pro ? `<p class="res" style="${teamCss(run.result.team)}"><b>${run.result.team}</b><span>${run.result.rankLabel}</span></p>` : '<p class="res none"><b>プロ入りならず</b></p>'}
          <ol class="sg-trail">${rows.map(x => x).join('')}</ol><p class="sg-note">総合は能力の平均。評価は、スカウトが守備位置に合わせて見る点${(run.log || []).some(x => x && x.pn) ? '。調査書の→は、記者会見で増えた数' : ''}</p>
          ${pro ? `<dl class="sg-life"><div><dt>はじめ</dt><dd>${esc(debutText(run.career, run.season))}</dd></div><div><dt>通算${run.career.tot.g ? '<button type="button" class="sg-recgo mini" data-act="toStats">くわしく</button>' : ''}</dt><dd>${esc(careerLine(run.career))}<small>${esc(careerHeadline(run.career))}</small></dd></div>${(run.career.used || []).filter(u => u.pay).map(u => `<div><dt>FA</dt><dd>${u.own ? `${u.team}に残留` : `${u.team}へ`}（${run.career.seasons[u.i].age}歳、${faText(u)}）</dd></div>`).join('')}${usRow(run.career.major, run.career)}<div><dt>生涯年俸</dt><dd>${SC.yen(run.career.totalManYen)}</dd></div></dl>` : ''}
          <div id="gotBox"></div>
        </div>
        ${twoPro() && !run.savedSid ? `<div class="scout-paper sg-card sg-saveas"><div class="sg-label">AIドラフトには、どちらで連れていく？</div>${chips('saveSide', [['pitcher', '投手として'], ['batter', '野手として']], run.saveSide || run.mode, 'c2')}</div>` : ''}
        ${btn('save', run.savedSid ? '保存しました' : 'この選手を保存する', run.savedSid ? 'AIドラフトの最初の画面で選べます' : 'AIドラフトに連れていける', run.savedSid ? 'dark' : 'primary', run.savedSid ? 'disabled' : '')}
        <ul class="sg-saved scout-paper sg-card" id="fullList" hidden></ul>
        <div class="sg-again"><p>もう1人育てる<small>${esc(posLabel(origOf().position))}・${esc((SC.FOCUS_WEAPONS[origOf().mode].find(w => w.key === (run.focus0 || run.focus)) || SC.FOCUS_WEAPONS[origOf().mode].find(w => w.key === 'any')).label.replace(/^[^\p{L}]+/u, '').replace(/（.*）/, ''))}のまま、名前はおまかせ</small></p>
          ${btn('againSame', '最初から育てる', '', 'dark')}<div class="sg-two">${btn('againRush', '結果まで一気に', '', 'ghost')}${btn('again', '設定を変える', '', 'ghost')}</div></div>
        ${shareBlock()}
        <div class="sg-links"><button type="button" class="sg-link" data-act="collection">スクラップ帳・候補生の一覧</button>${pro && !isUsa() ? '<button type="button" class="sg-link" data-act="seePaper">号外をもう一度見る</button>' : ''}${backLink()}</div>`;
    },
    // 13. 年ごとの成績の表
    stats() {
      const c = run.career, sides = recSides(), side = sides.some(([k]) => k === rec.side) ? rec.side : sides[0][0], kinds = [['main', 'おもな成績'], ['more', 'くわしく'], ['pay', '年俸と記録']];
      return `<div class="scout-paper sg-card sg-rec">
          <div class="sg-who one">${faceHTML(run.stage, 'sm')}<div><p><b>年ごとの成績</b><span>${clubsOf(c).join('→')}・${esc(run.name)}</span></p></div></div>
          ${sides.length > 1 && rec.kind !== 'pay' ? chips('recSide', sides, side, 'c2') : ''}${chips('recKind', kinds, rec.kind, 'c3')}
          ${rec.kind === 'pay' ? recPay(c) : recTable(c, side, rec.kind === 'more')}
        </div>${btn('back', '閉じる', '', 'dark')}`;
    },
    // 途中でもシェアできる画面（メニューから）
    share: () => `${shareBlock()}${btn('back', '元の画面に戻る', '', 'ghost')}`,
    collection() {
      const sb = loadScrap(), list = loadSaved();
      return `<div class="scout-paper sg-card">
          <div class="sg-label">ドラフト1位を出した球団<small>${NPB12.filter(n => sb.teams1st[n]).length}/12</small></div>
          <div class="sg-stamps">${NPB12.map(n => `<span class="${sb.teams1st[n] ? 'on' : ''} ${n.length > 5 ? 'long' : ''}">${n}</span>`).join('')}</div>
          <div class="sg-label">実績<small>${BADGES.filter(b => sb.badges[b.id]).length}/${BADGES.length}</small></div>
          <div id="badgeBox">${badgeList(sb)}</div>
          <button type="button" class="sg-link quiet" data-act="resetScrap">スクラップ帳の記録を消す</button>
        </div>
        ${loadRecent().length ? `<div class="scout-paper sg-card"><div class="sg-label">最近の候補生<small>新しい順・${RECENT_MAX}人まで</small></div><ul class="sg-recent">${loadRecent().map(e => `<li><b>${esc(e.n)}</b><span>${esc(e.pos)}・総合${e.avg}（${e.rar}）</span><em>${esc(e.res)}</em>${e.e ? `<button type="button" class="sg-mini" data-act="saveRecent" data-v="${esc(e.e.sid)}" ${loadSaved().some(x => x.sid === e.e.sid) ? 'disabled' : ''}>${loadSaved().some(x => x.sid === e.e.sid) ? '保存ずみ' : '保存'}</button>` : ''}</li>`).join('')}</ul></div>` : ''}
        <div class="scout-paper sg-card">
          <div class="sg-label">保存した選手<small>${list.length}/${SAVE_MAX}</small></div>
          <ul class="sg-saved">${list.length ? list.map(e => savedRow(e, 'delSaved', '消す')).join('') : '<li class="none">まだいません</li>'}</ul>
        </div>${backLink()}`;
    }
  };

  // ---------- 二刀流の入れ替え（投手と野手を、1つの画面で） ----------
  function swapPair() {
    const max = pairMax(), on = run.swapMode === 'pick', n = on ? run.swap.length + run.two.swap.length : 0, sg = v => (Math.abs(v) < 0.05 ? '±0' : (v > 0 ? '+' : '') + v.toFixed(1)), best = bestPair(max), same = (a, b) => a.length === b.length && a.every(i => b.includes(i)), isBest = on ? same(run.swap, best.a) && same(run.two.swap, best.b) : !best.a.length && !best.b.length;
    const block = m => {
      const x = sideOf(m), e0 = evalOf(x.before, x), ps = swapped(x), e = evSide({ ...x, parts: ps });
      return `<div class="sg-turn"><b class="${m}">${MODE_NAME[m]}</b><small>評価 ${e0.toFixed(1)} → <i class="${e.v > e0 + 0.04 ? 'up' : e.v < e0 - 0.04 ? 'down' : ''}">${e.v.toFixed(1)}</i>（目安 ${e.line.toFixed(1)}）</small></div><div class="sg-swaps">${x.before.map((b, i) => { const v = x.rolled[i], got = on && x.swap.includes(i), d = b.kmh ? v.kmh - b.kmh : v.val - b.val;
        return `<button type="button" class="${got ? 'on' : ''}" data-act="swap2" data-v="${m}:${i}" aria-pressed="${got}"><span>${b.label}</span><b class="${got ? 'old' : 'keep'}">${b.kmh || b.val}</b><em>→</em><b class="${got ? 'keep' : 'off'}">${v.kmh || v.val}</b><i class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${d}<small>評価 ${sg(evalOf(SC.swapParts(x.before, x.rolled, [i]), x) - e0)}</small></i><u>${got ? '✓' : ''}</u></button>`; }).join('')}</div>`;
    };
    return `<div class="scout-paper sg-card sg-pair">
          <div class="sg-label">どれを入れ替える？<small>投手と野手を合わせて、${max}つまで</small></div>
          <div class="sg-chips c2 sg-modes"><button type="button" class="sg-chip ${isBest ? 'on' : ''}" data-act="swapBest2">おすすめ<small>評価の合計が、いちばん上がる</small></button><button type="button" class="sg-chip ${n ? '' : 'on'}" data-act="swapNone2">入れ替えない<small>前のまま</small></button></div>
          ${block('pitcher')}${block('batter')}
        </div>
        ${btn('swapDone', n ? `${n}つを入れ替えて決める` : '入れ替えずに決める', n < max ? `あと${max - n}つ選べる` : `${max}つ選んだ`)}${backLink()}`;
  }
  // 話し合いの針。左が片方だけ、右が二刀流
  const NEGO_WHEN = ['11月上旬', '11月下旬', '12月上旬'], NEGO_TALK = [
    [w => `「${w}に、専念してほしい」`, w => `編成の担当者が、${w}としての育成計画を机に広げた。`],
    [() => 'コーチ会議で、反対の声が出た', () => '「両方は、体がもたないのではないか」。針が、少し戻っている。'],
    [() => '最後の話し合い', () => '「次に会うときに、返事をします」。今日で、終わりになる。']];
  function needleHTML(m, was, w) { const at = v => Math.max(4, Math.min(96, v / 118 * 100)).toFixed(1); return `<div class="sg-ndl" role="img" aria-label="球団の考えの針。右へ行くほど、二刀流に近い。${Math.round(at(m))}"><div><i style="--a:${at(was)}%;--b:${at(m)}%"></i></div><p><span>${w}だけ</span><span>二刀流</span></p></div>`; }

  // ---------- 3. 能力値の抽選 ----------
  // 80以上の能力に、赤ペンで二重丸を付ける
  const penCircle = still => `<svg class="pen ${still ? 'still' : ''}" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M44 5C80 0 99 14 97 31C95 49 73 59 48 57C20 55 2 46 3 29C4 13 24 3 58 6"/><path pathLength="1" d="M58 11C80 12 91 21 90 32C88 45 69 51 48 50C27 49 11 42 11 30C12 18 30 9 52 11"/></svg>`;
  function rollRow(p, i) {
    const done = reel().rollDone;
    return `<div class="sg-ab ${done ? 'set' : ''} ${done && p.kind === 'rush' ? 'rush' : done && p.val >= 80 ? 'great' : ''}" id="ab-${i}"><span class="lb">${p.label}${p.isFocus && screen !== 'spark' ? '<i>伸ばす武器</i>' : ''}</span><span class="who" id="abWho-${i}">${done ? whoHTML(p, i) : 'このあと'}</span><span id="abRank-${i}">${done ? rankChip(p.val) : ''}</span><b id="abVal-${i}">${done ? valHTML(p) + (p.val >= 80 ? penCircle(true) : '') : '—'}</b></div>`;
  }
  function whoHTML(p, i) {
    const x = reel(), b = x.before && x.before[i];
    const gain = b ? (b.kmh ? p.kmh - b.kmh : p.val - b.val) : 0, was = b ? `前は ${b.kmh || b.val}${gain > 0 ? `<b class="up">+${gain}</b>` : ''}` : '';
    return `<small>${p.kind === 'rush' ? `覚醒ラッシュ${gain > 0 ? `<b class="up">+${gain}</b>` : ''}` : was || esc(p.team)}</small>${nameHTML(p.name)}<small class="kyu">級</small>`;
  }
  // 今回の値が、その平均より上か下か
  const gapSay = (f, x) => { const d = f.kmh ? f.kmh - x.upKmh : f.val - x.up, u = f.kmh ? 'km/h' : ''; return Math.abs(d) < 1 ? '（平均どおり）' : `（平均より${Math.abs(d)}${u}${d > 0 ? '高い' : '低い'}）`; };
  // 抽選のあとの説明：伸ばす武器の効き目と、「級」の読み方
  function rollNote() {
    const y = reel(), ps = rollParts(); if (screen === 'spark') return `${sideSum()}<p class="sg-note">「級」の数字は、その選手の本編の能力値と同じ</p>`;
    const k = ps.findIndex(p => p.isFocus), f = ps[k], b = f && y.before && y.before[k], x = f && SC.focusInfo(y.mode, run.stage, f.key, data);
    const eff = !f ? '' : b ? `<b>伸ばす武器</b>の${f.label}：${valText(b)} → ${valText(f)}` : `<b>伸ばす武器</b>の${f.label}は、平均が ${x.midKmh ? `${x.midKmh}km/h` : x.mid} → <b>${x.upKmh ? `${x.upKmh}km/h` : x.up}</b> に上がる。今回は <b>${valText(f)}</b>${gapSay(f, x)}`;
    return `${y.rolled ? '' : rarBar(GC.scoreOf(y.parts))}<p class="sg-note">${eff ? eff + '<br>' : ''}「級」の数字は、その選手の本編の能力値と同じ</p>`;
  }
  // もう片方の素質が見つかった：カットインのあと、本職と同じ抽選
  function sideSum() { const t = run.two, a = evSide(t), b = evSide(run); return `<div class="sg-total ev"><span>${MODE_NAME[t.mode]}の評価<small>${MODE_NAME[run.mode]}の評価は ${b.v.toFixed(1)}</small></span><b>${a.v.toFixed(1)}<small>／目安 ${a.line.toFixed(1)}</small></b></div>`; }
  async function playSpark(tok) {
    const t = run.two, pit = t.mode === 'pitcher'; if (t.rollDone) return;
    await wait(300); if (tok !== token) return; sfx.push();
    await cutin('two', PHOTO.push, pit ? '投げても、すごい！' : '打っても、すごい！', `${esc(run.name)}に、${pit ? '投手' : '打者'}の素質が見つかった`, 2700); if (tok !== token) return;
    await playRoll(tok);
  }
  const rollParts = () => reel().rolled || reel().parts; // 抽選の画面に出す能力（進学・再挑戦のときは新しく引いた方）
  const rollNext = () => (screen === 'spark' ? btn('toWay', 'どちらで勝負する？') : pairOn() ? (screen === 'roll' ? btn('toRoll2', `つづいて、${MODE_NAME[run.two.mode]}の抽選へ`) : btn('toSwap', '入れ替える能力を選ぶ', `投手と野手を合わせて${pairMax()}つまで`)) : !run.rolled ? btn('toLetters', '調査書を見る') : allUp() ? `${btn('allIn', '全部伸びた！ このまま調査書へ')}<button type="button" class="sg-link" data-act="toSwap">入れ替えを選ぶ</button>` : btn('toSwap', '入れ替える能力を選ぶ'));
  const totalHTML = (ps, m = run.mode) => { const a = GC.scoreOf(ps); return `${a.toFixed(1)}<small>点</small><em>${SC.rarityOf(m, a).code}</em>`; };
  function setRow(i, p, final) {
    const row = $(`ab-${i}`); if (!row) return;
    const tag = row.querySelector('.plus'); if (tag) tag.remove();
    row.className = `sg-ab set ${final && p.kind === 'rush' ? 'rush' : final && p.val >= 80 ? 'great' : ''}`;
    $(`abWho-${i}`).innerHTML = whoHTML(p, i); $(`abRank-${i}`).innerHTML = rankChip(p.val); $(`abVal-${i}`).innerHTML = valHTML(p) + (final && p.val >= 80 ? penCircle() : '');
    if (final && p.val >= 80) sfx.pen();
  }
  async function playRoll(tok) {
    const x = reel(); if (x.rollDone) return;
    const pool = x.mode === 'batter' ? data.batters : data.pitchers;
    const list = rollParts(); let cur = -1, mobbed = false; const plan = planRises(list, pool);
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
      const quiet = fastOn || allOut; let omen = false;
      if (mob && (!quiet || inRush)) {
        mobbed = omen = true; await wait(450); if (tok !== token) break;
        $(`abWho-${i}`).textContent = '…足音が近づいてくる'; $('rows').parentElement.classList.add('omen'); sfx.omen(); await wait(700); if (tok !== token) break;
        cur = -1; await stampede(inRush && Math.random() < MOB.gold); if (tok !== token) break;
        $('rows').parentElement.classList.remove('omen');
      } else if (!was && (inRush || p.kind === 'odd' && p.val >= 80 && Math.random() < 0.75) && !quiet) {
        omen = true;
        // 空気が変わった：出たら必ず、80以上か覚醒ラッシュ
        await wait(600); if (tok !== token) break;
        await omenScene(i); if (tok !== token) break;
      } else await wait(850);
      cur = -1; if (tok !== token) break;
      if (inRush) { await rushBanner(was ? 'ラッシュ継続！！' : '覚醒ラッシュ突入！！', was ? 900 : 1700); if (tok !== token) break; $('rows').parentElement.classList.add('rushing'); }
      else if (was) { $('rows').parentElement.classList.remove('rushing'); await rushBanner('ラッシュ終了', 700, true); if (tok !== token) break; }
      // 昇格：低い値を見せてから、上がって決まる。前触れ（空気が変わった・殺到）が出たあとは、低い値を見せない。早送り中も、80以上だけは短く見せる
      const up = omen ? null : plan[i]; if (up && (!(fastOn || allOut) || p.val >= 80)) { await rise(i, p, up, tok); if (tok !== token) break; }
      setRow(i, p, true); if (inRush) sfx.fanfare(); else sfx.stamp(p.val >= 80); 
      await wait(p.val >= 80 ? 700 : 380);
    }
    clearInterval(timer);
    if (tok !== token) return;
    $('rows').parentElement.classList.remove('rushing', 'omen');
    x.rollDone = true; save();
    if ($('total')) $('total').innerHTML = totalHTML(x.parts, x.mode);
    $('rollNote').innerHTML = rollNote();
    foot('rollFoot', rollNext());
  }

  // 昇格の演出は5種類（見せ方だけ。決まる値は変わらない）。grow＝進学で前の値から伸びる、pen＝赤ペンで書き直す、again＝もう一度の実演、scouts＝スカウトが増えていく、duel＝ライバルを上回る
  const AGAIN = { batter: { meet: 'もう1打席、立たせると…', pow: '次の一打が、場外へ…', run: 'タイムを計り直すと…', def: '難しい打球を、さばいた…', eye: 'きわどい球を、見送った…' }, pitcher: { pow: '次の球で、空振りを奪った…', con: 'ミットが、動かない…', sta: '9回も、球が落ちない…', vel: 'スピードガンを見直すと…' } };
  const RISES = ['pen', 'again', 'scouts', 'duel'];
  // この抽選で昇格を見せる能力を、先に決める。80以上は必ず、伸ばす武器は伸びたとき、ほかに何もなければいちばん高い能力。同じ種類は続けない
  function planRises(list, pool) {
    const x = reel(), plan = {}, kinds = RISES.slice().sort(() => Math.random() - 0.5); let k = 0;
    const low = i => { const p = list[i], l = pool.filter(x => x[p.key] != null && x[p.key] <= p.val - 6 && x[p.key] >= p.val - 20); if (!l.length) return; const f = pick(l); plan[i] = { kind: kinds[k++ % 4], from: { ...p, kind: '', name: f.n, team: f.t, val: f[p.key], kmh: p.kmh ? f.kmh : undefined } }; };
    list.forEach((p, i) => { const b = x.rolled && x.before[i]; if (p.kind === 'rush') return; if (b && p.isFocus && p.val - b.val >= 3) plan[i] = { kind: 'grow', from: b, gain: b.kmh ? p.kmh - b.kmh : p.val - b.val }; else if (p.val >= 80) low(i); });
    if (!Object.keys(plan).length || (x.rolled && Object.keys(plan).length < 2 && Math.random() < 0.6)) { const c = list.map((p, i) => i).filter(i => !plan[i] && list[i].kind !== 'rush').sort((a, b) => list[b].val - list[a].val)[0]; if (c !== undefined) low(c); }
    return plan;
  }
  const HAT = '<svg viewBox="0 0 22 24" aria-hidden="true"><path d="M3 9h16l-2-1.200C16.600 4 14.500 2 11 2S5.400 4 5 7.800zM6 10.500h10c0 4-2 6.500-5 6.500s-5-2.500-5-6.500zM1 24c.500-4 4-6 10-6s9.500 2 10 6z"/></svg>';
  async function rise(i, p, up, tok) {
    const row = $(`ab-${i}`), a = up.from, off = () => tok !== token, who = $(`abWho-${i}`), short = fastOn && !allOut, w = ms => wait(short ? Math.min(ms, 260) : ms, short);
    setRow(i, a, false); if (up.kind === 'grow') { row.classList.add('before'); who.innerHTML = `<small>${STAGE[run.stage].school}での成長</small>前は ${valText(a)}`; sfx.tick(); } else sfx.stamp(false);
    await w(up.kind === 'grow' ? 420 : 620); if (off()) return;
    if (up.kind === 'pen') { $(`abVal-${i}`).insertAdjacentHTML('beforeend', '<svg class="pen strike" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M3 38C30 30 66 24 98 19"/><path pathLength="1" d="M4 48C34 40 68 35 96 30"/></svg>'); who.innerHTML = '<em class="wait">待った！ 書き直し</em>'; sfx.pen(); await w(800); }
    else if (up.kind === 'again') { row.className = 'sg-ab now'; who.innerHTML = `<em class="wait">${AGAIN[reel().mode][p.key]}</em>`; sfx.read(); await w(900); }
    else if (up.kind === 'scouts') { row.className = 'sg-ab now'; for (let n = 1; n <= 3; n++) { who.innerHTML = `<div class="hats">${HAT.repeat(n)}<em>${['スカウトが来た', 'もう1人来た', '3人そろった！'][n - 1]}</em></div>`; sfx.letter(); await w(n < 3 ? 430 : 560); if (off()) return; } }
    else if (up.kind === 'duel') { row.className = 'sg-ab now'; who.innerHTML = `<div class="duel"><s>${nameHTML(a.name)}</s><em>${reel().mode === 'batter' ? 'この打席で、上回った' : 'この一球で、上回った'}</em></div>`; sfx.hit(); await w(950); }
    if (off()) return;
    // 数字とランクが、一緒に駆け上がる
    row.className = 'sg-ab now up'; const lo = p.kmh ? a.kmh : a.val, hi = p.kmh || p.val, n = short ? 4 : 8; sfx.rewrite();
    for (let s = 1; s <= n; s++) { const v = Math.round(lo + (hi - lo) * s / n), q = Math.round(a.val + (p.val - a.val) * s / n); $(`abVal-${i}`).innerHTML = p.kmh ? `${v}<small>km/h</small>` : String(v); $(`abRank-${i}`).innerHTML = rankChip(q); row.style.setProperty('--rise', s / n); await w(55); if (off()) return; }
    if (up.kind === 'grow') { row.insertAdjacentHTML('beforeend', `<i class="plus">+${up.gain}</i>`); await w(420); }
  }

  // 照明が落ちて、いま決まる能力だけが照らされる
  async function omenScene(i) {
    const row = $(`ab-${i}`), r = row.getBoundingClientRect(), y = r.top + r.height / 2, el = document.createElement('div');
    el.className = `sg-omen ${y > window.innerHeight * 0.5 ? 'above' : ''}`; el.style.setProperty('--y', `${y}px`); el.style.setProperty('--h', `${r.height}px`);
    el.innerHTML = '<i class="dark"></i><i class="beam a"></i><i class="beam b"></i><i class="ring"></i>'; $('app').appendChild(el); sfx.lights(); await wait(620); if (!el.isConnected) return;
    el.insertAdjacentHTML('beforeend', '<p><b>空気が、変わった！</b><small>大物の予感</small></p>'); el.classList.add('hit'); sfx.omen(); sfx.hit(); await wait(1350); el.remove();
  }
  // 殺到の出やすさ（見せ方だけで、能力値は変えない）。高校の抽選では、出たときの約7割が覚醒ラッシュ、残りは84以上の飛び抜けた値。gold はラッシュ確定の形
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
    sfx.shutter(); await wait(gold ? 1900 : 1500); el.remove();
  }
  async function rushBanner(text, ms, dull) {
    const el = document.createElement('div'); el.className = `sg-rush ${dull ? 'dull' : reel().mode}`; el.innerHTML = `${dull ? '' : `<i style="background-image:url('${PHOTO.rush}')"></i>`}<b>${text}</b>`;
    $('app').appendChild(el); if (!dull) sfx.rush();
    await wait(ms, true); el.remove();
  }

  // ---------- 4. 調査書 ----------
  const letterCls = t => (t.hot ? 'hot' : t.arrived ? 'yes' : t.near ? 'near' : 'no');
  const letterIcon = t => (t.arrived || t.hot ? envIcon(t.hot) : t.near ? '<span>あと少し</span>' : '');
  async function playLetters(tok) {
    if (run.lettersDone) return;
    const q = inquiry(); let n = 0;
    await wait(500);
    for (let i = 0; i < q.teams.length; i++) {
      if (tok !== token) return;
      const t = q.teams[i], el = $(`lt-${i}`);
      el.className = letterCls(t); el.firstElementChild.innerHTML = letterIcon(t); if (t.arrived && t.way) el.lastElementChild.insertAdjacentHTML('beforebegin', wayTag(t.way)); el.lastElementChild.style.width = `${t.heat}%`;
      if (t.arrived) { n++; $('letterCount').textContent = n; sfx.letter(); }
      if (t.near) sfx.tick(); await wait(t.arrived ? 330 : t.near ? 200 : 110);
    }
    if (tok !== token) return;
    run.lettersDone = true; logStage(); save(); $('letterWays').innerHTML = waysLine(q); $('letterMoved').innerHTML = movedBox(q); $('letterKey').innerHTML = letterKey(q);
    foot('letterFoot', btn('toCourse', '進路を決める'));
  }

  // ---------- 6. 記者会見 ----------
  async function playMeet(tok) {
    if (!run.press || run.press.done) return;
    const q = inquiry(), list = $('heatList'), row = n => list.querySelector(`[data-t="${n}"]`), ls = q.teams.filter(t => t.love || t.no);
    sfx.shutter(); await wait(900); if (tok !== token) return;
    $('meetQ').textContent = usOn() ? '記者「進路を、聞かせてください」' : run.press.kind === 'two' ? '記者「投手と野手、どちらで勝負しますか？」' : '記者「行きたい球団は、ありますか？」'; sfx.read(); await wait(1300); if (tok !== token) return;
    $('meetA').innerHTML = pressSay(); $('meet').classList.add('said'); sfx.shutter(); await wait(1700); if (tok !== token) return;
    // 熱心さが動く。意中の球団 → ほか、または上から順に
    const order = [...ls, ...q.sortedTeams.filter(t => !ls.includes(t))];
    for (const t of order) {
      const el = row(t.name), d = t.heat - t.heat0; el.className = `${letterCls(t)} ${d > 0 ? 'rise' : d < 0 ? 'fall' : ''} ${t.fresh ? 'fresh' : ''}`;
      el.querySelector('b').textContent = t.heat; el.querySelector('s').style.width = `${t.heat}%`; const i = el.querySelector('i'); i.className = d > 0 ? 'up' : 'down'; i.textContent = d ? `${d > 0 ? '+' : ''}${d}` : '';
      el.querySelector('span').innerHTML = `${t.arrived ? envIcon(t.hot) : ''}${t.name}${t.love ? '<em>♥</em>' : t.no ? '<em>✕</em>' : ''}${q.ways && t.arrived ? wayTag(t.way) : ''}`;
      if (t.love) sfx.fanfare(); else if (t.no) sfx.miss(); else if (t.fresh) sfx.letter(); else sfx.tick(); await wait(t.love || t.no ? 900 : t.fresh ? 520 : 110); if (tok !== token) return;
    }
    run.press.done = true; logStage(); save(); $('meetSum').innerHTML = meetSum(q); foot('meetFoot', btn('pressNext', meetNext(q))); $('meetSum').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  }

  function boundNote() {
    if (run.bound === 'any') return '条件を付けても、指名のされ方は変わりません。';
    if (run.bound === 'two') return `認められなければ入団を断り、${schoolNext() ? `${STAGE[schoolNext()].school}に進むか、独立リーグで1年待ちます` : '独立リーグで1年待ちます'}（評価は少し下がる）。取り消しはできません。`;
    return `${run.bound === 'love' ? `${ands(loves())}以外` : run.bound === 'no' ? ors(bans()) : run.bound === 'top3' ? '4位以下' : '育成'}なら入団を断り、${schoolNext() ? `${STAGE[schoolNext()].school}に進むか、独立リーグで1年待ちます` : '独立リーグで1年待ちます'}（${run.bound === 'love' ? `ほかの球団の評価は下がるが、${ands(loves())}は熱心になる` : '評価は少し下がる'}）。取り消しはできません。`;
  }

  // ---------- 8. ドラフト会議（見せ方は AIドラフト本編の「開票」と「ウェーバー指名」と同じ。決め方は js/scout-draft-engine.js） ----------
  async function decide() {
    const q = inquiry(), stats = SC.draftStats(run.mode, run.parts);
    let out;
    try {
      const w = await Engine.load();
      out = Engine.simulate(w, { entry: { sid: 'scout', mode: run.mode, name: run.name, position: run.position, rarity: q.rar.code, stats }, inquiry: usOn() ? { ...q, teams: q.teams.filter(t => t.arrived) } : q, stage: usOn() ? 'indie' : run.stage }); // メジャーを表明したあとは、引かなかった球団だけが指名できる（育成の指名もない）
    } catch (e) {
      // AIドラフトを読み込めないときは、調査書の表で決める（発表するのは作った選手の指名だけ）
      const d = SC.decideDraft(q); if ((run.stage === 'indie' || usOn()) && d.finalRound === 7) { d.finalRound = 8; d.winner = null; } // 社会人は育成では指名されない
      const me = { name: run.name, pos: posText(), from: '', isMe: true };
      const team = d.winner ? d.winner.name : d.bidders.length ? pick(d.bidders).name : null, ts = d.bidders.length ? d.bidders.map(t => t.name) : team ? [team] : [], r = d.finalRound;
      const events = r <= 1.5 ? [{ type: 'bids', lap: r === 1 ? 0 : 1, bids: ts.map(t => ({ team: t, ...me })) }].concat(ts.length > 1 ? [{ type: 'lot', lap: 0, ...me, teams: ts, win: team }] : [])
        : r <= 6 ? [{ type: 'pick', round: r, team, ...me }] : [{ type: 'ikusei', order: NPB12.slice(), team: r === 7 ? team : null }];
      out = { events, finalRound: r, team, bidCount: d.bidCount };
    }
    run.draft = { events: out.events, finalRound: out.finalRound, team: out.team, bidCount: out.bidCount, letters: q.count, i: 0, sv: STEPS_V };
    save();
  }
  // 会議の見せ方の並び。2巡目からは、どの球団も1つずつ（AIドラフト本編と同じ）
  const STEPS_V = 5;
  function draftSteps(d, letters, hot) {
    const steps = [], no = {}; // no：その巡で何番目の指名か
    d.events.forEach(ev => {
      if (ev.type === 'bids') {
        const idx = ev.bids.map((_, n) => n), quick = idx.filter(n => !letters.has(ev.bids[n].team) && !ev.bids[n].isMe);
        const slow = idx.filter(n => !quick.includes(n)).sort((a, b) => hot.has(ev.bids[a].team) - hot.has(ev.bids[b].team) || a - b);
        steps.push({ k: 'grid', rk: 1, ev }, { k: 'burst', rk: 1, ev, ns: quick, last: !slow.length });
        slow.forEach((n, j) => steps.push({ k: 'open', rk: 1, ev, n, big: j >= slow.length - 3 && hot.has(ev.bids[n].team), last: j === slow.length - 1, isMe: ev.bids[n].isMe }));
        const mine = ev.bids.filter(b => b.isMe).length, lots = d.events.filter(x => x.type === 'lot' && x.lap === ev.lap && !x.isMe);
        if (lots.length) steps.push({ k: 'lots', rk: 1, lots });
        if (mine === 1) steps.push({ k: 'named', rk: 1, isMe: true });
      } else if (ev.type === 'lot') {
        if (ev.isMe) steps.push({ k: 'mylot', rk: 1, ev, isMe: true }, { k: 'named', rk: 1, isMe: true });
      } else if (ev.type === 'pick') {
        no[ev.round] = (no[ev.round] || 0) + 1; steps.push({ k: 'pick', rk: ev.round, ev, no: no[ev.round], isMe: ev.isMe });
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
    // 最初の会場と、巡の切れ目の控室を挟む
    const out = [{ k: 'opening', rk: 0 }]; let last = null;
    steps.forEach(st => { if (last !== null && st.rk !== last) out.push({ k: 'between', rk: st.rk, done: last }); out.push(st); last = st.rk; });
    return out;
  }
  // ドラフト中の演出（見せ方だけ。指名の結果は変えない）
  const PHOTO = { wait: 'images/candidate/waiting.webp', called: 'images/candidate/called.webp', push: 'images/candidate/draft-push.webp', time: 'images/candidate/draft-time.webp', miss: { batter: 'images/candidate/not-picked.webp', pitcher: 'images/candidate/not-picked-p.webp' }, farm: { batter: 'images/candidate/farm-batter.webp', pitcher: 'images/candidate/farm-pitcher.webp' }, field: 'images/candidate/farm-field.webp', retire: 'images/candidate/paper-retire.webp', rival: 'images/candidate/rival-first.webp',
    meet: 'images/candidate/wait-last.webp', letters: 'images/candidate/letters.webp', next: { univ: 'images/candidate/next-univ.webp', indie: 'images/candidate/next-indie.webp', dokuritsu: 'images/candidate/next-dokuritsu.webp' }, sign: 'images/candidate/uniform-back.webp', star: 'images/candidate/hero-interview.webp', rush: 'images/candidate/rush.webp',
    mobRun: 'images/candidate/mob-run.webp', mobFront: 'images/candidate/mob-front.webp', mobGold: 'images/candidate/mob-gold.webp' };
  PHOTO.room = { wait: PHOTO.wait, coach: 'images/candidate/wait-coach.webp', family: 'images/candidate/wait-family.webp', mates: 'images/candidate/wait-mates.webp', last: 'images/candidate/wait-last.webp' }; PHOTO.talk = 'images/career/talk.webp'; PHOTO.fa = 'images/candidate/fa-talk.webp'; PHOTO.cheer = 'images/candidate/next-room.webp';
  // 一面の写真は2種類。指名傾向の紙面と号外で、同じ写真が続かないようにする
  const shotOf = n => run.mode + (((run.shot || 0) + n) % 2 ? '2' : '');
  // 左の選手は、写真を裏返して合わせる
  const isLefty = () => (run.mode === 'pitcher' ? /^左投/ : /左打/).test(run.hand || '');
  function preloadPhotos() { window.ScoutPaper.preload(shotOf(1)); [PHOTO.mobRun, PHOTO.mobFront, PHOTO.mobGold, PHOTO.rush, PHOTO.letters, PHOTO.wait, PHOTO.called, PHOTO.push, PHOTO.time, PHOTO.miss[run.mode], PHOTO.rival].reduce((p, u) => p.then(() => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = u; })), Promise.resolve()); } // 1枚ずつ読む（会場やAIドラフトの読み込みを先に通すため）
  const RIVAL = { '捕手': [['捕'], '捕手'], '一塁': [['一'], '一塁手'], '二塁': [['二'], '二塁手'], '三塁': [['三'], '三塁手'], '遊撃': [['遊'], '遊撃手'], '左翼': [['外', '左', '中', '右'], '外野手'], '中堅': [['外', '左', '中', '右'], '外野手'], '右翼': [['外', '左', '中', '右'], '外野手'],
    '先発': [['先発'], '先発投手'], '中継ぎ': [['中継'], '中継ぎ投手'], '抑え': [['抑え'], '抑え投手'] };
  const isRival = e => !e.isMe && !!RIVAL[run.position] && RIVAL[run.position][0].includes(e.bp);
  const stageBox = () => (show && show.open ? show.root : $('app')); // 演出を重ねる相手（会議のあいだは会場）
  // 2巡目からの1球団の長さ。AIドラフト本編と同じ（球団名を見せる → 名前と選手紹介）
  const PACE = { call: 900, name: 1420 };
  // 画面を横切る帯。写真の上に大きな文字
  async function cutin(kind, img, text, sub, ms) {
    const el = document.createElement('div'); el.className = `dr-cut ${kind}`;
    el.innerHTML = `<div class="band"><i style="background-image:url('${img}')"></i><div class="tx"><b>${text}</b><span>${sub}</span></div></div>`;
    stageBox().appendChild(el); await hold(ms); el.classList.add('out'); await new Promise(r => setTimeout(r, reduced() ? 0 : 160)); el.remove();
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
    el.innerHTML = '<div class="ph ring"><small>着信中…</small><i>？</i><b>だれかから、電話だ</b><p><s class="ng"></s><s class="ok"></s></p></div>'; stageBox().appendChild(el); sfx.ring(); await hold(1900, 1100); if (!el.isConnected) return;
    el.innerHTML = `<div class="ph talk"><small>${who}</small><b>「${msg}」</b><p>…球団からでは、なかった</p></div>`; sfx.call(); await hold(2300, 1300); el.remove();
  }
  // 会場（js/scout-show.js）に渡す、選手の表示のしかた
  const CALM = ['course', 'trend', 'press', 'bound', 'paper', 'result', 'policy']; // 会場と抽選の下準備を進めてよい画面（動く演出がなく、ボタンを待っている）。能力値の抽選中には進めない
  const showGame = { pos: p => p.pos, belong: p => p.from || '', kind: p => (p.isMe ? '候補生' : '現役'), stats: p => p.st || [], calm: () => CALM.includes(screen) };
  const T12 = {}, TS = {}; // 球団名 → 会場に渡す球団。TS は、一覧の中で使う短い名前のもの
  const schoolOf = () => STAGE[run.stage].school;
  const myStats = () => (twoOn() ? topParts().slice(0, 4) : run.parts).filter(p => p.key !== 'eye').map(p => [p.key === 'sta' ? 'スタミナ' : p.label, p.kmh || p.val]);
  const showP = b => (b.isMe ? { id: 'me', name: run.name, pos: posText(), from: schoolOf(), isMe: true, st: myStats() }
    : { id: b.name, name: b.name, sn: b.sn, pos: b.pos, from: b.from, st: (b.st || []).map((v, i) => [(/投手|先発|中継|抑え/.test(b.pos) ? ['球威', '制球', 'スタミナ'] : ['ミート', 'パワー', '走力', '守備'])[i], v]) });
  // 会場の中の球団の色（オリックスだけ、暗い会場で沈まない青に）
  const shCss = t => (t === 'オリックス' ? 'background:#2a4aa0;color:#fff' : teamCss(t));
  let show = null, drCtl = null;
  const loadShow = () => window.ScoutShow.load(showGame).then(s => { show = s; show.rate = dbl ? 2 : 1; return s; });
  const closeShow = () => { if (show && show.open) show.close(true); };

  async function playDraft(tok) {
    const missing = e => { $('drWait').innerHTML = `<p>会場の映像を読み込めませんでした<small>目印：${esc((e && e.why) || (e && e.message) || '不明')}</small></p>${btn('drRetry', 'もう一度読み込む')}${btn('drResult', '結果だけ見る', '', 'ghost')}`; };
    let S; try { [S] = await Promise.all([loadShow(), run.draft ? null : decide()]); } catch (e) { if (tok === token) missing(e); return; }
    Engine.free(); if (tok !== token) return;
    NPB12.forEach((n, i) => { T12[n] = T12[n] || { id: i + 1, name: n, baseName: n, isUser: false, roster: [] }; TS[n] = { ...T12[n], name: n === 'ソフトバンク' ? 'ソフトB' : n }; });
    const d = run.draft; if (d.sv !== STEPS_V) { d.sv = STEPS_V; d.i = 0; } // 前の並びの途中だったときは、会議の頭から（結果は同じ）
    const q = inquiry(), letters = new Set(q.teams.filter(t => t.arrived).map(t => t.name)), hot = new Set(q.teams.filter(t => t.arrived && t.hot).map(t => t.name)), tmap = Object.fromEntries(q.teams.map(t => [t.name, t]));
    const steps = draftSteps(d, letters, hot), me = showP({ isMe: true }), myName = esc(run.name);
    let fast = false, past = false, skipKey = null, lastKey = null, rivals = 0, cut = { key: null, rival: 0 }, gone = new Set(), slowSet = new Set(), extra = null, shown = 0, phoned = false, cheers = 0, board = null, mineAt = 0, turn = new Set(), cur = null;
// 読み直したときは、その巡（1巡目はその回の開票）の頭から早送りで並べ直して、続きから
    const resume = Math.min(d.i || 0, steps.length - 1), same = { open: ['open', 'burst'], burst: ['open', 'burst'], pick: ['pick'], leave: ['leave'] }[steps[resume].k];
    const us = usOn(), LT = us ? '引かない球団' : '調査書をくれた球団';
    const upset = !!d.team && !letters.has(d.team); // 調査書のない球団からの指名
    let start = resume;
    if (same) { while (start > 0 && same.includes(steps[start - 1].k) && steps[start - 1].rk === steps[resume].rk) start--; if (!same.includes('pick') && start > 0) start--; }
    // 飛ばしている巡は待たない。早送りのときは、4分の1の長さにする
    const pause = ms => (!fast ? wait(ms) : fastOn && !past ? wait(ms * 0.25, true) : Promise.resolve());
    const L1 = loves(), N1 = bans(), lv = t => L1.includes(t), ng = t => N1.includes(t), heart = t => (lv(t) ? '<em class="sh-love">♥</em>' : ng(t) ? '<em class="sh-love ng">✕</em>' : '');
    const mark = t => (letters.has(t) ? `<em class="sh-env">${envIcon(hot.has(t))}</em>` : '') + heart(t);
    const kindOf = p => (/投手|先発|中継|抑え/.test(p) ? '投手' : /捕手/.test(p) ? '捕手' : /外野|左翼|中堅|右翼/.test(p) ? '外野手' : '内野手'), myKind = kindOf(posLabel(run.position));
    const focus = t => S.focus(t ? TEAM[t][0] : null);
    const red = x => `<b class="red">${x}</b>`, gold = x => `<b class="gold">${x}</b>`;
    // いちばん下の操作：飛ばす・早送り・メニュー
    drCtl = main => { if (main) { S.ctlHtml(`<button type="button" class="main" data-act="drNext">${main}</button>`); return; } const st = drCtl.st; S.ctlHtml(`${st && !(st.isMe && !['open', 'pick', 'leave'].includes(st.k)) && !['opening', 'between'].includes(st.k) ? `<button type="button" data-act="drSkip">${st.rk === 7 ? '最後まで' : '次の巡まで'}</button>` : ''}<button type="button" data-act="fast" aria-label="速さを変える。いまは${SPEEDS[speed][0]}">速さ ${SPEEDS[speed][0]}</button>`); };
    const next = label => new Promise(res => { drCtl(label); drNext = res; });
    // ${LT}の一覧：いまの番・この巡で終わった球団・予想した球団が分かる
    const track = () => { if (letters.size) S.lower(`<div class="sh-track"><p>${LT}</p><div class="${letters.size > 8 ? 'c6' : ''}">${NPB12.filter(t => letters.has(t)).map(t => `<i class="${t === cur ? 'now' : turn.has(t) ? 'done' : ''} ${d.guess === t && letters.size > 1 ? 'aim' : ''}" style="${shCss(t)}">${hot.has(t) ? envIcon(true) : ''}${tagOf(t)}${heart(t)}${d.guess === t && letters.size > 1 ? '<b>◎</b>' : ''}</i>`).join('')}</div></div>`); else S.lower(''); };
    const tagOf = t => (letters.size > 8 ? { ソフトバンク: 'ソフトB', オリックス: 'オリ', 日本ハム: '日ハム', ヤクルト: 'ヤク' }[t] || t : t);
    drSkip = () => { skipKey = lastKey; if (hurry) hurry(); };
    // 次に呼ぶ球団の予想。見せ方だけで、指名の結果は変えない
    const ask = async first => {
      if (letters.size < 2 || d.noGuess || fastOn) return;
      S.status(first ? 'あなたを呼ぶのは、どの球団？' : '次に呼ぶのは？（変えてもOK）');
      S.lower(`<div class="sh-guess"><div class="${letters.size > 8 ? 'c6' : ''}">${NPB12.filter(t => letters.has(t)).map(t => `<button type="button" data-act="guess" data-v="${t}" class="${d.guess === t ? 'on' : ''}" style="${shCss(t)}">${hot.has(t) ? envIcon(true) : ''}${tagOf(t)}${heart(t)}</button>`).join('')}</div>${first ? '' : '<span class="bar"></span>'}</div>`);
      if (first) { S.ctlHtml('<button type="button" data-act="guess" data-v="">予想しないで見る</button>'); await new Promise(res => { drGuess = v => { drGuess = null; if (v) d.guess = v; else d.noGuess = true; save(); res(); }; }); if (tok === token) drCtl(); }
      else { drGuess = v => { d.guess = v; save(); S.panel.querySelectorAll('[data-act=guess]').forEach(x => x.classList.toggle('on', x.dataset.v === v)); if (hurry) hurry(); }; await wait(3800); drGuess = null; if (tok === token) await wait(d.guess ? 260 : 0); }
    };
    // 1巡目の一覧。1球団ずつの発表のあとも、同じ一覧に戻る
    const grid = () => { S.capHtml = board.cap; board.el = S.all('', board.list, board.flag); board.list.forEach(e => { const t = tileOf(e); if (letters.has(e.b.team) || heart(e.b.team)) t.lastChild.insertAdjacentHTML('beforebegin', mark(e.b.team)); if (d.guess === e.b.team && letters.size > 1) t.classList.add('aim'); }); };
    const tileOf = e => board.el.querySelector(`[data-id="${e.team.id}"]`);
    // 自分の名前が、モニターに出る
    const callMe = async (team, round, label, text) => {
      const p = S.cur && S.cur.querySelector('.ds-who') && S.callTeam === team ? S.cur : S.call(T12[team], round, '', label); p.querySelector('.ds-who').innerHTML = S.name(me); p.classList.add('mine'); S.callTeam = null;
      S.speak(`${team} ${run.name}`); S.status(gold(text)); sfx.fanfare(); S.telop(T12[team], me, 2500); await wait(2500);
    };
    // 調査書のない球団に指名された：名前が出てから、種明かしのカットイン
    const reversal = async t => { if (!upset || tok !== token) return; sfx.push(); await cutin('upset', PHOTO.time, '調査書なしから大逆転！', `${t}は、だれにも言わずに狙っていた`, 2900); };
    // 1球団の番：球団名 → ポジション → 名前
    const callOne = async (b, round, slow, i, label) => {
      const t = b.team, letter = letters.has(t); S.telopOff(); S.speak(''); const p = S.call(T12[t], round, '<div class="ds-wait">選択希望選手</div>', label), who = p.querySelector('.ds-who'); S.callTeam = t;
      if (letter || heart(t)) p.insertAdjacentHTML('beforeend', `<span class="sh-tag">${letter ? envIcon(hot.has(t)) : ''}${lv(t) ? `${heart(t)}意中の球団` : ng(t) ? `${heart(t)}断ると話した球団` : LT}</span>`);
      if (slow && !fast) { focus(t); sfx.heart(); }
      return { p, who, read: async () => { if (fast || !letter) return; const k = kindOf(b.pos), hit = k === myKind; who.innerHTML = `<div class="sh-read ${hit ? 'same' : ''}">${k}…</div>`; sfx.read(); await pause(slow ? (hit ? 1150 : 800) : 480); },
        name: () => { const x = showP(b); who.innerHTML = S.name(x); focus(null); if (!fast) { sfx.call(); S.speak(`第${round}巡 ${t} ${b.name}`); if (x.st.length) setTimeout(() => { if (tok === token && who.isConnected && S.cur === p) S.telop(T12[t], x, 2300); }, 240); } } };
    };

    S.show(); S.telopOff(true); S.rain(null); S.lower(''); S.status('');
    for (let i = start; i < steps.length; i++) {
      if (tok !== token) return;
      const st = steps[i];
      if (i >= resume && i !== d.i) { d.i = i; save(); }
      if (st.rk !== lastKey) {
        lastKey = st.rk; shown = 0; turn = new Set(); cur = null;
        // この巡でじっくり見せる球団（予想した球団と、くじで1つか2つ）と、途中で挟む場面。どちらも、自分が呼ばれるかどうかは見ないで決める
        slowSet = new Set([d.guess, ...[...L1, ...N1].filter(t => letters.has(t)), ...[...letters].sort(() => Math.random() - 0.5).slice(0, letters.size > 3 ? 1 : 2)]);
        const r = Math.random(); extra = st.rk >= 2 && st.rk <= 6 ? { at: 3 + Math.floor(Math.random() * 7), kind: r < 0.3 && !phoned ? 'phone' : r < 0.66 && cheers < 2 ? 'cheer' : '' } : null;
      }
      past = i < resume; fast = past || (!st.isMe && (skipKey === st.rk || fastOn));
      if (st.isMe) skipKey = null; // 自分が呼ばれる所では必ず止める
      focus(null); S.roomOff(); drCtl.st = st; drCtl();

      if (st.k === 'opening') {
        S.head('ドラフト会議', '12球団'); S.room({ img: PHOTO.room.wait, cls: 'wait', small: us ? '進路は、メジャーと決めている' : 'プロ志望届は、出した', big: us ? 'このまま、<br>呼ばれずに終わるはずだった' : 'あとは、名前が<br>呼ばれるのを待つだけ' });
        S.status(''); S.lower(''); if (letters.size === 1) d.guess = [...letters][0];
        if (letters.size > 1 && !fastOn) await ask(true); else await (fastOn ? wait(700, true) : hold(2700, 1000));
      } else if (st.k === 'between') {
        const left = 6 - st.done, line = us ? '名前は、まだ<br>呼ばれていない' : [0, '1位では呼ばれなかった。<br>勝負は2巡目から', '上位の候補が、<br>次々と消えていく', '控室の空気が、<br>重くなってきた', '支配下は、残り2巡', '次が、支配下の<br>最後の巡', '支配下では呼ばれなかった。<br>望みは、育成ドラフト'][st.done], [ph, small] = pick(ROOM[st.done]), asks = letters.size > 1 && !d.noGuess && !fastOn && skipKey === null && st.done % 2 === 1;
        S.telopOff(); S.head(`第${st.done}巡　終了`, left > 0 ? `残り${left}巡` : '育成へ'); if (!past) sfx.hit(); S.room({ img: PHOTO.room[ph], cls: ph, small, big: line, foot: asks ? '' : `${letters.size ? `${us ? '引かないのは' : '調査書をくれたのは'}${letters.size}球団` : us ? '' : '調査書は、届いていない'}${left > 0 ? `　残り${left}巡` : ''}` });
        S.lower(''); S.status('');
        if (past) await pause(0); else if (asks) await ask(false); else await (fastOn ? wait(700, true) : skipKey === null ? hold(2700, 1000) : wait(1300));
      } else if (st.k === 'grid') {
        const cap = st.ev.lap ? '外れ1位の入札' : '選択希望選手'; S.head(`第1巡　${cap}`, `${st.ev.bids.length}球団`); mineAt = 0;
        board = { cap: `<b>第1巡</b>${cap}`, flag: {}, list: st.ev.bids.map(b => ({ team: TS[b.team], player: showP(b), done: false, b })) };
        if (!st.ev.lap && !fast) { S.lower(''); S.status(''); S.page(S.title('第1巡', '選択希望選手')); await pause(700); if (tok !== token) return; }
        grid(); track(); S.status(st.ev.lap ? '抽選に外れた球団が、もう一度入札します' : '入札が終わりました。これから開票です'); await pause(900);
      } else if (st.k === 'burst') {
        for (const n of st.ns) {
          const e = board.list[n], t = tileOf(e); e.done = true; S.fill(t, e); if (!fast) sfx.tick();
          if (isRival(e.b)) { t.classList.add('hit'); board.flag[e.team.id] = 'hit'; if (!fast) S.status(red(`同じ${RIVAL[run.position][1]}のライバル、${esc(e.b.name)}が1位指名`)); }
          await pause(isRival(e.b) ? 1300 : 340); if (tok !== token) return;
        }
        await pause(st.last ? 1500 : st.ns.length ? 900 : 0);
      } else if (st.k === 'open') {
        // 予想した球団と、最後に開く3つは、1球団ずつモニターいっぱいに。ほかは一覧の中で開く
        const e = board.list[st.n], b = e.b, big = !fast && (st.big || d.guess === b.team || (heart(b.team) && letters.has(b.team))); cur = b.team; track();
        if (big) {
          S.status(gold(lv(b.team) ? '意中の球団の、1位指名は…' : ng(b.team) ? '断ると話した球団の、1位指名は…' : d.guess === b.team && letters.size > 1 ? 'あなたが予想した球団です' : `${b.team}の1位指名は…`));
          const c = await callOne(b, 1, true, i); await pause(900); if (tok !== token) return; await c.read(); if (tok !== token) return; if (!b.isMe) { c.name(); if (ng(b.team)) { S.status(gold(`${b.team}が呼んだのは、別の選手。ひと安心`)); sfx.tick(); } else if (lv(b.team) || (d.guess === b.team && letters.size > 1)) { S.status(red(`${lv(b.team) ? '意中の' : ''}${b.team}が呼んだのは、別の選手だった`)); sfx.miss(); } else S.status(kindOf(b.pos) === myKind ? red(`同じ${myKind}が、先に呼ばれた`) : `${b.team}は、${esc(b.name)}`); await pause(1000); if (tok !== token) return; }
        } else { const t = tileOf(e); board.el.querySelectorAll('.now').forEach(x => x.classList.remove('now')); t.classList.add('now'); S.status(`${b.team}、開票…`); await pause(800); if (tok !== token) return; }
        focus(null); e.done = true; turn.add(b.team); cur = null;
        if (b.isMe && i >= resume) {
          mineAt++; await callMe(b.team, 1, '', mineAt > 1 ? `${mineAt}球団目！ ${b.team}も、${myName}を指名` : `${b.team}が、${myName}を${us ? '強行' : st.ev.lap ? '外れ1位' : '1位'}指名！`); if (tok !== token) return; S.telopOff();
        }
        if (b.isMe) board.flag[e.team.id] = 'me'; else if (isRival(b)) { board.flag[e.team.id] = 'hit'; if (!fast) S.status(red(`同じ${RIVAL[run.position][1]}のライバル、${esc(b.name)}が1位指名`)); }
        if (big || b.isMe) { S.telopOff(); grid(); } else { S.fill(tileOf(e), e); if (board.flag[e.team.id]) tileOf(e).classList.add(board.flag[e.team.id]); if (!fast) sfx.call(); }
        track(); await pause(st.last ? 1300 : isRival(b) ? 1400 : 700);
      } else if (st.k === 'lots') {
        // 重なった選手を1人ずつ、代表が並んで封筒を開ける場面で見せる。飛ばしているとき・早送り・立体を描けない端末では、1枚の表にまとめる
        let rest = st.lots.slice(); S.lower(''); S.telopOff(); S.status('');
        if (!fast && S.canLot()) {
          S.capHtml = '<b>第1巡</b>抽選'; S.head('第1巡　抽選', `${rest.length}件`); S.page(S.title('第1巡 抽選', `${rest.length}人の指名が競合した`)); await pause(1100); if (tok !== token) return; S.lotAll = rest.length; S.lotN = 0;
          while (rest.length) { const l = rest[0], r = await new Promise(res => S.other({ teams: l.teams.map(t => T12[t]), win: l.teams.indexOf(l.win), player: showP(l), rest: rest.length > 1, sound: k => { if (k === 'drum') sfx.drum(); else if (k === 'stamp') sfx.stamp(false); else sfx.call(); } }, res)); if (tok !== token) return; if (r === 'all' || r === 'none') break; rest.shift(); }
          S.lotAll = 0; drCtl();
        }
        if (rest.length) {
          S.capHtml = '<b>第1巡</b>抽選'; S.head('第1巡　抽選', `${rest.length}件`); const rows = rest.map(l => ({ p: showP(l), teams: l.teams.map(t => TS[t]), win: TS[l.win] })), mark1 = S.lots(rows); S.status('競合した選手は、抽選で決まる'); await pause(1700); if (tok !== token) return;
          mark1(); if (!fast) sfx.stamp(false); S.status('抽選の結果'); await pause(2100); if (tok !== token) return;
        }
        S.telopOff();
      } else if (st.k === 'mylot') {
        const ts = st.ev.teams.map(t => T12[t]), w = st.ev.teams.indexOf(st.ev.win); S.lower(''); S.telopOff(); S.head('第1巡　抽選', `${ts.length}球団競合`); S.capHtml = '<b>第1巡</b>抽選'; S.versus({ player: me, teams: ts }); S.status(gold('交渉権は、抽選で決まる')); S.ctlHtml(''); sfx.push(); await wait(1500); if (tok !== token) return;
        if (!fastOn && !d.hope) { // どこに行きたいか。見せ方だけで、結果は変えない
          const cur = st.ev.teams.find(lv) || (st.ev.teams.includes(d.guess) ? d.guess : ''); S.status(st.ev.teams.some(ng) ? `断ると話した${ands(st.ev.teams.filter(ng))}も、くじを引く。どこに行きたい？` : 'どこに行きたい？'); S.lower(`<div class="sh-guess"><div>${st.ev.teams.map(t => `<button type="button" data-act="guess" data-v="${t}" class="${t === cur ? 'on' : ''}" style="${shCss(t)}">${t}${heart(t)}</button>`).join('')}</div></div>`); S.ctlHtml('<button type="button" data-act="guess" data-v="">選ばないで見る</button>');
          await new Promise(res => { drGuess = v => { drGuess = null; d.hope = v || '-'; save(); res(); }; }); if (tok !== token) return; S.lower(''); S.ctlHtml('');
        }
        S.status('');
        const shown = S.canLot() && await new Promise(res => S.mine({ teams: ts, win: w, player: me, hope: st.ev.teams.indexOf(d.hope), sound: k => { if (k === 'drum') sfx.drum(); else if (k === 'stamp') sfx.stamp(true); else { sfx.fanfare(); } } }, r => res(r !== 'none'))); if (tok !== token) return;
        if (!shown) { S.versus({ player: me, teams: ts }); sfx.drum(); await wait(1700); if (tok !== token) return; S.cur.querySelectorAll('.ds-slab').forEach((x, n) => { if (n !== w) x.classList.add('off'); }); S.telopWin(ts[w], me); sfx.stamp(true); await wait(1900); S.telopOff(); }
        if (tok !== token) return;
      } else if (st.k === 'pick') {
        const e = st.ev, mine = letters.has(e.team), aim = (d.guess === e.team && letters.size > 1) || (mine && !!heart(e.team)), t = tmap[e.team] || {}, dice = Math.random(), slow = mine && slowSet.has(e.team); cur = e.team;
        S.head(`第${e.round}巡　選択希望選手`, `${st.no}／12`);
        if (st.no === 1) { S.telopOff(); S.status(''); track(); S.page(S.title(`第${e.round}巡`, st.rk === 6 ? '支配下の最後の巡' : '選択希望選手')); await pause(700); if (tok !== token) return; }
        track(); S.status(mine ? gold(letters.size - turn.size === 1 && st.rk === 6 ? `${LT}は、これが最後` : lv(e.team) ? '♥ 意中の球団の番です' : ng(e.team) ? '✕ 断ると話した球団の番です' : aim ? 'あなたが予想した球団の番です' : letters.size - turn.size > 1 ? `${LT}　この巡は残り${letters.size - turn.size}球団` : `${LT}　この巡はこれが最後`) : '');
        // ${LT}の番だけ、ときどき演出が入る。入っても呼ばれるとは限らない
        let hype = '';
        if (mine && !fast && i >= resume && (st.isMe || cut.key !== st.rk)) hype = dice < (st.isMe ? 0.5 : t.hot ? 0.24 : 0.11) ? 'push' : dice > (st.isMe ? 0.78 : 0.92) ? 'time' : '';
        const c = await callOne(e, e.round, slow || !!hype, i); await pause(hype ? 700 : slow ? 1150 : PACE.call); if (tok !== token) return;
        if (hype) {
          cut.key = st.rk;
          if (hype === 'push') { sfx.push(); await cutin('push', PHOTO.push, '担当スカウト猛プッシュ！', `${e.team}が${myName}を強く推している`, 2600); }
          else { sfx.whistle(); await cutin('time', PHOTO.time, 'タイム！', `${e.team}のテーブルで、話し合いが続いている`, 2600); }
          if (tok !== token) return; S.status(gold(hype === 'push' ? '猛プッシュは、届くのか…' : 'まもなく、指名が決まる…')); sfx.heart(); await pause(1000); if (tok !== token) return;
        }
        await c.read(); if (tok !== token) return; focus(null);
        if (!e.isMe) c.name(); else { await callMe(e.team, e.round, '', upset ? `調査書なしの${e.team}が、${e.round}位指名！` : `${e.team}が、${myName}を${us ? '強行' : `${e.round}位`}指名！`); await reversal(e.team); if (tok !== token) return; }
        turn.add(e.team); cur = null; track();
        if ((hype || aim) && !e.isMe && !fast) { if (ng(e.team)) S.status(gold(`${e.team}が呼んだのは、別の選手。ひと安心`)); else S.status(red(aim ? `${lv(e.team) ? '意中の' : ''}${e.team}が呼んだのは、別の選手だった` : '呼ばれたのは、別の選手だった')); sfx[ng(e.team) ? 'tick' : 'miss'](); await pause(700); if (tok !== token) return; }
        if (isRival(e)) {
          rivals++; const w = RIVAL[run.position][1];
          if (!fast && i >= resume && cut.rival < 2 && cut.last !== st.rk) {
            cut.rival++; cut.last = st.rk; await pause(1000); if (tok !== token) return; sfx.hit();
            await cutin('rival', PHOTO.rival, 'ライバルが先に指名！', `同じ${w}の${esc(e.name)}が、${e.team}へ`, 2900); if (tok !== token) return;
            S.status(red(`同じ${w}が指名された（${rivals}人目）`)); await pause(500); continue;
          }
          if (!hype && !aim) { S.status(red(`同じ${w}が指名された（${rivals}人目）`)); if (!fast) sfx.tick(); await pause(500); if (tok !== token) return; }
        }
        if (!e.isMe) await pause(slow ? 1700 : PACE.name);
      } else if (st.k === 'seats') {
        gone = new Set(); S.telopOff(); S.head('育成選択会議', '残り12球団'); S.seats(st.order.map(t => TS[t]), '<b>育成</b>選択を終えた球団から、席を立つ');
        S.cur.querySelectorAll('.ds-slab').forEach(x => { if (letters.has(x.dataset.t) || heart(x.dataset.t)) x.insertAdjacentHTML('beforeend', mark(x.dataset.t)); if (d.guess === x.dataset.t && letters.size > 1) x.classList.add('aim'); });
        S.lower(''); S.status(letters.size ? `${LT}は、残っている` : '会場に、12球団が残っている'); await pause(1500);
      } else if (st.k === 'leave') {
        const t = st.teams[0], slab = x => S.cur.querySelector(`[data-t="${x}"]`);
        if (st.slow && !fast) { const el = slab(t); S.cur.querySelectorAll('.now').forEach(x => x.classList.remove('now')); el.classList.add('now'); S.status(gold(`${t}、育成の指名は…`)); if (slowSet.has(t)) { focus(t); sfx.heart(); } await pause(slowSet.has(t) ? 1700 : 1000); if (tok !== token) return; }
        if (!st.isMe) {
          for (const x of st.teams) { const w = slab(x); w.classList.remove('now'); w.classList.add('off'); gone.add(x); S.status(`${x}、選択終了`); S.head('育成選択会議', `残り${12 - gone.size}球団`); if (!fast) sfx.seat(); await pause(st.slow ? 900 : 620); if (tok !== token) return; }
        } else { await pause(300); if (tok !== token) return; focus(null); await callMe(t, 1, '育成1位', upset ? `調査書なしの${t}が、育成1位指名！` : `${t}が、${myName}を育成1位指名！`); await reversal(t); if (tok !== token) return; }
      } else if (st.k === 'named') {
        const label = d.finalRound === 1 ? '1位' : d.finalRound === 1.5 ? '外れ1位' : d.finalRound === 7 ? '育成1位' : `${d.finalRound}位`;
        S.telopOff(); if (!S.cur || !S.cur.classList.contains('mine') || S.callTeam) { const p = S.call(T12[d.team], 1, S.name(me), label); p.classList.add('mine'); } S.cur.querySelector('.ds-club em').textContent = label;
        S.head(d.team, `${label}指名`); S.status(''); S.lower(''); S.room({ img: ng(d.team) ? PHOTO.room.coach : PHOTO.called, cls: 'called', html: `<div class="tm" style="${shCss(d.team)}">${d.team}</div><p class="rk">${label}指名</p><p class="nm">${nameHTML(run.name)}</p><p class="tx">${us ? "メジャー志望を知ったうえでの、強行指名" : lv(d.team) ? `相思相愛！ 意中の${d.team}に、呼ばれた` : ng(d.team) ? `断ると話していた${d.team}に、呼ばれた` : d.hope === d.team ? `希望どおり、${d.team}へ！` : upset ? '調査書のない球団から、大逆転の指名！' : guessHit() ? '予想どおりの球団に、名前が呼ばれた！' : '名前が、呼ばれた！'}</p>` }); if (!ng(d.team)) S.rain(TEAM[d.team][0]);
        if (st.sound !== false && past) sfx.fanfare();
        await next(!us && boundOut(d) ? '返事をする' : '号外を見る'); if (tok !== token) return;
      } else {
        S.telopOff(); S.lower(''); S.head('全球団、選択終了', ''); S.status(''); sfx.miss(); S.room({ img: PHOTO.miss[run.mode], cls: `miss ${run.mode}`, small: 'ドラフト会議、終了', big: us ? '指名は、なかった。<br>これで、海を渡れる' : `${myName}<wbr>の名前は、<br>最後まで呼ばれなかった` });
        await next('結果へ'); if (tok !== token) return;
      }
      // 巡の途中の場面（着信・隣の歓声）。決めておいた番目を過ぎたら挟む
      if (st.k === 'pick' && !st.isMe && extra && ++shown === extra.at && !fast && i >= resume && steps[i + 1] && steps[i + 1].rk === st.rk) {
        const e = st.ev; await pause(200); if (tok !== token) return;
        if (extra.kind === 'phone') { phoned = true; await phoneCall(); } else if (extra.kind === 'cheer' && cut.last !== st.rk) { cheers++; sfx.cheer(); await cutin('cheer', PHOTO.cheer, '隣の控室から、歓声', `呼ばれたのは、${esc(e.name)}`, 2600); }
        if (tok !== token) return;
      }
    }
    finishDraft();
  }
  // 自分で選んだ予想の球団から指名されたか
  const guessHit = () => !!(run.draft && run.draft.guess && run.draft.letters > 1 && !run.draft.noGuess && run.draft.guess === run.draft.team);
  let drNext = null, drSkip = null, drGuess = null;
  function settleDraft() {
    const d = run.draft, r = d.finalRound, q = inquiry(); logStage(); if (r === 1) run.bidTop = Math.max(run.bidTop || 0, d.bidCount); // 断った年の競合も、実績では数える
    if (usOn()) { // メジャー挑戦を表明していた：指名されなければ、そのままアメリカへ。指名されたら、球団との交渉
      if (r !== 8) run.usRaid = true;
      run.result = r === 8 ? { kind: 'usgo', letters: d.letters } : { kind: 'raid', letters: d.letters, team: d.team, finalRound: r, bidCount: d.bidCount, rankLabel: SC.roundLabel(r, d.bidCount), way: ((q.teams.find(t => t.name === d.team) || {}).way) || null, heat: (q.teams.find(t => t.name === d.team) || {}).heat || 88 };
      logNow().out = r === 8 ? 'メジャー挑戦を表明' : `${d.team}が${run.result.rankLabel.replace(/（.*）/, '')}で強行指名`; return;
    }
    if (r === 8) {
      logNow().out = '指名漏れ';
      if (run.stage !== 'dokuritsu') { run.result = { kind: 'miss', letters: d.letters }; run.boost = true; run.revenge = true; run.seedNext = newSeed(); run.plan = null; }
      else if (d.letters >= SC.TUNE.lastStandLetters) run.result = { kind: 'last', letters: d.letters, team: q.sortedTeams[0].name };
      else run.result = { kind: 'ended', letters: d.letters };
    } else if (boundOut(d)) { run.result = { kind: 'refused', letters: d.letters, team: d.team, finalRound: r, rankLabel: SC.roundLabel(r, d.bidCount), wish: run.bound === 'love' ? loves() : null, no: run.bound === 'no' ? bans() : null }; if (run.result.wish) { run.wish = run.result.wish; run.ban = null; } if (run.result.no) { run.ban = run.result.no; run.wish = null; } // 次の会見では、断ったときに決めていた形をはじめに選んでおく
      logNow().out = `${d.team} ${run.result.rankLabel}を断る`; }
    else { turnPro(d.team, r, SC.roundLabel(r, d.bidCount), d.bidCount, q); logNow().out = `${d.team} ${run.result.rankLabel}`; }
  }
  function finishDraft() { settleDraft(); go(run.result.kind === 'pro' ? 'paper' : run.result.kind === 'raid' ? 'raidnews' : 'result'); }
  // 指名漏れの理由：この年の評価と、前の進路からの動き
  function missWhy() {
    const q = inquiry(), n = run.result.letters, gap = q.pro.line - q.pro.v;
    return `<div class="sg-why"><b>呼ばれなかった理由</b><ul><li>調査書は<b>${n}球団</b>。もともとの見込みは「${esc(SC.forecastOf(q).text.replace(/（.*）/, '').replace(/。.*/, ''))}」</li><li>スカウトの評価は${q.pro.v.toFixed(1)}。支配下の目安${q.pro.line.toFixed(1)}${gap > 0 ? `まで、あと${Math.max(0.1, gap).toFixed(1)}` : 'は超えたが、同じ力の現役選手が先に呼ばれた'}</li>${run.stage === 'indie' ? '<li>社会人は、育成では指名されない</li>' : ''}</ul></div>${movedBox(q)}`;
  }
  const takeLastSpot = () => { turnPro(run.result.team, 7, '育成ドラフト最終枠', 0, inquiry()); if (logNow()) logNow().out = `${run.result.team} 育成ドラフト最終枠`; };

  // ---------- 結果まで一気に ----------
  // 道のりの1行：進路・総合・調査書・結果
  const trail = () => (run.log || []).filter(Boolean).map((x, i, a) => `<li class="${i === a.length - 1 && run.career ? 'pro' : ''}"><b>${x.when}${a.length > 1 ? faceHTML(x.st, 'sm') : ''}</b><span>総合 ${Number(x.avg).toFixed(1)}<small>${x.rar}</small></span><span>調査書 ${x.pn ? `${x.n - x.pn}→${x.n}` : x.n}球団</span><i>${x.two ? `投 ${x.two[0].toFixed(1)}・野 ${x.two[1].toFixed(1)}` : `評価 ${Number(x.v).toFixed(1)}`}</i><i>${x.hot ? `1位候補 ${x.hot}球団` : '1位候補なし'}</i><em>${esc(x.out || '')}</em></li>`);
  // 調査書が5球団以上（支配下が有力）ならドラフトへ、少なければ進学。社会人と独立リーグでは必ずドラフトへ。入れ替えはスカウトの評価がいちばん高くなる選び方
  const RUSH_LETTERS = 5, BOUND_FROM = 5; // 縛りを選べるのも、調査書が5球団以上のとき
  async function playRush(tok) {
    const list = $('rushList'); let shown = 0;
    const flushRows = async () => { const rows = trail().filter((_, i) => (run.log.filter(Boolean)[i] || {}).out); while (shown < rows.length) { list.insertAdjacentHTML('beforeend', rows[shown++]); sfx.letter(); await wait(360); if (tok !== token) return false; } return true; };
    if (!await flushRows()) return;
    for (let n = 0; n < 12; n++) {
      let k = run.result && run.result.kind;
      if (k === 'pro' && proWay() && !run.result.wayDone) { autoNego(); k = run.result.kind; }
      if (k === 'pro' || k === 'ended' || k === 'usa') break;
      if (k === 'usgo' || k === 'raid' || k === 'usfail') { if (k !== 'usfail' && autoUsa()) { if (!await flushRows()) return; break; } if (!ROADS[run.stage]) { run.result = { kind: 'ended', letters: run.result.letters || 0 }; break; } stepStage(run.focus, null, twoOn() && run.two.focus); save(); continue; }
      if (k === 'last') takeLastSpot();
      else if (k === 'refused') { if (schoolNext()) stepStage(run.focus, null, twoOn() && run.two.focus); else stepWait(); } // 一気に進めるときは、能力を引き直せるほうへ
      else {
        if (k === 'miss') { if (!await flushRows()) return; stepStage(run.focus0 === 'any' ? 'any' : run.focus, null, twoOn() && run.two.focus); }
        run.rollDone = true; if (twoOn()) run.two.rollDone = true; if (run.rolled && !run.swapSet) fixSwap();
        if (run.two && run.two.state === 'found') chooseWay(Math.min(evSide(run).z, evSide(run.two).z) >= -2.2 ? 'two' : evSide(run).z >= evSide(run.two).z ? run.mode : run.two.mode); // 一気に進めるときは、よほど力が足りないとき以外は、二刀流に挑む
        if (twoOn()) { run.two.rollDone = true; leadTwo(); }
        run.lettersDone = true; logStage();
        if (!run.draft && run.went !== 'draft' && STAGE[run.stage].next && run.stage !== 'indie' && inquiry().count < RUSH_LETTERS) { stepStage(run.focus, null, twoOn() && run.two.focus); save(); if (!await flushRows()) return; continue; }
        if (!run.draft && !run.press) { run.press = wishes().length ? { kind: 'love', teams: wishes(), done: true } : run.ban ? { kind: 'no', teams: run.ban.slice(), done: true } : { kind: twoOn() ? 'two' : 'all', teams: [], done: true }; if (wishes().length || run.ban) { run.bound = wishes().length ? 'love' : 'no'; run.boundSet = true; } logStage(); } // 一気に進めるときの会見は「12球団OK」。意中の球団を待っているときは、待ち続ける
        if (!run.draft) { if (!run.boundSet || run.stage === 'dokuritsu') run.bound = 'any'; await decide(); if (tok !== token) return; }
        settleDraft();
      }
      save(); if (!await flushRows()) return;
    }
    rushCareer(); $('rushNote').textContent = ''; if (run.career) { sfx.fanfare(); } else sfx.miss();
    await wait(700); if (tok === token) go('finish');
  }
  // プロ入り：1年目の成績と引退までの通算を、ここで1回だけ決める（通算の1年目は、画面に出す1年目の成績そのもの）
  function turnPro(team, finalRound, rankLabel, bidCount, q) {
    const pit = run.mode === 'pitcher';
    const nos = finalRound === 7 ? [121, 125, 128, 132] : finalRound <= 1.5 ? (pit ? [11, 17, 18, 19, 21] : [1, 3, 5, 7, 8, 9, 55]) : (pit ? [28, 34, 41, 46, 47, 54] : [25, 31, 38, 44, 51, 61]);
    const kind = run.revenge ? 'grit' : finalRound <= 1 ? 'star' : finalRound === 7 || run.stage === 'hs' ? 'raw' : q.maxPart.val >= 80 ? 'tool' : 'ready';
    run.result = { kind: 'pro', team, finalRound, rankLabel, bidCount, letters: q.count, upset: q.teams.some(t => t.name === team && !t.arrived), love: isLove(team), loveN: loves().length, no: isBan(team), trendTone: q.trendFit.tone, jerseyNo: pick(nos), quote: SC.scoutQuote(kind) };
    if (twoOn()) { // 指名した球団の考え。片方だけで使う球団なら、そちらを本職にしておき、結果の画面のあとで話し合う
      const t = q.teams.find(x => x.name === team) || {}; run.result.way = t.way || 'two'; run.result.low = t.low || 0; run.result.wayDone = run.result.way === 'two'; if (run.result.way !== 'two' && run.result.way !== run.mode) flip();
    }
    const p = playerOf();
    run.career = SC.simulateCareer(p, data);
    run.season = run.career.first;
  }

  // 強行指名を受け入れて入団する。二刀流は、約束してもらえたか、もともとその方針の球団だけ
  function joinRaid() {
    const r = run.result, q0 = inquiry(false), got = (r.raid && r.raid.got) || []; run.promise = got.slice(); if (r.bidCount) run.bidTop = Math.max(run.bidTop || 0, r.finalRound === 1 ? r.bidCount : 0);
    turnPro(r.team, r.finalRound, r.rankLabel, r.bidCount, got.includes('two') ? { ...q0, teams: q0.teams.map(t => ({ ...t, way: 'two' })) } : { ...q0, teams: q0.teams.map(t => (t.name === r.team ? { ...t, way: r.way } : t)) });
    Object.assign(run.result, { raid: true, upset: false, ...(got.includes('cash') ? { cut: 1.5 } : {}) }); run.career = SC.simulateCareer(playerOf(), data); run.season = run.career.first; if (logNow()) logNow().out = `${r.team} ${run.result.rankLabel}`;
  }
  // メジャーの球団と契約する
  function goUsa(d, focus) {
    if (d.way && d.way !== 'two' && d.way !== run.mode) flip();
    const L = logNow(); if (L && (!L.out || L.out === 'メジャー挑戦を表明')) L.out = `${d.team}と直接契約`; else if (L && !/アメリカへ|直接契約/.test(L.out)) L.out += '→アメリカへ';
    run.result = { kind: 'usa', team: d.team, rankLabel: '直接契約', letters: inquiry(false).count, bidCount: 0, bonus: d.bonus, ...(twoOn() ? { way: d.way || 'two', wayDone: true } : {}) }; run.promise = null; if (twoOn() && d.way !== 'two') run.two.state = 'one';
    run.career = USA.start(playerOf(), data, d, focus); run.season = run.career.first; run.careerDone = false; run.yearsShown = 0; run.callSeen = run.ddSeen = false; save();
  }
  const seen = i => { run.yearsShown = i + 1; run.careerDone = false; };
  function wallGo(how) {
    const c = run.career; if (how === 'home') { goHome(c.wall); return; } seen(c.wall.i);
    if (how === 'relief') { const x = sideOf('pitcher'); x.position = '中継ぎ'; } run.career = USA.wall(c, playerOf(), data, how); save();
  }
  // 日本に戻って、秋のドラフトへ。能力は、アメリカで伸びたぶん（伸び悩んだぶん）が入る
  function goHome(w) {
    const c = run.career, m = c.major && c.major.tot.g ? c.major : null, old = run.career.direct, two = c.way === 'two', now = playerOf(), partsOf = x => USA.homeParts(c, { ...now, finalParts: x.parts }, data, two ? x.mode : null), a = partsOf(run), b = two ? partsOf(run.two) : null, age = w.age + 1;
    run.usDone = { career: USA.end(c), result: run.result }; run.past = { seasons: c.seasons, bonus: c.bonus, major: m ? { ...m, back: age } : null, best: USA.best(c), from: old.age, to: w.age, teams: [...new Set(c.seasons.map(x => x.team))] };
    run.parts = a; if (two) run.two.parts = b; run.stage = 'dokuritsu'; run.path.push('dokuritsu'); run.trends.dokuritsu = otherTrend(run.trends.dokuritsu); run.entryAge = age; run.seed = newSeed(); run.penalty = Math.max(0, Math.round((age - 27) * 1.5)); run.revenge = true; run.boost = false;
    run.press = null; run.pressSel = null; run.bound = 'any'; run.boundSet = false; run.draft = null; run.result = null; run.career = run.season = null; run.lettersDone = false; run.hasRoll = false; run.before = run.rolled = null; run.careerDone = false; run.yearsShown = 0; run.went = null; run.us = null; if (two) leadTwo(); save();
  }
  const endUsa = () => { const i = (run.career.cut || run.career.wall).i; run.career = USA.end(run.career); run.yearsShown = i + 1; run.careerDone = false; save(); };
  // 一気に進めるとき：いちばん契約金の高い球団へ。声がかかっていなければ入団テスト。受からなければ false
  function autoUsa() {
    const u = usScouts(); if (!u.clubs.length) { const d = USA.test(usCtx(), u.test); if (!d) { u.failed = run.path.length; return false; } u.clubs = [d]; u.passed = true; }
    goUsa(u.clubs[u.sel || 0], u.focus || run.focus); return true;
  }

  // メジャーの話への返事。一気に進めるときは、いちばん長い契約で挑戦する
  function answer(deal) { const o = run.career.offer; run.yearsShown = o.i + 1; run.career = o.kind === 'usfa' ? USA.sign(run.career, playerOf(), data, deal || o.deals[0]) : SC.answerMajor(run.career, playerOf(), data, deal); run.deal = undefined; }
  // 国内FA の返事。deal：{ team, own, pay, years }。null なら宣言せずに残る
  function answerFa(deal) { const f = run.career.fa; run.yearsShown = f.i + 1; run.career = SC.answerFa(run.career, playerOf(), data, deal); run.faSel = run.faAsk = undefined; }
  // 一気に進めるとき：片方だけの球団とは、いちばん響く話を選んで話し合う
  function autoNego() { const c = negoCtx(); run.result.nego = SC.nego.run(SC.nego.open(c), c); negoEnd(); }
  // 分かれ道は、球団にすすめられたほう。メジャーは、二刀流で使う球団があればそこへ
  function rushCareer() {
    if (!run.career) return;
    for (let n = 0; n < 12 && (run.career.fork || run.career.last || run.career.offer || run.career.fa || run.career.wall || run.career.cut); n++) { const s = stopOf({ ...run.career, seasons: [], call: null }); if (s.k === 'wall') { wallGo((run.career.how || []).includes('move') ? 'form' : 'move'); continue; } if (s.k === 'cut') { endUsa(); continue; } if (s.k === 'last') { run.career = SC.answerLast(run.career, playerOf(), data, 'burn'); continue; } if (s.k === 'fa') answerFa(SC.fa.auto(run.career.fa)); else if (s.k === 'fork') run.career = SC.answerFork(run.career, playerOf(), data, bestFork(run.career.fork)); else rushMajor(); }
    save();
  }
  function rushMajor() { const o = run.career && run.career.offer; if (o) { answer(o.deals.slice().sort((a, b) => (b.way === 'two') - (a.way === 'two') || b.years - a.years || b.pay - a.pay)[0]); save(); } }
  // プロの歩みで、もう画面に出した年の数（メジャーの話に返事をしたあとは、その続きから流す）
  const shownYears = () => { const s = stopOf(run.career); return s ? Math.min(run.yearsShown || 0, s.i + 1) : run.yearsShown || 0; };

  // ---------- 11. 通算の見せ方 ----------
  const f3 = v => v.toFixed(3).replace(/^0/, '');
  function careerMetrics(c) {
    const t = c.tot, era = t.ip > 0 ? (t.er * 9 / t.ip) : 0;
    if (c.way) return [{ label: '勝敗', value: `${t.w}勝${t.l}敗`, hi: t.w >= 100 }, { label: '防御率', value: t.ip ? era.toFixed(2) : '—', hi: t.ip > 0 && era <= 2.6 }, pitchRole() === '抑え' ? { label: 'セーブ', value: t.sv, hi: t.sv >= 250 } : pitchRole() === '中継ぎ' ? { label: 'ホールド', value: t.hld, hi: t.hld >= 250 } : { label: '奪三振', value: t.so.toLocaleString(), hi: t.so >= 1000 },
      { label: '安打', value: t.h.toLocaleString(), hi: t.h >= 1000 }, { label: '本塁打', value: t.hr, hi: t.hr >= 100 }, { label: '打率', value: t.ab ? f3(t.h / t.ab) : '—', hi: t.h / Math.max(1, t.ab) >= 0.285 }];
    return run.mode === 'batter' ? [
      { label: '安打', value: t.h.toLocaleString(), hi: t.h >= 2000 }, { label: '本塁打', value: t.hr, hi: t.hr >= 400 }, { label: '打点', value: t.rbi.toLocaleString(), hi: t.rbi >= 1000 },
      { label: '打率', value: t.ab ? f3(t.h / t.ab) : '—', hi: t.h / Math.max(1, t.ab) >= 0.285 }, { label: '盗塁', value: t.sb, hi: t.sb >= 300 }, { label: 'タイトル', value: `${c.titles}回`, hi: c.titles >= 3 }
    ] : [
      { label: '勝敗', value: `${t.w}勝${t.l}敗`, hi: t.w >= 200 }, { label: '防御率', value: t.ip ? era.toFixed(2) : '—', hi: t.ip > 0 && era <= 2.6 }, run.position === '抑え' ? { label: 'セーブ', value: t.sv, hi: t.sv >= 250 } : run.position === '中継ぎ' ? { label: 'ホールド', value: t.hld, hi: t.hld >= 250 } : { label: '投球回', value: `${Math.round(t.ip).toLocaleString()}回`, hi: t.ip >= 2000 },
      { label: '登板', value: t.g.toLocaleString(), hi: t.g >= 700 }, { label: '奪三振', value: t.so.toLocaleString(), hi: t.so >= 2000 }, { label: 'タイトル', value: `${c.titles}回`, hi: c.titles >= 3 }
    ];
  }
  // 一軍に出た最初の年。1年目から出ていれば1年目の成績、二軍から始まったときは何年目に出たか
  const debutText = (c, s) => { if (c.direct) return roadText(c); if (!s.none) return `1年目は${s.summary}`; const i = c.seasons.findIndex(x => x.play); return i < 0 ? '一軍出場はかなわなかった' : `${i + 1}年目に一軍初出場`; };
  // 引退したときに残った記録（日本記録・金字塔・伝説級）。保存した候補生でも数え直す
  const feats = c => SC.feats(c.way ? 'two' : run.mode, c);
  const markSay = m => (m.two ? `${m.text}${/回$/.test(m.text) ? '' : 'を'}達成` : `${m.text}を残した`);
  const allYears = c => (c.past || []).concat(c.seasons), usGames = c => !!(c.major && c.major.tot.g);
  // 引退を選ぶ画面で見せる、その年までの通算と、もう少しで届く記録（今年と同じ働きなら、2年かからずに届くもの）
  const upTo = (c, i, k) => (c.past || []).concat(c.seasons.slice(0, i + 1)).reduce((n, x) => n + (x[k] || 0), 0);
  function lineUpTo(c, i) { const t = {}; ['h', 'hr', 'w', 'l', 'sv', 'hld', 'so'].forEach(k => { t[k] = upTo(c, i, k); }); return SC.part.lineTotal(c.way ? 'two' : run.mode, c.way ? pitchRole() : run.position, t); }
  const ROUND_NO = { batter: [['h', [1000, 1500, 2000, 2500, 3000], '安打'], ['hr', [100, 200, 300, 400, 500], '本塁打'], ['sb', [300], '盗塁']], pitcher: [['w', [50, 100, 150, 200, 250], '勝'], ['sv', [100, 200, 250, 300, 350], 'セーブ'], ['hld', [100, 200, 250, 300, 350], 'ホールド'], ['so', [1000, 1500, 2000, 3000], '奪三振']] };
  function nearMark(c, i) {
    const s = c.seasons[i], us = allYears(c).slice(0, (c.past || []).length + i + 1).some(x => x.us), L = c.way ? ['pitcher', 'batter'] : [run.mode], near = l => l.map(x => ({ ...x, left: x.v - upTo(c, i, x.k) })).filter(x => x.left > 0 && x.left <= (s[x.k] || 0) * 1.8).sort((a, b) => a.left / s[a.k] - b.left / s[b.k])[0];
    return (us ? null : near(L.flatMap(m => SC.JAPAN[m].map(([k, n, unit]) => ({ k, v: n, unit, text: `日本記録の${n}${unit}` }))))) || near(L.flatMap(m => ROUND_NO[m].flatMap(([k, l, unit]) => l.map(v => ({ k, v, unit, text: `${us ? '日米' : ''}通算${v}${unit}` }))))) || null;
  }
  const lastSay = c => (c.ended === 'leave' ? `${c.retireAge}歳、余力を残して引退` : `${c.retireAge}歳、燃え尽きるまで戦って引退`);
  const roadText = c => { const n = c.seasons.findIndex(x => x.debut), up = USA.best(c); return n >= 0 ? `${LVN(fromOf(c))}から${n + 1}年目に、メジャー初昇格` : `${LVN(fromOf(c))}から始めて、いちばん上は${LVN(up)}`; };
  function careerHeadline(c) {
    if (c.direct && !usGames(c) && fromOf(c) && USA.best(c) <= fromOf(c)) return `${LVN(fromOf(c))}の壁は、高かった`;
    if (c.direct && !usGames(c)) return ['ルーキーリーグの壁は、高かった', '1Aで、プロの厳しさを知った', 'ハイAまで、這い上がった', '2Aまで、這い上がった', 'メジャーまで、あと一歩だった'][Math.min(4, USA.best(c))];
    if (!c.tot.g) return '一軍の舞台には、最後まで立てなかった';
    const f = feats(c), jp = f.japan[0], yr = f.year[0], mark = f.marks[0];
    if (jp) return jp.tie ? `日本タイ記録！ ${jp.text}で、${jp.old}に並んだ` : `日本新記録！ ${jp.text}で、${jp.old}を抜いた`;
    if (yr) return yr.tie ? `日本タイ記録！ ${yr.age}歳の年の${yr.text}` : `日本新記録！ ${yr.age}歳の年の${yr.text}で、${yr.old}を抜いた`;
    if (c.isLegend) return `伝説級！ ${mark ? markSay(mark) : '球史に名を刻む'}`;
    if (mark) return `金字塔！ ${markSay(mark)}`;
    if (c.major && c.major.titles.length) return `海の向こうでも頂点に立った（${c.major.titles[0]}）`;
    if (c.major && c.major.ws) return 'メジャーで世界一を味わった';
    if (c.direct) return c.major.years >= 5 ? `${fromOf(c) ? LVN(fromOf(c)) : 'いちばん下'}から這い上がり、メジャーで${c.major.years}年` : `${fromOf(c) ? LVN(fromOf(c)) : 'いちばん下'}から這い上がり、メジャーの舞台に立った`;
    if (c.major && c.major.tot.g) return c.major.years >= 5 ? `メジャーで${c.major.years}年戦い抜いた` : 'メジャーの壁に挑み、その経験を持ち帰った';
    if (c.titles >= 3 || c.totalManYen >= 200000) return '球界を代表するスターになった';
    if (c.yearsCount >= 12 && c.best.summary) return '長く一軍で戦い抜いた';
    return `${c.yearsCount}年のプロ野球人生を駆け抜けた`;
  }
  // ---------- 年ごとの成績の表 ----------
  // 数字は、1年ごとの計算（js/scout-core.js の playYear）で出たもの。前の版で育てた候補生には二塁打などの数字がないので「—」にする
  let rec = { side: '', kind: 'main' };
  const recSides = () => { const c = run.career, L = [['pitcher', '投手'], ['batter', '野手']]; return c.way ? L.filter(([k]) => (k === 'pitcher' ? c.tot.ip : c.tot.ab)) : L.filter(([k]) => k === run.mode); };
  const per = (a, b, d) => (b ? (d === 3 ? f3(a / b) : (a / b).toFixed(d)) : '—'), num = v => (v === undefined || Number.isNaN(v) ? '—' : v.toLocaleString());
  const OBP = x => (x.ab + x.bb ? (x.h + x.bb) / (x.ab + x.bb) : 0), SLG = x => (x.ab ? (x.h + x.d2 + 2 * x.d3 + 3 * x.hr) / x.ab : 0);
  // [見出し, 値, 赤くする向き（1：大きいほど良い、-1：小さいほど良い、0：赤くしない）, 並べる値, 割合か]
  const REC = {
    batter: [
      [['試合', x => num(x.gb === undefined ? x.g : x.gb), 0], ['打率', x => per(x.h, x.ab, 3), 1, x => x.h / x.ab, true], ['安打', x => num(x.h), 1, x => x.h], ['本塁打', x => num(x.hr), 1, x => x.hr], ['打点', x => num(x.rbi), 1, x => x.rbi], ['盗塁', x => num(x.sb), 1, x => x.sb], ['OPS', x => (x.d2 === undefined || !x.ab ? '—' : (OBP(x) + SLG(x)).toFixed(3).replace(/^0/, '')), 1, x => OBP(x) + SLG(x), true]],
      [['打席', x => num(x.ab + x.bb), 0], ['二塁打', x => num(x.d2), 1, x => x.d2], ['三塁打', x => num(x.d3), 1, x => x.d3], ['得点', x => num(x.run), 1, x => x.run], ['四球', x => num(x.bb), 1, x => x.bb], ['三振', x => num(x.ks), 0], ['出塁率', x => (x.ab ? f3(OBP(x)) : '—'), 1, OBP, true], ['長打率', x => (x.d2 === undefined || !x.ab ? '—' : f3(SLG(x))), 1, SLG, true]]
    ],
    pitcher: [
      [['登板', x => num(x.gp === undefined ? x.g : x.gp), 0], ['勝', x => num(x.w), 1, x => x.w], ['敗', x => num(x.l), 0], null, ['防御率', x => per(x.er * 9, x.ip, 2), -1, x => x.er * 9 / x.ip, true], ['投球回', x => num(Math.round(x.ip)), 1, x => x.ip], ['奪三振', x => num(x.so), 1, x => x.so]],
      [['勝率', x => per(x.w, x.w + x.l, 3), 0], ['被安打', x => num(x.ph), 0], ['被本塁打', x => num(x.phr), 0], ['与四球', x => num(x.pbb), 0], ['WHIP', x => (x.ph === undefined ? '—' : per(x.ph + x.pbb, x.ip, 2)), -1, x => (x.ph + x.pbb) / x.ip, true], ['奪三振率', x => per(x.so * 9, x.ip, 2), 1, x => x.so * 9 / x.ip, true]]
    ]
  };
  const PEN_COL = { 抑え: ['セーブ', x => num(x.sv), 1, x => x.sv], 中継ぎ: ['ホールド', x => num(x.hld), 1, x => x.hld] };
  function recTable(c, side, more) {
    const has = x => (side === 'pitcher' ? x.ip > 0 : x.ab > 0), cols = REC[side][more ? 1 : 0].map(k => k || PEN_COL[side === run.mode && !c.way ? run.position : pitchRole()]).filter(Boolean);
    // その選手のいちばん良かった年を赤くする。割合の数字（打率・防御率など）は、6割以上の試合に出た年だけで比べる
    const best = cols.map(([, , dir, v, rate]) => { if (!dir) return null; const L = allYears(c).filter(x => has(x) && (!rate || x.play >= 0.6)).map(v).filter(n => Number.isFinite(n) && (rate || n > 0)); return L.length > 1 ? (dir > 0 ? Math.max(...L) : Math.min(...L)) : null; });
    const old = allYears(c).some(x => has(x) && (side === 'pitcher' ? x.ph : x.d2) === undefined), sum = L => { const t = {}; ['h', 'hr', 'rbi', 'sb', 'ab', 'bb', 'w', 'l', 'sv', 'hld', 'so', 'ip', 'er', 'd2', 'd3', 'run', 'ks', 'ph', 'pbb', 'phr'].forEach(k => { t[k] = L.reduce((a, x) => a + x[k], 0); }); if (old) ['d2', 'd3', 'run', 'ks', 'ph', 'pbb', 'phr'].forEach(k => { t[k] = undefined; }); t.g = L.reduce((a, x) => a + ((side === 'pitcher' ? x.gp : x.gb) === undefined ? x.g : side === 'pitcher' ? x.gp : x.gb), 0); return t; };
    const row = x => (has(x) ? cols.map(([, f, , v, rate], i) => `<td${best[i] !== null && (!rate || x.play >= 0.6) && v(x) === best[i] ? ' class="hi"' : ''}>${f(x)}</td>`).join('') : x.mi !== undefined ? `<td class="none" colspan="${cols.length}">${USA.SHORT[x.mi]}${x.ml ? `　${esc(x.ml.split('／')[c.way && side === 'batter' ? 1 : 0] || x.ml)}` : ''}</td>` : `<td class="none" colspan="${cols.length}">${x.play ? (side === 'pitcher' ? '一軍の登板なし' : '一軍の出場なし') : x.us ? 'マイナー' : '二軍'}</td>`);
    const us = allYears(c).filter(x => x.us && has(x)), jp = allYears(c).filter(x => !x.us && has(x)), foot = (us.length && jp.length ? [['日本', jp], ['米', us], ['合計', jp.concat(us)]] : [['通算', jp.concat(us)]]).map(([n, L]) => `<tr><th scope="row">${n}</th>${cols.map(([, f]) => `<td>${f(sum(L))}</td>`).join('')}</tr>`).join('');
    return `<div class="sg-tbl" tabindex="0" role="region" aria-label="年ごとの成績の表"><table class="n${cols.length}"><thead><tr><th scope="col">歳</th>${cols.map(([n]) => `<th scope="col">${n.length > 2 && !/^[A-Z]/.test(n) ? `${n.slice(0, -1)}<wbr>${n.slice(-1)}` : n}</th>`).join('')}</tr></thead><tbody>${allYears(c).map(x => `<tr class="${x.us ? 'us' : ''}"><th scope="row">${x.age}</th>${row(x)}</tr>`).join('')}</tbody><tfoot>${foot}</tfoot></table></div>
          <p class="sg-recnote">赤い数字は自己最高${us.length ? '。左が緑の年はメジャー' : ''}${more ? (side === 'pitcher' ? '。WHIPは1回あたりに出した走者（安打＋四球）、奪三振率は9回あたり' : '。出塁率は（安打＋四球）÷打席') : side === 'batter' ? '。OPSは出塁率＋長打率' : ''}</p>`;
  }
  // 年俸と、その年のできごと（タイトル・移籍・初出場）
  const recPay = c => { const hi = Math.max(...allYears(c).map(x => x.salary)), tag = (c.past || []).map(x => ({ html: `<em>${x.debut ? 'メジャー初昇格' : x.us ? 'メジャー' : `${LVN(x.mi)}`}</em>` })).concat(yearRows()).map(x => (x.html.match(/<em>(.*?)<\/em>/) || [])[1] || ''); return `<div class="sg-tbl"><table class="pay"><thead><tr><th scope="col">歳</th><th scope="col">年俸</th><th scope="col">できごと</th></tr></thead><tbody>${allYears(c).map((x, i) => `<tr class="${x.us ? 'us' : ''}"><th scope="row">${x.age}</th><td${x.salary === hi ? ' class="hi"' : ''}>${SC.yen(x.salary)}</td><td class="tag">${tag[i]}</td></tr>`).join('')}</tbody></table></div>
          <p class="sg-recnote">赤い年俸は、いちばん高かった年。${c.titles ? `タイトルは合わせて${c.titles}回` : 'タイトルは、とれなかった'}</p>`; };
  const HIGH_WHY = () => (twoPro() ? '一軍で6割以上の試合に出た年のうち、投手として防いだ失点と、打者として生んだ点の合計が、いちばん大きかった年' : run.mode === 'batter' ? '一軍で6割以上の試合に出た年のうち、打率・長打・打席数から見て、いちばん多く点を生んだ年' : run.position === '先発' ? '一軍で6割以上投げた年のうち、防御率と投球回から見て、いちばん多く失点を防いだ年' : '一軍で6割以上投げた年のうち、防御率・投球回・セーブとホールドから見て、いちばん働いた年');
  const careerNext = () => { const s = stopOf(run.career); return s ? { dd: () => btn('toFeat', '二刀流の号外が出た！'), fork: () => btn('toFork', '球団から、話がある'), last: () => btn('toLast', '引退を考える年になった'), major: () => (run.career.offer.kind === 'usfa' ? btn('toDeals', 'メジャーで6年。FAになった', `${run.career.offer.deals.length}球団からオファー`) : btn('toMajor', 'メジャーからオファーが届いた')), fa: () => btn('toFa', '国内FAの権利を手にした'), call: () => btn('toCall', 'メジャーから、呼ばれた！'), wall: () => btn('toWall', '正念場を迎えた'), cut: () => btn('toCut', '契約が切れた') }[s.k]() : btn(feats(run.career).any ? 'toLegend' : 'toFinish', feats(run.career).any ? '引退の一面を見る' : 'まとめ・保存・シェアへ') + backLink(); };
  // 1年1行。一軍初出場・タイトル・キャリアハイの年は赤い字で、少し止める
  // 1年1行の下に添える、もう少しの数字。野手は盗塁とOPS、投手は投球回と奪三振（二刀流は2行あるので、表のほうで見る）
  const yearMore = x => (run.career.way ? '' : run.mode === 'batter' ? `<small>${x.sb}盗塁${x.d2 === undefined || !x.ab ? '' : ` OPS${(OBP(x) + SLG(x)).toFixed(3).replace(/^0/, '')}`}</small>` : `<small>${Math.round(x.ip)}回 ${x.so}奪三振</small>`);
  // 直接アメリカに渡った選手の1年。lv：その年の終わりにいた段（階段の絵に使う）
  function usRows(c) {
    const done = !stopOf(c);
    return c.seasons.map((x, i) => {
      const p = c.seasons[i - 1], won = x.won || [], best = done && c.best.summary && c.best.age === x.age, tag = [i === 0 ? `${x.team}と契約（契約金${SC.yen(c.bonus)}）` : '', x.moved ? `${x.team}へ移る` : '', x.up && x.mi !== undefined ? `${LVN(x.mi)}に昇格` : '', x.debut ? 'メジャー初昇格！' : '', !x.debut && x.us && p && p.debut ? 'メジャーに定着を目指す' : '', !x.debut && p && p.team !== x.team && !x.moved ? `${x.team}へ移籍${x.sign ? `（${dealText(x.sign)}）` : ''}` : x.sign ? `${x.team}と再契約（${dealText(x.sign)}）` : '', x.hurt ? 'けがで離脱' : '', x.down ? '3Aに降格' : '', ...won, x.ws ? '世界一' : '', SC.isDD(x) ? '二桁勝利・二桁本塁打' : ''].filter(Boolean).join('・') || (best ? 'キャリアハイ' : ''), big = !!(i === 0 || x.debut || x.sign || x.ws || won.length || best || x.moved || SC.isDD(x));
      const lines = [x.mi !== undefined && x.ml ? `<i class="lv">${USA.SHORT[x.mi]}</i>${esc(x.ml).replace('／', '<br>')}` : '', x.line ? `${x.debut ? '<i class="lv big">メジャー</i>' : ''}${esc(x.line).replace('／', '<br>')}${yearMore(x)}` : ''].filter(Boolean).join('<br>');
      return { big, lv: x.us ? 5 : x.mi, html: `<li class="${big ? 'big' : ''} ${x.us ? 'us' : 'mi'}"><b>${x.age}歳</b><span>${tag ? `<em>${esc(tag)}</em>` : ''}${lines}</span></li>` };
    });
  }
  function yearRows() {
    const c = run.career, first = c.seasons.findIndex(x => x.play);
    if (c.direct) return usRows(c);
    return c.seasons.map((x, i) => {
      const won = x.won || [], best = c.best.summary && c.best.age === x.age, dd = SC.isDD(x), turn = c.turned && c.turned.i + 1 === i && !c.turned.us, big = i === first || won.length > 0 || best || !!x.sign || !!x.ws || !!x.back || !!x.fa || (c.got || []).includes(i) || dd || turn, tag = [turn ? `この年から${MODE_NAME[c.turned.way]}に専念` : '', dd ? '二桁勝利・二桁本塁打' : '', x.us === 1 ? `メジャー1年目・${x.team}（${dealText(x.sign || c.major.deal)}）` : x.us && c.seasons[i - 1].team !== x.team ? `${x.team}へ移籍${x.sign ? `（${dealText(x.sign)}）` : ''}` : x.sign ? `${x.team}と再契約（${dealText(x.sign)}）` : x.back ? `日本に復帰（${x.club || run.result.team}）` : '', x.fa ? (x.fa.own ? `FA宣言して${x.fa.team}に残留（${faText(x.fa)}）` : `FAで${x.fa.team}へ移籍（${faText(x.fa)}）`) : '', ...won, x.ws ? '世界一' : '', (c.got || []).includes(i) ? '国内FA権を取得' : ''].filter(Boolean).join('・') || (i === first ? (i ? '一軍初出場' : '1年目から一軍') : best ? 'キャリアハイ' : '');
      return { big, html: `<li class="${big ? 'big' : ''} ${x.us ? 'us' : ''} ${x.play ? '' : 'farm'}"><b>${x.age}歳</b><span>${tag ? `<em>${esc(tag)}</em>` : ''}${x.play ? esc(x.line || '').replace('／', '<br>') + yearMore(x) : x.us ? 'マイナーで再調整' : first >= 0 && i > first ? '二軍で調整' : '二軍で鍛える'}</span></li>` };
    });
  }
  // 階段の絵を、その年の段まで動かす
  function climb(lv) { const L = lv === undefined ? null : document.querySelector('#app .sg-ladder'); if (!L) return; [...L.children].forEach((e, i) => { e.classList.toggle('now', i === lv); if (i <= lv) e.classList.add('on'); }); }
  async function playCareer(tok) {
    if (run.careerDone) { unlock(); return; }
    const box = $('years'), o = stopOf(run.career), from = shownYears(); box.scrollTop = box.scrollHeight; await wait(400);
    for (const x of yearRows().slice(from, o ? o.i + 1 : undefined)) { if (tok !== token) return; box.insertAdjacentHTML('beforeend', x.html); climb(x.lv); box.scrollTop = box.scrollHeight; if (x.big) sfx.stamp(true); else sfx.tick(); await wait(x.big ? 820 : 260); }
    if (tok !== token) return; await wait(300); if (tok !== token) return;
    if (o) { run.yearsShown = o.i + 1; save(); foot('careerFoot', careerNext()); sfx.fanfare(); return; }
    unlock(); run.careerDone = true; save(); $('careerSum').hidden = false; foot('careerFoot', careerNext()); $('careerSum').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    if (feats(run.career).any) { sfx.fanfare(); } else sfx.stamp(true);
  }
  // メジャーでの成績の決まり方。日本からメジャーに移った選手の、前と後の変化から計算している（数字は js/scout-core.js の TO_MLB）
  const usWhy = () => (twoPro() && run.career.way === 'two' ? '日本からメジャーに移った選手は、平均で打率が約14%、本塁打が約46%下がり、先発の防御率は約1.2上がりました。' : (run.career && run.career.way ? run.career.way : run.mode) === 'batter' ? '日本からメジャーに移った野手16人は、平均で打率が約14%、本塁打が約46%下がりました。' : run.position === '先発' ? '日本からメジャーに移った先発14人は、平均で防御率が約1.2上がりました。' : '日本からメジャーに移った救援5人は、平均で防御率が約1.3上がりました。') + 'メジャーでの成績は、この変わり方から計算します。どれだけ変わるかは、人によって違います。';
  // 契約の書き方：「7年総額295億円」。1年契約は「1年12億円」
  const oku = man => { const v = man / 10000; return `${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}億円`; }, dealText = d => (d.years > 1 ? `${d.years}年総額${oku(d.pay * d.years)}` : `1年${oku(d.pay)}`);
  // ---------- 国内FA の言葉 ----------
    // 契約の書き方はメジャーと同じ：「4年総額3.2億円」。1年契約は「1年8,000万円」
  const faShort = v => (v >= 10000 ? `${(v / 10000).toFixed(1).replace(/\.0$/, '')}億円` : SC.yen(v)), faText = d => `${d.years > 1 ? `${d.years}年総額` : '1年'}${faShort(d.pay * d.years)}`;
  const usTeams = c => c.seasons.map(x => x.team).filter((t, i, a) => i === 0 || a[i - 1] !== t);
  const clubsOf = c => (c.direct ? usTeams(c) : c.seasons).filter(x => c.direct || !x.us).map(x => (c.direct ? { club: x } : x)).map(x => x.club || run.result.team).filter((t, i, a) => i === 0 || a[i - 1] !== t); // 日本で所属した球団（順番どおり）
  // [一覧のひと言, 最初の言葉]
  const FA_PITCH = { long: ['長い契約を考えている', '腰を据えて、長くうちで働いてほしい'], high: ['年俸で評価したい', '評価は、年俸で示します'], core: ['中心選手として迎えたい', 'きみを中心に、チームをつくりたい'], own: ['残ってほしい', 'ずっと、うちの選手でいてほしい'] };
  const FA_SAY = { ok: '分かりました。その条件で、お願いします', mid: 'そこまでは出せません。でも、ここまでなら', keep: 'この条件が、いま出せる精いっぱいです', hard: 'その条件では、話になりません', match: 'よその球団に、負けるつもりはありません', out: '今回は、ご縁がなかったということで' };
  const faSay = x => (x.st ? (x.st === 'mid' && x.n >= SC.fa.FA.rounds ? 'これが、最後の提示です' : x.st === 'ok' && x.love ? 'きみが名前を呼んでくれた日を、忘れたことはない' : FA_SAY[x.st]) : x.love ? '会見で名前を呼んでくれた日から、待っていました' : x.home ? '帰ってきてほしいと、ずっと話していました' : x.ex ? 'くじで外した日から、ずっと見ていました' : FA_PITCH[x.own ? 'own' : x.type][1]);
  // 交渉の材料にできる、いちばん高い年俸を出しているほかの球団（1球団に1回だけ）
  const faRival = () => { const f = run.career.fa, x = f.clubs[run.faSel]; return x.told ? null : f.clubs.filter(y => y !== x && !y.own && y.st !== 'out' && y.pay > x.pay).sort((a, b) => b.pay - a.pay)[0] || null; };
  // 日本とメジャーの成績の比べ（まとめに出す）
  function usCompare(c) {
    if (c.direct || c.past) return '';
    const jp = c.seasons.slice(0, c.seasons.findIndex(x => x.us)).filter(x => x.play).slice(-3), us = c.seasons.filter(x => x.us && x.play), s = (a, k) => a.reduce((n, x) => n + x[k], 0); if (!jp.length || !us.length) return '';
    if (c.way) { const era = a => (s(a, 'er') * 9 / Math.max(1, s(a, 'ip'))).toFixed(2), avg = a => f3(s(a, 'h') / Math.max(1, s(a, 'ab'))); return [s(us, 'ip') ? `防御率 ${s(jp, 'ip') ? era(jp) : '―'} → ${era(us)}` : '', s(us, 'ab') ? `打率 ${s(jp, 'ab') ? avg(jp) : '―'} → ${avg(us)}` : ''].filter(Boolean).join('、'); }
    if (run.mode === 'batter') { const f = a => [f3(s(a, 'h') / Math.max(1, s(a, 'ab'))), Math.round(s(a, 'hr') * 600 / Math.max(1, s(a, 'ab') + s(a, 'bb')))], [p, q] = [f(jp), f(us)]; return `打率 ${p[0]} → ${q[0]}、本塁打 ${p[1]} → ${q[1]}本（600打席あたり）`; }
    const f = a => (s(a, 'er') * 9 / Math.max(1, s(a, 'ip'))).toFixed(2); return `防御率 ${f(jp)} → ${f(us)}`;
  }
  const usRow = (m, c) => (c && c.direct ? '' : c && c.past ? `<div><dt>アメリカ</dt><dd>${m && m.tot.g ? `メジャーで${m.years}年・${m.line}` : `マイナーで${c.past.length}年（最高は${LVN(run.past.best)}）`}</dd></div>` : m && m.tot.g ? `<div><dt>メジャー</dt><dd>${m.teams[0]}${m.teams.length > 1 ? 'など' : ''}で${m.years}年・${m.line}</dd></div>` : '');
  const both = c => (usGames(c) ? (c.direct ? 'メジャー' : '日米') : '');
  const penCount = t => (pitchRole() === '抑え' ? `${t.sv}セーブ・` : pitchRole() === '中継ぎ' ? `${t.hld}ホールド・` : '');
  const careerLine = c => { const t = c.tot; if (c.direct && !usGames(c)) return `マイナーで${c.seasons.length}年。最高は${LVN(USA.best(c))}`; return c.way ? `${both(c)}通算${t.w}勝${t.l}敗・${penCount(t)}${t.so.toLocaleString()}奪三振と、${t.h.toLocaleString()}安打・${t.hr}本塁打` : run.mode === 'batter' ? `${both(c)}通算${t.h.toLocaleString()}安打・${t.hr}本塁打・${t.rbi.toLocaleString()}打点` : `${both(c)}通算${t.w}勝${t.l}敗・${run.position === '抑え' ? `${t.sv}セーブ・` : run.position === '中継ぎ' ? `${t.hld}ホールド・` : ''}${t.so.toLocaleString()}奪三振`; };

  // ---------- スクラップ帳（この端末だけに置く） ----------
  const SCRAP_KEY = K('scrapbook_v1');
  const NPB12 = ['巨人', '阪神', 'DeNA', '広島', 'ヤクルト', '中日', 'ソフトバンク', '日本ハム', 'ロッテ', '楽天', 'オリックス', '西武'];
  const BD = window.ScoutBadges, BADGES = BD.LIST; // 実績の一覧と条件
  function loadScrap() {
    const r = store.get(SCRAP_KEY) || {}, o = x => (x && typeof x === 'object' ? x : {});
    return { teams1st: o(r.teams1st), badges: o(r.badges), routes: o(r.routes), pos1st: o(r.pos1st), n: Number.isFinite(r.n) ? r.n : loadRecent().filter(x => x.res !== 'プロ入りならず').length }; // n：プロ入りした人数。数え始める前のぶんは「最近の候補生」から
  }
  // この候補生があてはまる実績の id
  function badgesOf(sb) {
    const r = run.result, c = r.kind === 'pro' || r.kind === 'usa' ? run.career : null;
    return BD.check({ r, run, bid: Math.max(run.bidTop || 0, c ? r.bidCount : 0), guess: guessHit(), wish: wishes().includes(r.team), c, first: c ? run.season.titles : [], feats: c ? feats(c) : null, sb });
  }
  function unlock() {
    const sb = loadScrap(), r = run.result, got = [], pro = r.kind === 'pro';
    if (pro && !run.tallied) { // 1人につき1回だけ数える
      run.tallied = true; sb.n++; sb.routes[run.stage] = true;
      if (r.finalRound <= 1.5) (twoPro() ? [run.position, run.two.position] : [run.position]).forEach(k => { sb.pos1st[k] = true; });
    }
    if (pro && r.finalRound <= 1.5 && NPB12.includes(r.team) && !sb.teams1st[r.team]) { sb.teams1st[r.team] = run.name; got.push(`${r.team}のドラフト1位`); }
    const ids = BD.rare([...badgesOf(sb)].filter(id => !sb.badges[id])); ids.forEach(b => { sb.badges[b.id] = true; });
    if (ids.length) run.got = (run.got || []).concat(ids.map(b => b.id));
    store.set(SCRAP_KEY, sb); save();
    const say = ids.map(b => `「${b.title}」`).concat(got); if (say.length) toast(`スクラップ帳に追加：${say.slice(0, 2).join('、')}${say.length > 2 ? `ほか${say.length - 2}つ` : ''}`, 3600);
  }
  // まとめに出す「はじめて取った実績」。出にくい順に6つまで
  const GOT_MAX = 6;
  function gotHTML() {
    const l = BD.rare(run.got || []); if (!l.length) return '';
    return `<div class="sg-got"><p>はじめて取った実績<small>${l.length}つ</small></p><div>${l.slice(0, GOT_MAX).map(b => `<span class="${b.one >= RARE ? 'rare' : ''}">${b.title}</span>`).join('')}${l.length > GOT_MAX ? `<i>ほか${l.length - GOT_MAX}つ</i>` : ''}</div></div>`;
  }
  const RARE = 100; // 100人に1人より出にくい実績は、金色の印にする
  let badgeTab = 'draft';
  function badgeList(sb) {
    const l = BADGES.filter(b => b.g === badgeTab), tabs = BD.GROUPS.map(([k, t]) => { const a = BADGES.filter(b => b.g === k); return [k, `${t}<small>${a.filter(b => sb.badges[b.id]).length}/${a.length}</small>`]; });
    const say = b => (b.id === 'pro_10' || b.id === 'pro_100' ? `いま${sb.n}人` : b.id === 'all_12' ? `いま${NPB12.filter(n => sb.teams1st[n]).length}球団` : b.id === 'route_4' ? `いま${BD.ROUTES.filter(k => sb.routes[k]).length}つ` : b.id === 'pos_12' ? `いま${BD.POS.filter(k => sb.pos1st[k]).length}か所` : '');
    return `${chips('badgeTab', tabs, badgeTab, 'c3 sg-btabs')}<ul class="sg-badges">${l.map(b => { const on = sb.badges[b.id]; return `<li class="${on ? 'on' : ''} ${b.one >= RARE ? 'rare' : ''}"><i>${on ? '済' : ''}</i><div><b>${b.title}</b><small>${b.desc}</small></div><em>${b.one ? `${b.one.toLocaleString()}人に<br>1人` : on ? '' : say(b)}</em></li>`; }).join('')}</ul>
          ${l.some(b => b.one) ? '<p class="sg-note">「◯人に1人」は、守備位置もタイプもばらばらに、4,500人を自動で育てて数えた目安</p>' : ''}`;
  }

  // ---------- 選手の保存（10人まで。AIドラフト〔index.html〕の「ガチャの選手も入れる」で読む。形を変えるときは index.html の読み込み側も直す） ----------
  const SAVE_KEY = 'dt9_gacha_saved_v1', SAVE_MAX = 10;
  const loadSaved = () => { const a = store.get(SAVE_KEY); return Array.isArray(a) ? a.filter(x => x && x.sid && x.name && x.stats) : []; };
  function entryOf(side) {
    const p0 = playerOf(), sd = side && run.two && side !== run.mode ? run.two : null, p = sd ? { ...p0, mode: sd.mode, position: sd.position, finalParts: sd.parts, finalAvg: GC.scoreOf(sd.parts), rarity: SC.rarityOf(sd.mode, GC.scoreOf(sd.parts)) } : p0, stats = {};
    p.finalParts.forEach(x => { if (['meet', 'pow', 'run', 'def', 'con', 'sta'].includes(x.key)) stats[x.key] = x.val; });
    return { sid: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), savedAt: new Date().toISOString().slice(0, 10), mode: p.mode, name: p.name, position: p.position, handedness: p.handedness,
      rarity: p.rarity.code, score: p.finalAvg, epithet: p.epithet, career: p.careerPathLabel, draftMemo: p.draftResult ? `${p.draftResult.team} ${p.draftResult.rankLabel}` : isUsa() ? `${run.result.team} 直接契約` : '', src: 'scout', stats };
  }
  function savedRow(e, act, label) {
    const st = e.stats, s = e.mode === 'pitcher' ? `球威${st.pow}・制球${st.con}・スタ${st.sta}` : `ミ${st.meet}・パ${st.pow}・走${st.run}・守${st.def}`;
    return `<li><div><b>${esc(e.name)}</b><small>${esc(e.position)}・${esc(s)}</small></div><button type="button" class="sg-mini" data-act="${act}" data-v="${esc(e.sid)}">${label}</button></li>`;
  }
  // 最近の候補生（この端末だけ）
  const RECENT_KEY = K('recent_v1'), RECENT_MAX = 20, loadRecent = () => { const a = store.get(RECENT_KEY); return Array.isArray(a) ? a.filter(x => x && x.n) : []; };
  function addRecent() {
    if (run.counted) return; run.counted = true;
    const avg = GC.scoreOf(run.parts), ent = entryOf(); run.recentSid = ent.sid; store.set(RECENT_KEY, [{ n: run.name, pos: posLong(), avg, rar: SC.rarityOf(run.mode, avg).code, res: run.career ? `${run.result.team} ${run.result.rankLabel}${isUsa() ? `（最高${LVN(USA.best(run.career))}）` : ''}` : 'プロ入りならず', e: ent }, ...loadRecent()].slice(0, RECENT_MAX)); save();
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
    const mine = loadRecent().find(x => x.e && x.e.sid === run.recentSid), e = twoPro() && run.saveSide && run.saveSide !== run.mode ? { ...entryOf(run.saveSide), sid: mine ? mine.e.sid : entryOf().sid } : mine ? mine.e : entryOf(); list.push(e); // 「最近の候補生」と同じ番号で保存する（二重に保存しないため）
    if (!store.set(SAVE_KEY, list)) { toast('このブラウザでは保存できませんでした'); return; }
    run.savedSid = e.sid; save(); track('scout_save'); sfx.stamp(true);
    go(screen); toast(`保存しました（${list.length}/${SAVE_MAX}）`);
  }

  // ---------- シェア ----------
  let shareFormat = 'wide', shareUrl = '';
  const hasMoved = () => !!(run.career && run.career.major && !run.career.past && (!run.career.direct || run.career.major.deal));
  const hasDD = () => !!(run.career && run.career.seasons.some(SC.isDD));
  const fmt = () => (shareFormat === 'moved' && !hasMoved() || shareFormat === 'feat' && !hasDD() ? 'wide' : shareFormat); // 前の候補生で「メジャー号外」を選んでいても、メジャーに行っていなければ横長に戻す
  const sharingFeat = () => screen === 'feat' || (screen === 'finish' && !!run.career && fmt() === 'feat');
  const fmtClass = () => (run.career ? (['moved', 'feat'].includes(fmt()) ? 'tall' : fmt()) : 'card'), sharingMoved = () => screen === 'moved' || (!!run.career && screen === 'finish' && fmt() === 'moved');
  const partName = p => `${p.name}級`;
  const lineOfPart = p => ({ label: p.label, name: partName(p), value: p.kmh ? `${p.kmh}km` : String(p.val), hot: p.val >= 80 });
  // 一面の中身。kind：draft（指名の号外）・share（1年目と通算まで入れる）・legend（引退の特別号）
  // 直接メジャーの一面。kind：force（強行指名）・direct（契約）・call（初昇格）・share・legend
  function newsUsa(kind) {
    const c = run.career, r = run.result, p = playerOf(), top = run.parts.slice().sort((a, b) => b.val - a.val)[0], who = `${p.name}（${p.careerShort}・${twoOn() ? '二刀流' : posLabel(p.position)}）`, o = { mode: run.mode, photo: shotOf(0), lefty: isLefty(), color: '#1f5a3c', name: p.name, tableTitle: `${p.name}の能力`, parts: topParts().map(lineOfPart), top: '直接メジャー 特別号外', lead: '海の向こうへ' };
    if (kind === 'force') { const l = r.finalRound === 1 ? '1位' : r.finalRound === 1.5 ? '外れ1位' : `${r.finalRound}位`; return { ...o, photo: shotOf(1), color: TEAM[r.team][0], top: 'ドラフト会議 特別号外', main: `${r.team}${l.length > 2 ? ' ' : ''}${l}`, kicker: 'メジャー志望を、強行指名', sub: r.bidCount >= 2 ? `${r.bidCount}球団が競合した末の交渉権` : '本人「気持ちは、変わりません」', lead: '会場どよめく', body: `${r.team}が${l}で${who}を指名した。${p.name}は会見でメジャー挑戦を表明し、多くの球団が指名を見送っていた。${r.team}は「いちばん欲しい選手を指名した」と説明。武器は${top.name}級の${top.label}。11月から、本人との交渉に入る。${p.name}は「評価はうれしい。でも、考えは変わっていない」と話した。` }; }
    const d = c.direct, i = c.seasons.findIndex(x => x.debut), x = c.seasons[i], m = usGames(c) ? c.major : null;
    if (kind === 'call') return { ...o, photo: shotOf(1), top: 'メジャー昇格 特別号外', main: 'メジャー初昇格', kicker: `${LVN(fromOf(c))}から${i + 1}年目`, sub: `${x.age}歳、${x.team}の一員に`, lead: 'ついに来た', body: `${x.team}が${p.name}をメジャーに昇格させた。${d.age}歳で日本のドラフトを経ずに海を渡り、${LVN(fromOf(c))}から始めて${i + 1}年目。${LVN(x.mi)}での成績は${x.ml.replace('／', '、').replace(/ /g, '、')}。バスで長い距離を移動し、日本とは比べものにならない数の選手と競い合ってきた。初昇格の年の成績は${x.line.replace('／', '、').replace(/ /g, '、')}。${p.name}は「ここに立つために来た」と話した。` };
    if (kind === 'direct') return { ...o, main: `${d.team}と契約`, kicker: '日本のプロ野球を経ずに、海を渡る', sub: `契約金${SC.yen(d.bonus)}。${LVN(fromOf(c))}から`, body: `${who}が、メジャーの${d.team}とマイナー契約を結んだ。契約金は${SC.yen(d.bonus)}${d.test ? 'で、入団テストからの合格だった' : ''}。日本のプロ野球には入らず、${fromOf(c) ? `球団との話し合いで、ルーキーリーグを飛ばして${LVN(fromOf(c))}から始める` : 'いちばん下のルーキーリーグから始める'}。メジャーまでは、${USA.LV.slice(fromOf(c) + 1, 5).join('、')}と上がっていかなければならない。武器は${top.name}級の${top.label}。会見では「遠回りに見えるかもしれない。でも、この道で勝負したい」と話した。${d.age}歳の春を、新しい土地で迎える。` };
    if (kind === 'moved') { const q = c.major.deal; return { ...o, top: 'メジャーFA 特別号外', main: `${q.team}と契約`, kicker: 'メジャーで6年、選んだ新天地', sub: `${dealText(q)}${c.major.n > 1 ? `。${c.major.n}球団の争奪戦に決着` : 'で合意'}`, lead: '大型契約', body: `メジャーで6年働き、FAになった${p.name}が、${q.team}と${dealText(q)}で契約した。1年あたり${oku(q.pay)}。日本のドラフトを経ずに${d.age}歳で海を渡り、${LVN(fromOf(c))}から這い上がってきた。契約金${SC.yen(c.bonus)}から始まった歩みが、ここまで来た。${p.name}は「下からの景色を、忘れずにやりたい」と話した。${c.major.dealAge}歳のシーズンを、自分で選んだ球団で迎える。` }; }
    // まとめ（シェア）と、大記録を残した引退
    const f = feats(c), mark = f.marks[0], big = kind === 'legend' || f.any;
    return { ...o, photo: m ? (big ? 'retire' : shotOf(1)) : shotOf(0), top: big ? '引退 特別号' : '直接メジャー 特集', main: big && mark ? mark.text : m ? `メジャー${m.years}年` : `最高は${LVN(USA.best(c))}`, kicker: m ? `${LVN(fromOf(c))}から這い上がる` : 'アメリカでの挑戦', sub: m ? m.line : `マイナーで${c.seasons.length}年、挑み続けた`, lead: big ? 'さらばスター' : m ? '夢の舞台' : '挑んだ日々', ...(big ? { badge: '特別号' } : {}),
      body: `${who}は、日本のプロ野球に入らず、${d.age}歳で${d.team}と契約した。${roadText(c)}。${m ? `メジャーでは${m.years}年プレーし、${careerLine(c).replace(/^メジャー/, '')}を残した。${m.titles.length ? `獲ったタイトルは${[...new Set(m.titles)].slice(0, 3).join('、')}。` : ''}` : 'メジャーの試合には、届かなかった。'}${c.retireAge}歳で引退。生涯年俸は、契約金を入れて${SC.yen(c.totalManYen)}。本人は「この道を選んで、よかった」と話した。` };
  }
  function newsOf(kind) {
    if (kind === 'force' || isUsa()) return newsUsa(kind);
    const p = playerOf(), r = run.result, pro = SC.proCompare(run.mode, data, run.parts, run.position), c = run.career, s = run.season, top = run.parts.slice().sort((a, b) => b.val - a.val)[0];
    const label = r.finalRound === 1 ? '1位' : r.finalRound === 1.5 ? '外れ1位' : r.finalRound === 7 ? '育成1位' : `${r.finalRound}位`, who = `${p.name}（${p.careerShort}・${twoOn() ? '二刀流' : posLabel(p.position)}）`, weapon = top.like ? `磨けば光る${top.label}` : `${top.name}級の${top.label}`;
    const o = { mode: run.mode, photo: shotOf(1), lefty: isLefty(), color: TEAM[r.team][0], name: p.name, tableTitle: `${p.name}の能力`, parts: topParts().map(lineOfPart), top: 'ドラフト会議 特別号外', main: `${r.team}${label.length > 2 ? ' ' : ''}${label}`,
      kicker: r.upset ? '調査書なしから、まさかの大逆転' : r.love ? '相思相愛！ 会見の言葉が現実に' : run.revenge ? `${p.careerShort}から逆襲のプロ入り` : r.bidCount >= 2 ? `${r.bidCount}球団競合！ 運命の抽選` : r.finalRound === 1 ? '単独1位！ 鮮やか一本釣り' : r.finalRound === 1.5 ? '外れ1位で射止めた大器' : r.finalRound <= 3 ? '上位指名！ 期待の星' : r.finalRound <= 6 ? 'プロの門をこじ開けた' : '育成から下克上へ',
      sub: pro.rank === 1 ? `現役の${pro.role}${pro.total}人と比べても「いちばん上」` : pro.rank <= pro.total * 0.45 ? `現役の${pro.role}${pro.total}人と比べて上から${pro.rank}番目級` : `武器は${weapon}`,
      lead: r.upset ? '控室がどよめく' : run.revenge ? '涙の指名' : r.finalRound <= 1.5 ? '控室に歓声' : r.finalRound === 7 ? '三ケタ番号の出発' : '控室に笑顔' };
    const pick1 = r.bidCount >= 2 ? `${r.bidCount}球団の1位指名が競合した${who}は、抽選の末に${r.team}へ。` : `${r.team}が${label}で${who}を指名した。`;
    o.body = `${pick1}${r.upset ? 'この球団からの調査書は、届いていなかった。' : ''}${r.love ? 'ドラフト前の会見で「行きたい」と話した、意中の球団だった。' : ''}武器は${weapon}。${run.revenge ? '一度は呼ばれなかった名前が、ついに会場に響いた。' : '控室で名前を聞くと、静かに拳を握った。'}背番号は${r.jerseyNo}。契約金${SC.yen(SC.contractOf(p))}、1年目の年俸は${SC.yen(SC.rookiePay(p))}。`;
    const us = c && !c.past && c.major && c.major.tot.g ? c.major : null, went = us ? `${us.age}歳でメジャーの${us.teams[0]}へ渡り、${us.years}年で${us.line}。${us.back ? `${us.back}歳で日本に戻った。` : ''}` : '';
    const sp = v => String(v).replace(/ /g, '、'); // 縦書きの記事では空白がつまり、数字どうしがくっついて読めなくなる
    if (r.way) { // 二刀流：球団の方針を書く
      const rate = r.way === 'two' ? '二刀流で育てる' : `${WAY_NAME[r.way]}として育てる`; if (kind === 'draft') { o.sub = r.way === 'two' ? `${r.team}「二刀流で育てる」` : `本人は二刀流を希望、球団は${WAY_NAME[r.way]}の方針`; o.lead = '投げて打つ'; o.body = o.body.replace('控室で名前を聞くと', `球団は${rate}方針だ。控室で名前を聞くと`); }
      else o.sub = c.turned ? `${c.turned.age}歳まで二刀流、そのあとは${WAY_NAME[c.turned.way]}` : c.way === 'two' ? '最後まで二刀流を貫いた' : `二刀流を目指し、${WAY_NAME[r.way]}で勝負した`;
    }
    if (r.raid) { Object.assign(o, { kicker: 'メジャー志望から一転、入団へ', lead: '決断の冬', top: '入団決定 特別号外' }); o.body = o.body.replace('控室で名前を聞くと、静かに拳を握った。', '').replace('一度は呼ばれなかった名前が、ついに会場に響いた。', '') + `ドラフト前にはメジャー挑戦を表明していたが、3度の交渉を経て気持ちを固めた。${(run.promise || []).length ? `球団は${run.promise.map(k => USA.RAID.ASK[k].got).join('、')}を約束した。` : ''}`; }
    if (r.kind === 'pro' && run.past && kind === 'draft') o.body += `${run.past.from}歳でアメリカに渡り、${run.past.seasons.length}年プレーしての帰国だった。`;
    if (kind === 'share') o.body = `${pick1}${sp(debutText(c, s)).replace('／', '、')}。${went}${c.ended === 'leave' ? '余力を残して引退し、' : c.ended === 'burn' ? '燃え尽きるまで戦い、' : ''}${c.yearsCount}年の現役で${careerLine(c)}、生涯年俸は${SC.yen(c.totalManYen)}。`;
    if (kind === 'legend' || (kind === 'share' && feats(c).any)) {
      const f = feats(c), jp = f.japan[0], yr = f.year[0], mark = f.marks[0], top = jp || yr, all = f.japan.concat(f.year);
      Object.assign(o, { photo: 'retire', badge: '特別号', main: jp ? jp.text : yr ? yr.head : mark.two ? mark.text.replace(/を(\d+)回$/, '') : mark.text, kicker: top ? `日本${top.tie ? 'タイ' : '新'}記録！${jp && !jp.tie ? ' 歴代1位' : ''}` : mark.two ? `二刀流の金字塔${mark.v > 1 && /回$/.test(mark.text) ? `！ ${mark.v}回も達成` : ''}` : c.isLegend ? '球史に刻む伝説' : '金字塔！ 大記録達成', sub: jp ? `${jp.old}${jp.tie ? 'に並び' : 'を抜き'}、${c.retireAge}歳で引退` : yr ? `${yr.age}歳の年に、${yr.old}${yr.tie ? 'に並ぶ' : 'を抜く'}` : `${us ? `日米${c.yearsCount}年` : clubsOf(c).length > 1 ? `${clubsOf(c).join('、')}で${c.yearsCount}年` : `${r.team}ひと筋${c.yearsCount}年`}、${c.retireAge}歳で引退`, lead: 'さらばスター', top: '引退 特別号', body: `${us && !us.back ? c.seasons[c.seasons.length - 1].team : clubsOf(c).slice(-1)[0]}の${p.name}が${c.ended === 'leave' ? `、余力を残して${c.retireAge}歳でユニフォームを脱いだ` : c.ended === 'burn' ? `、${c.retireAge}歳で燃え尽き、ユニフォームを脱いだ` : `${c.retireAge}歳でユニフォームを脱いだ`}。${r.rankLabel.replace(/（.*）/, '')}で${us ? r.team + 'に' : ''}入団して${c.yearsCount}年。${went}${careerLine(c)}を残し${all.slice(0, 2).map(x => `、${x.age ? `${x.age}歳の年の${x.text}` : us ? x.text : x.name}は${x.old}${x.tie ? 'に並ぶ日本タイ' : 'を抜く日本新'}記録`).join('')}${c.titles ? `${all.length ? '。' : '、'}獲得したタイトルは${c.titles}回。` : all.length ? '。' : 'た。'}キャリアハイは${sp(c.best.summary).replace('／', '、')}。` });
    }
    if (kind === 'feat') {
      const x = c.seasons.find(SC.isDD), i = c.seasons.indexOf(x);
      Object.assign(o, { photo: 'pitcher' + ((run.shot || 0) % 2 ? '2' : ''), lefty: /^左投/.test(run.hand || ''), color: '#1f5a3c', top: '二刀流 特別号外', main: `${x.w}勝・${x.hr}本塁打`, kicker: '二桁勝利と二桁本塁打！', sub: `投手で防御率${(x.er * 9 / Math.max(1, x.ip)).toFixed(2)}、打者で打率${f3(x.h / Math.max(1, x.ab))}`, lead: '投げて打った',
        body: `${x.us ? x.team : x.club || r.team}の${p.name}が、${x.age}歳の今季、${x.w}勝と${x.hr}本塁打を記録した。同じ年の二桁勝利と二桁本塁打は、投手と野手の両方で一軍に立ち続けなければ届かない。投手では${x.gp}試合に投げて${x.so}奪三振、打者では${x.gb}試合で${x.h}安打、${x.rbi}打点。プロ${i + 1}年目、投げることも打つことも選んだ選手が、答えを数字で出した。` });
    }
    if (kind === 'moved') {
      const m = c.major, d = m.deal, won = c.seasons.slice(0, c.seasons.findIndex(x => x.us)), t = won.reduce((a, x) => a + x.won.length, 0);
      Object.assign(o, { photo: shotOf(0), color: '#1f5a3c', top: 'メジャー挑戦 特別号外', main: `${d.team}と契約`, kicker: m.kind === 'fa' ? '海外FAで海を渡る' : 'ポスティングで海を渡る', sub: `${dealText(d)}${m.n > 1 ? `。${m.n}球団の争奪戦に決着` : 'で合意'}`, lead: '海の向こうへ',
        body: `${won[won.length - 1].club || r.team}の${p.name}が、${d.team}と${dealText(d)}で契約した。1年あたり${oku(d.pay)}。日本では${won.length}年プレーし、${t ? `タイトルを${t}回獲った` : '一軍の主力として戦った'}。${d.way ? `新しい球団では、${d.way === 'two' ? '投手と野手の二刀流で起用される' : `${WAY_NAME[d.way]}に専念する`}。` : ''}会見では「子どものころからの夢だった。結果で恩返ししたい」と話した。${m.age}歳のシーズンを、新しい土地で迎える。` });
    }
    if (kind === 'fasign') {
      const u = c.used[c.used.length - 1], i = u.i, d = c.seasons[i + 1].fa, before = c.seasons[i].club || r.team, own = d.own, t = c.seasons.slice(0, i + 1).reduce((a, x) => a + x.won.length, 0), age = c.seasons[i].age, back = d.team === r.team && !own;
      Object.assign(o, { photo: shotOf(0), color: TEAM[d.team][0], top: 'FA 特別号外', main: own ? `${d.team}に残留` : `${d.team}へ移籍`, kicker: own ? 'FA宣言のうえで、残る決断' : back ? 'FAで古巣に帰る' : u.love ? '会見で名前を挙げた、あの球団へ' : u.ex ? 'ドラフトのくじから、時を越えて' : u.n > 1 ? `${u.n}球団の争奪戦に決着` : 'FAで新天地へ', sub: `${faText(d)}で合意`, lead: own ? '残る理由' : '新しい背番号',
        body: `国内FAの権利を使った${before}の${p.name}が、${d.team}と${faText(d)}で契約した。1年あたり${SC.yen(d.pay)}。プロ${i + 1}年目までに${t ? `タイトルを${t}回獲り` : '一軍の主力として戦い'}、${u.n ? `${u.n}球団が獲得に手を挙げていた。` : 'この冬を迎えた。'}${own ? '会見では「ほかの球団の話も聞いて、ここで優勝したいと思った」と話した。' : u.love ? '会見では「ドラフトの前に名前を挙げた球団です。やっと来られました」と話した。' : u.ex ? 'ドラフトでは、くじで縁がなかった球団だった。会見では「あの日から気にかけてくれていた」と話した。' : `会見では「${before}で育ててもらった。新しい場所で、もう一度勝負したい」と話した。`}${age + 1}歳のシーズンから、${d.years}年契約が始まる。` });
    }
    return o;
  }
  // 号外の画面から保存・投稿するときの画像
  async function drawMoved(tok, kind = 'moved') { const cv = $('shareCanvas'); await window.ScoutPaper.draw(cv, newsOf(kind), 'tall'); if (tok === token) shareUrl = cv.toDataURL('image/png'); }
  async function showNews(kind, tok) {
    [PHOTO.sign, PHOTO.talk, !run.season || run.season.none ? PHOTO.farm[run.mode] : PHOTO.star, PHOTO.retire, PHOTO.field].forEach(u => { new Image().src = u; }); // このあとの画面の写真
    const cv = document.createElement('canvas'); await window.ScoutPaper.draw(cv, newsOf(kind), 'tall'); if (tok !== token) return;
    const im = $('newsImg'); im.src = cv.toDataURL('image/jpeg', 0.9); await im.decode().catch(() => {}); if (tok !== token) return;
    im.classList.add('in'); sfx.spin();
  }
  // シェアの部品。プロ入りしたあとは新聞と調査書、途中は今の調査書
  const shareBlock = () => `<div class="scout-paper sg-card">
          <div class="sg-label">シェアする${run.career ? '' : '<small>いまの能力と調査書</small>'}</div>
          ${run.career ? chips('format', [['wide', '新聞・横長'], ['tall', '新聞・縦長'], ...(hasMoved() ? [['moved', 'メジャー号外']] : []), ...(hasDD() ? [['feat', '二刀流号外']] : []), ['card', '調査書だけ']], fmt(), hasMoved() !== hasDD() ? 'c2' : 'c3') : ''}
          <img id="shareImg" class="${fmtClass()}" alt="シェア用の画像">
          <div class="sg-two">${btn('saveImage', '画像を保存', '', 'dark')}${btn('postX', 'Xに投稿', '', 'dark')}</div>
          <button type="button" class="sg-link" data-act="copy">投稿の文をコピー</button>
        </div>`;
  // 途中の調査書：入れ替えを決める前は、前の能力で出す
  const midParts = () => (run.rolled && !run.swapSet ? run.before : run.parts);
  function midShare() {
    const p = playerOf(), ps = midParts(), avg = GC.scoreOf(ps), l = logNow(), k = run.result && run.result.kind, q = run.lettersDone ? inquiry() : null;
    return { rarity: SC.rarityOf(run.mode, avg).code, inquiryCount: q ? q.count : l ? l.n : '―', careerPath: p.careerPathLabel, playResult: k === 'miss' || k === 'last' || k === 'ended' ? `${stageLine()}・指名漏れ` : k === 'refused' ? '入団を断る' : `${stageLine()}・${q ? '進路を決める前' : '視察中'}`, catchphrase: twoOn() ? p.epithet : GC.epithet(run.mode, ps, run.position), name: p.name, roleLabel: twoOn() ? posLong() : `${p.mode === 'batter' ? '野手' : '投手'}・${posLabel(p.position)}`, handedness: p.handedness,
      overallScore: avg, footLabel: '指名の見込み', salary: q ? SC.forecastOf(q).text.replace(/（.*）/, '') : '調査書は、これから', parts: (twoOn() ? topParts() : ps).map(cardPart) };
  }
  const cardPart = x => ({ catLabel: x.label, name: `${x.name}級`, team: x.team, kmh: x.kmh, val: x.val, originLabel: x.originLabel || '' });
  function shareData() {
    if (!run.career) return midShare();
    const p = playerOf(), r = run.result, s = run.season;
    return { rarity: p.rarity.code, inquiryCount: r.letters, careerPath: p.careerPathLabel, playResult: `${r.team} ${r.rankLabel}（#${r.jerseyNo}）`, catchphrase: p.epithet, name: p.name, roleLabel: twoOn() ? posLong() : `${p.mode === 'batter' ? '野手' : '投手'}・${posLabel(p.position)}`, handedness: p.handedness,
      overallScore: p.finalAvg, salary: s.salary, seasonYear: 1, parts: topParts().map(cardPart), stats: s.metrics.slice(0, 6), titles: s.titles.map(t => t.replace(/^\S+\s/, '')), scoutNote: '' };
  }
  const faceImg = () => new Promise(res => { if (run.face === undefined) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = faceSrc(run.face); });
  async function renderShare() {
    const tok = token, f = run.career ? fmt() : 'card', cv = $('shareCanvas');
    if (f === 'card') window.ScoutShareCard.draw(cv, { ...shareData(), face: await faceImg(), faceAt: FACE_POS[run.stage] }); else await window.ScoutPaper.draw(cv, newsOf(f === 'moved' || f === 'feat' ? f : 'share'), f === 'moved' || f === 'feat' ? 'tall' : f);
    if (tok !== token || (run.career && f !== fmt())) return;
    shareUrl = cv.toDataURL('image/png'); const im = $('shareImg'); im.src = shareUrl; im.className = fmtClass();
  }
  // スマホは <a download> だと写真に入らないので、まず OS の共有シートを開く（「画像を保存」で写真に入る）。使えない端末だけダウンロード
  function saveImage() {
    const kind = screen === 'raidnews' ? 'raid' : screen === 'usnews' ? 'usa' : screen === 'call' ? 'callup' : screen === 'fasign' ? 'fa' : sharingFeat() ? 'twoway' : sharingMoved() ? 'major' : fmt(), name = `dreamteam9-candidate${kind === 'wide' ? '' : '-' + kind}.png`; if (!shareUrl) return;
    try {
      const bin = atob(shareUrl.split(',')[1]), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const file = new File([arr], name, { type: 'image/png' });
      if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
    } catch (e) { /* 共有できなければダウンロードにする */ }
    const a = document.createElement('a'); a.href = shareUrl; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  // 投稿の文に添える記録の名前。数は前の行にあるので、日本記録のほかは呼び名だけ
  function featTag(c) {
    const f = feats(c), top = f.japan[0] || f.year[0];
    return top ? `\n【${top.head || top.text}で日本${top.tie ? 'タイ' : '新'}記録】` : f.dd ? `\n【二桁勝利・二桁本塁打${f.dd > 1 ? `を${f.dd}回` : ''}】` : f.marks.length ? `【${c.isLegend ? '伝説級の記録' : '金字塔'}】` : '';
  }
  function shareText() {
    const r = run.result, c = run.career, URL1 = 'https://dreamteam9.com/draft-candidate.html', me = a => `${run.name}（${a}歳・${twoOn() ? '二刀流' : posLabel(run.position)}）`;
    if (screen === 'raidnews') return `【ドラフト候補ガチャ】\nメジャー挑戦を表明した${run.name}（${stageLine()}・${twoOn() ? '二刀流' : posLabel(run.position)}）を\n${r.team}が${r.rankLabel}で強行指名\n入団か、アメリカか\n${URL1}`;
    if (c && c.direct && screen === 'usnews') return `【ドラフト候補ガチャ】\n${me(c.direct.age)}が、日本のドラフトを経ずにアメリカへ\n${c.direct.team}とマイナー契約（契約金${SC.yen(c.bonus)}）\n${LVN(fromOf(c))}から、メジャーを目指す\n${URL1}`;
    if (c && c.direct && screen === 'call') { const i = c.seasons.findIndex(x => x.debut), x = c.seasons[i]; return `【ドラフト候補ガチャ】\n${me(x.age)}が、メジャー初昇格\n${LVN(fromOf(c))}から${i + 1}年目、${x.team}で\n${x.line.replace('／', '\n')}\n${URL1}`; }
    if (c && c.direct && screen === 'moved') { const d = c.major.deal; return `【ドラフト候補ガチャ】\n${LVN(fromOf(c))}から這い上がった${me(c.major.dealAge)}が\n${d.team}と${dealText(d)}で契約\n${URL1}`; }
    if (c && c.direct) return `【ドラフト候補ガチャ】\n${run.name}（${SC.STAGE_META[run.stage].short}・${twoPro() ? '二刀流' : posLabel(run.position)}・総合${GC.scoreOf(run.parts)}点）\n日本のドラフトを経ずに、${c.direct.team}と直接契約\n${roadText(c)}\n${careerLine(c)}${usGames(c) ? featTag(c) : ''}\n${URL1}`;
    if (c && sharingFeat()) { const x = c.seasons.find(SC.isDD); return `【ドラフト候補ガチャ】\n${run.name}（${x.age}歳・二刀流）が、同じ年に二桁勝利と二桁本塁打\n⚾ ${x.w}勝${x.l}敗・防御率${(x.er * 9 / Math.max(1, x.ip)).toFixed(2)}・${x.so}奪三振\n⚾ 打率${f3(x.h / Math.max(1, x.ab))}・${x.hr}本塁打・${x.rbi}打点\nhttps://dreamteam9.com/draft-candidate.html`; }
    if (c && screen === 'fasign') { const u = c.used[c.used.length - 1], d = c.seasons[u.i + 1].fa; return `【ドラフト候補ガチャ】\n${run.name}（${c.seasons[u.i].age}歳・${twoPro() ? '二刀流' : posLabel(run.position)}）が、${d.own ? `FA宣言して${d.team}に残留` : `FAで${d.team}へ`}\n${faText(d)}で契約${u.n > 1 ? `（${u.n}球団が獲得に手を挙げた）` : ''}\nhttps://dreamteam9.com/draft-candidate.html`; }
    if (c && c.major && sharingMoved()) {
      const m = c.major, jp = c.seasons.slice(0, c.seasons.findIndex(x => x.us)), s = k => jp.reduce((n, x) => n + x[k], 0), rec = c.way ? `${s('w')}勝・${s('hr')}本塁打` : run.mode === 'batter' ? `${s('h').toLocaleString()}安打・${s('hr')}本塁打` : `${s('w')}勝${s('l')}敗${run.position === '抑え' ? `・${s('sv')}セーブ` : run.position === '中継ぎ' ? `・${s('hld')}ホールド` : `・${s('so').toLocaleString()}奪三振`}`;
      return `【ドラフト候補ガチャ】\n${run.name}（${m.age}歳・${twoPro() ? '二刀流' : posLabel(run.position)}）が、メジャーへ\n${m.team}と${dealText(m.deal)}で契約${m.n > 1 ? `（${m.n}球団からオファー）` : ''}\n日本では${jp.length}年で${rec}\nhttps://dreamteam9.com/draft-candidate.html`;
    }
    if (!c) { const m = midShare(); return `【ドラフト候補ガチャ】\n${run.name}（${stageLine()}・${twoOn() ? '二刀流' : posLabel(run.position)}・総合${m.overallScore}点）\n✉️ 調査書 ${m.inquiryCount}/12球団 → ${r && r.kind === 'ended' ? 'プロ入りならず' : '見込み：' + m.salary}\nhttps://dreamteam9.com/draft-candidate.html`; }
    return `【ドラフト候補ガチャ】\n${run.name}（${shortOf()}・${twoPro() ? '二刀流' : posLabel(run.position)}・総合${GC.scoreOf(run.parts)}点）\n✉️ 調査書 ${r.letters}/12球団 → ${r.team} ${r.rankLabel}${r.raid ? '（メジャー志望から一転）' : r.love ? '（相思相愛）' : r.upset ? '（調査書なしから大逆転）' : ''}\n${debutText(c, run.season)}\n${careerLine(c)}${featTag(c)}\nhttps://dreamteam9.com/draft-candidate.html`;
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
    course() { loadShow().catch(() => {}); new Image().src = PHOTO.meet; }, press() { loadShow().catch(() => {}); }, meet: playMeet, bound() { loadShow().catch(() => {}); }, roll: playRoll, letters: playLetters, draft: playDraft, paper(t) { showNews('draft', t); ScoutJersey.prepare(PHOTO.sign).catch(() => {}); }, legend: t => showNews('legend', t), raidnews: t => { showNews('force', t); drawMoved(t, 'force'); }, usnews: t => { showNews('direct', t); drawMoved(t, 'direct'); }, call: t => { showNews('call', t); drawMoved(t, 'call'); }, spark: playSpark, roll2: playRoll, policy(t) { const q = run.result.nego; if (!q) return; setTimeout(() => { if (t !== token) return; if (q.st === 'said') sfx[q.d >= 8 ? 'hit' : q.d >= 3 ? 'read' : 'miss'](); else if (q.st === 'ok') sfx.fanfare(); else if (q.st === 'no') sfx.miss(); }, fastOn || reduced() ? 40 : q.st === 'ok' || q.st === 'no' ? 1500 : 500); }, async feat(t) { run.ddSeen = true; save(); await showNews('feat', t); if (t === token) await drawMoved(t, 'feat'); }, async moved(t) { await showNews('moved', t); if (t === token) await drawMoved(t); }, async fasign(t) { await showNews('fasign', t); if (t === token) await drawMoved(t, 'fasign'); },
    result(t) { if (run.result.kind === 'pro') ScoutJersey.draw($('jersey'), { src: PHOTO.sign, name: backOfRun(), no: run.result.jerseyNo, team: run.result.team }).then(() => setTimeout(() => { if (t === token) sfx.stamp(true); }, reduced() ? 0 : 640)); }, // 背番号が付いたら音
    career: playCareer,
    finish() { unlock(); addRecent(); renderShare(); const g = $('gotBox'); if (g) g.innerHTML = gotHTML(); }, share() { renderShare(); }, rush: playRush
  };

  // ---------- 押したときの動き ----------
  // 希望への返事が出たあと。話が終わった球団は、一覧に戻す
  function faAfter(x) { run.faAsk = { pay: x.pay, years: x.years }; if (x.st === 'out') { sfx.stamp(false); go('fadeals'); toast(`${x.team}「${FA_SAY.out}」`, 3600); return; } if (x.st === 'ok') sfx.fanfare(); else sfx.stamp(false); go('fatalk'); window.scrollTo(0, 0); }
  const ACT = {
    sound() { sfx.on = !sfx.on; store.set('dt9_scout_sound_v1', sfx.on); $('soundBtn').textContent = sfx.on ? '音 オン' : '音 オフ'; },
    sound2() { ACT.sound(); closeSheet(); },
    back() { const t = backOf(screen); if (t === 'course' && run) run.went = null; if (t) go(t); },
    random() { form.name = randomName(); $('nameInput').value = form.name; $('nameError').hidden = true; fillBack(); },
    fast() { setSpeed({ n: 'x2', x2: 'fast', fast: 'n' }[speed]); tools(screen); if (screen === 'draft') { if (drCtl) drCtl(); } if (fastOn && hurry) hurry(); toast(SPEEDS[speed][1]); },
    slowRush() { closeSheet(); setSpeed('x2'); tools(screen); toast(SPEEDS.x2[1]); if (hurry) hurry(); },
    // 続きが消える操作は、2回押したときだけ
    sure(el) { if (el.classList.contains('really')) { ACT[el.dataset.v](); return; } document.querySelectorAll('#sheet .really').forEach(b => b.classList.remove('really')); el.classList.add('really'); el.querySelector('span').textContent = `もう一度押すと、${run.name}の続きは消えます`; },
    allOut() { allOut = true; if (hurry) hurry(); },
    menu() { openSheet(`<h2>${esc(run.name)}</h2>${btn('toShare', 'いまの候補生をシェアする', '', 'dark', rolling() ? 'disabled' : '')}${rolling() ? '<p class="sg-note">能力値が全部出ると、シェアできます</p>' : ''}${screen === 'draft' ? btn('sound2', sfx.on ? '音を消す' : '音を出す', '', 'dark') : ''}${btn('sure', '同じ設定で、別の選手を始める', '', 'ghost', 'data-v="againSame"')}${btn('sure', '名前と設定から、やり直す', '', 'ghost', 'data-v="again"')}`, 'メニュー'); },
    // 押す前に、このあとどう進むかを必ず書く。もう選んだ進路は変えない
    askRush() {
      const st = STAGE[run.stage], known = run.lettersDone, n = known ? inquiry().count : null, free = ['hs', 'univ'].includes(run.stage) && !run.draft && run.went !== 'draft', to = screen === 'advance' ? (run.plan && run.plan.stage) || st.next : null, k = run.result && run.result.kind;
      const now = k === 'pro' ? `このまま、引退までのまとめに進みます。${run.career && run.career.offer ? 'メジャーからオファーが来たら、いちばん長い契約で挑戦します。' : ''}${run.career && run.career.fa ? '国内FAは、いちばん条件の良い球団か、残留のどちらかに決めます。' : ''}引退は、燃え尽きるまで続けます。` : k === 'usa' ? 'このまま、アメリカでの歩みを最後まで進めます。行き詰まったら球団を移り、契約が切れたら引退します。' : usOn() && !to ? `ドラフト会議のあと、${k === 'raid' ? '入団を断って、' : '指名されても断って、'}アメリカへ渡ります。` : k === 'miss' && !to ? `指名漏れのあとは、<b>${STAGE[st.next].school}</b>へ進んで、次のドラフトを目指します。` : k === 'refused' && !to ? `入団を断ったあとは、<b>${schoolNext() ? STAGE[schoolNext()].school : '独立リーグ'}</b>へ進みます。` : k && !to ? 'このまま、結果まで進みます。' : run.draft && !k ? 'ドラフト会議の結果まで進みます。' : to ? `選んだとおり、<b>${STAGE[to].school}</b>へ進みます。伸ばす武器も、選んだもの（${weaponCat(run.plan.focus) || 'おまかせ'}）のままです。` : run.went === 'draft' ? `選んだとおり、<b>ドラフトに挑みます</b>${known ? `（調査書は${n}球団）` : ''}。${run.press ? '会見と入団の条件も、選んだもののままです。' : 'ドラフト前の会見は「12球団OK」です。'}` : !free ? 'このままドラフトに挑みます。' : known ? `調査書は<b>${n}球団</b>。おすすめは、<b>${n >= RUSH_LETTERS ? 'ドラフトに挑む' : STAGE[st.next].school + 'へ進む'}</b>ことです。` : `調査書が届いてから決めます。<b>${RUSH_LETTERS}球団以上ならドラフト、少なければ${STAGE[st.next].school}</b>へ進みます。`;
      openSheet(`<h2>結果まで一気に進む</h2><p class="sg-note now">${now}</p><p class="sg-note">その先でまた進路を選ぶことになったら、調査書${RUSH_LETTERS}球団を目安に決めます。能力の入れ替えは、スカウトの評価がいちばん高くなる選び方です。${k === 'pro' ? '' : 'プロ入りした後、メジャーからオファーが来たら挑戦します。'}${run.stage !== 'dokuritsu' && !run.press && wishes().length ? `<b>会見では${ors(wishes())}に行きたいと話し、ほかの球団なら断って待ちます</b>（独立リーグでは、どこでも入団します）。` : run.stage !== 'dokuritsu' && !run.press && run.ban ? `<b>会見では${ands(run.ban)}以外なら行くと話し、${ors(run.ban)}に指名されたら断ります</b>（独立リーグでは、どこでも入団します）。` : ''}</p>${free && known && !to && !k ? (n >= RUSH_LETTERS ? btn('rush', 'ドラフトに挑んで、一気に進む', '', 'primary', 'data-v="draft"') : btn('rush', `${STAGE[st.next].school}へ進んで、一気に進む`, 'おすすめ') + btn('rush', 'ドラフトに挑んで、一気に進む', `調査書は${n}球団。指名漏れなら${STAGE[st.next].school}へ`, 'dark', 'data-v="draft"')) : btn('rush', 'この進路で、一気に進む')}`, '結果まで一気に進む');
    },
    sheetClose() { closeSheet(); }, drRetry() { go('draft'); }, drResult() { if (run.draft) finishDraft(); else decide().then(finishDraft); }, toShare() { go('share'); }, toStats() { rec = { side: run.mode, kind: 'main' }; track('scout_stats'); go('stats'); }, recSide(el) { rec.side = el.dataset.v; go('stats'); }, recKind(el) { rec.kind = el.dataset.v; go('stats'); }, rush(el) { track('scout_rush'); if (el && el.dataset && el.dataset.v === 'draft') run.went = 'draft'; if (screen === 'advance' && run.plan) stepStage(run.plan.focus, run.plan.stage, run.plan.focus2); go('rush'); }, seePaper() { paperBack = true; go('paper'); },
    mode(el) {
      form.mode = el.dataset.v; form.position = form.mode === 'batter' ? '遊撃' : '先発'; form.focus = form.mode === 'batter' ? 'pow' : 'vel';
      document.querySelectorAll('.sg-pick').forEach(b => b.classList.toggle('on', b === el));
    },
    toSetup2() {
      const n = Safety.sanitize(form.name).trim(), bad = nameProblem(n) || (Safety.hasBannedWord(form.back) ? '使えない言葉が含まれています' : null);
      if (bad) { const e = $('nameError'); e.textContent = bad; e.hidden = false; return; }
      form.name = n; go('setup2');
    },
    wantTwo(el) { form.two = !!el.dataset.v; go('setup2'); }, wantUs(el) { form.us = !!el.dataset.v; go('setup2'); },
    pos(el) { form.position = el.dataset.v; go('setup2'); }, hand(el) { form.hand = el.dataset.v; go('setup2'); }, focus(el) { form.focus = el.dataset.v; go('setup2'); },
    start() { if (data) { makeRun(); go('roll'); } }, startRush() { if (data) { makeRun(); ACT.rush(); } },
    againSame() { sameForm(); makeRun(); go('roll'); }, againRush() { sameForm(); makeRun(); ACT.rush(); },
    more() { run.moreOpen = !run.moreOpen; },
    resume() { run = migrate(store.get(RUN_KEY)); go(run ? run.screen : 'setup1'); },
    collection() { go('collection'); },
    toLetters() { go(afterRoll()); }, toRoll2() { go('roll2'); }, toWay() { go('way'); }, waySel(el) { run.waySel = el.dataset.v; go('way'); }, wayGo() { sfx.stamp(true); chooseWay(run.waySel); go('letters'); },
    toPolicy() { go('policy'); }, negoGo() { track('scout_nego'); run.result.nego = SC.nego.open(negoCtx()); go('policy'); }, negoSay(el) { if (SC.nego.say(run.result.nego, el.dataset.v, negoCtx())) go('policy'); }, negoNext() { if (SC.nego.next(run.result.nego)) go('policy'); },
    negoAns() { if (SC.nego.answer(run.result.nego)) { track(`scout_nego_${run.result.nego.st}`); go('policy'); } }, negoDone() { negoEnd(); go('result'); },
    negoOwn() { openSheet(`<label class="sg-label" for="negoText">${esc(run.result.team)}に伝えること</label><textarea id="negoText" class="sg-own" maxlength="60" rows="3" placeholder="例：投げる日と打つ日を決めて、けがをしない体を作ります"></textarea><p class="sg-note" id="negoErr" role="alert"></p><p class="sg-note">体のこと、チームのこと、約束に触れているほど、伝わる。書いた言葉は、どこにも送りません</p>${btn('negoFree', 'この言葉で伝える')}`, '自分の言葉で話す'); },
    negoFree() { const t = $('negoText').value.trim(), bad = t.length < 8 ? '8文字以上で書いてください' : nameProblem(t); if (bad) { $('negoErr').textContent = bad; return; } closeSheet(); if (SC.nego.free(run.result.nego, t)) { track('scout_nego_free'); go('policy'); } },
    takeWay() { settleWay(run.result.way); sfx.stamp(true); go('result'); },
    toFeat() { shareUrl = ''; sfx.fanfare(); go('feat'); }, toFork() { go('fork'); }, toLast() { go('last'); }, lastGo(el) { const o = run.career.last; run.yearsShown = o.i + 1; track(`scout_last_${el.dataset.v}`); run.career = SC.answerLast(run.career, playerOf(), data, el.dataset.v); sfx.stamp(true); go('career'); }, forkGo(el) { const f = run.career.fork; run.yearsShown = f.i + 1; track(`scout_fork_${el.dataset.v}`); run.career = SC.answerFork(run.career, playerOf(), data, el.dataset.v); sfx.stamp(true); go('career'); }, saveSide(el) { run.saveSide = el.dataset.v; go('finish'); },
    toCourse() { run.went = null; go('course'); }, toTrend() { go('trend'); }, toAdvance() { go('advance'); },
    toDraft() { run.went = 'draft'; logStage(); go(run.press && run.press.done ? 'meet' : 'press'); },
    pressKind(el) { const o = run.pressSel || {}, k = el.dataset.v; run.pressSel = { kind: k, teams: o.kind === k ? SC.pressTeams(o) : k === 'love' ? wishes() : k === 'no' && run.ban ? run.ban.slice() : [] }; go('press'); },
    pressTeam(el) { const s = run.pressSel, t = el.dataset.v, L = SC.pressTeams(s), on = L.includes(t); if (!on && L.length >= SC.TUNE.pressMax) { toast(`選べるのは${SC.TUNE.pressMax}球団まで。選んだ球団を押すと、外せます`); return; } run.pressSel = { kind: s.kind, teams: on ? L.filter(x => x !== t) : [...L, t] }; go('press'); },
    pressGo() { const s = run.pressSel, L = SC.pressTeams(s), named = s.kind === 'love' || s.kind === 'no'; if (named && !L.length) return; run.press = s.kind === 'none' ? { kind: 'none', done: true } : { kind: s.kind, teams: named ? L : [], done: false }; track(`scout_press_${s.kind}`); if (s.kind === 'none') ACT.pressNext(); else { sfx.stamp(true); go('meet'); } },
    pressNext() { if (usOn() && !inquiry().count) { run.bound = 'any'; logStage(); run.result = { kind: 'usgo', letters: 0 }; logNow().out = 'メジャー挑戦を表明'; sfx.read(); go('result'); return; } if (!needBound(inquiry())) { run.bound = 'any'; go('draft'); } else { if (bans().length && !run.boundSet) run.bound = 'no'; go('bound'); } },
    bound(el) { run.bound = el.dataset.v; run.boundSet = true; save(); document.querySelectorAll('.sg-option').forEach(b => b.classList.toggle('on', b === el)); $('boundNote').textContent = boundNote(); },
    declare() { sfx.stamp(true); go('draft'); },
    swap(el) {
      const i = Number(el.dataset.v), max = SC.STAGE_META[run.stage].maxSwaps;
      if (run.swapMode !== 'pick') { run.swapMode = 'pick'; run.swap = [i]; } // 「入れ替えない」「全部」のときに能力を押したら、その1つから選び直す
      else if (run.swap.includes(i)) run.swap = run.swap.filter(x => x !== i);
      else { if (run.swap.length >= max) run.swap.shift(); run.swap.push(i); }
      go('swap');
    },
    swapMode(el) { run.swapMode = el.dataset.v; go('swap'); }, toSwap() { go('swap'); }, allIn() { run.swapMode = 'all'; fixSwap(); sfx.stamp(true); go(afterRoll()); },
    swapDone() { fixSwap(); sfx.stamp(true); go(afterRoll()); },
    // 二刀流の入れ替え
    swap2(el) {
      const [m, k] = el.dataset.v.split(':'), i = Number(k), x = sideOf(m), max = pairMax(); if (run.swapMode !== 'pick') { run.swapMode = 'pick'; run.swap = []; run.two.swap = []; }
      if (x.swap.includes(i)) x.swap = x.swap.filter(v => v !== i); else if (run.swap.length + run.two.swap.length >= max) { toast(`合わせて${max}つまでです。先に1つ外してください`); return; } else x.swap = x.swap.concat(i);
      if (!run.swap.length && !run.two.swap.length) run.swapMode = 'none'; go('swap');
    },
    swapBest2() { const b = bestPair(pairMax()); run.swap = b.a; run.two.swap = b.b; run.swapMode = b.a.length + b.b.length ? 'pick' : 'none'; go('swap'); }, swapNone2() { run.swap = []; run.two.swap = []; run.swapMode = 'none'; go('swap'); },
    planFocus(el) { run.plan.focus = el.dataset.v; go('advance'); }, planFocus2(el) { run.plan.focus2 = el.dataset.v; go('advance'); },
    road(el) { run.plan.stage = el.dataset.v; go('advance'); },
    move() { stepStage(run.plan.focus, run.plan.stage, run.plan.focus2); go('roll'); },
    drNext() { if (drNext) { const f = drNext; drNext = null; f(); } }, drSkip() { if (drSkip) drSkip(); }, guess(el) { if (drGuess) drGuess(el.dataset.v); },
    waitYear() { stepWait(); go('letters'); },
    takeLast() { takeLastSpot(); go('paper'); },
    toFa() { new Image().src = PHOTO.fa; go('fa'); }, faStay() { track('scout_fa_stay'); answerFa(null); go('career'); }, faGo() { track('scout_fa_declare'); go('fadeals'); }, faList() { go('fadeals'); },
    faTalk(el) { run.faSel = Number(el.dataset.v); const x = run.career.fa.clubs[run.faSel]; run.faAsk = { pay: x.pay, years: x.years }; go('fatalk'); },
    faStep(el) { const q = run.faAsk, x = run.career.fa.clubs[run.faSel], up = el.dataset.v.endsWith('+'); if (el.dataset.v.startsWith('年数')) q.years = Math.min(7, Math.max(1, q.years + (up ? 1 : -1))); else { const st = SC.fa.step(up ? q.pay : q.pay - 1); q.pay = Math.min(SC.fa.FA.max, Math.max(st, (up ? Math.floor(q.pay / st) + 1 : Math.ceil(q.pay / st) - 1) * st)); } sfx.tick(); go('fatalk'); const b = document.querySelector(`[data-act="faStep"][data-v="${el.dataset.v}"]`); if (b && !b.disabled) b.focus({ preventScroll: true }); },
    faAsk() { const f = run.career.fa, i = run.faSel; f.clubs[i] = SC.fa.ask(f.clubs[i], run.faAsk.pay, run.faAsk.years); faAfter(f.clubs[i]); },
    faTell() { const f = run.career.fa, i = run.faSel, r = faRival(); if (r) { f.clubs[i] = SC.fa.tell(f.clubs[i], r); faAfter(f.clubs[i]); } },
    faSign() { const f = run.career.fa, x = f.clubs[run.faSel]; track(x.own ? 'scout_fa_own' : 'scout_fa_move'); answerFa({ team: x.team, own: x.own, pay: x.pay, years: x.years, love: x.love, ex: x.ex, n: f.clubs.length - 1 }); sfx.stamp(true); shareUrl = ''; go('fasign'); },
    toMajor() { go('major'); }, toDeals() { go('deals'); }, deal(el) { run.deal = Number(el.dataset.v); go('deals'); },
    stayJapan() { track('scout_major_stay'); answer(null); go('career'); }, signMajor() { track(run.career.offer.kind === 'usfa' ? 'scout_us_fa' : 'scout_major_go'); answer(run.career.offer.deals[run.deal]); sfx.stamp(true); shareUrl = ''; go('moved'); },
    toUsa() { go('usa'); }, usDeclare() { run.went = 'draft'; logStage(); run.press = { kind: 'us', teams: [], done: false }; run.bound = 'any'; track('scout_us_declare'); sfx.stamp(true); go('meet'); },
    toRaid() { go('raid'); }, raidAsk(el) { const r = run.result; USA.RAID.ask(r.raid, el.dataset.v, raidCtx()); r.heard = false; if (r.raid.last.ok) sfx.letter(); else sfx.miss(); go('raid'); }, raidNext() { run.result.heard = true; go('raid'); },
    raidYes() { track('scout_us_raid_yes'); joinRaid(); sfx.stamp(true); go('paper'); }, raidNo() { track('scout_us_raid_no'); sfx.stamp(false); go('usdeals'); },
    toUsDeals() { go('usdeals'); }, usSel(el) { run.us.sel = Number(el.dataset.v); go('usdeals'); }, toUsFocus() { go('usfocus'); }, toUsSpot() { run.us.said = 0; go('usspot'); },
    spotAsk(el) { const u = usScouts(), d = usPick(), lv = Number(el.dataset.v), ctx = usCtx(); if (u.said || spotLeft() <= 0 || !SPOT.menu(ctx, d).includes(lv)) return; const ok = SPOT.ask(ctx, d, lv, u.clubs.length); u.asked = (u.asked || 0) + 1; u.said = 1; track(ok ? 'scout_us_spot_ok' : 'scout_us_spot_ng'); if (ok) sfx.stamp(true); else sfx.miss(); go('usspot'); }, spotNext() { run.us.said = 0; go('usspot'); }, usFocus(el) { run.us.focus = el.dataset.v; go('usfocus'); },
    usTest() { const u = usScouts(), d = USA.test(usCtx(), u.test); track(d ? 'scout_us_test_ok' : 'scout_us_test_ng'); if (d) { u.clubs = [d]; u.passed = true; sfx.fanfare(); go('usdeals'); return; } u.failed = run.path.length; sfx.miss(); run.result = { kind: ROADS[run.stage] ? 'usfail' : 'ended', letters: run.result && run.result.letters || 0 }; go('result'); },
    usSign() { const u = usScouts(); track('scout_us_sign'); goUsa(u.clubs[u.sel || 0], u.focus); shareUrl = ''; sfx.stamp(true); go('usnews'); },
    toCall() { run.callSeen = true; run.yearsShown = run.career.call.i + 1; track('scout_us_callup'); shareUrl = ''; sfx.fanfare(); go('call'); },
    toWall() { go('wall'); }, wallGo(el) { const v = el.dataset.v; track(`scout_us_wall_${v}`); wallGo(v); sfx.stamp(true); go(v === 'home' ? 'letters' : 'career'); }, toCut() { go('cut'); }, cutHome() { track('scout_us_home'); goHome(run.career.cut); sfx.stamp(true); go('letters'); }, cutEnd() { endUsa(); go('career'); },
    toCareer() { go('career'); }, toLegend() { go('legend'); }, toResult() { go('result'); }, toFinish() { if (run.usDone && run.result && run.result.kind === 'ended' && !run.career) { run.career = run.usDone.career; run.result = run.usDone.result; run.season = run.career.first; run.careerDone = true; } go('finish'); },
    save() { saveRun(); },
    saveRecent(el) { const x = loadRecent().find(q => q.e && q.e.sid === el.dataset.v), l = loadSaved(); if (!x || l.some(q => q.sid === x.e.sid)) return; if (l.length >= SAVE_MAX) { toast(`保存は${SAVE_MAX}人までです。下の「保存した選手」から1人消してください`, 3200); return; } l.push(x.e); if (!store.set(SAVE_KEY, l)) { toast('このブラウザでは保存できませんでした'); return; } track('scout_save'); if (run && run.recentSid === x.e.sid) { run.savedSid = x.e.sid; save(); } go('collection'); toast(`保存しました（${l.length}/${SAVE_MAX}）`); }, swapSaved(el) { saveRun(el.dataset.v); },
    delSaved(el) { const l = loadSaved(), e = l.find(x => x.sid === el.dataset.v); if (e && confirm(`${e.name} を消しますか？`)) { store.set(SAVE_KEY, l.filter(x => x !== e)); go('collection'); } },
    resetScrap() { if (confirm('スクラップ帳の記録を消しますか？（保存した選手は消えません）')) { store.set(SCRAP_KEY, { teams1st: {}, badges: {}, routes: {}, pos1st: {}, n: 0 }); go('collection'); } },
    badgeTab(el) { badgeTab = el.dataset.v; $('badgeBox').innerHTML = badgeList(loadScrap()); },
    format(el) { shareFormat = el.dataset.v; document.querySelectorAll('[data-act=format]').forEach(b => b.classList.toggle('on', b === el)); renderShare(); },
    saveImage() { track('scout_image_save'); saveImage(); },
    postX() { track('scout_share_x'); window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText())}`, '_blank', 'noopener,noreferrer'); },
    copy() { if (navigator.clipboard) navigator.clipboard.writeText(shareText()).then(() => toast('投稿の文をコピーしました')).catch(() => {}); },
    again() { store.del(RUN_KEY); run = null; form.name = form.back = ''; form.backMine = false; go('setup1'); }
  };
  // いまの候補生と同じ設定（守備位置・投打・最初の武器）。名前はおまかせ
  const origOf = () => run.orig || run;
  function sameForm() { const o = origOf(), f = run.focus0 || run.focus; form = { ...form, mode: o.mode, position: o.position, hand: run.hand, focus: SC.FOCUS_WEAPONS[o.mode].some(w => w.key === f) ? f : 'any', name: '', back: '', backMine: false }; }
  // 前の版で途中だった候補生を、今の形に合わせる
  function migrate(o) {
    if (o && o.v === 3 && o.face === undefined && o.stage) o.face = (o.mode === 'pitcher' ? 24 : 0) + (o.seed || 0) % 24;
    if (o && o.screen === 'season') o.screen = 'career';
    if (o && o.two && o.two.rollDone === undefined) { o.two.rollDone = o.two.shown !== false; if (o.screen === 'grow2') o.screen = 'letters'; } // 二刀流の前の版
    if (o && [].concat(o.parts || [], o.before || [], o.rolled || []).some(x => x && x.like)) { store.del(RUN_KEY); return null; }
    if (o && o.swapMode === undefined) { o.swapMode = o.swapAll ? 'all' : o.swap ? 'pick' : 'none'; o.swapBest = o.swapMode; o.swapSet = !['roll', 'swap'].includes(o.screen); o.log = o.log || []; }
    return o;
  }
  document.addEventListener('click', e => {
    sfx.init();
    const el = e.target.closest('[data-act]');
    if (el) { if (el.disabled) return; if (!['drNext', 'drSkip', 'sound', 'start', 'declare'].includes(el.dataset.act)) sfx.tick(); ACT[el.dataset.act](el); return; }
    if (['roll', 'roll2', 'spark', 'letters', 'meet', 'draft', 'career'].includes(screen) && hurry && !e.target.closest('a')) hurry();
  });

  // ---------- はじめ ----------
  document.addEventListener('DOMContentLoaded', () => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    $('soundBtn').textContent = sfx.on ? '音 オン' : '音 オフ';
    const old = store.get(RUN_KEY);
    let sameTab = false; try { sameTab = sessionStorage.getItem(K('tab')) === '1'; sessionStorage.setItem(K('tab'), '1'); } catch (e) { /* 使えなくても続ける */ }
    const ready = fetch('data/gacha-players.json').then(r => { if (!r.ok) throw new Error('http-' + r.status); return r.json(); }).then(d => { data = window.GachaCore ? GachaCore.released(d) : d; realNames = Safety.buildRealNameSet(d.realNames || []); });
    if (old && old.v === 3 && sameTab && (VIEW[old.screen] || old.screen === 'season')) {
      // 読み直し・戻って来たとき：続きの画面から
      ready.then(() => { run = migrate(old); if (!run) { go('setup1'); return; } if (run.stage) { Engine.load().catch(() => {}); preloadPhotos(); } go(run.screen); }).catch(fail);
    } else { go('setup1'); ready.then(() => { if (screen === 'setup2') go('setup2'); }).catch(fail); }
    function fail(e) { console.error(e); $('app').innerHTML = '<div class="scout-paper sg-card"><p>選手のデータを読み込めませんでした。時間をおいて、もう一度開いてください。</p></div>'; }
  });
  window.ScoutApp = { get run() { return run; }, get screen() { return screen; }, get data() { return data; }, go, draftSteps, inquiry };
})();
