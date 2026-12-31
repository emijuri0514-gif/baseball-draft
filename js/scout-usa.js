// ドラフト候補ガチャ：日本のドラフトに出ず、メジャーの球団とマイナー契約を結ぶ道。計算だけ（画面は js/scout-app の側）
// ・ふつうは、いちばん下のルーキーリーグから。球団との話し合いがまとまれば、上のクラスから始められる（SPOT）。1年ずつ、1A → ハイA → 2A → 3A → メジャー と上がる。上がれるかは、その年の力（日本のドラフトの目安を0とした強さ）と、向こうの野球に合うかで決まる
// ・同じ段で2年続けて上がれないと「正念場」。もう一度行き詰まると契約が切れる。日本に戻るには、ドラフトで指名される必要がある
// ・メジャーに上がったあとは、6年働くと FA になり、球団を自分で選べる（それまでの年俸は安い）
// ・メジャーの年の成績は、ポスティングで渡った選手と同じ式（js/scout-core の playYear・toMlb）
(function (root) {
  'use strict';
  const SC = root.ScoutCore, P = SC.part, { clamp, pick, gauss } = P;
  const LV = ['ルーキーリーグ', '1A', 'ハイA', '2A', '3A', 'メジャー'], SHORT = ['ルーキー', '1A', 'ハイA', '2A', '3A', 'メジャー'];
  const U = {
    need: [-2.6, -1.0, 0.4, 1.6, 2.6, 3.6], // その段で通用する力。最後はメジャーに呼ばれる線
    bat: 0.55,                                  // 野手は投手より伸び悩みにくいので、上の段ほど線を上げて、同じ強さなら同じくらいの割合にする
    pay: [300, 380, 400, 450, 540],               // マイナーの年俸（万円）
    min: 12000,                                   // メジャーの最低年俸（78万ドルほど）
    arb: [0.28, 0.42, 0.6], fa: 6,                // 4〜6年目の年俸は、FA になったときの値段の何割か
    same: 2, oldest: 30, keep: 0.42, tough: 1.4,                          // 同じ段に何年とどまると正念場か。マイナーのまま契約が切れる年齢。keep：メジャーに残れる出番、tough：下から上がる選手は、日本で実績を残して渡る選手より、出番をもらいにくい
    luck: { slow: 1, money: -0.2, fast: -0.6 }, up: { slow: 0.3, money: 0.15, fast: 0 }, // 球団の育て方：伸びやすさと、昇格の線の高さ
    sd: 2.2, wave: 0.35, back: 34, gap: [-0.2, 0.5] // 運の散らばり、年ごとの調子の波、日本のドラフトに出られる年齢、メジャーに上がってはじめて分かる差 [平均, 散らばり]
  };
  const TYPES = { slow: 'じっくり育てる。昇格はゆっくり', money: '期待の大きさを、契約金で示す', fast: '力があれば、すぐ上げる。育成は手薄' };
  const AGE = { hs: 0.3, univ: -0.2, indie: -0.7, dokuritsu: -0.8 };
  const other = m => (m === 'pitcher' ? 'batter' : 'pitcher');

  // 声をかける球団。日本の調査書とは見る所が違い、飛び抜けた武器と若さが大事になる
  // ctx：{ mode, data, parts, position, stage, seed, two }。two：二刀流の、もう片方 { mode, parts, position }
  function scouts(ctx) {
    const rnd = SC.seeded((ctx.seed || 1) * 7919 + Object.keys(AGE).indexOf(ctx.stage) * 101 + 13); for (let i = 0; i < 5; i++) rnd();
    const at = x => SC.proCompare(x.mode, ctx.data, x.parts, x.position).z, z = ctx.two ? Math.max(at(ctx), at(ctx.two)) : at(ctx), top = Math.max(...ctx.parts.concat(ctx.two ? ctx.two.parts : []).map(p => p.val));
    const v = z * 0.55 + (top - 78) * 0.12 + AGE[ctx.stage] + (ctx.two ? 0.5 : 0) + gauss(rnd) * 0.45, n = clamp(Math.round(v * 1.45 - 0.15), 0, 6);
    return { v: Math.round(v * 100) / 100, z, clubs: clubs(ctx, rnd, v, n, z), test: Math.round(clamp(0.3 + z * 0.12 + (top - 75) * 0.012, 0.06, 0.6) * 100) / 100 };
  }
  function clubs(ctx, rnd, v, n, z) {
    const pool = P.MLB30.slice(), keys = ['slow', 'money', 'fast'];
    const lo = ctx.two ? Math.min(...[ctx, ctx.two].map(x => SC.proCompare(x.mode, ctx.data, x.parts, x.position).z)) : 0, best = ctx.two && (SC.proCompare(ctx.mode, ctx.data, ctx.parts, ctx.position).z >= SC.proCompare(ctx.two.mode, ctx.data, ctx.two.parts, ctx.two.position).z ? ctx.mode : ctx.two.mode);
    return Array.from({ length: n }, (_, i) => {
      const type = keys[i] || pick(keys, rnd), cash = 1500 * Math.exp(v * 0.9) * { slow: 0.8, money: 1.5, fast: 0.75 }[type] * { hs: 1, univ: 1, indie: 0.6, dokuritsu: 0.35 }[ctx.stage] * (0.85 + rnd() * 0.3);
      return { team: pool.splice(Math.floor(rnd() * pool.length), 1)[0], type, lv: 0, bonus: clamp(cash >= 10000 ? Math.round(cash / 1000) * 1000 : Math.round(cash / 100) * 100, 300, 40000), ...(ctx.two ? { way: rnd() < clamp(0.6 + lo * 0.2, 0.3, 0.9) ? 'two' : best } : {}) };
    }).sort((a, b) => b.bonus - a.bonus);
  }
  // 入団テスト。受かると、1球団とだけ契約できる。いちばん下から、契約金は少し
  function test(ctx, p, rnd = Math.random) {
    if (rnd() >= p) return null; const type = pick(Object.keys(TYPES), rnd);
    return { team: pick(P.MLB30, rnd), type, lv: 0, bonus: 100 + Math.floor(rnd() * 5) * 50, test: true, ...(ctx.two ? { way: rnd() < 0.5 ? 'two' : ctx.mode } : {}) };
  }

  // ---------- どのクラスから始めるかの、話し合い ----------
  // 球団は、はじめはルーキーリーグを示す。上のクラスを頼めるのは、全部の球団をあわせて3回まで。断られると、その球団の契約金が少し下がる
  // 通りやすさ：海を渡るときの力が、そのクラスでどれだけ通用するか。昇格の早い球団と、ほかの球団の声が多いときは通りやすい
  // 入団テストに受かった選手は、頼めない
  const SPOT = {
    max: 3, down: 0.9, top: { hs: 2, univ: 3, indie: 3, dokuritsu: 3 }, by: { slow: -0.1, money: 0, fast: 0.12 },
    now(ctx) { const age = ctx.entryAge || SC.STAGE_META[ctx.stage].entryAge, one = x => SC.proCompare(x.mode, ctx.data, P.agedOf({ player: { finalParts: x.parts }, stage: ctx.stage, entryAge: age }, { luck: 0, focus: null }, age), x.position).z - (x.mode === 'batter' ? U.bat * 0.4 : 0); return ctx.two ? Math.max(one(ctx), one(ctx.two)) : one(ctx); },
    p: (ctx, deal, lv, n) => clamp(0.5 + (SPOT.now(ctx) - U.need[lv] - 0.3) * 0.3 + SPOT.by[deal.type] + Math.min(0.15, (n - 1) * 0.04), 0.03, 0.9),
    // 頼めるクラス。いまの約束より上で、その球団に断られたクラスより下
    menu: (ctx, deal) => (deal.test ? [] : [1, 2, 3].filter(lv => lv <= SPOT.top[ctx.stage] && lv > deal.lv && lv < (deal.no || 9))),
    ask(ctx, deal, lv, n, rnd = Math.random) { const ok = rnd() < SPOT.p(ctx, deal, lv, n), was = deal.bonus; if (ok) deal.lv = lv; else { deal.no = lv; const v = was * SPOT.down; deal.bonus = Math.max(100, v >= 10000 ? Math.round(v / 1000) * 1000 : Math.round(v / 50) * 50); } deal.last = { lv, ok, was }; return ok; }
  };

  // ---------- 1年ずつの計算 ----------
  // その年の強さ。二刀流は、強いほう
  function power(x0, st, age, conv, wave) {
    const one = (x, c, s) => SC.proCompare(x.mode, x0.data, P.agedOf(x, s, age, wave), x.player.position).z + c.fit;
    return x0.sides ? Math.max(...['pitcher', 'batter'].map(m => one(x0.sides[m], conv[m], { ...st, luck: st.base - P.LUCK[m] }))) : one(x0, conv, st);
  }
  const G = { batter: [52, 108, 112, 116, 120], start: [11, 22, 23, 24, 25], relief: [16, 36, 39, 43, 46] };
  // マイナーの成績（1行で見せるだけ。通算には入れない）。d：その段で通用する力との差、k：出た割合
  function minorLine(x0, st, age, lv, d, k) {
    const { rnd } = x0; if (x0.sides) return ['pitcher', 'batter'].map(m => minorLine({ ...x0.sides[m], rnd }, st, age, lv, d - 0.2, k * 0.85)).join('／');
    const v = {}; P.agedOf(x0, st, age).forEach(p => { v[p.key] = p.val; });
    if (x0.mode === 'batter') { const g = Math.max(8, Math.round(G.batter[lv] * k)), avg = clamp(0.262 + d * 0.02 + (v.meet - 66) * 0.0011 + gauss(rnd) * 0.011, 0.188, 0.372), hr = Math.round(g * Math.max(0.004, (v.pow - 52) * 0.0042 + d * 0.012) * [0.7, 0.85, 0.9, 1, 1.15][lv] * (0.85 + rnd() * 0.3)); return `${g}試合 打率${avg.toFixed(3).slice(1)} ${hr}本`; }
    const s = x0.role === '先発', g = Math.max(3, Math.round(G[s ? 'start' : 'relief'][lv] * k)), era = clamp((s ? 3.9 : 3.5) - d * 0.8 + gauss(rnd) * 0.35, 0.9, 8.4), dec = Math.round(g * (s ? 0.62 : 0.18)), w = Math.round(dec * clamp(0.5 + (3.9 - era) * 0.13, 0.15, 0.88));
    return `${g}試合 防御率${era.toFixed(2)} ${w}勝${dec - w}敗`;
  }
  const NIL = () => ({ play: 0, g: 0, ip: 0, er: 0, h: 0, hr: 0, rbi: 0, sb: 0, ab: 0, bb: 0, w: 0, l: 0, so: 0, sv: 0, hld: 0, d2: 0, d3: 0, run: 0, ks: 0, ph: 0, pbb: 0, phr: 0, sc: 0, won: [], line: '' });
  const fitOf = conv => (conv.pitcher ? Math.max(conv.pitcher.fit, conv.batter.fit) : conv.fit);
  // 向こうの野球に合うか。プロの成績がないので、日本のプロに入っていたら残したはずの3年から決める
  function convNow(x0, st) {
    const one = x => { const s = { ...st, luck: x0.sides ? st.base - P.LUCK[x.mode] : st.luck, focus: null }; return P.convOf(x.mode, x.role, [5, 6, 7].map(n => P.yearOf({ ...x, two: false }, s, x0.entryAge + n, 0).x), x0.rnd); };
    return x0.sides ? { pitcher: one(x0.sides.pitcher), batter: one(x0.sides.batter) } : one(x0);
  }
  // メジャーに上がると、3Aまでの力が通じる選手と、通じない選手に分かれる
  function meetBig(conv, rnd) {
    const one = c => { const d = U.gap[0] + gauss(rnd) * U.gap[1]; return { ...c, fit: c.fit + d - U.tough, ...(c.avg ? { avg: clamp(c.avg + d * 0.025, 0.7, 1.05) } : { us: c.us - d * 0.3 }) }; };
    return conv.pitcher ? { pitcher: one(conv.pitcher), batter: one(conv.batter) } : one(conv);
  }
  // 次の分かれ道（正念場・契約切れ・メジャーのFA）か、引退まで進める
  function run(x0, c) {
    const { rnd } = x0, st = c.st, u = c.usa, S = c.seasons.slice(), m = { ...(c.major || { direct: 1, kind: 'direct', team: u.team, teams: [], ws: 0, back: 0, deal: null, n: 0, age: 0 }) }, out = { wall: null, cut: null, offer: null };
    const need = i => U.need[i] + (x0.sides ? 0.3 : x0.mode === 'batter' ? U.bat : 0) * i / 5, stop = (k, more) => { out[k] = { i: S.length - 1, age: S[S.length - 1].age, year: S.length, ...more }; };
    for (;;) {
      const age = S.length ? S[S.length - 1].age + 1 : x0.entryAge; if (age > SC.LAST.old || (age > st.maxAge && !u.able)) break; // able：メジャーで半分は出られる力がある
      const wave = gauss(rnd) * U.wave, z = power(x0, st, age, u.conv, 0) + wave, base = { age, z: Math.round(z * 100) / 100, team: u.team };
      if (!u.svc && !u.deal) { // まだメジャーに定着していない：マイナーで1年
        const hurt = rnd() < 0.1, d = z - need(u.lv) - (hurt ? 0.7 : 0), k = hurt ? 0.25 + rnd() * 0.3 : 0.86 + rnd() * 0.14, x = { ...NIL(), ...base, salary: U.pay[u.lv], mi: u.lv, ml: minorLine(x0, st, age, u.lv, d, k), ...(hurt ? { hurt: 1 } : {}), ...(u.next ? { up: u.next } : {}), ...(u.moved ? { moved: 1 } : {}) }; u.next = u.moved = 0;
        const line = need(5) + U.up[u.type] * 0.5, call = !hurt && u.lv >= 3 && z >= line + (u.lv === 3 ? 0.55 : 0) && rnd() < 0.85;
        if (call) { // シーズンの途中で、メジャーに呼ばれる
          const part = 0.2 + rnd() * 0.45, y = P.yearOf(x0, st, age, 0, { conv: u.conv, fit: fitOf(u.conv), n: 2, part, floor: 0.6 }).x, k0 = 1 - part;
          Object.assign(y, { ...base, salary: Math.round((U.min * part + U.pay[u.lv] * k0) / 100) * 100, mi: u.lv, ml: minorLine(x0, st, age, u.lv, d + 0.4, k0), up: x.up, moved: x.moved, us: 1, debut: 1, ws: rnd() < 0.05 }); if (y.ws) m.ws++;
          S.push(y); u.conv = meetBig(u.conv, rnd); u.svc = 1; u.full = 0; m.age = age; m.team = u.team; if (!m.teams.includes(u.team)) m.teams.push(u.team); u.n = 1; out.call = { i: S.length - 1 }; continue;
        }
        S.push(x); u.able = 0;
        const up = d >= 0.15 + U.up[u.type] ? (d >= 1.25 && u.lv < 3 ? 2 : 1) : 0;
        if (up && u.lv < 4) { u.lv = Math.min(4, u.lv + up); u.next = up; u.same = 0; } else u.same += hurt ? 0.5 : 1;
        if (age >= U.oldest && u.lv < 5) { stop('cut', { why: 'age', home: age < U.back }); break; }
        if (u.same >= U.same) { if (u.walls >= 1) { stop('cut', { why: 'stuck', home: age < U.back }); break; } u.walls++; stop('wall', { lv: u.lv, d: Math.round(d * 100) / 100 }); break; }
        continue;
      }
      // メジャーに上がったあと
      const pay = u.deal ? u.deal.pay : u.svc <= 3 ? U.min + (u.svc - 1) * 800 : 0, y = P.yearOf(x0, st, age, pay, { conv: u.conv, fit: fitOf(u.conv), n: u.n, floor: u.deal ? (u.deal.key === 'play' && u.dn < 2 ? 0.8 : 0) : u.svc === 1 ? 0.35 : 0 }), x = y.x, big = x.play >= 0.12;
      const worth = Math.round((y.usPay ? P.twoWorth(x0, { zp: y.usPay.p, zb: y.usPay.b }).two : P.usWorth(y.pro.z + fitOf(u.conv) * 0.6, x0.mode === 'pitcher' && x0.role !== '先発')) / 1000) * 1000;
      if (!u.deal && u.svc > 3) x.salary = Math.max(U.min + 2400, Math.round(worth * U.arb[Math.min(2, u.svc - 4)] / 1000) * 1000);
      Object.assign(x, base, big ? { us: (u.us = (u.us || 1) + 1), ws: x.play >= 0.3 && rnd() < 0.05, ...(u.sign ? { sign: u.sign } : {}) } : { ...NIL(), mi: 4, down: 1, salary: u.deal ? pay : 1500, ml: minorLine(x0, st, age, 4, z - need(4), 0.9) }); if (x.ws) m.ws++;
      if (big && x.play >= 0.7) u.n = 2; u.sign = null; S.push(x); u.able = big && y.share >= SC.LAST.play ? 1 : 0; u.low = y.share < U.keep ? (u.low || 0) + 1 : 0;
      if (u.deal) { // FA で結んだ契約のあいだは、不振でも続く
        u.dn++; if (--u.left > 0) continue;
        if (y.share < 0.5 || age >= SC.LAST.old) { stop('cut', { why: 'end', home: age < U.back + 2 }); break; }
        u.left = age >= 34 ? 1 : 2 + Math.floor(rnd() * 3); u.deal = { ...u.deal, key: '', years: u.left, pay: Math.max(U.min, Math.round(worth * (0.9 + rnd() * 0.2) / 1000) * 1000) }; u.sign = { years: u.left, pay: u.deal.pay };
        if (rnd() < 0.33) { u.team = pick(P.MLB30.filter(q => q !== u.team), rnd); m.teams.push(u.team); }
        continue;
      }
      if (u.low >= 2) { stop('cut', { why: 'big', home: age < U.back }); break; } // 2年続けてメジャーに残れない
      if (big) u.svc++;
      if (u.svc > U.fa) {
        if (y.share < 0.4 || age >= 38) { stop('cut', { why: 'end', home: age < U.back + 2 }); break; }
        const zz = y.pro.z + fitOf(u.conv) * 0.6 + 0.4, o = P.dealsOf(x0, { ...x, age, zp: x.zp, zb: x.zb }, zz); o.deals.forEach(q => { q.pay = Math.max(U.min, q.pay); }); stop('offer', { kind: 'usfa', n: o.n, deals: o.deals }); break;
      }
    }
    return { ...c, ...out, call: out.call || c.call || null, seasons: S, usa: u, major: u.svc ? m : c.major || null, fork: null, fa: null };
  }
  const x0Of = (player, data, rnd, way) => P.careerBase(player, data, rnd, way || 'two');
  // 契約して、最初の分かれ道まで。deal：scouts の clubs か test の返り値。focus：アメリカで磨く武器
  function start(player, data, deal, focus, rnd = Math.random) {
    const way = deal.way, x0 = x0Of(player, data, rnd, way), stay = player.finalParts.find(p => p.key === (x0.mode === 'batter' ? 'def' : 'sta')), base = gauss(rnd) * U.sd + U.luck[deal.type];
    const st = { maxAge: Math.min(43, Math.round(36.5 + Math.max(0, (stay.val - 66) * 0.12) + gauss(rnd) * 1.6)), base, luck: base - P.LUCK[x0.mode], focus: { key: focus, up: 2.5 + rnd() * 4 } };
    const usa = { team: deal.team, type: deal.type, lv: deal.lv, from: deal.lv, test: !!deal.test, same: 0, walls: 0, svc: 0, conv: convNow(x0, st) };
    return P.sumUp(x0, run(x0, { direct: { team: deal.team, type: deal.type, lv: deal.lv, bonus: deal.bonus, test: !!deal.test, age: x0.entryAge, focus }, bonus: deal.bonus, seasons: [], st, usa, major: null, first: { none: true, titles: [], metrics: [], summary: '', salary: '' }, used: [], got: [], ...(x0.two ? { way: x0.sides ? 'two' : x0.mode, turned: null } : {}) }));
  }
  const copy = c => ({ ...c, usa: { ...c.usa }, st: { ...c.st }, seasons: c.seasons.slice() });
  // 正念場の選び方。move：別の球団に移る、form：フォームを作り直す（当たり外れが大きい）、relief：先発から救援へ（player.position は、画面の側で先に変えておく）
  function wall(career, player, data, how, rnd = Math.random) {
    const c = copy(career), x0 = x0Of(player, data, rnd, c.way), add = v => { c.st.base += v; c.st.luck += v; };
    if (how === 'move') { c.usa.team = pick(P.MLB30.filter(t => t !== c.usa.team), rnd); c.usa.type = pick(['slow', 'fast'], rnd); c.usa.moved = 1; add(0.8 + gauss(rnd) * 1.4); }
    if (how === 'form') add(0.6 + gauss(rnd) * 3.4);
    if (how === 'relief') { c.usa.conv = convNow(x0, c.st); add(1.2 + gauss(rnd) * 1.2); }
    c.usa.same = 0; c.how = (c.how || []).concat(how); return P.sumUp(x0, run(x0, c));
  }
  // メジャーで6年働いたあとの、自分で選ぶ契約
  function sign(career, player, data, deal, rnd = Math.random) {
    const c = copy(career), way = deal.way || c.way, x0 = x0Of(player, data, rnd, way), n = c.offer.n; if (c.way === 'two' && way !== 'two') { c.turned = { age: c.offer.age, way, us: true, i: c.offer.i }; c.usa.conv = c.usa.conv[way] || c.usa.conv; } if (c.way) c.way = way;
    c.usa = { ...c.usa, team: deal.team, deal, left: deal.years, dn: 0, sign: { years: deal.years, pay: deal.pay } }; c.major = { ...c.major, teams: c.major.teams.concat(c.major.teams[c.major.teams.length - 1] === deal.team ? [] : deal.team), deal, dealAge: c.offer.age + 1, n };
    return P.sumUp(x0, run(x0, c));
  }
  // 契約が切れて、ここで引退する
  const end = career => ({ ...career, cut: null, wall: null, offer: null, over: 1 });
  // 日本に戻るときの能力：アメリカで伸びたぶん（伸び悩んだぶん）を足す。年齢での衰えは、このあとの計算に入る
  function homeParts(career, player, data, mode) {
    const last = career.seasons[career.seasons.length - 1].age, from = career.direct.age, i = last - from, x = { player: { ...player }, stage: 'dokuritsu', entryAge: from }, luck = mode ? career.st.base - P.LUCK[mode] : career.st.luck, grow = Math.max(0, Math.min(last, 25) - from) * 0.4 + luck * Math.min(1, i / 4), f = career.st.focus;
    return x.player.finalParts.map(p => { const m = grow + (f && f.key === p.key ? f.up * Math.min(1, i / 3) : 0); return { ...p, val: Math.round(clamp(p.val + m, 35, 96)), em: p.em === undefined ? undefined : clamp(p.em + m * 0.022, 0.2, 2.6), kmh: p.kmh ? Math.round(clamp(p.kmh + m * 0.45, 132, 166)) : undefined }; });
  }
  // その能力で直接渡ったとき、メジャーの試合に出られる割合（何十回か計算して数える）。正念場では、球団を移る → フォームを変える
  function odds(player, data, deal, focus, n = 110) {
    let ok = 0; for (let k = 0; k < n; k++) { let c = start(player, data, deal, focus); for (let g = 0; g < 4 && c.wall && !c.call; g++) c = wall(c, player, data, g ? 'form' : 'move'); if (c.call) ok++; }
    return ok / n;
  }

  // ---------- 強行指名のあとの、球団との交渉 ----------
  // 11月から12月まで3回。1回に1つずつ、入団するなら約束してほしいことを伝える。約束してもらえるかは、指名の順位と、その球団の熱心さで決まる
  // c：{ round, heat, z, stage, two（二刀流を望んでいるのに、片方だけの方針か） }
  const RAID = {
    max: 3,
    ASK: {
      post: { t: '将来、メジャーへ行く道を約束してほしい', n: 'ポスティングが早くなる', got: '早めのポスティング', ok: '「結果を出したら、必ず送り出します。約束します」', no: '「先のことまでは、約束できません」', p: () => 0 },
      first: { t: '1年目から、一軍で使ってほしい', n: 'プロに早く慣れる', got: '1年目から一軍で', ok: '「開幕から、一軍で競争してもらいます」', no: '「まずは二軍で、体を作ってほしい」', p: c => (c.z >= 1.5 ? 0.15 : c.z >= 0.5 ? 0 : -0.2) - (c.stage === 'hs' ? 0.08 : 0) },
      cash: { t: '契約金と年俸で、評価を示してほしい', n: '契約金と1年目の年俸が上がる', got: '契約金の上乗せ', ok: '「うちが出せる、いちばん上の額を用意します」', no: '「その順位で出せる額は、決まっているんです」', p: () => 0.12 },
      two: { t: '投手と野手の、両方をやらせてほしい', n: '二刀流で入団できる', got: '二刀流', ok: '「前例は、うちが作ります。両方やりましょう」', no: '「うちでは、片方に絞ってほしい」', p: () => -0.05 }
    },
    open: () => ({ n: 0, used: [], got: [], last: null }),
    menu: (q, c) => ['post', 'first', 'cash'].concat(c.two ? ['two'] : []).filter(k => !q.used.includes(k)),
    ask(q, k, c, rnd = Math.random) { const p = clamp((c.round <= 1.5 ? 0.6 : c.round <= 3 ? 0.45 : 0.3) + (c.heat - 88) * 0.012 + RAID.ASK[k].p(c), 0.1, 0.92), ok = rnd() < p; q.used.push(k); if (ok) q.got.push(k); q.last = { k, ok }; q.n++; return q; }
  };
  const best = c => Math.max(...c.seasons.map(x => (x.us ? 5 : x.mi)));
  SC.usa = { U, LV, SHORT, TYPES, scouts, test, start, wall, sign, end, homeParts, best, other, odds, RAID, SPOT };
})(typeof window !== 'undefined' ? window : globalThis);
