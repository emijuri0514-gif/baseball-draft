// ドラフト候補ガチャ（draft-candidate.html）の中身：進路ごとの能力の抽選・市場トレンド・調査書・ドラフト・引退までの通算成績。
// 画面（js/scout-app.js）と、確かめ用の node のプログラム（vm で js/gacha-core.js → このファイルの順に読む）の両方から使う。画面（DOM）は触らない。
// ・作る選手は架空（名前は入力か、js/gacha-names.js の架空の名前）。能力は data/gacha-players.json の選手から受け継ぐ（能力値ガチャと同じ）
// ・1季の成績は能力値ガチャと同じ js/gacha-core.js の式を使う。gacha-core.js の値（レア度の区切りなど）は変えない
// ・乱数は rnd（既定は Math.random）で受け取る。確かめ用のプログラムは固定の乱数を渡す
(function (root) {
  'use strict';
  const GC = root.GachaCore; // 先に js/gacha-core.js を読み込んでおく（node の確かめ用プログラムも同じ）

  // ---------- 調整する値（確かめ用のプログラムの1万回の集計で決めた） ----------
  const TUNE = {
    // 調査書：各球団の興味＝能力の強さ（0〜100）＋トレンド×係数＋進路＋球団の好み＋球団ごとのばらつき
    trendScale: 0.55,
    // 進路ごとの届きやすさ。ここ10年のドラフト（Wikipedia の各年の記事）の出身の割合に、指名される選手の出身が近くなるように決めた
    // （高卒は強くなりにくいぶん届きやすく、社会人・独立Lは強くなりやすいぶん届きにくい）
    stageMod: { hs: 12, univ: -10, indie: -30, dokuritsu: -38 },
    prefCareer: 6, loveKey: 6, teamSd: 11,
    arrive: 64, hot: 94,
    // ドラフト：上位マーク（🧧）の球団が1位入札する割合
    bidRate: 0.8,
    // 通算：レギュラーとして出られるかの線（能力の強さ）。下の線で出場0.15、上の線で毎日
    playLo: 52, playHi: 80,
    // 救援：セーブ・ホールドの場面を任されるか（能力の強さ）。下の線で0、上の線で全部
    relLo: 69, relHi: 99,
    // 年齢ごとの能力の上がり下がり（全盛期の上乗せ）
    peakAdd: 3.0,
    // 社会人・独立Lから入った選手は、実戦の経験のぶんだけ上乗せ（入団が遅いぶん、短い現役で勝負する）
    expAdd: { batter: { indie: 1.5, dokuritsu: 1.5 }, pitcher: { indie: 0.8, dokuritsu: 0.8 } },
    // 縛りが成功したときのごほうび
    bound: { top3: { bonusMan: 3000, salaryMult: 1.2 }, shihaika: { bonusMan: 0, salaryMult: 1.06 } },
    // 縛りで入団を断ると、独立Lで1年待ち、能力は入れ替えずに翌年のドラフトへ。「扱いにくい」と見られて興味も下がる
    boundMissPenalty: 8,
    // 独立Lで指名漏れしたとき、育成の最後の枠でプロ入りできるのは調査書がこの数以上のとき（足りなければ現役を終える）
    lastStandLetters: 2
  };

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
  const RARITY_CUTS = { batter: [0, 67.2, 69.8, 72.4, 75.8], pitcher: [0, 72.0, 74.1, 76.2, 78.8] };
  function rarityOf(mode, score) {
    const cuts = RARITY_CUTS[mode]; let i = 0;
    for (let k = cuts.length - 1; k >= 0; k--) if (score >= cuts[k]) { i = k; break; }
    const r = RARITY[i];
    return { code: r[0], label: r[1], tier: r[2], level: i };
  }
  function yen(man) { man = Math.round(man / 100) * 100; return man >= 10000 ? `${Math.floor(man / 10000)}億${man % 10000 ? (man % 10000).toLocaleString() + '万' : ''}円` : `${man.toLocaleString()}万円`; }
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

  const CAREER_PROFILES = {
    hs:        { key: 'hs',        short: '高卒',   label: '高卒ロマン型',     desc: '未完成な能力も混ざるが、S/A級の怪物才能に大化けしやすい一発逆転枠' },
    univ:      { key: 'univ',      short: '大卒',   label: '大卒即戦力型',     desc: '大外れが少なく、全体的に手堅くまとまりやすい即戦力バランス枠' },
    indie:     { key: 'indie',     short: '社会人', label: '社会人一芸型',     desc: 'アピール武器ともう1箇所が跳ねやすい反面、弱点も1つ出やすい個性派枠' },
    dokuritsu: { key: 'dokuritsu', short: '独立L',  label: '独立リーグ逆襲型', desc: '指名漏れの悔しさをバネに一芸が覚醒しやすい背水の陣ルート' },
    standard:  { key: 'standard',  short: '標準',   label: '標準（均等抽選）', desc: '全選手から同じ確率で抽選' }
  };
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
      maxSwaps: 2,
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
      maxSwaps: 1,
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
      maxSwaps: 1,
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
        if (ctx.mode === 'pitcher') return { delta: 10.5, tone: 'good', badge: '🔥 投手不足で強い追い風！（調査書UP）' };
        return { delta: -3.5, tone: 'bad', badge: '💦 投手優先市場で野手はやや逆風' };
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
          return { delta: 11.5, tone: 'good', badge: '🔥 長距離砲ブーム直撃！（調査書大幅UP）' };
        }
        if (ctx.mode === 'batter') return { delta: 2.0, tone: 'neutral', badge: '📋 野手注目年（パワーを伸ばせば大チャンス）' };
        return { delta: -2.0, tone: 'neutral', badge: '📋 打者優先ムード（投手は標準相場）' };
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
        if (isCenterLine || hasRunDef) return { delta: 11.0, tone: 'good', badge: '🔥 センターライン＆俊足堅守に追い風！' };
        return { delta: 0, tone: 'neutral', badge: '📋 あなたのポジションは標準相場' };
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
          if (fast) return { delta: 12.0, tone: 'good', badge: '🔥 剛速球・奪三振トレンド直撃！！' };
          return { delta: 3.5, tone: 'good', badge: '✨ 投手注目年（球速・球威があればさらにUP）' };
        }
        return { delta: -1.5, tone: 'neutral', badge: '📋 剛腕投手注目年（野手は標準相場）' };
      }
    },
    {
      key: 'hs_bumper_crop',
      tag: '高校生10年に1度の豊作',
      headline: '『高校球界に怪物候補が乱立！高卒枠は大激戦、大学・社会人組に盲点需要』',
      summary: '高校生ライバルが多すぎて高卒時の調査書ハードルが上昇💦 逆に4年後の進学組や即戦力組は狙い目に！',
      detail: '甲子園スターがひしめく大豊作年のため、高卒で並の能力だと他校の陰に埋もれやすい厳しい市場。高卒で特A武器がない場合は、大学へ進学して4年後の市場変化を待つのが賢明な戦略となる。',
      evalFit(ctx) {
        if (ctx.stageKey === 'hs') return { delta: -6.5, tone: 'bad', badge: '💦 高校生ライバル過多で査定厳格化（進学も有力）' };
        return { delta: 8.5, tone: 'good', badge: '🔥 即戦力枠が手薄な穴場イヤー！（追い風）' };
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
        if (smart && adult) return { delta: 13.0, tone: 'good', badge: '🔥 即戦力×データ派トレンド完全合致！！' };
        if (smart || adult) return { delta: 8.0, tone: 'good', badge: '🔥 データ＆即戦力シフトが追い風！' };
        return { delta: -3.5, tone: 'bad', badge: '💦 高卒ロマン型にはやや厳しい即戦力市場' };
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
          return { delta: 10.5, tone: 'good', badge: '🔥 左利きプレミアム需要で強い追い風！' };
        }
        return { delta: -2.0, tone: 'neutral', badge: '📋 右投右打は実力勝負の標準相場' };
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
        if (hasA) return { delta: 13.5, tone: 'good', badge: '🔥 特A武器あり！一芸ロマン市場で大沸騰！！' };
        if (!ctx.parts) return { delta: 0, tone: 'neutral', badge: '📋 Aランク(80+)を1つでも引けば調査書急増！' };
        return { delta: -3.0, tone: 'bad', badge: '💦 突出したAランク武器がないと埋もれやすい年' };
      }
    }
  ];

  // ---------- 能力の抽選（進路×アピール武器。数値が高いほど出にくい） ----------
  function rollPartsWithBuild(mode, data, buildOpts = {}, rnd = Math.random) {
    const career = CAREER_PROFILES[buildOpts.career] ? buildOpts.career : 'standard';
    const focusKey = buildOpts.focusKey || 'any';
    const hasFocus = focusKey !== 'any';
    const pool = poolOf(mode, data);
    const cs = cats(mode);
    const otherKeys = cs.map(c => c.key).filter(k => k !== focusKey);
    let boomKey = null, weakKey = null;
    if ((career === 'indie' || career === 'dokuritsu') && otherKeys.length) {
      boomKey = pick(otherKeys, rnd);
      const rem = otherKeys.filter(k => k !== boomKey);
      if (rem.length) weakKey = pick(rem, rnd);
    }
    const decayBase = mode === 'batter' ? 70 : 73;
    const decayLin = mode === 'batter' ? 0.088 : 0.145;
    const decayQuad = mode === 'batter' ? 0.0044 : 0.0068;
    return cs.map(c => {
      const sorted = poolFor(pool, c.key).slice().sort((a, b) => a[c.key] - b[c.key]);
      const L = sorted.length;
      const isFocus = hasFocus && c.key === focusKey;
      const weights = sorted.map((p, idx) => {
        const val = p[c.key];
        const r = idx / Math.max(1, L - 1);
        let w = 1.0;
        if (career === 'hs') w *= (1.35 * Math.pow(1.0 - r, 1.15) + 0.22 + 0.95 * Math.pow(r, 2.6));
        else if (career === 'univ') { const d = (r - 0.50) / 0.27; w *= (0.16 + 2.15 * Math.exp(-0.5 * d * d)); }
        else if (career === 'indie' || career === 'dokuritsu') {
          if (c.key === boomKey) w *= (0.16 + 2.45 * Math.pow(r, 1.85));
          else if (c.key === weakKey) w *= (0.12 + 2.75 * Math.pow(1.0 - r, 2.0));
          else { const d = (r - 0.48) / 0.30; w *= (0.24 + 1.65 * Math.exp(-0.5 * d * d)); }
        }
        if (hasFocus) {
          if (isFocus) w *= (0.12 + 2.35 * Math.pow(r, 1.40));
          else { const comp = mode === 'batter' ? 0.42 : 0.52; w *= Math.max(0.20, 1.0 + comp * (0.45 - r)); }
        }
        const over = Math.max(0, val - decayBase);
        w *= Math.exp(-decayLin * over - decayQuad * over * over);
        if (p.ob) w *= 0.80;
        return w;
      });
      const pt = partFrom(c, pickWeighted(sorted, weights, rnd));
      if (isFocus) pt.isFocus = true;
      if (c.key === boomKey) pt.isBoom = true;
      return pt;
    });
  }
  // 指名漏れからの再挑戦は2回引いて、項目ごとに良い方（縛りで断ったときは付かない）
  function rollStageParts(mode, data, stageKey, focusKey, revengeBoost, rnd = Math.random) {
    const meta = STAGE_META[stageKey] || STAGE_META.hs;
    let parts = rollPartsWithBuild(mode, data, { career: stageKey, focusKey }, rnd);
    if (revengeBoost) {
      const alt = rollPartsWithBuild(mode, data, { career: stageKey, focusKey }, rnd);
      parts = parts.map((p, i) => (alt[i] && alt[i].val > p.val ? alt[i] : p));
    }
    parts.forEach(p => { p.originStage = stageKey; p.originLabel = meta.originTag; });
    return parts;
  }

  // ---------- 能力の強さ（0〜100）：項目ごとに、元の選手の中で何％の位置か。野手と投手を同じ物差しにする ----------
  const pctCache = new WeakMap();
  function pctTable(mode, data) {
    let t = pctCache.get(data);
    if (!t) { t = {}; pctCache.set(data, t); }
    if (!t[mode]) {
      t[mode] = {};
      cats(mode).forEach(c => { t[mode][c.key] = poolFor(poolOf(mode, data), c.key).map(p => p[c.key]).sort((a, b) => a - b); });
    }
    return t[mode];
  }
  function pctOf(sorted, v) {
    let lo = 0, hi = sorted.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < v) lo = m + 1; else hi = m; }
    let hi2 = lo; while (hi2 < sorted.length && sorted[hi2] === v) hi2++;
    return ((lo + hi2) / 2) / sorted.length;
  }
  function strengthOf(mode, data, parts) {
    const t = pctTable(mode, data);
    const ps = parts.map(p => pctOf(t[p.key], p.val)).sort((a, b) => b - a);
    const mean = ps.reduce((s, x) => s + x, 0) / ps.length;
    return 100 * (0.5 * mean + 0.3 * ps[0] + 0.2 * (ps[1] ?? ps[0]));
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
      const love = keys.slice().sort(() => r() - 0.5).slice(0, 2);
      return { ...t, prefCareer: pick(['hs', 'univ', 'indie'], r), loveKeys: love, noise: gauss(r) * TUNE.teamSd };
    });
  }

  // ---------- 調査書（何球団から届くか） ----------
  // ctx: { mode, data, parts, stageKey, focusKey, position, handedness, trend, seed, penalty }
  function computeInquiry(ctx) {
    const { mode, data, parts, stageKey, focusKey } = ctx;
    const strength = strengthOf(mode, data, parts);
    const trend = ctx.trend || TRENDS[0];
    const trendFit = trend.evalFit({ mode, parts, stageKey, focusKey, position: ctx.position || '', handedness: ctx.handedness || '' });
    const sorted = parts.slice().sort((a, b) => b.val - a.val);
    const maxPart = sorted[0], minPart = sorted[sorted.length - 1];
    const base = strength + (trendFit.delta || 0) * TUNE.trendScale + (TUNE.stageMod[stageKey] || 0) - (ctx.penalty || 0);
    const teams = teamTastes(mode, ctx.seed || 1).map(t => {
      let sc = base + t.noise;
      if (t.prefCareer === stageKey) sc += TUNE.prefCareer;
      if (t.loveKeys.includes(maxPart.key) || (focusKey && focusKey !== 'any' && t.loveKeys.includes(focusKey))) sc += TUNE.loveKey;
      return { ...t, interest: Math.round(sc * 10) / 10, arrived: sc >= TUNE.arrive, hot: sc >= TUNE.hot };
    });
    const sortedTeams = teams.slice().sort((a, b) => b.interest - a.interest);
    return {
      count: teams.filter(t => t.arrived).length, hotCount: teams.filter(t => t.hot).length,
      teams, sortedTeams, strength, avg: GC.scoreOf(parts), rar: rarityOf(mode, GC.scoreOf(parts)),
      maxPart, minPart, trend, trendFit
    };
  }

  // 調査書の数から、指名のおおよその見込み（画面の予想とドラフトの決め方は同じ表）
  // ※ 画面のドラフト会議は AIドラフトの12球団AIで行う（js/scout-draft-engine.js）。この表と decideDraft は、それを読み込めないときの代わり
  // 上位マーク（hot）の球団は TUNE.bidRate で1位入札。入札が無ければ、届いた球団の数で順位が決まる
  const ROUND_BY_COUNT = [
    // [最小の通数, [[順位, 割合], ...]]  1.5＝外れ1位、7＝育成、8＝指名漏れ
    [9, [[1.5, 0.5], [2, 0.5]]],
    [7, [[1.5, 0.15], [2, 0.45], [3, 0.4]]],
    [5, [[2, 0.15], [3, 0.4], [4, 0.45]]],
    [3, [[4, 0.35], [5, 0.35], [6, 0.3]]],
    [2, [[5, 0.25], [6, 0.45], [7, 0.3]]],
    [1, [[6, 0.3], [7, 0.55], [8, 0.15]]],
    [0, [[7, 0.4], [8, 0.6]]]
  ];
  function roundTable(count) { for (const [min, t] of ROUND_BY_COUNT) if (count >= min) return t; return ROUND_BY_COUNT[ROUND_BY_COUNT.length - 1][1]; }
  // 見込みの文は、AIドラフトの12球団AIで指名したときの通数ごとの出方（js/scout-draft-engine.js、1万回）に合わせた
  function forecastOf(inq) {
    if (inq.hotCount >= 3) return { key: 'kyogo', text: `ドラフト1位入札が濃厚（上位マーク ${inq.hotCount}球団）` };
    if (inq.hotCount >= 1) return { key: 'top', text: `ドラフト1位入札の可能性あり（上位マーク ${inq.hotCount}球団）` };
    const c = inq.count;
    if (c >= 9) return { key: 'upper', text: '1位〜3位の上位指名圏' };
    if (c >= 7) return { key: 'upper', text: '2位〜3位中心の上位指名圏' };
    if (c >= 5) return { key: 'middle', text: '2位〜4位の指名圏' };
    if (c >= 3) return { key: 'lower', text: '3位〜6位（育成もありうる）' };
    if (c >= 1) return { key: 'edge', text: '下位〜育成のボーダー' };
    return { key: 'none', text: '指名漏れの危機（調査書0通）' };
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
  // 縛り：上位3位縛りは4位以下（育成を含む）、支配下縛りは育成なら入団しない。宣言しても指名のされ方は変わらない
  function boundMissed(bound, finalRound) {
    return (bound === 'top3' && finalRound > 3) || (bound === 'shihaika' && finalRound >= 7);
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
  const RECORDS = {
    batter: [['h', 2000, '通算2000安打'], ['hr', 400, '通算400本塁打'], ['sb', 300, '通算300盗塁']],
    pitcher: [['w', 200, '通算200勝'], ['sv', 250, '通算250セーブ'], ['hld', 250, '通算250ホールド'], ['so', 2000, '通算2000奪三振']]
  };
  const LEGENDS = {
    batter: [['h', 2500, '通算2500安打'], ['hr', 500, '通算500本塁打']],
    pitcher: [['w', 250, '通算250勝'], ['sv', 350, '通算350セーブ'], ['hld', 350, '通算350ホールド'], ['so', 3000, '通算3000奪三振']]
  };
  function ageMod(age) {
    if (age <= 20) return -2.0 + (age - 18) * 0.9;
    if (age <= 24) return (age - 20) * 0.75;
    if (age <= 31) return TUNE.peakAdd + Math.sin((age - 25) / 6 * Math.PI) * 1.4;
    return TUNE.peakAdd - 0.7 - (age - 31) * 1.15;
  }
  // 契約金（万円）。順位で決まり、上位縛りが成功すると上乗せ
  function contractOf(player) {
    const dr = player.draftResult;
    const ok = dr && player.draftBound && player.draftBound !== 'any' && !boundMissed(player.draftBound, dr.finalRound);
    return (dr ? (dr.finalRound <= 1.5 ? 10000 : (dr.finalRound <= 3 ? 7000 : (dr.finalRound <= 6 ? 4000 : 300))) : 5000) + (ok ? TUNE.bound[player.draftBound].bonusMan : 0);
  }
  // 1年目の成績（143試合）。縛りのごほうびは年俸に入れてから返す
  function simulateFirstSeason(player, rnd = Math.random) {
    const sim = player.mode === 'batter' ? GC.simulateBatter(player.finalParts, rnd) : GC.simulatePitcher(player.finalParts, player.position, rnd);
    const dr = player.draftResult;
    if (dr && player.draftBound && player.draftBound !== 'any' && !boundMissed(player.draftBound, dr.finalRound)) {
      sim.salary = yen(Math.min(100000, Math.round(parseSalaryManYen(sim.salary) * TUNE.bound[player.draftBound].salaryMult)));
    }
    return sim;
  }
  // first：画面に出した1年目の成績（simulateFirstSeason の結果）。その成績・年俸・タイトルを、そのまま通算の1年目に入れる
  function simulateCareer(player, data, rnd = Math.random, first = null) {
    const meta = STAGE_META[player.career] || STAGE_META.hs;
    const entryAge = player.entryAge || meta.entryAge || 18; // 縛りで断った翌年に入ったときは player.entryAge
    const mode = player.mode;
    const dr = player.draftResult;
    const boundOk = dr && player.draftBound && player.draftBound !== 'any' && !boundMissed(player.draftBound, dr.finalRound);
    const bReward = boundOk ? TUNE.bound[player.draftBound] : { bonusMan: 0, salaryMult: 1 };
    const contractMan = contractOf(player);
    let totalManYen = contractMan;
    const seasons = []; // 年ごとに通算へ足した数字
    const tot = { h: 0, hr: 0, rbi: 0, sb: 0, ab: 0, bb: 0, w: 0, l: 0, sv: 0, hld: 0, so: 0, ip: 0, er: 0, g: 0 };
    let titles = 0; const titleCounts = {};
    let best = { score: -99, age: entryAge, summary: '' };
    const rate = r => (mode === 'batter' ? r.ops : (player.position === '先発' ? r.w : r.sv + r.hld) * 10 - r.era * 10);
    const line = (a, x) => `${a}歳（${mode === 'batter' ? `打率${(x.h / Math.max(1, x.ab)).toFixed(3).replace(/^0/, '')} ${x.hr}本 ${x.rbi}打点`
      : `防御率${(x.er * 9 / Math.max(1, x.ip)).toFixed(2)} ${player.position === '先発' ? `${x.w}勝${x.l}敗` : player.position === '抑え' ? `${x.sv}セーブ` : `${x.hld}ホールド`}`}）`;
    const role = player.position;
    const staKey = mode === 'batter' ? 'def' : 'sta';
    const staPart = player.finalParts.find(p => p.key === staKey);
    const longevity = staPart ? Math.max(0, (staPart.val - 68) * 0.12) : 0;
    const maxAge = Math.min(43, Math.round(37 + longevity + gauss(rnd) * 1.6));
    let benchYears = 0, age = entryAge, years = 0;
    for (; age <= maxAge; age++) {
      const mod = ageMod(age) + ((TUNE.expAdd[mode] || {})[player.career] || 0);
      const aged = player.finalParts.map(p => ({ ...p, val: Math.round(clamp(p.val + mod, 42, 93)), kmh: p.kmh ? Math.round(clamp(p.kmh + mod * 0.45, 138, 166)) : undefined }));
      const st = strengthOf(mode, data, aged);
      const play = clamp((st - TUNE.playLo) / (TUNE.playHi - TUNE.playLo), 0.15, 1);
      years++;
      if (play < 0.35) benchYears++; else benchYears = 0;
      const isFirst = first && years === 1;
      const sim = isFirst ? first : mode === 'batter' ? GC.simulateBatter(aged, rnd) : GC.simulatePitcher(aged, role, rnd);
      const r = sim.raw;
      if (isFirst) {
        const add = { salary: parseSalaryManYen(first.salary) };
        Object.keys(tot).forEach(k => { add[k] = r[k] || 0; tot[k] += add[k]; });
        totalManYen += add.salary; seasons.push({ age, ...add });
        first.titles.forEach(t => { const k = t.replace(/^\S+\s/, ''); titleCounts[k] = (titleCounts[k] || 0) + 1; titles++; });
        if (rate(r) > best.score) best = { score: rate(r), age, summary: line(age, add) };
        continue;
      }
      const before = { ...tot };
      const sal = Math.round(parseSalaryManYen(sim.salary) * play * bReward.salaryMult);
      const paid = Math.max(420, sal);
      totalManYen += paid;
      if (play >= 0.85) sim.titles.forEach(t => { const k = t.replace(/^\S+\s/, ''); titleCounts[k] = (titleCounts[k] || 0) + 1; titles++; });
      if (mode === 'batter') {
        tot.h += Math.round(r.h * play); tot.hr += Math.round(r.hr * play); tot.rbi += Math.round(r.rbi * play);
        tot.sb += Math.round(r.sb * play); tot.ab += Math.round(r.ab * play); tot.bb += Math.round(r.bb * play);
      } else {
        tot.g += Math.round(r.g * play); tot.w += Math.round(r.w * play); tot.l += Math.round(r.l * play);
        // 勝ちパターン（セーブ・ホールドの場面）を任されるのは、救援の中でも強い投手だけ
        const lev = role === '先発' ? 1 : clamp((st - TUNE.relLo) / (TUNE.relHi - TUNE.relLo), 0, 1);
        tot.sv += Math.round(r.sv * play * lev); tot.hld += Math.round(r.hld * play * lev); tot.so += Math.round(r.so * play);
        tot.ip += r.ip * play; tot.er += r.er * play;
      }
      const s1 = { age, salary: paid };
      Object.keys(tot).forEach(k => { s1[k] = tot[k] - before[k]; });
      seasons.push(s1);
      // いちばん良かった年：半分より多く出た年の中から、通算に足した数字で選ぶ
      const v = rate(mode === 'batter' ? r : { ...r, w: s1.w, sv: s1.sv, hld: s1.hld });
      if (play >= 0.6 && v > best.score) best = { score: v, age, summary: line(age, s1) };
      // 3年続けて出番がほとんど無ければ、26歳を過ぎたところで引退（戦力外）
      if (benchYears >= 3 && age >= 26) break;
    }
    const retireAge = Math.min(age, maxAge);
    const recs = RECORDS[mode].filter(([k, n]) => tot[k] >= n).map(x => x[2]);
    const legs = LEGENDS[mode].filter(([k, n]) => tot[k] >= n).map(x => x[2]);
    const isRecord = recs.length > 0, isLegend = legs.length > 0 || (isRecord && titles >= 8);
    return { entryAge, retireAge, yearsCount: years, totalManYen, contractMan, seasons, tot, titles, titleCounts, best, records: recs, legends: legs, isRecord, isLegend, boundOk };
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

  const api = {
    TUNE, RARITY, RARITY_CUTS, CAREER_PROFILES, FOCUS_WEAPONS, STAGE_META, TRENDS, TEAMS, RECORDS, LEGENDS, ROUND_BY_COUNT,
    rarityOf, yen, parseSalaryManYen, seeded, rollPartsWithBuild, rollStageParts, strengthOf, teamTastes, computeInquiry,
    forecastOf, decideDraft, boundMissed, roundLabel, scoutQuote, contractOf, simulateFirstSeason, simulateCareer, letterRank, swapParts, normName
  };
  root.ScoutCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
