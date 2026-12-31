// ドラフト候補ガチャ（draft-candidate.html）のドラフト会議を、AIドラフト本体（index.html）の12球団AIで行う。
// ・index.html を画面に出さない iframe に読み込み、その中の getAIPick（AIの指名）と選手データをそのまま使う。
//   読み込むときに GA4・エラーの送信・広告・Firebase の読み込みは外す（外せなかったときは使わない＝呼び出し側は今までの決め方に戻す）
// ・作った選手を現役の選手たちと同じ候補に入れ、12球団が1巡目の入札（重複は抽選・外れ1位）→ 2〜6巡（ウェーバー）→ 育成 の順に指名する
// ・作った選手は能力値どおりに、現役の選手と同じ物差しで比べる。調査書（js/scout-core.js の computeInquiry）を送っていない球団は、下の「大逆転」のときだけ指名する
(function (root) {
  'use strict';
  // 作った選手は、能力値どおりに現役の選手と比べる。AIドラフトは、現役の選手には一軍での実績のぶんも足して見ているので、
  // 実績のない作った選手には、同じくらいの能力の現役選手と同じくらいの巡で呼ばれるだけの点を足す（進路や調査書の数では変えない）。
  // 野手は、能力が高い選手ほど実績の点も大きいので、from を超えたぶんに比例して増やす。調査書を送っていない球団は NONE（ふつうは指名しない）
  const EVEN = { '野手': { a: 1, from: 72, k: 1.06, max: 10 }, '先発': { a: 3.8, from: 99, k: 0, max: 3.8 }, '救援': { a: 5.6, from: 99, k: 0, max: 5.6 } }, NONE = -40;
  // 救援（中継ぎ・抑え）の1巡目：AIドラフトの1巡目は、評価の上位から選ぶ。先発には先発だけの上乗せがあるが、救援にはなく、能力値を上限の99にしても1巡目の上位に入れない。
  // そこで1巡目だけ、AIドラフトが現役の選手に足している「一軍での実績」のぶんを、現役と比べた強さ z に応じて足す（from を超えたぶん×k、max まで）。野手と同じくらいの強さで、1位に呼ばれるようになる
  const FIRST = { '救援': { from: 0.8, k: 12, max: 22 } };
  function firstAid(me, pro) {
    const f = FIRST[pro.role], up = f ? Math.max(0, Math.min(f.max, (pro.z - f.from) * f.k)) : 0; if (up <= 4) return () => {};
    me.ts = 2026; me.ai = [(Math.min(18, up) - 6) / 2.4, Math.max(0, up - 18) / 0.4, 1, 0]; return () => { delete me.ts; delete me.ai; }; // [貢献度, スター度, 確実さ, 先発と救援の両方の経験]。index.html の getAIPick が読む形
  }
  // 熱心さ（js/scout-core.js の interest）が高い球団ほど、作った選手を高く見る。mid を0として、1点につき k。上も下も max まで
  const HEAT = { mid: 72, k: 0.15, max: 3, ikusei: 0.006 };
  // 意中縛りで待っていた球団は、ほかの球団に先を越されないように、少し早めの順位で指名する（熱心さの上限とは別に足す）
  const WAITED = { plus: 4 };
  const heatPlus = t => Math.max(-HEAT.max, Math.min(HEAT.max, (t.interest - HEAT.mid) * HEAT.k));
  const evenOf = pro => { const e = EVEN[pro.role]; return Math.min(e.max, e.a + Math.max(0, pro.v - e.from) * e.k); };
  // 育成：支配下で名前が呼ばれなかったとき、現役と比べた強さ（支配下の線からの離れ具合 z）で決まる割合で育成指名（いちばん興味の高い球団）。
  // 独立Lは調査書の有無で決まる（1通でもあれば60%、0通なら25%）
  // 独立Lは、ここで漏れても調査書が2通以上（js/scout-core.js の lastStandLetters）なら画面側で育成の最後の枠に入る
  // 社会人は育成では指名されない（会社に残る。実際のドラフトでも社会人の育成指名はほぼ無い）
  const ikuseiRate = (stage, z, letters) => (stage === 'indie' ? 0 : stage === 'dokuritsu' ? (letters ? 0.6 : 0.25) : Math.max(0.03, Math.min(0.9, 0.6 + 0.3 * z)));
  const ROUNDS = 6; // 支配下は6巡まで。その後に育成
  // 大逆転：調査書を送っていない球団が1つだけ、ひそかに評価していて、3〜6巡目のどこかで指名する（それより前にほかの球団が指名すれば、起きない）。
  // 起きる割合は、現役と比べた強さ z で少しだけ変える。球団は、興味が高いほど選ばれやすい。育成でも、調査書のない球団が選ぶことがある
  const UPSET = { rate: z => Math.max(0.07, Math.min(0.2, 0.15 + 0.04 * z)), from: [[3, 0.1], [4, 0.25], [5, 0.3], [6, 0.35]], ikusei: 0.2 };
  function upsetOf(inquiry, rnd) {
    const ts = (inquiry.teams || []).filter(t => !t.arrived); if (!ts.length || rnd() >= UPSET.rate(inquiry.pro.z)) return null;
    const draw = (list, w) => { let u = rnd() * list.reduce((a, x) => a + w(x), 0); for (const x of list) { u -= w(x); if (u < 0) return x; } return list[list.length - 1]; };
    return { team: draw(ts, t => Math.max(4, t.interest)).name, round: draw(UPSET.from, x => x[1])[0] };
  }

  let loading = null;
  // 使い終わったら片付ける（AIドラフトのページが1枚ぶん、端末のメモリに残ったままにならないように）。次に使うときは、また読み込む
  function free() { const l = loading; loading = null; if (l) l.then(w => { const f = w.frameElement; if (f) f.remove(); }, () => {}); }
  function load() {
    if (loading) return loading;
    loading = (async () => {
      let html = await (await fetch('index.html')).text();
      const before = html;
      html = html.replace(/<script async src="https:\/\/www\.googletagmanager\.com[^<]*<\/script>/, '')
        .replace(/<script>\s*window\.dataLayer[\s\S]*?<\/script>/, '<script>window.gtag=function(){};</script>')
        .replace(/<script async src="js\/error-tracking\.js"><\/script>/, '')
        .replace(/<script defer src="js\/ads\.js"><\/script>/, '')
        .replace(/<script type="module">[\s\S]*?<\/script>/, '')
        // 画面に出さないので、画像・フォント・CSS の読み込みも外す（通信を減らす）
        .replace(/<link\b[^>]*>/g, '')
        .replace(/url\((['"]?)images\/[^)]*\)/g, 'none')
        .replace(/\bsrc="images\//g, 'data-src="images/');
      // 外せていなければ使わない（AIドラフトのページの作りが変わったとき）
      if (html === before || /<script[^>]*src="[^"]*(googletagmanager|js\/ads\.js|error-tracking\.js)/.test(html) || /import\("https:\/\/www\.gstatic\.com\/firebasejs/.test(html)) throw new Error('engine-strip');
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.style.cssText = 'position:absolute;width:1px;height:1px;left:-9999px;top:0;border:0;visibility:hidden';
      f.srcdoc = html;
      document.body.appendChild(f);
      await new Promise((res, rej) => { f.addEventListener('load', res, { once: true }); setTimeout(() => rej(new Error('engine-timeout')), 15000); });
      const w = f.contentWindow;
      if (typeof w.eval('getAIPick') !== 'function' || !w.eval('initialDatabase.length')) throw new Error('engine-missing');
      if (w.dataLayer) throw new Error('engine-ga');
      return w;
    })();
    loading.catch(() => { loading = null; });
    return loading;
  }

  // 作った選手（保存の形 entry）を、AIドラフト本体の選手の形に（index.html の gachaPlayerFrom と同じ）
  function playerOf(w, entry) {
    const p = w.gachaPlayerFrom(entry, 0);
    p.id = 990000001; p.scoutMe = true;
    return p;
  }

  // 1回分のドラフト。events に、画面で発表する順に経過を積む（画面は js/scout-app.js）。作った選手が指名されたらそこで止める
  //   { type:'bids', lap, bids:[{team,name,pos,from,isMe,sn（短い名前）,st（能力値）}] }        1巡目の入札（lap 0）・外れ1位の入札（lap 1〜）。その回に入札した球団を全部
  //   { type:'lot', lap, name, pos, from, isMe, teams, win }         2球団以上が重なった選手の抽選（作った選手の抽選は、その回の最後に置く）
  //   { type:'pick', round, team, name, pos, from, isMe }            2〜6巡目の指名
  //   { type:'ikusei', order:[球団], team }                          育成。team は作った選手を指名した球団（いなければ null）。ほかの球団は「選択終了」
  // opts: { entry, inquiry (computeInquiry の結果), stage（hs・univ・indie・dokuritsu）, rnd }
  function simulate(w, opts) {
    const rnd = opts.rnd || Math.random;
    const me = playerOf(w, opts.entry);
    const stKey = me.fStats ? 'fStats' : 'pStats';
    const baseStats = { ...me[stKey] };
    const tInfo = {};
    (opts.inquiry.teams || []).forEach(t => { tInfo[t.name] = t; });
    const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const names = shuffle(w.eval('ALL_TEAMS'));
    const SCOUT = w.eval('TEAM_SCOUTING'), DEF = w.eval('DEFAULT_SCOUTING');
    const teams = names.map((n, i) => ({ id: i, name: n + '(AI)', baseName: n, isUser: false, roster: [], needsPick: true, scouting: SCOUT[n] || DEF }));
    w.eval('(v => { teams = v; })')(teams);
    let avail = [...w.eval('initialDatabase'), me];
    const setAvail = a => { avail = a; w.eval('(v => { availablePlayers = v; })')(a); };
    setAvail(avail);
    const getAIPick = w.eval('getAIPick');
    const even = evenOf(opts.inquiry.pro) + (opts.inquiry.pro.tool || 0); // 80を超える一芸のぶんも足す
    const bias = team => { const t = tInfo[team.baseName]; return t && t.arrived ? even + heatPlus(t) + (t.waited ? WAITED.plus : 0) : NONE; }, upset = upsetOf(opts.inquiry, rnd);
    const pickFor = team => {
      const b = bias(team);
      for (const k in baseStats) me[stKey][k] = Math.max(1, Math.min(99, baseStats[k] + b));
      const p = getAIPick(team);
      for (const k in baseStats) me[stKey][k] = baseStats[k];
      return p;
    };
    const take = (team, p) => { team.roster.push(p); setAvail(avail.filter(x => x.id !== p.id)); };
    const events = [];
    const info = p => ({ name: p.name, pos: p.pos, bp: (p.bestPos || [])[0] || '', from: p.scoutMe ? '' : (typeof w.teamLabelOf === 'function' ? w.teamLabelOf(p) : p.team || ''), isMe: !!p.scoutMe, sn: p.scoutMe || typeof w.shortenForeignName !== 'function' ? undefined : w.shortenForeignName(p.name), st: p.scoutMe ? undefined : p.pStats ? [p.pStats.pow, p.pStats.con, p.pStats.sta] : [p.fStats.meet, p.fStats.pow, p.fStats.run, p.fStats.def] });
    const out = { events, finalRound: 8, team: null, bidders: [], bidCount: 0, order: names };

    // 1巡目：入札 → 重複は抽選 → 外れた球団は再入札
    let waiting = teams.slice(), lap = 0; const firstEnd = firstAid(me, opts.inquiry.pro);
    while (waiting.length && lap < 12) {
      const bids = new Map();
      waiting.forEach(t => { const p = pickFor(t); if (!p) return; if (!bids.has(p.id)) bids.set(p.id, { p, ts: [] }); bids.get(p.id).ts.push(t); });
      const next = [], shown = [], lots = [];
      for (const { p, ts } of bids.values()) {
        ts.forEach(t => shown.push({ team: t.baseName, ...info(p) }));
        const win = ts[Math.floor(rnd() * ts.length)];
        take(win, p);
        if (ts.length >= 2) lots.push({ type: 'lot', lap, ...info(p), teams: ts.map(t => t.baseName), win: win.baseName });
        if (p.scoutMe) { out.finalRound = lap === 0 ? 1 : 1.5; out.team = win.baseName; out.bidders = ts.map(t => t.baseName); out.bidCount = lap === 0 ? ts.length : 0; }
        ts.filter(t => t !== win).forEach(t => next.push(t));
      }
      shown.sort((a, b) => names.indexOf(a.team) - names.indexOf(b.team));
      events.push({ type: 'bids', lap, bids: shown }, ...lots.filter(l => !l.isMe), ...lots.filter(l => l.isMe));
      if (out.team) return out;
      waiting = next; lap++;
    }
    firstEnd();
    // 2〜6巡：ウェーバー（偶数巡は逆の順）
    for (let r = 2; r <= ROUNDS; r++) {
      const order = r % 2 === 0 ? teams.slice().reverse() : teams.slice();
      for (const t of order) {
        const p = upset && upset.team === t.baseName && r >= upset.round ? me : pickFor(t);
        if (!p) continue;
        take(t, p);
        events.push({ type: 'pick', round: r, team: t.baseName, ...info(p) });
        if (p.scoutMe) { out.finalRound = r; out.team = t.baseName; return out; }
      }
    }
    const cands = (opts.inquiry.sortedTeams || []).filter(t => t.arrived), up = Math.max(...(opts.inquiry.teams || []).map(t => t.interest)) - Math.max(...(opts.inquiry.teams || []).map(t => t.heat0));
    // 記者会見でいちばん熱心な球団がさらに熱心になったぶん、育成でも呼ばれやすくなる
    const rate = ikuseiRate(opts.stage, opts.inquiry.pro.z, cands.length); if (rnd() < (rate ? Math.min(0.95, rate + (up > 0 ? up * HEAT.ikusei : 0)) : 0)) {
      const rest = (opts.inquiry.sortedTeams || []).filter(t => !t.arrived), t = cands.length && !(rest.length && rnd() < UPSET.ikusei) ? cands[0] : rest[0];
      if (t) { out.finalRound = 7; out.team = t.name; }
    }
    events.push({ type: 'ikusei', order: names.slice(), team: out.team });
    return out;
  }

  root.ScoutDraftEngine = { load, free, simulate, EVEN, FIRST, HEAT, WAITED, UPSET, ikuseiRate, ROUNDS };
})(typeof window !== 'undefined' ? window : globalThis);
