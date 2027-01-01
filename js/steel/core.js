// STEEL STAGE（試作）：遊びの計算。画面を持たない（node でも動く）
// ・時間は秒、長さは m。1/120秒ずつ進める。押した・離したは、その瞬間まで進めてから判定する
// ・いまの様子は S.b（体の場所と姿勢の種類）と meter()（操作の目安）で渡す。起きたことは S.ev に積む
(function (root) {
  'use strict';
  const DT = 1 / 120, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = clamp(t); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
  const BEST = 0.075, OK = 0.15; // 踏み切りの判定：ぴったりは前後 0.075秒（あわせて 0.15秒）、成功は前後 0.15秒

  // ---------- 挑戦者 ----------
  const TYPES = {
    speed: { name: 'スピード型', run: 1.09, win: 1.20, grip: 1.035, core: 1.0, a: [5, 2, 3], note: '足が速く、踏み切りの判定が広い。3rdでは握力が早く減る' },
    power: { name: '握力型', run: 0.90, win: 0.93, grip: 0.875, core: 0.92, a: [2, 5, 4], note: '3rdとFINALで握力が減りにくい。走り出しは重い' },
    all: { name: 'オールラウンダー', run: 1.01, win: 1.06, grip: 0.96, core: 0.85, a: [3, 3, 5], note: '苦手がなく、体幹が強い。迷ったらこれ' }
  };
  // ---------- コース。x0・x1：エリアの始まりと終わり ----------
  const STAGES = [
    { name: '1st STAGE', limit: 34, y: 0, end: 61, areas: [
      { id: 'plate', name: '三角屋根の浮き足場', x0: 3.2, x1: 12.2, how: '足が着く瞬間に押す。ずれると大きく傾く', act: '踏み切る' },
      { id: 'log', name: '回る丸太の丘', x0: 13.5, x1: 26.3, how: '登りは長押し、下りは離す', act: '登りで押す' },
      { id: 'arms', name: '回る腕と杭の道', x0: 28.3, x1: 35.3, how: '長押しで走り、腕が来る前に離して止まる', act: '走る' },
      { id: 'chain', name: '二段の滑走棒', x0: 37.0, x1: 47.4, how: '沈んだ時に長押しで棒へ。前に振れたら離し、また長押し', act: 'つかむ' },
      { id: 'wall', name: '反り返る壁', x0: 48.8, x1: 58.6, how: '長押しで走り、赤い線で離す。頂点でもう一度押す', act: '走る' } ] },
    { name: '2nd STAGE', limit: 41, y: 0, end: 42, areas: [
      { id: 'cling', name: '転がる丸太', x0: 2.5, x1: 8.6, how: '体が下になる間だけ長押しで、しがみつく', act: 'しがみつく' },
      { id: 'rung', name: '鉄棒の上り下り', x0: 11.2, x1: 13.9, how: '長押しで溜め、枠で離す。4段上り、隣へ、3段下る', act: '溜める' },
      { id: 'span', name: '床のない壁の間', x0: 15.3, x1: 21.9, how: '押すと右、離すと左。ランプが点いたら、揺れと逆へ寄せる', act: '右へ' },
      { id: 'belt', name: '逆走ベルト', x0: 24.3, x1: 31.9, how: '四つん這い。手をつく瞬間に押す。間隔はそろわない', act: '手を出す' },
      { id: 'door', name: '三枚の重い壁', x0: 33.6, x1: 39.4, how: '長押しで持ち上げ、線を越えたら離してくぐる', act: '持ち上げる' } ] },
    { name: '3rd STAGE', limit: 0, y: 2, end: 46, areas: [
      { id: 'cradle', name: '受けを渡る鉄棒', x0: 2.5, x1: 9.5, how: '前に振れた瞬間に押すと、棒ごと次の受けへ飛ぶ', act: '飛ぶ' },
      { id: 'pillar', name: '吊られた回る柱', x0: 11.9, x1: 17.0, how: '長押しでつかまり、枠で離して飛び、また長押し', act: 'しがみつく' },
      { id: 'ledge', name: '細い棚渡り', x0: 18.6, x1: 25.4, how: '長押しで横へ。切れ目は大きく振って前で押す', act: '横へ' },
      { id: 'edge', name: '指先の縁', x0: 27.0, x1: 32.0, how: '長押しで体を止め、枠で短く押して移る', act: '止める' },
      { id: 'pipe', name: '滑る鉄管', x0: 33.6, x1: 43.2, how: '前に振れる間だけ長押し、端では大きく振って飛ぶ', act: '振る' } ] },
    { name: 'FINAL STAGE', limit: 30, y: 0, end: 0, tower: 1, areas: [
      { id: 'face', name: '垂直の登り壁', x0: 0, x1: 7, how: '長押しで伸び上がり、赤い枠で離して次の突起へ', act: '伸びる' },
      { id: 'post', name: '塔の鉄棒', x0: 7, x1: 9.1, how: '長押しで溜め、赤い枠で離すと1段上がる', act: '溜める' },
      { id: 'rope', name: '最後の綱', x0: 9.1, x1: 19, how: '長押しで登り、離すと休む。握力を残して頂上へ', act: '登る' } ] }
  ];
  const PLATE = [3.2, 4.75, 6.65, 8.55, 10.45, 12.25], PZ = [0, 0.10, -0.10, 0.10, -0.10, 0], PY = [0, 0.10, 0.10, 0.10, 0.10, 0]; // 踏む場所
  const HUMP = [0, 4.1, 8.2, 12.8], HE = 12.8, UPK = [0.52, 0.48, 0.55], HILL = 1.12, SL = 0.40; // 丘の切れ目と、登りの割合
  const hill = s => { for (let i = 0; i < 3; i++) if (s < HUMP[i + 1]) { const L = HUMP[i + 1] - HUMP[i], f = clamp((s - HUMP[i]) / L), k = UPK[i], t = 0.09; return [f < k, HILL * (f < k - t ? f / (k - t) : f < k + t ? 1 + 0.03 * Math.cos((f - k) / t * Math.PI / 2) : (1 - f) / (1 - k - t)), HUMP[i] + L * k, HUMP[i + 1], i]; } return [false, 0, HE, HE, 2]; };
  const ARMS = [{ x: 30.0, P: 1.50, f: 0.2 }, { x: 31.9, P: 1.28, f: 0.65 }, { x: 33.8, P: 1.10, f: 0.4 }], ARMV = 3.0;
  const GLIDE = [{ a: 38.2, b: 41.3, y: 3.05, d: 0.35 }, { a: 42.7, b: 45.8, y: 2.85, d: 0.35 }], GL = { edge: 37.1, land: 47.5, T: 1.0, P: 1.30, hit: 0.34, hop: 0.92 }; // 滑走棒：a から b へ滑り、止まった後は P 秒ごとに前へ振れる
  const BELT = { x0: 24.3, x1: 31.9 }, ROPE0 = 9.1, LOGR = { a: 2.9, b: 8.3, ya: 1.62, yb: 1.05, r: 0.17 }, SPAN = { x0: 15.3, x1: 21.9, y: 0.6, up: 0.95 };
  // 鉄棒の段。c：溜める量、dx・dy：動く先
  const LAD = { x: 11.2, x2: 12.45, y0: 2.35, d: 0.38, s: [[0.52, 0, 1], [0.62, 0, 1], [0.50, 0, 1], [0.70, 0, 1], [0.82, 1.25, 0], [0.42, 0, -1], [0.52, 0, -1], [0.40, 0, -1]] }, POST = { x: 0, y0: 8.95, d: 0.42, s: [[0.50, 0, 1], [0.66, 0, 1], [0.46, 0, 1]] };
  // 登り壁の突起 [x, y, 左右]
  const HOLD = []; for (let k = 0, q = 3; k < 24; k++) { q = (q * 7 + 5) % 11; const s = k % 2 ? 1 : -1; HOLD.push([s * (0.13 + q * 0.020), 0.55 + k * 0.335, s]); }
  const WALL = { from: 48.8, line: 55.0, lip: 57.2, h: 4.2 };
  const DOOR = [{ x: 34.0, r: 1.0 }, { x: 36.0, r: 0.78 }, { x: 38.0, r: 0.62 }], DLINE = 0.74;
  const CK = 1.15; // 3rd の体幹の減りの強さ。体幹が35を切ると、握力の減りが速くなる（0で1.5倍）
  const K3 = 0.69; // 3rd の減りの強さ（全体）
  const CRADLE = [2.5, 4.2, 5.95, 7.75], HY = 4.45, PIL = [{ x: 11.9, P: 1.60, rot: 1 }, { x: 13.55, P: 1.24, drop: 0.62 }, { x: 15.2, P: 1.30, rot: 1 }], PR = 0.24, PF = 2.55; // 手の高さ
  const LEDGE = [[18.6, 20.0, 4.35], [20.95, 22.2, 4.62], [23.35, 24.5, 4.40]], GAPS = [0.58, 0.84], REACH = [0, 0.42, 0.62, 0.80, 0.92, 0.95];
  const EDGE = [27.0, 27.95, 28.85, 29.85, 30.75, 32.0], ETILT = [0, 1, 0, 1, 0]; // ETILT：体の重みで傾く縁
  const PIPE = { from: 33.6, rail: 40.8, land: 43.2, need: 0.84 };

  // ---------- 失敗の理由 → 次に効く攻略メモ・挑戦者のひと言 ----------
  const WHY = {
    early: ['ひと呼吸だけ待ってから', '足より先に、気持ちが出ちゃいました'], late: ['着くより少し早めに', 'あれ、と思った時にはもう遅れてました'],
    arm: ['腕が通り過ぎてから走り出す', '腕が来てるのは見えてたんです。足が止まらなかった'], grab: ['離したら、すぐ長押しで次の棒へ', '次の棒に触ったんですよ。触ったんだけどなあ'],
    slip: ['切り替えを、丘の頂点より少し早く', '丸太の上で、足だけ先に行きました'], loose: ['体が下へ回る前に、しがみつく', '回りすぎて、どっちが上か分からなくなりました'], stiff: ['体が上の間は、力を抜く', '最初から全力で抱いてたら、腕がパンパンです'],
    tilt: ['押しっぱなしにせず、細かく', '右に寄った、戻した、行きすぎた。それの繰り返しでした'], gust: ['ランプが点いたら、揺れと逆へ寄せて待つ', 'ランプは見えました。見えたけど、体が固まりました'],
    low: ['もう少し長く溜める', '引きつけが足りなくて、棒が掛かりませんでした'], over: ['溜めを短く', '力んじゃって、棒が跳ねました'], short: ['もう1回振ってから飛ぶ', '届くと思ったんです。本気で思ってました'],
    grip: ['休める所で、先に握力を戻しておく', '指が開いていくのが、自分で見えました'], rush: ['揺れが止まるまで待つ', '待てばよかった。分かってたのに、手が出ました'], time: ['迷わず次のエリアへ入る', '残り時間の音が聞こえてから、手が震えました'], gripf: ['綱は短く登って、こまめに休む', '上は見えてました。腕が上がらなかっただけです'], last: ['握力を少し残して、最後の2mへ', '指の先が、ボタンに当たった気がするんですよね']
  };

  function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // o：{ type, memo:{'0-1':{n,w}}, stage（練習の始まり）, seed }
  function make(o) {
    const T = TYPES[o.type] || TYPES.all, memo = o.memo || {}, R = rng(o.seed || 1);
    const S = { type: o.type, T, st: o.stage || 0, ar: 0, ph: 'intro', t: 0, now: 0, total: 0, times: [], grip: 100, core: 100, sweat: 1, chalk: 1, focus: 1, held: false, busy: 0, ev: [], b: { k: 'stand', x: 1.2, y: 0, z: 0, p: 0 }, A: null, slow: 1, out: null, good: 0, hits: 0 };
    const stage = () => STAGES[S.st], area = () => stage().areas[S.ar], ev = (k, v) => S.ev.push({ k, v, t: S.now });
    const note = () => memo[S.st + '-' + S.ar] || { n: 0 }, win = () => T.win * (1 + 0.03 * note().n) * S.focus, hard = () => S.st > 1;
    const judge = (e, w = 1) => { const a = Math.abs(e) / (win() * w), q = a <= BEST ? 2 : a <= OK ? 1 : 0; S.hits++; if (q === 2) S.good++; ev('judge', { q, e }); return q; };
    const drain = (g, c = 0) => { const k = (1 - 0.03 * note().n) * (S.st === 2 ? K3 : 1); S.grip -= g * (S.st === 3 ? 1 + (T.grip - 1) * 0.6 : T.grip) * S.sweat * k * (1 + 0.5 * clamp(1 - S.core / 35)); S.core = clamp(S.core - c * T.core * (S.st === 2 ? CK : k), 0, 100); if (S.grip <= 0) { S.grip = 0; return true; } return false; };

    // 片手ずつ休める場所：握力が戻る代わりに、体幹が減る。1か所につき cap 秒まで
    const rested = {}, left = (k, cap) => clamp(1 - (rested[k] || 0) / cap), resting = (k, cap) => { if ((rested[k] || 0) >= cap || S.grip >= 99 || S.core <= 1) return false; rested[k] = (rested[k] || 0) + DT; S.grip = Math.min(100, S.grip + 6.5 * DT); S.core = Math.max(0, S.core - 8 * T.core * DT); return true; };

    // ---------- 失敗・成功 ----------
    function fail(why, rem, how) { if (S.ph === 'fall' || S.ph === 'out') return; S.ph = 'fall'; S.fallT = 0; S.held = false; S.out = { stage: S.st, area: S.ar, name: area().name, why, rem: Math.max(0.1, Math.round(rem * 10) / 10), time: S.t, how: how || 'water' }; S.v0 = S.v0 || { x: 0.8, y: 0.6 }; S.fb = { ...S.b }; S.way = why === 'arm' ? 'arm' : S.b.k === 'crawl' ? 'roll' : ['bar', 'ledge', 'edge', 'pipe', 'glide', 'leap', 'reach', 'hug', 'cling', 'face', 'span'].includes(S.b.k) ? 'hand' : 'foot'; ev('fall', S.out); }
    function pass() { ev('area', { st: S.st, ar: S.ar }); S.focus = 1; if (S.ar + 1 < stage().areas.length) { S.ar++; S.chalk = 1; S.ph = 'move'; S.from = S.b.x; S.A = null; S.mt = 0; if (hard()) { S.core = clamp(S.core + 22, 0, 100); S.grip = clamp(S.grip + (stage().tower ? 0 : 9), 0, 100); } if (stage().tower) enter(); } else { S.ph = 'goal'; S.mt = 0; S.from = S.b.x; } }
    function goal() { S.times.push(S.t); S.ph = 'clear'; ev('clear', { st: S.st, t: S.t }); if (S.st === 3) { S.ph = 'out'; S.out = { stage: 3, area: 1, clear: true, time: S.t, rem: 0, name: area().name }; ev('win'); } }
    function enter() { S.ph = 'ready'; S.rt = 0; const a = area(); S.A = AREA[a.id](); S.A.start = S.now; ev('ready', { st: S.st, ar: S.ar }); if (S.held && S.ar && ['log', 'arms', 'wall', 'rung', 'door', 'post', 'rope'].includes(a.id)) { S.ph = 'go'; S.A.press(); } } // 押したまま次へ入ったら、そのまま始める

    // ---------- エリア ----------
    const AREA = {
      // 1st-1：着地のたびに押す。早すぎ・遅すぎは、もつれて遅れる。2回で落ちる
      plate() {
        const P = 0.57 / (0.6 + 0.4 * T.run); let i = -1, at = 0, done = true, slips = 0, from = 0, t0 = 0, dur = 1; S.b = { k: 'stand', x: 2.0, y: 0, z: 0, p: 0 };
        const miss = w => { slips++; if (slips > 1) { S.v0 = { x: 0.5, y: 1.3, z: 2.0 }; fail(w, PLATE[5] - S.b.x); return; } ev('stumble'); done = true; go(0.62); };
        const go = add => { from = i; t0 = at; dur = P * (1 - 0.012 * Math.min(5, S.chain || 0)) + add; i++; at = t0 + dur; if (i > 5) return; done = false; };
        return { press() { if (i < 0) { i = 0; from = -1; t0 = S.now; dur = 0.62 / T.run; at = t0 + dur; done = false; return; } const e = S.now - at; if (done || e < -0.36) return; done = true; const q = judge(e, i ? 1 : 2); if (q === 2) slips = 0; this.tl = [i, clamp(e / 0.15, -1.6, 1.6) + (e < 0 ? -0.15 : 0.15), S.now]; if (!q) return miss(e < 0 ? 'early' : 'late'); S.chain = q === 2 ? (S.chain || 0) + 1 : 0; this.q = q; },
          tick() {
            if (i < 0) return; const u = clamp((S.now - t0) / dur), a = from < 0 ? [2.0, 0, 0] : [PLATE[from], PZ[from], PY[from]], b = [PLATE[i], PZ[i], PY[i]], h = from < 0 ? 0 : 0.42 + dur * 0.28; S.b = { k: from < 0 ? 'run' : 'hop', x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], sm(u)), y: lerp(a[2], b[2], u) + h * 4 * u * (1 - u), p: from < 0 ? S.now * 2.4 : u, side: i % 2 ? 1 : -1, i, last: i === 5 };
            if (S.now >= at) { if (i === 5) { pass(); return; } if (done && this.q) { this.q = 0; go(0); } else if (!done && S.now > at + OK * win() * (i ? 1 : 2)) { done = true; S.b.x = PLATE[i]; judge(9); miss('late'); } else if (!done) S.b = { k: 'land', x: PLATE[i], z: PZ[i], y: PY[i], p: clamp((S.now - at) / 0.18), side: i % 2 ? 1 : -1, i }; }
          },
          meter: () => ({ t: 'notes', ghost: i < 0, list: i < 0 ? [1, 2, 3].map(k => ({ at: P * (k - (S.now / P) % 1) })) : [0, 1, 2, 3, 4].filter(k => k >= i && !(k === i && done)).map(k => ({ at: at + (k - i) * P - S.now })), best: BEST * win() * (i || done ? 1 : 2), ok: OK * win() * (i || done ? 1 : 2) }), next: () => (i < 0 ? 0 : Math.min(5, done ? i + 1 : i)), due: () => at - S.now, rem: () => PLATE[5] - S.b.x, x: () => S.b.x }; },
      // 1st-2：登りは押す、下りは離す。ずれた時間がたまると落ちる
      log() {
        let s = -0.5, slip = 0, v = 0; S.b = { k: 'stand', x: 13.5 - 0.5, y: 0, z: 0, p: 0 }; let on = false, bad = 0, nd = true;
        return { press() { on = true; }, tick() {
          if (!on) return; const [up, h, top, end] = hill(Math.max(0, s)), need = s < 0 ? true : up, tol = 0.20 * win(), edge = Math.min(Math.abs(s - top), Math.abs(s - end), Math.abs(s), ...HUMP.map(q => Math.abs(s - q))) < tol, ok = S.held === need || edge; v += ((ok ? 2.55 : 1.7) * (0.7 + 0.3 * T.run) - v) * DT * 7; s += v * DT; slip = clamp(slip + (ok ? -0.24 : 1) * DT, 0, 9); bad = ok ? 0 : bad + DT; nd = need; if (!ok && bad > 0.10 && !this.warned) { this.warned = 1; ev('stumble'); } if (ok) this.warned = 0;
          S.b = { k: s < 0 ? 'run' : 'log', x: 13.5 + s, y: h, z: 0, p: S.now * 2.6, v, slip: clamp(slip / SL), up: need }; if (slip > SL * win()) { S.v0 = { x: 0.5, y: 1.2, z: 2.1 }; fail('slip', HE - s); } else if (s >= HE) pass(); },
          meter: () => ({ t: 'bars', list: on ? HUMP.slice(0, 3).map((q, i) => ({ a: (q - s) / Math.max(1.6, v), b: (q + (HUMP[i + 1] - q) * UPK[i] - s) / Math.max(1.6, v) })) : [], slip: clamp(slip / (SL * win())), hold: S.held, need: nd }), rem: () => HE - Math.max(0, s), x: () => S.b.x }; },
      // 1st-3：長押しで走り、離すと止まる。回ってくる腕に払われると押し戻され、2回で落ちる
      arms() {
        let x = 28.15, v = 0, on = false, hits = 0, stun = 0; const T0 = S.now, near = a => { const f = (S.now - T0) / a.P + a.f, k = Math.round(f); return (k - f) * a.P; }; S.b = { k: 'stand', x, y: 0, z: 0, p: 0 }; const next = a => { const d = near(a); return d < -0.13 ? d + a.P : d; }; // next：その腕が道を通るまでの秒
        return { press() { on = true; }, near, tick() {
          if (!on) return; const go = S.held && S.now > stun; v += ((go ? ARMV * (0.7 + 0.3 * T.run) : 0) - v) * DT * (go ? 7 : 13); if (S.now < stun) v = -1.3 * clamp((stun - S.now) / 0.6); x = Math.max(28.1, x + v * DT); S.b = { k: S.now < stun ? 'hit' : v > 0.6 ? 'run' : 'wait', x, y: 0, z: S.now < stun ? 0.30 * Math.sin(Math.PI * clamp((stun - S.now) / 0.6)) : 0, p: S.now * 2.5, v: Math.max(2.7, v), s: clamp((stun - S.now) / 0.6) };
          if (S.now > stun) for (const a of ARMS) if (Math.abs(x - a.x) < 0.30 && Math.abs(near(a)) < 0.10 / Math.pow(win(), 0.6)) { hits++; ev('arm', hits); S.hits++; if (hits > 1) { S.v0 = { x: -0.5, y: 0.5, z: 1.9 }; fail('arm', 35.3 - x); return; } stun = S.now + 0.6; break; }
          if (x >= 35.3) { S.hits++; if (!hits) S.good++; pass(); } },
          meter: () => ({ t: 'arms', v: (x - 28.3) / 7.0, hold: S.held, list: ARMS.map(a => ({ x: (a.x - 28.3) / 7.0, at: next(a), P: a.P, past: x > a.x + 0.3 })) }), rem: () => 35.3 - x, x: () => S.b.x }; },
      // 1st-4：踏み台の沈みに合わせて跳び、棒にぶら下がって滑る。止まって前に振れた所で離し、次の棒をつかむ（長押し）
      chain() {
        let n = 0, ph = 'wait', t0 = S.now, lock = 0, cand = 0; const T0 = S.now, near = () => { const f = (S.now - T0 - 0.3) / GL.hop, k = Math.round(f); return (f - k) * GL.hop; }, peak = k => t0 + GL.T + GL.hit + k * GL.P, kOf = () => Math.max(0, Math.round((S.now - t0 - GL.T - GL.hit) / GL.P)); S.b = { k: 'hopping', x: GL.edge - 0.35, y: 0, z: 0, p: 0 };
        const ride = () => { const g = GLIDE[n], t = S.now - t0, u = clamp(t / GL.T), q = u * u * (1.5 - 0.5 * u), x = lerp(g.a, g.b, q), y = g.y - g.d * q, w = t - GL.T, sw = w < 0 ? -0.55 * sm(u * 1.6) : lerp(-0.55, 0.95, sm(w / GL.hit)) * (w < GL.hit ? 1 : 0) + (w >= GL.hit ? 0.95 * Math.cos((w - GL.hit) / GL.P * TAU) * Math.exp(-(w - GL.hit) * 0.10) : 0); return { k: 'glide', x, y, z: 0, sw, n, p: u }; };
        return { press() { if (ph === 'wait') { if (S.now < lock) return; const e = near(); S.hits++; if (Math.abs(e) <= 0.17 * win()) { if (Math.abs(e) < BEST * win()) S.good++; ev('judge', { q: Math.abs(e) < BEST * win() ? 2 : 1, e }); ph = 'up'; this.from = { ...S.b }; t0 = S.now; ev('takeoff'); } else { ev('judge', { q: 0, e }); lock = S.now + 0.45; ev('air'); } } },
          release() { if (ph !== 'ride') return; const k = kOf(), e = S.now - peak(k), q = judge(e, 1.15); if (q) { ph = 'fly'; t0 = S.now; cand = q; this.from = ride0; } else { S.v0 = { x: 1.3, y: 0.4 }; fail(e < 0 ? 'early' : 'late', GL.land - S.b.x); } },
          tick() {
            if (ph === 'wait') { const f = ((S.now - T0 - 0.3) / GL.hop % 1 + 1) % 1; S.b = { k: 'hopping', x: GL.edge - 0.35, y: 0.42 * Math.abs(Math.sin(f * Math.PI)) - 0.05, z: 0, p: f }; }
            else if (ph === 'up') { const u = clamp((S.now - t0) / 0.42), g = GLIDE[0]; S.b = { k: 'reach', x: lerp(GL.edge - 0.35, g.a, u), y: lerp(0, g.y - 1.95, sm(u)) + 0.25 * Math.sin(Math.PI * u), z: 0, p: u }; if (u >= 1) { if (S.held) { ph = 'ride'; t0 = S.now; ev('grab'); } else { S.v0 = { x: 0.8, y: -0.5 }; fail('grab', GL.land - S.b.x); return; } } }
            else if (ph === 'ride') { S.b = ride0 = ride(); if (S.now - t0 > GL.T + GL.P * 4) { S.v0 = { x: 0, y: 0 }; fail('late', GL.land - S.b.x); } }
            else if (ph === 'fly') { const D = n ? 0.56 : 0.50, u = clamp((S.now - t0) / D), f = this.from, g = GLIDE[1], tx = n ? GL.land : g.a, ty = n ? 0 : g.y - 1.95; S.b = { k: n ? 'fly' : 'reach', x: lerp(f.x + 0.45, tx, u), y: lerp(f.y - 1.70, ty, u) + (n ? 0.45 : 0.28) * 4 * u * (1 - u), z: 0, p: u }; if (u >= 1) { if (n) { ph = cand === 2 ? 'next' : 'edge'; t0 = S.now; ev('land', cand); } else if (S.held) { n = 1; ph = 'ride'; t0 = S.now; ev('grab'); } else { S.v0 = { x: 1.2, y: -1 }; fail('grab', GL.land - S.b.x); return; } } }
            else { const d = ph === 'edge' ? 0.70 : 0.12; S.b = { k: ph === 'edge' ? 'teeter' : 'land', x: GL.land, y: 0, z: 0, p: clamp((S.now - t0) / d) }; if (S.now - t0 > d) { pass(); return; } } this.n = n; this.riding = ph === 'ride'; },
          meter: () => (ph === 'wait' ? { t: 'notes', list: [0, 1, 2].map(k => ({ at: (Math.ceil((S.now - T0 - 0.3 - 0.17) / GL.hop) + k) * GL.hop + T0 + 0.3 - S.now })), best: BEST * win(), ok: 0.17 * win(), word: '長押し' } : ph === 'ride' ? { t: 'notes', list: [0, 1].map(k => ({ at: peak(Math.max(0, Math.ceil((S.now - t0 - GL.T - GL.hit) / GL.P - 0.12)) + k) - S.now })), best: BEST * win() * 1.15, ok: OK * win() * 1.15, word: '離す', up: 1 } : ph === 'up' || (ph === 'fly' && !n) ? { t: 'keep', hold: S.held } : { t: 'none' }), rem: () => GL.land - S.b.x, x: () => S.b.x }; },
      // 1st-4：長押しで加速、線で離して踏み切り、頂点で押して縁をつかむ。届かなければ滑り落ちて、やり直し
      wall() {
        let ph = 'set', u = 0, x = WALL.from, t0 = 0, q1 = 0, tries = 0; S.b = { k: 'set', x, y: 0, z: 0, p: 0 }; const back = w => { ph = 'slide'; t0 = S.now; tries++; this0.why = w; ev('slide'); }, top = () => 6.9 * (0.8 + 0.2 * T.run) * (1 - 0.02 * Math.min(4, tries)); let y = 0; const this0 = {
          press() { if (ph === 'set') { ph = 'run'; t0 = S.now; u = 0.8; } else if (ph === 'up') { const e = S.now - (t0 + 0.42); if (this.tap) return; this.tap = 1; const q = q1 ? judge(e, 1.33) : 0; if (q) { ph = 'hang'; t0 = S.now; ev('grab'); } else back(e < 0 ? 'early' : 'late'); } },
          release() { if (ph !== 'run') return; const e = (x - WALL.line) / Math.max(2, u); if (e < -0.5) { ph = 'brake'; t0 = S.now; return; } q1 = judge(e); ph = 'up'; t0 = S.now; this.tap = 0; this.x0 = x; ev('takeoff'); },
          tick() {
            if (ph === 'set') S.b = { k: 'set', x, y: 0, z: 0, p: 0 }; else if (ph === 'run') { u += (top() - u) * DT * 2.1; x += u * DT; if (x > WALL.line + u * OK * win()) { q1 = 0; judge(9); ph = 'up'; t0 = S.now; this.tap = 1; this.x0 = x; } S.b = { k: 'run', x, y: 0, z: 0, p: S.now * 2.9, v: u }; }
            else if (ph === 'brake') { u *= 1 - DT * 6; x += u * DT; S.b = { k: 'run', x: Math.min(x, WALL.line - 0.2), y: 0, z: 0, p: S.now * 2, v: u }; if (S.now - t0 > 0.5) { ph = 'back'; t0 = S.now; this.x0 = x; } }
            else if (ph === 'up') { const a = clamp((S.now - t0) / 0.42), h = q1 ? WALL.h - 1.55 : 1.6, f = Math.sin(a * Math.PI / 2); y = h * f; S.b = { k: 'wallrun', x: wallX(y, this.x0, a), y, z: 0, p: S.now * 3.0, a, near: q1 }; if (S.now > t0 + 0.42 + OK * win() * 1.33) back(q1 ? 'late' : this.why || 'late'); }
            else if (ph === 'slide') { const a = (S.now - t0) / 0.55; if (this.y0 === undefined) this.y0 = y; S.b = { k: 'slide', x: wallX(this.y0 * (1 - clamp(a) * clamp(a)), WALL.line + 0.3, 1), y: this.y0 * (1 - clamp(a) * clamp(a)), z: 0, p: clamp(a) }; if (a >= 1) { this.y0 = undefined; ph = 'back'; t0 = S.now; this.x0 = S.b.x; } }
            else if (ph === 'back') { const d = (this.x0 - WALL.from) / 8.2, a = clamp((S.now - t0) / d); x = lerp(this.x0, WALL.from, a); S.b = { k: 'run', x, y: 0, z: 0, p: S.now * 2.3, v: -5, back: 1 }; if (a >= 1) { x = WALL.from; ph = 'set'; u = 0; if (S.held) { ph = 'run'; t0 = S.now; u = 0.8; } } }
            else if (ph === 'hang') { const a = clamp((S.now - t0) / 0.95); S.b = { k: 'mantle', x: lerp(WALL.lip - 0.34, WALL.lip + 0.5, sm(a * 1.3 - 0.3)), y: lerp(WALL.h - 1.95, WALL.h, sm(a)), z: 0, p: a }; if (a >= 1) { S.b = { k: 'stand', x: WALL.lip + 0.5, y: WALL.h, z: 0, p: 0 }; pass(); } } this.ph = ph; },
          meter() { if (ph === 'run') return { t: 'notes', list: [{ at: -(x - WALL.line) / Math.max(2, u + (top() - u) * 0.5) }], best: BEST * win(), ok: OK * win(), word: '離す', up: 1 }; if (ph === 'up' && !this.tap) return { t: 'notes', list: [{ at: t0 + 0.42 - S.now }], best: BEST * win(), ok: OK * win() * 1.33, word: 'つかむ' }; return { t: 'none' }; }, rem: () => WALL.h - S.b.y, x: () => S.b.x, get tries() { return tries; } }; return this0; },
      // 2nd-1：丸太に抱きついて、レールを転がり下りる。体が下になる間だけ、強くしがみつく
      cling() {
        let t = 0, on = false, slip = 0, th = 0, bad = 0, nd = false; const W0 = 4.1, W1 = 7.4, D = 4.3, ang = q => W0 * q + (W1 - W0) * q * q / (2 * D), END = ang(D); S.b = { k: 'stand', x: 2.1, y: 0, z: 0, p: 0, reach: 1 }; // th：回った角度。0 で上、PI で真下
        const at = a => { const k = (W1 - W0) / (2 * D); return (-W0 + Math.sqrt(W0 * W0 + 4 * k * a)) / (2 * k); }; // その角度になる時刻
        const bars = () => { const L = []; for (let n = 0; n < 6; n++) { const a = at(TAU * n + Math.PI * 0.56), b = at(TAU * n + Math.PI * 1.44); if (a > D) break; if (b > t - 0.3) L.push({ a: a - t, b: Math.min(b, D) - t }); } return L; };
        return { press() { if (!on) { on = true; t = 0; ev('grab'); } }, tick() {
          if (!on) return; t += DT; th = ang(t); const m = ((th % TAU) + TAU) % TAU, need = m > Math.PI * 0.56 && m < Math.PI * 1.44, tol = 0.085 * win(), edge = bars().some(q => Math.abs(q.a) < tol || Math.abs(q.b) < tol), ok = S.held === need || edge || t < 0.25; nd = need; slip = clamp(slip + (ok ? -0.22 : need ? 1 : 0.55) * DT, 0, 9); bad = ok ? 0 : bad + DT; if (bad > 0.10 && !this.w) { this.w = 1; ev('slip'); } if (ok) this.w = 0;
          const u = clamp(th / END); S.b = { k: 'cling', x: lerp(LOGR.a, LOGR.b, u), y: lerp(LOGR.ya, LOGR.yb, u), z: 0, th, p: u, tight: S.held ? 1 : 0, slip: clamp(slip / 0.38) }; if (slip > 0.38 * win()) { S.b.y -= 0.9; S.v0 = { x: 1.0, y: 0.2 }; fail(need ? 'loose' : 'stiff', 8.6 - S.b.x); return; } if (t >= D) { S.hits++; if (slip < 0.05) S.good++; ev('land', 2); S.b = { k: 'land', x: 8.9, y: 0, z: 0, p: 0 }; pass(); } },
          meter: () => ({ t: 'bars', list: on ? bars() : [{ a: 0.55, b: 1.15 }], slip: clamp(slip / (0.38 * win())), hold: S.held, need: nd }), rem: () => 8.6 - S.b.x, x: () => S.b.x }; },
      // 2nd-2（FINAL-2も同じ仕組み）：溜めて離す。枠の場所は段ごとに違う。ずれると棒が傾き、続けて2回で落ちる
      rung() {
        const TW = stage().tower, RG = TW ? POST : LAD, N = RG.s.length, away = TW ? 1 : 0, pos = k => { let x = RG.x, y = RG.y0; for (let q = 0; q < k; q++) { x += RG.s[q][1]; y += RG.s[q][2] * RG.d; } return [x, y]; }; let i = 0, c = 0, ph = 'hang', t0 = 0, tilt = 0, from = 0; const w = () => win() * (tilt ? 0.92 : 1) * (TW ? 1 : 1.12); S.b = { k: 'bar', away, x: RG.x, y: RG.y0, z: 0, p: 0, c: 0, tilt: 0, i: 0 };
        return { press() { if (ph === 'hang' || ph === 'hop') this.want = 1; }, release() { this.want = 0; if (ph === 'load') this.go(); },
          go() { const e = c - RG.s[i][0], q = judge(e, w() / win()); from = i; t0 = S.now; ph = 'hop'; if (q) { i++; tilt = q === 2 ? 0 : tilt; ev('clang', q); } else { tilt++; if (e > 0) i++; ev('clang', 0); if (tilt > 1) { S.b.tilt = 2; S.v0 = { x: 0.2, y: -0.2 }; fail(e < 0 ? 'low' : 'over', this.rem()); } } },
          tick() { if (ph === 'load') { c += DT * 1.12; if (c > RG.s[i][0] + 0.42) { this.want = 0; this.go(); } } else if (ph === 'hop') { if (S.now - t0 > (from === i ? 0.44 : 0.30)) { if (i >= N) { ph = 'off'; t0 = S.now; } else ph = 'hang'; } } if (ph === 'hang' && this.want && S.held) { ph = 'load'; c = 0; }
            if (S.ph !== 'go' && S.ph !== 'ready') return; if (TW && ph !== 'off' && S.ph === 'go' && drain(1.9 * DT, 1.0 * DT)) { S.v0 = { x: 0, y: 0 }; fail('grip', this.rem()); return; } const E = pos(N);
            if (ph === 'off') { const a = clamp((S.now - t0) / (TW ? 0.5 : 0.7)); S.b = TW ? { k: 'rope', x: 0, y: lerp(E[1] - 2.0, ROPE0, a), z: 0, p: a, rest: 0 } : { k: a < 1 ? 'fly' : 'stand', x: lerp(E[0], 14.2, a), y: lerp(E[1] - 1.95, SPAN.y, a) + 0.35 * 4 * a * (1 - a), z: 0, p: a }; if (a >= 1) pass(); return; }
            const a = ph === 'hop' ? clamp((S.now - t0) / 0.24) : 1, A = pos(from), B = pos(i), stay = from === i; S.b = { k: 'bar', away, x: ph === 'hop' ? lerp(A[0], B[0], a) : B[0], y: ph === 'hop' ? (stay ? B[1] + 0.20 * Math.sin(a * Math.PI) : lerp(A[1], B[1], a) + (B[1] < A[1] ? 0.06 : 0.12) * Math.sin(a * Math.PI)) : B[1], z: 0, p: ph === 'hop' ? a : 0, c: ph === 'load' ? clamp(c / RG.s[Math.min(N - 1, i)][0] * (RG.s[i][2] < 0 ? 0.5 : 1), 0, 1.3) : 0, tilt, i, hop: ph === 'hop' ? (B[1] < A[1] ? 0.3 : 1) : 0 }; },
          meter: () => (ph === 'off' || i >= N ? { t: 'none' } : { t: 'charge', v: ph === 'load' ? c : 0, c: RG.s[i][0], best: BEST * w(), ok: OK * w(), max: 1.15, tilt, word: RG.s[i][1] ? '隣へ' : RG.s[i][2] < 0 ? '下りる' : '上がる', left: N - i }), rem: () => (TW ? 19 - pos(i)[1] + 1.95 : (N - i) * 0.38), x: () => S.b.x }; },
      // 2nd-3：床のない両壁に手足を突っ張って横へ。押すと右、離すと左。ランプの後に急な揺れ。最後は下へ落ちて着地
      span() {
        let s = 0, a = 0, w = 0, on = false, g = [[0.30, R() < 0.5 ? 1 : -1], [0.64, R() < 0.5 ? 1 : -1]], gi = 0, warn = 0, hitT = -9, off = 0; const L = SPAN.x1 - SPAN.x0; S.b = { k: 'stand', x: SPAN.x0 - 0.5, y: SPAN.y, z: 0, p: 0 };
        return { press() { on = true; }, tick() { if (!on) return; if (off) { const u = clamp((S.now - off) / 0.60); S.b = { k: u < 1 ? 'fly' : 'land', x: lerp(SPAN.x1, 23.0, u), y: lerp(SPAN.y + SPAN.up - 0.3, 0, u * u), z: 0, p: u }; if (u >= 1) { ev('land', 2); pass(); } return; } const f = s / L; if (gi < 2 && f > g[gi][0] && !warn) { warn = 1.0; ev('lamp', g[gi][1]); } if (warn > 0) { warn -= DT; if (warn <= 0) { w += g[gi][1] * 2.3; gi++; warn = 0; hitT = S.now; ev('gust'); } }
          w += (3.0 * a + (S.held ? 3.1 : -3.1)) * DT; w *= 1 - 1.5 * DT; a += w * DT; s += (0.45 + 1.05 * (1 - Math.abs(a))) * (0.75 + 0.25 * T.run) * DT; S.b = { k: 'span', x: SPAN.x0 + s, y: SPAN.y + SPAN.up, z: 0, p: s * 1.5, a, gust: S.now - hitT }; if (Math.abs(a) > 1.0 * (0.6 + 0.4 * win())) { S.v0 = { x: 0.5, y: 0.0, z: a > 0 ? 0.25 : -0.25 }; fail(S.now - hitT < 1.0 ? 'gust' : 'tilt', L - s); } else if (s >= L) { off = S.now; S.hits++; S.good++; } },
          meter: () => (off ? { t: 'none' } : { t: 'tilt', v: a, lim: 1, warn: warn > 0 ? g[gi][1] : 0, wt: warn }), rem: () => L - s, x: () => S.b.x }; },
      // 2nd-4：後ろへ流れる床を、四つん這いで進む。手をつく間隔は、そろわない
      belt() {
        const gaps = [1.05], R2 = [0.44, 0.56, 0.70, 0.88]; let prev = 0; for (let k = 0; k < 8; k++) { let g; do { g = R2[Math.floor(R() * 4)]; } while (g === prev || (prev === 0.44 && g === 0.44)); gaps.push(g); prev = g; } const N = gaps.length; let i = -1, at = 0, done = true, trip = 0, t0 = 0, hop = -9, x = BELT.x0 - 0.1, slow = -9; S.b = { k: 'stand', x, y: 0, z: 0, p: 0 }; const tot = gaps.reduce((a, b) => a + b, 0);
        const go = () => { i++; if (i < N) { at += gaps[i]; done = false; } else at += 0.45; }, miss = w => { trip++; slow = S.now; ev('stumble'); if (trip > 1) { S.v0 = { x: -0.9, y: 0.4, z: 1.7 }; fail(w, BELT.x1 - x); return true; } at += 0.55; return false; };
        return { press() { if (i < 0) { i = -1; at = S.now; t0 = S.now; go(); return; } if (done || i >= N) return; const e = S.now - at; if (e < -0.34) return; done = true; const q = judge(e); if (q) { hop = Math.max(S.now, at - 0.10); this.q = q; } else { miss(e < 0 ? 'early' : 'late'); } },
          tick() { if (i < 0) return; if (!done && S.now > at + OK * win()) { done = true; judge(9); if (miss('late')) return; } if (done && S.now >= at + 0.02) go(); if (i >= N && S.now >= at) { pass(); return; } const u = clamp((S.now - hop) / 0.30), sl = clamp(1 - (S.now - slow) / 0.5), v = (BELT.x1 - BELT.x0 + 0.1) / (tot + 0.45); x = clamp(x + (sl > 0 ? -1.5 * sl : v) * DT, BELT.x0 - 0.1, BELT.x1); if (i >= N) x = Math.max(x, lerp(x, BELT.x1, DT * 9)); S.b = { k: 'crawl', x, y: 0, z: 0, p: u, i, s: sl, belt: 1 }; },
          bars: () => (i < 0 ? [] : gaps.slice(i).reduce((a, g, k) => { a.push((k ? a[k - 1] : at - S.now) + (k ? g : 0)); return a; }, [])), meter: () => ({ t: 'notes', list: i < 0 || i >= N ? [] : gaps.slice(i, i + 4).reduce((a, g, k) => { a.push({ at: (k ? a[k - 1].at : at - S.now) + (k ? g : 0) }); return a; }, []).filter((q, k) => !(k === 0 && done)), best: BEST * win(), ok: OK * win() }), rem: () => BELT.x1 - x, x: () => S.b.x }; },
      // 2nd-5：持ち上げて、線を越えたら離してくぐる
      door() {
        let i = 0, h = 0, ph = 'lift', t0 = 0, fast = 0; S.b = { k: 'lift', x: DOOR[0].x - 0.42, y: 0, z: 0, p: 0, h: 0 };
        return { press() {}, release() { if (ph !== 'lift' || h <= 0.02) return; if (h >= DLINE) { const late = (h - DLINE) / (DOOR[i].r * 0.9); fast = late < 0.15; if (fast) S.good++; S.hits++; ev('judge', { q: fast ? 2 : 1, e: late }); ph = 'pass'; t0 = S.now; ev('slide2'); } else { ev('judge', { q: 0, e: -1 }); ev('clang', 0); ph = 'drop'; t0 = S.now; this.h0 = h; } },
          tick() { if (ph === 'lift') { if (S.held) h = Math.min(1.15, h + DOOR[i].r * (h < DLINE ? 1 : 0.55) * (T === TYPES.power ? 1.1 : 1) * DT); else h = Math.max(0, h - 1.4 * DT); S.b = { k: 'lift', x: DOOR[i].x - 0.42, y: 0, z: 0, p: 0, h, i }; } else if (ph === 'drop') { h = this.h0 * (1 - clamp((S.now - t0) / 0.3)); S.b = { k: 'lift', x: DOOR[i].x - 0.42, y: 0, z: 0, p: 0, h, i }; if (S.now - t0 > 0.5) ph = 'lift'; }
            else if (ph === 'pass') { const a = clamp((S.now - t0) / (fast ? 0.42 : 0.62)); S.b = { k: 'roll', x: lerp(DOOR[i].x - 0.42, DOOR[i].x + 0.9, a), y: 0, z: 0, p: a, h: h * (1 - a * a), i }; if (a >= 1) { h = 0; i++; if (i > 2) { S.b = { k: 'stand', x: DOOR[2].x + 0.9, y: 0, z: 0, p: 0 }; pass(); return; } ph = 'run'; t0 = S.now; } }
            else { const x0 = DOOR[i - 1].x + 0.9, x1 = DOOR[i].x - 0.42, a = clamp((S.now - t0) * 4.6 * T.run / (x1 - x0)); S.b = { k: 'run', x: lerp(x0, x1, a), y: 0, z: 0, p: S.now * 2.5, h: 0, i }; if (a >= 1) ph = 'lift'; } },
          meter: () => (ph === 'lift' || ph === 'drop' ? { t: 'lift', v: h, line: DLINE, max: 1.15, n: i } : { t: 'none' }), rem: () => 39.4 - S.b.x, x: () => S.b.x }; },
      // 3rd-1：棒を握って振り、前に振れた瞬間に押すと、棒ごと次の受けへ飛ぶ。ずれると片側だけ掛かり、続けて2回で落ちる
      cradle() {
        let i = 0, on = false, t0 = S.now, mv = -9, from = 0, lock = 0, tilt = 0, off = 0; const P = 1.20, N = CRADLE.length, next = () => t0 + Math.max(1, Math.round((S.now - t0) / P)) * P; S.b = { k: 'stand', x: 1.6, y: 2, z: 0, p: 0 };
        return { press() { if (!on) { on = true; t0 = S.now + 0.45; lock = S.now + 0.60; mv = S.now; from = -1; ev('grab'); return; } if (S.now < lock || S.busy > 0 || off) return; const e = S.now - next(); if (Math.abs(e) > 0.45) return; const q = judge(e, tilt ? 0.92 : 1); lock = S.now + 0.34; from = i; mv = S.now; if (!q) { tilt++; this.bad = e < 0 ? 'early' : 'late'; if (tilt > 1) { S.b.tilt = 2; S.v0 = { x: 0.7, y: 0.1 }; return fail(this.bad, 9.5 - CRADLE[i]); } if (drain(7.5, 7)) return fail('grip', 9.5 - CRADLE[i]); t0 = S.now + 0.20; return; } tilt = 0; drain(q === 2 ? 3.0 : 4.8, 2); i++; t0 = S.now + 0.16; if (i >= N) off = S.now; ev('air'); },
          tick() { if (!on) return; if (off) { const v = clamp((S.now - off) / 0.62); S.b = { k: 'fly', x: lerp(CRADLE[N - 1] + 0.3, 9.9, v), y: lerp(HY - 1.9, 2, v) + 0.3 * 4 * v * (1 - v), z: 0, p: v }; if (v >= 1) { ev('land', 2); pass(); } return; } if (drain(2.8 * DT, 1.2 * DT)) { S.v0 = { x: 0.3, y: 0 }; fail('grip', 9.5 - S.b.x); return; }
            const g = from < 0, u = clamp((S.now - mv) / (g ? 0.45 : 0.34)), stay = from === i, sw = Math.cos((S.now - t0) / P * TAU); if (u >= 1 && !this.c && !g) { this.c = 1; ev('clang', tilt ? 0 : 2); } if (u < 1) this.c = 0;
            S.b = g && u < 1 ? { k: 'reach', x: lerp(1.6, CRADLE[0], sm(u)), y: lerp(2, HY - 1.95, sm(u)), z: 0, p: u } : { k: 'bar', x: stay || g ? CRADLE[i] : lerp(CRADLE[from], CRADLE[i], u), y: HY + (u < 1 && !g ? (stay ? 0.10 : 0.20) * Math.sin(u * Math.PI) : 0), z: 0, sw: sw * 0.42, p: 0, c: 0, tilt, i, hop: u < 1 ? 0.35 : 0, fl: 1 }; },
          meter: () => (!on || off ? { t: 'none' } : { t: 'notes', list: [0, 1].map(k => ({ at: t0 + (Math.max(1, Math.ceil((S.now - t0 - OK) / P)) + k) * P - S.now })), best: BEST * win(), ok: OK * win() }), rem: () => 9.5 - S.b.x, x: () => S.b.x, bar: () => [i, from, tilt] }; },
      // 3rd-2：回る柱にしがみつき、印が前に来た時に離して次へ。2本目は、抱いた途端に沈む。ずれると低くつかまり、2回で落ちる
      pillar() {
        let n = 0, ph = 'set', t0 = S.now, low = 0, bad = 0, a = 0, y = PF, q = 2; S.b = { k: 'stand', x: 11.1, y: 2, z: 0, p: 0 }; const L = PIL.length, due = k => t0 + (PIL[n].rot ? (0.49 + k) * PIL[n].P + 0.20 : 0.62 + 0.55 * PIL[n].P + k * PIL[n].P), kn = () => Math.max(0, Math.round((S.now - due(0)) / PIL[n].P)), end = () => 17.0 - PIL[n].x;
        const hug = () => { const p = PIL[n], t = S.now - t0; a = p.rot ? -1.62 + Math.max(0, t - 0.20) / p.P * TAU : lerp(-1.5, 0.45, sm(t * 2.6)) + 0.24 * Math.cos((t - 0.62 - 0.55 * p.P) / p.P * TAU) * clamp((t - 0.5) * 2); const sink = p.drop ? p.drop * clamp((t - 0.26) / 0.20) * clamp((t - 0.26) / 0.20) : 0; y = PF - low * 0.42 - sink; S.b = { k: 'hug', x: p.x, y, z: 0, a, n, p: t, low, sink, tight: S.held ? 1 : 0 }; };
        return { press() { if (ph === 'set') { ph = 'up'; t0 = S.now; ev('takeoff'); } },
          release() { if (ph !== 'hug') return; const e = S.now - due(kn()); if (S.now - t0 < 0.5) return; q = judge(e); this.why = e < 0 ? 'early' : 'late'; this.f = { ...S.b }; ph = 'fly'; t0 = S.now; drain(q === 2 ? 2.6 : 4.4, 3); if (!q) bad++; },
          tick() {
            if (ph === 'set') return; if (ph === 'up') { const u = clamp((S.now - t0) / 0.42); S.b = { k: 'reach', x: lerp(11.1, PIL[0].x - 0.34, u), y: lerp(2, PF, sm(u)) + 0.18 * Math.sin(u * Math.PI), z: 0, p: u }; if (u >= 1) { ph = 'hug'; t0 = S.now; ev('grab'); } return; }
            if (ph === 'hug') { const g = S.now - t0; if (!S.held && g > 0.22 && S.busy <= 0) { S.v0 = { x: 0, y: -0.3, z: 0.4 }; hug(); S.b.x += Math.sin(a) * 0.3; S.b.z = Math.cos(a) * 0.3; fail('grab', end()); return; } if (PIL[n].drop && g > 0.44 && !this.sunk) { this.sunk = 1; ev('clang', 1); drain(5.5, 9); } if (drain(4.3 * DT, 1.5 * DT)) { S.v0 = { x: 0, y: 0, z: 0.3 }; fail('grip', end()); return; } hug(); if (g > 0.5 && S.now > due(4)) { S.v0 = { x: 0, y: 0, z: 0.3 }; fail('late', end()); } return; }
            if (ph === 'fly') { const last = n === L - 1, D = last ? 0.62 : 0.50, u = clamp((S.now - t0) / D), f = this.f, sx = f.x + Math.sin(f.a) * 0.34, sz = Math.cos(f.a) * 0.34, tx = last ? 17.35 : PIL[n + 1].x - 0.34, ty = last ? 2 : PF - (q ? 0 : 0.42); S.b = { k: last ? 'fly' : 'reach', x: lerp(sx, tx, u), y: lerp(f.y, ty, u) + 0.30 * 4 * u * (1 - u), z: lerp(sz, 0, u), p: u, kick: 1 }; if (bad > 1 && u > 0.82) { S.v0 = { x: 0.9, y: -0.8 }; fail(this.why, 17.0 - S.b.x); return; } if (u >= 1) { if (last) { ev('land', q); pass(); return; } n++; low = q ? 0 : 1; if (!q) { ev('slip'); drain(6, 6); } else ev('grab'); ph = 'hug'; t0 = S.now; } } },
          meter: () => (ph === 'hug' ? { t: 'notes', list: [0, 1].map(k => ({ at: due(Math.max(0, Math.ceil((S.now - due(0) - OK) / PIL[n].P)) + k) - S.now })), best: BEST * win(), ok: OK * win(), word: '離す', up: 1 } : ph === 'set' ? { t: 'none' } : { t: 'keep', hold: S.held }), rem: () => 17.0 - S.b.x, x: () => S.b.x, get n() { return n; }, get ph() { return ph; }, t0: () => t0 }; },
      // 3rd-3：棚を横へ。切れ目では、振るほど遠くへ届くが、待つほど握力が減る
      ledge() {
        let g = 0, x = LEDGE[0][0] + 0.15, ph = 'start', t0 = S.now, q = 0, from = 0, mvT = 0; const P = 1.20, seg = () => LEDGE[g], n = () => Math.max(0, Math.floor((S.now - t0) / P + 0.5)), reach = k => REACH[Math.min(5, Math.max(0, k))]; S.b = { k: 'stand', x: 18.0, y: 2, z: 0, p: 0 };
        const near = () => { const k = Math.max(1, Math.round((S.now - t0) / P)); return [S.now - (t0 + k * P), k]; };
        return { press() { if (ph === 'start') { ph = 'side'; mvT = S.now; ev('grab'); return; } if (ph !== 'swing' || S.busy > 0) return; const [e, k] = near(); if (Math.abs(e) > 0.42) return; const j = judge(e), r = reach(k) * (j === 2 ? 1.08 : j === 1 ? 0.97 : 0.60); drain(4, 3); this.r = r; from = x; t0 = S.now; ph = 'jump'; q = j; this.hit = r >= GAPS[g]; this.k = k; this.a = j ? 0 : e; ev('takeoff'); },
          tick() {
            if (ph === 'start') return; if (ph === 'side') { const mv = S.held && S.now - mvT > 0.25 && !S.busy; this.rs = !mv && g === 1 && !S.busy && resting('ledge', 4); if (!this.rs && drain((mv ? 6.4 : 3.2) * DT, (mv ? 1.6 : -2.6) * DT)) { S.v0 = { x: 0, y: 0 }; fail('grip', 25.4 - x); return; } if (mv) x += 1.18 * DT; const end = seg()[1] - 0.18; if (x >= end) { x = end; if (g === LEDGE.length - 1) { ph = 'off'; t0 = S.now; } else { ph = 'swing'; t0 = S.now; ev('edge', g); } } S.b = { k: 'ledge', x, y: seg()[2], z: 0, p: x * 2.2, sw: 0, mv: mv ? 1 : 0, g, rest: this.rs ? 1 : 0 }; }
            else if (ph === 'swing') { if (drain(4.4 * DT, 3.0 * DT)) { S.v0 = { x: 0, y: 0 }; fail('grip', 25.4 - x); return; } const k = (S.now - t0) / P, a = clamp(k / 4, 0.16, 1); S.b = { k: 'ledge', x, y: seg()[2] + my(g), z: 0, p: 0, sw: Math.cos(k * TAU) * a * 0.72, mv: 0, g }; }
            else if (ph === 'jump') { const d = LEDGE[g + 1], to = d[0] + 0.14, u = (S.now - t0) / 0.46, v = clamp(u); S.b = { k: 'leap', x: lerp(from, to, v), y: lerp(seg()[2], d[2] + my(g + 1), v) + 0.34 * 4 * v * (1 - v), z: 0, p: v, g }; if (u >= (this.hit ? 1 : 0.86)) { if (this.hit) { g++; x = to; ph = 'side'; mvT = S.now; drain(q === 2 ? 2.5 : 4.5, 4); ev('grab'); } else { S.v0 = { x: 0.5, y: 0.2 }; fail(!q ? (this.a < 0 ? 'early' : 'late') : 'short', (GAPS[g] - this.r) * 1.9 + 0.1); } } }
            else { const v = clamp((S.now - t0) / 0.7); S.b = { k: 'fly', x: lerp(x, 25.9, v), y: lerp(seg()[2] - 1.95, 2, v) + 0.3 * 4 * v * (1 - v), z: 0, p: v }; if (v >= 1) pass(); } },
          chalked() { if (ph === 'swing') { t0 = S.now - Math.max(0, n() - 1) * P; } }, meter() { if (ph !== 'swing') return ph === 'side' ? { t: 'go', v: (x - seg()[0]) / (seg()[1] - seg()[0]), hold: S.held, rest: g === 1 ? left('ledge', 4) : 0 } : { t: 'none' }; const k = Math.max(1, Math.ceil((S.now - t0 - OK) / P)); return { t: 'swing', at: t0 + k * P - S.now, per: P, best: BEST * win(), ok: OK * win(), reach: reach(k) * 0.97, top: reach(k) * 1.08, need: GAPS[g], k }; }, rem: () => 25.4 - x, x: () => S.b.x, get g() { return g; } }; },
      // 3rd-4：長押しで体を止める。揺れが枠に入った時に短く押すと、次の縁へ
      edge() {
        let i = 0, on = false, A = 0.5, f = 0, down = 0, mv = -9, from = 0, sv = 9; const s = () => A * Math.sin(f); S.b = { k: 'stand', x: 26.4, y: 2, z: 0, p: 0 };
        return { press() { if (!on) { on = true; mv = S.now; from = -1; down = -9; ev('grab'); return; } down = S.now; sv = Math.abs(s()); }, release() { if (!on || down < 0 || S.now - mv < 0.3 || S.busy > 0) return; if (S.now - down > 0.22) return; const v = sv, b = 0.30 * (0.5 + 0.5 * win()); if (v <= b) { const q = A < 0.34 ? 2 : 1; S.hits++; if (q === 2) S.good++; ev('judge', { q, e: 0 }); drain(q === 2 ? 3.4 : 5.4, 3); from = i; i++; mv = S.now; A = Math.min(1, A * 0.6 + 0.30 + R() * 0.16); ev('grab'); } else { S.hits++; ev('judge', { q: 0, e: 0 }); ev('slip'); A = Math.min(1.1, A + 0.22); if (drain(9, 9)) { S.v0 = { x: 0, y: 0 }; fail('rush', 32.0 - S.b.x); } } },
          tick() { if (!on) return; const lock = S.held && down > 0 && S.now - down > 0.12 && !S.busy; f += DT * 5.0; A = lock ? A * (1 - 1.55 * DT) : Math.min(1.05, A + (0.20 + 0.16 * (ETILT[i] || 0) + 0.10 * clamp(1 - S.core / 45) * 1.6) * DT); this.rs = !lock && !S.busy && i === 2 && S.now - mv > 0.4 && resting('edge', 3); if (!this.rs && drain((lock ? 6.6 : 3.2) * DT, (lock ? 4.0 : 2.0 + 5 * A) * DT)) { S.v0 = { x: 0, y: 0 }; fail('grip', 32.0 - S.b.x); return; } if (i >= 5) { const v = clamp((S.now - mv) / 0.7); S.b = { k: 'fly', x: lerp(EDGE[4], 32.4, v), y: lerp(HY - 1.95, 2, v) + 0.3 * 4 * v * (1 - v), z: 0, p: v }; if (v >= 1) pass(); return; }
            const u = clamp((S.now - mv) / 0.36), a = from < 0 ? 21.4 : EDGE[from]; S.b = { k: 'edge', x: lerp(a, EDGE[i], sm(u)), y: HY, z: 0, sw: s() * 0.42, p: u, mv: u < 1 ? 1 : 0, lock: lock ? 1 : 0, i, rest: this.rs ? 1 : 0 }; },
          chalked() { A = Math.min(1, A + 0.15); }, meter: () => (!on || i >= 5 ? { t: 'none' } : { t: 'calm', v: s(), A, band: 0.30 * (0.5 + 0.5 * win()), lock: S.held && S.now - down > 0.12, rest: i === 2 ? left('edge', 3) : 0 }), rem: () => 32.0 - S.b.x, x: () => S.b.x }; },
      // 3rd-5：前に振れる間だけ長押しして、管を進める。最後は振って飛ぶ
      pipe() {
        let x = PIPE.from, v = 0, on = false, f0 = 0, ph = 'ride', t0 = 0; const P = 1.2, P2 = 1.24; S.b = { k: 'stand', x: 32.9, y: 2, z: 0, p: 0 }; const fw = () => Math.sin((S.now - f0) / P * TAU) > 0;
        return { press() { if (!on) { on = true; f0 = S.now; ev('grab'); return; } if (ph !== 'swing' || S.busy > 0) return; const k = Math.max(1, Math.round((S.now - t0) / P2)), e = S.now - (t0 + k * P2); if (Math.abs(e) > 0.42) return; const j = judge(e), r = REACH[Math.min(5, k)] * 1.02 * (j === 2 ? 1.08 : j === 1 ? 0.97 : 0.60); this.r = r; this.j = j; this.e = e; this.hit = r >= PIPE.need; drain(4, 3); ph = 'jump'; t0 = S.now; ev('takeoff'); },
          tick() { if (!on) return; if (ph === 'ride') { const F = fw(), push = S.held && !S.busy; v += (push ? (F ? 2.9 : -2.6) : 0) * DT; v = Math.max(0, v * (1 - 0.62 * DT)); x += v * DT; this.rs = !push && !S.busy && x < PIPE.from + 0.5 && resting('pipe', 3); if (!this.rs && drain((push ? 5.0 : 3.1) * DT, (push && !F ? 9 : 1.6) * DT)) { S.v0 = { x: 0.3, y: 0 }; fail('grip', PIPE.land - x); return; } S.b = { k: 'pipe', rest: this.rs ? 1 : 0, x, y: HY, z: 0, sw: -Math.cos((S.now - f0) / P * TAU) * (0.22 + 0.10 * Math.min(1, v)), p: x * 3, v }; if (x >= PIPE.rail) { x = PIPE.rail; ph = 'swing'; t0 = S.now; ev('clang', 1); ev('edge', 3); } }
            else if (ph === 'swing') { if (drain(4.6 * DT, 3 * DT)) { S.v0 = { x: 0, y: 0 }; fail('grip', PIPE.land - x); return; } const k = (S.now - t0) / P2; S.b = { k: 'pipe', x, y: HY, z: 0, sw: Math.cos(k * TAU) * clamp(k / 4, 0.16, 1) * 0.72, p: x * 3, v: 0 }; }
            else { const u = (S.now - t0) / 0.66, w = clamp(u), to = this.hit ? PIPE.land + 0.4 : PIPE.land - (PIPE.need - this.r) * 2.6 - 0.25; S.b = { k: 'fly', x: lerp(x, to, w), y: lerp(HY - 1.95, 2, w) + 0.35 * 4 * w * (1 - w), z: 0, p: w, far: 1 }; if (this.hit ? u >= 1 : u >= 0.92) { if (this.hit) { ev('land', 2); pass(); } else { S.v0 = { x: -0.5, y: -1 }; fail(!this.j ? (this.e < 0 ? 'early' : 'late') : 'short', PIPE.land - S.b.x); } } } this.px = x; },
          chalked() { if (ph === 'swing') t0 = S.now - Math.max(0, Math.floor((S.now - t0) / P2) - 1) * P2; }, meter() { if (!on) return { t: 'none' }; if (ph === 'ride') { const q = (S.now - f0) / P, k = Math.floor(q); return { t: 'bars', list: [0, 1, 2].map(i => ({ a: (k + i - q) * P, b: (k + i + 0.5 - q) * P })), hold: S.held, need: fw(), slip: 0, go: (x - PIPE.from) / (PIPE.rail - PIPE.from), rest: x < PIPE.from + 0.5 ? left('pipe', 3) : 0 }; } if (ph !== 'swing') return { t: 'none' }; const k = Math.max(1, Math.ceil((S.now - t0 - OK) / P2)), r = REACH[Math.min(5, k)] * 1.02; return { t: 'swing', at: t0 + k * P2 - S.now, per: P2, best: BEST * win(), ok: OK * win(), reach: r * 0.97, top: r * 1.08, need: PIPE.need, k }; }, rem: () => PIPE.land - S.b.x, x: () => S.b.x }; },
      // FINAL-1：垂直の壁の突起を、伸び上がってつかみ直していく
      face() {
        let y = 0, c = 0, ph = 'set', t0 = 0, n = 0, from = 0, to = 0; const CL = [0.42, 0.33, 0.52, 0.38, 0.55, 0.31, 0.47, 0.36, 0.50, 0.42, 0.33, 0.52]; let C0 = CL[0]; S.b = { k: 'face', x: 0, y: 0, z: 0, p: 0, c: 0 };
        return { press() { this.want = 1; }, release() { this.want = 0; if (ph === 'load') this.go(); }, go() { const e = c - C0, q = judge(e), g = q === 2 ? 1.06 : q === 1 ? 0.84 : e < 0 ? 0.36 : -0.22; if (e > 0 && !q) { ev('slip'); drain(5, 5); } drain(1.1, 1.4); C0 = CL[Math.min(CL.length - 1, n + 1)]; from = y; to = Math.max(0, y + g); t0 = S.now; ph = 'step'; n++; ev(q ? 'step' : 'slip'); },
          tick() { if (!this.want && ph === 'set' && !n) { S.b = { k: 'face', x: 0, y, z: 0, p: 0, c: 0, n }; return; } if (drain(1.5 * DT, 1.1 * DT)) { fail('grip', 19 - y); return; } if (ph === 'set' && this.want && S.held) { ph = 'load'; c = 0; } if (ph === 'load') { c += DT; if (c > C0 + 0.38) { this.want = 0; this.go(); } } else if (ph === 'step') { const a = clamp((S.now - t0) / 0.17); y = lerp(from, to, sm(a)); if (a >= 1) { ph = 'set'; if (y >= 7) { y = 7; pass(); return; } } } S.b = { k: 'face', x: 0, y, z: 0, p: ph === 'step' ? clamp((S.now - t0) / 0.17) : 0, c: ph === 'load' ? clamp(c / C0, 0, 1.4) : 0, n }; },
          meter: () => ({ t: 'charge', v: ph === 'load' ? c : 0, c: C0, best: BEST * win(), ok: OK * win(), max: 0.85, tilt: 0 }), rem: () => 19 - y, x: () => y }; },
      post() { return AREA.rung(); },
      // FINAL-3：登るほど、握り続けるほど減る。離すと足で綱を挟んで休む
      rope() {
        let y = ROPE0, hT = 0, rT = 0, last = null; S.b = { k: 'rope', x: 0, y, z: 0, p: 0 };
        return { press() { hT = 0; if (last) { if (last.done) return; last.done = 1; const q = judge(S.now - last.at, 1), L = 19 - y; last.ok = q === 2 || (q === 1 && L <= 1.35); last.t = S.now; S.slow = 1; ev('takeoff'); } }, release() { rT = 0; },
          tick() {
            if (last) { if (!last.done && S.now > last.at + OK * win()) { last.done = 1; last.ok = false; last.t = S.now; S.slow = 1; } if (last.done) { const a = clamp((S.now - last.t) / 0.34); S.b = { k: 'rope', x: 0, y: last.ok ? lerp(y, 19, sm(a)) : y + 0.25 * sm(a), z: 0, p: y * 1.6, lunge: a }; if (a >= 1) { if (last.ok) { S.b.y = 19; pass(); } else { S.v0 = { x: 0, y: 0 }; fail('last', 19 - y - 0.25, 'rope'); } } } else S.b = { k: 'rope', x: 0, y, z: 0, p: y * 1.6, shake: 1, lunge: 0 }; return; }
            const near = 19 - y < 3.2, up = S.held && !S.busy; if (up) { hT += DT; y += (2.15 * Math.exp(-hT * 0.95) + 0.28) * (0.9 + 0.1 * T.run) * DT; } else { rT += DT; if (rT > 0.16 && rT < 9) S.grip = Math.min(100, S.grip + (near ? 3.0 : 5.5) * DT); }
            const empty = up ? drain((10.9 + 19.5 * hT) * (near ? 1.55 : 1) * DT, 2 * DT) : false; if (near && !this.near) { this.near = 1; ev('near'); }
            if (y >= 19) { y = 19; S.b.y = y; pass(); return; } if (empty) { if (19 - y <= 2.2) { last = { at: S.now + 0.62, done: 0 }; S.slow = 0.55; ev('last'); } else { S.v0 = { x: 0, y: 0 }; fail('gripf', 19 - y, 'rope'); } return; }
            S.b = { k: 'rope', x: 0, y, z: 0, p: y * 1.6, up: up ? 1 : 0, rest: up ? 0 : clamp(rT / 0.25), shake: near ? 1 : 0, hT }; },
          meter: () => (last ? { t: 'notes', list: last.done ? [] : [{ at: last.at - S.now }], best: BEST * win(), ok: OK * win(), word: '伸ばす' } : { t: 'climb', v: (y - ROPE0) / (19 - ROPE0), hold: S.held, hT: S.held ? hT : 0, left: 19 - y }), rem: () => 19 - y, x: () => y, get y() { return y; } }; }
    };
    let ride0 = null; const my = g => (g === 2 ? 0.10 * Math.sin(S.now * 2.1) : 0);
    function wallX(y, x0, a) { const r = 3.0, yy = Math.min(y, r); const c = WALL.line + 0.4 + Math.sqrt(Math.max(0, r * r - (r - yy) * (r - yy))) * 0.60; return lerp(x0, Math.min(c, WALL.lip - 0.15), clamp(a * 1.6)); }

    // ---------- 1コマ ----------
    function tick() {
      S.now += DT; if (S.ph === 'fall') { S.fallT += DT; const f = S.fallT, v = S.v0, B = S.fb; if (S.out.how === 'rope') S.b = { ...B, k: 'rope', slide: 1, y: Math.max(0.4, B.y - 4.2 * f * f) }; else { const Y = (B.k === 'hang' || B.k === 'ledge' || B.k === 'edge' || B.k === 'pipe' || B.k === 'glide' || B.k === 'bar' || B.k === 'leap' ? B.y - 1.95 : B.k === 'crawl' ? B.y - 0.42 : B.y), y = Y + v.y * f - 4.9 * f * f; S.b = { k: 'fall', way: S.way, x: B.x + v.x * f, y, z: (B.z || 0) + (v.z || (B.z ? 0 : 0.5)) * f, p: f, wet: y < -1.5 }; if (y < -1.5 && !S.splashed) { S.splashed = 1; ev('splash', { x: S.b.x, z: S.b.z }); } } if (f > 2.2) { S.ph = 'out'; ev('out', S.out); } return; }
      if (S.ph === 'ready' || S.ph === 'go' || S.ph === 'move' || S.ph === 'goal') { const L = stage().limit; if (!(S.ph === 'ready' && S.st === 3 && !S.clock)) S.t += DT; if (L && S.t >= L) { S.t = L; S.ph = 'out'; S.out = { stage: S.st, area: S.ar, name: area().name, why: 'time', rem: Math.max(0.1, Math.round((S.A ? S.A.rem() : area().x1 - S.b.x) * 10) / 10), time: S.t, how: 'time' }; ev('timeup', S.out); return; } if (L) { const r = L - S.t; if (r < 10 && Math.ceil(r) !== S.lastSec) { S.lastSec = Math.ceil(r); ev('sec', S.lastSec); } } if (hard() && !stage().tower) S.sweat = Math.min(1.9, S.sweat + 0.0125 * DT * (S.ph === 'go' ? 1 : 0)); if (stage().tower && S.ph === 'go') S.sweat = Math.min(1.9, S.sweat + 0.022 * DT); }
      if (S.busy > 0) { S.busy -= DT; if (S.busy <= 0) { S.busy = 0; chalkDone(); } }
      if (S.ph === 'ready' || S.ph === 'go') { S.A.tick(); return; }
      if (S.ph === 'move') { const a = area(), to = { plate: 2.0, log: 13.0, arms: 28.15, chain: GL.edge - 0.35, wall: WALL.from, cling: 2.1, rung: 10.3, span: SPAN.x0 - 0.5, belt: BELT.x0 - 0.1, door: DOOR[0].x - 0.42, cradle: 1.6, pillar: 11.1, ledge: 18.0, edge: 26.4, pipe: 32.9 }[a.id], sp = hard() ? 1.7 : 4.9 * T.run, y = S.st === 2 ? 2 : a.id === 'span' ? SPAN.y : 0; S.mt += DT; const x = Math.min(to, Math.max(S.b.x, S.from) + sp * DT); S.b = { k: hard() ? 'walk' : 'run', x, y, z: 0, p: S.now * (hard() ? 1.1 : 2.5), v: sp }; if (x >= to) enter(); return; }
      if (S.ph === 'goal') { const E = { 0: 59.0, 1: 41.0, 2: 44.6, 3: 0 }[S.st], y = { 0: WALL.h, 1: 0, 2: 2, 3: 19 }[S.st]; if (S.st === 3) { S.mt += DT; S.b = { k: 'buzz', x: 0, y, z: 0, p: clamp(S.mt / 0.5) }; if (S.mt > 0.5) goal(); return; } const sp = hard() ? 2.4 : 5.0 * T.run, x = Math.min(E, S.b.x + sp * DT); S.b = { k: x < E ? 'run' : 'buzz', x, y, z: 0, p: x < E ? S.now * 2.4 : clamp((S.mt += DT) / 0.28), v: sp }; if (x >= E && S.mt > 0.28) goal(); }
    }
    function chalkDone() { if (hard()) { const safe = S.ph === 'ready'; S.grip = clamp(S.grip + (safe ? 9 : 17), 0, 100); S.sweat = 1 + (S.sweat - 1) * 0.3; if (!safe) S.core = clamp(S.core - 6, 0, 100); else S.core = clamp(S.core + 8, 0, 100); } else S.focus = 1.28; ev('chalked'); }

    const api = {
      S, STAGES, stage, area, note, win,
      advance(sec) { let n = Math.max(0, sec) * S.slow + (S.rest || 0), k = Math.floor(n / DT + 1e-6); S.rest = n - k * DT; if (k > 60) k = 60; for (let i = 0; i < k; i++) tick(); },
      go() { if (S.ph === 'intro') { S.now = 0; S.t = 0; S.ar = 0; S.chalk = 1; enter(); S.clock = 1; ev('start'); } }, // スタートの合図
      next() { if (S.ph !== 'clear') return; S.total += S.times[S.times.length - 1]; S.st++; S.ar = 0; S.t = 0; S.ph = 'intro'; S.A = null; S.grip = 100; S.core = 100; S.sweat = 1; S.focus = 1; S.lastSec = 0; S.b = { k: 'stand', x: S.st === 3 ? 0 : 1.2, y: S.st === 2 ? 2 : 0, z: 0, p: 0 }; },
      press() { if (S.held) return; S.held = true; if (S.busy > 0) return; if (S.ph === 'ready') { S.ph = 'go'; S.clock = 1; } if (S.ph === 'go') S.A.press(); },
      release() { if (!S.held) return; S.held = false; if (S.busy > 0) return; if (S.ph === 'go' && S.A && S.A.release) S.A.release(); },
      warp(ar) { S.ar = ar; S.ph = 'intro'; S.chalk = 1; enter(); S.clock = 1; }, // 練習：途中のエリアから
      canChalk() { if (S.chalk < 1 || S.busy > 0 || S.held) return false; if (!hard()) return S.ph === 'ready'; if (S.ph === 'ready') return S.st === 2; if (S.ph !== 'go') return false; return ['bar', 'ledge', 'edge', 'pipe', 'rope'].includes(S.b.k) && !S.b.mv && !(S.b.lunge !== undefined); },
      chalk() { if (!api.canChalk()) return false; S.chalk--; S.busy = hard() ? 1.15 : 0.85; if (S.A && S.A.chalked) S.A.chalked(); ev('chalk'); return true; },
      meter() { return S.ph === 'go' || S.ph === 'ready' ? S.A.meter() : { t: 'none' }; },
      rem() { return S.A ? S.A.rem() : 0; }, take() { const e = S.ev; S.ev = []; return e; }, why: k => WHY[k] || WHY.early,
      // 比べるための数（大きいほど先まで行った）
      score() { const o = S.out; if (!o) return 0; if (o.clear) return 1e6 - S.total - o.time; if (o.stage === 3) return 3000 + clamp((19 - o.rem) / 19) * 299; const a = STAGES[o.stage].areas[o.area], L = a.x1 - a.x0; return o.stage * 1000 + o.area * 100 + clamp(1 - o.rem / L) * 99; }
    };
    if (S.st === 2) S.b.y = 2; if (S.st === 3) S.b = { k: 'stand', x: 0, y: 0, z: 0, p: 0 };
    return api;
  }
  root.SteelCore = { make, TYPES, STAGES, WHY, DT, GEO: { PLATE, PZ, PY, HUMP, UPK, HILL, hill, ARMS, GLIDE, GL, BELT, LAD, POST, LOGR, SPAN, ROPE0, WALL, DOOR, DLINE, CRADLE, HY, PIL, PR, PF, LEDGE, EDGE, ETILT, PIPE, HOLD } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SteelCore;
})(typeof window !== 'undefined' ? window : globalThis);
