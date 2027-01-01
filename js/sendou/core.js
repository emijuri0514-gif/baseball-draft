// 扇動者（試作）：計算の土台。画面のことは知らない（描くのは js/sendou/crowd.js と stage.js）
// ・客席は、球場をぐるりと囲む輪（COLS 席 × ROWS 段）。1席ずつ「乗り」e を持ち、まわりの席から伝わる（興奮しやすい媒質の考え方。ウェーブの研究と同じ）
// ・同じ種（seed）なら、同じ試合になる
(function (root) {
  'use strict';
  const COLS = 880, ROWS = 34, SEC = 40, WALK = 14, N = COLS * ROWS; // SEC 席ごとに階段。WALK 段目は、横に歩ける通路
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, mod = (a, n) => ((a % n) + n) % n;
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---------- 球場の形（単位 m）。本塁が原点、x は一塁側、-z が中堅。客席は [0, CZ] を中心にした輪 ----------
  const CZ = -52, R0 = 73, DEPTH = 0.84;
  const wallH = th => lerp(1.5, 3.6, clamp((Math.abs(th) - 1.05) / 0.5)); // 内野は低い柵、外野は高い壁
  const RISE = Array.from({ length: ROWS + 1 }, (_, r) => { let y = 0; for (let i = 0; i < r; i++) y += i === WALK ? 0.9 : 0.36 + i * 0.0055; return y; }); // 上の段ほど急になる。通路の後ろは、壁1枚ぶん高い
  const thetaOf = col => { const t = (col + 0.5) / COLS * Math.PI * 2; return t > Math.PI ? t - Math.PI * 2 : t; };
  const radiusOf = row => R0 + 0.55 + row * DEPTH;
  function seatPos(col, row, out = [0, 0, 0]) { const th = thetaOf(mod(col, COLS)), r = radiusOf(row), i = clamp(Math.floor(row), 0, ROWS), y = lerp(RISE[i], RISE[Math.min(ROWS, i + 1)], row - i); out[0] = Math.sin(th) * r; out[1] = wallH(th) + y; out[2] = CZ + Math.cos(th) * r; return out; }
  const isAisle = col => mod(col, SEC) < 2, secOf = col => Math.floor(mod(col, COLS) / SEC);
  // 区画：10・11 はスコアボード（席なし）。ビジター応援席は左翼側
  const BOARD = [10, 11], VISIT = [12, 13, 14], CHEER = [7, 8]; // CHEER：右翼の応援団

  // ---------- 観客の6種類 ----------
  // th：乗るまでの線（低いほど乗りやすい）、emit：まわりへの伝わりやすさ、cool：冷める速さ、risk：近くで騒いだときに係員へ知らせやすいか
  const TYPES = [
    { key: 'easy', name: 'ノリのいい人', th: 0.30, emit: 1.25, cool: 0.9, risk: 0 },
    { key: 'plain', name: 'ふつうの人', th: 0.44, emit: 1, cool: 1, risk: 0.2 },
    { key: 'cold', name: '腕組みの人', th: 0.70, emit: 0.45, cool: 1.5, risk: 0.7 },
    { key: 'ultra', name: '応援団', th: 0.36, emit: 1.8, cool: 0.55, risk: 0 },
    { key: 'drunk', name: '酔っぱらい', th: 0.28, emit: 1.4, cool: 0.7, risk: 0.5 },
    { key: 'kid', name: '子ども', th: 0.20, emit: 0.9, cool: 1.9, risk: 0.1 }
  ];
  const T = Object.fromEntries(TYPES.map((t, i) => [t.key, i]));
  const ACT = { idle: 0, clap: 1, cheer: 2, towel: 3, fold: 4, shout: 5, wave: 6, boo: 7 };

  // ---------- 道具 ----------
  const ITEMS = {
    mega: { name: 'メガホン', say: '声がよく届く' }, drum: { name: '太鼓', say: '手拍子が大きく広がる' }, flag: { name: '旗', say: '立って振ると、遠くまで見える' },
    balloon: { name: '風船', say: '1回だけ。いっせいに飛ばす' }, mic: { name: 'マイク', say: '1回だけ。球場じゅうに声が届く' }
  };
  // k：まわりから伝わる強さ（熱いほど強い）、tire：乗り続けたときの疲れ（1秒あたり）
  const KIND = ['', 'clap', 'voice', 'tool'];
  const TUNE = { k: 1.9, kh: -0.011, lv: 0.02, tire: 0.034, tk: 0.62, rest: 0.05, hr: 0.21, brawl: 0.19, call: 0.16, loc: 0.3, wn: 0.34, wg: 0.012, wd: 0.0012, mood: 0.007, gu: 0.0056, gd: 0.0045, gp: 0.11, gt: 0.36, rw: 0.5, vr: 12, ah: 0.72, av: 1 }; // g*：拍がそろい続けるほど、球場ぜんたいが乗りやすくなる;
  const LV = [0, 12, 28, 46, 66, 84]; // 熱量で増える：1 静める／2 ウェーブ／3 タオル／4 大合唱／5 なだれ込み
  const GAME = 240, HALF = 40, WARN = 5; // 7回表から9回裏まで、40秒ずつ

  function create(opt = {}) {
    const seed = opt.seed === undefined ? 1 : opt.seed, rnd = rng(seed * 7919 + 3);
    const OF = opt.of || ROWS, rowsAt = c => { const k = secOf(c); return k >= 6 && k <= 15 ? OF : ROWS; };
    const g = { seed, t: 0, over: null, heat: 0, peak: 0, alert: 0, tension: 0, groove: 0, cap: 0.35, level: 0, mood: 0, boo: 0, moved: 0, laps: 0, stopT: 0, cues: [], waves: [], beat: 0, bpm: 118, streak: 0, best: 0, item: null, used: {}, stand: 0, charge: -1, fresh: [], by: { clap: 0, voice: 0, tool: 0, wave: 0, near: 0 }, off: 0, cool: { voice: 0, hush: 0, wave: 0, item: 0 }, loud: 0, hidden: 0, warn: 0, warnT: 0, aw: null, near: 999 };
    const type = g.type = new Uint8Array(N), team = g.team = new Uint8Array(N), on = g.on = new Uint8Array(N); // team：0 ホーム・1 ビジター・2 どちらでもない
    const e = g.e = new Float32Array(N), s = g.s = new Float32Array(N), amt = g.amt = new Float32Array(N), act = g.act = new Uint8Array(N), tire = new Float32Array(N), imp = new Float32Array(N), mine = g.mine = new Float32Array(N), once = g.own = new Uint8Array(N), how = new Uint8Array(N), wv = new Float32Array(N), hushT = new Float32Array(N), low = new Float32Array(N), RS = new Float32Array(N), joy = new Float32Array(N), EM = TYPES.map(t => t.emit);
    const near = new Uint8Array(COLS), src = new Float32Array(N), blur = new Float32Array(N), tmp = new Float32Array(N), srcM = new Float32Array(N), blurM = new Float32Array(N), ths = new Float32Array(N), lag = new Float32Array(N);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c, k = secOf(c), u = rnd();
      on[i] = !BOARD.includes(k) && !isAisle(c) && r !== WALK && r < rowsAt(c) && rnd() < (VISIT.includes(k) ? 0.9 : k >= 8 && k <= 13 ? 0.9 : 0.95) ? 1 : 0;
      team[i] = VISIT.includes(k) ? (rnd() < 0.93 ? 1 : 2) : rnd() < (CHEER.includes(k) ? 0.95 : 0.7) ? 0 : 2;
      type[i] = CHEER.includes(k) && r < WALK && u < 0.55 ? T.ultra : u < 0.24 ? T.easy : u < 0.70 ? T.plain : u < 0.84 ? T.cold : u < 0.91 ? T.drunk : T.kid;
      ths[i] = TYPES[type[i]].th + (rnd() - 0.5) * 0.16; lag[i] = rnd(); RS[i] = 1 - Math.exp(-(4.2 + lag[i] * 2) / 20);
    }
    g.total = on.reduce((a, b) => a + b, 0); g.rowsAt = rowsAt;
    // 冷めた区画をいくつか作る（1人ずつは同じ種類でも、かたまりで乗りにくい所がある）
    g.chill = Array.from({ length: COLS / SEC }, (_, k) => (CHEER.includes(k) ? -0.02 : VISIT.includes(k) ? 0.02 : (rnd() - 0.4) * 0.12));

    // ---------- プレイヤー・係員・道具 ----------
    const me = g.me = { col: opt.col === undefined ? SEC + 21 : opt.col, row: 9, dir: 0, up: 0, moving: 0, face: 0 };
    const cell = (c, r) => clamp(Math.round(r), 0, ROWS - 1) * COLS + mod(Math.round(c), COLS);
    const dcol = (a, b) => { const d = mod(a - b, COLS); return d > COLS / 2 ? d - COLS : d; };
    const guards = g.guards = Array.from({ length: 5 }, (_, i) => ({ col: mod(SEC * [3, 20, 6, 17, 9][i], COLS) + 0.5, row: WALK, on: i < 2 ? 1 : 0, goal: null, wait: rnd() * 4, seen: 0 }));
    const items = g.items = [['mega', 1, 4], ['flag', 3, 11], ['balloon', 21, WALK], ['drum', 5, 3], ['mic', 0, 29]].map(([k, sec, row]) => ({ k, col: sec * SEC + (row === WALK ? 21 : 0.5), row, taken: 0 }));

    const cue = (k, o = {}) => g.cues.push({ k, t: g.t, ...o });
    // まわりへ働きかける。R は席の数
    function push(c, r, p, R, own = 1, kind = 0) {
      const R2 = R * 1.9, k0 = Math.ceil(R2), rr = Math.ceil(R2 * 0.6); let n = 0;
      for (let dr = -rr; dr <= rr; dr++) { const y = Math.round(r) + dr; if (y < 0 || y >= ROWS) continue; for (let dc = -k0; dc <= k0; dc++) { const d2 = (dc * dc + dr * dr * 2.6) / (R * R), w = Math.exp(-d2) * p; if (w < 0.02) continue; const i = y * COLS + mod(Math.round(c) + dc, COLS); if (!on[i]) continue; const tk = team[i] === 1 ? 0.25 : 1; imp[i] = Math.min(1.5, imp[i] + w * tk * (own ? 1 : 1)); if (own) { mine[i] = Math.max(mine[i], Math.min(1, w * 2.2)); if (kind) how[i] = kind; } n++; } }
      return n;
    }
    const around = (c, r, R) => { let a = 0, n = 0, hot = 0; const rr = Math.ceil(R * 0.6); for (let dr = -rr; dr <= rr; dr++) { const y = Math.round(r) + dr; if (y < 0 || y >= ROWS) continue; for (let dc = -R; dc <= R; dc++) { const i = y * COLS + mod(Math.round(c) + dc, COLS); if (!on[i]) continue; n++; a += e[i]; if (e[i] > 0.5) hot++; } } return { e: n ? a / n : 0, hot, n }; };
    g.around = R => around(me.col, me.row, R || 8);
    const boost = () => { const k = 1 + g.tension * 1.5; if (g.tension > 0.12) cue('burst', { v: g.tension }); g.tension = 0; return k; };
    // 警戒が上がるのは、まわりより目立ったとき。まわりが乗っているほど、目立たない
    const raise = (v, hold = 1.6, k = '') => { const h = around(me.col, me.row, 8).e, u = v * (1 - TUNE.ah * h) * (g.alert > 60 ? 0.85 : 1); g.alert = clamp(g.alert + u, 0, 100); g.loud = Math.max(g.loud, hold); if (k && u > 0.5) g.reason(1, k === 'voice' && h < 0.25 ? 'alone' : k, 1.6); };

    // ---------- できること ----------
    g.can = k => { if (g.over || g.frozen) return false; const near = around(me.col, me.row, 12); return k === 'clap' || k === 'stand' || k === 'voice' ? (k === 'voice' ? g.cool.voice <= 0 : true) : k === 'hush' ? g.level >= 2 && g.cool.hush <= 0 : k === 'wave' ? g.level >= 1 && g.cool.wave <= 0 && near.hot >= 25 && near.e > 0.36 : k === 'rush' ? g.level >= 5 : k === 'item' ? !!g.item && g.cool.item <= 0 : false; };
    g.why = k => { const near = around(me.col, me.row, 12); return k === 'wave' ? (g.level < 1 ? '熱量が足りない' : g.cool.wave > 0 ? 'ウェーブが回っている' : near.hot < 25 || near.e <= 0.36 ? 'まわりの25人を乗せてから' : '') : k === 'hush' ? (g.level < 2 ? '熱量が足りない' : '') : ''; };
    g.now = () => g.beat + g.k / 20 * g.bpm / 60; const phase = () => { const b = g.now(), f = b - Math.floor(b); return Math.min(f, 1 - f); }; // 0：拍ちょうど
    // 手拍子が届く広さ（席の数）。続けるほど広がる。16回までは早く、その先はゆっくり。76回で頭打ち
    g.reach = n => 3.6 + Math.min(16, n) * 0.46 + clamp(n - 16, 0, 60) * TUNE.rw;
    g.clap = () => {
      if (g.over) return null; const gap = g.t - (g.lastClap === undefined ? -9 : g.lastClap); g.lastClap = g.t; if (gap < 0.26) { g.off = 0; cue('clap', { hit: 0, n: g.streak, R: 0, mash: 1 }); return -1; } // 連打は数えない。輪に合わせて1回ずつ
      const sec = phase() * 60 / g.bpm, hit = sec < 0.075 ? 2 : sec < 0.15 ? 1 : 0, fr = g.now() % 1; g.off = fr < 0.5 ? 1 : -1; // off：＋は遅い、−は早い
      if (hit) { g.streak++; g.best = Math.max(g.best, g.streak); } else g.streak = Math.floor(g.streak * 0.4); g.groove = clamp(g.groove + (g.groove > g.cap && hit ? 0 : hit === 2 ? TUNE.gu : hit ? TUNE.gu * 0.45 : -0.02));
      const drum = g.item === 'drum' ? 1.7 : g.item === 'mega' ? 1.2 : 1, k = g.tension > 0.12 ? boost() : 1, R = g.reach(g.streak) * Math.sqrt(drum) * k;
      push(me.col, me.row, (hit === 2 ? 0.5 : hit ? 0.36 : 0.10) * Math.min(1.5, drum) * k, R, 1, 1); raise(g.item === 'drum' ? 0.5 : 0.16, 0.35, 'clap'); me.did = { k: g.item === 'drum' ? 'drum' : 'clap', t: g.t }; cue('clap', { hit, n: g.streak, R }); return hit;
    };
    g.voiceStart = () => { if (g.can('voice')) g.charge = 0; };
    g.voiceEnd = () => {
      if (g.charge < 0) return 0; const c = clamp(g.charge / 1.1), k = g.tension > 0.12 ? boost() : 1, mega = g.item === 'mega' ? 1.65 : 1; g.charge = -1; g.cool.voice = 1.7;
      const p = (0.42 + c * 0.62) * (mega > 1 ? 1.15 : 1) * k, R = (4.6 + c * TUNE.vr) * mega * k; push(me.col, me.row, p, R, 1, 2); raise((1.8 + c * 3.8) * TUNE.av * (mega > 1 ? 1.35 : 1), 1.6, 'voice'); if (c > 0.5) g.cap = Math.min(0.65, g.cap + 0.045); if (g.play.kind === 'call' || g.play.kind === 'brawl') { g.boo = clamp(g.boo + 0.25 + c * 0.3); g.play.fed += 0.6 + c; } me.did = { k: 'shout', t: g.t }; cue('voice', { c, R, boo: g.play.kind === 'call' }); return R;
    };
    g.standUp = v => { if (g.over) return; me.stand = v === undefined ? !me.stand : !!v; cue(me.stand ? 'stand' : 'sit'); if (me.stand) push(me.col, me.row, 0.3 + around(me.col, me.row, 5).e * 0.4, 4); };
    g.hide = v => { if (g.over) return; me.hide = !!v; if (v) { me.stand = false; g.charge = -1; cue('hide'); } };
    g.hush = () => {
      if (!g.can('hush')) return false; const R = 26; let sum = 0; for (let dr = -12; dr <= 12; dr++) { const y = Math.round(me.row) + dr; if (y < 0 || y >= ROWS) continue; for (let dc = -R; dc <= R; dc++) { const w = Math.exp(-(dc * dc + dr * dr * 4) / 330), i = y * COLS + mod(Math.round(me.col) + dc, COLS); if (!on[i]) continue; sum += e[i] * w; e[i] *= 1 - 0.8 * w; imp[i] = 0; hushT[i] = Math.max(hushT[i], 2.6 * w); tire[i] *= 1 - 0.75 * w; } }
      g.tension = clamp(g.tension + sum / 260, 0, 1); g.alert = clamp(g.alert - 16, 0, 100); g.reason(-1, 'hush', 1.6); g.cool.hush = 7; me.stand = false; me.did = { k: 'hush', t: g.t }; cue('hush', { v: g.tension }); return true;
    };
    g.wave = dir => { if (!g.can('wave')) return false; const d = dir < 0 ? -1 : 1; g.waves.push({ c0: me.col, a: 0, d, w: 1, v: 26 + g.heat * 0.1, laps: 0, n: 0, own: 1 }); g.cool.wave = 6; raise(3, 1.6, 'wave'); me.did = { k: 'wave', t: g.t }; me.stand = true; cue('wave', { d }); return true; };
    g.useItem = () => {
      if (!g.can('item')) return false; const k = g.item;
      if (k === 'balloon') { g.item = null; g.used.balloon = 1; push(me.col, me.row, 1.15, 62, 1, 3); g.mood += 0.12; g.play.wait += 7; g.hold = 6; cue('balloon', { col: me.col }); raise(9, 1.6, 'tool'); }
      else if (k === 'mic') { g.item = null; g.used.mic = 1; for (let i = 0; i < N; i++) if (on[i] && team[i] !== 1) { imp[i] = Math.min(1.5, imp[i] + 0.55 + lag[i] * 0.25); mine[i] = 1; how[i] = 3; } raise(46, 1.6, 'tool'); cue('mic'); }
      else if (k === 'flag') { me.stand = true; push(me.col, me.row, 0.62, 13, 1, 3); raise(3.4, 1.6, 'tool'); g.cool.item = 2.2; me.did = { k: 'flag', t: g.t }; cue('flag'); }
      else return false; return true;
    };
    g.rush = () => { if (!g.can('rush')) return false; g.frozen = 1; g.rushT = 0; cue('rush', { col: me.col }); return true; };

    // ---------- 移動。steer：-1〜1 の左右（席の並び）と上下（段） ----------
    const aisle = (c, r) => { const k = Math.round(c / SEC); for (const d of [0, 1, -1]) { const s = (d && c / SEC < k ? -d : d) + k, a = mod(s * SEC + 0.5, COLS); if (rowsAt(a) > r) return a; } return mod(k * SEC + 0.5, COLS); };
    g.steer = (x, y) => { me.dir = clamp(x, -1, 1); me.up = clamp(y, -1, 1); };
    function move(dt) {
      const near = aisle(me.col, Math.min(rowsAt(me.col) - 1, Math.round(me.row) + (me.up > 0.3 ? 1 : 0))), onA = Math.abs(dcol(me.col, near)) < 1.2; let vx = 0, vy = 0;
      if (Math.abs(me.up) > 0.3 && Math.abs(me.up) >= Math.abs(me.dir)) { const wantUp = me.up > 0; if (Math.abs(me.row - WALK) < 0.6 && !onA) { vx = Math.sign(dcol(near, me.col)) * 24; } else if (!onA) vx = clamp(dcol(near, me.col) * 3, -8, 8); else { vy = wantUp ? 5.2 : -5.2; vx = clamp(dcol(near, me.col) * 5, -3, 3); } }
      else if (Math.abs(me.dir) > 0.2) vx = me.dir * (Math.abs(me.row - WALK) < 0.6 ? 26 : 7.5);
      if (!vy) vy = clamp((Math.round(me.row) - me.row) * 6, -4, 4); // 段の途中では止まらない
      const go = Math.abs(vx) > 0.4 || Math.abs(vy) > 0.4; me.vx = lerp(me.vx || 0, vx, 1 - Math.exp(-dt * 8)); me.vy = lerp(me.vy || 0, vy, 1 - Math.exp(-dt * 8));
      const nc = mod(me.col + me.vx * dt, COLS), top = rowsAt(nc) - 1; if (me.row > top + 0.01) { me.vx = 0; me.row = Math.max(top, me.row - 5.2 * dt); } else { me.col = nc; me.row = clamp(me.row + me.vy * dt, 0, top); } // 段の少ない外野へ入る手前では、先に下りる
      const k = secOf(me.col); if (BOARD.includes(k)) me.col = k === 10 ? 10 * SEC - 0.6 : 12 * SEC + 0.6;
      if (go) me.stand = me.stand && false; me.moving = lerp(me.moving, go ? 1 : 0, 1 - Math.exp(-dt * 7));
      if (!g.item || true) for (const it of items) if (!it.taken && Math.abs(dcol(it.col, me.col)) < 2.4 && Math.abs(it.row - me.row) < 1.4 && !g.used[it.k] && g.item !== it.k) { if (g.item && g.pickWait > 0) continue; if (g.item) { const o = items.find(x => x.k === g.item); if (o && !g.used[o.k]) { o.taken = 0; o.col = mod(me.col + (me.dir < 0 ? 5 : -5), COLS); o.row = me.row; } } it.taken = 1; g.item = it.k; g.pickWait = 3; cue('item', { v: it.k }); }
      g.pickWait = Math.max(0, (g.pickWait || 0) - dt);
    }

    // ---------- 試合。1球ずつ進める。客席の熱が、投手と打者に効く ----------
    const play = g.play = { inn: 0, out: 0, base: 0, us: 1, them: 2, kind: 'pitch', wait: 3, n: 0, fed: 0, last: '' };
    const plan = g.plan = { hr: 26 + rnd() * 16, call: 84 + rnd() * 18, brawl: 146 + rnd() * 20, hr2: 205 + rnd() * 14 };
    const inning = () => `${7 + Math.floor(play.inn / 2)}回${play.inn % 2 ? '裏' : '表'}`; g.inning = inning;
    const shock = (v, who = 0, sec = null) => { for (let i = 0; i < N; i++) if (on[i] && (who < 0 || (who === 0 ? team[i] !== 1 : team[i] === 1))) imp[i] = Math.min(1.5, imp[i] + v * (0.55 + lag[i] * 0.7)); };
    const cheer = (who, part, sec) => { for (let i = 0; i < N; i++) if (on[i] && team[i] === who && lag[i] < part) joy[i] = sec * (0.6 + lag[i]); }; // 見た目だけ。熱量にも、動かした人数にも入れない
    function stop(kind, len, o) { play.kind = kind; play.wait = len; play.fed = 0; play.len = 0; play.base0 = len; cue(kind, o); }
    const pend = []; const later = (s, f) => pend.push([g.t + s, f]);
    function pitch() {
      const home = play.inn % 2 === 1, hot = g.heat / 100; play.n++; play.last = '';
      if (g.t > plan.hr && !plan.didHr && home) { plan.didHr = 1; return homer(1); }
      if (g.t > plan.call && !plan.didCall && home) { plan.didCall = 1; g.boo = 0.35; shock(TUNE.call); return stop('call', 10, { say: '一塁はアウトの判定。セーフに見えた' }); }
      if (g.t > plan.brawl && !plan.didBrawl) { plan.didBrawl = 1; g.boo = 0.3; shock(TUNE.brawl, -1); return stop('brawl', 11, { say: '死球をめぐって、両軍がマウンドへ' }); }
      if (g.t > plan.hr2 && !plan.didHr2 && home) { plan.didHr2 = 1; if (rnd() < 0.18 + hot * 0.85) return homer(1); }
      const left = Math.max(1, Math.floor((HALF - g.t % HALF + 1.5) / 7.4)), need = 3 - play.out, force = need >= left, u = force ? 0.99 : play.out === 2 && left > 1 ? rnd() * 0.56 : rnd(), dbl = force && need > left && play.base > 0; const push2 = home ? hot * 0.16 : -hot * 0.12; // 熱い客席は、味方の打者を後押しし、相手の打者を黙らせる
      if (u < 0.24 + push2) { const run = play.base >= 2; cue('pitch', { home, res: 'hit', dir: rnd() }); later(1.75, () => { cue('hit', { home, run }); cheer(home ? 0 : 1, home ? 0.22 : 0.6, 1.8); shock(home ? 0.24 : 0.05); if (run) { if (home) play.us++; else play.them++; } else play.base++; if (run) later(2.2, () => { cue('run', { home }); if (home) shock(0.36); cheer(home ? 0 : 1, 0.6, 2.4); }); }); }
      else if (u < 0.56) { cue('pitch', { home, res: 'ball', dir: rnd() }); later(1.75, () => cue('ball', { home })); } else { const so = !dbl && rnd() < 0.45; cue('pitch', { home, res: so ? 'so' : 'ground', dir: rnd() }); later(so ? 1.75 : 3.6, () => { play.out += dbl ? 2 : 1; if (dbl) play.base = Math.max(0, play.base - 1); cue('out', { home, so, dbl }); shock(home ? 0 : 0.16); if (play.out >= 3) { play.out = 0; play.base = 0; cue('change'); } }); }
      play.wait = 6.6 + rnd() * 1.4;
    }
    function homer(n) { const r = 1 + play.base; later(5, () => { play.base = 0; play.us += r; }); play.kind = 'pitch'; play.wait = 14; cue('pitch', { home: 1, res: 'homer', r, dir: rnd() }); later(1.8, () => { cue('crack'); shock(TUNE.hr * 0.5); }); later(5.0, () => { g.hrT = g.t; cue('homer', { r }); shock(TUNE.hr); cheer(0, 0.72, 3.4); g.mood += 0.04; }); }
    function game(dt) {
      if (g.hold > 0) { g.hold -= dt; g.stopT += dt; }
      play.wait -= dt; const inn = Math.min(5, Math.floor(g.t / HALF)); if (inn !== play.inn && play.kind === 'pitch') { play.inn = inn; play.out = play.base = 0; play.wait = Math.max(play.wait, 3.4); cue('inning', { say: inning(), n: inn }); if (inn === 1) later(1.6, () => { cue('seven'); shock(0.05); }); }
      if (play.kind === 'call' || play.kind === 'brawl') { // 騒ぎが続くほど、試合は再開できない
        play.len += dt; if (play.len > play.base0) g.stopT += dt; const keep = g.boo * 0.55 + (g.heat / 100) * 0.35; play.wait += dt * clamp(keep, 0, 0.82) * (play.len > 34 ? 0 : 1); g.boo = Math.max(0, g.boo - dt * 0.055);
        if (play.wait <= 0) { cue('resume', { was: play.kind, len: play.len }); play.kind = 'pitch'; play.wait = 3; g.boo = 0; } return;
      }
      for (let i = pend.length - 1; i >= 0; i--) if (g.t >= pend[i][0]) { const f = pend.splice(i, 1)[0][1]; f(); }
      if (play.wait <= 0 && !pend.length) pitch();
    }

    // ---------- 係員 ----------
    // 流れ：巡回（通路から見に来る）→ 気づく（警戒30で、まっすぐ来る）→ 警告（そばに立つ）→ 警告中も騒ぐか、3回目で退場
    const LOOK = 4.6, TOUCH = 1.62, free = q => q.on && !q.pat && !q.chase && !q.warn && !q.back;
    const pats = [60, 128].map(t => t + rnd() * 12);
    // 係員を1人、前の通路の先から向かわせる。うしろの席にいるときは、中段の通路から
    function send(kind) {
      const q = guards.filter(free).sort((a, b) => Math.abs(dcol(a.col, me.col)) - Math.abs(dcol(b.col, me.col)))[0]; if (!q) return null; q.lane = me.row > WALK + 2 ? WALK : 0; let d = rnd() < 0.5 ? -1 : 1; if (BOARD.includes(secOf(me.col + d * 30))) d = -d;
      q.col = mod(me.col + d * 30, COLS); q.row = q.lane; q.vx = q.vy = 0; q.pc = q.col; q.pr = q.row; q[kind] = 1; q.seen = q.lost = q.seek = q.still = 0; return q;
    }
    const leave = q => { q.pat = q.chase = q.warn = q.seek = 0; q.back = 1; q.gc = mod(q.col + (dcol(q.col, me.col) < 0 ? -34 : 34), COLS); q.gr = q.lane; };
    const why = (d, k, sec = 0) => { const a = g.aw; if (a && a.d !== d && g.t < a.t) return; if (a && a.k === k) { a.t = Math.max(a.t, g.t + sec); return; } g.aw = { d, k, t: g.t + sec }; }; g.reason = why;
    function guard(dt) {
      const act2 = g.alert > 82 ? 5 : g.alert > 58 ? 4 : g.alert > 38 ? 3 : 2; guards.forEach((q, i) => { if (i < act2) q.on = 1; });
      // ひそんでいる間は、どこでも見つからない。乗っている人の中（cover）なら、早く忘れてもらえる
      const h = around(me.col, me.row, 6), quiet = g.loud <= 0 && !me.stand && me.moving < 0.3; g.cover = h.e > 0.3 ? 1 : 0; g.hidden = quiet && (me.hide || h.e > 0.36) ? 1 : 0; let near = 999, came = null, rate = 0, k = '';
      if (pats.length && g.t > pats[0] && g.alert < 30 && play.kind === 'pitch' && !guards.some(q => q.chase || q.pat || q.warn) && g.t < GAME - 20) { if (g.waves.length || pend.length || g.t - (g.hrT || -99) < 8 || g.t % HALF > HALF - 4 || g.t % HALF < 4) pats[0] = g.t + 2; else if (send('pat')) { pats.shift(); cue('patrol'); } }
      const busy = guards.filter(q => q.chase || q.warn).length; if (g.alert > 30 && !g.hidden && busy < (g.alert > 72 ? 2 : 1) && g.t > (g.next || 0)) { const p = guards.find(q => q.pat); if (p) { p.pat = p.seek = 0; p.chase = 1; p.lost = 0; cue('spot'); } else if (send('chase')) cue('spot'); g.next = g.t + 5; }
      guards.forEach(q => { if (!q.on) return; const d = Math.hypot(dcol(me.col, q.col) * 0.52, (me.row - q.row) * DEPTH), lane = q.lane === undefined ? WALK : q.lane; if (d < near) { near = d; came = q; } q.d = d;
        if (q.warn) { q.vx = q.vy = 0; if (d > 4.5 && g.loud > 0) { q.warn = 0; q.chase = 1; q.lost = 0; g.next = g.t + 5; return; } q.warn -= dt; if (g.loud > 0 && q.warn < WARN - 1.7) { rate += 12; k = 'warn'; q.noisy += dt; } if (q.warn <= 0 && q.noisy > 1.5) { g.warn++; g.warns = (g.warns || 0) + 1; g.warnAt = g.t; if (g.warn > 2) { finish('out'); return; } q.warn = WARN; q.noisy = 0; cue('warn', { n: g.warn, col: q.col, row: q.row, more: 1 }); } else if (q.warn <= 0) { q.warn = 0; guards.forEach(p => { if (p === q || p.chase) leave(p); }); g.alert = Math.min(g.alert, 8); g.next = g.t + 12; cue('warnend'); } return; }
        if (q.chase) { const sd = dcol(q.col, me.col) < 0 ? -1 : 1, r = Math.round(me.row); q.gr = Math.max(0, r - 1); q.gc = mod(me.col + sd * (r ? 1.9 : 2.6), COLS); q.still = g.loud <= 0 && !me.hide ? (q.still || 0) + dt : 0; if (g.alert < 24 && q.still > 3) { leave(q); cue('give'); return; } if (g.hidden && me.hide) { q.lost += dt; if (q.lost > (d > 10 ? 1.3 : d > 5 ? 2.2 : 3.2)) { q.chase = 0; q.pat = q.seek = 1; q.seen = q.lost = 0; cue('lost'); } } else { q.lost = 0; if (d < TOUCH || Math.abs(dcol(q.gc, q.col)) < 0.8 && Math.abs(q.gr - q.row) < 0.8) { if (guards.some(p => p.warn)) { q.vx = q.vy = 0; return; } g.warn++; g.warns = (g.warns || 0) + 1; g.warnAt = g.t; if (g.warn > 2 || g.warns > 1 && g.alert > 88) { finish('out'); return; } q.chase = 0; q.warn = WARN; q.noisy = 0; if (g.alert < 40) why(1, 'told', 1.6); g.alert = clamp(g.alert, 40, 70); cue('warn', { n: g.warn, col: q.col, row: q.row }); return; } } }
        else if (q.pat) { const ai = aisle(me.col, Math.round(me.row)); q.gc = BOARD.includes(secOf(ai)) ? me.col : ai; q.gr = clamp(Math.round(me.row), 0, ROWS - 1); const at = Math.abs(dcol(q.gc, q.col)) < 1.3 && Math.abs(q.gr - q.row) < 1.2 || d < LOOK; if (at) { q.vx = q.vy = 0; q.seen += dt; if (quiet) { q.lost += dt * (me.hide ? 1.5 : 1); if (q.lost > 2.4) { const s = q.seek; leave(q); cue('pass', { seek: s }); } } else { rate += 13; k = 'look'; } if (q.seen > 9) { const s = q.seek; leave(q); cue('pass', { seek: s }); } return; } }
        else if (q.gc === undefined || (Math.abs(dcol(q.gc, q.col)) < 1 && Math.abs(q.gr - q.row) < 0.6)) { if (q.back) { q.back = 0; q.lane = WALK; if (Math.abs(dcol(q.col, me.col)) > 20) q.row = WALK; } q.wait -= dt; q.vx = q.vy = 0; if (q.wait <= 0) { q.gc = mod(q.col + (rnd() - 0.5) * SEC * 3, COLS); if (BOARD.includes(secOf(q.gc))) q.gc = q.col; q.gr = WALK; q.wait = 1 + rnd() * 3; } return; }
        const dc = dcol(q.gc, q.col), dr = q.gr - q.row, ai = aisle(q.gc, q.gr), da = dcol(ai, q.col), sp = q.chase ? 1.35 : q.pat ? 0.95 : q.back ? 1 : 0.7; let vx = 0, vy = 0; const onL = Math.abs(q.row - lane) < 0.4;
        if (onL && Math.abs(dr) > 0.6 && Math.abs(da) > 1) vx = Math.sign(da) * 9; else if (Math.abs(dr) > 0.6 && Math.abs(da) > SEC * 0.6) vy = Math.sign(lane - q.row) * 2.6; else if (Math.abs(dr) > 0.6 && Math.abs(da) <= 1.2) vy = Math.sign(dr) * 2.6; else if (Math.abs(dr) > 0.6) vx = Math.sign(da) * 4; else if (Math.abs(dc) > 0.6) vx = Math.sign(dc) * (onL ? 9 : 4);
        q.vx = vx * sp; q.vy = vy * sp; q.col = mod(q.col + q.vx * dt, COLS); q.row = clamp(q.row + q.vy * dt, 0, ROWS - 1); });
      if (g.over) return; if (g.warn > 0 && g.t - g.warnAt > 50) { g.warn--; g.warnAt = g.t; } // 50秒おとなしくしていれば、1回ぶん忘れてもらえる
      g.near = near; g.came = came; g.warnT = guards.reduce((m, q) => Math.max(m, q.warn || 0), 0); g.loud = Math.max(0, g.loud - dt * (me.hide ? 4 : 1)); if (me.stand && !(g.waves.length) && g.t - (me.did ? me.did.t : 0) > 3) me.stand = false; // 声やウェーブで立った後は、3秒で座る
      if (!k && near < 6 && g.loud > 0 && !(came && came.back)) { rate += 4; k = 'near'; } if (!k && me.stand && h.e < 0.22) { rate += 0.9; k = 'stand'; }
      const dn = (g.hidden ? (me.hide ? (g.cover ? 9 : 5) * (guards.some(q => q.chase || q.seek) ? 0.5 : 1) : 4.2) : 1.5) * (g.loud <= 0 ? 1 : 0.15), a0 = g.alert; g.alert = clamp(g.alert + (rate - dn) * dt, 0, 100);
      if (rate > dn) why(1, k, 0.7); else if (a0 > 0.5) why(-1, me.hide && quiet ? (g.cover ? 'hidec' : 'hide') : g.hidden ? 'cover' : g.loud > 0 ? 'loud' : 'time');
      if (g.alert >= 100 && g.warn > 1 && guards.some(q => q.warn && q.warn < WARN - 1.7)) finish('out'); // 退場は、警備員が目の前にいて、警告したあとだけ
    }

    // ---------- 伝染 ----------
    function spread(dt) {
      for (let i = 0; i < N; i++) { const v = e[i] > 0.004 && on[i] ? e[i] * EM[type[i]] : 0; src[i] = v; srcM[i] = v * mine[i]; }
      box(src, blur); box(srcM, blurM);
      const CD = TYPES.map(t => 1 - Math.exp(-dt * 0.62 * t.cool)), HL = 1 - Math.exp(-dt * 11), im = 1 - Math.min(1, dt * 1.7), AM = 1 - Math.exp(-dt * 5), AW = 1 - Math.exp(-dt * 14), nb = g.boo > 0.12, lv3 = g.level >= 3;
      const lvBoost = g.level * TUNE.lv, K = TUNE.k + g.heat * TUNE.kh, up = 1 - Math.exp(-dt * 3.1), beatOn = g.streak > 2, tk = TUNE.tire * (1 - TUNE.tk * g.heat / 100) * (1 - TUNE.gt * g.groove); for (let c = 0; c < COLS; c++) near[c] = Math.abs(dcol(c, me.col)) < 44 ? 1 : 0; let ls = 0, ln = 0; let sum = 0, cnt = 0, m = 0;
      for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) {
        if (!on[i]) continue; const away = team[i] === 1, E = blur[i];
        if (hushT[i] > 0) hushT[i] -= dt;
        const need = ths[i] + tire[i] * 0.85 + g.chill[(c / SEC) | 0] + (away ? 0.35 : 0) + (hushT[i] > 0 ? 0.8 : 0), pull = E * K + imp[i] + g.mood + lvBoost + g.groove * TUNE.gp, tgt = clamp((pull - need) / 0.30), was = e[i];
        let v = was + (tgt > was ? (tgt - was) * up * (0.6 + lag[i] * 0.8) : (tgt - was) * CD[type[i]]); if (v < 0.001) v = 0; e[i] = v;
        if (v > 0.5 && was <= 0.5) { const own = (blur[i] > 0.02 ? E * K * Math.min(1, blurM[i] / blur[i]) : 0) + imp[i] * mine[i] + g.groove * TUNE.gp + lvBoost, share = pull > 0.01 ? Math.min(1, own / pull) : 0; mine[i] = Math.max(mine[i], share > 0.5 ? 1 : share); if (mine[i] >= 0.5 && !once[i]) { once[i] = 1; g.moved++; g.by[how[i] && imp[i] * mine[i] > 0.05 ? KIND[how[i]] : 'near']++; if (g.fresh.length < 400) g.fresh.push(i); } } else if (v < 0.12) mine[i] *= 1 - dt * 0.5;
        tire[i] = clamp(tire[i] + dt * (v > 0.45 ? tk * v : -TUNE.rest), 0, 0.75); imp[i] *= im; if (wv[i] > 0) wv[i] -= dt; if (low[i] > 0) low[i] -= dt; if (joy[i] > 0) joy[i] -= dt;
        // 見た目：立つ割合 s、腕の大きさ amt、動きの種類 act
        const w = wv[i] > 0 ? Math.min(1, Math.sin(Math.PI * clamp(1 - wv[i] / 0.72)) * 1.8) : 0, st = joy[i] > 0 ? 1 : low[i] > 0 ? w : Math.max(w, v > 0.62 + lag[i] * 0.16 ? 1 : v < 0.42 ? 0 : s[i] > 0.5 ? 1 : 0); s[i] += (st - s[i]) * (w || low[i] > 0 ? HL : RS[i]);
        const boo = nb && v > 0.3 && !away, want = w > 0.08 ? ACT.wave : joy[i] > 0 ? ACT.cheer : low[i] > 0 ? (v > 0.35 ? ACT.clap : ACT.idle) : boo ? ACT.boo : v < 0.2 ? (type[i] === T.cold ? ACT.fold : ACT.idle) : v < 0.6 || beatOn && lag[i] < 0.6 ? ACT.clap   : lv3 && lag[i] > 0.42 ? ACT.towel : ACT.cheer, wa = w > 0.08 ? w : want === ACT.fold ? 1 : want === ACT.idle ? 0 : clamp(0.35 + (joy[i] > 0 ? 0.6 : 0) + v * 0.8);
        if (act[i] !== want) { amt[i] -= dt * (want === ACT.wave ? 12 : 4.5); if (amt[i] <= 0.03) { act[i] = want; amt[i] = 0; } } else amt[i] += (wa - amt[i]) * (w ? AW : AM);
        if (!away) { sum += v; cnt++; if (near[c]) { ls += v; ln++; } }
      }
      g.heat = clamp((sum / cnt * (1 - TUNE.loc) + ls / Math.max(1, ln) * TUNE.loc) / 0.74) * 100; g.peak = Math.max(g.peak, g.heat); g.level = LV.filter(v => g.heat >= v).length - 1 > g.level || g.heat < LV[g.level] - 7 ? LV.filter(v => g.heat >= v).length - 1 : g.level;
    }
    // 横7席・縦5段の平均（横は輪になってつながる）
    function box(a, out) {
      const h = 3, hv = 2; for (let r = 0; r < ROWS; r++) { const o = r * COLS; let q = 0; for (let k = -h; k <= h; k++) q += a[o + mod(k, COLS)]; for (let c = 0; c < COLS; c++) { tmp[o + c] = q; q += a[o + (c + h + 1 >= COLS ? c + h + 1 - COLS : c + h + 1)] - a[o + (c - h < 0 ? c - h + COLS : c - h)]; } }
      for (let c = 0; c < COLS; c++) { let q = 0, n = 0; for (let k = 0; k <= hv; k++) { q += tmp[k * COLS + c]; n++; } for (let r = 0; r < ROWS; r++) { out[r * COLS + c] = q / (n * 7); const add = r + hv + 1, del = r - hv; if (add < ROWS) { q += tmp[add * COLS + c]; n++; } if (del >= 0) { q -= tmp[del * COLS + c]; n--; } } }
    }
    // ウェーブ：前線が席の輪を進む。通る所の乗りが足りないと弱り、消える
    function wavesStep(dt) {
      for (const w of g.waves) { const a0 = w.a; w.a += w.v * dt; const n0 = Math.floor(a0), n1 = Math.floor(w.a);
        for (let k = n0; k < n1; k++) { const c = mod(Math.round(w.c0) + w.d * k, COLS), sec = secOf(c); if (BOARD.includes(sec)) continue; let q = 0, n = 0; for (let r = 0; r < ROWS; r++) { const i = r * COLS + c; if (!on[i]) continue; n++; q += e[i] + (team[i] === 1 ? -0.12 : 0.08); }
          if (!n) continue; const ready = q / n; w.w = clamp(w.w + (ready - TUNE.wn) * TUNE.wg - TUNE.wd, 0, 1.15); if (w.w <= 0.05) { w.dead = 1; break; }
          for (let r = 0; r < ROWS; r++) { const i = r * COLS + c; if (on[i] && lag[i] < 0.42 + w.w * 0.62 + (type[i] === T.cold ? -0.3 : 0)) { wv[i] = 0.72 + lag[i] * 0.10; low[i] = 2.1 + lag[i]; imp[i] = Math.min(1.5, imp[i] + 0.20 * w.w); mine[i] = Math.max(mine[i], 0.8); if (!once[i]) { once[i] = 1; g.moved++; g.by.wave++; w.m = (w.m || 0) + 1; if (g.fresh.length < 400) g.fresh.push(i); } w.n++; } } }
        if (!w.dead) for (let k = 3; k < 40; k++) { const c = mod(Math.round(w.c0) + w.d * (Math.floor(w.a) + k), COLS); for (let r = 0; r < ROWS; r++) { const i = r * COLS + c; if (wv[i] <= 0) low[i] = 0.4; } }
        const laps = Math.floor(w.a / COLS); if (laps > w.laps) { w.laps = laps; g.laps = Math.max(g.laps, laps); cue('lap', { n: laps }); g.mood += 0.07; g.cap = 1; w.w = Math.min(1.15, w.w + 0.08); } }
      const dead = g.waves.filter(w => w.dead); if (dead.length) { g.waves = g.waves.filter(w => !w.dead); dead.forEach(w => cue('wavedie', { a: w.a / COLS, n: w.n, m: w.m || 0 })); }
      g.frac = g.waves.reduce((m, w) => Math.max(m, w.a / COLS), 0); g.far = Math.max(g.far || 0, g.frac); if (g.far > 0.3) g.cap = Math.max(g.cap, 0.5 + g.far * 0.4);
    }
    function finish(how) { if (g.over) return; g.over = how; cue('end', { how }); }

    // 区画（通路と通路の間）ごとの様子。hot：いま乗っている割合、own：自分が動かした人の割合
    g.blocks = () => { const B = Array.from({ length: COLS / SEC }, (_, k) => ({ k, n: 0, hot: 0, own: 0 })); for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++, i++) { if (!on[i]) continue; const b = B[(c / SEC) | 0]; b.n++; if (e[i] > 0.45) b.hot++; if (once[i]) b.own++; } B.forEach(b => { if (b.n) { b.hot /= b.n; b.own /= b.n; } }); return B; };
    // ---------- 1歩 ----------
    let acc = 0; const DT = 1 / 20; g.k = 0; // k：前の歩と次の歩のあいだ（描くときの補間に使う）
    g.tick = 0;
    function one(dt) {
      me.pc = me.col; me.pr = me.row; for (const q of guards) { q.pc = q.col; q.pr = q.row; }
      g.t += dt; g.tick++; for (const k in g.cool) g.cool[k] = Math.max(0, g.cool[k] - dt); g.tension = Math.max(0, g.tension - dt * 0.045); g.mood = Math.max(0, g.mood - dt * TUNE.mood); g.groove = Math.max(0, g.groove - dt * TUNE.gd);
      g.bpm = 112 + g.heat * 0.26; g.beat += dt * g.bpm / 60; if (g.charge >= 0) g.charge += dt;
      if (g.rushT !== undefined) { g.rushT += dt; g.stopT += dt; if (g.tick % 4 === 0) shock(0.12); spread(dt); if (g.rushT > 11) { g.moved = Math.max(g.moved, Math.round(g.total * 0.6)); finish('rush'); } return; }
      if (me.stand && g.tick % 5 === 0) { const h = around(me.col, me.row, 5).e; if (h > 0.2) push(me.col, me.row, 0.05 + h * 0.08, 4.5); }
      move(dt); wavesStep(dt); spread(dt); game(dt); guard(dt);
      if (g.t >= GAME && play.kind === 'pitch') finish('end');
    }
    g.step = dt => { if (g.over && g.after === undefined) g.after = 0; if (g.over) { g.after += dt; acc += dt; while (acc >= DT) { acc -= DT; g.tick++; g.beat += DT * g.bpm / 60; spread(DT); } g.k = acc / DT; return 0; } acc += Math.min(0.2, dt); let n = 0; while (acc >= DT && !g.over) { acc -= DT; one(DT); n++; } g.k = acc / DT; return n; };
    // 結末。号外の見出しを、いちばん目立つことで決める
    g.result = () => { const win = play.us > play.them; return { how: g.over, moved: g.moved, by: { ...g.by }, total: g.total, rate: g.moved / g.total, laps: g.laps, far: g.far || 0, stopSec: g.stopT < 3 ? 0 : Math.round(g.stopT), warn: g.warns || 0, peak: Math.round(g.peak), best: g.best, us: play.us, them: play.them, win, inn: inning(), items: Object.keys(g.used), t: g.t }; };
    for (let i = 0; i < N; i++) if (on[i]) { e[i] = rnd() * 0.08; } g.finish = finish; g.dcol = dcol; g.push = push; return g;
  }
  const api = { COLS, ROWS, SEC, WALK, N, CZ, R0, DEPTH, RISE, TYPES, T, TUNE, ACT, ITEMS, LV, GAME, HALF, BOARD, VISIT, CHEER, wallH, thetaOf, radiusOf, seatPos, isAisle, secOf, clamp, lerp, mod, rng, create };
  root.SendouCore = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
