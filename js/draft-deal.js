// 1位指名の公言と、指名が終わった後の1対1のトレード（ひとり用。友達対戦では使わない）
// ・公言：1巡目の前に、何球団かが1位を先に公表する。公言された選手は、ほかの球団が避けやすい。目立っていない選手を公言すると、気づかれて競合が増えることもある
// ・トレード：指名した選手を、1人ずつ交換する。成立は1回、申し込みは3球団まで。成功率は、相手のチームの点の動き・選手の格・こちらの得から決める
// ・選手の採点は、ゲーム本体（index.html の buildAILineup・rateLineup・getPosScore）と同じものを使う
(function (root) {
  'use strict';
  const ASKS = 3, VOW = { keep: 0.95, dodge: 0.4, notice: 0.10, calm: 1.0, samples: 8 }, ODDS = { mate: 0.8, worth: 0.2, greed: 1.5, base: 0.4, hole: 1.2, soft: 1.0, min: 0.01, max: 0.95 };
  const COLOR = { 巨人: '#f97316', 阪神: '#eab308', DeNA: '#0ea5e9', ヤクルト: '#22c55e', 中日: '#2563eb', 広島: '#dc2626', オリックス: '#1e3a8a', ロッテ: '#6b7280', ソフトバンク: '#facc15', 楽天: '#9f1239', 日本ハム: '#38a3d9', 西武: '#0891b2' };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ga = t => { if (typeof gtag === 'function') gtag('event', 'cta_click', { month: new Date().getMonth() + 1, target: t }); }, base = t => t.baseName || t.name.replace('(AI)', ''), chip = t => `<i class="sn-c" style="background:${COLOR[base(t)] || '#64748b'}"></i>${esc(base(t))}`;
  const nm = p => esc(shortenForeignName(p.name)), posOf = p => (p.pStats ? p.bestPos.map(x => ({ 先発: '先', 中継: '中', 抑え: '抑' }[x])).join('') : p.bestPos.join('')), abil = p => (p.pStats ? [['球', p.pStats.pow], ['制', p.pStats.con], ['ス', p.pStats.sta]] : [['ミ', p.fStats.meet], ['パ', p.fStats.pow], ['走', p.fStats.run], ['守', p.fStats.def]]).map(([k, v]) => `<span class="${v >= 80 ? 'hi' : ''}"><i>${k}</i>${v}</span>`).join('');
  const reduce = () => !!(root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ================= 公言 =================
  let vows = null; // Map：球団の id → 公言した選手。1巡目の入札が済んだら null
  const vowsOn = (p, me) => { let n = 0; if (vows) vows.forEach((q, id) => { if (q.id === p.id && id !== me) n++; }); return n; };
  const without = (ids, f) => { const keep = availablePlayers; availablePlayers = keep.filter(p => !ids.has(p.id)); try { return f(); } finally { availablePlayers = keep; } };
  // 公言されている選手を避けて選び直す
  function dodge(t, p) { const k = vowsOn(p, t.id); if (!k || Math.random() < Math.pow(VOW.dodge, k)) return p; const ids = new Set(); vows.forEach((q, id) => { if (id !== t.id && (q.id === p.id || Math.random() < 0.5)) ids.add(q.id); }); return without(ids, () => getAIPick(t)) || p; }
  // 目立っていない好選手を人が公言すると、ほかの球団も気づく
  function notice(p, crowd) { const rank = topRank(p); return VOW.notice * clamp(1 - crowd / VOW.calm, 0, 1) * clamp((80 - rank) / 40, 0, 1); }
  let ranks = null; const topRank = p => { if (!ranks) { const k = q => getBaseStat(q) - (q.pStats ? 6.3 : 0); ranks = new Map(availablePlayers.slice().sort((a, b) => k(b) - k(a)).map((q, i) => [q.id, i])); } return ranks.has(p.id) ? ranks.get(p.id) : 999; };
  // AIの球団の1位入札（公言の画面を出した巡だけ、ここを通る）
  function bid(t) {
    if (!vows || isHazurePhase) return getAIPick(t); const own = vows.get(t.id); if (own && availablePlayers.includes(own) && Math.random() < VOW.keep) return own;
    const me = teams.find(x => x.isUser), mine = me && vows.get(me.id), p = getAIPick(t); if (mine && p && p.id !== mine.id && canBid(t, mine) && Math.random() < notice(mine, crowdOf(mine))) return mine; return p && dodge(t, p);
  }
  const canBid = (t, p) => { const s = shibariEligibleIds(t); return !s || s.has(p.id); };
  let crowd = null; const crowdOf = p => (crowd && crowd.get(p.id)) || 0; // 公言していない球団の、公言がないときの入札の見込み
  function look() { const L = teams.filter(t => !t.isUser && !vows.has(t.id)); crowd = new Map(); L.forEach(t => { for (let i = 0; i < VOW.samples; i++) { const p = getAIPick(t); if (p) crowd.set(p.id, crowdOf(p) + 1 / VOW.samples); } }); }
  // ほかの球団の入札の見込み [公言しない, 公言する]
  function rivals(p) { const free = teams.filter(t => !t.isUser && !vows.has(t.id)).length, said = [...vows].filter(([id, q]) => q.id === p.id && !teams.find(t => t.id === id).isUser).length, c = crowdOf(p); return [said * VOW.keep + c * Math.pow(VOW.dodge, said), said * VOW.keep + c * Math.pow(VOW.dodge, said + 1) + Math.max(0, free - c) * notice(p, c)]; }
  function declare() { // AIの球団のうち、何球団かが公言する
    const L = shuffle(teams.filter(t => !t.isUser)), n = L.length < 3 ? (Math.random() < 0.5 ? 1 : 0) : Math.max(1, Math.round(L.length * (0.2 + Math.random() * 0.25))); vows = new Map(); ranks = null; crowd = null; L.slice(0, n).forEach(t => { const p = getAIPick(t), q = p && dodge(t, p); if (q) vows.set(t.id, q); });
  }

  // ================= トレード =================
  const kind = p => (p.pStats ? 'p' : 'b'), OUT = ['捕', '一', '二', '三', '遊', '左', '中', '右'];
  const worth = p => (p.pStats ? Math.max(getPosScore(p, '先発'), getPosScore(p, '中継') - 2) : Math.max(...OUT.map(x => getPosScore(p, x))) + (p.bestPos.includes('捕') || p.bestPos.includes('遊') ? 1.5 : 0)); // ポジションをならした、選手の良さ
  const power = ro => { const a = buildAILineup({ roster: ro }), P = pitcherSlotDefs().filter(d => a[d.key]).map(d => ({ p: a[d.key], pos: d.role })); return a.batters.length < 9 ? -99 : rateLineup(a.batters, P).exact; };
  const swapped = (ro, out, inn) => ro.map(p => (p === out ? inn : p)), field = ro => aptitudeMatchSize(ro.filter(p => p && p.fStats));
  // give：こちらが出す選手、get：もらう選手 → { p：成功率, me：自分の点の動き, why：いちばん足を引っぱっている理由 }
  function deal(me, t, give, get) {
    if (kind(give) !== kind(get)) return { no: '投手と野手は交換できません' }; const M = swapped(me.roster, give, get), A = swapped(t.roster, get, give); if (foreignCount({ roster: M }) > FOREIGN_PLAYER_LIMIT) return { no: `外国人選手は${FOREIGN_PLAYER_LIMIT}人までです` }; if (foreignCount({ roster: A }) > FOREIGN_PLAYER_LIMIT) return { no: '相手の外国人枠がいっぱいです' };
    const now = r => r.pw === undefined || r.key !== r.t.roster.map(p => p.id).join() ? Object.assign(r, { key: r.t.roster.map(p => p.id).join(), pw: power(r.t.roster), fd: field(r.t.roster) }) : r, a = now(memo(t)), m = now(memo(me)), dA = power(A) - a.pw, dM = power(M) - m.pw, v = worth(give) - worth(get), hole = Math.min(0, field(A) - a.fd), hurt = field(M) < m.fd;
    const z = dA * ODDS.mate + v * ODDS.worth - Math.max(0, dM) * ODDS.greed + hole * ODDS.hole - ODDS.base, parts = [[-dA * ODDS.mate, '相手のチームの点が下がる'], [-v * ODDS.worth, 'もらう選手のほうが格上'], [Math.max(0, dM) * ODDS.greed, 'こちらの得が大きいと見られている'], [-hole * ODDS.hole, '相手に、守れる人のいない守備位置ができる']].sort((x, y) => y[0] - x[0]);
    return { p: clamp(1 / (1 + Math.exp(-z / ODDS.soft)), ODDS.min, ODDS.max), me: dM, from: m.pw, hurt, why: parts[0][0] > 0.35 ? parts[0][1] : '' };
  }
  const memos = new Map(), memo = t => { let r = memos.get(t); if (!r) memos.set(t, r = { t }); return r; };
  // 相手の球団が一番ほしがりそうなところ（ほかの球団とくらべて見劣りするところ）
  const K = [['先発', '先発'], ['救援', '中継'], ['長打', 'pow'], ['確実性', 'meet'], ['守備', 'def'], ['走力', 'run']];
  function wants() { const f = (t, k) => { const L = t.roster.filter(p => (k[1].length === 2 ? p.pStats && p.bestPos.some(b => (k[1] === '先発' ? b === '先発' : b !== '先発')) : p.fStats)).map(p => (p.pStats ? getPosScore(p, k[1]) : p.fStats[k[1]])); return L.length ? L.reduce((a, b) => a + b, 0) / L.length : 40; }, M = K.map(k => { const v = teams.map(t => f(t, k)), m = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1; return v.map(x => (x - m) / sd); }); return new Map(teams.map((t, i) => [t.id, K[K.map((_, j) => j).sort((a, b) => M[a][i] - M[b][i])[0]][0]])); }

  // ================= 画面 =================
  let el = null, view = '', arg = {}, onDone = null, T = null; // T：このドラフトのトレードの進み具合 { left, closed, done }
  const put = (title, body, bar, right = '') => { el.querySelector('.sn-top p').textContent = title; el.querySelector('.sn-top span').innerHTML = right; el.querySelector('.sn-body').innerHTML = body; const b = el.querySelector('.sn-bar'); b.innerHTML = bar; b.hidden = !bar; };
  function mount(back) { if (!el) { el = document.createElement('div'); el.className = 'sn dd'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.addEventListener('click', click); el.addEventListener('input', input); document.body.appendChild(el); document.body.style.overflow = 'hidden'; } el.innerHTML = `<div class="sn-top">${back ? '<button type="button" data-a="close">閉じる</button>' : '<i></i>'}<p></p><span></span></div><div class="sn-body" tabindex="-1"></div><div class="sn-bar"></div>`; el.querySelector('.sn-body').focus(); }
  function unmount() { if (!el) return; el.remove(); el = null; document.body.style.overflow = ''; }
  const again = () => { const b = el.querySelector('.sn-body'), y = b.scrollTop, L = [...b.querySelectorAll('.sn-list')].map(x => x.scrollTop); VIEW[view](); b.scrollTop = y; b.querySelectorAll('.sn-list').forEach((x, i) => { x.scrollTop = L[i] || 0; }); }, go = (v, a = {}) => { view = v; arg = a; VIEW[v](); el.querySelector('.sn-body').scrollTop = 0; };
  const posS = p => { const t = posOf(p); return t.length > 3 ? t.slice(0, 3) : t; };
  const row = (p, act, right, o = {}) => `<button type="button" data-a="${act}" data-v="${p.id}" ${o.on !== undefined ? `aria-pressed="${o.on}"` : ''} ${o.off ? 'disabled' : ''} class="sn-p${o.on ? ' on' : ''}"><em>${posS(p)}</em><b>${nm(p)}</b><span class="ab">${abil(p)}</span><span class="st">${right}</span></button>`, pc = v => `${Math.round(v * 100)}<small>%</small>`, num = v => (v < 0.05 ? '0' : v.toFixed(1));

  const VIEW = {
    // 公言した球団の一覧と、自分の選び方
    vow() {
      const L = [...vows].map(([id, p]) => [teams.find(t => t.id === id), p]).filter(([t]) => !t.isUser);
      put('1位指名の公言', `${L.length ? `<p class="sn-lead">入札の前に、1位を公言した球団があります。</p><ul class="dd-vw">${L.map(([t, p]) => `<li style="--c:${COLOR[base(t)] || '#64748b'}"><span>${esc(base(t))}</span><b>${nm(p)}</b><small>${esc(pickPosLabel(p))}　${esc(teamLabelOf(p))}</small></li>`).join('')}</ul>` : '<p class="sn-lead">1位を公言した球団はありませんでした。</p>'}<h3 class="sn-h">あなたの球団は</h3><p>公言すると、その選手をほかの球団が避けやすくなります。人気の選手ほど効きます。まだ目立っていない選手だと、かえって気づかれて競合が増えることもあります。</p><p class="sn-nt">公言した後で、違う選手に入札してもかまいません。</p>`, '<button type="button" data-a="silent">公言しない</button><button type="button" class="main" data-a="pickVow">公言する</button>');
    },
    pick() {
      if (!crowd) look(); const me = teams.find(t => t.isUser), q = (arg.q || '').trim(), L = availablePlayers.filter(p => canBid(me, p) && (!q || p.name.includes(q) || teamLabelOf(p).includes(q))).sort((a, b) => rivals(b)[0] - rivals(a)[0] || topRank(a) - topRank(b)).slice(0, 60);
      const list = `${L.map(p => { const r = rivals(p)[0]; return row(p, 'vowOne', r >= 0.3 ? `見込み ${num(r)}球団` : '目立っていない'); }).join('') || '<p class="sn-no">見つかりません</p>'}`; if (arg.live) { el.querySelector('.sn-list').innerHTML = list; arg.live = 0; return; }
      put('公言する選手', `<p class="sn-lead">右の数字は、公言しなかったときに、ほかの球団が入札してきそうな数です。</p><input type="search" class="dd-q" placeholder="選手名・球団で探す" aria-label="選手名・球団で探す" value="${esc(q)}"><div class="sn-list">${list}</div>`, '<button type="button" data-a="vowBack">もどる</button>');
    },
    ask() {
      const p = arg.p, [a, b] = rivals(p), up = b > a + 0.05; put('公言する選手', `<div class="dd-one"><small>${esc(pickPosLabel(p))}　${esc(teamLabelOf(p))}</small><b>${nm(p)}</b><span class="ab">${abil(p)}</span></div><h3 class="sn-h">ほかの球団の入札の見込み</h3><div class="dd-cmp"><div><small>公言しない</small><b>${num(a)}<small>球団</small></b></div><i aria-hidden="true"></i><div class="${up ? 'bad' : 'good'}"><small>公言する</small><b>${num(b)}<small>球団</small></b></div></div><p>${up ? 'まだ目立っていない選手です。公言すると、ほかの球団にも気づかれそうです。' : a < 0.05 ? '競合の心配は、ほとんどない選手です。' : '公言すると、避ける球団が出そうです。'}</p>`, '<button type="button" data-a="pickVow">選び直す</button><button type="button" class="main" data-a="vowYes">この選手を公言する</button>');
    },
    // トレード
    trade() {
      const me = teams.find(t => t.isUser), W = arg.w || (arg.w = wants()), O = teams.filter(t => !t.isUser), t = teams.find(x => x.id === arg.t) || O.find(x => !T.closed.includes(x.id)); arg.t = t.id; const g = me.roster.find(p => p.id === arg.g), r = t.roster.find(p => p.id === arg.r), D = g && r ? deal(me, t, g, r) : null, off = T.closed.includes(t.id), k = arg.k || (arg.k = 'b');
      const ord = L => L.filter(p => p && kind(p) === k).sort((a, b) => worth(b) - worth(a)), cell = x => (x.no ? '' : pc(x.p)), stop = x => !!x.no;
      const left = ord(me.roster).map(p => { const x = r ? deal(me, t, p, r) : null; return row(p, 'give', x ? cell(x) : '', { on: p === g, off: off || (x && stop(x) && p !== g) }); }).join(''), right = ord(t.roster).map(p => { const x = g ? deal(me, t, g, p) : null; return row(p, 'get', x ? cell(x) : '', { on: p === r, off: off || (x && stop(x) && p !== r) }); }).join('');
      const d = D && !D.no ? D : null, to = d ? Math.round(d.from + d.me) - Math.round(d.from) : 0;
      put('トレード', `<p class="sn-lead">指名した選手を、1人ずつ交換できます。まとまるのは1回だけ。断られた球団には、もう頼めません。</p><div class="dd-cl" role="group" aria-label="相手の球団">${O.map(x => `<button type="button" data-a="club" data-v="${x.id}" aria-pressed="${x === t}" ${T.closed.includes(x.id) ? 'disabled' : ''} style="--c:${COLOR[base(x)] || '#64748b'}"><b>${esc(base(x))}</b><small>${T.closed.includes(x.id) ? '断られた' : `${W.get(x.id)}が弱い`}</small></button>`).join('')}</div><div class="dd-kd" role="group" aria-label="交換する選手">${[['b', '野手'], ['p', '投手']].map(([v, x]) => `<button type="button" data-a="kind" data-v="${v}" aria-pressed="${k === v}">${x}</button>`).join('')}</div><div class="sn-sw"><section><h3 class="sn-h">出す（自分）</h3><div class="sn-list">${left}</div></section><section><h3 class="sn-h">もらう（${esc(base(t))}）</h3><div class="sn-list">${right}</div></section></div>`,
        `<div class="dd-deal${d ? '' : ' no'}"><p><b>${g ? nm(g) : '出す選手'}</b><i>⇔</i><b>${r ? nm(r) : 'もらう選手'}</b></p>${d ? `<div class="dd-od ${d.p >= 0.6 ? 'hi' : d.p < 0.25 ? 'lo' : ''}"><small>成功率</small><strong>${pc(d.p)}</strong></div><small class="dd-nt">${[`あなたの総合 ${Math.round(d.from)} → ${Math.round(d.from) + to}`, d.hurt ? '守れる人のいない守備位置ができます' : d.why].filter(Boolean).join('　')}</small>` : `<small class="dd-nt">${D ? D.no : g || r ? '選んだ相手ごとの成功率を、一覧の右に出しています' : '出す選手と、もらう選手を選んでください'}</small>`}</div><button type="button" class="main" data-a="offer" ${d ? '' : 'disabled'}>申し込む</button>`, `あと${T.left}回`);
    },
    talk() { put('トレード', `<div class="dd-res"><small>${chip(arg.t)}と交渉中</small><p>${nm(arg.g)}<i>⇔</i>${nm(arg.r)}</p><div class="dd-dots" aria-hidden="true"><i></i><i></i><i></i></div><p class="dd-pct">成功率 ${pc(arg.d.p)}</p></div>`, ''); },
    result() {
      const { ok, t, g, r, d } = arg, more = !ok && T.left > 0 && T.closed.length < teams.length - 1, gap = Math.round(d.from + d.me) - Math.round(d.from); put('トレード', `<div class="dd-res ${ok ? 'ok' : 'ng'}"><small>${chip(t)}</small><h2>${ok ? 'トレード成立' : '断られた'}</h2>${ok ? `<div class="dd-mv"><div><small>${esc(base(t))}へ</small>${nm(g)}</div><div class="in"><small>あなたの球団へ</small>${nm(r)}</div></div><p>総合 ${Math.round(d.from)} → ${Math.round(d.from) + gap}</p>` : `<p>${nm(g)}<i>⇔</i>${nm(r)}</p><p>成功率は${Math.round(d.p * 100)}%でした。${d.why ? `${d.why}のが響いたようです。` : 'わずかに条件が合わなかったようです。'}</p>`}</div>`, `${more ? '<button type="button" data-a="close">やめておく</button><button type="button" class="main" data-a="retry">別の球団を探す</button>' : `<button type="button" data-a="close">${ok ? '指名ボードへもどる' : '閉じる'}</button><button type="button" class="main" data-a="lineup">スタメン編成へ進む</button>`}`, more ? `あと${T.left}回` : '');
    }
  };
  const ACT = {
    silent() { ga('vow_no'); finish(); }, pickVow() { go('pick'); }, vowBack() { go('vow'); }, vowOne(v) { go('ask', { p: availablePlayers.find(p => p.id === +v) }); }, vowYes() { ga('vow_yes'); vows.set(teams.find(t => t.isUser).id, arg.p); finish(); },
    kind(v) { if (arg.k !== v) { arg.k = v; arg.g = arg.r = null; again(); } }, club(v) { arg.t = +v; arg.r = null; again(); }, give(v) { arg.g = arg.g === +v ? null : +v; again(); }, get(v) { arg.r = arg.r === +v ? null : +v; again(); }, retry() { go('trade', { g: arg.g.id, k: kind(arg.g) }); }, close() { finish(); }, lineup() { onDone = null; unmount(); root.proceedToLineup(); },
    offer() { const me = teams.find(t => t.isUser), t = teams.find(x => x.id === arg.t), g = me.roster.find(p => p.id === arg.g), r = t.roster.find(p => p.id === arg.r), d = deal(me, t, g, r); if (d.no || T.left < 1 || T.done) return; T.left--; const ok = Math.random() < d.p; ga(ok ? 'trade_ok' : 'trade_ng'); if (ok) exchange(me, t, g, r); else T.closed.push(t.id); go('talk', { t, g, r, d }); setTimeout(() => { if (el && view === 'talk') go('result', { ok, t, g, r, d }); }, reduce() ? 300 : 1300); }
  };
  // 入れ替え。指名の記録（何巡目にだれを取ったか）は picks に残し、チームの選手だけを入れ替える
  function exchange(me, t, g, r) { [me, t].forEach(x => { if (!x.picks) x.picks = x.roster.slice(); }); me.roster[me.roster.indexOf(g)] = r; t.roster[t.roster.indexOf(r)] = g; T.done = { t, g, r }; }
  function click(e) { const b = e.target.closest('[data-a]'); if (b && !b.disabled && ACT[b.dataset.a]) ACT[b.dataset.a](b.dataset.v); }
  function input(e) { if (e.target.classList.contains('dd-q')) { arg.q = e.target.value; arg.live = 1; VIEW.pick(); } }
  function finish() { const f = onDone; onDone = null; unmount(); if (f) f(); }

  root.DraftDeal = {
    ODDS, VOW, deal, worth, power, rivals, bid, declare, look, get vows() { return vows; }, get state() { return T; }, vowsOn,
    // 1巡目の前に開く。閉じたら next へ
    openVow(next) { declare(); T = null; onDone = next; mount(false); go('vow'); },
    endVow() { vows = null; crowd = null; ranks = null; },
    reset() { this.endVow(); T = null; memos.clear(); },
    canTrade: () => !T || (!T.done && T.left > 0 && T.closed.length < teams.length - 1),
    openTrade(next) { T = T || { left: Math.min(ASKS, teams.length - 1), closed: [], done: null }; onDone = next; ga('trade_open'); mount(true); go('trade'); }
  };
})(window);
