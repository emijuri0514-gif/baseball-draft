// スカウト20年記の画面（続き）：ドラフト翌日の採点、数年後の再採点、球団の順位と優勝、教え子カードの棚
(function (root) {
  'use strict';
  const K = root.CareerKit, { V, act, C, D, M, SE, ER, $, esc, put, btn, go, openSheet, snd, ga, reveal, fast, pn, team, SW, pic, MG } = K, PR = root.CareerPress, PN = root.CareerPennant, CD = root.CareerCards, G = root.CareerFigure, S = () => K.S, al = id => S().al.find(a => a.id === id), reduce = !!(root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const dl = t => `style="animation-delay:${t.toFixed(2)}s"`, gr = g => `<b class="gr g${g === 'S' ? 'S' : g}">${g}</b>`, voices = (L, t0 = 0, cls = '') => `<ul class="fan ${cls}">${L.map((q, i) => `<li class="lt2" ${dl(t0 + i * .28)}><i style="--h:${(q.w.charCodeAt(0) * 47 + q.w.length * 31) % 360}">${q.w.charAt(0)}</i><p><small>${q.w}</small>${esc(q.t)}</p></li>`).join('')}</ul>`;

  // ---------- ドラフトの翌日 ----------
  const TEAM = { A: '足りない所を、まっすぐ埋めた', B: '狙いは、はっきりしている', C: '評価の分かれる6人', D: '疑問の残る指名が続いた', E: '最後まで、意図が見えなかった' };
  V.press = () => {
    const s = S(), P = s.press, a = al(P.top), rest = P.L.filter(x => x.me && x.in && x.id !== P.top).slice(0, 3), F = PR.fans(a.id, a.pr); put('翌日の朝刊', `<article class="tp prs"><header><span>${P.y}年目　ドラフトの翌日</span><span>ドラ1タイムズ</span></header><div class="pt0"><p><small>${esc(s.team)}の採点</small><b>${P.s}<i>点</i></b></p>${gr(P.g)}<span>${TEAM[P.g]}</span></div><section class="pk0">${MG.alum(s, a, 'lg')}<h2>${M.SLOT[a.r - 1]}　${esc(a.nm)}<em>${a.pr.s}点（${a.pr.g}）</em></h2><p>「${PR.head(a.id, a.pr)}」</p></section>${rest.length ? `<p class="pr2">${rest.map(x => `${M.SLOT[x.r - 1]} ${esc(al(x.id).nm)} <b>${x.s}</b>`).join('　')}</p>` : ''}</article><h3 class="fh">${esc(a.nm)}への、ファンの声</h3>${voices(F, .35)}`); reveal(1300, btn('season', '次のシーズンへ', { main: 1 }));
  };
  act.press = () => { const P = S().press; snd.page(); ga('career_press'); go('press'); setTimeout(() => (K.view === 'press' ? snd['CDE'.includes(al(P.top).pr.g) ? 'bad' : 'good']() : 0), 420); };
  // 入団の発表の次に進む先
  K.afterSign = () => { const s = S(), P = s.press; return P && P.y === s.year && P.top && al(P.top) ? (fast() ? { line: `翌日の朝刊の採点は、${P.s}点（${P.g}）。` } : { go: 'press' }) : {}; };

  // ---------- 再採点 ----------
  V.recheck = () => {
    const s = S(), q = s.R.re, a = al(q.id), p = a.pr, hot = q.k === 'flip', ng = q.k === 'worry'; put(`${s.R.y}年目　オフ`, `<section class="rc ${q.k}"><h2>あのドラフトの真実<small>${q.t + 1}年目の再採点</small></h2><div class="old"><header>${a.y}年目　ドラフトの翌日</header>${MG.alum(s, a, 'lg')}<p class="n1">${M.SLOT[a.r - 1]}　${esc(a.nm)}</p><p class="s1"><small>当時の採点</small><b>${p.s}<i>点</i></b>（${p.g}）<svg viewBox="0 0 150 50" preserveAspectRatio="none" aria-hidden="true"><path d="M4 34C40 22 96 30 146 12M8 40C52 30 100 36 142 22" pathLength="1"/></svg></p><p class="h1">「${PR.head(a.id, p)}」</p>${PR.fans(a.id, p, 2).map(x => `<p class="v1"><small>${x.w}</small>${esc(x.t)}</p>`).join('')}</div><div class="rnw"><p class="s2"><small>再採点</small><b>${q.s}<i>点</i></b></p><p class="rbg">${PR.big(q)}</p></div><p class="ln2 lt2" ${dl(2.0)}>${esc(q.l || SE.lifeLine(a))}</p><p class="cr lt2" ${dl(2.2)}><small>評論家</small>「${PR.critic(a.id, q)}」</p>${voices(PR.after(s, a.id, q, hot ? 3 : 2), 2.5, hot ? 'hot' : '')}</section>`);
    reveal(reduce ? 100 : 3500, btn('offNext', '次へ', { main: 1, v: 'recheck' })); setTimeout(() => (K.view === 'recheck' && $('.rc') && !$('#app.q') ? (snd.stamp(), setTimeout(() => (ng ? snd.bad() : snd.good()), 260)) : 0), 1350);
  };

  // ---------- 順位 ----------
  const rankHead = (q, t) => `<div class="rk0 c${q.c}${q.r === 1 ? ' v' : ''}" style="--c:${team(t).color}"><p><small>${esc(t)}</small><b>${q.r}<i>位</i></b></p><span>${q.w}勝${q.l}敗${q.d}分${q.c ? `<em>${q.c === 3 ? '日本一' : PN.END[q.c]}</em>` : ''}${q.up && q.r > 1 ? '<em>Aクラスに浮上</em>' : ''}</span></div>`;
  const gain = q => `<div class="gn"><p><small>スタメン・主力投手の中の<br>あなたの発掘選手</small><b>${q.n}<i>人</i></b><span>${q.n ? `野手${q.nb}人・投手${q.np}人` : 'まだ、主力はいない'}</span></p><p><small>チームの勝ちへの貢献<br>（WAR）</small><b>+${q.v.toFixed(1)}</b><span>今年1年の、教え子の合計</span></p></div>`;
  const chart = () => { const s = S(), L = PN.lines(s); return `<figure class="pgf"><figcaption>${s.endless && s.pn && s.pn.h.length > 20 ? '直近20年の順位' : '20年の順位'}${L.length > 1 ? L.sort((a, b) => b.now - a.now).map(x => `<i style="--c:${x.c}" class="${x.now ? 'on' : ''}">${esc(x.t)}${x.now ? '' : '（古巣）'}</i>`).join('') : ''}</figcaption>${PN.graph(s)}<p>旗は優勝の年。金の旗は日本一${L.length > 1 ? '。塗った点は、担当した年' : ''}</p></figure>`; };
  V.pennant = () => { const s = S(), q = s.R.pn; put(`${s.R.y}年目の順位`, `<section class="pnt">${rankHead(q, s.team)}${chart()}${gain(q)}</section>`, { bar: btn('offNext', nextOf('pennant')[1], { main: 1, v: 'pennant' }) }); };
  // 祝勝会：教え子たちが監督を胴上げする
  V.champ = () => {
    const s = S(), q = s.R.pn, core = q.core.map(al).filter(Boolean), m = ER.mgrOf(s), jp = q.c === 3, us = q.n >= 3, T = team(s.team); put(`${s.R.y}年目`, `<section class="cham" style="--c:${T.color}"><div class="toss" aria-hidden="true"><canvas class="up1"></canvas><canvas class="dn1"></canvas>${Array.from({ length: reduce ? 0 : 26 }, (_, i) => `<i style="left:${(i * 37 + 9) % 100}%;--d:${(i * .23 % 2.6 - 1.4).toFixed(2)}s;--t:${(2.6 + i * .31 % 1.7).toFixed(2)}s;--k:${['#fff7dc', 'var(--c)', '#e0b23c'][i % 3]}"></i>`).join('')}</div><h2><small>${esc(s.team)}${q.first ? '　あなたが来て初めての' : ''}</small>${jp ? '日本一' : 'リーグ優勝'}</h2><p class="rec">${q.r}位　${q.w}勝${q.l}敗${q.d}分${jp && q.r > 1 ? '　CSから勝ち上がった' : q.c === 2 ? '　日本シリーズで敗退' : q.c === 1 ? '　CSで敗退' : ''}</p><blockquote>${us ? `<p>「優勝メンバーの核は、すべてお前が見つけてきた選手たちだ！」</p><cite>オーナー</cite>` : `<p>「土台はできた。次は、お前の見つけた選手で勝とう」</p><cite>オーナー</cite>`}</blockquote><blockquote class="b2"><p>${us && core[0] ? `「${esc(core[0].nm.split(' ')[0])}を連れてきた日のことを、忘れない」` : '「この輪の中に、お前の選手がもっと増える。そう思っている」'}</p><cite>${esc(m.n)}監督</cite></blockquote>${core.length ? `<p class="cor"><small>優勝を支えた教え子</small>${core.map(a => `<b>${MG.alum(s, a)}${esc(a.nm)}</b>`).join('')}</p>` : ''}${chart()}${gain(q)}</section>`); cheers($('.toss'), T.color, [jp ? '日本一' : '優勝', `${s.team}　${q.w}勝${q.l}敗${q.d}分`]); reveal(reduce ? 100 : 1500, btn('offNext', nextOf('champ')[1], { main: 1, v: 'champ' }));
  };
  // 胴上げ。立体を出せない端末では、前もって撮った写真のコマ（js/career-shot-still.js）。届かないときだけ、軽い絵（js/career-figure.js）
  async function cheers(box, color, sign) {
    const GL = root.CareerGL, w = sign[0]; if (GL && await GL.toss(box, { color, vs: '#3d4654', time: 'night', fill: 1, sign: { CF: sign, LF: [w, ''], RF: [w, ''] }, sec: 5.6, reduce, bind() { /* 途中で止める押しどころはない */ } })) return; if (!box.isConnected) return; const st = root.CareerShotStill; if (st && await st.toss(box, color, reduce)) return; if (!box.isConnected) return; toss(box, color); const t = GL ? GL.note() : ''; if (t) box.insertAdjacentHTML('beforeend', `<p class="svn">${t}</p>`);
  }
  function toss(box, color) {
    const w = Math.max(320, Math.round(box.clientWidth * 2)), h = Math.max(200, Math.round(box.clientHeight * 2)), cam = G.camera([0, 1.35, 7.4], [0, 1.72, 0], .262, w, h, .54), kit = { main: color, body: '#efe9dc' }, up = (x, y, d, r) => ({ x, y, h: Math.atan2(-x, y) + d, p: G.pose('high'), role: 'p', kit, far: r }), a = new G.Sheet(w, h), b = new G.Sheet(w, h), sun = [.3, .8, .52]; [[-1.75, .5, .1], [-1.02, 1.0, 0], [-.30, 1.15, 0], [.42, 1.1, 0], [1.14, .92, 0], [1.8, .45, -.1], [-1.30, -.42, .2], [1.32, -.45, -.2], [-.55, -.7, .1], [.5, -.72, -.1]].forEach(q => a.fig(up(...q), cam, { sun, rim: .4, detail: .8 }));
    const lie = root.MatchFigure.pose({ hip: [0, .95, 0], hr: [-1.38, 0, 0], sp: [-.18, 0, 0], hd: [-.2, 0], L: [.62, 1.32, -.42], R: [-.62, 1.36, -.40], fL: [.20, 1.10, .86, -.9, .2], fR: [-.20, 1.02, .84, -.9, -.2] }); b.fig({ x: -.05, y: 0, gy: 1.62, h: Math.PI / 2, p: lie, role: 'p', kit: { main: color, body: '#3a3d45' } }, cam, { sun, rim: .5 }); [['.dn1', a], ['.up1', b]].forEach(([k, q]) => { const c = box.querySelector(k); c.width = w; c.height = h; c.getContext('2d').drawImage(q.done(), 0, 0); });
  }

  act.pen = () => { const s = S(), n = PN.count(s); snd.page(); openSheet(`<article class="doc"><header><h2>順位の移り変わり</h2><p>優勝${n.v}回　日本一${n.j}回　Aクラス${n.a}回（${n.n}年のうち）</p></header>${chart()}</article>`); };

  // ---------- 晴れ舞台（球場で見る教え子） ----------
  // 1年に1人だけ：号外になる節目が先、なければ一軍の初出場（この年は、短いカットインの代わり）。安打や三振のない年と、サクサクのときは出さない
  let fieldEnd = null; const far = (a, b) => { const f = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), p = f(a), q = f(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  K.pickField = () => { const R = S().R, F = R.flash, ok = q => { const a = al(q.id), l = R.L.find(x => x.id === q.id); return a && l && (a.m === 'p' ? l.x.so > 0 : l.x.h > 0); }, q = F && (F.big.find(x => x.k !== 'fish' && ok(x)) || F.cut.find(x => x.k === 'debut' && ok(x))); R.fd = q ? { id: q.id, k: q.k, main: q.main } : 0; if (q && q.k === 'debut' && !fast()) F.cut.splice(F.cut.indexOf(q), 1); };
  const fieldHint = (a, x, k) => { const SH = root.CareerShot, big = k !== 'debut', side = (SH.dice(a.id, 50) < .5 ? -1 : 1) * (.27 + SH.dice(a.id, 70) * .2); if (a.m === 'p') { const fast1 = a.top === 'pow' || a.top === 'vel'; return { kind: fast1 ? 'fast' : 'brk', lv: big ? 2 : 1, side, kmh: Math.round(fast1 ? x.k : x.k * .84) }; } const fly = a.top === 'pow' && x.hr > 0, ang = fly ? 29 : 10, dist = fly ? 116 + Math.min(16, x.hr * .4) : 84; return { kind: fly ? 'fly' : 'line', lv: big ? 2 : 1, side, ang, dist: Math.round(dist), hang: Math.round(Math.sqrt(2 * dist * Math.tan(ang * Math.PI / 180) / 9.8) * 10.5) / 10 }; };
  const fieldRun = () => { const s = S(), q = s.R.fd, a = al(q.id), x = s.R.L.find(l => l.id === q.id).x, nm = a.tm || s.team, me = team(nm).color, foe = D.TEAMS.filter(t => t.name !== nm && far(t.color, me) > 130), box = $('#sv'); box.innerHTML = ''; root.CareerShot.play(box, a, { hint: fieldHint(a, x, q.k), at: { color: me, vs: foe[a.id % foe.length].color, time: 'night', fill: 1 }, sign: [nm, `${a.no2 || a.no || ''}　${a.nm}`], reduce, sound: snd, stop: f => { fieldEnd = f; } }).then(() => { fieldEnd = null; }); };
  V.field = () => {
    const s = S(), q = s.R.fd, a = al(q.id), x = s.R.L.find(l => l.id === q.id).x, p = a.m === 'p', place = `${a.y}年目に${pn(a.pref)}で見つけた${D.CATS[a.cat].name}`, h = { debut: p ? '一軍のマウンドに上がった' : '一軍の打席に立った', star: '一軍の主力になった' }[q.k] || (q.k === 'club' ? `${q.main}を達成した` : `${q.main}に輝いた`);
    put('教え子の晴れ舞台', `<section class="fld"><div class="sv" id="sv" role="img" aria-label="ネット裏から見た1球"></div><div class="mgh">${MG.alum(s, a, 'lg')}<h2>${esc(a.nm)}</h2><p>${h}</p></div><p class="nt">${place}。入団${x.t + 1}年目の今季は、${x.line}。</p>${btn('fieldBack', 'もう一度見る')}</section>`, { bar: btn('offNext', nextOf('field')[1], { main: 1, v: 'field' }) }); fieldRun();
  };
  act.fieldBack = () => { if (fieldEnd) return; snd.tap(); fieldRun(); };

  // ---------- オフの進み方 ----------
  // 教え子の一報 → 再採点 → 優勝 → 総集編 → 順位 → 教え子の成績 → 契約更改。サクサクのときは、再採点と優勝を短いカットインにする
  const NEXT = { field: '次へ', flash: '号外を読む', recheck: '次へ', champ: '次へ', season: '総集編へ', pennant: '順位を見る', stats: '教え子の成績へ', review: '契約更改へ' };
  const path = () => { const R = S().R, q = fast(), w = R.pn && (R.pn.r === 1 || R.pn.c === 3); return ['field', 'flash', 'recheck', 'champ', 'season', 'pennant', 'stats', 'review'].filter(k => (k === 'field' ? R.fd && !q : k === 'flash' ? R.flash && R.flash.big.length && !q : k === 'recheck' ? R.re && !q : k === 'champ' ? w && !q : k === 'pennant' ? R.pn && !w && !q : k === 'stats' ? R.L.length && !q : 1)); };
  function nextOf(v) { const L = path(), i = L.indexOf(v), k = i < 0 ? (v ? 'review' : L[0]) : L[i + 1] || 'review'; return [k, NEXT[k]]; }
  K.nextOf = nextOf; K.cuts = null;
  act.offNext = v => { if (fieldEnd) fieldEnd(); const k = nextOf(v)[0]; if (k === 'review') return act.review(); if (k === 'champ') { snd.crowd(); setTimeout(() => snd.bell(), 300); ga('career_champion'); } else if (k === 'recheck') { snd.page(); ga('career_recheck'); } else snd.page(); go(k, k === 'flash' ? { i: 0 } : {}); if (k === 'season' && K.cuts) { const f = K.cuts; K.cuts = null; f(); } };
  act.flashNext = () => { const n = K.arg.i + 1; if (n < S().R.flash.big.length) { snd.page(); go('flash', { i: n }); } else act.offNext('flash'); };
  // サクサクのとき：優勝と再採点を、カットインで見せる
  K.quickCuts = () => { const s = S(), R = s.R, o = [], ph = m => ({ photo: pic(`candidate/paper-${m === 'p' ? 'pitcher' : 'batter'}`), shot: m === 'p' ? 'pitcher' : 'batter' }), c = team(s.team).color; if (R.pn && (R.pn.r === 1 || R.pn.c === 3)) o.push({ kind: 'mine', color: c, ...ph('b'), kick: `${R.y}年目のペナント`, name: R.pn.c === 3 ? '日本一' : 'リーグ優勝', sub: `${esc(s.team)}　${R.pn.w}勝${R.pn.l}敗。主力の教え子は${R.pn.n}人`, ms: 1400, sound: snd.good }); if (R.re && al(R.re.id)) { const a = al(R.re.id); o.push({ kind: R.re.k === 'worry' ? 'lost' : 'mine', color: c, ...ph(a.m), kick: `${R.re.t + 1}年目の再採点`, name: a.nm, sub: `当時${a.pr.s}点（${a.pr.g}）→ ${R.re.s}点　${PR.big(R.re)}`, ms: 1400, sound: R.re.k === 'worry' ? snd.bad : snd.good }); } return o; };
  void SW;

  // ---------- 教え子カードの棚 ----------
  const pf = i => pn(i);
  act.cards = () => {
    const L = CD.list(), n = CD.count(); snd.page(); ga('career_cards'); openSheet(`<article class="doc hs0"><header><h2>教え子カードの棚</h2><p>偉業を残した教え子が、1枚になる。何度遊んでも、ここは消えない</p></header>${L.length ? `<p class="dxt"><b>${n.all}</b>枚　<span>UR ${n.UR}　SSR ${n.SSR}　SR ${n.SR}</span></p><div class="hg">${L.map(c => `<button type="button" data-a="card" data-v="${c.k}" aria-label="${esc(c.nm)}　${esc(c.why)}">${CD.front(c, 1)}</button>`).join('')}</div>` : '<p class="no">まだ、1枚もない。</p>'}<dl class="hr0"><div><dt>UR</dt><dd>2000安打・200勝・250セーブ</dd></div><div><dt>SSR</dt><dd>タイトル、または酷評（D・E）からの大逆転</dd></div><div><dt>SR</dt><dd>一軍の主力になった</dd></div></dl></article>`); const b = $('.hg'); if (b) { CD.fill(b); const t = root.CareerGL.state() === 'ok' ? '' : root.CareerGL.note(); if (t) b.insertAdjacentHTML('beforebegin', `<p class="nt">${t}</p>`); }
  };
  act.card = k => {
    const c = CD.get(k); if (!c) return; snd.good(); openSheet(`<article class="hv"><div class="hc r${c.rar}" tabindex="0" role="button" aria-label="カードの表"><div class="hti"><div class="hfl">${CD.front(c)}${CD.back(c, { pf })}</div></div></div><p class="nt c">なぞると傾く。押すと裏返る</p>${btn('cards', '棚にもどる')}</article>`, 'hvp'); CD.live($('.hc'), c, { reduce, sound: snd.page });
  };
  K.cardText = () => { const n = CD.count(); return n.all ? `${n.all}枚（UR ${n.UR}）` : 'まだ、1枚もない'; };
})(window);
