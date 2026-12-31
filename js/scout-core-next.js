// ドラフト候補ガチャ（draft-candidate.html）の中身：進路ごとの能力の抽選・市場トレンド・調査書・ドラフト・引退までの通算成績。
// 画面（js/scout-app.js）と、確かめ用の node のプログラム（vm で js/gacha-core.js → このファイルの順に読む）の両方から使う。画面（DOM）は触らない。
// ・作る選手は架空（名前は入力か、js/amateur-names.js の架空の名前）。能力は data/gacha-players.json の選手から受け継ぐ（能力値ガチャと同じ）
// ・1季の成績は能力値ガチャと同じ js/gacha-core.js の式を使う。gacha-core.js の値（レア度の区切りなど）は変えない
// ・乱数は rnd（既定は Math.random）で受け取る。確かめ用のプログラムは固定の乱数を渡す
(function (root) {
  'use strict';
  const GC = root.GachaCore; // 先に js/gacha-core.js を読み込んでおく（node の確かめ用プログラムも同じ）

  // ---------- 調整する値（確かめ用のプログラムの1万回の集計で決めた） ----------
  const TUNE = {
    // 調査書：現役選手と比べた強さ（proCompare）で決まる。進路ごとの補正はしない
    //   興味 ＝ base ＋ slope ×（支配下の線からの離れ具合。現役の散らばりを1とする）＋ トレンド×係数 ＋ 球団の好み ＋ 球団ごとのばらつき
    base: 46, slope: 12, trendScale: 0.55, prefCareer: 6, loveKey: 6, teamSd: 11,
    arrive: 64, hot: 88, near: 50,
    // ドラフト前の記者会見：熱心さ（＝上の興味の点）がどれだけ動くか。all：「12球団OK」で全球団、love・rest：「意中の球団」を言ったときの、その球団とほかの球団
    //   loves：意中の球団を1〜3つ挙げたときの、1球団あたり。no・noRest：「この球団なら断る」と話したときの、その球団と、ほかの球団（挙げた数ごと）
    press: { all: 6, loves: [18, 13, 10], rest: -4, no: -14, noRest: [5, 4, 3], two: 9, twoRest: -4 }, pressMax: 3,
    // メジャー挑戦を表明したとき：見送る球団の下がり方 drop、強行指名を狙う球団が残る割合（1位候補の球団・調査書の球団1つにつき）と、いちばん高いとき、2球団になる割合
    pressUs: { drop: 34, hot: 0.07, letter: 0.04, max: 0.6, two: 0.25 },
    // ドラフト：上位マーク（🧧）の球団が1位入札する割合（AIドラフトを読み込めないときだけ使う）
    bidRate: 0.2,
    // 縛りが成功したときのごほうび
    bound: { top3: { bonusMan: 3000, salaryMult: 1.2 }, shihaika: { bonusMan: 0, salaryMult: 1.06 }, two: { bonusMan: 0, salaryMult: 1 }, love: { bonusMan: 0, salaryMult: 1.25 }, no: { bonusMan: 0, salaryMult: 1 } }, loveMult: [1.25, 1.15, 1.1], // loveMult：意中縛りの年俸。挙げた球団の数が多いほど、入りやすいので小さい
    // 意中の球団だけ、と決めて他の球団を断った後：その球団だけは、待っていることを知っている（評価の下がりを受けず、さらに熱心になる）
    waited: [10, 7, 5],
    // 縛りで入団を断ると、独立Lで1年待ち、能力は入れ替えずに翌年のドラフトへ。「扱いにくい」と見られて興味も下がる
    boundMissPenalty: 8,
    // 独立Lで指名漏れしたとき、育成の最後の枠でプロ入りできるのは調査書がこの数以上のとき（足りなければ現役を終える）
    lastStandLetters: 2
  };

  // ---------- 能力の抽選の数値（進路ごと）。[まんなか, 散らばり] ----------
  // 高卒はC以下が中心で、たまに1つだけ飛び抜ける。大学・社会人は高卒より高い値が出やすいが、飛び抜けた値は出にくい。
  // odd：1つの能力が飛び抜ける割合、rush：その能力から「覚醒ラッシュ」に入る割合（入ると RUSH.keep の割合で次の能力も続く）
  //   1回の抽選で覚醒ラッシュに入るのは、高校 約10%・大学 約5%・社会人 約2%（独立Lは、指名漏れのあとの約8%だけ）
  const ROLL = {
    batter: {
      hs:        { meet: [63.5, 5.5], pow: [63.5, 5.5], run: [65, 6], def: [57, 6], eye: [63, 6], odd: 0.045, rush: 0.0208, focus: 5, oddFrom: 81 },
      univ:      { meet: [65.5, 5], pow: [66, 5], run: [68, 5], def: [59, 5.5], eye: [66, 5], odd: 0.006, rush: 0.0054, focus: 3.5 },
      indie:     { meet: [66.5, 4.5], pow: [67, 4.5], run: [69, 4.5], def: [60.5, 5], eye: [67.5, 4.5], odd: 0.005, rush: 0.002, focus: 3.5 },
      dokuritsu: { meet: [66, 5], pow: [67, 5], run: [68, 5], def: [59, 5.5], eye: [66, 5], odd: 0.008, rush: 0.0045, focus: 3.5 }
    },
    pitcher: {
      hs:        { pow: [68.5, 4.5], con: [63.5, 5.5], sta: [62, 5.5], vel: [68, 5], odd: 0.055, rush: 0.026, focus: 4, oddFrom: 82 },
      univ:      { pow: [74, 3], con: [68.8, 4.5], sta: [65.3, 4], vel: [74, 3], odd: 0.007, rush: 0.0069, focus: 2.5 },
      indie:     { pow: [75, 2.8], con: [70, 4], sta: [66, 3.8], vel: [75, 2.8], odd: 0.006, rush: 0.0027, focus: 2.5 },
      dokuritsu: { pow: [74, 3], con: [68.8, 4.5], sta: [65.3, 4], vel: [74, 3], odd: 0.009, rush: 0.0054, focus: 2.5 }
    }
  };
  // 進学したときの伸び。draws：引く回数（いちばん良い値を残す）、min・wide：伸ばす武器が必ず上がる幅（min から wide の幅）
  // 指名漏れのあとは、引く回数は同じで、飛び抜けた能力（odd）の割合が dream 倍、覚醒ラッシュ（rush）の割合が dreamRush 倍になる
  const GROW = { draws: 2, min: 2, wide: 4, dream: 3, dreamRush: 2 };
  const RUSH = { keep: 0.8, from: 84, spread: 3, max: 96 }, ODD = { from: 78, spread: 3, max: 95 };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
  function gauss(rnd) { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / Math.sqrt(0.5); }
  function pickWeighted(arr, weights, rnd) {
    let tot = 0; for (let i = 0; i < weights.length; i++) tot += weights[i];
    let u = rnd() * tot;
    for (let i = 0; i < arr.length; i++) { u -= weights[i]; if (u <= 0) return arr[i]; }
    return arr[arr.length - 1];
  }
  // 乱数の種から決まる乱数（球団の好みなど、1回の遊びの間は同じにしたいもの）
  function seeded(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  const cats = mode => (mode === 'batter' ? GC.BAT_CATS : GC.PIT_CATS);
  const poolOf = (mode, data) => (mode === 'batter' ? data.batters : data.pitchers);
  const poolFor = (pool, key) => pool.filter(p => p[key] != null);
  function partFrom(c, p) { return { key: c.key, label: c.label, en: c.en, name: p.n, team: p.t, val: p[c.key], em: c.key === 'eye' ? p.em : undefined, kmh: c.key === 'vel' ? p.kmh : undefined }; }

  // ---------- レア度（このページだけの区切り。能力の抽選が能力値ガチャと違うため） ----------
  const RARITY = [['N', 'N', 1], ['R', 'R', 1], ['SR', 'SR', 2], ['SSR', 'SSR', 3], ['UR', 'UR LEGEND', 4]];
  const RARITY_CUTS = { batter: [0, 67.6, 70.4, 73.2, 76.6], pitcher: [0, 73.2, 75.6, 77.8, 80.6] };
  function rarityOf(mode, score) {
    const cuts = RARITY_CUTS[mode]; let i = 0;
    for (let k = cuts.length - 1; k >= 0; k--) if (score >= cuts[k]) { i = k; break; }
    const r = RARITY[i];
    return { code: r[0], label: r[1], tier: r[2], level: i };
  }
  function yen(man) { if (man >= 1000000) return `${Math.round(man / 10000)}億円`; man = man < 1000 ? Math.round(man / 10) * 10 : Math.round(man / 100) * 100; return man >= 10000 ? `${Math.floor(man / 10000)}億${man % 10000 ? (man % 10000).toLocaleString() + '万' : ''}円` : `${man.toLocaleString()}万円`; }
  // 「1億2,000万円」→ 12000（万円）。桁区切りの「,」を先に外す
  function parseSalaryManYen(str) {
    if (!str) return 1500;
    const s = String(str).replace(/,/g, '');
    let total = 0;
    const oku = s.match(/(\d+)億/), man = s.match(/(\d+)万/);
    if (oku) total += Number(oku[1]) * 10000;
    if (man) total += Number(man[1]);
    return total || 1500;
  }

  const FOCUS_WEAPONS = {
    batter: [
      { key: 'pow',  label: '💥 長距離砲（パワー）',   short: '長距離砲',   note: 'パワーBランク以上が安定しやすくなり、稀にA/S級の大砲才能を引く' },
      { key: 'meet', label: '🎯 安打製造機（ミート）', short: '安打製造機', note: 'ミート上位の巧打者を引きやすくなる' },
      { key: 'run',  label: '💨 韋駄天（走力）',       short: '韋駄天',     note: '走力上位のスピードスターを引きやすくなる' },
      { key: 'def',  label: '🧤 鉄壁（守備）',         short: '守備職人',   note: '守備上位の名手を引きやすくなる' },
      { key: 'eye',  label: '👁️ 選球眼（出塁）',       short: '出塁の鬼',   note: '選球眼上位の出塁マシンを引きやすくなる' },
      { key: 'any',  label: '🎲 おまかせ（指定なし）', short: 'バランス',   note: '特定の武器を固定せず全項目フラットに抽選' }
    ],
    pitcher: [
      { key: 'vel',  label: '🔥 剛速球（最速km/h）',   short: '剛速球',       note: '154km/h以上の速球派が出やすくなり、稀に160km/h超えの剛腕を引く' },
      { key: 'pow',  label: '⚡ 奪三振（球威）',       short: '奪三振マシン', note: '球威上位の本格派を引きやすくなる' },
      { key: 'con',  label: '🎯 精密機械（制球）',     short: '精密機械',     note: '制球上位のコントロール職人を引きやすくなる' },
      { key: 'sta',  label: '💪 鉄腕（スタミナ）',     short: '完投鉄腕',     note: 'スタミナ上位のイニングイーターを引きやすくなる' },
      { key: 'any',  label: '🎲 おまかせ（指定なし）', short: 'バランス',     note: '特定の武器を固定せず全項目フラットに抽選' }
    ]
  };

  // ---------- 進路（高卒・大卒・社会人・独立L） ----------
  const STAGE_META = {
    hs: {
      key: 'hs',
      stepNum: 1,
      ageLabel: '🧢 高卒（18歳）',
      short: '高卒',
      originTag: '🧢高校査定',
      kicker: 'SCOUTING REPORT // HIGH SCHOOL (18)',
      boardTitle: '🧢 高校3年・最終視察レポート（基礎能力の査定）',
      maxSwaps: 0,
      bgmKey: 'day_normal'
    },
    univ: {
      key: 'univ',
      stepNum: 2,
      ageLabel: '🎓 大卒（22歳）',
      short: '大卒',
      originTag: '🎓大学成長',
      kicker: 'SCOUTING REPORT // UNIVERSITY (22)',
      boardTitle: '🎓 大学4年・秋季リーグ視察レポート（即戦力査定）',
      maxSwaps: 3,
      bgmKey: 'night_chance'
    },
    indie: {
      key: 'indie',
      stepNum: 3,
      entryAge: 25,
      ageLabel: '🏢 社会人（25歳）',
      short: '社会人',
      originTag: '🏢社会人覚醒',
      kicker: 'SCOUTING REPORT // CORPORATE LEAGUE (25)',
      boardTitle: '🏢 社会人・都市対抗視察レポート（最終一芸査定）',
      maxSwaps: 2,
      bgmKey: 'night_chance'
    },
    dokuritsu: {
      key: 'dokuritsu',
      stepNum: 4,
      entryAge: 26,
      ageLabel: '🔥 独立L（26歳・逆襲）',
      short: '独立L',
      originTag: '🔥独立L逆襲',
      kicker: 'INDEPENDENT LEAGUE // REVENGE REPORT (26)',
      boardTitle: '🔥 独立リーグ・NPBスカウト最終視察レポート（背水の1枠覚醒）',
      maxSwaps: 2,
      bgmKey: 'gekiatsu_reach'
    }
  };
  STAGE_META.hs.entryAge = 18;
  STAGE_META.univ.entryAge = 22;

  // ---------- ドラフト市場トレンド（進路を変えるたびに、新しい年の紙面になる） ----------
  const TRENDS = [
    {
      key: 'pitcher_shortage',
      tag: '空前の投手難',
      headline: '『12球団で深刻な投手不足！計算できる腕に調査書が集中』',
      summary: '各球団とも先発・ブルペンの台所事情が火の車。投手の評価が全体的に底上げされ、野手はやや狭き門となる。',
      detail: '今期の編成会議は「まず投手」が合言葉。多少粗削りでもマウンド度胸のある投手には調査書が一斉に発送されている。一方の野手陣は確実な武器がないと後回しにされやすい市場環境だ。',
      evalFit(ctx) {
        if (ctx.mode === 'pitcher') return { delta: 10.5, tone: 'good', badge: '投手不足で強い追い風！（調査書UP）' };
        return { delta: -3.5, tone: 'bad', badge: '投手優先市場で野手はやや逆風' };
      }
    },
    {
      key: 'slugger_boom',
      tag: 'スラッガー争奪戦',
      headline: '『球界は空前の長距離砲ブーム！一発のある和製大砲に熱視線』',
      summary: '投高打低を打ち破るパワーヒッターが引っ張りだこ！長打力（パワー）重視の選手に調査書と赤封筒が殺到。',
      detail: '「小さくまとまった選手より、スタンドへ放り込める大砲を獲れ」と各球団オーナーから厳命が飛ぶドラフト年。パワーを高めた野手や、長距離砲ビルドの候補生には複数球団が競合覚悟でマークする。',
      evalFit(ctx) {
        const powP = ctx.mode === 'batter' ? ctx.parts?.find(p => p.key === 'pow') : null;
        if (ctx.mode === 'batter' && (ctx.focusKey === 'pow' || (powP && powP.val >= 75))) {
          return { delta: 11.5, tone: 'good', badge: '長距離砲ブーム直撃！（調査書大幅UP）' };
        }
        if (ctx.mode === 'batter') return { delta: 2.0, tone: 'neutral', badge: '野手注目年（パワーを伸ばせば大チャンス）' };
        return { delta: -2.0, tone: 'neutral', badge: '打者優先ムード（投手は標準相場）' };
      }
    },
    {
      key: 'speed_defense',
      tag: '堅守速攻トレンド',
      headline: '『センターライン＆俊足守備職人が急騰！走れる守備型が主役に』',
      summary: '捕手・二遊間・中堅手と、走力・守備力に優れたアスリート型にスカウトの評価が集中する年。',
      detail: '広い球場での失点抑止力がテーマとなり、二遊間・捕手・センターの守備職人や、盗塁でかき回せる韋駄天の評価が急上昇。走力・守備を磨いた候補生には予想以上の調査書が届く。',
      evalFit(ctx) {
        const isCenterLine = ['捕手', '二塁手', '遊撃手', '中堅手'].includes(ctx.position);
        const hasRunDef = ctx.mode === 'batter' && (
          ctx.focusKey === 'run' || ctx.focusKey === 'def' ||
          (ctx.parts && ctx.parts.some(p => (p.key === 'run' || p.key === 'def') && p.val >= 75))
        );
        if (isCenterLine || hasRunDef) return { delta: 11.0, tone: 'good', badge: 'センターライン＆俊足堅守に追い風！' };
        return { delta: 0, tone: 'neutral', badge: 'あなたのポジションは標準相場' };
      }
    },
    {
      key: 'fireball_era',
      tag: '剛速球＆奪三振主義',
      headline: '『155km/h超の剛速球＆ドクターKにスカウト総立ち！』',
      summary: 'スピードガン表示と奪三振能力が最重視されるロマン投手市場。速球派・本格派投手に赤封筒が集中！',
      detail: 'ネット裏のスピードガン計測値にスカウト陣が一喜一憂する剛腕至上主義イヤー。最速km/hや球威を武器にする投手なら、制球に多少課題があっても上位指名リストに名を連ねる。',
      evalFit(ctx) {
        if (ctx.mode === 'pitcher') {
          const fast = ctx.focusKey === 'vel' || ctx.focusKey === 'pow' ||
            (ctx.parts && ctx.parts.some(p => (p.key === 'vel' || p.key === 'pow') && p.val >= 77));
          if (fast) return { delta: 12.0, tone: 'good', badge: '剛速球・奪三振トレンド直撃！！' };
          return { delta: 3.5, tone: 'good', badge: '投手注目年（球速・球威があればさらにUP）' };
        }
        return { delta: -1.5, tone: 'neutral', badge: '剛腕投手注目年（野手は標準相場）' };
      }
    },
    {
      key: 'hs_bumper_crop',
      tag: '高校生10年に1度の豊作',
      headline: '『高校球界に怪物候補が乱立！高卒枠は大激戦、大学・社会人組に盲点需要』',
      summary: '高校生ライバルが多すぎて高卒時の調査書ハードルが上昇。逆に4年後の進学組や即戦力組は狙い目に！',
      detail: '甲子園スターがひしめく大豊作年のため、高卒で並の能力だと他校の陰に埋もれやすい厳しい市場。高卒で特A武器がない場合は、大学へ進学して4年後の市場変化を待つのが賢明な戦略となる。',
      evalFit(ctx) {
        if (ctx.stageKey === 'hs') return { delta: -6.5, tone: 'bad', badge: '高校生ライバル過多で査定厳格化（進学も有力）' };
        return { delta: 8.5, tone: 'good', badge: '即戦力枠が手薄な穴場イヤー！（追い風）' };
      }
    },
    {
      key: 'pro_ready_shift',
      tag: '即戦力＆データ重視',
      headline: '『セイバー指標＆即戦力シフト！選球眼・制球力・大卒社会人組が急浮上』',
      summary: '四球を選べる「選球眼」や大崩れしない「制球力」、完成度の高い大卒・社会人候補に調査書が集まる。',
      detail: '各球団のアナリスト部門が発言力を増し、出塁率に直結する選球眼（eye）や与四球の少ない制球（con）が高評価を獲得。また高卒素材よりも1年目から計算できる大卒・社会人・独立組が優遇される。',
      evalFit(ctx) {
        const smart = ctx.focusKey === 'eye' || ctx.focusKey === 'con' ||
          (ctx.parts && ctx.parts.some(p => (p.key === 'eye' || p.key === 'con') && p.val >= 75));
        const adult = ctx.stageKey !== 'hs';
        if (smart && adult) return { delta: 13.0, tone: 'good', badge: '即戦力×データ派トレンド完全合致！！' };
        if (smart || adult) return { delta: 8.0, tone: 'good', badge: 'データ＆即戦力シフトが追い風！' };
        return { delta: -3.5, tone: 'bad', badge: '高卒ロマン型にはやや厳しい即戦力市場' };
      }
    },
    {
      key: 'lefty_demand',
      tag: '左腕・左打者枯渇',
      headline: '『サウスポー＆左の好打者が全国的に枯渇！左利き候補にプレミアム評価』',
      summary: '左投・左打・スイッチヒッターの希少価値が急上昇！該当選手には調査書が+2〜3球団届きやすい。',
      detail: '12球団の編成担当が口を揃えて「今年は良い左が少ない」と嘆く特異年。左投げの投手や、左打ち・両打ちの野手というだけでリストの優先順位が一段階引き上げられる追い風相場だ。',
      evalFit(ctx) {
        const h = ctx.handedness || '';
        if (h.includes('左') || h.includes('両')) {
          return { delta: 10.5, tone: 'good', badge: '左利きプレミアム需要で強い追い風！' };
        }
        return { delta: -2.0, tone: 'neutral', badge: '右投右打は実力勝負の標準相場' };
      }
    },
    {
      key: 'one_tool_romance',
      tag: '特A一芸ロマン主義',
      headline: '『平均点型より「1つの怪物武器」！80超えの特A一芸持ちに1位入札集中』',
      summary: '弱点があってもAランク（80以上）の武器を1つでも持つ候補生にスカウトが惚れ込むロマン市場！',
      detail: '「プロで生き残るのは一芸が突き抜けた奴だ」というトレンドが席巻。オール70前後のまとまった選手よりも、1項目だけ80を超える劇薬タイプの評価が跳ね上がる一発逆転イヤー。',
      evalFit(ctx) {
        const hasA = ctx.parts && ctx.parts.some(p => p.val >= 80);
        if (hasA) return { delta: 13.5, tone: 'good', badge: '特A武器あり！一芸ロマン市場で大沸騰！！' };
        if (!ctx.parts) return { delta: 0, tone: 'neutral', badge: 'Aランク(80+)を1つでも引けば調査書急増！' };
        return { delta: -3.0, tone: 'bad', badge: '突出したAランク武器がないと埋もれやすい年' };
      }
    }
  ];

  // その年の指名傾向が、この選手にとって得か損かの1文（調査書の増えた・減った理由に使う）
  function trendSay(trend, fit, mode, stageKey) {
    const up = (fit.delta || 0) > 2.5, down = (fit.delta || 0) < 0, pit = mode === 'pitcher';
    switch (trend.key) {
      case 'pitcher_shortage': return pit ? '今年は投手が足りず、投手が狙われやすい' : '今年は投手が優先で、野手は少し不利';
      case 'slugger_boom': return up ? '今年はパワーのある打者が狙われやすい' : pit ? '今年は打者が優先で、投手は少し不利' : '今年は打者に注目が集まっている';
      case 'speed_defense': return up ? '今年は足と守りのいい選手が狙われやすい' : '今年は足と守りの選手が人気。この選手には影響なし';
      case 'fireball_era': return up ? '今年は速い球を投げる投手が狙われやすい' : '今年は速球派の投手が人気で、野手は少し不利';
      case 'hs_bumper_crop': return down ? '今年は高校生の好選手が多く、埋もれやすい' : '今年は高校生に目が向き、ほかの候補は穴場';
      case 'pro_ready_shift': return down ? '今年はすぐ使える選手が人気で、高校生は不利' : '今年はすぐ使える選手が狙われやすい';
      case 'lefty_demand': return up ? '今年は左の選手が足りず、狙われやすい' : '今年は左の選手が人気で、右の選手は少し不利';
      case 'one_tool_romance': return up ? '今年は80以上の武器を持つ選手が狙われやすい' : '今年は80以上の武器がないと、埋もれやすい';
      default: return '';
    }
  }

  // ---------- 能力の抽選 ----------
  // 先に値を決め、その値に近い選手（現役・MLB組・OB）を1人選ぶ（「〇〇級」）。能力値は、選んだ選手の AIドラフト本編の値そのもの。
  // 本編のいちばん低い値より下には決めない（lowest で引き直す）
  function partAt(c, pool, target, rnd) {
    const near = pool.filter(p => Math.abs(p[c.key] - target) <= 1);
    return partFrom(c, near.length ? pick(near, rnd) : pool.reduce((a, b) => (Math.abs(b[c.key] - target) < Math.abs(a[c.key] - target) ? b : a)));
  }
  // 伸ばす武器の効き方（高校の抽選。画面に出す）：その能力の、ふつうの平均と、武器に選んだときの平均。本編のいちばん低い値より下は引き直すぶんも入れる
  function focusInfo(mode, stageKey, key, data) {
    const t = ROLL[mode][stageKey] || ROLL[mode].hs; if (!t[key]) return null;
    const [m, sd] = t[key], all = data ? poolFor(poolOf(mode, data), key).map(p => p[key]) : [42, 99]; let a = 0, b = 0;
    for (let v = Math.max(Math.min(...all), 42); v <= m + 14; v++) { const w = Math.exp(-((v - m) ** 2) / (2 * sd * sd)); a += v * w; b += w; }
    const mid = Math.round(a / b), up = Math.round(a / b + t.focus), kmh = v => { const l = data && key === 'vel' ? data.pitchers.filter(p => Math.abs(p.vel - v) <= 1) : []; return l.length ? Math.round(l.reduce((s, p) => s + p.kmh, 0) / l.length) : 0; };
    return { mid, up, top: Math.max(...all), midKmh: kmh(mid), upKmh: kmh(up) };
  }
  function rollOnce(mode, data, stageKey, focusKey, rnd, before, dream = 1) {
    const t = ROLL[mode][stageKey] || ROLL[mode].hs, pool = poolOf(mode, data);
    const top = o => Math.min(o.max, Math.round(o.from - o.spread * Math.log(1 - rnd())));
    let rush = false;
    return cats(mode).map((c, i) => {
      const its = poolFor(pool, c.key), lowest = Math.min(...its.map(p => p[c.key]));
      const isFocus = c.key === focusKey, [m, sd] = t[c.key], start = !rush && rnd() < t.rush * (dream > 1 ? GROW.dreamRush : 1);
      rush = rush ? rnd() < RUSH.keep : start;
      let v, kind = '';
      if (rush) { v = top(RUSH); kind = 'rush'; }
      else if (rnd() < t.odd * dream * (isFocus ? 2 : 1)) { v = top({ ...ODD, from: t.oddFrom || ODD.from }); kind = 'odd'; }
      else for (let n = 0; n < 30; n++) { v = Math.round(clamp(m + gauss(rnd) * sd, 42, m + 14)); if (v >= lowest) break; }
      if (isFocus && !kind) v = Math.max(v, lowest) + t.focus;
      // 進学のとき、伸ばす武器は必ず前より上がる
      const up = isFocus && before ? its.filter(p => p[c.key] > before[i].val) : []; if (isFocus && before) v = Math.max(v, before[i].val + GROW.min + Math.floor(rnd() * GROW.wide));
      const pt = partAt(c, up.length ? up : its, Math.round(Math.max(v, lowest)), rnd);
      if (isFocus) pt.isFocus = true;
      if (kind) pt.kind = kind;
      return pt;
    });
  }
  // 進学（before があるとき）は2回引いて、項目ごとに良い方を残す。revenge：指名漏れからの再挑戦（縛りで断ったときは引き直さない）
  function rollStageParts(mode, data, stageKey, focusKey, revenge, rnd = Math.random, before = null) {
    const dream = revenge ? GROW.dream : 1;
    const meta = STAGE_META[stageKey] || STAGE_META.hs;
    let parts = rollOnce(mode, data, stageKey, focusKey, rnd, before, dream);
    for (let n = before ? GROW.draws : 1; n > 1; n--) { const alt = rollOnce(mode, data, stageKey, focusKey, rnd, before, dream); parts = parts.map((p, i) => (alt[i].val > p.val ? alt[i] : p)); }
    parts.forEach(p => { p.originStage = stageKey; p.originLabel = meta.originTag; });
    return parts;
  }

  // ---------- 現役選手と比べた強さ ----------
  // AIドラフトが指名のときに見る能力の重みと同じ配分で1つの点にして、同じ役割の現役選手（MLB組・OB は除く）と比べる
  // AIドラフトの指名は最速と選球眼を見ないので、最速が球威より（選球眼がミートより）高いときは、その差の半分を球威（ミート）に足して見る
  const LIFT = 0.5, lift = (a, b) => (b > a ? a + (b - a) * LIFT : a);
  // 80を超える一芸があると、いちばん高い能力が80を超えたぶんの0.35倍を足す
  const toolOf = m => Math.max(0, Math.max(...['meet', 'pow', 'run', 'def', 'eye', 'con', 'sta', 'vel'].map(k => m[k] || 0)) - 80) * 0.35;
  function valueOf(role, m) {
    if (role === '野手') return (m.pow * 1.65 + lift(m.meet, m.eye) * 1.45 + m.run * 0.4 + m.def * 0.5) / 4 + toolOf(m);
    const pow = lift(m.pow, m.vel); return (role === '先発' ? m.con * 0.4 + m.sta * 0.35 + pow * 0.25 : pow * 0.55 + m.con * 0.3 + m.sta * 0.15) + toolOf(m);
  }
  // ドラフト会議（12球団AI）に渡す能力値
  function draftStats(mode, parts) { const m = {}; parts.forEach(p => { m[p.key] = p.val; }); if (mode === 'batter') m.meet = Math.round(lift(m.meet, m.eye)); else m.pow = Math.round(lift(m.pow, m.vel)); return m; }
  // 上の配分を画面に出すときの割合（%）。選球眼はミートに、最速は球威に入れて見る（上の lift）
  const WEIGHTS = { '野手': [['pow', 41], ['meet', 36], ['def', 13], ['run', 10]], '先発': [['con', 40], ['sta', 35], ['pow', 25]], '救援': [['pow', 55], ['con', 30], ['sta', 15]] };
  const proCache = new WeakMap();
  function proTable(data) {
    let t = proCache.get(data);
    if (!t) {
      const act = p => !p.ob && !/MLB|OB/.test(p.t), up = a => a.sort((x, y) => x - y);
      t = { '野手': up(data.batters.filter(act).map(p => valueOf('野手', p))), '先発': up(data.pitchers.filter(p => act(p) && p.r === '先発').map(p => valueOf('先発', p))), '救援': up(data.pitchers.filter(p => act(p) && p.r !== '先発').map(p => valueOf('救援', p))) };
      // line：12球団AIが6巡目までに指名する線（上位3分の1あまり）。full：一軍で毎日出られる線、low：一軍の下の端
      Object.keys(t).forEach(k => { const v = t[k], q = x => v[Math.round((v.length - 1) * x)]; v.line = q(0.63); v.full = q(0.6); v.low = q(0.12); v.sd = Math.max(3.4, (q(0.84) - q(0.16)) / 2); });
      proCache.set(data, t);
    }
    return t;
  }
  function proCompare(mode, data, parts, position) {
    const m = {}; parts.forEach(p => { m[p.key] = p.val; });
    const role = mode === 'batter' ? '野手' : position === '先発' ? '先発' : '救援', t = proTable(data)[role], v = valueOf(role, m);
    return { role, v, tool: toolOf(m), line: t.line, z: (v - t.line) / t.sd, rank: t.filter(x => x > v).length + 1, total: t.length, play: clamp((v - t.low) / (t.full - t.low), 0, 1) };
  }

  // ---------- 12球団（指名先として名前と色だけ使う。好みは遊ぶたびにくじで決まる架空の設定） ----------
  const TEAMS = [
    { name: '巨人', color: '#f97316' }, { name: '阪神', color: '#facc15' }, { name: 'DeNA', color: '#38bdf8' },
    { name: '広島', color: '#ef4444' }, { name: 'ヤクルト', color: '#84cc16' }, { name: '中日', color: '#3b82f6' },
    { name: 'ソフトバンク', color: '#fde047' }, { name: '日本ハム', color: '#0ea5e9' }, { name: 'ロッテ', color: '#cbd5e1' },
    { name: '楽天', color: '#e11d48' }, { name: 'オリックス', color: '#eab308' }, { name: '西武', color: '#60a5fa' }
  ];
  // スカウトのひと言（架空のスカウト。球団名は付けない）
  const SCOUT_QUOTES = {
    star: ['スター性と華がある。ひと目で一軍の顔になれると分かった', '規格外のスケール感。世代でいちばんのロマンに迷わず入札した'],
    ready: ['データの指標が抜群に高い。1年目から一軍の戦力になれる', '総合力と実戦感覚が光る。開幕からスタメン・ローテを争える器だ'],
    tool: ['ほかが迷うような尖った一芸こそ、プロで超一流に開花する', 'この一芸は教えて身につくものじゃない。そこに賭けた'],
    raw: ['鍛え上げれば球界を代表する選手に大化けする素材だ', '粗削りだが伸びしろは誰よりも大きい。育成プランはもうできている'],
    grit: ['何度はね返されても戻ってきた。その執念を買った', '名前が呼ばれなかった日の悔しさが、この選手を強くした']
  };
  function scoutQuote(kind, rnd = Math.random) { return pick(SCOUT_QUOTES[kind] || SCOUT_QUOTES.ready, rnd); }

  // 球団ごとの好み（その回の乱数の種で決まる。同じ回の中では変わらない）
  function teamTastes(mode, seed) {
    const r = seeded(seed * 7919 + (mode === 'batter' ? 11 : 23));
    const keys = cats(mode).map(c => c.key);
    return TEAMS.map(t => {
      // ★ 並べ替え（sort）に乱数を渡して選ぶと、同じ種でもブラウザの高速化の前と後で結果が変わり、途中で調査書の数が変わることがあった。2つを直接選ぶ
      const i = Math.floor(r() * keys.length), j = Math.floor(r() * (keys.length - 1)), love = [keys[i], keys[j < i ? j : j + 1]];
      return { ...t, prefCareer: pick(['hs', 'univ', 'indie'], r), loveKeys: love, noise: gauss(r) * TUNE.teamSd };
    });
  }

  // ---------- 調査書（何球団から届くか） ----------
  // 画面に出す熱心さ（1〜100）。64から調査書、88から1位候補
  const heatOf = sc => Math.floor(clamp(sc, 1, 100)); // 切り捨て：63.9 を「64」と出すと、調査書がないのに線に届いて見える
  // ctx: { mode, data, parts, stageKey, focusKey, position, handedness, trend, seed, penalty, press, wish }。wish：意中縛りで待っている球団の名前（複数なら配列）
  // press：記者会見。null（開いていない・開かない）／{ kind: 'all' }／{ kind: 'love', teams: [球団名…] }／{ kind: 'no', teams: [断る球団…] }。会見の前にもらった調査書は、熱心さが下がってもなくならない（線より下には下げない）
  // 二刀流。find：1回の抽選で、もう片方の素質が見つかる割合（rush：覚醒ラッシュが出たとき）。seed：見つかったときの、もう片方の引き方（素質があるので、ふつうより高く出る）
  //   line：弱いほうの熱心さがここまであると、その球団は「二刀流で」と考える。mind：球団ごとの考え方の幅、plus：両方いいときに上がる熱心さ（いちばん多くて top）
  //   use：専門の選手と比べた出番、tired：両方の練習をするぶん下がる能力、hurt：離脱する年が増える割合
  const TWO = { find: 0.0075, rush: 0.07, draws: 8, gap: 0.1, sd: 0.5, line: 56, mind: 9, plus: 0.3, top: 8, use: { pitcher: 0.92, batter: 0.84 }, spare: 0.08, tired: 1, hurt: 0.07, press: 7, swaps: { univ: 5, indie: 3, dokuritsu: 3 } }; // swaps：進学で入れ替えられる能力の数（投手と野手を合わせて）
  const otherSide = m => (m === 'batter' ? 'pitcher' : 'batter');
  const hasRush = parts => parts.some(p => p.kind === 'rush');
  const findTwo = (parts, rnd = Math.random) => rnd() < (hasRush(parts) ? TWO.rush : TWO.find);
  // もう片方の能力を引く。はじめて見つけたときは draws 回引いて、いまの本職（now：{ mode, parts, position }）と釣り合う1回を選ぶ（gap：本職との差のめやす、sd：その幅）
  function rollSecond(mode, data, stageKey, focusKey, revenge, rnd = Math.random, before = null, now = null, position = '') {
    if (before || !now) return rollStageParts(mode, data, stageKey, focusKey, revenge, rnd, before);
    const want = proCompare(now.mode, data, now.parts, now.position).z + TWO.gap + gauss(rnd) * TWO.sd; let best = null, d = Infinity;
    for (let n = 0; n < TWO.draws; n++) { const parts = rollStageParts(mode, data, stageKey, focusKey, revenge, rnd), e = Math.abs(proCompare(mode, data, parts, position).z - want); if (e < d) { d = e; best = parts; } }
    return best;
  }
  const pressTeams = p => (p && p.teams) || (p && p.team ? [p.team] : []); // 前に保存した会見は、team に1球団だけ入っている
  function computeInquiry(ctx) {
    const { mode, data, parts, stageKey, focusKey } = ctx;
    const pro = proCompare(mode, data, parts, ctx.position);
    const trend = ctx.trend || TRENDS[0], press = ctx.press && ctx.press.kind ? ctx.press : null, named = press && (press.kind === 'love' || press.kind === 'no') ? pressTeams(press) : [], nth = Math.max(0, Math.min(named.length, TUNE.pressMax) - 1), wish = [].concat(ctx.wish || []), waitUp = TUNE.waited[Math.max(0, Math.min(wish.length, 3) - 1)];
    const trendFit = trend.evalFit({ mode, parts, stageKey, focusKey, position: ctx.position || '', handedness: ctx.handedness || '' });
    const sorted = parts.slice().sort((a, b) => b.val - a.val);
    const maxPart = sorted[0], minPart = sorted[sorted.length - 1];
    const base = TUNE.base + TUNE.slope * pro.z + (trendFit.delta || 0) * TUNE.trendScale - (ctx.penalty || 0);
    // 二刀流：もう片方（ctx.two）も同じ年の球団で見てもらう。球団ごとに「二刀流で」「投手で」「野手で」と考えが分かれる
    const side2 = ctx.two && computeInquiry({ ...ctx, mode: ctx.two.mode, parts: ctx.two.parts, focusKey: ctx.two.focus, position: ctx.two.position, two: null, press: null }), mind = side2 && seeded((ctx.seed || 1) * 6151 + 5), at2 = side2 && Object.fromEntries(side2.teams.map(t => [t.name, t.interest]));
    const teams = teamTastes(mode, ctx.seed || 1).map(t => {
      let sc = base + t.noise + (wish.includes(t.name) ? (ctx.penalty || 0) + waitUp : 0);
      if (t.prefCareer === stageKey) sc += TUNE.prefCareer;
      if (t.loveKeys.includes(maxPart.key) || (focusKey && focusKey !== 'any' && t.loveKeys.includes(focusKey))) sc += TUNE.loveKey;
      let way = null, way0 = null, low = 0;
      if (side2) {
        low = Math.min(sc, at2[t.name]); const yes = low + gauss(mind) * TWO.mind, best = sc >= at2[t.name] ? mode : ctx.two.mode, say = v => (v >= TWO.line ? 'two' : best);
        way0 = say(yes); way = say(yes + (press && press.kind === 'two' ? TWO.press : 0)); // 会見で「二刀流で」と話すと、考えを変える球団もある
        sc = Math.max(sc, at2[t.name]) + (way0 === 'two' ? clamp((low - 50) * TWO.plus, 0, TWO.top) : 0);
      }
      const was = sc, hit = named.includes(t.name), love = hit && press.kind === 'love', no = hit && press.kind === 'no';
      if (press) { sc += press.kind === 'all' ? TUNE.press.all : press.kind === 'two' ? (way === 'two' ? TUNE.press.two : TUNE.press.twoRest) : press.kind === 'no' ? (no ? TUNE.press.no : TUNE.press.noRest[nth]) : love ? TUNE.press.loves[nth] : TUNE.press.rest; if (was >= TUNE.arrive) sc = Math.max(TUNE.arrive, sc); }
      return { ...t, ...(side2 ? { way, way0, low } : {}), interest: Math.round(sc * 10) / 10, heat: heatOf(sc), heat0: heatOf(was), love, no, waited: wish.includes(t.name), fresh: was < TUNE.arrive && sc >= TUNE.arrive, arrived: sc >= TUNE.arrive, hot: sc >= TUNE.hot, near: sc >= TUNE.near && sc < TUNE.arrive };
    });
    // 会見で「メジャーに挑戦する」と話したとき：ほとんどの球団が指名を見送る。もともと熱心な球団が多いほど、引かずに強行指名を狙う球団が残りやすい
    if (press && press.kind === 'us') {
      const U = TUNE.pressUs, r = seeded((ctx.seed || 1) * 4447 + 9); for (let i = 0; i < 5; i++) r();
      const L = teams.filter(t => t.arrived).sort((a, b) => b.interest - a.interest), p = ctx.sure ? 1 : clamp(L.filter(t => t.hot).length * U.hot + L.length * U.letter, 0, U.max), top = (L.length ? L : ctx.sure ? teams.slice().sort((a, b) => b.interest - a.interest) : []).slice(0, 4), n = r() < p ? (top.length > 1 && r() < U.two ? 2 : 1) : 0, keep = [];
      while (keep.length < Math.min(n, top.length)) { const t = top[Math.floor(r() * r() * top.length)]; if (!keep.includes(t)) keep.push(t); }
      teams.forEach(t => { const sc = keep.includes(t) ? Math.max(t.interest, TUNE.hot) : Math.min(t.interest - U.drop, TUNE.arrive - 8); Object.assign(t, { interest: sc, heat: heatOf(sc), brave: keep.includes(t), fresh: false, arrived: sc >= TUNE.arrive, hot: sc >= TUNE.hot, near: false }); });
    }
    const sortedTeams = teams.slice().sort((a, b) => b.interest - a.interest), count = teams.filter(t => t.arrived).length, fresh = teams.filter(t => t.fresh).length;
    return {
      count, fore: count - fresh + Math.floor(fresh * 0.4), // fore：見込みに使う通数。会見で届いたばかりの調査書は、前からの調査書ほど指名につながらない（12球団AIで数えて、4割で合う）
      hotCount: teams.filter(t => t.hot).length, nearCount: teams.filter(t => t.near).length, stage: stageKey,
      teams, sortedTeams, pro, avg: GC.scoreOf(parts), rar: rarityOf(mode, GC.scoreOf(parts)),
      maxPart, minPart, trend, trendFit,
      ...(side2 ? { pro2: side2.pro, avg2: side2.avg, ways: ['two', 'pitcher', 'batter'].reduce((o, w) => ({ ...o, [w]: teams.filter(t => t.arrived && t.way === w).length }), {}) } : {})
    };
  }
  // ---------- 球団との話し合い（片方だけで使いたい球団に、二刀流を認めてもらう） ----------
  // スカウト20年記の入団交渉と同じ形：3回の話で針（m）を動かし、最後の返事はその針から決まる。どれだけ動かしても、断られることはある
  //   c：{ low（弱いほうを見た球団の熱心さ）, round（指名の順位）, sta（スタミナ）, top（弱いほうのいちばん高い能力）, gap（弱いほうの、支配下の目安までの差）, side, age, press, bound }
  const NEGO = { max: 3 };
  const NEGO_CARD = {
    plan: { t: () => '投げる日と打つ日を分けた、1年の計画を見せる', g: c => clamp(7 + (c.sta - 66) * 0.55, 0, 16), n: c => `スタミナ ${c.sta}` },
    show: { t: c => `${c.side}の練習を、目の前で見てもらう`, g: c => (c.top.val >= 80 ? 17 : c.top.val >= 74 ? 12 : c.top.val >= 68 ? 7 : 1), n: c => `${c.side}の${c.top.label} ${c.top.kmh ? `${c.top.kmh}km/h` : c.top.val}` },
    honest: { t: c => `${c.side}で足りない所を、自分から話す`, g: c => (c.gap <= 0 ? 15 : c.gap <= 2.5 ? 11 : c.gap <= 5 ? 6 : -2), n: c => (c.gap <= 0 ? `${c.side}の評価も、支配下の目安を超えている` : `${c.side}の評価は、目安まであと${c.gap.toFixed(1)}`) },
    farm: { t: () => '1年目は二軍で、両方を試させてほしいと頼む', g: c => (c.age <= 18 ? 14 : c.age <= 22 ? 8 : 2), n: c => `${c.age}歳。${c.age <= 18 ? '育てる時間がある' : c.age <= 22 ? '時間は、少しある' : 'すぐの活躍を期待されている'}` },
    cond: { t: () => '契約金を、減らしてもいいと話す', g: () => 7, n: () => '契約金が2割減る' },
    vow: { t: () => '片方が一軍に届かなければ、絞ると約束する', g: () => 20, n: () => '届かなかったときは、必ず片方に絞る' }
  };
  const NEGO_SAID = {
    plan: ['「この間隔なら、体はもつかもしれない」', '「計画は分かった。そのとおりに、いくかな」'], show: ['「……もう1球、見せてくれるか」', '「練習では、いいものを見せてもらった」'], honest: ['「自分で分かっているなら、話は早い」', '「そこが、うちも心配な所なんだ」'],
    farm: ['「二軍なら、試す時間は作れる」', '「うちは、すぐに使える選手がほしかった」'], cond: ['「お金の話ではないんだが、気持ちは分かった」', '「お金の話ではないんだが、気持ちは分かった」'], vow: ['「その約束があるなら、現場にも話せる」', '「その約束があるなら、現場にも話せる」'], free: ['「その言葉は、監督にも伝えます」', '「……気持ちは、分かりました」']
  };
  const NEGO_HEAR = [[14, '机の上の資料に、書き込みを始めた。'], [8, 'うなずきながら、最後まで聞いていた。'], [3, '黙って聞いていた。考えまでは、読めない。'], [-99, '首を、横に振った。']];
  const NEGO_WORD = [/計画|体|体力|けが|怪我|調整|休/, /約束|必ず|責任|覚悟/, /優勝|勝利|チーム|貢献|日本一/, /一軍|開幕|勝|本塁打|ホームラン|安打|エース/, /夢|子ども|こども|挑戦|前例|両方|二刀流|投げて/];
  const negoOdds = m => clamp((m - 45) / 65, 0.03, 0.82);
  const nego = {
    CARD: NEGO_CARD, MAX: NEGO.max, odds: negoOdds,
    open: c => ({ n: 0, st: 'ask', used: [], m: Math.round(clamp(30 + (c.low - 48) * 1.1 + (c.round <= 1.5 ? 8 : c.round <= 3 ? 4 : c.round >= 7 ? 3 : 0) + (c.press ? 4 : 0) + (c.bound ? 5 : 0), 6, 62)) }),
    menu: q => (q.n === 0 ? ['plan', 'show', 'farm'] : [...(q.n === 1 ? ['honest', 'cond'] : ['vow']), 'show', 'plan', 'farm', 'honest', 'cond'].filter((k, i, L) => L.indexOf(k) === i && !q.used.includes(k)).slice(0, 3)),
    move(q, g, k, rnd = Math.random) { const was = q.m; q.g = g; q.last = k; q.used.push(k); q.m = clamp(q.m + Math.round(g + gauss(rnd) * 1.6), 0, 118); q.d = q.m - was; q.n++; q.st = 'said'; q.t = NEGO_HEAR.find(x => q.d >= x[0])[1]; q.said = NEGO_SAID[k][g >= 10 ? 0 : 1]; return q; },
    say: (q, k, c, rnd) => (q.st === 'ask' && nego.menu(q).includes(k) ? nego.move(q, NEGO_CARD[k].g(c), k, rnd) : null),
    // 自分の言葉：体のこと・約束・チームのこと・成績・夢に触れているかを見る（この端末の中だけ。どこにも送らない）
    free: (q, text, rnd) => (q.st === 'ask' ? nego.move(q, 2 + Math.min(3, NEGO_WORD.filter(re => re.test(text)).length) * 5 + (text.length >= 24 ? 2 : 0), 'free', rnd) : null),
    // 次の回へ。2回目の前に、球団の中で反対の声が出る
    next(q, rnd = Math.random) { if (q.st !== 'said' || q.n >= NEGO.max) return null; q.us = q.n === 1 ? 4 + Math.floor(rnd() * 5) : 0; q.m = Math.max(0, q.m - q.us); q.st = 'ask'; return q; },
    answer(q, rnd = Math.random) { if (q.n < NEGO.max || q.st !== 'said') return null; q.st = rnd() < negoOdds(q.m) ? 'ok' : 'no'; return q; },
    // 一気に進めるとき：いちばん針が動く話を選んで、最後まで進める
    run(q, c, rnd = Math.random) { while (q.st === 'ask' || (q.st === 'said' && q.n < NEGO.max)) { if (q.st === 'said') nego.next(q, rnd); nego.say(q, nego.menu(q).slice().sort((a, b) => NEGO_CARD[b].g(c) - NEGO_CARD[a].g(c))[0], c, rnd); } return nego.answer(q, rnd); }
  };

  // 調査書の数から、指名のおおよその見込み（画面の予想とドラフトの決め方は同じ表）
  // ※ 画面のドラフト会議は AIドラフトの12球団AIで行う（js/scout-draft-engine.js）。この表と decideDraft は、それを読み込めないときの代わり
  // 上位マーク（hot）の球団は TUNE.bidRate で1位入札。入札が無ければ、届いた球団の数で順位が決まる
  const ROUND_BY_COUNT = [
    // [最小の通数, [[順位, 割合], ...]]  1.5＝外れ1位、7＝育成、8＝指名漏れ
    [9, [[1.5, 0.1], [2, 0.35], [3, 0.5], [4, 0.05]]],
    [7, [[2, 0.25], [3, 0.35], [4, 0.15], [5, 0.15], [8, 0.1]]],
    [5, [[3, 0.25], [4, 0.2], [5, 0.2], [7, 0.1], [8, 0.25]]],
    [3, [[3, 0.07], [5, 0.24], [7, 0.19], [8, 0.5]]],
    [1, [[6, 0.07], [7, 0.17], [8, 0.76]]],
    [0, [[7, 0.1], [8, 0.9]]]
  ];
  function roundTable(count) { for (const [min, t] of ROUND_BY_COUNT) if (count >= min) return t; return ROUND_BY_COUNT[ROUND_BY_COUNT.length - 1][1]; }
  // 見込みの文は、12球団AIのドラフトを、調査書の数ごとに合わせて約7,000回試して数えた割合（js/scout-draft-engine.js）。
  // [調査書の数ごとの、指名される割合]。社会人は育成では指名されないので、同じ数でも低い
  const CALLED = { other: [27, 53, 62, 67, 80, 86, 93, 98], indie: [13, 14, 22, 33, 37, 63, 79, 82, 93] };
  function forecastOf(inq) {
    const c = inq.fore === undefined ? inq.count : inq.fore, corp = inq.stage === 'indie', tb = CALLED[corp ? 'indie' : 'other'];
    if (inq.hotCount >= 2) return { key: 'top', text: '指名は濃厚（1位〜3位。1位の可能性も）' };
    let p = !inq.count ? tb[0] : tb[Math.max(1, c)] || 99; if (inq.hotCount && c >= 4) p = Math.max(p, 92); // 1位で指名しそうな球団があると、上がる
    const n = Math.max(1, Math.round(p / 10)), rank = c >= 8 ? '2位〜3位が中心' : c >= 6 || (inq.hotCount && c >= 4) ? '2位〜6位' : corp ? '4位〜6位が中心' : c >= 4 ? '4位〜6位か育成' : '育成か下位が多い';
    if (p >= 92) return { key: 'upper', text: `${p >= 98 ? '指名は濃厚' : 'ほぼ指名される'}（${rank}）` };
    return { key: p >= 80 ? 'middle' : p >= 50 ? 'edge' : inq.count ? 'low' : 'none', text: `約${n}割で指名（${inq.count ? rank : '呼ばれれば、大逆転'}）` };
  }

  // ドラフトの結果。bidders（1位入札の球団）が2つ以上なら抽選（画面で封筒を選ぶ）
  function decideDraft(inq, rnd = Math.random) {
    const hot = inq.sortedTeams.filter(t => t.hot);
    const bidders = hot.filter(() => rnd() < TUNE.bidRate);
    if (bidders.length) return { bidCount: bidders.length, bidders, finalRound: 1, winner: bidders.length === 1 ? bidders[0] : null };
    let u = rnd(), finalRound = 8;
    for (const [r, w] of roundTable(inq.count)) { if (u < w) { finalRound = r; break; } u -= w; }
    let winner = null;
    if (finalRound < 8) {
      const cands = inq.sortedTeams.filter(t => t.arrived);
      const pool = cands.length ? cands : inq.sortedTeams.slice(0, 3);
      winner = pickWeighted(pool, pool.map(t => Math.max(1, t.interest)), rnd);
    }
    return { bidCount: 0, bidders: [], finalRound, winner };
  }
  // 縛り：上位3位縛りは4位以下（育成を含む）、支配下縛りは育成、意中縛りは会見で話した球団でなければ、拒否縛りは会見で「断る」と話した球団なら、入団しない。宣言しても指名のされ方は変わらない。love・no：意中の球団・断る球団からの指名か
  function boundMissed(bound, finalRound, love, no) {
    return (bound === 'top3' && finalRound > 3) || (bound === 'shihaika' && finalRound >= 7) || (bound === 'love' && !love) || (bound === 'no' && !!no);
  }
  function roundLabel(r, bidCount) {
    if (r === 1) return bidCount >= 2 ? `ドラフト1位（${bidCount}球団競合）` : 'ドラフト1位（単独指名）';
    if (r === 1.5) return '外れ1位（1巡目再入札）';
    if (r === 7) return '育成ドラフト1位';
    if (r === 8) return '指名漏れ';
    return `ドラフト${r}位`;
  }

  // ---------- 引退までの通算 ----------
  // 大記録（ゲームの中の呼び名「金字塔」）：野手 通算2000安打・400本塁打・300盗塁、投手 通算200勝・250セーブ・250ホールド・2000奪三振
  // 伝説級：野手 通算2500安打・500本塁打、投手 通算250勝・350セーブ・350ホールド・3000奪三振
  // [成績, 金字塔の数, 伝説級の数, 1段上がる目安, 単位]。1段上がる目安は、複数の記録があるときに、どれを見出しにするかを比べるため
  const MARKS = {
    batter: [['h', 2000, 2500, 450, '安打'], ['hr', 400, 500, 100, '本塁打'], ['sb', 300, Infinity, 150, '盗塁']],
    pitcher: [['w', 200, 250, 50, '勝'], ['sv', 250, 350, 100, 'セーブ'], ['hld', 250, 350, 100, 'ホールド'], ['so', 2000, 3000, 1000, '奪三振']]
  };
  // プロ野球の日本記録（2026年シーズン終了時点。ホールドの宮西尚生は現役なので、年に1回見直す）。比べるのは日本での成績だけ
  const JAPAN = {
    batter: [['h', 3085, '安打', '張本勲'], ['hr', 868, '本塁打', '王貞治'], ['rbi', 2170, '打点', '王貞治'], ['sb', 1065, '盗塁', '福本豊']],
    pitcher: [['w', 400, '勝', '金田正一'], ['sv', 407, 'セーブ', '岩瀬仁紀'], ['hld', 424, 'ホールド', '宮西尚生'], ['so', 4490, '奪三振', '金田正一']]
  };
  // 1年間の日本記録のうち、このゲームで届くことがあるもの。打率と防御率は、規定に届くくらい出た年だけで比べる
  const f3 = v => v.toFixed(3).replace(/^0/, '');
  const YEAR_BEST = {
    batter: [['バレンティン', 60, x => x.hr, v => `${v}本塁打`, 1], ['秋山翔吾', 216, x => x.h, v => `${v}安打`, 1], ['バース', 0.389, x => (x.ab >= 380 ? Math.round(x.h / x.ab * 1000) / 1000 : 0), v => `打率${f3(v)}`, 1]],
    pitcher: [['藤本英雄', 0.73, x => (x.ip >= 143 ? Math.round(x.er * 900 / x.ip) / 100 : 99), v => `防御率${v.toFixed(2)}`, -1]]
  };
  // 引退したときに残った記録。japan：通算の日本記録、year：1年間の日本記録、marks：金字塔・伝説級（いちばん目立つものが先頭）
  // 前に保存した候補生でも同じように出せるよう、1年ごとの成績から数える
  const isDD = x => x.way === 'two' && x.w >= 10 && x.hr >= 10; // 二桁勝利・二桁本塁打
  function feats(mode, c) {
    if (mode === 'two') { // 二刀流：投手と野手の両方の記録に、二刀流だけの記録を足す
      const p = feats('pitcher', c), b = feats('batter', c), n = c.seasons.filter(isDD).length, all = k => c.seasons.reduce((a, x) => a + (x[k] || 0), 0), w = all('w'), hr = all('hr'), own = [];
      if (w >= 100 && hr >= 100) own.push({ v: w + hr, n: 200, legend: true, rank: 9, two: true, text: '100勝・100本塁打' });
      if (n) own.push({ v: n, n: 1, legend: n >= 4, rank: n, two: true, text: `二桁勝利・二桁本塁打${n > 1 ? `を${n}回` : ''}` });
      const o = { japan: p.japan.concat(b.japan), year: p.year.concat(b.year), marks: own.concat(p.marks, b.marks).sort((x, y) => y.legend - x.legend || y.rank - x.rank), dd: n }; o.any = o.japan.length + o.year.length + o.marks.length > 0; return o;
    }
    const jp = c.seasons.filter(x => !x.us), us = c.seasons.some(x => x.us && x.g), sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
    const japan = JAPAN[mode].map(([k, n, unit, who]) => { const v = sum(jp, k); return { v, n, tie: v === n, name: unit === '勝' ? '勝利' : unit, text: `${us ? '日本で' : '通算'}${v}${unit}`, old: `${who}の${n}${unit}` }; }).filter(x => x.v >= x.n).sort((a, b) => b.v / b.n - a.v / a.n);
    const year = YEAR_BEST[mode].map(([who, n, get, say, dir]) => jp.map(x => ({ v: get(x), age: x.age })).filter(x => x.v * dir >= n * dir).sort((a, b) => (b.v - a.v) * dir).slice(0, 1).map(x => ({ ...x, tie: x.v === n, text: say(x.v), head: `${x.v >= 10 ? '年間' : ''}${say(x.v)}`, old: `${who}の${say(n)}` }))).flat();
    const marks = MARKS[mode].map(([k, n, top, step, unit]) => { const v = sum(c.seasons, k); return { v, n, legend: v >= top, rank: (v - n) / step, text: `${us ? (jp.some(x => x.g) ? '日米' : 'メジャー') : ''}通算${v}${unit}` }; }).filter(x => x.v >= x.n).sort((a, b) => b.legend - a.legend || b.rank - a.rank);
    return { japan, year, marks, any: japan.length + year.length + marks.length > 0 };
  }
  // 年齢ごとの能力の上がり下がり：25歳まで伸び、30歳を過ぎると落ちる。プロに入ってすぐは、プロの球に慣れるまで力を出し切れない
  const ADAPT = { hs: [-10, -7.5, -5, -3, -1.5], univ: [-5, -2.5, -1], indie: [-4, -1.5], dokuritsu: [-5, -2] };
  function ageMod(stage, entryAge, age) {
    const grow = Math.max(0, Math.min(age, 25) - entryAge) * 0.4, old = Math.max(0, age - 30);
    return grow - old * 0.8 - Math.max(0, old - 4) * 0.6 + ((ADAPT[stage] || ADAPT.univ)[age - entryAge] || 0);
  }
  // 1年目の年俸（万円）。順位と、高卒かそれ以外かで決まる。上限は1600万円
  const ROOKIE_PAY = { hs: { 1: 1000, 1.5: 800, 2: 700, 3: 600, 4: 550, 5: 520, 6: 500, 7: 250 }, other: { 1: 1600, 1.5: 1500, 2: 1200, 3: 1000, 4: 850, 5: 750, 6: 700, 7: 300 } };
  const ROOKIE_MAX = 1600;
  const roundPay = v => (v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100); // 画面に出す形と同じ丸め方
  const boundWon = player => { const dr = player.draftResult; return !!(dr && player.draftBound && player.draftBound !== 'any' && !boundMissed(player.draftBound, dr.finalRound, dr.love, dr.no)); };
  const boundMult = player => (!boundWon(player) ? 1 : player.draftBound === 'love' ? TUNE.loveMult[Math.max(0, Math.min((player.draftResult.loveN || 1), 3) - 1)] : TUNE.bound[player.draftBound].salaryMult);
  function rookiePay(player) {
    const dr = player.draftResult || { finalRound: 6 }, hs = player.career === 'hs';
    const base = hs && dr.finalRound === 1 && dr.bidCount >= 3 ? 1500 : ROOKIE_PAY[hs ? 'hs' : 'other'][dr.finalRound];
    return Math.min(ROOKIE_MAX, roundPay(base * boundMult(player) * (player.cash ? 1.5 : 1)));
  }
  // 契約金（万円）。順位で決まり、上位縛りが成功すると上乗せ
  function contractOf(player) {
    const r = player.draftResult ? player.draftResult.finalRound : 6;
    return (r <= 1.5 ? 10000 : r <= 3 ? 7000 : r <= 6 ? 4000 : 300) * ((player.draftResult || {}).cut || 1) + (boundWon(player) ? TUNE.bound[player.draftBound].bonusMan : 0);
  }
  // ---------- メジャー挑戦 ----------
  // 話が来るのは2回まで。1回目はポスティング（プロ6年目の後・25歳から）、2回目は海外FA（一軍で働いた年が9年）。どちらも、直近2年の強さが線を超えている年だけ
  const MAJOR = { years: 6, age: 25, maxAge: 35, faYears: 9, z: 1.5, zFa: 1.3, payBase: 45000, paySlope: 1.35, payMin: 12000, payMax: 500000, relief: 0.5, ws: 0.05, offers: 6 };
  // 日本での成績 → メジャーでの成績。日本からメジャーに移った選手の、日本の最後の3年とメジャーの最初の3年を比べて出した（野手16人・先発14人・救援5人。出場の多い選手ほど重く数えた平均と、人による散らばり）
  //   野手：打率・本塁打・四球の割合が何倍になるか。[平均, 散らばり]。link：打率が落ちない選手ほど、本塁打も落ちにくい
  //   先発：メジャーの防御率 ＝ era[0] ＋ era[1] × 日本の防御率（散らばり era[2]）。三振の割合・1年の投球回は何倍か
  //   救援：防御率の上がり幅 [平均, 散らばり] と、三振の割合。1年目と2・3年目の差はほとんど無かったので、慣れるまでの下がりは入れない
  const TO_MLB = { bat: { avg: [0.864, 0.057], hr: [0.54, 0.226], bb: [0.755, 0.2], link: 0.26 }, start: { era: [2.92, 0.32, 0.68], so: [1.017, 0.11], ip: 0.87 }, relief: { era: [1.32, 1.05], so: [0.77, 0.1] } };
  // 球団名だけを使う（ロゴ・色は使わない）。どの球団から話が来るか、その条件は、遊ぶたびにくじで決まる
  const MLB30 = ['ヤンキース', 'レッドソックス', 'ブルージェイズ', 'レイズ', 'オリオールズ', 'ガーディアンズ', 'ツインズ', 'ロイヤルズ', 'タイガース', 'ホワイトソックス', 'アストロズ', 'マリナーズ', 'レンジャーズ', 'エンゼルス', 'アスレチックス',
    'ブレーブス', 'メッツ', 'フィリーズ', 'マーリンズ', 'ナショナルズ', 'ブルワーズ', 'カブス', 'カージナルス', 'レッズ', 'パイレーツ', 'ドジャース', 'パドレス', 'ジャイアンツ', 'ダイヤモンドバックス', 'ロッキーズ'];
  const usWorth = (z, relief) => clamp(MAJOR.payBase * Math.exp((z - 1.5) * MAJOR.paySlope) * (relief ? MAJOR.relief : 1), MAJOR.payMin, MAJOR.payMax);
  const round1000 = v => Math.round(v / 1000) * 1000;
  // i年目が終わったあとに、メジャーの話が来るか。after：前に断った年（そのあとは海外FAだけ）
  // メジャーの球団が目をとめる成績か。直近2年をならした数字で見る（能力が高くても、数字が残っていなければオファーは来ない）
  //   野手：打率.285以上／25本塁打以上／打率.270以上で15本塁打か25盗塁以上。先発：防御率2.70以下。救援：防御率2.40以下
  function shines(role, a, b) {
    const sum = k => (a[k] || 0) + (b[k] || 0);
    if (role === '野手') { const avg = sum('h') / Math.max(1, sum('ab')), hr = sum('hr') / 2, sb = sum('sb') / 2; return avg >= 0.285 || hr >= 25 || (avg >= 0.27 && (hr >= 15 || sb >= 25)); }
    return sum('er') * 9 / Math.max(1, sum('ip')) <= (role === '先発' ? 2.7 : 2.4);
  }
  // 届いた条件。z：直近2年の強さ。gap：球団の数をどれだけ足すか
  function dealsOf(x0, s, z, own = '') {
    const { rnd, role } = x0, two = x0.sides;
    const n = Math.round(clamp(1.6 + (z - 1.3) * 2.2 + gauss(rnd) * 0.9, 1, MAJOR.offers)), pay2 = two ? twoWorth(x0, s) : null, base = usWorth(z, role !== '先発' && role !== '野手'), pool = MLB30.filter(q => q !== own), long = clamp(34 - s.age, 3, 7);
    // 条件は3通り：長い契約・高い年俸・出番の約束。オファーをくれた球団の全部から選べる。1球団だけなら長い契約、4球団目からは条件もくじで
      const KIND = { long: [long, 0.8], high: [2, 1.3], play: [3, 0.65] }, deals = Array.from({ length: n }, (_, q) => { const key = ['long', 'high', 'play'][q] || pick(['long', 'high', 'play'], rnd), [y, k] = KIND[key], years = key === 'long' ? Math.max(3, y - (q > 2 ? Math.floor(rnd() * 3) : 0)) : y;
        const way = pay2 ? (rnd() < pay2.rate ? 'two' : pay2.best) : null; // 二刀流の選手には、二刀流で使う球団と、片方だけで使う球団がある
        return { key, years, pay: round1000(clamp((pay2 ? pay2[way] : base) * k * (0.85 + rnd() * 0.3), MAJOR.payMin, MAJOR.payMax)), team: pool.splice(Math.floor(rnd() * pool.length), 1)[0], ...(way ? { way } : {}) }; });
    return { n, deals };
  }
  function offerOf(x0, seasons, after = -1) {
    const { rnd, role, player } = x0, two = x0.sides;
    for (let i = Math.max(after + 1, 1); i < seasons.length - 1; i++) {
      const s = seasons[i], z = (s.z + seasons[i - 1].z) / 2, fa = seasons.slice(0, i + 1).filter(q => q.play >= 0.6).length >= MAJOR.faYears;
      if (s.us || seasons[i + 1].us) return null;
      if (s.age < MAJOR.age || s.age > MAJOR.maxAge || s.play < 0.6 || !(fa ? z >= MAJOR.zFa : after < 0 && i + 1 >= (player.early ? 4 : MAJOR.years) && z >= (player.early ? MAJOR.zFa : MAJOR.z)) || seasons[i - 1].play < 0.5 || !(two ? shines('野手', seasons[i - 1], s) || shines(two.pitcher.role, seasons[i - 1], s) : shines(role, seasons[i - 1], s))) continue;
      const { n, deals } = dealsOf(x0, s, z);
      return { i, age: s.age, year: i + 1, kind: fa ? 'fa' : 'posting', n, z, deals };
    }
    return null;
  }
  // 二刀流の選手の、メジャーでの値段。投手だけ・野手だけ・両方。rate：二刀流で使うと言う球団の割合（弱いほうの力しだい）
  function twoWorth(x0, s) {
    const p = usWorth(s.zp, x0.sides.pitcher.role !== '先発'), b = usWorth(s.zb, false), hi = Math.max(p, b), lo = Math.min(p, b);
    return { pitcher: p, batter: b, two: hi + lo * 0.6, best: p >= b ? 'pitcher' : 'batter', rate: clamp(0.5 + Math.min(s.zp, s.zb) * 0.3, 0.15, 0.85) };
  }
  // 引退までを1年ずつ計算する。1年目の画面（first）も、この1年目そのもの
  // way：二刀流の選手（player.sub がもう片方）を、どう使うか。'two' なら両方、'pitcher'・'batter' ならその片方だけ
  function careerBase(player, data, rnd, way = 'two') {
    if (player.sub) {
      const main = { ...player, sub: null, pitch: player.mode === 'pitcher' ? player.position : player.sub.position }, sub = { ...main, ...player.sub }, sides = { [main.mode]: careerBase(main, data, rnd), [sub.mode]: careerBase(sub, data, rnd) };
      return way === 'two' ? { ...sides[main.mode], sides, two: true } : { ...sides[way], two: true };
    }
    const stage = STAGE_META[player.career] ? player.career : 'hs', mode = player.mode, role = mode === 'batter' ? '野手' : player.position;
    return { player, data, rnd, stage, mode, role, entryAge: player.entryAge || STAGE_META[stage].entryAge, // 縛りで断った翌年に入ったときは player.entryAge
      mult: boundMult(player) };
  }
  // 1年ぶんの成績。us：メジャーの年（{ conv：日本からの変わり方, fit：向こうの野球に合うか, n：何年目か, floor：出番の約束 }）
  // 抑え・中継ぎの、セーブ・ホールドの場面。sv・hld：1年にめぐってくる割合、wave：年ごとのばらつき、rookie：入って1〜2年目の割合、age・old：この年齢を過ぎると、1年にこれだけずつ減る、〜Title：タイトルに届く数
  const PEN = { sv: 0.73, hld: 0.77, wave: 0.18, rookie: [0.6, 0.85], age: 29, old: 0.08, svTitle: 33, hldTitle: 33 };
  // use：二刀流の片方として出る年の { k：出番, mod：能力の上下, fit：けがなどの離脱（投手と野手で同じ体なので、同じ値を使う） }
  // 引退を選ぶ年。st.maxAge（体が動かなくなってくる年齢）になっても、一軍で半分は出られる力があれば、続けるか引退するかを選べる
  //   play：一軍の力の線、old：これより上の年齢では続けない、wear：続けると決めてから、能力が1年に余分に落ちるぶん、floor：最後の年も、代打や中継ぎで出る割合
  const LAST = { play: 0.5, old: 45, wear: 1.2, floor: 0.35 };
  // 話が来る年。複数年契約の途中なら、契約が切れる年まで待つ。その先の年がなければ（力が残っていなければ）、話は来ない
  function lastOf(seasons, st, used = []) {
    const till = j => Math.max(-1, ...used.filter(d => d.pay && d.i < j).map(d => d.i + d.years), ...seasons.slice(0, j + 1).map((x, q) => (x.sign ? q + x.sign.years - 1 : -1)));
    const i = seasons.findIndex((x, j) => x.age >= st.maxAge && j >= till(j)); return i < 0 || i >= seasons.length - 1 ? null : { i, age: seasons[i].age, year: i + 1 };
  }
  // 引退の返事。burn：燃え尽きるまで続ける（その先の年は、もう計算してある）／leave：余力を残して、この年で引退する
  function answerLast(career, player, data, how, rnd = Math.random) {
    const o = career.last; if (!o) return career; if (how === 'burn') return { ...career, last: null, ended: 'burn', lastAge: o.age };
    const seasons = career.seasons.slice(0, o.i + 1), m = career.major, us = seasons.filter(x => x.us);
    return sumUp(careerBase(player, data, rnd, career.way || 'two'), { ...career, seasons, ended: 'leave', lastAge: o.age, fork: null, offer: null, fa: null, ...(career.direct ? { cut: null, wall: null, over: 1 } : {}), got: (career.got || []).filter(i => i <= o.i), used: (career.used || []).filter(d => d.i <= o.i),
      major: m ? { ...m, ws: us.filter(x => x.ws).length, teams: m.teams.filter(t => us.some(x => x.team === t)), back: seasons.some(x => x.back) ? m.back : 0 } : m });
  }
  // その年の能力。plus：調子の波など。st.focus：アメリカで磨いた武器（{ key, up }。3年かけて伸びる）
  function agedOf(x0, st, age, plus = 0) {
    const { player, stage, entryAge } = x0, i = age - entryAge, mod = ageMod(stage, entryAge, age) + st.luck * Math.min(1, i / 4) + plus - Math.max(0, age - st.maxAge) * LAST.wear - (player.first ? ((ADAPT[stage] || ADAPT.univ)[i] || 0) * 0.35 : 0), own = p => mod + (st.focus && st.focus.key === p.key ? st.focus.up * Math.min(1, i / 3) : 0);
    return player.finalParts.map(p => { const m = own(p); return { ...p, val: Math.round(clamp(p.val + m, 35, 96)), em: p.em === undefined ? undefined : clamp(p.em + m * 0.022, 0.2, 2.6), kmh: p.kmh ? Math.round(clamp(p.kmh + m * 0.45, 132, 166)) : undefined }; });
  }
  function playYear(x0, st, age, pay, us, use) {
    const { player, data, rnd, mode, role, entryAge } = x0, i = age - entryAge;
    const aged = agedOf(x0, st, age, (i ? gauss(rnd) * 1.2 : 0) + (use ? use.mod : 0)); // 年ごとの調子の波
    const pro = proCompare(mode, data, aged, player.position), fit = use ? use.fit : rnd() < 0.12 ? 0.25 + rnd() * 0.5 : 1 - rnd() * 0.12;
    const share0 = us ? Math.max(us.floor || 0, clamp((pro.z + us.fit - 0.4) / 1.2, 0, 1)) : pro.play, share = age > st.maxAge ? Math.max(share0, LAST.floor) : share0, full = (share < 0.08 ? 0 : share * fit) * (us && us.part || 1), // us.part：シーズンの途中で昇格した年
      play = full * (use ? use.k(share) : 1); // 一軍（メジャー）でどれだけ出られるか × けがなどの離脱
    // 成績の式は現役選手の成績から作ってあるので、プロにはいない低いミートのままだと打率が下がりすぎる。60より下は下がり方をゆるめる
    const soft = aged.map(p => (p.key === 'meet' && p.val < 60 ? { ...p, val: 60 - (60 - p.val) * 0.35 } : p));
    const sim = mode === 'batter' ? GC.simulateBatter(soft, rnd) : GC.simulatePitcher(aged, role, rnd), r = us ? toMlb(mode, role, sim.raw, us.conv, rnd) : sim.raw;
    // 勝ちパターン（セーブ・ホールドの場面）を任されるのは、救援の中でも強い投手だけ
    const lev = role === '先発' ? 1 : clamp((pro.z - (us ? 1 : 0) + 0.6) / 1.8, 0, 1), k = play;
    const x = { age, salary: pay, play, z: Math.round(pro.z * 100) / 100, g: Math.round((mode === 'batter' ? (us ? 162 : 143) : r.g) * k), ip: (r.ip || 0) * k, er: Math.round((r.er || 0) * k) };
    ['h', 'hr', 'rbi', 'sb', 'ab', 'bb', 'w', 'l', 'so'].forEach(q => { x[q] = Math.round((r[q] || 0) * k); });
    // くわしい成績（年ごとの成績の表に出す）。野手：二塁打・三塁打・得点・三振、投手：被安打・与四球・被本塁打。二刀流は両方が入るので、投手のものは名前を分ける
    if (mode === 'batter') { Object.entries({ d2: r.d2, d3: r.d3, run: r.r, ks: r.so }).forEach(([q, v]) => { x[q] = Math.round((v || 0) * k); }); while (x.d2 + x.d3 + x.hr > x.h) { if (x.d2) x.d2--; else if (x.d3) x.d3--; else break; } }
    else Object.entries({ ph: r.h, pbb: r.bb, phr: r.hr }).forEach(([q, v]) => { x[q] = Math.round((v || 0) * k); });
    // その場面が何回めぐってくるかは、チームの勝ち方しだいで年ごとに違う。入って1〜2年目はまだ少なく、30歳を過ぎると若い投手に譲っていく（ここで減らさないと、10人に1人が通算の日本記録を抜く）
    const pen = role === '先発' ? 1 : clamp((role === '抑え' ? PEN.sv : PEN.hld) + gauss(rnd) * PEN.wave, 0.4, 1.1) * (PEN.rookie[i] || 1) * Math.max(0.3, 1 - Math.max(0, age - PEN.age) * PEN.old);
    x.sv = Math.round((r.sv || 0) * k * lev * pen); x.hld = Math.round((r.hld || 0) * k * lev * pen);
    // 出番の少ない年は、登板・勝ち・負けを別々に四捨五入すると、3登板で2勝2敗のように合わなくなる。多いぶんは、いちばん切り上げたものから引く
    if (mode === 'pitcher') {
      x.g = Math.max(x.g, Math.ceil(x.ip / 9)); const raw = { w: (r.w || 0) * k, l: (r.l || 0) * k, sv: (r.sv || 0) * k * lev * pen, hld: (r.hld || 0) * k * lev * pen }, KS = Object.keys(raw);
      while (KS.reduce((n, q) => n + x[q], 0) > x.g) x[KS.filter(q => x[q] > 0).sort((a, b) => x[b] - raw[b] - (x[a] - raw[a]))[0]]--;
    }
    // キャリアハイの基準。野手は生んだ点のめやす（出塁の割合×塁打）、投手は平均的な投手（防御率4.00）と比べて防いだ失点。救援はセーブ・ホールドも少し足す
    x.sc = Math.round((mode === 'batter' ? (x.h + x.bb) / Math.max(1, x.ab + x.bb) * (x.h * 1.2 + x.hr * 2.8) : x.ip * 4 / 9 - x.er + (role === '先発' ? 0 : (x.sv + x.hld) * 0.35)) * 100) / 100;
    // sim.titles は、1年フルに出たときの数字で決まっている。休んだぶんを引いた後の成績（画面に出す数字）で、はっきりした条件に届かないものは外す
    const got = role === '先発' || mode === 'batter' ? sim.titles.slice() : sim.titles.filter(q => !/最多セーブ|最優秀中継ぎ/.test(q)).concat(role === '抑え' && x.sv >= PEN.svTitle ? ['最多セーブ'] : role === '中継ぎ' && x.hld >= PEN.hldTitle ? ['最優秀中継ぎ'] : []);
    const won = us ? usTitles(mode, role, x, us.n) : play >= 0.85 ? (mvpYear(mode, role, x) ? ['MVP'] : []).concat(got.filter(t => { const need = TITLE_NEED[t.replace(/^\S+\s/, '')]; return !need || need(x); })) : [];
    x.won = won.map(t => t.replace(/^\S+\s/, '')); x.line = play ? lineOf(mode, role, x) : '';
    return { x, won, share, pro, salary: sim.salary, ...(use ? { full, got } : {}) };
  }
  const BAT_KEYS = ['h', 'hr', 'rbi', 'sb', 'ab', 'bb', 'd2', 'd3', 'run', 'ks'], PIT_KEYS = ['w', 'l', 'so', 'ip', 'er', 'sv', 'hld', 'ph', 'pbb', 'phr'];
  // 数字の条件がはっきり決まっているもの：3割・30本塁打・30盗塁と、規定打席・規定投球回
  const TITLE_NEED = { トリプルスリー: x => x.hr >= 30 && x.sb >= 30 && x.h / x.ab >= 0.3, 首位打者: x => x.ab + x.bb >= 443, 最高出塁率: x => x.ab + x.bb >= 443, 最優秀防御率: x => x.ip >= 143, 沢村賞: x => x.ip >= 143 };
  // 日本のMVP。投票の代わりに、その年の働き（キャリアハイと同じ物差し）が線に届いたかで決める。線は、出る割合がほかのタイトル1つと同じくらいになるところ
  const MVP = { 野手: 107, 先発: 48, 救援: 30, two: 100 };
  const mvpYear = (mode, role, x) => x.sc >= MVP[mode === 'batter' ? '野手' : role === '先発' ? '先発' : '救援'];
  // タイトルは、出番が少ないぶん、数で届いたものだけ
  const TWO_TITLE = { 首位打者: x => x.ab + x.bb >= 443, 最高出塁率: x => x.ab + x.bb >= 443, 本塁打王: x => x.hr >= 30, 打点王: x => x.rbi >= 90, 盗塁王: x => x.sb >= 32, 三冠王: x => x.hr >= 30 && x.rbi >= 90 && x.ab + x.bb >= 443, トリプルスリー: x => x.hr >= 30 && x.sb >= 30 && x.h / x.ab >= 0.3,
    最多勝: x => x.w >= 13, 最優秀防御率: x => x.ip >= 143, 最多奪三振: x => x.so >= 170, 沢村賞: x => x.w >= 15 && x.ip >= 143, 最多セーブ: x => x.sv >= PEN.svTitle, 最優秀中継ぎ: x => x.hld >= PEN.hldTitle };
  // 二刀流の選手の1年。投手の年と野手の年を1つにまとめる。片方に絞ったあとの年も、同じ形にそろえる
  function yearOf(x0, st, age, pay, us) {
    if (!x0.two) return playYear(x0, st, age, pay, us);
    const { rnd } = x0, stOf = m => ({ ...st, luck: st.base - LUCK[m] }), blank = keys => Object.fromEntries(keys.map(k => [k, 0]));
    if (!x0.sides) { // 片方に絞った年
      const pit = x0.mode === 'pitcher', y = playYear(x0, stOf(x0.mode), age, pay, us), x = y.x; Object.assign(x, blank(pit ? BAT_KEYS : PIT_KEYS), { way: x0.mode, gp: pit ? x.g : 0, gb: pit ? 0 : x.g, zp: pit ? x.z : -9, zb: pit ? -9 : x.z, pp: pit ? y.share : 0, pb: pit ? 0 : y.share }); return y;
    }
    const hurt = rnd() < 0.12 + TWO.hurt, fit = hurt ? 0.25 + rnd() * 0.5 : 1 - rnd() * 0.12, got = {}, run1 = m => { // 片方の力が一軍に届かない年は、もう片方の出番が少し増える
      const o = x0.sides[otherSide(m)]; return playYear(x0.sides[m], stOf(m), age, pay, us && { ...us, conv: us.conv[m], fit: us.conv[m].fit }, { mod: -TWO.tired, fit, k: () => Math.min(1, TWO.use[m] + TWO.spare * (1 - o.last)) }); };
    ['pitcher', 'batter'].forEach(m => { const s = x0.sides[m]; s.last = s.last === undefined ? clamp(proCompare(s.mode, x0.data, s.player.finalParts, s.player.position).play, 0, 1) : s.last; });
    ['pitcher', 'batter'].forEach(m => { got[m] = run1(m); }); ['pitcher', 'batter'].forEach(m => { x0.sides[m].last = got[m].share; });
    const p = got.pitcher, b = got.batter, x = { age, salary: pay, way: 'two', play: Math.max(p.full, b.full), z: Math.max(p.x.z, b.x.z), zp: p.x.z, zb: b.x.z, pp: p.share, pb: b.share, gp: p.x.g, gb: b.x.g, g: Math.max(p.x.g, b.x.g), hurt: fit < 0.45 && Math.max(p.share, b.share) >= 0.5, sc: Math.round((p.x.sc + b.x.sc) * 100) / 100 };
    BAT_KEYS.forEach(k => { x[k] = b.x[k]; }); PIT_KEYS.forEach(k => { x[k] = p.x[k]; });
    const names = us ? [...new Set(usTitles('pitcher', x0.sides.pitcher.role, { ...p.x, play: p.full }, us.n).concat(usTitles('batter', '野手', { ...b.x, play: b.full }, us.n), x.w >= 10 && x.hr >= 25 ? ['MVP'] : []))]
      : p.got.concat(b.got).map(t => t.replace(/^\S+\s/, '')).filter(t => TWO_TITLE[t] && TWO_TITLE[t](x)).concat(x.sc >= MVP.two ? ['MVP'] : []);
    x.won = names; x.line = x.play ? lineOf('two', x0.sides.pitcher.role, x) : '';
    const pay1 = q => parseSalaryManYen(q.salary) * q.x.play, hi = Math.max(pay1(p), pay1(b)), lo = Math.min(pay1(p), pay1(b));
    return { x, won: names, share: Math.max(p.share, b.share), pro: { play: Math.max(p.pro.play, b.pro.play), z: Math.max(p.pro.z, b.pro.z) }, salary: '', worth: hi + lo * 0.7, usPay: us ? { p: p.pro.z + us.conv.pitcher.fit * 0.6, b: b.pro.z + us.conv.batter.fit * 0.6 } : null };
  }
  // 二刀流を続けるか、片方に絞るかの分かれ道。after：前に続けると決めた年。weak：片方が2年続けて一軍に届かない、hurt：けがで長く離れた、age：33歳を過ぎた
  function forkOf(seasons, after = 0) {
    for (let i = Math.max(1, after); i < seasons.length - 1; i++) {
      const s = seasons[i], a = seasons[i - 1]; if (s.way !== 'two' || a.way !== 'two' || s.us || seasons[i + 1].us) return null;
      const weak = s.pp < s.pb ? 'pitcher' : 'batter', k = weak === 'pitcher' ? 'pp' : 'pb', o = weak === 'pitcher' ? 'pb' : 'pp', keep = otherSide(weak), at = { i, age: s.age, year: i + 1, keep, weak };
      if (i >= 3 && s.age >= 24 && s[k] < 0.3 && a[k] < 0.3 && s[o] >= 0.45) return { ...at, why: 'weak' };
      if (s.hurt && i >= 2 && s.age < 33) return { ...at, why: 'hurt' };
      if (s.age >= 33 && s.play >= 0.4) return { ...at, why: 'age' };
    }
    return null;
  }
  // 日本からメジャーへ移ったときの、その選手の変わり方を1回だけ決める（過去の選手の散らばりの中から）。fit：平均より落ちなかったら＋（出番もそのぶん増える）
  function convOf(mode, role, npb, rnd) {
    const a = gauss(rnd), b = gauss(rnd), T = mode === 'batter' ? TO_MLB.bat : role === '先発' ? TO_MLB.start : TO_MLB.relief;
    if (mode === 'batter') return { avg: clamp(T.avg[0] + T.avg[1] * a, 0.7, 1.02), hr: clamp(T.hr[0] + T.hr[1] * (T.link * a + Math.sqrt(1 - T.link * T.link) * b), 0.05, 1.2), bb: clamp(T.bb[0] + T.bb[1] * gauss(rnd), 0.4, 1.15), fit: clamp(a, -2, 2) * 0.7 };
    const last = npb.filter(x => x.ip > 0).slice(-3), ip = last.reduce((s, x) => s + x.ip, 0), era = ip ? last.reduce((s, x) => s + x.er, 0) * 9 / ip : 3;
    return { np: era, us: role === '先発' ? T.era[0] + T.era[1] * era + T.era[2] * a : era + T.era[0] + T.era[1] * a, so: clamp(T.so[0] + T.so[1] * b, 0.6, 1.3), ip: T.ip || 1, fit: -clamp(a, -2, 2) * 0.7 };
  }
  // 日本で打つ（投げる）はずだった1年の成績を、メジャーの成績に直す。162試合ぶん
  function toMlb(mode, role, r, c, rnd) {
    const L = 162 / 143, o = { ...r };
    if (mode === 'batter') {
      const pa = (r.ab + r.bb) * L; o.bb = pa * r.bb / (r.ab + r.bb) * c.bb; o.ab = pa - o.bb; o.h = o.ab * r.h / r.ab * c.avg; o.hr = Math.min(o.h * 0.5, pa * r.hr / (r.ab + r.bb) * c.hr);
      o.rbi = r.rbi * L * (0.25 + 0.75 * (o.h * 1.2 + o.hr * 2.8) / (L * (r.h * 1.2 + r.hr * 2.8))); o.sb = r.sb; const e = (o.h - o.hr) / Math.max(1, r.h - r.hr); o.d2 = r.d2 * e; o.d3 = r.d3 * e; o.r = r.r * L * (0.25 + 0.75 * o.h / Math.max(1, L * r.h)); o.so = r.so * L; return o;
    }
    const start = role === '先発', era = clamp(c.us + (r.er * 9 / r.ip - c.np) * 0.6, 1.1, 8); // その年の好不調と年齢の分は、日本での動きの6割
    o.ip = r.ip * (start ? c.ip : 1); o.er = era * o.ip / 9; o.so = r.so / r.ip * o.ip * c.so; o.bb = r.bb * o.ip / r.ip; o.hr = r.hr * o.ip / r.ip; o.h = Math.max(0, r.h * o.ip / r.ip * clamp(1 + (era - r.er * 9 / r.ip) * 0.1, 0.7, 1.6));
    if (start) { o.g = 31; const dec = 18 + rnd() * 5, win = clamp(0.5 + (4.1 - era) * 0.12 + gauss(rnd) * 0.07, 0.15, 0.85); o.w = dec * win; o.l = dec - o.w; }
    else { o.g = r.g * L; const f = clamp(1 - (era - 2.5) * 0.12, 0.35, 1); o.sv = r.sv * L * f; o.hld = r.hld * L * f; }
    return o;
  }
  // メジャーのタイトル。その年の成績が線に届いたら
  function usTitles(mode, role, x, n) {
    if (x.play < 0.7) return [];
    const era = eraOf(x), t = [], add = (ok, s) => { if (ok) t.push(s); };
    if (mode === 'batter') {
      const avg = x.h / Math.max(1, x.ab);
      add(x.hr >= 40 && avg >= 0.285 || x.hr >= 30 && avg >= 0.31 || x.hr >= 48, 'MVP'); add(avg >= 0.318, '首位打者'); add(x.hr >= 42, '本塁打王'); add(x.rbi >= 115, '打点王'); add(x.sb >= 45, '盗塁王');
      add(n === 1 && (avg >= 0.3 || x.hr >= 27 && avg >= 0.24), '新人王');
    } else if (role === '先発') {
      add(era <= 2.45 && x.ip >= 150, 'サイ・ヤング賞'); add(x.w >= 16, '最多勝'); add(era <= 2.3 && x.ip >= 150, '最優秀防御率'); add(x.so >= 215, '最多奪三振'); add(n === 1 && era <= 2.9 && x.ip >= 130, '新人王');
    } else { add(x.sv >= 40, '最多セーブ'); add(n === 1 && era <= 1.7 && x.g >= 50, '新人王'); }
    return t;
  }
  function nextPay(pay, worth, age, ikusei) {
    const nx = worth > pay ? Math.min(pay + (worth - pay) * 0.38, pay * 3 + 500) : Math.max(worth, pay * (pay >= 10000 ? 0.65 : age < 23 ? 0.95 : 0.8));
    return roundPay(Math.max(ikusei ? 240 : 440, nx));
  }
  // ---------- 国内FA ----------
  // 一軍で働いた年（6割以上の出番）が、高校と独立リーグからは8年、大学と社会人からは7年になったオフに、権利を取る。使ったあとは、一軍で4年働くと取り直す
  // 手を挙げる球団の数は、直近2年の強さと年齢で決まる。会見で名前を挙げた球団と、ドラフトで競合した球団は、手を挙げやすい
  const FA = { years: { univ: 7, indie: 7 }, base: 8, again: 4, times: 2, maxAge: 36, clubs: 5, max: 100000, rounds: 3 };
  const FA_TYPE = { long: { y: 2, k: 0.94 }, high: { y: 0, k: 1.1 }, core: { y: 1, k: 1 } }; // 長い契約の球団・年俸の高い球団・中心選手として迎えたい球団
  const faStep = pay => (pay >= 30000 ? 2000 : pay >= 10000 ? 1000 : pay >= 5000 ? 500 : 200), faRound = (pay, up) => { const q = faStep(pay); return Math.max(1000, (up ? Math.ceil : Math.round)(pay / q) * q); };
  // seasons の after 年目より後で、FA の権利を取る年を探す。got：権利を取った年（画面の印）。手を挙げる球団がなければ、話は来ない
  function faOf(x0, seasons, done) {
    const { rnd, player, stage } = x0, used = done.used || [], last = used.length ? used[used.length - 1] : null; if (used.length >= FA.times) return null;
    const need = last ? FA.again : FA.years[stage] || FA.base; let n = 0;
    for (let i = last ? last.i + 1 : 0; i < seasons.length; i++) {
      const s = seasons[i]; if (s.us) return null;
      if (s.play >= 0.6) n++;
      if (n < need || (last && i < last.i + (last.years || 0)) || s.play < 0.6) continue;
      const nx = seasons[i + 1], z = (s.z + seasons[i - 1].z) / 2, base = { i, age: s.age, year: i + 1, n, again: !!last };
      if (!nx || nx.us || s.age > FA.maxAge) return { ...base, clubs: [] };
      const now = s.club || player.club, ban = player.ban || [], love = [].concat(player.love || []).filter(t => t !== now && !ban.includes(t))[0] || null, ex = (player.suitors || []).filter(t => t !== now && t !== love && t !== player.club && !ban.includes(t)), old = Math.max(0, s.age - 30);
      const m = Math.round(clamp(1.1 + z * 1.5 - old * 0.25 + gauss(rnd) * 0.8, z > 0.2 && love ? 1 : 0, FA.clubs)); if (!m) return { ...base, clubs: [] };
      // 値段：この3年の働きに見合う年俸と、いまの年俸のあいだ。31歳からは少しずつ下がる
      const w3 = [s, seasons[i - 1], seasons[i - 2] || s].map(x => x.worth || x.salary), worth = clamp(((w3[0] * 3 + w3[1] * 2 + w3[2]) / 6 * 0.55 + s.salary * 0.45) * Math.max(0.5, 1 - old * 0.07), 1500, FA.max * 0.8);
      const pool = TEAMS.map(t => t.name || t).filter(t => t !== now && t !== love && !ex.includes(t) && !ban.includes(t)), names = (love ? [love] : []).concat(ex.filter(() => rnd() < 0.55)); while (names.length < m && pool.length) names.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
      const yb = clamp(Math.round((38 - s.age) / 3 + gauss(rnd) * 0.4), 1, 4), club = (team, own) => {
        const heat = own ? 3 : team === love ? 3 : 1 + Math.floor(rnd() * 3), type = own ? 'core' : pick(Object.keys(FA_TYPE), rnd), T = FA_TYPE[type], L = Math.min(FA.max, worth * T.k * (own ? 0.98 + rnd() * 0.3 : [0, 0.98, 1.1, 1.24][heat] + rnd() * 0.24)), y = clamp(yb + T.y - 1, 1, 6);
        return { team, own: own ? 1 : 0, love: team === love ? 1 : 0, ex: ex.includes(team) ? 1 : 0, home: !own && team === player.club ? 1 : 0, heat, type, L: Math.round(L), yb: y, ymax: Math.min(7, y + (type === 'long' ? 2 : 1)), pay: faRound(L * (0.72 + rnd() * 0.12)), years: y, n: 0, bias: Math.round(gauss(rnd) * 45) / 1000, st: '' }; };
      return { ...base, worth: Math.round(worth), clubs: names.slice(0, m).map(t => club(t)).concat(club(now, true)) };
    }
    return null;
  }
  // 希望（年俸・年数）が、球団の出せる上限に対してどのくらいか。1までなら通る
  const faRate = (c, pay, years) => pay / c.L + Math.max(0, years - c.yb) * 0.045 + Math.max(0, years - c.ymax) * 0.12 - Math.max(0, c.yb - years) * 0.02;
  const fa = {
    FA, step: faStep,
    // 番記者の見立て。球団ごとに少しだけ外れる
    guess: (c, pay, years) => { const r = faRate(c, pay, years) + c.bias; return r <= 0.96 ? 'easy' : r <= 1.1 ? 'half' : 'hard'; },
    open: c => c.st !== 'ok' && c.st !== 'out' && c.n < FA.rounds,
    // 希望を伝える。通る（ok）／歩み寄る（mid）／動かない（hard。熱意が下がる）／話が終わる（out）
    ask(c0, pay, years, rnd = Math.random) {
      const c = { ...c0, n: c0.n + 1 }, r = faRate(c, pay, years) + gauss(rnd) * 0.025, was = c.pay;
      if (r <= 1) return Object.assign(c, { pay, years, st: 'ok' });
      if (r <= 1.2) { c.pay = Math.max(was, Math.min(pay, faRound(was + (Math.min(pay, c.L) - was) * (0.5 + rnd() * 0.3)))); if (years > c.years && c.years < c.ymax) c.years++; else if (years < c.years) c.years = years; return Object.assign(c, { st: c.pay > was || c.years !== c0.years ? 'mid' : 'keep' }); }
      c.heat--; return Object.assign(c, { st: c.heat <= 0 && !c.own ? 'out' : 'hard' });
    },
    // ほかの球団の条件を伝える（1球団に1回だけ）。上限が少し上がり、届くところまで合わせてくる
    tell(c0, rival) { const c = { ...c0, n: c0.n + 1, told: 1, L: Math.round(c0.L * 1.07) }, to = Math.min(rival.pay, faRound(c.L * 0.97)); if (to > c.pay) return Object.assign(c, { pay: to, st: to >= rival.pay ? 'match' : 'mid' }); return Object.assign(c, { st: 'keep' }); },
    // 一気に進めるとき：会見で名前を挙げた球団があればそこへ。なければ、いちばん高い球団か、残留
    auto(f, rnd = Math.random) { const L = f.clubs.slice().sort((a, b) => b.love - a.love || b.pay * b.years - a.pay * a.years), own = f.clubs.find(c => c.own), c = L[0].love || rnd() < 0.55 ? L[0] : own; return { team: c.team, own: c.own, pay: Math.max(c.pay, faRound(c.L * 0.9)), years: c.years, love: c.love, ex: c.ex, n: f.clubs.length - 1 }; }
  };
  // FA で決めた契約（used）を、年俸と球団に反映する。契約の年は年俸が変わらず、そのあとは毎年の成績で決まる
  function settle(seasons0, used) {
    const seasons = seasons0.map(x => ({ ...x })), usAt = seasons.findIndex(x => x.us), end = usAt < 0 ? seasons.length : usAt;
    used.filter(d => d.pay).forEach(d => {
      for (let j = d.i + 1; j < seasons.length; j++) if (!seasons[j].us) seasons[j].club = d.team;
      for (let j = d.i + 1; j < end; j++) { const p = seasons[j - 1]; seasons[j].salary = j <= d.i + d.years ? d.pay : p.worth === undefined ? seasons[j].salary : nextPay(p.salary, p.worth, p.age, false); }
      if (seasons[d.i + 1]) seasons[d.i + 1].fa = { team: d.team, own: d.own, pay: d.pay, years: d.years };
    });
    return seasons;
  }
  // FA の返事。deal：{ team, own, pay, years }。null なら宣言せずに残る
  function answerFa(career, player, data, deal, rnd = Math.random) {
    const f = career.fa; if (!f) return career;
    const x0 = careerBase(player, data, rnd, career.way || 'two'), used = (career.used || []).concat({ i: f.i, ...(deal || {}) }), seasons = settle(career.seasons, used);
    return sumUp(x0, { ...career, used, seasons, ...faSkip(x0, seasons, { used, got: (career.got || []).concat(f.i) }) });
  }
  // 手を挙げる球団がなかった年は、権利を取った印だけ付ける
  const faSkip = (x0, seasons, c) => { const f = faOf(x0, seasons, c); return f && !f.clubs.length ? { fa: null, got: (c.got || []).concat(f.i) } : { fa: f, got: c.got || [] }; };
  // 日本での年を、引退か戦力外まで足していく。st.maxAge を過ぎても、一軍の力があるうちは続く（どこで引退するかは、answerLast で選ぶ）
  function japanYears(x0, st, seasons, age, pay, ikusei) {
    let bench = 0, sub = 0;
    for (; age <= LAST.old; age++) {
      const y = yearOf(x0, st, age, pay), { x, pro } = y; seasons.push(x); if (y.won.length) x.titles = y.won;
      if (age === x0.entryAge) st.first = { titles: y.won, metrics: metricsOf(x0.sides ? 'two' : x0.mode, x0.sides ? x0.sides.pitcher.role : x0.role, x), summary: x.play ? x.line : '一軍出場なし', none: !x.play };
      // 次の年の年俸：その年の働き（出番を含む）に近づく。上がるのは一度に3倍あまりまで、下がるのは2割（1億円以上は3割5分）まで
      const worth = Math.min(100000, (y.worth === undefined ? parseSalaryManYen(y.salary) * x.play : y.worth) * x0.mult);
      if (x.play >= 0.15) ikusei = false;
      x.worth = Math.round(worth); pay = nextPay(pay, worth, age, ikusei);
      // 戦力外：3年続けて一軍の力に届かなければ24歳から。30歳を過ぎると、2年続けて控えでも
      bench = pro.play < 0.25 ? bench + 1 : 0;
      sub = pro.play < 0.5 ? sub + 1 : 0;
      if ((bench >= 3 && age >= 24) || (sub >= 2 && age >= 31)) return;
      if (age >= st.maxAge && pro.play < LAST.play) return; // 体が動かなくなる年齢で、一軍の力も残っていなければ引退
    }
  }
  const LUCK = { batter: 3.4, pitcher: 4.9 }; // プロで伸び悩むぶん（投手のほうが大きい）
  function simulateCareer(player, data, rnd = Math.random) {
    const x0 = careerBase(player, data, rnd), stay = player.finalParts.find(p => p.key === (x0.mode === 'batter' ? 'def' : 'sta')), seasons = [];
    const maxAge = Math.min(43, Math.round(36.5 + Math.max(0, (stay.val - 66) * 0.12) + gauss(rnd) * 1.6)), base = player.past ? gauss(rnd) * 1.2 + LUCK[x0.mode] : gauss(rnd) * 2.2; // アメリカから帰った選手は、伸びるか伸び悩むかが、もう出ている
    const st = { maxAge, base, luck: base - LUCK[x0.mode] }; // プロで伸びる選手も、伸び悩む選手もいる（4年かけて出る）
    japanYears(x0, st, seasons, x0.entryAge, rookiePay(player), !!(player.draftResult && player.draftResult.finalRound === 7));
    st.first.salary = yen(seasons[0].salary); st.first.next = seasons[1] ? yen(seasons[1].salary) : '';
    return sumUp(x0, { seasons, first: st.first, ...(player.past ? { past: player.past.seasons, bonus: player.past.bonus } : {}), st: { maxAge: st.maxAge, base, luck: st.luck }, major: player.past ? player.past.major : null, ...(x0.sides ? { way: 'two', turned: null, fork: forkOf(seasons) } : {}), offer: offerOf(x0, seasons), used: [], ...faSkip(x0, seasons, {}) });
  }
  // 二刀流の分かれ道への返事。way：'two'（続ける）／'pitcher'・'batter'（その年のあとは、片方だけ）
  function answerFork(career, player, data, way, rnd = Math.random) {
    const f = career.fork; if (!f) return career;
    if (way === 'two') return { ...career, fork: forkOf(career.seasons, f.i + (f.why === 'age' ? 99 : 3)) };
    const x0 = careerBase(player, data, rnd, way), used = career.used || [], next = career.seasons[f.i + 1]; let seasons = career.seasons.slice(0, f.i + 1);
    japanYears(x0, career.st, seasons, f.age + 1, next.salary, false); if (used.some(d => d.pay)) seasons = settle(seasons, used);
    return sumUp(x0, { ...career, seasons, way, turned: { age: f.age, way, i: f.i }, fork: null, ...(career.used ? faSkip(x0, seasons, { used, got: (career.got || []).filter(i => i <= f.i) }) : {}), offer: offerOf(x0, seasons, Math.max(f.i - 1, career.declined === undefined ? -1 : career.declined)) });
  }
  // メジャーの話への返事。deal：契約する条件（career.offer.deals のどれか）。null なら日本に残る（ポスティングを断ったら、海外FAのときにもう一度だけ話が来ることがある）
  function answerMajor(career, player, data, deal, rnd = Math.random) {
    const o = career.offer, now = career.way || 'two', way = deal && deal.way ? deal.way : now, x0 = careerBase(player, data, rnd, way); if (!o) return career;
    if (!deal) return { ...career, declined: o.i, offer: o.kind === 'posting' ? offerOf(x0, career.seasons, o.i) : null };
    const seasons = career.seasons.slice(0, o.i + 1), st = career.st, jp = m => seasons.filter(x => !x.way || (m === 'pitcher' ? x.ip > 0 : x.ab > 0)), conv = x0.sides ? { pitcher: convOf('pitcher', x0.sides.pitcher.role, jp('pitcher'), rnd), batter: convOf('batter', '野手', jp('batter'), rnd) } : convOf(x0.mode, x0.role, jp(x0.mode), rnd), fit = conv.fit, relief = x0.mode === 'pitcher' && x0.role !== '先発', m = { age: o.age + 1, kind: o.kind, n: o.n, deal, team: deal.team, teams: [deal.team], ws: 0, back: 0 };
    let left = deal.years, pay = deal.pay, sign = { years: deal.years, pay: deal.pay }, team = deal.team, bench = 0, age = m.age, home = false;
    for (let n = 1; age <= LAST.old; age++, n++) {
      const y = yearOf(x0, st, age, pay, { conv, fit, n, floor: deal.key === 'play' && n <= 2 ? 0.8 : 0 }), x = y.x; Object.assign(x, { us: n, team, sign, ws: x.play >= 0.3 && rnd() < MAJOR.ws }); if (x.ws) m.ws++;
      sign = null; seasons.push(x); left--; bench = y.share < 0.3 ? bench + 1 : 0;
      if (age >= st.maxAge && y.share < LAST.play) break;
      if (left > 0) continue;
      // 契約が切れたとき：出番があれば新しい契約（3回に1回は別の球団）。なければ日本に戻る
      if (y.share < 0.5 || age >= 39) { home = true; age++; break; }
      left = age >= 34 ? 1 : 2 + Math.floor(rnd() * 3); pay = round1000((y.usPay ? twoWorth(x0, { zp: y.usPay.p, zb: y.usPay.b }).two : usWorth(y.pro.z + fit * 0.6, relief)) * (0.9 + rnd() * 0.2)); sign = { years: left, pay }; // sign：新しい契約を結んだ年だけ入る
      if (rnd() < 0.33) { team = pick(MLB30.filter(q => q !== team), rnd); m.teams.push(team); }
    }
    // 日本に戻る：古巣で、一軍の力がなくなるまで
    if (home) {
      const z = seasons[seasons.length - 1].z, k = seasons.length;
      if (z > -0.3) { japanYears(x0, st, seasons, age, roundPay(clamp(9000 * Math.exp(z * 0.8), 3000, 60000)), false); if (seasons[k]) { m.back = age; seasons[k].back = 1; } }
    }
    return sumUp(x0, { ...(career.past ? { past: career.past, bonus: career.bonus } : {}), ...(x0.two ? { way, turned: career.turned || (way !== now ? { age: o.age, way, us: true, i: o.i } : null), fork: null } : {}), seasons: settle(seasons, (career.used || []).map(d => ({ ...d, years: Math.min(d.years || 0, o.i - d.i) }))), used: career.used || [], got: (career.got || []).filter(i => i <= o.i), fa: null, first: career.first, st, major: m, offer: null });
  }
  // 通算・タイトル・大記録を数え直す
  function sumUp(x0, c) {
    const { player } = x0, mode = x0.two ? 'two' : x0.mode, role = x0.two && player.pitch ? player.pitch : x0.role, { seasons, major } = c, all = (c.past || []).concat(seasons), KEYS = ['h', 'hr', 'rbi', 'sb', 'ab', 'bb', 'w', 'l', 'sv', 'hld', 'so', 'ip', 'er', 'g', 'd2', 'd3', 'run', 'ks', 'ph', 'pbb', 'phr'].concat(x0.two ? ['gp', 'gb'] : []), sum = a => { const t = {}; KEYS.forEach(k => { t[k] = a.reduce((s, x) => s + (x[k] || 0), 0); }); return t; };
    const tot = sum(all), titleCounts = {}, contractMan = (c.bonus || 0) + (c.direct ? 0 : contractOf(player)); let titles = 0, best = null;
    all.forEach(x => { x.won.forEach(k => { titleCounts[k] = (titleCounts[k] || 0) + 1; titles++; }); if (x.play >= 0.6 && (!best || x.sc > best.sc)) best = x; });
    if (major) { const us = all.filter(x => x.us && (x.g || !c.direct && !c.past)); Object.assign(major, { years: us.length, tot: sum(us), line: x0.two && !x0.sides ? lineTotal(x0.mode, x0.role, sum(us)) : lineTotal(mode, role, sum(us)), titles: us.reduce((a, x) => a.concat(x.won), []), payMan: us.reduce((s, x) => s + x.salary, 0) }); }
    const rec = feats(mode, { ...c, seasons: all }), recs = rec.marks.map(x => x.text), legs = rec.marks.filter(x => x.legend).map(x => x.text);
    return { ...c, last: c.ended || !c.st ? null : lastOf(seasons, c.st, c.used), entryAge: x0.entryAge, retireAge: seasons[seasons.length - 1].age, yearsCount: all.length, totalManYen: contractMan + all.reduce((s, x) => s + x.salary, 0), contractMan, tot, titles, titleCounts,
      best: best ? { score: best.sc, age: best.age, us: !!best.us, summary: `${best.age}歳${best.us ? '・メジャー' : ''}（${best.line}）` } : { age: x0.entryAge, summary: '' }, records: recs, legends: legs, isRecord: rec.any, isLegend: rec.japan.length > 0 || legs.length > 0 || (recs.length > 0 && titles >= 8), boundOk: boundWon(player) };
  }
  const penOf = (role, x) => (role === '抑え' ? `${x.sv}セーブ` : role === '中継ぎ' ? `${x.hld}ホールド` : `${x.w}勝`); // 二刀流の短い書き方：先発は勝ち星、救援はセーブ・ホールド
  const lineTotal = (mode, role, t) => (mode === 'two' ? `${penOf(role, t)}・${t.hr}本塁打` : mode === 'batter' ? `${t.h.toLocaleString()}安打・${t.hr}本塁打` : `${t.w}勝${t.l}敗${role === '抑え' ? `・${t.sv}セーブ` : role === '中継ぎ' ? `・${t.hld}ホールド` : `・${t.so.toLocaleString()}奪三振`}`);
  const eraOf = x => (x.ip ? x.er * 9 / x.ip : 0);
  function lineOf(mode, role, x) {
    if (mode === 'two') return [x.gp ? `${x.w}勝${x.l}敗${role === '先発' ? '' : ' ' + penOf(role, x)} 防御率${eraOf(x).toFixed(2)}` : '', x.gb ? `打率${f3(x.h / Math.max(1, x.ab))} ${x.hr}本 ${x.rbi}打点` : ''].filter(Boolean).join('／');
    if (mode === 'batter') return `${x.g}試合 打率${f3(x.h / Math.max(1, x.ab))} ${x.hr}本 ${x.rbi}打点`;
    return `${x.g}試合 防御率${eraOf(x).toFixed(2)} ${x.w}勝${x.l}敗${role === '抑え' ? ` ${x.sv}セーブ` : role === '中継ぎ' ? ` ${x.hld}ホールド` : ''}`;
  }
  function metricsOf(mode, role, x) {
    const era = eraOf(x), full = x.play >= 0.8;
    if (mode === 'two') return [{ label: '勝敗', value: `${x.w}勝${x.l}敗`, hi: x.w >= 10 }, { label: '防御率', value: x.ip ? era.toFixed(2) : '—', hi: full && era <= 2.2 }, { label: '奪三振', value: x.so, hi: x.so >= 130 }, { label: '打率', value: x.ab ? f3(x.h / x.ab) : '—', hi: full && x.h / x.ab >= 0.3 }, { label: '安打', value: x.h, hi: x.h >= 120 }, { label: '本塁打', value: `${x.hr}本`, hi: x.hr >= 10 }];
    return mode === 'batter' ? [
      { label: '試合', value: x.g, hi: x.g >= 130 }, { label: '打率', value: x.ab ? f3(x.h / x.ab) : '—', hi: full && x.h / x.ab >= 0.3 }, { label: '安打', value: x.h, hi: x.h >= 150 },
      { label: '本塁打', value: `${x.hr}本`, hi: x.hr >= 20 }, { label: '打点', value: x.rbi, hi: x.rbi >= 80 }, { label: '盗塁', value: x.sb, hi: x.sb >= 25 }
    ] : [
      { label: '登板', value: x.g, hi: false }, { label: '防御率', value: x.ip ? era.toFixed(2) : '—', hi: full && era <= 2.2 }, { label: '勝敗', value: `${x.w}勝${x.l}敗`, hi: x.w >= 10 },
      role === '抑え' ? { label: 'セーブ', value: x.sv, hi: x.sv >= 25 } : { label: 'ホールド', value: x.hld, hi: x.hld >= 25 }, { label: '投球回', value: `${Math.round(x.ip)}回`, hi: x.ip >= 143 }, { label: '奪三振', value: x.so, hi: x.so >= 130 }
    ];
  }

  // 能力値のランクと色（ゲーム本編と同じ：90以上は銀・80以上はピンク・70以上は赤…）
  function letterRank(v) {
    const r = v >= 90 ? ['S', '#c9d1da', '#1f2937'] : v >= 80 ? ['A', '#ec4899', '#fff'] : v >= 70 ? ['B', '#ef4444', '#fff'] : v >= 60 ? ['C', '#f97316', '#fff']
      : v >= 50 ? ['D', '#eab308', '#1c1917'] : v >= 40 ? ['E', '#22c55e', '#1c1917'] : ['F', '#3b82f6', '#fff'];
    return { rank: r[0], hex: r[1], ink: r[2] };
  }
  // 進学・再挑戦で、選んだ能力だけを新しく引いた値に入れ替える
  function swapParts(prev, rolled, idx) { return prev.map((p, i) => (idx.includes(i) ? rolled[i] : p)); }

  // ---------- 架空の名前のチェック ----------
  // 実在の選手の名前（空白・中黒を外して比べる）と同じなら使わない
  const normName = s => String(s || '').replace(/[\s　・･]/g, '');

  // js/scout-usa.js（直接メジャーに挑む道）で使う部品
  const part = { clamp, pick, gauss, careerBase, agedOf, yearOf, sumUp, convOf, usWorth, twoWorth, dealsOf, round1000, MLB30, LUCK, lineTotal };
  const api = {
    part,
    TUNE, RARITY, RARITY_CUTS, FOCUS_WEAPONS, STAGE_META, TRENDS, TEAMS, MARKS, JAPAN, ROUND_BY_COUNT,
    ROLL, RUSH, GROW, ROOKIE_PAY, WEIGHTS, focusInfo, rarityOf, yen, parseSalaryManYen, seeded, rollStageParts, proCompare, proTable, draftStats, teamTastes, computeInquiry,
    forecastOf, trendSay, decideDraft, pressTeams, boundMult, boundMissed, roundLabel, scoutQuote, contractOf, rookiePay, simulateCareer, feats, answerMajor, answerLast, LAST, answerFa, fa, answerFork, TWO, otherSide, findTwo, rollSecond, nego, isDD, MAJOR, TO_MLB, letterRank, swapParts, normName
  };
  root.ScoutCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
