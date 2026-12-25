// シーズンモードの中身（画面は js/season.js）：日程・143試合の計算・成績・調子・補強・トレード・クライマックスと日本シリーズ
// ・試合の計算は、ドラフトの後の試合と同じもの（index.html の createMatchState・gameTick）。選手の能力値も同じで、「調子」の分だけ月ごとに少し動く
// ・1球団は21人：野手11人（控え2人）・先発5人・中継ぎ4人・抑え1人。ドラフトで足りない分は、開幕前に残っている選手と契約する
(function (root) {
  'use strict';
  const NB = 11, NSP = 5, NRP = 5, NP = NSP + NRP, SIZE = NB + NP, GAMES = 143, FORM = 3; // FORM：調子1段で動く能力値
  const MONTHS = [['3・4月', 24], ['5月', 24], ['6月', 23], ['7月', 22], ['8月', 25], ['9・10月', 25]], DEADLINE = 4; // DEADLINE 番目の月の前まで、補強とトレードができる（7月末が期限）
  const CENTRAL = ['巨人', '阪神', 'DeNA', '中日', 'ヤクルト', '広島'], MAX_TRADES = 3, MAX_SIGN = 3, MAX_ASK = 3, ARRIVE = [0, 2, 1, 1, 1], LATE = [0, 0, 0, 3, 2]; // MAX_SIGN：契約の枠（途中加入の MLB組・OB は2枠）。ARRIVE：その月の前に、途中加入する人数（LATE：OBが来るとき。5月から入れると、1人で10勝以上変わったため遅らせる）
  // combo：コンボの効き目の割合、lift：総合が平均より1点高いときに足す能力、draft：ドラフトの点が平均より1点高いときに足す能力
  const TUNE = { combo: .15, lift: .15, draft: .12, ...(root.SN_TUNE || {}) };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = (a, f) => a.reduce((s, x) => s + f(x), 0), shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  class Season {
    constructor(d) { Object.assign(this, d); this.idx = new Map(); }
    // ---------- 始める ----------
    // teams：ドラフトの結果（baseName・isUser・roster）、left：指名されなかった選手、info：モードの印
    static start(teams, left, info) {
      const n = teams.length, S = new Season({ v: 1, at: Date.now(), info, n, m: 0, day: 0, form: {}, st: {}, pst: {}, news: [], offers: [], own: {}, phase: 'fill', fa: left.map(p => p.id), hist: [], trades: 0, signs: 0, asks: 0, refused: [], results: [] });
      S.t = teams.map((t, i) => ({ i, base: t.baseName, me: !!t.isUser, lg: n === 12 ? (CENTRAL.includes(t.baseName) ? 0 : 1) : 0, d0: +(t.finalScoreExact || t.finalScore || 0).toFixed(2), sg: 0, ro: t.roster.filter(Boolean).map(p => p.id), w: 0, l: 0, d: 0, rs: 0, ra: 0, gd: 0 })); teams.forEach(t => t.roster.forEach(p => { if (p && p.gacha) S.own[p.id] = p; })); left.forEach(p => { if (p.gacha) S.own[p.id] = p; }); return S;
    }
    toJSON() { const o = { ...this }; delete o.idx; delete o.cache; delete o.pool; return o; }
    p(id) { let p = this.own[id] || this.idx.get(id); if (!p) { if (!this.idx.size) [LEFT_DATABASE, OB_DATABASE, MLB_DATABASE, initialDatabase].forEach(d => d.forEach(x => this.idx.set(x.id, x))); p = this.idx.get(id); } return p; }
    get mine() { return this.t.find(t => t.me); }
    get open() { return this.m <= DEADLINE && this.phase === 'hub'; }

    // ---------- 選手の値 ----------
    can(p, role) { return !!p.pStats && p.bestPos.includes(role); }
    val(p) { // ポジションをならした、選手の良さ（トレード・補強の目安）
      if (p._v) return p._v; const pp = ['先発', '中継'].map(r => getPosScore(p, r)), v = p.pStats ? Math.max(pp[0], pp[1] - 2) : Math.max(...['捕', '一', '二', '三', '遊', '左', '中', '右'].map(x => getPosScore(p, x))) + ((p.bestPos.includes('捕') || p.bestPos.includes('遊')) ? 1.5 : 0); return v;
    }
    formOf(id) { return this.form[id] || 0; }
    // 調子の分だけ能力を動かした選手
    live(id) { const p = this.p(id), f = this.formOf(id) * FORM, k = `${id}:${f}`; this.cache = this.cache || {}; if (this.cache[k]) return this.cache[k]; const q = { ...p }; if (p.fStats) q.fStats = { meet: p.fStats.meet + f, pow: p.fStats.pow + f, run: p.fStats.run, def: p.fStats.def }; if (p.pStats) q.pStats = { pow: p.pStats.pow + f, con: p.pStats.con + f, sta: p.pStats.sta }; return (this.cache[k] = q); }
    rollForm(first) { const w = [-2, -1, -1, 0, 0, 0, 0, 1, 1, 2]; [...this.t.flatMap(t => t.ro), ...this.fa].forEach(id => { const f = first ? pick([-1, 0, 0, 0, 1]) : Math.random() < 0.3 ? this.formOf(id) : pick(w); if (f) this.form[id] = f; else delete this.form[id]; }); this.cache = {}; }

    // ---------- オーダー ----------
    // おまかせ：調子を入れた能力で、AIの球団と同じ組み方（人が自分で組んだら t.hand を立て、勝手に組み直さない）
    auto(t) {
      const B = t.ro.map(id => this.live(id)).filter(p => p.fStats), al = buildAILineup({ roster: B }), P = t.ro.map(id => this.live(id)).filter(p => p.pStats), used = new Set(), top = (role, n) => { const L = P.filter(p => !used.has(p.id)).sort((a, b) => (this.can(b, role) - this.can(a, role)) * 100 + getPosScore(b, role) - getPosScore(a, role) + (role === '先発' ? 0 : this.proof(b.id) - this.proof(a.id))).slice(0, n); L.forEach(p => used.add(p.id)); return L.map(p => p.id); };
      const cp = top('抑え', 1), sp = top('先発', NSP), rp = top('中継', 9); return { b: al.batters.map(x => ({ id: x.p.id, pos: x.pos })), sp, rp, cp: cp[0] };
    }
    // 人が組んだオーダーに、抜けた選手がいないかを直す
    fix(t) {
      const has = new Set(t.ro), o = t.or; if (!o) { t.or = this.auto(t); return; } const a = this.auto(t), ok = o.b.length === 9 && o.b.every(x => has.has(x.id)) && o.sp.every(id => has.has(id)) && has.has(o.cp) && o.rp.every(id => has.has(id)); if (!ok) { const lost = o.b.filter(x => !has.has(x.id)); if (lost.length && lost.length <= 2) { const inn = new Set(o.b.filter(x => has.has(x.id)).map(x => x.id)), rest = t.ro.filter(id => this.p(id).fStats && !inn.has(id)); lost.forEach(x => { const best = rest.sort((p, q) => getPosScore(this.live(q), x.pos) - getPosScore(this.live(p), x.pos)).shift(); if (best) x.id = best; }); } else if (lost.length) o.b = a.b; const pit = t.ro.filter(id => this.p(id).pStats), keep = o.sp.filter(id => has.has(id)); if (keep.length < o.sp.length || !has.has(o.cp) || o.rp.some(id => !has.has(id)) || o.sp.length + o.rp.length + 1 !== pit.length) { o.sp = a.sp; o.rp = a.rp; o.cp = a.cp; } }
    }
    // 総合：いまのスタメンと投手（先発3人・救援3人）の能力だけの点。調子は入れない（画面に出す「総合」は、すべてこれ）
    grade(t) {
      if (t.g !== undefined && t.g !== null) return t.g; const keep = gameStyle; if (keep !== 'honkaku') setGameStyle('honkaku'); let v = 0; try { this.fix(t); const o = t.or; v = rateLineup(o.b.map((x, i) => ({ p: this.p(x.id), pos: x.pos, order: i + 1 })), this.six(o, id => this.p(id))).exact; } finally { if (keep !== 'honkaku') setGameStyle(keep); }
      Object.defineProperty(t, 'g', { value: v, configurable: true, enumerable: false }); return v;
    }
    total(t = this.mine) { return Math.round(this.grade(t)); }
    six(o, f) { return [...o.sp.slice(0, 3).map(id => ({ p: f(id), pos: '先発' })), ...o.rp.slice(0, 2).map(id => ({ p: f(id), pos: '中継' })), { p: f(o.cp), pos: '抑え' }]; }
    // 1試合分の球団（createMatchState に渡す形）。g：その球団の何試合目か
    // コンボと「○○愛」は、1試合だけの遊びに合わせた大きさなので、143試合では軽くする。その分、総合がほかの球団より高いほど、全体の能力を少し足す
    side(t, g, rest) {
      if (!t.c || t.c.m !== this.m) {
        const keep = gameStyle; if (keep !== 'honkaku') setGameStyle('honkaku'); this.fix(t); const o = t.or, bats = o.b.map((x, i) => ({ p: this.live(x.id), pos: x.pos, order: i + 1 })), pits = this.six(o, id => this.live(id)), r = rateLineup(bats, pits), c = teamCombos([...bats, ...pits].map(x => x.p)), b0 = matchBuffs([], r.posBuff, r.orderBuff), b1 = matchBuffs(c.comboNames, r.posBuff, r.orderBuff);
        const mid = sum(this.t, x => this.grade(x)) / this.n, d0 = sum(this.t, x => x.d0 || 0) / this.n, up = clamp((this.grade(t) - mid) * TUNE.lift + ((t.d0 || d0) - d0) * TUNE.draft, -6, 6), mix = (a, b) => { const q = {}; for (const k in a) q[k] = a[k] + (b[k] - a[k]) * TUNE.combo + up; return q; }, love = {}; for (const k in c.teamLoveBonus) love[k] = c.teamLoveBonus[k] * TUNE.combo;
        Object.defineProperty(t, 'c', { value: { m: this.m, bats, score: this.grade(t), love, names: c.comboNames, battingBuff: mix(b0.battingBuff, b1.battingBuff), pitchingBuff: mix(b0.pitchingBuff, b1.pitchingBuff) }, configurable: true, enumerable: false }); if (keep !== 'honkaku') setGameStyle(keep);
      }
      const o = t.or, sp = this.live(o.sp[g % o.sp.length]), r1 = this.live(o.rp[g % o.rp.length]), r2 = this.live(o.rp[(g + 1) % o.rp.length]), good = getPosScore(r1, '中継') >= getPosScore(r2, '中継'); return { id: t.i, name: t.base, baseName: t.base, isUser: false, finalScore: Math.round(t.c.score), battingBuff: t.c.battingBuff, pitchingBuff: t.c.pitchingBuff, teamLoveBonus: t.c.love, aiLineup: { batters: rest ? this.rested(t, g) : t.c.bats, sp, sp2: sp, sp3: sp, rp: good ? r2 : r1, rp2: good ? r1 : r2, cp: this.live(o.cp) } };
    }
    // ---------- 控えの出番 ----------
    // 控えの使い方（t.tac.sub）：-1 使わない・0 ふつう・1 多め。休養日は、控えの1人が代わりにスタメンで出る試合（ふつうは7試合に1回、多めは4試合に1回）
    every(t) { return [0, 7, 4][((t.tac || {}).sub || 0) + 1]; }
    bench(t) { const u = new Set(t.or.b.map(x => x.id)); return t.ro.filter(id => this.p(id).fStats && !u.has(id)); }
    static bat(p) { return p.fStats.meet * 0.55 + p.fStats.pow * 0.45; }
    // 控えそれぞれが、だれの代わりに出るか（守れる位置のうち、点の差が一番小さいところ）
    covers(t) {
      const L = [], used = new Set(); this.bench(t).forEach(id => { const p = this.live(id); let b = null; t.or.b.forEach((x, i) => { if (used.has(i) || (x.pos !== 'DH' && !posAptitude(p, x.pos))) return; const q = this.live(x.id), d = x.pos === 'DH' ? Season.bat(q) - Season.bat(p) : getPosScore(q, x.pos) - getPosScore(p, x.pos), v = d - (x.pos === '捕' ? 30 : 0); if (!b || v < b.v) b = { id, i, pos: x.pos, v }; }); if (b) { used.add(b.i); L.push(b); } }); return L;
    }
    rested(t, g) { const n = this.every(t); if (!n) return t.c.bats; if (!t.c.cov) t.c.cov = this.covers(t); const k = t.c.cov.find((x, j) => g % n === 2 + j); if (!k) return t.c.bats; const B = t.c.bats.slice(); B[k.i] = { ...B[k.i], p: this.live(k.id) }; return B; }
    // 試合の終わりごろの、代打と守備固め。代えた打者は L.gone に置く（成績を足すため）
    subs(st, log, M) {
      const say = (T, x) => { if (log) log(`<span class="text-blue-500 font-black bg-blue-50 px-2 py-1 rounded block">🔄 【${T.name}】${x}</span>`); }, put = (L, T, i, p, pos) => { const q = initBatterStats(p, T.battingBuff, pos, T.teamLoveBonus); q.sub = 1; L.batters[i].slot = i; (L.gone = L.gone || []).push(L.batters[i]); L.batters[i] = q; };
      if (st.inning < 7 || st.outs >= 3) return; const a = st.isTop ? 'A' : 'B', d = st.isTop ? 'B' : 'A', lead = (st.isTop ? 1 : -1) * (st.scoreA - st.scoreB), ma = M[a], md = M[d], La = st['lineup' + a], Ld = st['lineup' + d];
      // 代打：同点か4点差までのビハインドで、控えのほうが打てるとき
      if (ma.bn.length && lead <= 0 && lead >= -4 && ma.sub >= 0) { const i = st['batterIdx' + a], now = La.batters[i], pos = now.fieldPos; if (now.fStats && !now.sub && pos !== '捕') { const c = ma.bn.map(id => this.live(id)).filter(p => st.inning >= 9 || pos === 'DH' || posAptitude(p, pos)).map(p => [p, Season.bat(p) - Season.bat(this.live(now.id) || now)]).sort((x, y) => y[1] - x[1])[0]; if (c && c[1] >= (ma.sub > 0 ? 1 : 3)) { ma.bn = ma.bn.filter(id => id !== c[0].id); say(st['team' + a], `代打: ${now.name}に代わって ${c[0].name}`); La.nph = (La.nph || 0) + 1; put(La, st['team' + a], i, c[0], pos); } } }
      // 守備固め：8回から、1〜4点リードしている側が守りにつくとき
      if (md.bn.length && st.inning >= 8 && lead < 0 && lead >= -4 && md.sub >= 0 && md.fx !== st.inning) { md.fx = st.inning; for (const id of md.bn.slice()) { const p = this.live(id); let b = null; Ld.batters.forEach((x, i) => { if (!x.fStats || x.sub || !x.fieldPos || x.fieldPos === 'DH' || x.fieldPos === '捕' || !posAptitude(p, x.fieldPos)) return; const v = defAtPos(p, x.fieldPos, p.fStats.def) - defAtPos(this.live(x.id) || x, x.fieldPos, this.live(x.id).fStats.def); if (v >= (md.sub > 0 ? 3 : 5) && (!b || v > b.v)) b = { i, v, pos: x.fieldPos }; }); if (b) { md.bn = md.bn.filter(x => x !== id); say(st['team' + d], `守備固め: ${Ld.batters[b.i].name}に代わって ${p.name}（${b.pos}）`); Ld.nfx = (Ld.nfx || 0) + 1; put(Ld, st['team' + d], b.i, p, b.pos); } } }
    }
    closers(t) { const L = [t.or.cp, ...t.or.rp]; return L.map(id => ({ id, v: getPosScore(this.live(id), '抑え') + this.proof(id) + (this.can(this.p(id), '抑え') ? 0 : -6) })).sort((a, b) => b.v - a.v); }
    // 今季の結果で見直す分（救援だけ）：防御率が良ければ少し上げ、悪ければ下げる。投げた回が少ないうちは小さくしか効かない
    proof(id) { const x = this.st[id]; if (!x || x[6] < 24) return 0; return clamp((3.8 - x[7] * 25.1 / x[6]) * 2.2, -8, 4) * Math.min(1, x[6] / 100); }

    // 継投：先発は球数・疲れ・失点で降ろし、救援は1人およそ1回。リードした9回は抑え、接戦は良い順、大差は次の日に響かない順
    // 2日続けて投げた投手と、前の日に25球以上投げた投手は休ませる（t.u：選手ごとの [最後に投げた試合, 続けて投げた日数, 球数]）
    bullpen(s, a, b, ga, gb) {
      const mk = (L, T, t, g) => { const have = [L.pitchers.rp, L.pitchers.rp2, L.pitchers.cp], u = t.u || (t.u = {}); const pen = t.or.rp.map(id => have.find(p => p.id === id) || initPitcherStats(this.live(id), t.c.pitchingBuff.rp, t.c.love)); pen.forEach(p => { p.q = getPosScore(this.live(p.id), '中継') + this.proof(p.id); const x = u[p.id]; p.rest = !!x && x[0] === g - 1 && (x[1] >= 2 || x[2] >= 25); p.used = x ? (g - x[0] <= 3 ? 1 : 0) : 0; }); const cx = u[L.pitchers.cp.id]; L.pitchers.seq = [L.pitchers.sp]; return { hook: (t.tac || {}).pen || 0, pen: pen.sort((p, q) => q.q - p.q), cp: L.pitchers.cp, cr: !!cx && cx[0] === g - 1 && cx[1] >= 3, inn: 1, sub: (t.tac || {}).sub || 0, bn: t.ro.filter(id => this.p(id).fStats && !L.batters.some(b => b.id === id)) }; };
      const M = { A: mk(s.lineupA, s.teamA, a, ga), B: mk(s.lineupB, s.teamB, b, gb) };
      const turn = (st, log) => {
        const k = st.isTop ? 'B' : 'A', L = st['lineup' + k], m = M[k], ref = 'currentPitcher' + k, cur = st[ref], seq = L.pitchers.seq, d = (st.isTop ? 1 : -1) * (st.scoreB - st.scoreA); if (!cur) { st[ref] = seq[0]; m.inn = st.inning; if (log) log(`<span class="text-blue-500 font-black bg-blue-50 px-2 py-1 rounded block">🔄 【${st['team' + k].name}】先発: ${seq[0].name}</span>`); return; }
        const q = cur.stats, fresh = m.inn !== st.inning; m.inn = st.inning; const start = cur === seq[0], late = st.inning >= 9, save = late && d > 0 && d <= 3 && !m.cp.in && !m.cr; let why = null;
        if (start) { const f = getPitcherFatigue(cur) + m.hook * 0.07, lim = 110 + m.hook * 14; if (q.run >= 5 && (q.out < 9 || d < 0)) why = '（大量失点）'; else if (f <= 0.8) why = '（スタミナ切れ）'; else if (q.pitches >= lim || (q.pitches >= lim - 10 && (q.run >= 3 || d < 0))) why = '（球数超過）'; else if (fresh && st.inning >= 7 + (m.hook < 0 ? -1 : 0) && (f <= 0.9 || q.pitches >= 92 + m.hook * 14)) why = ''; else if (fresh && save && q.pitches >= 85) why = ''; }
        else { const long = Math.abs(d) >= 5 ? 6 : 3; if (q.run >= 3 && q.out < 6 && cur !== m.cp) why = '（失点）'; else if (fresh && (q.out >= long || q.pitches >= 28 || save) && cur !== m.cp) why = ''; else if (cur === m.cp && fresh && q.out >= 3) why = ''; }
        if (why === null) return; const pool = m.pen.filter(p => !p.in), ok = pool.filter(p => !p.rest), P = ok.length ? ok : why ? pool : []; let next = null;
        if (save || (st.inning === 9 && d === 0 && st.isTop && !m.cp.in && !m.cr)) next = m.cp; else if (P.length) { const close = d >= -1 && d <= 4; next = close ? (st.inning >= 8 || P.length < 3 ? P[0] : P[1]) : P.slice().sort((x, y) => x.used - y.used || x.q - y.q)[0]; } else if (!m.cp.in && !m.cr && late) next = m.cp; if (!next || next === cur) return; next.in = 1; st[ref] = next; seq.push(next); if (log) log(`<span class="text-blue-500 font-black bg-blue-50 px-2 py-1 rounded block">🔄 【${st['team' + k].name}】投手交代${why}: ${next.name} がマウンドに上がります</span>`);
      };
      s.manager = (st, log) => { turn(st, log); this.subs(st, log, M); };
      s.after = () => [[s.lineupA, a, ga], [s.lineupB, b, gb]].forEach(([L, t, g]) => { L.pitchers.seq.slice(1).forEach(p => { if (!p.stats.pitches) return; const x = t.u[p.id]; t.u[p.id] = [g, x && x[0] === g - 1 ? x[1] + 1 : 1, p.stats.pitches]; }); });
    }
    dirty(t) { ['c', 'g'].forEach(k => Object.defineProperty(t, k, { value: null, configurable: true, enumerable: false })); this.t.forEach(x => { if (x.c) Object.defineProperty(x, 'c', { value: null, configurable: true, enumerable: false }); }); }

    // ---------- 日程 ----------
    // その日の組み合わせ（[ビジター, ホーム]）。同じ相手と3連戦。12球団は同じリーグどうし＋6月の交流戦18試合
    static plan(n, lg) {
      const circle = ids => { const a = ids.slice(), out = []; if (a.length % 2) a.push(-1); const k = a.length; for (let r = 0; r < k - 1; r++) { const d = []; for (let i = 0; i < k / 2; i++) { const x = a[i], y = a[k - 1 - i]; if (x >= 0 && y >= 0) d.push(r % 2 ? [x, y] : [y, x]); } out.push(d); a.splice(1, 0, a.pop()); } return out; };
      const days = [], add = (card, k) => { for (let j = 0; j < k; j++) days.push(card); };
      if (n === 12) {
        const A = lg.map((g, i) => [g, i]).filter(x => !x[0]).map(x => x[1]), B = lg.map((g, i) => [g, i]).filter(x => x[0]).map(x => x[1]), a = circle(A), b = circle(B), blocks = []; for (let c = 0; c < 9; c++) for (let r = 0; r < 5; r++) { const f = d => d.map(x => (c % 2 ? [x[1], x[0]] : x)); blocks.push([[...f(a[r]), ...f(b[(r + c) % 5])], c < 7 ? 3 : 2]); } // 25試合ずつ×5球団＝125試合
        const inter = []; for (let r = 0; r < 6; r++) inter.push([A.map((x, i) => (r % 2 ? [x, B[(i + r) % 6]] : [B[(i + r) % 6], x])), 3]); [...blocks.slice(0, 17), ...inter, ...blocks.slice(17)].forEach(([c, k]) => add(c, k)); return days.slice(0, GAMES);
      }
      const c = circle(lg.map((_, i) => i)), need = Math.round(GAMES * (n % 2 ? n / (n - 1) : 1)); for (let r = 0; days.length < need; r++) add(c[r % c.length].map(x => (Math.floor(r / c.length) % 2 ? [x[1], x[0]] : x)), 3); return days.slice(0, need);
    }
    get days() { return this.sched || Object.defineProperty(this, 'sched', { value: Season.plan(this.n, this.t.map(t => t.lg)), enumerable: false }).sched; }
    myGames(a, b) { const i = this.mine.i; return this.days.slice(a, b).filter(d => d.some(x => x.includes(i))).length; } // 自分の試合の数
    monthEnd(m) { const all = this.days.length; return m >= MONTHS.length - 1 ? all : Math.round(all * sum(MONTHS.slice(0, m + 1), x => x[1]) / GAMES); }

    // ---------- 1試合 ----------
    game(a, b, o = {}) { // a：ビジター、b：ホーム → 結果。成績は o.into（this.st か this.pst）に足す
      const keep = gameStyle, ga = o.ga === undefined ? a.gd : o.ga, gb = o.gb === undefined ? b.gd : o.gb; setGameStyle('honkaku'); let s; try { const rest = !o.live && o.into !== this.pst; s = createMatchState(this.side(a, ga, rest), this.side(b, gb, rest), {}); this.bullpen(s, a, b, ga, gb); s.runRate = [a, b].map(t => [0.35, 1, 1.9][((t.tac || {}).run || 0) + 1]); if (o.live) return s; checkPitcherChange(s, null); s.rec = Season.rec(); for (let g = 0; g < 700; g++) { const r = gameTick(s, null); Season.track(s, s.rec); if (r.done) break; } } finally { setGameStyle(keep); } return this.close(a, b, s, o);
    }
    // 勝ち投手・負け投手：最後に勝ち越したときの投手を覚えておく
    static rec() { return { lead: 0, win: null, lose: null }; }
    static track(s, r) { const d = Math.sign(s.scoreA - s.scoreB); if (d === r.lead) return; r.lead = d; const a = s.currentPitcherA || s.lineupA.pitchers.sp, b = s.currentPitcherB || s.lineupB.pitchers.sp; if (d > 0) { r.win = a; r.lose = b; } else if (d < 0) { r.win = b; r.lose = a; } else r.win = r.lose = null; }
    close(a, b, s, o) {
      if (s.after) s.after();
      const into = o.into || this.st, A = s.scoreA, B = s.scoreB, get = id => into[id] || (into[id] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); // 野手 [試合,打数,安打,二塁打,三塁打,本塁打,打点,四球,盗塁]／投手 [登板,先発,勝,敗,セーブ,ホールド,アウト,失点,三振,四球,安打,本塁打]
      if (into === this.st) [[a, s.lineupA], [b, s.lineupB]].forEach(([t, L]) => { const k = t.k || (t.k = [0, 0, 0, 0, 0]); k[0] += sum([...L.batters, ...(L.gone || [])], p => p.stats.sb || 0); k[1] += L.pitchers.sp.stats.out; k[2]++; k[3] += L.nph || 0; k[4] += L.nfx || 0; });
      const wp = A === B ? null : A > B ? s.lineupA.pitchers : s.lineupB.pitchers, r = s.rec || { win: null, lose: null }, wt = A === B ? 0 : Math.abs(A - B);
      let win = r.win, sv = null; if (wp) { const seq = wp.seq.filter(p => p.stats.pitches > 0); if (win === wp.sp && win.stats.out < 15 && seq.length > 1) win = seq.slice(1).sort((x, y) => y.stats.out - x.stats.out)[0]; const last = seq[seq.length - 1]; if (last && last !== win && last !== wp.sp && (wt <= 3 || last.stats.out >= 9)) sv = last; }
      for (const L of [s.lineupA, s.lineupB]) {
        [...L.batters, ...(L.gone || [])].forEach(p => { if (!p.id) return; const x = get(p.id), q = p.stats; x[0]++; x[1] += q.ab; x[2] += q.hit; x[3] += q.d2 || 0; x[4] += q.d3 || 0; x[5] += q.hr; x[6] += q.rbi; x[7] += q.bb; x[8] += q.sb || 0; });
        const seq = L.pitchers.seq.filter(p => p.stats.pitches > 0); seq.forEach((p, i) => { if (!p.id) return; const x = get(p.id), q = p.stats; x[0]++; if (!i) x[1]++; if (p === win) x[2]++; if (p === r.lose) x[3]++; if (p === sv) x[4]++; else if (sv && i && p !== win && L.pitchers === wp && q.run === 0) x[5]++; x[6] += q.out; x[7] += q.run; x[8] += q.so; x[9] += q.bb; x[10] += q.hit; x[11] += q.hr; });
      }
      return { A, B, win: win && win.id, lose: r.lose && r.lose.id, sv: sv && sv.id, hr: [s.lineupA, s.lineupB].map(L => L.batters.filter(p => p.stats.hr && p.id).map(p => [p.id, p.stats.hr])) };
    }
    // 1日分。自分の試合の結果を返す
    playDay() {
      const D = this.days[this.day++]; let my = null; for (const [x, y] of D) { const a = this.t[x], b = this.t[y], r = this.game(a, b); a.gd++; b.gd++; a.rs += r.A; a.ra += r.B; b.rs += r.B; b.ra += r.A; if (r.A === r.B) { a.d++; b.d++; } else { const w = r.A > r.B ? a : b, l = w === a ? b : a; w.w++; l.l++; } if (a.me || b.me) my = { opp: a.me ? b.base : a.base, home: b.me, me: a.me ? r.A : r.B, op: a.me ? r.B : r.A, hr: r.hr[a.me ? 0 : 1], win: r.win, lose: r.lose, sv: r.sv }; } if (my) this.results.push([my.opp, my.me, my.op, my.home ? 1 : 0]); return my;
    }
    pct(t) { return t.w + t.l ? t.w / (t.w + t.l) : 0; }
    table(lg = 0) { return this.t.filter(t => t.lg === lg).sort((a, b) => this.pct(b) - this.pct(a) || b.w - a.w || (b.rs - b.ra) - (a.rs - a.ra)); }
    rank(t) { return t.gd ? 1 + this.t.filter(x => x.lg === t.lg && this.pct(x) > this.pct(t) + 1e-9).length : 0; }
    tied(t) { return t.gd > 0 && this.t.some(x => x !== t && x.lg === t.lg && Math.abs(this.pct(x) - this.pct(t)) < 1e-9); }
    gb(top, t) { return ((top.w - top.l) - (t.w - t.l)) / 2; }

    // ---------- 開幕前の契約 ----------
    need(t) { const P = t.ro.map(id => this.p(id)), b = P.filter(p => p.fStats).length, p = P.length - b, s = P.filter(x => this.can(x, '先発')).length; return { b: Math.max(0, NB - b), p: Math.max(0, NP - p), sp: Math.max(0, Math.min(NP - p, NSP - s)) }; }
    fits(t, id) { const n = this.need(t), p = this.p(id); return p.fStats ? n.b > 0 : n.p > 0 && !(n.p === n.sp && !this.can(p, '先発') && this.fa.some(x => this.can(this.p(x), '先発'))); }
    best(t) { // AIが次に契約する選手
      const n = this.need(t); if (!n.b && !n.p) return null; const L = this.fa.map(id => this.p(id)), hasC = t.ro.filter(id => this.p(id).fStats && this.p(id).bestPos.includes('捕')).length; let c = [];
      if (n.p && (n.sp || !n.b || Math.random() < 0.5)) { const role = n.sp ? '先発' : '中継'; c = L.filter(p => p.pStats && (n.sp ? this.can(p, '先発') : !p.bestPos.includes('先発') || p.bestPos[0] !== '先発')); if (!c.length) c = L.filter(p => p.pStats); return c.sort((a, b) => getPosScore(b, role) - getPosScore(a, role))[0] || null; }
      c = L.filter(p => p.fStats); if (hasC < 2 && c.some(p => p.bestPos.includes('捕'))) c = c.filter(p => p.bestPos.includes('捕')); return c.sort((a, b) => this.val(b) - this.val(a))[0] || L[0] || null;
    }
    sign(t, id) { this.fa.splice(this.fa.indexOf(id), 1); t.ro.push(id); }
    // 自分が1人と契約したら、ほかの球団も1人ずつ
    fillRound() { shuffle(this.t.filter(t => !t.me)).forEach(t => { const p = this.best(t); if (p) this.sign(t, p.id); }); }
    fillRest() { for (let g = 0; g < 20; g++) { const p = this.best(this.mine); if (p) this.sign(this.mine, p.id); this.fillRound(); } }
    filled() { return this.t.every(t => { const n = this.need(t); return !n.b && !n.p; }); }
    openSeason() { this.fillRest(); this.schedule(); this.rollForm(true); this.t.forEach(t => { t.or = this.auto(t); this.dirty(t); }); this.phase = 'hub'; this.makeOffers(); }

    // ---------- 月 ----------
    // 月が終わったら：調子が変わり、AIの球団が動き、申し込みが来る
    nextMonth() {
      this.m++; this.asks = 0; this.refused = []; if (this.m >= MONTHS.length) { this.offers = []; this.fresh = []; this.phase = 'post'; return; } this.rollForm(); this.t.forEach(t => { if (!t.hand) t.or = null; this.fix(t); this.dirty(t); }); this.offers = []; if (this.m <= DEADLINE) { this.aiMoves(); this.join(); this.makeOffers(); }
    }
    // 途中加入：ドラフトに出ていない選手（MLB組。いなければOB）が、5月から8月の前に加わる。だれがいつ来るかは、開幕のときに決めて先に知らせる
    // 契約の枠は、途中加入の選手が2つ、ほかの選手が1つ。翌月からは、ほかの球団も同じ枠の中で取りに来る
    schedule() {
      const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), inn = new Set([...this.fa, ...this.t.flatMap(t => t.ro)]), free = D => shuffle(D.filter(p => !inn.has(p.id)).map(p => p.id)), need = sum(ARRIVE, x => x); let L = free(mlbPlayersOn(day)); if (L.length < need) L = L.concat(free(obPlayersOn(day))); L = L.slice(0, need); const ob = L.some(id => this.p(id) && this.p(id).ob); this.plan = (ob ? LATE : ARRIVE).map(n => L.splice(0, n)); this.stars = this.plan.flat();
    }
    cost(id) { const p = this.p(id); return p && (p.mlb || p.ob || (this.stars || []).includes(id)) ? 2 : 1; }
    room(t = this.mine) { return MAX_SIGN - (t.me ? this.signs : t.sg || 0); }
    canSign(id) { return this.m <= DEADLINE && this.cost(id) <= this.room(); }
    join() { if (!this.plan) this.schedule(); const inn = new Set([...this.fa, ...this.t.flatMap(t => t.ro)]); this.fresh = (this.plan[this.m] || []).filter(id => !inn.has(id)); this.fa.push(...this.fresh); this.fresh.forEach(id => { const f = pick([-1, -1, 0, 0]); if (f) this.form[id] = f; }); this.cache = {}; } // 合流したばかりの月は、好調では始まらない
    // 球団の強さ（トレードの損得の計算用）。調子は入れない
    power(ro) {
      const P = ro.map(id => this.p(id)), B = P.filter(p => p.fStats), T = P.filter(p => p.pStats); if (B.length < 9) return -99; const as = assignDefense(B), inn = new Set(Object.values(as).map(p => p.id)), top = (r, n) => T.map(p => getPosScore(p, r)).sort((a, b) => b - a).slice(0, n); return sum(Object.entries(as), ([pos, p]) => getPosScore(p, pos)) / 9 * 1.15 + sum(top('先発', 5), x => x) / 5 * 0.55 + sum(top('中継', NRP), x => x) / NRP * 0.30 + sum(B.filter(p => !inn.has(p.id)), p => this.val(p)) / 120;
    }
    // トレードの相手から見た得（0より大きければ乗ってくる）
    gain(t, out, inn) { const a = t.ro.filter(id => !out.includes(id)).concat(inn), d = this.power(a) - this.power(t.ro), v = sum(inn, id => this.val(this.p(id))) - sum(out, id => this.val(this.p(id))), star = Math.max(...out.map(id => this.val(this.p(id)))) - Math.max(...inn.map(id => this.val(this.p(id)))); return d * 1.6 + v * 0.16 - Math.max(0, star - 2) * 0.22; }
    legal(t, out, inn) { const c = L => L.filter(id => this.p(id).fStats).length, a = t.ro.filter(id => !out.includes(id)).concat(inn), P = a.map(id => this.p(id)); return P.filter(p => p.fStats).length >= 10 && P.filter(p => p.pStats).length >= NP - 1 && P.some(p => p.fStats && p.bestPos.includes('捕')) && c(out) - c(inn) <= 1 && c(inn) - c(out) <= 1; }
    mood(t) { return ((t.i * 7 + this.m * 13 + (this.at % 97)) % 10) / 10 * 0.5 - 0.15; } // その月の、球団ごとの乗り気（-0.15〜0.30）
    // 相手の反応：2 乗り気・1 あと一歩・0 厳しい・-1 できない
    react(t, give, get) { if (!give.length || give.length !== get.length) return null; if (!this.legal(t, get, give)) return -1; if (!this.legal(this.mine, give, get)) return -2; const g = this.gain(t, get, give) + this.mood(t); return g > 0.25 ? 2 : g > -0.55 ? 1 : 0; }
    ask(t, give, get) { const g = this.gain(t, get, give) + this.mood(t); this.asks++; const ok = g > 0; if (ok) this.swap(this.mine, t, give, get, true); else this.refused.push(t.i); return ok; }
    swap(a, b, out, inn, mine) { out.forEach(id => { a.ro.splice(a.ro.indexOf(id), 1); b.ro.push(id); }); inn.forEach(id => { b.ro.splice(b.ro.indexOf(id), 1); a.ro.push(id); }); this.stale(); [a, b].forEach(t => { this.fix(t); if (!t.hand) t.or = this.auto(t); this.dirty(t); }); if (mine) this.trades++; this.say(mine ? 'mytrade' : 'trade', { a: a.i, b: b.i, out, inn }); }
    say(k, o) { this.news.unshift({ k, m: this.m, ...o }); if (this.news.length > 60) this.news.pop(); }
    // 相手からの申し込み：両方の球団が今より良くなる組み合わせを探す
    makeOffers() {
      this.offers = []; if (this.m > DEADLINE) return; const me = this.mine; for (const t of shuffle(this.t.filter(x => !x.me))) { if (this.offers.length >= 2 || Math.random() < 0.35) continue; let best = null; for (let k = 0; k < 70; k++) { const g = pick(me.ro), r = pick(t.ro); if (!this.legal(me, [g], [r]) || !this.legal(t, [r], [g])) continue; const x = this.gain(t, [r], [g]); if (x < 0.15 || x > 2) continue; const y = this.gain(me, [g], [r]); if (y > -0.6 && (!best || y > best.y)) best = { t: t.i, give: [g], get: [r], y }; } if (best) this.offers.push(best); }
    }
    // 申し込みは、来た月のうちは変わらない。返事をしたものは印を付けて残し、選手が動いて成り立たなくなったものは「流れた」にする
    accept(i) { const o = this.offers[i]; if (!o || o.st) return false; o.st = 'yes'; this.swap(this.mine, this.t[o.t], o.give, o.get, true); return true; }
    decline(i) { const o = this.offers[i]; if (o && !o.st) o.st = 'no'; }
    stale() { this.offers.forEach(o => { if (!o.st && !(this.mine.ro.includes(o.give[0]) && this.t[o.t].ro.includes(o.get[0]))) o.st = 'off'; }); }
    // 補強：残っている選手と契約して、1人と契約を終える
    reinforce(id, out) { const t = this.mine; if (!this.canSign(id)) return false; const cost = this.cost(id); t.ro.splice(t.ro.indexOf(out), 1); this.fa.splice(this.fa.indexOf(id), 1); t.ro.push(id); this.fa.push(out); this.signs += cost; if (this.fresh) this.fresh = this.fresh.filter(x => x !== id); if (!t.hand) t.or = this.auto(t); this.fix(t); this.dirty(t); this.say('sign', { a: t.i, inn: [id], out: [out] }); this.stale(); return true; }
    aiMoves() {
      for (const t of shuffle(this.t.filter(x => !x.me))) { if (this.room(t) > 0 && Math.random() < 0.45) { const base = this.power(t.ro); let best = null; for (const id of this.fa.filter(x => this.cost(x) <= this.room(t)).sort((a, b) => this.val(this.p(b)) - this.val(this.p(a))).slice(0, 12)) { const p = this.p(id), same = t.ro.filter(x => !!this.p(x).fStats === !!p.fStats).sort((a, b) => this.val(this.p(a)) - this.val(this.p(b)))[0]; if (!this.legal(t, [same], [id])) continue; const d = this.power(t.ro.filter(x => x !== same).concat(id)) - base; if (d > 0.12 && (!best || d > best.d)) best = { id, same, d }; } if (best) { t.ro.splice(t.ro.indexOf(best.same), 1); this.fa.splice(this.fa.indexOf(best.id), 1); t.ro.push(best.id); this.fa.push(best.same); t.sg = (t.sg || 0) + this.cost(best.id); this.say('sign', { a: t.i, inn: [best.id], out: [best.same] }); } } }
      const A = shuffle(this.t.filter(x => !x.me)); for (let i = 0; i + 1 < A.length && i < 4; i += 2) { const [a, b] = [A[i], A[i + 1]]; for (let k = 0; k < 60; k++) { const g = pick(a.ro), r = pick(b.ro); if (this.legal(a, [g], [r]) && this.legal(b, [r], [g]) && this.gain(a, [g], [r]) > 0.12 && this.gain(b, [r], [g]) > 0.12) { this.swap(a, b, [g], [r]); break; } } } this.t.forEach(t => { if (!t.me) { t.or = this.auto(t); this.dirty(t); } });
    }

    // ---------- 成績 ----------
    bat(id, st = this.st) { const x = st[id]; if (!x || !this.p(id).fStats) return null; const pa = x[1] + x[7]; return { id, g: x[0], pa, ab: x[1], h: x[2], d2: x[3], d3: x[4], hr: x[5], rbi: x[6], bb: x[7], sb: x[8], avg: x[1] ? x[2] / x[1] : 0, obp: pa ? (x[2] + x[7]) / pa : 0, slg: x[1] ? (x[2] + x[3] + x[4] * 2 + x[5] * 3) / x[1] : 0 }; }
    pit(id, st = this.st) { const x = st[id]; if (!x || !this.p(id).pStats) return null; return { id, g: x[0], gs: x[1], w: x[2], l: x[3], sv: x[4], hld: x[5], out: x[6], ip: x[6] / 3, r: x[7], so: x[8], bb: x[9], era: x[6] ? x[7] * 27 / x[6] * 0.93 : 0, whip: x[6] ? (x[9] + x[10]) * 3 / x[6] : 0 }; } // 失点のうち、およそ7%は失策がらみとして自責から外す
    leaders(lg) {
      const T = this.t.filter(t => lg === undefined || t.lg === lg), who = {}; T.forEach(t => t.ro.forEach(id => { who[id] = t; })); const g = sum(T, t => t.gd) / T.length, B = Object.keys(who).map(id => this.bat(+id)).filter(Boolean), P = Object.keys(who).map(id => this.pit(+id)).filter(Boolean), q = B.filter(x => x.pa >= g * 3.1), qp = P.filter(x => x.ip >= g * 0.9), top = (L, k, d = -1) => L.slice().sort((a, b) => d * (a[k] - b[k])).slice(0, 5); return { who, avg: top(q, 'avg'), hr: top(B, 'hr'), rbi: top(B, 'rbi'), sb: top(B, 'sb'), era: top(qp, 'era', 1), w: top(P, 'w'), sv: top(P, 'sv'), so: top(P, 'so') };
    }
    // 1人の働き（MVP の計算用）。勝率の高い球団を少し重く
    worth(id, t) { const b = this.bat(id), p = this.pit(id), k = 0.8 + this.pct(t) * 0.45; return k * (b ? (b.obp * 1.8 + b.slg - 1.0) * b.pa / 10 + b.sb * 0.12 + (this.p(id).fStats.def - 60) * 0.12 : p ? (3.9 - p.era) * p.ip / 9 * 1.15 + p.w * 0.35 + p.sv * 0.32 + p.hld * 0.15 : 0); }
    awards(lg) { const L = this.leaders(lg), T = this.t.filter(t => t.lg === lg), all = T.flatMap(t => t.ro.map(id => [id, t])); const mvp = all.map(([id, t]) => [id, this.worth(id, t)]).sort((a, b) => b[1] - a[1])[0][0]; return { L, mvp, list: [['MVP', mvp], ['首位打者', L.avg[0] && L.avg[0].id], ['本塁打王', L.hr[0].id], ['打点王', L.rbi[0].id], ['盗塁王', L.sb[0].id], ['最優秀防御率', L.era[0] && L.era[0].id], ['最多勝', L.w[0].id], ['最多奪三振', L.so[0].id], ['最多セーブ', L.sv[0].id]].filter(x => x[1]).map(([n, id]) => ({ n, id, t: L.who[id].i })) }; }

    // ---------- ポストシーズン ----------
    startPost() {
      const mk = (name, a, b, need, adv) => ({ name, a: a.i, b: b.i, need, wa: adv ? 1 : 0, wb: 0, adv: !!adv, g: [] }), P = this.post = { st: [], i: 0 }; const lgs = this.n === 12 ? [0, 1] : [0]; P.top = lgs.map(l => this.table(l).slice(0, 3).map(t => t.i)); if (this.n > 3) { lgs.forEach(l => { const [, b, c] = P.top[l].map(i => this.t[i]); P.st.push({ ...mk(`${this.lgName(l)}1stステージ`, b, c, 2), lg: l, k: 1 }); }); } this.t.forEach(t => { t.pg = 0; }); this.phase = 'post'; if (this.n < 4) { P.champ = P.top[0][0]; this.phase = 'end'; } // 2・3球団は、143試合の1位が優勝
    }
    lgName(l) { return this.n === 12 ? ['セ・リーグ　', 'パ・リーグ　'][l] : ''; }
    get series() { return this.post && this.post.st[this.post.i]; }
    // シリーズの1試合。上の順位の球団がホーム（日本シリーズは 2-3-2）
    postGame(live) { const s = this.series, k = s.g.length, js = s.k === 3, home = js ? (k < 2 || k > 4) : true, A = this.t[s.a], B = this.t[s.b], h = home ? A : B, v = home ? B : A; return live ? { v, h, s: this.game(v, h, { live: true, ga: v.pg, gb: h.pg }) } : this.postDone(v, h, this.game(v, h, { into: this.pst, ga: v.pg, gb: h.pg })); }
    // 引き分けは再試合をせず、次の試合へ進む。1st は3試合、ファイナルは6試合で、星が並んだら上の順位の球団が勝ち抜ける。日本シリーズは、どちらかが4勝するまで続ける
    static most(s) { return s.k === 1 ? 3 : s.k === 2 ? 6 : 99; }
    postDone(v, h, r) { const s = this.series, aHome = h.i === s.a, ra = aHome ? r.B : r.A, rb = aHome ? r.A : r.B; v.pg++; h.pg++; s.g.push([ra, rb, r.win || 0]); if (ra > rb) s.wa++; else if (rb > ra) s.wb++; const left = Season.most(s) - s.g.length; if (s.wa >= s.need || (left <= 40 && s.wa >= s.wb + left)) s.win = s.a; else if (s.wb >= s.need || (left <= 0 && s.wb > s.wa)) s.win = s.b; return r; }
    nextSeries() {
      const P = this.post, s = this.series; if (!s || s.win === undefined) return; P.i++; if (P.i < P.st.length) return; const done = k => P.st.filter(x => x.k === k), mk = (name, a, b, need, adv, k, lg) => P.st.push({ name, a, b, need, wa: adv ? 1 : 0, wb: 0, adv: !!adv, g: [], k, lg });
      if (s.k === 1) done(1).forEach(x => mk(`${this.lgName(x.lg)}${this.n === 12 ? 'ファイナルステージ' : '優勝決定シリーズ'}`, P.top[x.lg][0], x.win, this.n === 12 ? 4 : 4, true, 2, x.lg)); else if (s.k === 2 && this.n === 12) mk('日本シリーズ', done(2)[0].win, done(2)[1].win, 4, false, 3); else { P.champ = s.win; this.phase = 'end'; }
    }
  }
  root.SeasonCore = { Season, MONTHS, GAMES, NB, NP, NSP, NRP, SIZE, DEADLINE, MAX_TRADES, MAX_SIGN, MAX_ASK };
})(window);
