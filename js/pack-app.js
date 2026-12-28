// 高校野球パックの画面：選ぶ → 上のふちを切る → 1枚ずつめくる → 結果。図鑑・シェア・ランキング
// ・計算は pack-core、絵は pack-card、立体のパックは pack-3d、音は pack-sound、送受信は pack-rank
// ・5枚と得点は、ふちを切った時に決めて保存する。演出を飛ばしても、読み直しても、結果は変わらない
(function () {
  'use strict';
  const C = PackCore, K = PackCard, S = PackSound, $ = s => document.querySelector(s), KEY = 'dt9_pack_v1', SET = 'dt9_pack_set_v1', URL_ = 'https://dreamteam9.com/';
  const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), wait = ms => new Promise(r => setTimeout(r, ms)), reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const track = n => { if (typeof gtag === 'function') gtag('event', n); }, buzz = p => { try { if (S.on && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* 使えなくても続ける */ } };
  // 保存する物：got（引いた枚数）・n（開けたパック）・best（種類ごとの自己ベスト）・hist（新しい20パック）・day（今日の1パックを開けた日）
  let D = { v: 1, n: 0, got: {}, best: {}, hist: [], day: '', ...store.get(KEY, {}) }; const set = { on: true, nick: '', ...store.get(SET, {}) }; S.on = set.on;
  let kind = 'now', view = 'home', P = null, p3 = null, idx = null, busy = false, names = null, seq = 0; const files = {}, app = $('#app');
  const save = () => store.set(KEY, D), J = u => files[u] || (files[u] = fetch(u).then(r => { if (!r.ok) throw new Error('http-' + r.status); return r.json(); }).catch(e => { delete files[u]; throw e; }));
  const ready = { now: () => J('data/pack/index.json?v=5').then(d => { if (!C.size('now')) { idx = d; C.load('now', d); } }), old: () => ready.now().then(() => J('data/pack/legacy.json?v=5')).then(d => { if (!C.size('old')) C.load('old', d); }) }; ready.day = ready.now;
  const NOTE = { now: '野球部がある、いまの高校から5校', old: '休部・閉校した学校と、昔の校名から5校', day: '今日は、全員が同じ5校。1日1回' };
  const pz = p => String(p + 1).padStart(2, '0');
  // 引いた5校ぶんの詳細だけを読む
  async function detail(c) { if (c.st) return C.get('old', c.id) || {}; try { return (await J(`data/pack/p${pz(c.p)}.json?v=5`))[c.id] || {}; } catch (e) { return {}; } }
  const comOf = p => { const m = idx && idx.com[p]; return m ? [m.t, m.top].filter(Boolean).join('。') : ''; };
  async function full(c) { if (c.d) return c; const d = await detail(c); Object.defineProperty(c, 'd', { value: d, enumerable: false, configurable: true }); if (c.st) ['nn', 'end', 'yr', 'note'].forEach(k => { if (d[k]) Object.defineProperty(c, k, { value: d[k], enumerable: false, configurable: true }); }); return c; }
  const paint = async (cv, c, rar, hide) => { await full(c); return K.face(cv, c, { rar, d: c.d, com: comOf(c.p), pref: K.NAMES[c.p], hide }); };

  const btn = (a, l, s = '', c = '', x = '') => `<button type="button" class="bt ${c}" data-a="${a}" ${x}><b>${l}</b>${s ? `<small>${s}</small>` : ''}</button>`;
  function head(t, back) { return `<header class="hd">${back ? `<button type="button" class="ic" data-a="${back}" aria-label="戻る"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>` : '<a class="ic" href="/" aria-label="AIドラフトのトップへ"><svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7M6 10v9h12v-9"/></svg></a>'}<h1>${t}</h1><button type="button" class="ic" data-a="sound" aria-label="${S.on ? '音を消す' : '音を出す'}"><svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10z"/>${S.on ? '<path d="M16 9a4 4 0 010 6M18.500 6.500a8 8 0 010 11"/>' : '<path d="M17 10l4 4M21 10l-4 4"/>'}</svg></button></header>`; }
  function show(v, html) { view = v; seq++; document.body.dataset.view = v; document.body.dataset.kind = kind; app.innerHTML = html; window.scrollTo(0, 0); }

  // ---------- はじめの画面 ----------
  async function home() {
    const today = C.dayOf(), done = kind === 'day' && D.day === today; kill();
    show('home', `${head('高校野球パック')}<div class="stage" id="stage"><div class="ld">パックを並べています</div></div>
      <div class="seg" role="tablist">${[['now', '通常'], ['old', '復刻'], ['day', '今日の1パック']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === kind}" data-a="kind" data-v="${k}">${l}</button>`).join('')}</div>
      <p class="nt">${NOTE[kind]}</p>
      ${done ? btn('again', '今日の結果を見る', '次は明日', 'main') : btn('pick', 'このパックを開ける', '横に回して、好きな1つを選べる', 'main')}
      <div class="rw">${btn('book', '図鑑', `${Object.keys(D.got).length}校`)}${btn('rank', 'ランキング', D.best[kind] ? `自己ベスト ${D.best[kind].total}` : '自己ベスト なし')}${btn('odds', '出やすさ', '決まり')}</div>
      <p class="ft">学校名・出場数・OBは、Wikipedia（日本語版）の記事をもとに作成。出場数は2025年夏（第107回）まで、OBの実績は2026年12月時点。学校・連盟とは関係ありません</p>`);
    const my = seq; ready[kind]().then(() => { if (my === seq) stage(); }).catch(() => { if (my === seq) $('#stage').innerHTML = '<div class="ld">学校の一覧を読み込めませんでした。時間をおいて、もう一度開いてください</div>'; });
  }
  function kill() { if (p3) { p3.dispose(); p3 = null; } }
  async function stage() {
    const host = $('#stage'), my = seq; if (!host) return;
    const flat = async () => { kill(); const cv = await K.pack(kind); if (my !== seq) return; host.innerHTML = ''; cv.className = 'flat'; host.appendChild(cv); cv.onclick = () => act.pick(); };
    if (!Pack3D.can() || reduced()) return flat();
    try { const q = await Pack3D.open(host, { onPick: () => act.pick(), onCut, onOpen, onTap: () => hint(), onLost: flat }); if (my !== seq) { q.dispose(); return; } p3 = q; await p3.setKind(kind); if (my === seq) { const l = host.querySelector('.ld'); if (l) l.remove(); } } catch (e) { flat(); }
  }
  // ---------- 開ける ----------
  function onCut(p, x) { if (p > 0) S.cut(p); const h = $('#cut'); if (h) { h.style.setProperty('--p', p); h.classList.toggle('on', p > 0); } }
  function hint() { const h = $('#cut'); if (h) { h.classList.remove('nudge'); void h.offsetWidth; h.classList.add('nudge'); } }
  async function openView() {
    if (busy) return; busy = true; const my = ++seq; view = 'cut'; document.body.dataset.view = 'cut'; S.slide(); try { await ready[kind](); } catch (e) { busy = false; return; }
    if (p3) { await p3.pickOne(); const y = p3.cutLine(); if (my === seq) $('#stage').insertAdjacentHTML('beforeend', `<div id="cut" class="cut" style="top:${y}px"><i></i><p>上のふちを、横になぞって切る</p></div>${btn('cutNow', '切って開ける', '', 'thin')}`); busy = false; } else { busy = false; onOpen(); }
  }
  // ここで5枚が決まる。先に保存してから、演出に入る
  function decide() {
    const today = C.dayOf(), seed = kind === 'day' ? C.daySeed(today) : (crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 4294967296)); P = C.draw(kind, seed); P.kind = kind; P.day = today; P.fresh = P.cards.map(c => !D.got[c.id]); P.old = (D.best[kind] || {}).total || 0;
    D.n++; P.cards.forEach(c => { D.got[c.id] = (D.got[c.id] || 0) + 1; }); const lite = { k: kind, s: P.seed, t: P.total, d: today }; if (P.total > P.old) { D.best[kind] = { total: P.total, seed: P.seed, day: today }; P.isBest = true; } D.hist.unshift(lite); D.hist.length = Math.min(20, D.hist.length); if (kind === 'day') D.day = today; save(); track(`pack_open_${kind}`); return P;
  }
  async function onOpen() {
    if (busy) return; busy = true; const h = $('#cut'); if (h) h.classList.add('gone'); const q = $('.bt.thin'); if (q) q.remove(); decide(); S.tear(); buzz(30); P.cards.forEach(c => full(c)); const warm = K.mk(1, 1); K.back(warm, kind === 'old');
    if (p3) await p3.tear(); busy = false; reveal();
  }
  // ---------- 1枚ずつめくる ----------
  let R = null; // { i, st: 'back'|'show'|'ready', hurry }
  function reveal() {
    kill(); show('open', `<div class="rv ${kind}" id="rv"><button type="button" class="sk" data-a="skip">全部めくる</button><div class="dk" id="deck"></div><div class="tb" id="thumbs">${P.cards.map(() => '<i></i>').join('')}</div><p class="tip" id="tip">カードを押して、めくる</p></div>`); R = { i: -1 }; next();
  }
  const cardEl = i => { const e = document.createElement('div'); e.className = 'cd'; e.innerHTML = '<div class="in"><canvas class="b"></canvas><div class="f"><canvas></canvas><div class="holo"></div></div></div>'; K.back(e.querySelector('.b'), kind === 'old'); e.dataset.i = i; return e; };
  function next() {
    R.i++; const d = $('#deck'); if (!d) return; if (R.i >= 5) { result(); return; }
    if (!R.i) { for (let k = 4; k >= 0; k--) { const e = cardEl(k); e.style.setProperty('--k', k); d.appendChild(e); } }
    [...d.children].forEach(e => e.style.setProperty('--k', e.dataset.i - R.i)); R.st = 'back'; R.fast = false; const c = P.cards[R.i]; $('#tip').textContent = R.i === 4 ? '最後の1枚' : 'カードを押して、めくる'; $('#rv').classList.toggle('last', R.i === 4);
    R.el = d.querySelector(`[data-i="${R.i}"]`); R.pre = paint(R.el.querySelector('.f canvas'), c, c.display, true); // はじめの段だけを描いておく。確定の段は、まだ画面のどこにも置かない
  }
  const pause = async (ms, my) => { const t = Date.now(); while (Date.now() - t < ms) { if (my !== seq) throw 0; if (R.fast) return; await wait(Math.min(40, ms)); } if (my !== seq) throw 0; };
  async function flip() {
    const my = seq, c = P.cards[R.i], e = R.el, cv = e.querySelector('.f canvas'), rv = $('#rv'); R.st = 'show'; $('#tip').textContent = '';
    try {
      await R.pre; if (my !== seq) return; if (R.i === 4 && !R.fast) { rv.classList.add('dim'); S.think(0); await pause(520, my); S.think(2); await pause(420, my); rv.classList.remove('dim'); }
      S.flip(); e.classList.add('open'); setHolo(e, c.display, c); await pause(520, my); const ob = (c.d && c.d.ob || []).length;
      if (ob) { for (let k = 0; k < (R.i === 4 || c.final - c.display > 1 ? 3 : 2); k++) { S.think(k); await pause(270, my); } }
      for (let r = c.display + 1; r <= c.final; r++) { // 1段ずつ：暗くなって、力をためて、変わる
        const k = r - c.display; rv.classList.add('dim'); e.classList.add('charge'); e.style.setProperty('--c', (kind === 'old' ? ['', '#a8874f', '#b98a2c', '#e0a94a', '#f0c45a'] : ['', '#8fa9c4', '#4f86d8', '#f0a21c', '#ff8a3c'])[r]); S.think(2 + k); buzz([12, 40, 18]); await pause(kind === 'old' ? 760 : 560 + k * 130, my);
        await paint(cv, c, r, r < c.final); if (my !== seq) return; setHolo(e, r, c); e.classList.remove('charge', 'pop'); void e.offsetWidth; e.classList.add('pop'); S.up(r); buzz(r >= 3 ? [40, 30, 80] : 30); if (r === 4) { S.siren(); S.crowd(1); } else if (r === 3) S.crowd(.6); rv.classList.remove('dim'); await pause(r === c.final ? 520 : 380, my);
      }
      if (c.final === c.display && ob) { await paint(cv, c, c.final, false); if (my !== seq) return; } if (c.final === c.display && c.final >= 3) { S.up(c.final); e.classList.add('pop'); if (c.final === 4) { S.siren(); S.crowd(1); } }
    } catch (x) { if (x) throw x; return; }
    if (my !== seq) return; rv.classList.remove('dim'); e.classList.remove('charge'); R.st = 'ready'; $('#tip').textContent = R.i < 4 ? '押すと、次のカードへ' : '押すと、結果へ'; thumb(R.i);
  }
  function setHolo(e, r, c) { const h = e.querySelector('.holo'); h.className = `holo r${r}${c.st ? ' old' : ''}`; e.dataset.r = r; }
  async function thumb(i) { const t = $('#thumbs'), c = P.cards[i]; if (!t) return; const cv = K.mk(1, 1); await paint(cv, c, c.final, false); if (t.children[i]) { t.children[i].innerHTML = ''; t.children[i].appendChild(cv); t.children[i].className = `on r${c.final}`; } }
  async function tapCard() { if (!R) return; if (R.st === 'back') flip(); else if (R.st === 'show') R.fast = true; else if (R.st === 'ready') { R.st = 'move'; S.slide(); R.el.classList.add('off'); const my = seq; await wait(reduced() ? 0 : 210); if (my !== seq) return; R.el.remove(); next(); } }
  // ---------- 結果 ----------
  async function result() {
    R = null; const B = C.band(kind, P.total), b = C.bestOf(P), my = seq + 1, st = Math.round(P.cards.reduce((a, c) => a + c.pts, 0) * 10) / 10;
    show('result', `${head(P.god ? (kind === 'old' ? '伝説パック' : 'ゴッドパック') : '開封の結果', 'home')}<div class="five">${P.cards.map((c, i) => `<button type="button" data-a="zoom" data-v="${i}" class="r${c.final}" aria-label="${esc(c.n)}を大きく見る"><canvas></canvas>${P.fresh[i] ? '<em>初</em>' : ''}</button>`).join('')}</div>
      <section class="sc"><p class="lb">合計</p><p class="tt" id="tot">0</p><p class="bd">${B.n}${B.top ? `<small>10万パックで比べると、上位${B.top}%</small>` : ''}</p>${P.isBest ? `<p class="nb">自己ベスト更新${P.old ? `<small>前は ${P.old}</small>` : ''}</p>` : `<p class="nb off">自己ベスト ${D.best[kind].total}</p>`}</section>
      <ul class="cl"><li><span>5枚の得点</span><b>${st}</b></li>${P.combo.map(c => `<li><span>${c.n}${c.d ? `<small>${c.d}</small>` : ''}</span><b>+${c.p}</b></li>`).join('')}</ul>
      <p class="nt">一番光った1枚は、<b>${esc(b.n)}</b>（${C.RAR[b.final]}・${b.pts}）${b.title ? `。${b.title}` : ''}</p>
      ${kind === 'day' ? btn('home', 'ほかのパックを開ける', '', 'main') : btn('more', 'もう1パック開ける', '', 'main')}<div class="rw">${btn('share', 'シェア')}${btn('rank', 'ランキング')}${btn('book', '図鑑')}</div>`);
    [...document.querySelectorAll('.five canvas')].forEach((cv, i) => paint(cv, P.cards[i], P.cards[i].final, false)); const t = $('#tot'), T = P.total, n = reduced() ? 1 : 26; for (let i = 1; i <= n; i++) { if (my !== seq) return; t.textContent = (T * i / n).toFixed(1).replace(/\.0$/, ''); if (n > 1) { if (i % 2) S.count(); await wait(26); } } S.done();
  }
  // 甲子園の成績の内訳
  const record = a => (a ? [[a[0] + a[1], `優勝${a[0] + a[1]}回（${[a[0] && `夏${a[0]}`, a[1] && `春${a[1]}`].filter(Boolean).join('・')}）`], [a[2], `準優勝${a[2]}回`], [a[3], `ベスト4 ${a[3]}回`], [a[4], `ベスト8 ${a[4]}回`]].filter(x => x[0]).map(x => x[1]).join('、') : '');
  // 大きく見る
  function zoom(c) {
    const o = document.createElement('div'); o.className = 'zm'; o.dataset.a = 'close'; o.innerHTML = `<div class="cd open big" data-r="${c.final}"><div class="in"><div class="f"><canvas></canvas><div class="holo r${c.final}${c.st ? ' old' : ''}"></div></div></div></div><div class="ob" id="obs"></div><button type="button" class="bt thin" data-a="close"><b>閉じる</b></button>`; document.body.appendChild(o);
    paint(o.querySelector('canvas'), c, c.final, false).then(() => { const d = c.d; $('#obs').innerHTML = `<p>${esc(d.f || c.n)}${c.note ? `<small>${esc(c.note)}</small>` : ''}</p>${c.win ? `<p class="win"><b>甲子園の成績 +${c.win}</b><small>${esc(record(d.a))}</small></p>` : ''}${(d.ob || []).slice(3).map(p => `<span>${esc(p[0])}<small>${esc(p[3])}</small></span>`).join('')}${((c.st ? d.m : d.n) || 0) > 5 ? `<span><small>ほか${(c.st ? d.m : d.n) - 5}人</small></span>` : ''}${d.ph ? `<p class="cr">写真：<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(d.ph[3].replace(/ /g, '_'))}" target="_blank" rel="noopener nofollow">${esc(d.ph[1])}</a>／${K.LIC[d.ph[2]][1] ? `<a href="${K.LIC[d.ph[2]][1]}" target="_blank" rel="noopener nofollow license">${K.LIC[d.ph[2]][0]}</a>` : K.LIC[d.ph[2]][0]}。切り抜いて、枠と文字を重ねています</p>` : ''}`; }); tiltOn(o.querySelector('.cd'));
  }
  function tiltOn(e) { const f = ev => { const p = ev.touches ? ev.touches[0] : ev, b = e.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (p.clientX - b.left) / b.width * 2 - 1)), y = Math.max(-1, Math.min(1, (p.clientY - b.top) / b.height * 2 - 1)); e.style.setProperty('--ry', `${x * 16}deg`); e.style.setProperty('--rx', `${-y * 12}deg`); e.style.setProperty('--mx', `${50 + x * 45}%`); e.style.setProperty('--my', `${50 + y * 45}%`); }; e.addEventListener('pointermove', f); e.addEventListener('pointerleave', () => ['--rx', '--ry', '--mx', '--my'].forEach(k => e.style.removeProperty(k))); }
  // ---------- 図鑑 ----------
  async function book(p) {
    kill(); await ready.old().catch(() => 0); const now = C.all('now'), old = C.all('old'), has = L => L.filter(x => D.got[x.id]).length, pc = (a, b) => (b ? Math.floor(a / b * 1000) / 10 : 0);
    if (p === undefined || p === null) { const by = Array.from({ length: 47 }, (_, i) => now.filter(x => x.p === i)); show('book', `${head('図鑑', 'home')}<section class="bk"><p><b>${has(now)}</b><small>／${now.length}校</small></p><p class="bar"><i style="width:${pc(has(now), now.length)}%"></i></p><p class="nt">いまの学校 ${pc(has(now), now.length)}%・復刻 ${has(old)}／${old.length}・開けたパック ${D.n}</p></section>${btn('pref', '復刻の棚', `${has(old)}／${old.length}`, 'wide', 'data-v="old"')}<div class="pf">${by.map((L, i) => `<button type="button" data-a="pref" data-v="${i}" style="--p:${pc(has(L), L.length)}%"><b>${K.NAMES[i]}</b><small>${has(L)}／${L.length}</small></button>`).join('')}</div>`); return; }
    const o = p === 'old', L = (o ? old : now.filter(x => x.p === +p)).map(x => ({ x, c: C.cardOf(x), g: D.got[x.id] || 0 })).sort((a, b) => !!b.g - !!a.g || b.c.final - a.c.final || b.c.pts - a.c.pts), g = L.filter(x => x.g);
    show('book', `${head(o ? '復刻の棚' : K.NAMES[p], 'book')}<p class="nt">${g.length}／${L.length}校。まだ引いていない学校は、段だけが見えます</p><div class="ls">${L.slice(0, 400).map(({ x, c, g }) => (g ? `<button type="button" class="r${c.final}${o ? ' old' : ''}" data-a="own" data-v="${x.id}"><i>${C.RAR[c.final]}</i><b>${esc(x.n)}</b><small>${g > 1 ? `${g}枚` : ''}</small></button>` : `<span class="r${c.final}"><i>${C.RAR[c.final]}</i><b>？</b></span>`)).join('')}</div>`);
  }
  // ---------- 出やすさ ----------
  function odds() {
    const t = C.T; sheet('出やすさと、得点の決まり', `<table><tr><th></th>${C.RAR.map(r => `<th>${r}</th>`).join('')}</tr>${[['1・2枚目', t.odds[0]], ['3枚目', t.odds[2]], ['4枚目', t.odds[3]], ['5枚目', t.odds[4]], ['復刻', t.old]].map(([n, L]) => `<tr><th>${n}</th>${L.map(v => `<td>${v}%</td>`).join('')}</tr>`).join('')}</table>
      <p>はじめの段は、甲子園の出場数（春と夏の合計）で決まります。C 0回・U 1〜4回・R 5〜11回・SR 12〜24回・UR 25回から。</p><p>プロに進んだOBの実績で、1〜2段上がることがあります。レジェンド24点・タイトルか球宴10点・主力4点・プロ入り1点で、2人目からは半分ずつに減らして足します。人数が多いだけではURになりません。</p>
      <p>甲子園の成績にも点がつきます。1回ごとに、優勝${t.win[0]}点・準優勝${t.win[1]}点・ベスト4 ${t.win[2]}点・ベスト8 ${t.win[3]}点。はじめての優勝は、さらに${t.first}点。</p><p>得点＝出場数＋OBの点＋成績の点。甲子園に出ていない学校はOBの点が${t.mulZero}倍、復刻は全体が${t.mulOld}倍。同じ県がそろうなど、組み合わせの加点もあります。</p><p>${t.god * 100}%の割合で、5枚とも強い特別なパックが出ます。</p>`);
  }
  function sheet(t, h) { const o = document.createElement('div'); o.className = 'sh'; o.innerHTML = `<div class="bg" data-a="close"></div><div class="bx" role="dialog" aria-modal="true" aria-label="${t}"><h2>${t}</h2>${h}<button type="button" class="bt thin" data-a="close"><b>閉じる</b></button></div>`; document.body.appendChild(o); return o; }
  // ---------- ランキング ----------
  async function rank() {
    const k = kind, b = D.best[k], my = seq, o = sheet('ランキング', `<div class="seg s3">${[['now', '通常'], ['old', '復刻'], ['day', '今日']].map(([v, l]) => `<button type="button" aria-selected="${v === k}" data-a="rk" data-v="${v}">${l}</button>`).join('')}</div><section class="me">${b ? `<p>自己ベスト<b>${b.total}</b><small>${C.band(k, b.total).n}・${b.day.slice(5).replace('-', '/')}</small></p>` : '<p>まだ、開けていません</p>'}</section><div id="rkIn"></div><div id="rkL"><p class="nt">${PackRank.ready ? '読み込んでいます' : '全国ランキングは準備中です。いまは、この端末の自己ベストと、10万パックの中での位置を出しています'}</p></div>`);
    if (b && PackRank.ready) $('#rkIn').innerHTML = `<label>ニックネーム<input id="nick" maxlength="10" value="${esc(set.nick)}" autocomplete="off"></label><p class="er" id="nkE" role="alert"></p>${btn('send', '自己ベストを登録する', '送るのは、名前・合計・引いた5校だけ', 'main')}`;
    if (!PackRank.ready) return; const T = await PackRank.top(k); if (!o.isConnected) return; $('#rkL').innerHTML = T && T.list ? `<ol class="tp">${T.list.slice(0, 100).map(x => `<li><b>${esc(x.nick)}</b><span>${Number(x.total) || 0}</span></li>`).join('')}</ol>` : '<p class="nt">いまは、つながりません。自己ベストは、この端末に残っています</p>';
  }
  // ---------- シェア ----------
  const bestP = () => P || (D.hist[0] && Object.assign(C.draw(D.hist[0].k, D.hist[0].s), { kind: D.hist[0].k }));
  function shareText(Q) { const b = C.bestOf(Q), B = C.band(Q.kind, Q.total); return `【高校野球パック】${{ now: '通常パック', old: '復刻パック', day: '今日の1パック' }[Q.kind]}を開封\n合計 ${Q.total}（${B.n}${B.top ? `・上位${B.top}%` : ''}）\n一番光った1枚：${b.n}（${C.RAR[b.final]}・甲子園${b.kos}回）${b.title ? `\n${b.title}` : ''}\n※出場数は2025年夏（第107回）まで\n${URL_}`; }
  async function shareImage(Q) {
    const W = 1200, H = 1200, cv = K.mk(W, H), g = cv.getContext('2d'), old = Q.kind === 'old', ink = old ? '#f3dfae' : '#14223d', B = C.band(Q.kind, Q.total), L = Q.cards.slice().sort((a, b) => b.final - a.final || b.pts - a.pts);
    g.fillStyle = K.grad(g, 0, 0, 0, H, old ? ['#2b2118', '#0e0a07'] : ['#cfe9fa', '#ffffff', '#dfeaf2']); g.fillRect(0, 0, W, H); K.text(g, '高校野球パック', 56, 92, { size: 54, max: 520, c: ink }); K.text(g, { now: '通常パック', old: '復刻パック', day: '今日の1パック' }[Q.kind], 56, 138, { size: 30, max: 400, w: 700, c: ink });
    K.text(g, String(Q.total), W - 56, 128, { size: 118, max: 420, a: 'right', c: old ? '#f0c45a' : '#c8311f' }); K.text(g, `合計・${B.n}${B.top ? `（上位${B.top}%）` : ''}`, W - 56, 176, { size: 30, max: 520, a: 'right', w: 700, c: ink });
    const put = async (c, x, y, w) => { const f = K.mk(1, 1); await paint(f, c, c.final, false); g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 26; g.shadowOffsetY = 12; g.drawImage(f, x, y, w, w * 880 / 630); g.restore(); };
    await put(L[0], 50, 220, 560); for (let i = 1; i < 5; i++) await put(L[i], 636 + (i - 1) % 2 * 262, 220 + Math.floor((i - 1) / 2) * 358, 244); K.text(g, `一番光った1枚　${L[0].n}`, 56, 1072, { size: 38, max: 760, c: ink }); K.text(g, Q.combo.map(c => c.n).join('・') || L[0].title || '', 56, 1118, { size: 26, max: 760, w: 700, c: ink }); K.text(g, '出場数は2025年夏（第107回）まで', 56, 1162, { size: 22, max: 600, w: 600, c: ink }); K.text(g, 'dreamteam9.com', W - 56, 1162, { size: 32, max: 340, a: 'right', c: ink }); return cv;
  }
  async function share() { const Q = bestP(); if (!Q) return; const o = sheet('シェア', '<img id="shImg" alt="開封の結果の画像"><div class="rw"><button type="button" class="bt" data-a="imgSave"><b>画像を保存</b></button><button type="button" class="bt main" data-a="postX"><b>Xに投稿</b></button></div><button type="button" class="bt thin" data-a="copy"><b>文をコピー</b></button>'); const cv = await shareImage(Q); if (o.isConnected) $('#shImg').src = cv.toDataURL('image/jpeg', .9); }

  let toastT = 0; function toast(t) { let e = $('#toast'); if (!e) { e = document.createElement('p'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); } e.textContent = t; e.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { e.className = ''; }, 2400); }
  const close = () => { const L = document.querySelectorAll('.sh,.zm'); if (L.length) L[L.length - 1].remove(); };
  const act = {
    home, kind(v) { kind = v; S.tap(); home(); }, sound() { S.on = !S.on; set.on = S.on; store.set(SET, set); if (view === 'home') home(); else { const h = $('.hd'); if (h) h.outerHTML = head($('.hd h1').textContent, h.querySelector('[data-a]').dataset.a === 'sound' ? '' : h.querySelector('[data-a]').dataset.a); } },
    pick() { if (view === 'home') { if (kind === 'day' && D.day === C.dayOf()) { act.again(); return; } openView(); } }, cutNow() { if (view === 'cut') { onCut(1, 0); onOpen(); } }, more() { home(); }, again() { ready.day().then(() => { P = C.draw('day', C.daySeed(C.dayOf())); P.kind = 'day'; P.fresh = P.cards.map(() => false); P.old = 0; result(); }); },
    skip() { if (!P) return; seq++; S.tear(); if (P.cards.some(c => c.final === 4)) { S.siren(.7); S.crowd(.8); } result(); }, zoom(v) { S.tap(); zoom(P.cards[+v]); }, own(v) { const old = v.startsWith('legacy_'); S.tap(); zoom(C.cardOf(C.get(old ? 'old' : 'now', v))); },
    book() { S.tap(); book(); }, pref(v) { S.tap(); book(v); }, odds() { S.tap(); odds(); }, rank() { S.tap(); rank(); }, rk(v) { close(); kind = v; if (view === 'home') home(); rank(); }, close, share() { S.tap(); track('pack_share'); share(); },
    async send() { const n = $('#nick').value.trim(); if (!names) { try { const d = await J('data/gacha-players.json'); names = PickCardSafety.buildRealNameSet(d.realNames || []); } catch (e) { names = new Set(); } } const e = PackRank.nick(n, names); if (e) { $('#nkE').textContent = e; return; } if (PackRank.left()) { $('#nkE').textContent = `あと${PackRank.left()}秒たつと、もう一度送れます`; return; } set.nick = n; store.set(SET, set); const b = D.best[kind], Q = Object.assign(C.draw(kind, b.seed), { kind }); try { const r = await PackRank.send(Q, n, b.day); track('pack_rank_send'); close(); toast(r && r.rank ? `登録しました。いま${r.rank}位` : '登録しました'); } catch (x) { $('#nkE').textContent = '送れませんでした。自己ベストは、この端末に残っています'; } },
    async imgSave() { const u = $('#shImg').src; track('pack_image_save'); try { const b = await (await fetch(u)).blob(), f = new File([b], 'koukou-yakyu-pack.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = u; a.download = 'koukou-yakyu-pack.jpg'; a.click(); },
    postX() { track('pack_share_x'); window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText(bestP()))}`, '_blank', 'noopener,noreferrer'); }, copy() { if (navigator.clipboard) navigator.clipboard.writeText(shareText(bestP())).then(() => toast('コピーしました')).catch(() => 0); }
  };
  document.addEventListener('click', e => { S.init(); const b = e.target.closest('[data-a]'); if (b) { if (b.classList.contains('zm') && e.target.closest('.cd')) return; act[b.dataset.a](b.dataset.v); return; } if (view === 'open' && e.target.closest('.rv')) tapCard(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); else if ((e.key === 'Enter' || e.key === ' ') && view === 'open' && !e.target.closest('button')) { e.preventDefault(); tapCard(); } });
  document.addEventListener('pointermove', e => { const c = R && R.el; if (c && R.st === 'ready') { const b = c.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - b.left) / b.width * 2 - 1)), y = Math.max(-1, Math.min(1, (e.clientY - b.top) / b.height * 2 - 1)); c.style.setProperty('--ry', `${x * 12}deg`); c.style.setProperty('--rx', `${-y * 9}deg`); c.style.setProperty('--mx', `${50 + x * 45}%`); c.style.setProperty('--my', `${50 + y * 45}%`); } });
  // 確かめ用（確認ページだけ）：決めたシードのパックを開ける
  if (document.body.dataset.test) window.PackApp = { get P() { return P; }, get R() { return R; }, get view() { return view; }, get kind() { return kind; }, get data() { return D; }, get p3() { return p3; }, act, shareText, bestP, openSeed(k, s) { kind = k; return ready[k]().then(() => { const f = C.draw; C.draw = q => f(q, s); decide(); C.draw = f; reveal(); }); } };
  home();
})();
