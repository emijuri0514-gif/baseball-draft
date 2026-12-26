// 能力値ガチャの中身（能力の抽選・称号・143試合の成績）。画面（gacha.html）と、確かめ用の node のプログラムの両方から使う。
// ・能力は data/gacha-players.json（ゲーム本体の選手データから作る）の選手から、項目ごとに1人ずつ同じ確率で選ぶ
// ・成績の式（FIT）は、能力値の元になった成績（Wikipedia 日本語版・2024〜2026年の一軍）に、能力値の1次式を最小二乗で合わせたもの。
//   野手は打席あたり、投手は打者あたりの割合。合わせ方の道具と元の成績は公開していない（数字だけをここに置く）
// ・タイトルの目安（HINT）は、同じ成績の各年の上位2人の平均（3年分）
(function (root) {
  'use strict';

  const FIT = {
    bat: {
      hr: [-0.109642, ['pow', 0.002506], ['meet', -0.000714]],
      h: [0.074954, ['meet', 0.003382], ['run', 0.00045], ['pow', -0.001936]],
      bb: [-0.010081, ['em', 0.096418], ['pow', -0.000056], ['meet', 0.00005]],
      so: [0.232324, ['meet', -0.005093], ['pow', 0.004269]],
      d2: [0.042171, ['pow', 0.004668], ['run', -0.002747]],
      d3: [-0.112305, ['run', 0.001831]],
      sba: [1.113563, ['run', -0.039241], ['run2', 0.000344]],
      sbr: [-0.719055, ['run', 0.018805]]
    },
    pit: {
      // 投手は最速（km/h）も入れて合わせた（最速が分かる投手だけ）。同じ球威なら、最速が速いほど打たれる安打・本塁打が減り、三振はほとんど増えない
      so: [-0.902013, ['pow', 0.014559], ['con', -0.001085], ['kmh', 0.000459]],
      bb: [0.256871, ['con', -0.003349], ['pow', 0.000412], ['kmh', 0.000222]],
      hr: [0.137318, ['pow', -0.000782], ['con', 0.000158], ['kmh', -0.000465]],
      h: [0.559516, ['pow', -0.002837], ['con', 0.001018], ['kmh', -0.001546]],
      ipgs: [1.064304, ['sta', 0.071535]]
    }
  };
  const HINT = { avg: 0.311, hr: 35, sb: 35, obp: 0.401, era: 1.57, pso: 170, sv: 42, hld: 41 };

  const BAT_CATS = [
    { key: 'meet', label: 'ミート', en: 'CONTACT' },
    { key: 'pow', label: 'パワー', en: 'POWER' },
    { key: 'run', label: '走力', en: 'SPEED' },
    { key: 'def', label: '守備', en: 'DEFENSE' },
    { key: 'eye', label: '選球眼', en: 'EYE' }
  ];
  const PIT_CATS = [
    { key: 'pow', label: '球威', en: 'STUFF' },
    { key: 'con', label: '制球', en: 'CONTROL' },
    { key: 'sta', label: 'スタミナ', en: 'STAMINA' },
    { key: 'vel', label: '最速', en: 'VELOCITY' }
  ];
  const KMH_AVG = 155;  // 最速の分からないとき（古い呼び出し方）に使う値（表の平均に近い値）

  // レア度（点＝能力の平均）。区切りは、ふつうにタップしたとき（PERFECT 15%・GREAT 30%・GOOD 35%・MISS 20% と仮定）の10万回の抽選で
  // 上から 1%（UR）・15%（SSR）・35%（SR）・65%（R）になる値。tier は 3D の演出の強さ
  // その後、リクエストが通る確率（TAP）を上げたので、いまの出方は UR 1.5〜1.8%・SSR 18〜21%・SR 22%・R 28〜29%・N 27〜30%（同じ仮定の100万回）
  const RARITY = [['N', 'N', 1], ['R', 'R', 1], ['SR', 'SR', 2], ['SSR', 'SSR', 3], ['UR', 'UR LEGEND', 4]];
  const RARITY_CUTS = { batter: [0, 68.4, 71.4, 74.8, 80.8], pitcher: [0, 73.5, 76, 78.8, 83.5] };

  const TAP = {
    PERFECT: { code: 'PERFECT', upgradeRate: 0.55 },
    GREAT: { code: 'GREAT', upgradeRate: 0.35 },
    GOOD: { code: 'GOOD', upgradeRate: 0.2 },
    MISS: { code: 'MISS', upgradeRate: 0.1 }
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function lin(f, x) { let v = f[0]; for (let i = 1; i < f.length; i++) v += f[i][1] * x[f[i][0]]; return v; }
  const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
  function gauss(rnd) { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / Math.sqrt(0.5); }

  // ---------- 能力の抽選 ----------
  function cats(mode) { return mode === 'batter' ? BAT_CATS : PIT_CATS; }
  function poolOf(mode, data) { return mode === 'batter' ? data.batters : data.pitchers; }
  function partFrom(c, p) { return { key: c.key, label: c.label, en: c.en, name: p.n, team: p.t, val: p[c.key], em: c.key === 'eye' ? p.em : undefined, kmh: c.key === 'vel' ? p.kmh : undefined }; }
  // その項目の値を持っている選手だけから選ぶ（OB は選球眼の値が無いので選球眼の枠に、最速の分からない投手は最速の枠に出ない）
  function poolFor(pool, key) { return pool.filter(p => p[key] != null); }
  function rollParts(mode, data, rnd = Math.random) {
    const pool = poolOf(mode, data);
    return cats(mode).map(c => partFrom(c, pick(poolFor(pool, c.key), rnd)));
  }
  // 監督リクエスト。タップの判定で決まる確率（rate）で通ると、低い能力（その項目の上位10人より下）を、その項目の上位10人の誰かに入れ替える。
  // 出方はパチンコの台のように、色（虹・赤）と入れ替わる枚数の組み合わせを決めておく（画面のカットインに出す期待度と合わせる）：
  //   虹：入れ替え 100%（2枚 80%・1枚 20%）／赤：2枚 20%・1枚 50%・判定通り（入れ替えなし）30%。虹と赤の出る割合は 1:3
  // 通ったときは、色と枚数を上の割合（虹2枚 .20・虹1枚 .05・赤2枚 .15・赤1枚 .375）で選ぶ。通らなかったときに「赤の判定通り」を出す割合は、
  // 赤の中で判定通りが 30% になるように決める（通る確率 rate が高いほど多く出る）。低い能力が1つしかないときは2枚にならない（1枚）
  const REQUEST_TABLE = { win: [['rainbow', 2, 0.20], ['rainbow', 1, 0.05], ['red', 2, 0.15], ['red', 1, 0.375]], missPerWin: 0.225 / 0.775 };
  function lowSlots(mode, data, parts) {
    const pool = poolOf(mode, data);
    const tops = {};
    cats(mode).forEach(c => { const s = poolFor(pool, c.key).sort((a, b) => b[c.key] - a[c.key]); tops[c.key] = s.slice(0, 10); });
    const low = parts.map((p, i) => i).filter(i => parts[i].val < tops[parts[i].key][9][parts[i].key]);
    low.sort((a, b) => parts[a].val - parts[b].val);
    return { tops, low };
  }
  function rollRequest(rate, lowCount, rnd = Math.random) {
    if (!lowCount) return { show: false, color: null, count: 0 };
    if (rnd() < rate) {
      let u = rnd() * 0.775, pick = REQUEST_TABLE.win[REQUEST_TABLE.win.length - 1];
      for (const w of REQUEST_TABLE.win) { if (u < w[2]) { pick = w; break; } u -= w[2]; }
      return { show: true, color: pick[0], count: Math.min(pick[1], lowCount) };
    }
    const q = rate >= 1 ? 0 : Math.min(1, REQUEST_TABLE.missPerWin * rate / (1 - rate));
    return rnd() < q ? { show: true, color: 'red', count: 0 } : { show: false, color: null, count: 0 };
  }
  function upgradeParts(mode, data, parts, rate, rnd = Math.random) {
    const { tops, low } = lowSlots(mode, data, parts);
    const request = rollRequest(rate, low.length, rnd);
    const out = parts.slice(); const idx = [];
    for (let k = 0; k < request.count; k++) { const i = low[k]; const c = cats(mode)[i]; out[i] = partFrom(c, pick(tops[c.key], rnd)); idx.push(i); }
    return { parts: request.count ? out : parts, upgradedIdx: idx, request };
  }
  function scoreOf(parts) { return Math.round(parts.reduce((s, p) => s + p.val, 0) / parts.length * 10) / 10; }
  function rarityOf(mode, score) {
    const cuts = RARITY_CUTS[mode]; let i = 0;
    for (let k = cuts.length - 1; k >= 0; k--) if (score >= cuts[k]) { i = k; break; }
    const r = RARITY[i];
    return { code: r[0], label: r[1], tier: r[2], level: i };
  }
  // AI査定の推定年俸（万円）。ゲームの中で成績から出す目安で、実在の年俸とは関係ない（野手は OPS・本塁打・盗塁・守備・タイトル、投手は防御率×投球回・勝利・奪三振・セーブ・ホールド・タイトル。上限10億円）
  function yen(man) { man = Math.round(man / 100) * 100; return man >= 10000 ? `${Math.floor(man / 10000)}億${man % 10000 ? (man % 10000).toLocaleString() + '万' : ''}円` : `${man.toLocaleString()}万円`; }
  function epithet(mode, parts, role) {
    const m = {}; parts.forEach(p => { m[p.key] = p.val; });
    if (mode === 'batter') {
      if (m.pow >= 80 && m.run >= 80) return '走って打てる長距離砲';
      if (m.meet >= 80 && m.pow >= 80) return '打率も本塁打も残す強打者';
      if (m.pow >= 82) return 'ロマン砲';
      if (m.meet >= 80 && m.eye >= 80) return '選球眼のいい安打製造機';
      if (m.run >= 82) return 'グラウンドを駆ける韋駄天';
      if (m.def >= 78) return '守備で魅せる職人';
      if (m.eye >= 82) return '四球を選ぶ出塁の鬼';
      return '何でもこなすバランス型';
    }
    if (m.pow >= 84 && m.con >= 78) return role === '先発' ? '球界を代表する本格派エース' : '最後を締める剛腕';
    if (m.pow >= 84) return '球威で押す剛腕';
    if (m.con >= 80) return '精密機械';
    if (m.sta >= 80 && role === '先発') return 'イニングを食べる鉄腕';
    return '試合をつくる実戦派';
  }

  // ---------- 143試合 ----------
  const AVG_BATTER = { meet: 69, pow: 72, run: 71, em: 1 };
  function batRates(x) {
    const hr = clamp(lin(FIT.bat.hr, x), 0.002, 0.085);
    const h = clamp(lin(FIT.bat.h, x), 0.12, 0.30);
    const bb = clamp(lin(FIT.bat.bb, x), 0.025, 0.2);
    const so = clamp(lin(FIT.bat.so, x), 0.05, 0.35);
    const d2 = clamp(lin(FIT.bat.d2, x), 0.08, 0.35);
    const d3 = clamp(lin(FIT.bat.d3, x), 0, 0.06);
    return { hr, h, bb, so, d2, d3, out: Math.max(0.2, 1 - hr - h - bb - so) };
  }
  // 打席の結果を1つ選ぶ
  function rollPA(r, rnd) {
    const tot = r.hr + r.h + r.bb + r.so + r.out;
    let u = rnd() * tot;
    if ((u -= r.hr) < 0) return 'HR';
    if ((u -= r.h) < 0) { const v = rnd(); return v < r.d3 ? '3B' : v < r.d3 + r.d2 ? '2B' : '1B'; }
    if ((u -= r.bb) < 0) return 'BB';
    if ((u -= r.so) < 0) return 'SO';
    return 'OUT';
  }
  // 走者の進み方（よくある進み方の簡単な決まり）。返す値は入った点の数。bases は [一塁, 二塁, 三塁] に走者の番号（いなければ -1）
  function advance(bases, res, batter, outs, rnd, onRun) {
    let runs = 0; const b = bases;
    const score = i => { if (i >= 0) { runs++; onRun(i); } };
    if (res === 'HR') { b.forEach(score); score(batter); b[0] = b[1] = b[2] = -1; }
    else if (res === '3B') { b.forEach(score); b[0] = b[1] = -1; b[2] = batter; }
    else if (res === '2B') { score(b[2]); score(b[1]); const r1 = b[0]; b[0] = b[1] = b[2] = -1; if (r1 >= 0) { if (rnd() < 0.4) score(r1); else b[2] = r1; } b[1] = batter; }
    else if (res === '1B') {
      score(b[2]); b[2] = -1;
      if (b[1] >= 0) { if (rnd() < 0.6) score(b[1]); else b[2] = b[1]; b[1] = -1; }
      if (b[0] >= 0) { if (b[2] < 0 && rnd() < 0.3) b[2] = b[0]; else b[1] = b[0]; }
      b[0] = batter;
    } else if (res === 'BB') {
      if (b[0] >= 0) { if (b[1] >= 0) { if (b[2] >= 0) score(b[2]); b[2] = b[1]; } b[1] = b[0]; }
      b[0] = batter;
    } else if (res === 'OUT' && outs < 2) {
      if (b[2] >= 0 && rnd() < 0.35) { score(b[2]); b[2] = -1; }
      if (b[1] >= 0 && b[2] < 0 && rnd() < 0.3) { b[2] = b[1]; b[1] = -1; }
    }
    return runs;
  }

  // 野手：味方8人は平均的な打者。作った選手は4番。143試合を回して、打席・打点・得点が自然に決まる
  function simulateBatter(parts, rnd = Math.random) {
    const m = {}; parts.forEach(p => { m[p.key] = p.val; if (p.key === 'eye') m.em = p.em; });
    const me = batRates(m), mate = batRates(AVG_BATTER);
    const sbaRate = clamp(lin(FIT.bat.sba, { run: m.run, run2: m.run * m.run }), 0, 0.45);
    const sbOk = clamp(lin(FIT.bat.sbr, { run: m.run }), 0.4, 0.92);
    const st = { pa: 0, ab: 0, h: 0, d2: 0, d3: 0, hr: 0, bb: 0, so: 0, rbi: 0, r: 0, sb: 0, cs: 0 };
    let teamRuns = 0, lineupPos = 0;
    for (let g = 0; g < 143; g++) {
      for (let inn = 0; inn < 9; inn++) {
        let outs = 0; const bases = [-1, -1, -1];
        while (outs < 3) {
          const slot = lineupPos % 9; lineupPos++;
          const isMe = slot === 3;
          const res = rollPA(isMe ? me : mate, rnd);
          if (isMe) { st.pa++; if (res !== 'BB') st.ab++; if (res === 'HR' || res === '1B' || res === '2B' || res === '3B') st.h++; if (res === '2B') st.d2++; if (res === '3B') st.d3++; if (res === 'HR') st.hr++; if (res === 'BB') st.bb++; if (res === 'SO') st.so++; }
          if (res === 'SO' || res === 'OUT') {
            if (res === 'OUT' && outs < 2 && bases[0] >= 0 && rnd() < 0.12) { outs += 2; bases[0] = -1; if (outs >= 3) break; continue; }
            const runs = advance(bases, res, slot, outs, rnd, i => { if (i === 3) st.r++; });
            if (isMe) st.rbi += runs; teamRuns += runs; outs++;
            continue;
          }
          const runs = advance(bases, res, slot, outs, rnd, i => { if (i === 3) st.r++; });
          if (isMe) st.rbi += runs; teamRuns += runs;
          // 盗塁：作った選手が一塁にいて二塁が空いていれば、走力で決まる割合で走る
          if (bases[0] === 3 && bases[1] < 0 && (res === '1B' || res === 'BB') && rnd() < sbaRate) {
            if (rnd() < sbOk) { st.sb++; bases[1] = 3; bases[0] = -1; } else { st.cs++; bases[0] = -1; outs++; }
          }
        }
      }
    }
    const avg = st.h / st.ab, obp = (st.h + st.bb) / st.pa, slg = (st.h + st.d2 + 2 * st.d3 + 3 * st.hr) / st.ab;
    // タイトル：打率・本塁打・盗塁・出塁率は 2024〜2026年の各年の上位2人の平均（HINT）に届いたら。打点は元の成績に無いので 102打点
    const titles = [];
    const tAvg = avg >= HINT.avg, tHr = st.hr >= HINT.hr, tRbi = st.rbi >= 102;
    if (tAvg && tHr && tRbi) titles.push('👑 三冠王');
    if (avg >= 0.3 && st.hr >= 30 && st.sb >= 30) titles.push('⚡ トリプルスリー');
    if (tAvg) titles.push('首位打者');
    if (tHr) titles.push('本塁打王');
    if (tRbi) titles.push('打点王');
    if (st.sb >= HINT.sb) titles.push('盗塁王');
    if (obp >= HINT.obp) titles.push('最高出塁率');
    if (m.def >= 78) titles.push('ゴールデン・グラブ賞');
    const ops = obp + slg;
    const f3 = v => v.toFixed(3).replace(/^0/, '');
    let comment;
    if (titles.includes('⚡ トリプルスリー')) comment = `打率${f3(avg)}・${st.hr}本塁打・${st.sb}盗塁。走攻そろった、めったに見られない1年。`;
    else if (st.hr >= 40) comment = `${st.hr}本塁打。打席に立つだけで球場がざわつくシーズンだった。`;
    else if (avg >= 0.3 && st.hr >= 25) comment = `打率${f3(avg)}で${st.hr}本。確実性と長打を両方そなえた中軸。`;
    else if (avg >= 0.3) comment = `打率${f3(avg)}。広角に打ち分けて、ヒットを積み重ねた。`;
    else if (st.sb >= 30) comment = `${st.sb}盗塁。一塁に出れば次の塁を狙う、相手には嫌な存在。`;
    else if (st.bb >= 90) comment = `${st.bb}四死球。ボールを見きわめて出塁を重ねた。`;
    else if (ops >= 0.8) comment = `OPS ${ops.toFixed(3)}。中軸として十分な数字を残した。`;
    else comment = `${st.pa}打席に立ち、${st.h}安打・${st.rbi}打点。1年を通して打線に名前を連ねた。`;
    return {
      metrics: [
        { label: '打率', value: f3(avg), hi: avg >= 0.3 },
        { label: '本塁打', value: `${st.hr}本`, hi: st.hr >= 30 },
        { label: '打点', value: `${st.rbi}`, hi: st.rbi >= 95 },
        { label: '安打', value: `${st.h}`, hi: st.h >= 160 },
        { label: '盗塁', value: `${st.sb}`, hi: st.sb >= 30 },
        { label: 'OPS', value: ops.toFixed(3), hi: ops >= 0.9 },
        { label: '四死球', value: `${st.bb}`, hi: st.bb >= 75 }
      ],
      salary: yen(Math.min(100000, 1500 + Math.max(0, ops - 0.6) * 45000 + st.hr * 350 + st.sb * 100 + Math.max(0, m.def - 60) * 150 + titles.length * 5000)),
      titles, comment, raw: { ...st, avg, obp, slg, ops, teamRunsPerGame: teamRuns / 143 },
      summary: `打率${f3(avg)} ${st.hr}本 ${st.rbi}打点 ${st.sb}盗塁 OPS${ops.toFixed(3)}`
    };
  }

  // 投手：1人の打者ごとに結果を出し、アウト3つで1回。点は走者の進み方の決まりで入る
  // 投手の式は、合わせた成績の中で一番高い球威（87）を超えると強くなりすぎる（OB や、今の選手でもいちばん上）。
  // そこで、成績の計算のときだけ 84 を超えた分を半分に数える（能力値の表示はそのまま）
  const PIT_SOFT = 84;
  const soft = v => v <= PIT_SOFT ? v : PIT_SOFT + (v - PIT_SOFT) * 0.5;
  function pitRates(x0) {
    const x = { pow: soft(x0.pow), con: soft(x0.con), sta: x0.sta, kmh: x0.kmh ?? KMH_AVG };
    const so = clamp(lin(FIT.pit.so, x), 0.08, 0.4);
    const bb = clamp(lin(FIT.pit.bb, x), 0.025, 0.16);
    const hr = clamp(lin(FIT.pit.hr, x), 0.004, 0.04);
    const h = clamp(lin(FIT.pit.h, x), 0.1, 0.26);
    const mate = batRates(AVG_BATTER);
    return { hr, h, bb, so, d2: mate.d2, d3: mate.d3, out: Math.max(0.2, 1 - hr - h - bb - so) };
  }
  function pitchInnings(r, outsTarget, rnd, cap) {
    let outs = 0, runs = 0, so = 0, bb = 0, h = 0, hr = 0, bf = 0;
    const bases = [-1, -1, -1];
    while (outs < outsTarget) {
      const res = rollPA(r, rnd); bf++;
      if (res === 'SO') so++; if (res === 'BB') bb++; if (res === 'HR') hr++;
      if (res === 'HR' || res === '1B' || res === '2B' || res === '3B') h++;
      if (res === 'OUT' && outs % 3 < 2 && bases[0] >= 0 && rnd() < 0.12) { outs += 2; bases[0] = -1; }
      else { runs += advance(bases, res, 0, outs % 3, rnd, () => {}); if (res === 'SO' || res === 'OUT') outs++; }
      if (outs % 3 === 0 && (res === 'SO' || res === 'OUT')) { bases[0] = bases[1] = bases[2] = -1; }
      if (cap && runs >= cap && outs >= 3) break;
    }
    return { outs, runs, so, bb, h, hr, bf };
  }
  function poisson(lam, rnd) { let k = 0, p = Math.exp(-lam), s = p, u = rnd(); while (u > s && k < 30) { k++; p *= lam / k; s += p; } return k; }
  const TEAM_RUNS9 = 3.4, PEN_RUNS9 = 2.6, ER_SHARE = 0.92;
  // 打者ごとの計算だけでは、投手の防御率の差が実際より小さく（先発：散らばり 0.31、実際は3年分の運を除いて約 0.54）、平均も低く出る（2.28、実際 2.99）。
  // そこで、球威・制球・最速から見込む防御率（E）が平均から離れている分を広げ、平均の差も足して、1回ごとの失点に足し引きする（足すときはポアソン、引くときは間引き）
  const ERA_ADJ = { sp: { off: 0.72, k: 0.5, mx: 2.35 }, rp: { off: 0.22, k: 0.24, mx: 2.17 }, e: [17.81897, -0.09438, -0.0205, -0.04406] };
  function adjustRuns(runs, ip, shift9, expect, rnd) {
    if (shift9 > 0) return runs + poisson(shift9 * ip / 9, rnd);
    const p = Math.min(0.9, -shift9 / Math.max(0.3, expect)); let r = 0;
    for (let i = 0; i < runs; i++) if (rnd() >= p) r++;
    return r;
  }
  // PEN：抑え・中継ぎが1年に任される場面（セーブ・ホールドの機会）の数。平均的な投手で base、見込む防御率が1点良いと up だけ増え、年によって wave ほど揺れる
  const PEN = { sv: [41, 7, 2.2], hld: [40, 7, 2.2] };
  // fair：上の数え方をする（能力値ガチャ）。渡さなければ、だれでも抑え42・中継ぎ40（候補ガチャは、出番の数を自分の側で決めている）
  function simulatePitcher(parts, role, rnd = Math.random, fair = false) {
    const m = {}; parts.forEach(p => { m[p.key] = p.val; if (p.key === 'vel') m.kmh = p.kmh; });
    const r = pitRates(m);
    const expect = Math.max(1.3, ERA_ADJ.e[0] + ERA_ADJ.e[1] * soft(m.pow) + ERA_ADJ.e[2] * soft(m.con) + ERA_ADJ.e[3] * (m.kmh ?? KMH_AVG));
    const adj = role === '先発' ? ERA_ADJ.sp : ERA_ADJ.rp;
    const shift9 = adj.off + adj.k * (expect - adj.mx);
    let outs = 0, runs = 0, so = 0, bb = 0, h = 0, hr = 0, w = 0, l = 0, sv = 0, hld = 0, g = 0, gs = 0;
    if (role === '先発') {
      gs = g = 25 + Math.round(gauss(rnd) * 0.7);
      const ipgs = clamp(lin(FIT.pit.ipgs, m), 4.5, 7.8);
      for (let i = 0; i < gs; i++) {
        const target = Math.round(clamp(ipgs + gauss(rnd) * 0.9, 3, 9) * 3);
        const s = pitchInnings(r, target, rnd, 6);
        s.runs = adjustRuns(s.runs, s.outs / 3, shift9, expect, rnd);
        outs += s.outs; runs += s.runs; so += s.so; bb += s.bb; h += s.h; hr += s.hr;
        const ip = s.outs / 3, rest = Math.max(0, 9 - ip);
        const mine = poisson(TEAM_RUNS9 * ip / 9, rnd), later = poisson(TEAM_RUNS9 * rest / 9, rnd), pen = poisson(PEN_RUNS9 * rest / 9, rnd);
        const lead = mine - s.runs, fin = lead + later - pen;
        if (ip >= 5 && lead > 0 && fin > 0) w++; else if (lead < 0 && fin < 0) l++;
      }
    } else {
      g = 52 + Math.round(gauss(rnd) * 3);
      const [b0, up, wave] = role === '抑え' ? PEN.sv : PEN.hld, turns = fair ? Math.round(clamp(b0 + (ERA_ADJ.rp.mx - expect) * up + gauss(rnd) * wave, 28, 50)) : role === '抑え' ? 42 : 40;
      for (let i = 0; i < g; i++) {
        const s = pitchInnings(r, 3, rnd, 0);
        s.runs = adjustRuns(s.runs, 1, shift9, expect, rnd);
        outs += s.outs; runs += s.runs; so += s.so; bb += s.bb; h += s.h; hr += s.hr;
        const u = rnd();
        const lead = u < 0.4 ? 1 : u < 0.75 ? 2 : 3;
        const chance = i < turns;
        if (chance) {
          if (s.runs < lead) { if (role === '抑え') sv++; else hld++; }
          else if (s.runs > lead && rnd() < 0.7) l++;
        } else if (s.runs === 0 && rnd() < 0.3) w++;
      }
    }
    const ip = outs / 3, er = Math.round(runs * ER_SHARE);
    const era = er * 9 / Math.max(1, ip), whip = (h + bb) / Math.max(1, ip);
    const ipStr = `${Math.floor(outs / 3)}${outs % 3 ? '.' + (outs % 3) : ''}`;
    // タイトル：防御率・奪三振・セーブ・ホールドは 2024〜2026年の各年の上位2人の平均（HINT）。勝利は元の成績に無いので 15勝
    const titles = [];
    if (role === '先発' && ip >= 143 && era <= 1.95 && w >= 15 && so >= HINT.pso) titles.push('👑 沢村賞');
    if (role === '先発' && w >= 15) titles.push('最多勝');
    if (role === '先発' && ip >= 143 && era <= HINT.era) titles.push('最優秀防御率');
    if (so >= HINT.pso) titles.push('最多奪三振');
    if (role === '抑え' && sv >= HINT.sv) titles.push('最多セーブ');
    if (role === '中継ぎ' && hld >= HINT.hld) titles.push('最優秀中継ぎ');
    let comment;
    if (role === '先発') comment = era < 2 ? `防御率${era.toFixed(2)}。マウンドに上がれば、まず点を取られない1年だった。` : so >= 150 ? `${so}奪三振。三振の取れる先発としてローテーションを回した。` : `${gs}試合に先発して${ipStr}回。ローテーションを最後まで守った。`;
    else if (role === '抑え') comment = sv >= 35 ? `${sv}セーブ。9回を任せられる守護神になった。` : `${g}試合に登板。終盤の大事な場面を任された。`;
    else comment = hld >= 30 ? `${hld}ホールド。勝ちパターンの一角として投げ続けた。` : `${g}試合に登板。ブルペンを支えた。`;
    return {
      metrics: [
        { label: '防御率', value: era.toFixed(2), hi: era <= 2.2 },
        { label: '勝敗', value: `${w}勝${l}敗`, hi: w >= 14 },
        { label: 'H / S', value: `${hld}H / ${sv}S`, hi: sv >= 35 || hld >= 30 },
        { label: '投球回', value: `${ipStr}回`, hi: ip >= 175 },
        { label: '奪三振', value: `${so}`, hi: so >= 150 || (role !== '先発' && so >= 65) },
        { label: 'WHIP', value: whip.toFixed(2), hi: whip <= 1.0 }
      ],
      salary: yen(Math.min(100000, 1500 + Math.max(0, 4 - era) * 6500 * (role === '先発' ? ip / 150 : ip / 120) + w * 500 + so * 25 + sv * 200 + hld * 120 + titles.length * 5000)),
      titles, comment, raw: { g, gs, ip, er, so, bb, h, hr, w, l, sv, hld, era, whip },
      summary: `防御率${era.toFixed(2)} ${w}勝${l}敗${role === '抑え' ? ` ${sv}S` : role === '中継ぎ' ? ` ${hld}H` : ''} ${ipStr}回 ${so}奪三振`
    };
  }

  // 追加の日（from。日本時間）がまだ来ていない選手を外す
  const released = (d, now = Date.now()) => { const day = new Date(now + 9 * 36e5).toISOString().slice(0, 10), on = p => !p.from || p.from <= day; return { ...d, batters: d.batters.filter(on), pitchers: d.pitchers.filter(on) }; };
  const api = { released, ERA_ADJ, BAT_CATS, PIT_CATS, TAP, RARITY, RARITY_CUTS, HINT, rollParts, upgradeParts, scoreOf, rarityOf, epithet, simulateBatter, simulatePitcher, batRates, pitRates };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GachaCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
