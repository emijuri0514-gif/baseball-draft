// STEEL STAGE（試作）：大会の計算。100人の顔ぶれ・全員ぶんの走り・視聴率・注文・名場面選び（画面を持たない。node でも動く）
// ・100人は全員、bot.js で本当に走らせる。結果は先に決めない。中継は同じ種で走り直したもの
(function (root) {
  'use strict';
  const C = root.SteelCore, B = root.SteelBot, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, pick = (R, a) => a[Math.floor(R() * a.length)];

  // ---------- 顔ぶれ（人物はすべて架空） ----------
  const SUR = '三枝 江頭 宇佐見 柏木 栗原 小暮 篠崎 須賀 瀬川 添田 高見 津田 戸塚 中根 新田 沼田 根岸 羽田 日下 福井 古屋 辺見 堀川 真壁 三輪 村瀬 望月 湯川 横井 吉崎 若林 尾形 笠原 金谷 岸本 桑名 児島 坂巻 下条 杉浦 滝沢 谷口 富樫 長尾 西尾 浜口 平塚 深谷 前川 松永 宮内 森下 吉岡 和久井 相馬 浅井 飯島 石塚 磯部 稲垣 上原 遠山 大庭 岡村 奥野 加納 川端 北村 黒木 神崎'.split(' ');
  const GIV = '悠斗 健吾 直樹 亮介 隆之 康平 拓真 涼太 啓介 翔太 駿 陽介 雅人 智也 晃 竜也 圭 純平 正樹 修 武史 浩二 祐樹 千晴 麻衣 彩花 美咲 奈央 由佳 沙織 結衣 葵 真央 佳奈 里穂 春香 香織 恵 優 楓 薫 光'.split(' ');
  const JOBS = '米農家 郵便配達 市役所職員 大学生 美容師 水道工事 果物店 図書館員 バスの運転士 木工職人 看護師 保育士 獣医 酒蔵勤務 電気工事士 和菓子職人 書店員 庭師 自動車整備士 劇団員 自転車店 鉄道員 測量士 大工 花火師 銭湯の店主 牛乳配達 引っ越し業 カメラマン 豆腐店 塾の先生 倉庫勤務 会社員 印刷所勤務 八百屋 ヨガ講師 大道具 板前 高校生 警備員'.split(' ');
  // 常連の初期の10人。q：地力、say：意気込み
  const was = (apps, st, ar, n) => ({ apps, best: { sc: st * 10 + ar, st, ar, n: -n } }); // 出場した回数、いちばん進んだ所、何回前か
  const STAR = [
    { name: '久我 航平', age: 29, job: '瓦職人', type: 'speed', q: 0.80, ...was(6, 2, 1, 2), vest: ['#27405c', '#e9dfc6'], head: 'cloth', say: '屋根の上のほうが、地面より落ち着きます' }, { name: '熊谷 剛志', age: 38, job: '林業', type: 'power', q: 0.78, ...was(11, 2, 2, 4), vest: ['#4d5a3a', '#e6dcc0'], head: 'short', say: '木にぶら下がって25年。棒なら太いほうがいい' },
    { name: '花岡 千尋', age: 27, job: '登り壁の店員', type: 'power', q: 0.84, ...was(5, 3, 2, 1), vest: ['#b98a2f', '#23262b'], head: 'tail', say: '指は毎日使ってます。問題は足です' }, { name: '湯浅 慎吾', age: 44, job: '理科の先生', type: 'all', q: 0.66, ...was(12, 1, 1, 7), vest: ['#e8e4da', '#3b4a5c'], head: 'short', say: '教室で生徒が見てるんですよ。また落ちるって' },
    { name: '塩見 大地', age: 21, job: '大学生', type: 'speed', q: 0.72, ...was(3, 1, 0, 1), vest: ['#3f7f86', '#f0ece0'], head: 'light', say: '考える前に行きます。それで毎回落ちてます' }, { name: '逆井 和也', age: 34, job: 'ピアノ調律師', type: 'all', q: 0.82, ...was(8, 2, 2, 3), vest: ['#1c1f25', '#cfc6b2'], head: 'short', say: '揺れは音で分かります。たぶん' },
    { name: '渡会 玲', age: 31, job: 'クレーン運転士', type: 'power', q: 0.76, ...was(4, 1, 2, 1), vest: ['#8a8f96', '#20242b'], head: 'tail', say: '高い所は仕事場なので。水は苦手です' }, { name: '八木 隆之', age: 41, job: 'パン職人', type: 'all', q: 0.70, ...was(9, 1, 2, 5), vest: ['#f2ede2', '#8b6b43'], head: 'cloth', say: '朝3時に起きて懸垂してから、生地をこねます' },
    { name: '三枝 みのり', age: 24, job: '体操教室の先生', type: 'speed', q: 0.79, ...was(4, 2, 0, 1), vest: ['#6f5a86', '#efe9da'], head: 'tail', say: '子どもたちに、着地だけは褒められます' }, { name: '土屋 凛', age: 19, job: '見習い整備士', type: 'speed', q: 0.68, ...was(1, 0, 1, 1), vest: ['#39506f', '#d5823a'], head: 'light', say: '去年、客席で見て、行けると思ったんです' }];
  const SAYS = ['今年こそ、が口ぐせになりました', '家の庭に、同じ仕掛けを建てました', '仕事を休んで来ました。言い訳はしません', '落ちた夢を見て、飛び起きて練習しました', '前回の自分より、1つ先まで行きます', '妻には、これで最後だと言ってあります'];
  // 地力 q（0〜1）→ 押す瞬間のずれ・気づきの遅れ・判断
  const skill = q => ({ sd: 0.118 - 0.069 * q, mu: 0.026 * (1 - q), lapse: 0.030 + 0.070 * Math.pow(1 - q, 1.3), rx: 0.24 - 0.14 * q, wise: clamp(0.15 + 0.85 * q) });
  const body = (type, q, k) => { const t = C.TYPES[type]; return { run: t.run * (0.95 + 0.07 * q), win: 1, grip: t.grip * (1.16 - 0.22 * q) * k, core: t.core * (1.10 - 0.15 * q), tw: 1.62 - 1.05 * q, cl: 0.78 + 0.34 * q }; }, LEG = { speed: 0.90, power: 1.14, all: 1 }, ARM = { speed: 1.14, power: 0.90, all: 1 };
  const fresh = (R, used) => { for (;;) { const n = pick(R, SUR) + ' ' + pick(R, GIV); if (!used.has(n)) { used.add(n); return n; } } };
  // 大会の100人。1〜90番は一般参加、91〜100番は常連
  function field(seed, regs) {
    const R = C.rng(seed * 31 + 7), used = new Set(regs.map(r => r.name)), L = [], ty = Object.keys(C.TYPES), rank = Array.from({ length: 90 }, (_, i) => i); for (let i = 89; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [rank[i], rank[j]] = [rank[j], rank[i]]; } for (let i = 0; i < 90; i++) { const q = clamp(0.02 + 0.66 * Math.pow((rank[i] + R()) / 90, 1.35) + 0.0016 * i), type = ty[rank[i] % 3]; L.push({ no: i + 1, name: fresh(R, used), age: 19 + Math.floor((R() + R()) * 19), job: pick(R, JOBS), type, q, k: 0.94 + R() * 0.12, seed: 1 + Math.floor(R() * 1e6) }); }
    regs.forEach((r, i) => L.push({ no: 91 + i, reg: i, name: r.name, age: r.age, job: r.job, type: r.type, q: r.q, k: 1, memo: r.memo, vest: r.vest, head: r.head, bye: r.bye, seed: 1 + Math.floor(R() * 1e6) })); L.forEach(e => { if (/大学生/.test(e.job)) e.age = 18 + e.age % 5; if (/高校生/.test(e.job)) e.age = 18; }); return L;
  }
  const runner = (e, stages, o = {}) => B.runner({ T: body(e.type, e.q, e.k), sk: skill(e.q), leg: LEG[e.type], arm: ARM[e.type], memo: e.memo, seed: e.seed, stages, ...o });
  // 1人ぶん走らせて、要る所だけ書きとめる。at：[ステージ, エリア, 何コマ目, 秒]
  function run(e, stages) {
    const r = runner(e, stages), S = r.S, o = { e, at: [], clr: [], bad: [], out: null, n: 0 }; let E; for (let c = 0; c < 60 * 900 && (E = r.step()); c++) for (const v of E) { if (v.k === 'ready') o.at.push([S.st, S.ar, r.n, S.t]); else if (v.k === 'clear') o.clr.push({ st: v.v.st, t: v.v.t, n: r.n, left: stages[v.v.st].limit ? stages[v.v.st].limit - v.v.t : 99, grip: S.grip }); else if (v.k === 'stumble' || v.k === 'slip' || v.k === 'arm' || v.k === 'slide') o.bad.push([S.st, S.ar, r.n]); else if (v.k === 'fall' || v.k === 'timeup') o.fall = r.n; }
    o.out = S.out || { stage: S.st, area: S.ar, id: r.g.area().id, name: r.g.area().name, why: 'time', how: 'time', rem: 1, time: S.t }; o.n = r.n; if (o.out.clear) o.total = S.total + o.out.time; return o;
  }

  // ---------- 見る人 ----------
  // 大会ごとに、見る人が変わる。band：それぞれ 1st・2nd・3rd を抜ける人数と、頂上に立つ人数の、ちょうどいい幅
  // like：何に身を乗り出すか（near 残りわずか、arm 腕の仕掛け、leg 足の仕掛け、reg 常連、ama 一般参加）
  const AUD = [
    { id: 'home', n: '日曜夜の家族', t: 'ほどよく減っていき、最後に1人か2人が残るのが好き', band: [[24, 38], [8, 15], [2, 5], [1, 2]] },
    { id: 'night', n: '深夜に起きている人', t: '容赦なく落ちるほうがいい。頂上にはだれも立たなくてもかまわない', band: [[8, 18], [3, 7], [1, 2], [0, 1]] },
    { id: 'kids', n: '夕方の子ども', t: '通る人が多いほうが喜ぶ。1stは半分くらい通してほしい', band: [[44, 62], [20, 33], [7, 14], [2, 5]] },
    { id: 'time', n: '仕事帰りの会社員', t: '残り時間ぎりぎりの勝負で、手が止まる', band: [[22, 38], [7, 15], [2, 5], [1, 2]], like: 'near' },
    { id: 'arm', n: '懸垂が日課の人', t: '腕の仕掛けに目がない。足だけのステージは見ない', band: [[24, 40], [8, 16], [2, 5], [1, 2]], like: 'arm' },
    { id: 'reg', n: '長年のファン', t: '常連の10人を見に来ている。1stで落ちると寂しがる', band: [[26, 42], [10, 18], [3, 7], [1, 3]], like: 'reg' },
    { id: 'ama', n: 'はじめて見る人', t: '無名の一般参加が勝ち進むと、身を乗り出す', band: [[30, 46], [11, 20], [3, 7], [1, 2]], like: 'ama' },
    { id: 'leg', n: '元陸上部', t: '足の仕掛けが好き。ぶら下がってばかりだと飽きる', band: [[20, 34], [7, 14], [2, 5], [1, 2]], like: 'leg' }];
  const audOf = id => AUD.find(a => a.id === id) || AUD[0], SPAN = 3, nextAud = (seed, was) => { const L = AUD.filter(a => !was.includes(a.id)); return pick(C.rng(seed * 211 + 5), L.length ? L : AUD).id; };

  // ---------- 視聴率 ----------
  // ちょうどいい幅からの外れ。＋は難しすぎ、−は簡単すぎ、0は幅の中。2.6倍外れると、合い具合が0になる
  const dev = (n, [a, b]) => (n < a ? Math.log((a + 0.6) / (n + 0.6)) : n > b ? -Math.log((n + 0.6) / (b + 0.6)) : 0), fit = d => clamp(1 - Math.abs(d) / 0.95), AIR = [0.34, 0.22, 0.24, 0.20], GAIN = [1, 1.8, 3, 5], rate = m => 1.5 + 0.285 * m;
  // 得点：視聴率の2乗。2倍取れば4倍になる
  const score = v => Math.round(v * v) * 10;
  // 盛り上がり M（0〜100）は、ステージごとの合い具合が土台で、1人走るごとの出来事で上下する
  function rating(runs, o = {}) {
    const A = audOf(o.aud), focus = o.focus, stages = o.stages, stale = o.stale || 0, outs = [0, 1, 2, 3].map(st => runs.filter(r => r.out.stage > st || r.out.clear).length), ds = outs.map((n, i) => dev(n, A.band[i])), fits = ds.map(fit), line = [], marks = [], sum = [0, 0, 0, 0], live = [0, 0, 0, 0], tip = []; let M = null;
    for (let st = 0; st < 4; st++) {
      const L = runs.filter(r => r.out.stage >= st); live[st] = L.length; if (!L.length) { for (let k = 0; k < 6; k++) { M += (4 - M) * 0.5; line.push([st, rate(M)]); sum[st] += rate(M) / 6; } tip.push({ k: 'empty', st, v: -AIR[st] * 16 }); continue; }
      const ar = stages ? stages[st].areas : [], hg = ar.filter(a => a.hang).length / Math.max(1, ar.length), taste = st === 3 ? 0 : A.like === 'arm' ? (hg ? 6 * Math.min(1, hg * 2) : -12) : A.like === 'leg' ? (hg > 0.6 ? -10 : 6 * (1 - hg)) : 0, hit = {}, base0 = 8 + 50 * (0.64 * fits[st] + 0.36 * (st ? fits[st - 1] : fits[0])) + taste - 13 * stale; if (M === null) M = base0 * 0.9 + 4;
      let clears = 0; L.forEach((r, i) => {
        const e = r.out, fell = e.stage === st && !e.clear, reg = r.e.reg !== undefined; let g = GAIN[st] * (reg ? 1.4 : 1) * (focus !== undefined && r.e.reg === focus ? 1.4 : 1), d = 0, why = '';
        if (fell) { const n = hit[e.area] = (hit[e.area] || 0) + 1, near = (e.how !== 'time' && e.rem < 1.0) || (st === 3 && e.rem < 3); d = 1.3 / (1 + 0.35 * (n - 1)) - 0.45 - (n > 9 ? 0.25 : 0); if (near) { d += A.like === 'near' ? 2.6 : 1.7; why = `あと${e.rem.toFixed(1)}m`; } if (e.how === 'time') { d += A.like === 'near' ? 1.4 : 0.7; why = why || '時間切れ'; } if (reg) { d += A.like === 'reg' ? (st ? 1.2 : -2.2) : 0.7; why = why || '常連が落ちる'; } if (n === 1 && !why) why = 'ここで最初の脱落'; }
        else { clears++; const c = r.clr[st]; d = 0.5 + (clears === 1 ? 4 : 1.6 / clears); if (clears === 1) why = '最初の突破'; if (c && c.left < 1) { d += A.like === 'near' ? 4.5 : 2.6; why = `残り${c.left.toFixed(1)}秒`; } else if (c && c.left < 2.5) { d += A.like === 'near' ? 2.4 : 1; why = why || `残り${c.left.toFixed(1)}秒`; } if (reg && A.like === 'reg') d += 0.8; if (!reg && st && A.like === 'ama') { d += 1.5; why = why || '一般参加が進む'; } if (st === 3) { d = clears === 1 ? 5 : clears === 2 ? 1.6 : -1.5; why = clears === 1 ? '頂上' : `${clears}人目の頂上`; } }
        d *= g; const base = base0 + Math.min(4, Object.keys(hit).length) * 2.5; M += (base - M) * [0.07, 0.13, 0.20, 0.26][st] + clamp(d, -9, 17) * (M > 66 ? (100 - M) / 34 : 1); M = clamp(M, 3, 100); const v = rate(M), was = line.length ? line[line.length - 1][1] : v; line.push([st, v]); sum[st] += v / L.length; marks.push({ i: line.length - 1, st, r, d, v, was, why });
      });
      const tops = Object.entries(hit).sort((a, b) => b[1] - a[1])[0]; if (tops && tops[1] >= 12 && tops[1] > L.length * 0.45) tip.push({ k: 'same', st, ar: +tops[0], n: tops[1], v: -1.5 }); if (taste < -5) tip.push({ k: A.like, st, v: -2.4 });
    }
    ds.forEach((d, st) => { if (live[st] && Math.abs(d) > 0.05) tip.push({ k: d > 0 ? 'hard' : 'easy', st, n: outs[st], v: -14 * AIR[st] * (1 - fits[st]) - Math.abs(d) }); }); if (stale > 0.1) tip.push({ k: 'stale', v: -6 * stale });
    // 密着した人の取れ高：どこまで行ったかで上乗せ
    const fr = focus === undefined ? null : runs.find(r => r.e.reg === focus), take = fr ? (fr.out.clear ? 3 : [0, 0.5, 1.2, 2][fr.out.stage]) : 0, raw = sum.reduce((a, v, i) => a + v * AIR[i], 0), avg = raw + take, peak = marks.reduce((a, m) => (m.v > a.v ? m : a), { v: 0 }); return { avg, raw, take, score: score(avg), peak, line, marks, tip, live, outs, ds, fits, seg: sum };
  }
  const top = T => T.runs.filter(r => r.out.clear).length, left = (T, st) => T.runs.filter(r => r.out.stage > st || r.out.clear).length;
  // 積み上げた得点で届く、新しい仕掛け
  const OPEN = ['plate', 'log', 'arms', 'wall', 'cling', 'rung', 'door', 'cradle', 'ledge', 'pipe', 'beam', 'tramp', 'tip', 'net', 'haul', 'ring', 'steps', 'scale'], GIFT = [[3000, 'chain'], [5500, 'vine'], [8000, 'belt'], [11000, 'ball'], [15000, 'pillar'], [19000, 'disc'], [24000, 'span'], [29000, 'kick'], [35000, 'edge'], [42000, 'wheel'], [50000, 'mill'], [60000, 'pole']], opened = total => OPEN.concat(GIFT.filter(g => total >= g[0]).map(g => g[1]));

  // ---------- 見飽き ----------
  // hist：これまでのコース（新しい順、4回ぶん）。同じステージに、そのうち2回出ていれば半分、3回以上で全部、見飽きられる。きつさを変えていれば半分で済む
  function tired(hist, st, id, lv) { const L = hist.slice(0, 4).map(c => c.s[st].a.find(a => a[0] === id)).filter(Boolean), n = L.length; return n < 2 ? 0 : (n === 2 ? 0.5 : 1) * (L[0][1] === lv ? 1 : 0.5); }
  const staleOf = (c, hist) => { const A = c.s.slice(0, 3).flatMap((q, i) => q.a.map(a => tired(hist || [], i, a[0], a[1]))); return A.reduce((x, y) => x + y, 0) / A.length; };

  // ---------- 直す手がかり ----------
  // 損をした順に。act は、同じことをコースに当てる時の動き（検査用）
  function advice(T) {
    const N = ['1st', '2nd', '3rd', 'FINAL'], A = [], jo = L => L.map(x => `「${x}」`).join('と'); T.rate.tip.forEach(q => { const st = q.st, ar = T.stages[st] ? T.stages[st].areas : [], n = ar.map((a, i) => T.runs.filter(r => r.out.stage === st && !r.out.clear && r.out.area === i).length), two = Math.abs(T.rate.ds[st] || 0) > 0.4 ? 2 : 1, ix = ar.map((a, i) => i), dn = ix.filter(i => ar[i].lv > 1 && n[i]).sort((a, b) => n[b] - n[a]).slice(0, two), up = ix.filter(i => ar[i].id !== 'door' && !ar[i].safe && ar[i].lv < 3).sort((a, b) => n[a] - n[b]).slice(0, two), hi = n.indexOf(Math.max(...n));
      if (q.k === 'hard') A.push(st === 3 ? { v: q.v, t: '塔が難しすぎた。きつさを1段下げるか、時間を延ばす', act: [['tower', -1]] } : dn.length ? { v: q.v, t: `${N[st]}が難しすぎた。${jo(dn.map(i => ar[i].s))}を1段やさしくする`, act: dn.map(i => ['lv', st, i, -1]) } : { v: q.v, t: `${N[st]}が難しすぎた。「${ar[hi].s}」を外すか、別の仕掛けに替える`, act: [['del', st, hi]] });
      if (q.k === 'easy') A.push(st === 3 ? { v: q.v, t: '塔が簡単すぎた。きつさを1段上げるか、時間を縮める', act: [['tower', 1]] } : up.length ? { v: q.v, t: `${N[st]}が簡単すぎた。${jo(up.map(i => ar[i].s))}を1段きつくする`, act: up.map(i => ['lv', st, i, 1]) } : { v: q.v, t: `${N[st]}が簡単すぎた。仕掛けを1つ足すか、時間を縮める`, act: [['add', st]] });
      if (q.k === 'same') A.push({ v: q.v, t: `${N[st]}の「${ar[q.ar].name}」だけで${q.n}人。落ちる場所が散らばるように、ほかを少しきつくする`, act: null }); if (q.k === 'arm') A.push({ v: q.v, t: `${N[st]}に腕の仕掛けがなく、今回の視聴者が離れた`, act: null }); if (q.k === 'leg') A.push({ v: q.v, t: `${N[st]}がぶら下がってばかりで、今回の視聴者が離れた`, act: null });
      if (q.k === 'stale') A.push({ v: q.v, t: '何回も続けて置いた仕掛けが、見飽きられた。入れ替えるか、きつさを変える', act: null }); }); return A.sort((a, b) => a.v - b.v);
  }

  // ---------- 名場面 ----------
  // 必ず入れる：密着の人、いちばん数字が高かった場面、いちばん落ちた仕掛け、今回変えた仕掛け。抜ける場面は1つ（残り2.5秒を切った人を先に）
  function scenes(T) {
    const out = [], MAX = [5, 4, 4, 3], pk = T.rate.peak; for (let st = 0; st < 4; st++) {
      const L = T.rate.marks.filter(m => m.st === st), P = [], used = {}; if (!L.length) break; const fell = m => m.r.out.stage === st && !m.r.out.clear, add = m => { if (!m || P.includes(m)) return; if (fell(m)) used[m.r.out.area] = (used[m.r.out.area] || 0) + 1; P.push(m); }, best = A => A.slice().sort((a, b) => b.d - a.d)[0], at = i => L.filter(m => fell(m) && m.r.out.area === i);
      if (T.focus !== undefined) add(L.find(m => m.r.e.reg === T.focus)); if (pk.r && pk.st === st) add(pk);
      if (st === 3) { const up = L.filter(m => !fell(m)), dn = L.filter(fell).sort((a, b) => a.r.out.rem - b.r.out.rem); add(up[0]); add(dn[0]); add(up[1]); add(dn[1]); add(up[2]); P.splice(MAX[3] + (P.length > MAX[3] && P.slice(0, MAX[3]).every(fell) && up[0] ? 1 : 0)); }
      else { const n = T.stages[st].areas.map((a, i) => at(i).length), worst = n.indexOf(Math.max(...n)), pr = T.prev && T.prev.s[st].a; if (n[worst]) add(best(at(worst))); if (pr) T.stages[st].areas.forEach((a, i) => { if (P.length < MAX[st] - 1 && !used[i] && n[i] && !pr.some(q => q[0] === a.id && q[1] === a.lv)) add(best(at(i))); }); const ok = L.filter(m => !fell(m)), tight = ok.filter(m => m.r.clr[st].left < 2.5); if (!P.some(m => !fell(m))) add(best(tight.length ? tight : ok.slice(0, 1))); n.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).forEach(([v, i]) => { if (P.length < MAX[st] && v && !used[i]) add(best(at(i))); }); }
      P.sort((a, b) => a.i - b.i).forEach((m, k) => { const r = m.r, f = fell(m), end = f ? r.fall : st === 3 ? r.n : r.clr[st].n, s0 = r.at.filter(a => a[0] === st), first = s0[0][2], a = s0.filter(q => q[2] <= end - 200).pop() || s0[0]; out.push({ st, r, m, fell: f, lead: k === 0 || r.e.reg === T.focus, from: Math.max(first, st === 3 ? 0 : Math.min(a[2], end - 60 * 5), end - 60 * (st === 3 ? 13 : f ? 9 : 7)), end }); });
    } return out;
  }

  // ---------- 1大会 ----------
  // gen：計算を少しずつ進めるための関数（1人ずつ）。最後に大会のまとめを返す
  function* hold(c, seed, regs, o = {}) { const hist = o.hist || []; const stages = C.course(c), L = field(seed, regs), T = { c, seed, stages, runs: [], focus: o.focus, aud: o.aud, prev: hist[0] || null, stale: staleOf(c, hist) }; for (const e of L) { T.runs.push(run(e, stages)); yield T.runs.length; } return settle(T); }
  // 視聴率と場面を決める（密着の人を選んだ後に、もう一度呼ぶ）
  function settle(T) { T.rate = rating(T.runs, { focus: T.focus, aud: T.aud, stale: T.stale, stages: T.stages }); T.live = T.rate.live; T.top = top(T); T.scenes = scenes(T); return T; }
  const all = (...a) => { const g = hold(...a); let q; while (!(q = g.next()).done); return q.value; };
  // 常連の変化：走った仕掛けは覚え、無くなった仕掛けは忘れていく。2大会で1つ歳を取る。46からは「次で最後」と言い出すことがあり、その次の大会で引退する
  function grow(T, regs, n) {
    const R = C.rng(T.seed * 17 + 3), ids = new Set(T.stages.flatMap(s => s.areas.map(a => a.id))), used = new Set(regs.map(r => r.name)), gone = [], bye = []; const next = regs.map((r, i) => {
      const run1 = T.runs.find(q => q.e.reg === i), memo = {}; for (const id in r.memo || {}) { const m = r.memo[id].n - (ids.has(id) ? 0 : 0.5); if (m > 0) memo[id] = { n: m }; } run1.at.forEach(a => { const id = T.stages[a[0]].areas[a[1]].id; memo[id] = { n: Math.min(5, ((memo[id] || {}).n || 0) + 1) }; });
      const o = run1.out, sc = o.clear ? 999 : o.stage * 10 + o.area, best = !r.best || sc > r.best.sc ? { sc, st: o.stage, ar: o.area, clear: !!o.clear, n } : r.best, q = { ...r, memo, best, apps: (r.apps || 0) + 1, mine: (r.mine || 0) + 1, age: r.age + (n % 2 ? 0 : 1), q: clamp(r.q + (r.age < 27 ? 0.010 : r.age < 34 ? 0.005 : r.age < 40 ? 0 : -0.008), 0.3, 0.95) };
      if (r.bye) { gone.push(q); return { name: fresh(R, used), age: 20 + Math.floor(R() * 9), job: pick(R, JOBS.filter(j => j !== '高校生')), type: pick(R, Object.keys(C.TYPES)), q: 0.62 + R() * 0.16, apps: 0, vest: pick(R, [['#7a3f3a', '#efe6d2'], ['#31574a', '#efe6d2'], ['#56607a', '#f0ece0'], ['#a58a5f', '#22262c'], ['#2e2a38', '#d9c9a0']]), head: pick(R, ['short', 'light', 'tail', 'buzz', 'cloth']), say: pick(R, SAYS) }; }
      if (q.age >= 46 && q.mine >= 4 && R() < 0.4) { q.bye = 1; bye.push(q); } return q; }); return { regs: next, gone, bye };
  }

  // ---------- 見込み ----------
  // その仕掛けだけを、いつもの100人のうち50人に挑ませる。通る人数（100人あたり）と、抜けるまでの秒
  // at：自分で組んだ仕掛けの、どの部品で落ちたか（部品の番号 → 人数。100人あたりに直した数）
  const memoO = {}; function* oddsIt(id, lv) { const k = id + lv; if (memoO[k]) return memoO[k]; const q = [[id, lv]], stages = C.course({ s: [{ lim: id === 'wall' ? 24 : 0, a: q }, { lim: 0, a: q }, { lim: 0, a: q }, { lim: 30, lv: 2 }] }), L = field(777, []).filter(e => e.no % 2), at = {}; let p = 0, t = 0; for (const e of L) { const r = runner(e, stages, { stage: 0 }); let n = 0; while (r.S.ph !== 'clear' && r.step() && n++ < 60 * 60); if (r.S.ph === 'clear') { p++; t += r.S.t; } else if (r.S.at) at[r.S.at.p] = (at[r.S.at.p] || 0) + 1; yield; } for (const x in at) at[x] = Math.round(at[x] / L.length * 100); return (memoO[k] = { p: Math.round(p / L.length * 100), t: p ? t / p - 1.2 : 0, at }); }
  function odds(id, lv) { const it = oddsIt(id, lv); for (;;) { const q = it.next(); if (q.done) return q.value; } }

  // ---------- コースの控え ----------
  const LIM = [[0, 14, 90], [0, 14, 90], [0, 14, 120], [14, 14, 40]];
  const ABC = 'abcdefghijklmnopqrstuvwxyzABCD'; // 仕掛け30種類の記号
  // 自分で組んだ仕掛けは Z で表し、出てくる順に「_符号.名前」を後ろに付ける（開いた人の画面でも、同じ物が組み上がる）
  const OWN = root.SteelOwn, enc = c => { const X = []; return c.s.map((q, i) => q.lim.toString(36).padStart(2, '0') + (i === 3 ? q.lv : q.a.map(([id, lv]) => { const n = C.PARTS.indexOf(id), o = n < 0 ? OWN.get(id) : null; if (n < 0 && !o) throw new Error('part'); if (o) X.push(`_${o.code}.${o.name}`); return (o ? 'Z' : ABC[n]) + lv; }).join(''))).join('-') + X.join(''); };
  function dec(t) { try { const [hd, ...ow] = String(t).split('_'), p = hd.split('-'), ids = ow.map(x => { const k = x.indexOf('.'), id = OWN.reg(k < 0 ? x : x.slice(0, k), k < 0 ? '' : x.slice(k + 1), 1); if (!id) throw 0; return id; }); let z = 0; if (p.length !== 4) return null; const s = p.map((x, i) => { const lim = parseInt(x.slice(0, 2), 36), r = x.slice(2); if (!(lim === 0 && i < 3) && !(lim >= LIM[i][1] && lim <= LIM[i][2])) throw 0; if (i === 3) { if (!/^[123]$/.test(r)) throw 0; return { lim, lv: +r }; } if (!/^([a-zA-DZ][123]){1,5}$/.test(r)) throw 0; const a = r.match(/../g).map(k => { const id = k[0] === 'Z' ? ids[z++] : C.PARTS[ABC.indexOf(k[0])]; if (!id) throw 0; return [id, +k[1]]; }); if (new Set(a.map(k => k[0])).size !== a.length) throw 0; return { lim, a }; }); return z === ids.length ? { s } : null; } catch (e) { return null; } }
  // ふつうの挑戦者が、時間制限なしでそのステージを抜ける秒（まんなかの値）
  function pace(c, st) { const q = JSON.parse(JSON.stringify(c)); q.s.forEach((x, i) => { if (i < 3) x.lim = 0; else x.lim = 40; }); const stages = C.course(q), t = []; for (let i = 0; i < 16; i++) { const r = runner({ type: ['speed', 'power', 'all'][i % 3], q: st === 3 ? 0.80 : 0.62, k: 1, seed: 50 + i }, stages, { stage: st }); let k = 0; while (r.S.ph !== 'clear' && k++ < 60 * 150 && r.step()); if (r.S.ph === 'clear' || (r.S.out && r.S.out.clear)) t.push(r.S.t); } t.sort((a, b) => a - b); return t.length > 2 ? t[t.length >> 1] : 0; }
  root.SteelTour = { STAR, AUD, audOf, SPAN, nextAud, GIFT, opened, advice, score, dev, fit, tired, staleOf, settle, odds, oddsIt, field, runner, run, rating, scenes, hold, all, grow, enc, dec, pace, LIM, skill, body, left, top, rate };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SteelTour;
})(typeof window !== 'undefined' ? window : globalThis);
