// ドラフト候補ガチャ（draft-candidate.html）のドラフト会議を、AIドラフト本体（index.html）の12球団AIで行う。
// ・index.html を画面に出さない iframe に読み込み、その中の getAIPick（AIの指名）と選手データをそのまま使う。
//   読み込むときに GA4・エラーの送信・広告・Firebase の読み込みは外す（外せなかったときは使わない＝呼び出し側は今までの決め方に戻す）
// ・作った選手を現役の選手たちと同じ候補に入れ、12球団が1巡目の入札（重複は抽選・外れ1位）→ 2〜6巡（ウェーバー）→ 育成 の順に指名する
// ・調査書（js/scout-core.js の computeInquiry）は球団の評価に効く：上位マークの球団は高く、調査書を送った球団は少し高く、
//   送っていない球団は低く見る（その球団が指名を考えるときだけ、作った選手の能力を上げ下げして AI に渡す）
(function (root) {
  'use strict';
  // 評価の上げ下げ（能力値に足す。js/scout-draft-engine.js の確かめ用の集計で決めた）
  // 調査書を送った球団は、興味の強さ（調査書の線をどれだけ上回ったか）に比べて高く見る：a + k ×（興味 − 調査書の線）。
  // 上位マークの球団はさらに hotAdd。調査書を送っていない球団は none（支配下では、まず指名しない）
  const BIAS = { a: 2, k: 0.35, hotAdd: 8, none: -40,
    // 投手は AI の見方（役割ごとの点）が野手と違い、同じ上乗せでは指名が遅れるので別の値
    pitcher: { a: 4, k: 0.45, hotAdd: 10 } };
  // 育成：支配下で名前が呼ばれなかったとき、進路ごとにこの割合で育成指名（いちばん興味の高い球団）。調査書が1通でもあれば withLetter、0通なら noLetter。
  // 独立Lは、ここで漏れても調査書が2通以上（js/scout-core.js の lastStandLetters）なら画面側で育成の最後の枠に入る。プロ入りのしやすさは 0通＜1通＜2通以上 の順になる
  // 社会人は育成では指名されない（会社に残る。実際のドラフトでも社会人の育成指名はほぼ無い）
  const IKUSEI = {
    hs: { withLetter: 0.85, noLetter: 0.5 }, univ: { withLetter: 0.6, noLetter: 0.25 },
    indie: { withLetter: 0, noLetter: 0 }, dokuritsu: { withLetter: 0.6, noLetter: 0.25 }
  };
  const ROUNDS = 6; // 支配下は6巡まで。その後に育成

  let loading = null;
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
        .replace(/url\((['"]?)images\/[^)]*\)/g, 'none');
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
  //   { type:'bids', lap, bids:[{team,name,pos,from,isMe}] }        1巡目の入札（lap 0）・外れ1位の入札（lap 1〜）。その回に入札した球団を全部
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
    const line = (root.ScoutCore && root.ScoutCore.TUNE.arrive) || 64;
    const bias = team => {
      const t = tInfo[team.baseName] || {};
      if (!t.arrived) return BIAS.none;
      const B = stKey === 'pStats' ? BIAS.pitcher : BIAS;
      return B.a + B.k * Math.max(0, t.interest - line) + (t.hot ? B.hotAdd : 0);
    };
    const pickFor = team => {
      const b = bias(team);
      for (const k in baseStats) me[stKey][k] = Math.max(1, Math.min(99, baseStats[k] + b));
      const p = getAIPick(team);
      for (const k in baseStats) me[stKey][k] = baseStats[k];
      return p;
    };
    const take = (team, p) => { team.roster.push(p); setAvail(avail.filter(x => x.id !== p.id)); };
    const events = [];
    const info = p => ({ name: p.name, pos: p.pos, from: p.scoutMe ? '' : (typeof w.teamLabelOf === 'function' ? w.teamLabelOf(p) : p.team || ''), isMe: !!p.scoutMe });
    const out = { events, finalRound: 8, team: null, bidders: [], bidCount: 0, order: names };

    // 1巡目：入札 → 重複は抽選 → 外れた球団は再入札
    let waiting = teams.slice(), lap = 0;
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
    // 2〜6巡：ウェーバー（偶数巡は逆の順）
    for (let r = 2; r <= ROUNDS; r++) {
      const order = r % 2 === 0 ? teams.slice().reverse() : teams.slice();
      for (const t of order) {
        const p = pickFor(t);
        if (!p) continue;
        take(t, p);
        events.push({ type: 'pick', round: r, team: t.baseName, ...info(p) });
        if (p.scoutMe) { out.finalRound = r; out.team = t.baseName; return out; }
      }
    }
    // 育成：調査書の数で決める（育成の指名は球団ごとの事情が大きいので、AI の指名ではなく割合で）
    const cands = (opts.inquiry.sortedTeams || []).filter(t => t.arrived);
    const ik = IKUSEI[opts.stage] || IKUSEI.univ;
    if (rnd() < (cands.length ? ik.withLetter : ik.noLetter)) {
      const t = cands.length ? cands[0] : (opts.inquiry.sortedTeams || [])[0];
      if (t) { out.finalRound = 7; out.team = t.name; }
    }
    events.push({ type: 'ikusei', order: names.slice(), team: out.team });
    return out;
  }

  root.ScoutDraftEngine = { load, simulate, BIAS, IKUSEI, ROUNDS };
})(typeof window !== 'undefined' ? window : globalThis);
