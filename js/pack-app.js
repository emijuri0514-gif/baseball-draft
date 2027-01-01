// 高校野球パックの画面：選ぶ → 上のふちを切る → 1枚ずつめくる → 結果。図鑑・出やすさ・ランキング・シェアは pack-panels
// ・計算は pack-core、絵は pack-card、立体のパックは pack-3d、音は pack-sound、送受信は pack-rank
// ・5枚と得点は、ふちを切った時に決めて保存する。演出を飛ばしても、読み直しても、結果は変わらない
(function () {
  'use strict';
  const C = PackCore, K = PackCard, S = PackSound, $ = s => document.querySelector(s), KEY = 'dt9_pack_v1', SET = 'dt9_pack_set_v1', URL_ = 'https://dreamteam9.com/', V = '33';
  // 保存の決まり（型と範囲）。違う所だけ、読む時は初期値に、書く時は前の値のままにする
  const g = SaveGuard, KD = /^(now|old|mei|day)$/, DAY = /^(\d{4}-\d\d-\d\d)?$/, many = g.int(0, 1e7), seed = g.int(0, 4294967295), day = g.str(10, '', DAY), SIG = g.str(400), HIT = { total: g.num(0, 1e6), seed, day };
  const RULES = {
    [KEY]: g.obj({ v: g.one([1]), ver: g.int(0, 1e4), n: many, got: g.map(g.int(1, 1e7, 1), /^(j?[0-9a-f]{6}|legacy_[0-9a-z]{1,16})$/), best: g.map(g.obj(HIT, ['total', 'seed']), KD), hist: g.list(g.obj({ k: g.one(['now', 'old', 'mei', 'day']), s: seed, t: g.num(0, 1e6), d: day }, ['k', 's', 't', 'd']), 20), day, next: g.map(seed, KD), sig: g.map(SIG, KD), reg: g.map(g.obj({ ...HIT, sig: SIG }, ['total', 'seed', 'day', 'sig']), KD), sent: g.map(g.obj({ nick: g.str(40), total: g.num(0, 1e6), seed, at: g.num(0, 1e14) }, ['total', 'seed']), KD) }),
    [SET]: g.obj({ on: g.bool(true), nick: g.str(40), pace: (v, d, c, p) => (v === undefined ? d : g.one(['full', 'short', 'auto'])(v, d, c, p)), pid: (v, d, c, p) => (v === undefined ? d : g.str(80, '', /^[\w-]{8,80}$/)(v, d, c, p) || undefined) })
  };
  const store = { set: (k, v) => g.write(k, RULES[k], v).ok }, isSig = o => !o || !!o.sig;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), wait = ms => new Promise(r => setTimeout(r, ms)), reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const track = n => { if (typeof gtag === 'function') gtag('event', n); }, buzz = p => { try { if (S.on && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* 使えなくても続ける */ } };
  // 保存する物：got（引いた枚数）・n（開けたパック）・best（種類ごとの自己ベスト）・hist（新しい20パック）・day（今日の1パックを開けた日）
  const had = g.read(KEY, RULES[KEY]), D = had.v; if (!isSig(had.raw)) D.next = {}; if (D.ver !== C.VER) { D.ver = C.VER; D.best = {}; D.hist = []; D.next = {}; D.sig = {}; D.reg = {}; D.sent = {}; } /* 出やすさの決まりが変わったら、図鑑だけを残す */ const set = g.read(SET, RULES[SET]).v;
  // ほかのタブで開けた分を取り込む（古い中身で上書きして、図鑑を減らさないため）
  const sync = () => { const r = g.read(KEY, RULES[KEY]); if (!r.none && r.v.ver === C.VER) Object.assign(D, r.v); }; addEventListener('storage', e => { if (e.key === KEY) sync(); }); addEventListener('pageshow', e => { if (e.persisted) sync(); });
  S.on = set.on;
  let kind = 'now', view = 'home', P = null, p3 = null, idx = null, busy = false, seq = 0; const files = {}, app = $('#app');
  const save = () => store.set(KEY, D), J = u => files[u] || (files[u] = fetch(u).then(r => { if (!r.ok) throw new Error('http-' + r.status); return r.json(); }).catch(e => { delete files[u]; throw e; }));
  const ready = { now: () => J(`data/pack/index.json?v=${V}`).then(d => { if (!C.size('now')) { idx = d; C.load('now', d); } }), old: () => ready.now().then(() => J(`data/pack/legacy.json?v=${V}`)).then(d => { if (!C.size('old')) C.load('old', d); }) }; ready.day = ready.mei = ready.now;
  const NAME = { now: '通常パック', old: '復刻パック', mei: '名門パック', day: '今日の1パック' }, SHORT = { now: '通常', old: '復刻', mei: '名門', day: '今日' }, W = PackReward, NOTE = { mei: '甲子園に5回以上出た学校だけの5校', now: '野球部がある、いまの高校から5校', old: '休部・閉校した学校と、昔の校名から5校', day: '今日は、全員が同じ5校。1日1回' };
  const pz = p => String(p + 1).padStart(2, '0');
  // 引いた5校ぶんの詳細だけを読む
  async function detail(c) { if (c.st) return C.get('old', c.id) || {}; try { return (await J(`data/pack/p${pz(c.p)}.json?v=${V}`))[c.id] || {}; } catch (e) { return {}; } }
  const comOf = p => { const m = idx && idx.com[p]; return m ? [m.t, m.top].filter(Boolean).join('。') : ''; };
  async function full(c) { if (c.d) return c; const d = await detail(c); Object.defineProperty(c, 'd', { value: d, enumerable: false, configurable: true }); if (c.st) ['nn', 'end', 'yr', 'note'].forEach(k => { if (d[k]) Object.defineProperty(c, k, { value: d[k], enumerable: false, configurable: true }); }); return c; }
  const paint = async (cv, c, rar, hide, seen) => { await full(c); await K.face(cv, c, { rar, d: c.d, com: comOf(c.p), say: c.say || (c.d.x || [])[0] || '', say2: C.fact2(c, c.say || (c.d.x || [])[0]), pref: K.NAMES[c.p], hide, seen }); PackFoil.touch(cv); return cv; };
  const count = L => L.filter(x => D.got[x.id]).length, mine = () => Object.keys(D.got).length;

  const btn = (a, l, s = '', c = '', x = '') => `<button type="button" class="bt ${c}" data-a="${a}" ${x}><b>${l}</b>${s ? `<small>${s}</small>` : ''}</button>`;
  const snd = () => `<button type="button" class="ic" data-a="sound" aria-label="${S.on ? '音を消す' : '音を出す'}"><svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10z"/>${S.on ? '<path d="M16 9a4 4 0 010 6M18.500 6.500a8 8 0 010 11"/>' : '<path d="M17 10l4 4M21 10l-4 4"/>'}</svg></button>`;
  function head(t, back) { return `<header class="hd">${back ? `<button type="button" class="ic" data-a="${back}" aria-label="戻る"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>` : '<a class="ic" href="/" aria-label="AIドラフトのトップへ"><svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7M6 10v9h12v-9"/></svg></a>'}<h1>${t}</h1>${snd()}</header>`; }
  function show(v, html) { view = v; seq++; document.body.dataset.view = v; document.body.dataset.kind = kind; app.innerHTML = html; if (window.PackAd && PackAd.slots) PackAd.slots(app); window.scrollTo(0, 0); guard(); }
  // 端末の「戻る」でも、画面の「戻る」と同じように1つ手前へ。画面の深さを、ブラウザーの履歴に1つずつ残しておく
  const DEEP = { home: 0, cut: 1, result: 1, open: 2, book: 2 }, deep = () => (DEEP[view] === undefined ? 2 : DEEP[view]) + (view === 'book' && $('.hd [data-a="book"]') ? 1 : 0) /* 県の棚 */ + document.querySelectorAll('.sh,.zm').length, here = () => (history.state && history.state.pk) || 0, guard = () => { if (deep() > here()) history.pushState({ pk: deep() }, ''); };
  const up = () => { if (document.querySelector('.sh,.zm')) close(); else if (view === 'open') act.skip(); else if (view === 'cut') home(); else { const b = $('.hd button.ic[aria-label="戻る"]'); if (b) act[b.dataset.a](b.dataset.v); else home(); } };
  window.addEventListener('popstate', () => { const d = here(); if (busy && view === 'cut') { guard(); return; } if (d >= deep()) { history.back(); return; } for (let n = 0; n < 4 && deep() > d; n++) up(); });

  // ---------- はじめの画面 ----------
  const SKEL = '<div class="sk3" aria-hidden="true"><i></i><i></i><i></i></div><p class="ldt" role="status"><span id="ldn">パックを並べています</span><i><b id="ldb"></b></i></p>';
  const ldp = (n, t) => { const b = $('#ldb'); if (b) b.style.width = n + '%'; if (t && $('#ldn')) $('#ldn').textContent = t; };
  // 開けるボタン。無料の分がなくなったら、広告を見るボタンに替わる。出せる広告がないときは、いつ戻るかだけを出す
  const back = () => `明日の0時に、無料の${W.FREE[kind]}パックに戻る`;
  function openBtn(again) {
    const n = W.left(kind); if (kind === 'day') return btn('pick', 'このパックを開ける', 'どのパックを選んでも、同じ5校', 'main'); if (n) return btn(again ? 'more' : 'pick', again ? 'もう1パック開ける' : 'このパックを開ける', n === Infinity ? '' : kind === 'mei' ? `あと${n}パック` : `今日はあと${n}パック`, 'main');
    if (W.ad()) return btn('offer', kind === 'mei' ? `広告を見て${again ? 'もう' : ''}1パック開ける` : `広告を見て${W.PLUS[kind]}パック追加`, kind === 'mei' ? `UR ${C.stat('mei').pack.ur}%・SR以上 ${C.stat('mei').pack.sr}%` : back(), 'main');
    return btn('none', kind === 'mei' ? 'いまは開けられません' : '今日の分は、ここまで', kind === 'mei' ? '見られる広告がないため。時間をおいて、もう一度' : back(), '', 'disabled');
  }
  function lower() {
    const done = kind === 'day' && !W.free && D.day === C.dayOf(), b = D.best[kind], s = C.stat(kind).pack;
    return `<div class="seg" role="tablist">${Object.entries(SHORT).map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === kind}" data-a="kind" data-v="${k}">${l}</button>`).join('')}</div>
      <p class="nt">${NOTE[kind]}</p>${PackPanels.rates(kind)}
      ${done ? btn('again', '今日の結果を見る', '次は明日', 'main') : openBtn()}
      <div class="rw">${btn('book', '図鑑', `${mine()}校`)}${btn('rank', 'ランキング', b ? `${SHORT[kind]}のベスト ${b.total}` : `${SHORT[kind]}はまだ`)}${btn('odds', '出やすさ', kind === 'day' ? '決まり' : `UR 約${Math.round(100 / s.ur)}回に1回`)}</div><button type="button" class="fnd" data-a="seek"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>自分の高校をさがす</button>`;
  }
  function home() {
    kill(); const x = PackPanels.side();
    show('home', `${head('高校野球パック')}<div class="hm"><aside class="pn l">${x[0]}</aside><div class="mid"><div class="adf top" data-ad="top"></div><div class="stage" id="stage">${SKEL}</div><div id="low">${lower()}</div><div class="adf low" data-ad="home"></div></div><aside class="pn r">${x[1]}</aside><div class="adf side" data-ad="side"></div></div>
      <p class="ft">学校名・出場数・OBは、Wikipedia（日本語版）の記事をもとに作成。出場数は2025年夏（第107回）まで、OBの実績は2026年12月時点。学校・連盟とは関係ありません</p>`);
    prep(kind); const my = seq; ldp(12); ready[kind]().then(() => { if (my !== seq) return; ldp(40); PackPanels.fill(); return stage(); }).catch(() => { if (my === seq) $('#stage').innerHTML = '<div class="ld">学校の一覧を読み込めませんでした。時間をおいて、もう一度開いてください</div>'; });
  }
  function kill() { if (p3) { p3.dispose(); p3 = null; } }
  let quick = false; // もう1パック開けるとき：並べずに、そのまま1つを手に取る
  let lost = 0; async function stage() {
    const host = $('#stage'), my = seq; if (!host) return; const clear = x => host.querySelectorAll(`.sk3,.ldt,.flat${x || ''}`).forEach(e => e.remove());
    const flat = async () => { if (my !== seq) return; kill(); const cv = await K.pack(kind); if (my !== seq) return; clear(',.pk3,.ar,.swp'); cv.className = 'flat'; host.appendChild(cv); cv.onclick = () => act.pick(); if (quick) { quick = false; openView(); } };
    // 端末の都合で立体の表示が切れたら、作り直す。何度も切れる端末では、平らな絵にする
    const again = () => { if (my !== seq) return; if (++lost > 3) { flat(); return; } kill(); seq++; host.classList.remove('sw'); host.innerHTML = SKEL; stage(); };
    if (!Pack3D.can() || reduced()) return flat();
    try {
      const art = K.pack(kind); art.then(() => { if (my === seq) ldp(66); }); const q = await Pack3D.open(host, { onPick: () => act.pick(), onCut, onOpen, onTap: () => hint(), onLost: again, onBlank: flat }); if (my !== seq) { q.dispose(); return; } p3 = q; ldp(86); const k = kind; await p3.setKind(k); if (my !== seq) return; if (k !== kind) await p3.setKind(kind); clear(); if (quick) { quick = false; openView(); return; }
      if (!host.querySelector('.ar')) host.insertAdjacentHTML('beforeend', ['l', 'r'].map(d => `<button type="button" class="ar ${d}" data-a="turn" data-v="${d === 'l' ? 1 : -1}" aria-label="${d === 'l' ? '左' : '右'}のパックを見る"><svg viewBox="0 0 24 24"><path d="${d === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg></button>`).join('') + '<p class="swp">左右になぞって、好きな1つを選べる</p>');
      // 手がすいたら、ほかの種類の絵も用意しておく（切り替えたときに待たせない）
      setTimeout(() => { if (my === seq && view === 'home') ready.old().then(() => Object.keys(SHORT).reduce((a, k) => a.then(() => (my === seq && p3 && view === 'home' ? p3.warm(k) : 0)), Promise.resolve())).catch(() => 0); }, 900);
    } catch (e) { flat(); }
  }
  async function change(v) {
    prep(v); kind = v; document.body.dataset.kind = v; $('#low').innerHTML = lower(); if (!p3) { home(); return; } const st = $('#stage'), my = seq; st.classList.add('sw'); try { await ready[v](); if (my !== seq || kind !== v) return; await p3.setKind(v); PackPanels.fill(); } catch (e) { toast('読み込めませんでした。もう一度押してください'); } if (my === seq && kind === v) st.classList.remove('sw');
  }
  // ---------- 開ける ----------
  // 光の色は、切り進むほど上の色に変わる（白 → 青 → 金 → 虹）。どこで止まるかは中身しだい
  let lit = 0, now_ = -1; const dark = v => document.body.style.setProperty('--dk', v);
  function onCut(p, x, dir) {
    if (p > 0) S.cut(p); const h = $('#cut'); if (h) { h.style.setProperty('--p', p); h.classList.toggle('on', p > 0); h.classList.toggle('rev', dir < 0); } if (!p3) return; const n = p < .1 ? -1 : Math.min(lit, p > .84 ? 3 : p > .6 ? 2 : p > .34 ? 1 : 0); dark(p > 0 ? (.3 + Math.min(1, p * 1.4) * .5).toFixed(3) : 0);
    if (n !== now_) { if (n > now_ && n >= 0) { S.light(n); if (n) buzz(12 + n * 10); } now_ = n; p3.light(Math.max(0, n)); }
  }
  function hint() { const h = $('#cut'); if (h) { h.classList.remove('nudge'); void h.offsetWidth; h.classList.add('nudge'); } }
  async function openView() {
    if (busy) return; if (!W.left(kind)) { act.offer(); return; } busy = true; const my = ++seq; view = 'cut'; document.body.dataset.view = 'cut'; guard(); S.slide(); document.querySelectorAll('.ar,.swp').forEach(e => e.remove()); try { await Promise.all([ready[kind](), Promise.race([prep(kind), wait(1500)])]); } catch (e) { busy = false; return; }
    lit = C.light(C.draw(kind, seedOf())); now_ = -1; if (p3) { p3.pace(pace() === 'full' ? 1 : 1.6); await p3.pickOne(); const q = p3.cutLine(); if (my === seq) p3.spread(); if (my === seq) $('#stage').insertAdjacentHTML('beforeend', `<div id="cut" class="cut" style="top:${q.y}px;--l:${q.l}px;--w:${q.w}px;--u:${q.u}px"><i></i><p>上のふちを、横になぞって切る</p></div>${btn('cutNow', '切って開ける', '', 'thin')}`); busy = false; if (pace() === 'auto') setTimeout(() => { const h = $('#cut'); if (my === seq && view === 'cut' && h && !h.classList.contains('on')) act.cutNow(); }, 500); } else { busy = false; onOpen(); }
  }
  // ここで5枚が決まる。先に保存してから、演出に入る
  // カードごとの寸評。中身を決めた後に、詳しいデータを読んでから選ぶ
  const tell = async (c, i) => { if (c.say === undefined) { await full(c); c.say = C.fact(c, P.seed, i); } return c.say; };
  // 番号は、先にサーバーから受け取っておく。つながらないときは端末で決める（そのパックは、全国ランキングには登録できない）
  function prep(k) { return k === 'day' || D.next[k] !== undefined ? Promise.resolve() : PackRank.ticket(k).then(t => { if (t && D.next[k] === undefined) { D.next[k] = t.seed; D.sig[k] = t.sig; save(); } }); }
  // 光の色を出すため、シードは手に取った時に決めて残しておく。途中でやめても、次に手に取るのは同じ中身（引き直しはできない）
  function seedOf() { if (kind === 'day') return C.daySeed(C.dayOf()); if (D.next[kind] === undefined) { D.next[kind] = crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 4294967296); save(); } return D.next[kind]; }
  function decide() {
    const today = C.dayOf(), seed = seedOf(), sig = D.sig[kind]; delete D.next[kind]; delete D.sig[kind]; P = C.draw(kind, seed); P.kind = kind; P.day = today; W.take(kind); P.fresh = P.cards.map(c => !D.got[c.id]); P.old = (D.best[kind] || {}).total || 0; P.gain = PackPanels.gain(P);
    D.n++; P.cards.forEach(c => { D.got[c.id] = (D.got[c.id] || 0) + 1; }); const lite = { k: kind, s: P.seed, t: P.total, d: today }; if (P.total > P.old) { D.best[kind] = { total: P.total, seed: P.seed, day: today }; P.isBest = true; } if (sig && P.total > (D.reg[kind] || { total: 0 }).total) D.reg[kind] = { total: P.total, seed: P.seed, day: today, sig }; D.hist.unshift(lite); D.hist.length = Math.min(20, D.hist.length); if (kind === 'day') D.day = today; save(); prep(kind); track(`pack_open_${kind}`); return P;
  }
  async function onOpen() {
    if (busy) return; busy = true; const h = $('#cut'); if (h) h.classList.add('gone'); const q = $('.stage .bt.thin'); if (q) q.remove(); decide(); S.tear(); buzz(30); P.cards.forEach(c => full(c).then(() => { K.pre(c, c.d); }));
    if (p3) { p3.light(lit); dark(.86); S.pop(lit); await p3.tear(P.cards.map((_, i) => C.hint(P, i))); } const sk = p3 && p3.stack(); busy = false; reveal(); const d = $('#deck'), t = $('#deck .cd.top'); // 3Dの束があった所から、めくる場所まで動かす
    if (sk && d && t) { const b = t.getBoundingClientRect(), f = sk.w / b.width; d.style.setProperty('--fx', `${sk.x - (b.left + b.width / 2)}px`); d.style.setProperty('--fy', `${sk.y - (b.top + b.height / 2)}px`); d.style.setProperty('--fs', f); d.classList.add('from'); } document.body.classList.add('fadein'); dark(0); setTimeout(() => { document.body.classList.remove('fadein'); if (d) d.classList.remove('from'); }, 420);
  }
  // ---------- 1枚ずつめくる ----------
  // 見せ方：full（全部見せる）・short（調べる時間を半分に）・auto（短め。めくるのも次へも自動）。自分で選ぶまでは、2パック目から short
  const PACE = { full: ['ふつう', '1枚ずつ、全部見せる'], short: ['短め', 'ふつうのカードは短く、良いカードはゆっくり'], auto: ['自動', '切るのも、めくるのも自動。SSRとURでは止まる'] }, pace = () => (PACE[set.pace] ? set.pace : D.n > 1 ? 'short' : 'full');
  const paceBtn = () => `<button type="button" class="ic pace" data-a="pace" aria-label="見せ方は${PACE[pace()][0]}。押すと選べる"><small>見せ方</small><b>${PACE[pace()][0]}</b></button>`;
  const later = (ms, st) => { const my = seq, i = R && R.c, f = () => { if (my !== seq || !R || R.c !== i || R.st !== st || pace() !== 'auto') return; if (document.hidden || document.querySelector('.sh,.zm')) setTimeout(f, 300); else step(); }; setTimeout(f, ms); }; // カードを大きく見ている間や、画面を離れている間は待つ
  let R = null; // { left: まだめくっていない番号, c: いまの番号, st: 'back'（めくる前）|'show'（調べている）|'ready'（決まった）, fast }
  function reveal() {
    kill(); const old = kind === 'old'; R = { left: [0, 1, 2, 3, 4], c: 0, hint: P.cards.map((_, i) => C.hint(P, i)) };
    show('open', `<div class="rv ${kind}" id="rv"><div class="rt">${paceBtn()}<p class="tip" id="tip"></p>${snd()}</div><div class="dk" id="deck"></div><div class="tb" id="thumbs">${P.cards.map((_, i) => `<button type="button" data-a="choose" data-v="${i}" class="h${R.hint[i]}" aria-label="${i + 1}枚目を先にめくる"><span class="m"><canvas></canvas></span><small>${i + 1}枚目</small></button>`).join('')}</div><div class="ct"><button type="button" class="bt thin" data-a="skip"><b>全部めくる</b></button><button type="button" class="bt main go" id="go" data-a="go"><b>めくる</b></button></div></div>`);
    const bk = K.mk(1, 1); K.back(bk, old); document.querySelectorAll('#thumbs canvas').forEach(cv => { cv.width = 126; cv.height = 176; cv.getContext('2d').drawImage(bk, 0, 0, 126, 176); }); const d = $('#deck'); for (let k = 4; k >= 0; k--) { const e = document.createElement('div'); e.className = `cd h${R.hint[k]}`; e.dataset.i = k; e.innerHTML = '<div class="in"><canvas class="b"></canvas><div class="f"><canvas></canvas><canvas class="fx"></canvas><div class="holo"></div></div></div>'; const b = e.querySelector('.b'); b.width = bk.width; b.height = bk.height; b.getContext('2d').drawImage(bk, 0, 0); d.appendChild(e); }
    front(0);
  }
  const tip = t => { const e = $('#tip'); if (e) e.innerHTML = t; };
  // 最後の1枚の前に、ここまでの得点と自己ベストの差を出す
  const lastTip = () => { const s = Math.round(P.cards.reduce((a, c, k) => a + (R.left.includes(k) ? 0 : c.pts), 0) * 10) / 10, d = Math.round((P.old - s) * 10) / 10; return `最後の1枚　${!P.old ? `ここまで${s}点` : d > 0 ? `自己ベストまで${d}点` : '自己ベストを更新中'}`; };
  const go = (t, c = '', off = false) => { const b = $('#go'); if (!b) return; b.querySelector('b').textContent = t; b.className = `bt main go ${c}`; b.disabled = off; };
  // i 枚目を、いちばん手前に出す
  function front(i) {
    if (!R.left.length) { result(); return; } R.c = i; R.st = 'back'; R.fast = false; const last = R.left.length === 1, q = [i, ...R.left.filter(x => x !== i)]; document.querySelectorAll('#deck .cd').forEach(e => { const k = q.indexOf(+e.dataset.i); if (k >= 0) e.style.setProperty('--k', k); e.classList.toggle('top', !k); }); document.querySelectorAll('#thumbs button').forEach((e, k) => e.classList.toggle('cur', k === i)); R.el = $(`#deck [data-i="${i}"]`);
    tip(last ? lastTip() : R.left.length === 5 ? D.n === 2 && !set.pace ? '2回目からは短め。左上で変更' : 'めくる順番は、<span class="sp">下</span><span class="pc">右</span>で選べる' : `あと${R.left.length}枚`); $('#rv').classList.toggle('last', last); go('めくる'); if (R.hint[i]) S.think(3); const c = P.cards[i], face = R.face = K.mk(1, 1); R.pre = tell(c, i).then(() => paint(face, c, c.display, true)); // 表は、めくるまで画面のどこにも置かない（裏返しに透けて読めてしまうブラウザーがあるため）
    if (pace() === 'auto') later(R.left.length === 5 ? 600 : 150, 'back');
  }
  const pause = async (ms, my, raw) => { if (!raw) ms *= R.sp; const t = Date.now(); while (Date.now() - t < ms) { if (my !== seq) throw 0; if (R.fast) return; await wait(Math.min(40, ms)); } if (my !== seq) throw 0; };
  const CI = [0, 620, 760, 1000, 1250, 1700];
  // OBのカットイン。実績で色が変わる：青 → 緑 → 赤 → 金 → 虹
  async function cutin(p, my) {
    const k = C.obRank(p), ms = R.sp < 1 && k < 4 ? Math.max(560, CI[k] * R.sp) : CI[k], rv = $('#rv'), e = document.createElement('div'); e.className = `ci t${k}`; e.innerHTML = `<div><small>${C.obName(p)}</small><b>${esc(p[0])}</b><span>${esc(p[3])}</span></div><em>+${C.obPt(p)}</em>`; e.style.setProperty('--d', `${ms}ms`); rv.classList.toggle('dim', k >= 4); rv.appendChild(e); S.cutin(k); buzz(k >= 4 ? [30, 30, 60] : 12); if (k === 5) S.crowd(.8);
    try { await pause(ms, my, true); } finally { e.remove(); rv.classList.remove('dim'); }
  }
  // とばす：調べるところだけを飛ばす。めくり終わりを待ってから、決まったカードをかならず見せ、「次へ」で進む
  async function flip() {
    const my = seq, i = R.c, c = P.cards[i], e = R.el, cv = e.querySelector('.f canvas'), rv = $('#rv'), full_ = pace() === 'full', last = R.left.length === 1; R.sp = full_ ? 1 : last ? .6 : R.hint[i] ? .75 : .45; R.st = 'show'; tip(last ? '最後の1枚' : `${i + 1}枚目を調べている`); document.querySelectorAll('#thumbs button').forEach(b => { b.disabled = true; });
    const hold = async ms => { if (ms > 0) await wait(ms); if (my !== seq) throw 0; }, cry = r => { S.up(r); buzz(r >= 4 ? [40, 30, 80] : 30); if (r === 5) { S.siren(); S.crowd(1); } else if (r === 4) S.crowd(.8); else if (r === 3) S.crowd(.35); }, pop = () => { e.classList.remove('charge', 'pop'); void e.offsetWidth; e.classList.add('pop'); };
    try {
      await R.pre; if (my !== seq) return; const ob = (c.d && c.d.ob || []).slice(0, 3), ups = c.final - c.display; go('とばす', 'run'); // 残り時間の帯は出さない（帯の進み方で、めくる前に中身が分かってしまうため）
      if (last && !R.fast) { // 最後の1枚：光っていてもいなくても、同じだけためる
        rv.classList.add('dim'); for (let k = 0; k < 3 && !R.fast; k++) { S.think(k); buzz(14); e.style.setProperty('--z', 1.03 + k * .03); await pause(430, my); } if (!R.fast) { S.think(4); e.classList.add('peek'); await pause(770, my); } rv.classList.remove('dim'); e.classList.remove('peek');
      } else if (R.hint[i] && !R.fast) { rv.classList.add('dim'); S.think(0); await pause(520, my); S.think(2); await pause(420, my); rv.classList.remove('dim'); }
      S.flip(); cv.width = R.face.width; cv.height = R.face.height; cv.getContext('2d').drawImage(R.face, 0, 0); if (last) e.style.setProperty('--fd', '.03s'); e.classList.add('open'); e.style.removeProperty('--z'); setHolo(e, c.display, c); const t0 = Date.now(); let at = c.display; if (last) tip('記録を調べている'); await pause(520, my); if (ob.length) tip(`プロに進んだOBが${(c.st ? c.d.m : c.d.n) || c.d.ob.length}人`);
      // 点の小さいOBから順に。出るたびに、カードの表に名前が入る
      for (let q = ob.length - 1; q >= 0 && !R.fast; q--) { if (R.sp < 1 && q && C.obRank(ob[q]) < 4) await pause(200, my); else await cutin(ob[q], my); /* 短めのときは、点のいちばん大きい1人だけを大きく出す */ if (!R.fast) { await paint(cv, c, c.display, true, ob.length - q); await pause(60, my); } }
      for (let r = c.display + 1; r <= c.final && !R.fast; r++) { // 1段ずつ：暗くなって、力をためて、変わる
        const k = r - c.display; rv.classList.add('dim'); e.classList.add('charge'); e.style.setProperty('--c', (kind === 'old' ? ['', '#a8874f', '#b98a2c', '#e0a94a', '#c98ae0', '#f0c45a'] : ['', '#8fa9c4', '#4f86d8', '#f0a21c', '#b06bff', '#ff8a3c'])[r]); tip('レア度が上がる'); S.think(2 + k); buzz([12, 40, 18]); await pause(kind === 'old' ? 640 : 560 + k * 130, my); if (R.fast) break;
        await paint(cv, c, r, r < c.final, 9); if (my !== seq) return; at = r; setHolo(e, r, c); pop(); cry(r); rv.classList.remove('dim'); await pause(r === c.final ? 520 : 380, my);
      }
      rv.classList.remove('dim'); if (R.fast) { go('次へ', '', true); await hold(t0 + 560 - Date.now()); }
      if (!ups || at < c.final) { await paint(cv, c, c.final, false); if (my !== seq) return; setHolo(e, c.final, c); if (at < c.final || c.final >= 3) { pop(); cry(c.final); } }
      e.classList.remove('charge'); R.st = 'hold'; stamp(c); go('次へ', '', true); await hold(R.fast ? (full_ || c.final >= 3 ? 900 : 380) : ups ? 380 : R.sp < 1 && c.final < 3 ? 420 : 620); // 決まった段と得点は、かならず見せる
    } catch (x) { if (x) throw x; return; }
    R.left = R.left.filter(x => x !== i); R.st = 'ready'; go(R.left.length ? '次へ' : '結果へ'); thumb(i); ready_();
  }
  const ready_ = () => { const f = P.cards[R.c].final; if (pace() === 'auto' && f < 4) later(f === 3 ? 1400 : 450, 'ready'); };
  // 決まった段は、カードにも下の一覧にも重ねず、上の行に出す
  const stamp = c => tip(`<span class="sm r${c.final}"><b>${C.RAR[c.final]}</b>${c.final > c.display ? `<small>${C.RAR[c.display]}から</small>` : ''}<small>${c.final >= 3 ? `出現率${C.stat(kind).card[c.final].toFixed(1)}%` : `${c.pts}点`}</small>${have(c) > 1 ? `<small>所持${have(c)}枚</small>` : ''}</span>`), have = c => D.got[c.id] || 0;
  function setHolo(e, r, c) { const h = e.querySelector('.holo'), on = PackFoil.show(e.querySelector('.fx'), e.querySelector('.f canvas'), c, r); h.className = `holo${on ? '' : ` r${r}`}${c.st ? ' old' : ''}`; e.dataset.r = r; }
  async function thumb(i) { const t = $('#thumbs'), c = P.cards[i]; if (!t) return; await tell(c, i); const cv = K.mk(1, 1); await paint(cv, c, c.final, false); PackFoil.bake(cv, c, c.final); const b = t.children[i]; if (b) { b.className = `on r${c.final}`; b.dataset.a = 'zoom'; b.disabled = false; b.setAttribute('aria-label', `${c.n}を大きく見る`); b.innerHTML = '<span class="m"></span>'; b.firstChild.appendChild(cv); b.insertAdjacentHTML('beforeend', `<small><i>${C.RAR[c.final]}</i>${esc(c.n)}</small>`); } }
  async function step() { // 「めくる・とばす・次へ」のボタン
    if (!R) return; if (R.st === 'back') flip(); else if (R.st === 'show') { R.fast = true; go('次へ', '', true); } else if (R.st === 'ready') { R.st = 'move'; tip(''); S.slide(); R.el.classList.add('off'); const my = seq, e = R.el; await wait(reduced() ? 0 : 210); if (my !== seq) return; e.remove(); document.querySelectorAll('#thumbs button').forEach(b => { b.disabled = false; }); if (R.left.length) front(R.left[0]); else result(); }
  }
  // ---------- 結果 ----------
  let resAt = 0; async function result(quick) { // quick：図鑑から戻ったとき。数え直さず、決まった数字を出す
    R = null; resAt = quick === true ? 0 : Date.now(); const still = quick === true || reduced(), B = C.band(kind, P.total), b = C.bestOf(P), my = seq + 1, st = Math.round(P.cards.reduce((a, c) => a + c.pts, 0) * 10) / 10, G = P.gain || [], day = kind === 'day', hot = P.isBest || b.final >= 4 || P.god || B.i <= 2;
    const more = day ? btn('home', 'ほかのパックを開ける', '', hot ? '' : 'main') : openBtn(true).replace('bt main', hot ? 'bt' : 'bt main'), sh = btn('share', P.isBest ? '自己ベストをシェア' : 'この5枚をシェア', hot ? '5枚の画像つき' : '', hot ? 'main' : 'sub');
    show('result', `${head(P.god ? (kind === 'old' ? '伝説パック' : 'ゴッドパック') : '開封の結果', 'home')}<div class="rs"><div class="five">${P.cards.map((c, i) => `<button type="button" data-a="zoom" data-v="${i}" class="r${c.final}" aria-label="${esc(c.n)}を大きく見る"><canvas></canvas><small><i>${C.RAR[c.final]}</i><b>${esc(c.n)}</b></small><small>${P.fresh[i] ? '<em>初</em>' : have(c) > 1 ? `<em class="n">所持${have(c)}</em>` : ''}<span>${c.pts}点</span></small></button>`).join('')}</div>
      <div class="rp"><section class="sc"><p class="lb" id="totL">${still ? '合計' : '計算中'}</p><p class="tt${still ? '' : ' ing'}" id="tot">${still ? P.total : 0}</p><div id="fin" class="fin"><p class="bd"><small>評価</small>${B.n}${B.top ? `<small class="up">上位${B.top}%</small>` : ''}</p><p class="bs" aria-hidden="true">${'<i></i>'.repeat(B.step)}${'<u></u>'.repeat(7 - B.step)}</p><p class="bn">7段階の${B.step === 7 ? 'いちばん上' : `下から${B.step}番目`}${B.next ? `・<span class="nb1">${B.next.at}点から「${B.next.n}」</span>` : ''}</p>${P.isBest ? `<p class="nb">${NAME[kind]}の自己ベスト${P.old ? `更新<small>前は ${P.old}</small>` : ''}</p>` : `<p class="nb off">${NAME[kind]}の自己ベスト ${D.best[kind] ? D.best[kind].total : P.total}</p>`}</div></section>
      ${P.isBest ? sh : ''}<ul class="cl">${P.combo.length ? `<li><span>5枚の得点</span><b>${st}</b></li>` + P.combo.map(c => `<li class="cb"><span>${c.n}${c.d ? `<small>${c.d}</small>` : ''}</span><b>+${c.p}</b></li>`).join('') : '<li class="no"><span>コンボなし<small>組み合わせの加点</small></span><b>+0</b></li>'}</ul>
      ${G.length ? `<section class="gn"><h2>今回の収穫</h2><ul>${G.map(g => `<li class="${g.k || ''}"><b>${esc(g.n)}</b>${g.d ? `<small>${esc(g.d)}</small>` : ''}</li>`).join('')}</ul></section>` : ''}
      <p class="nt">一番光った1枚は、<b>${esc(b.n)}</b>（${C.RAR[b.final]}・${b.pts}点）${b.title ? `。${b.title}` : ''}</p>
      ${P.isBest ? more : hot ? sh + more : more + sh}<div class="rw">${btn('rank', 'ランキング')}${btn('book', '図鑑')}</div></div></div><div class="adf" data-ad="result"></div>`);
    const E = [...document.querySelectorAll('.five button')]; E.forEach((e, i) => tell(P.cards[i], i).then(() => paint(e.querySelector('canvas'), P.cards[i], P.cards[i].final, false))); const t = $('#tot'), r1 = v => Math.round(v * 10) / 10; let s = 0; if (still) { $('#fin').classList.add('on'); document.querySelectorAll('.cb').forEach(e => e.classList.add('on')); return; }
    // カードを1枚ずつ足していく。全部で1秒くらい。足している間は「計算中」と薄い字で、決まった合計と見分けがつくようにする。画面を押すと、すぐ決まる
    let now = false; const L = [...document.querySelectorAll('.cb')], gap = Math.min(150, 850 / (5 + L.length)), step_ = () => (now ? 0 : wait(gap)); document.addEventListener('pointerdown', () => { now = true; }, { once: true });
    for (let i = 0; i < 5; i++) { await step_(); if (my !== seq) return; s = r1(s + P.cards[i].pts); t.textContent = s; E[i].classList.add('add'); S.count(); setTimeout(() => E[i].classList.remove('add'), 240); }
    for (let i = 0; i < L.length; i++) { await step_(); if (my !== seq) return; s = r1(s + P.combo[i].p); t.textContent = s; L[i].classList.add('on'); S.count(); } await step_(); if (my !== seq) return; t.textContent = P.total; t.classList.remove('ing'); $('#totL').textContent = '合計'; $('#fin').classList.add('on'); S.done();
  }

  let toastT = 0; function toast(t) { let e = $('#toast'); if (!e) { e = document.createElement('p'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.appendChild(e); } e.textContent = t; e.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { e.className = ''; }, 2400); }
  const close = () => { const L = document.querySelectorAll('.sh,.zm'); if (L.length) L[L.length - 1].remove(); };
  const act = {
    home, toRes() { if (!P) { home(); return; } result(true); window.scrollTo(0, X.resY || 0); },
    pace() { S.tap(); sheet('見せ方', `<div class="pcs">${Object.keys(PACE).map(k => `<button type="button" class="bt" data-a="setPace" data-v="${k}" aria-pressed="${k === pace()}"><b>${PACE[k][0]}</b><small>${PACE[k][1]}</small></button>`).join('')}</div>`); },
    setPace(v) { set.pace = v; store.set(SET, set); S.tap(); close(); const b = $('.pace'); if (b) b.outerHTML = paceBtn(); if (v !== 'auto' || !R) return; if (R.st === 'back') later(400, 'back'); else if (R.st === 'ready') ready_(); }, // 調べている途中なら、そのまま見せて、決まってから自動に移る
    kind(v) { if (v === kind) return; S.tap(); change(v); }, sound() { S.on = !S.on; set.on = S.on; store.set(SET, set); document.querySelectorAll('[data-a=sound]').forEach(e => { e.outerHTML = snd(); }); },
    pick() { if (view === 'home') { if (kind === 'day' && !W.free && D.day === C.dayOf()) { act.again(); return; } openView(); } }, turn(v) { if (p3) { S.slide(); p3.turn(+v); } }, cutNow() { if (view === 'cut' && p3) { const b = $('.stage [data-a=cutNow]'); if (b) b.remove(); p3.autoCut(); } }, more() { quick = true; home(); }, again() { ready.day().then(() => { P = C.draw('day', C.daySeed(C.dayOf())); P.kind = 'day'; P.fresh = P.cards.map(() => false); P.old = 0; result(); }); },
    // 広告を見るかは、中身と出やすさを見てから本人が選ぶ
    offer() {
      if (!W.ad()) { toast(kind === 'mei' ? 'いまは、見られる広告がありません' : back()); return; } const s = C.stat(kind).pack;
      S.tap(); if ($('#toast')) $('#toast').className = ''; track('pack_reward_offer'); sheet(`広告を見て、${NAME[kind]}を${W.PLUS[kind]}つ追加`, `<p class="sm2">${NOTE[kind]}。広告を最後まで見ると、受け取れる。途中でやめると、もらえない</p>${PackPanels.rates(kind)}<p class="sm2">1パックに1枚以上入る割合は、SR以上 ${s.sr}%・SSR以上 ${s.ssr}%・UR ${s.ur}%</p>${btn('watch', '広告を見る', '', 'main')}`);
    },
    async watch() {
      if (busy) return; busy = true; close(); track('pack_reward_watch'); const k = kind; let r = 'none'; try { r = await PackAd.show(); } catch (e) { /* 出せなかったとき */ } busy = false;
      if (r !== 'done') { toast(r === 'closed' ? '途中でやめたので、パックは増えていません' : '広告を出せませんでした。時間をおいて、もう一度'); return; } W.grant(k); track('pack_reward_get'); if (view === 'home') $('#low').innerHTML = lower(); else home(); S.done(); toast(`${NAME[k]}を${W.PLUS[k]}つ受け取った`);
    },
    go() { step(); }, choose(v) { if (R && R.st === 'back' && R.left.includes(+v) && R.c !== +v) { S.slide(); front(+v); } },
    skip() { if (!P) return; seq++; S.tear(); const m = C.bestOf(P).final; if (m === 5) S.siren(.7); if (m >= 4) S.crowd(.8); result(); }, zoom(v) { S.tap(); PackPanels.zoom(P.cards[+v]); }, close
  };
  const X = { C, K, S, $, D, set, save, store, SET, esc, wait, reduced, track, toast, close, btn, head, show, sheet, guard, paint, full, ready, J, kill, count, mine, act, NAME, SHORT, URL_, get kind() { return kind; }, set kind(v) { kind = v; }, get P() { return P; }, get view() { return view; }, get seq() { return seq; }, get idx() { return idx; }, home, toHome(v) { kind = v; home(); } };
  function sheet(t, h, c = '') { const o = document.createElement('div'); o.className = `sh ${c}`; o.innerHTML = `<div class="bg" data-a="close"></div><div class="bx" role="dialog" aria-modal="true" aria-label="${t}"><h2>${t}</h2>${h}<button type="button" class="bt thin" data-a="close"><b>閉じる</b></button></div>`; document.body.appendChild(o); guard(); return o; }
  Object.assign(act, PackPanels.init(X));
  document.addEventListener('click', e => { S.init(); const b = e.target.closest('[data-a]'); if (b) { if (b.classList.contains('zm') && e.target.closest('.cd')) return; if (view === 'result' && Date.now() - resAt < 600) return; /* 「次へ」の連打で、結果のボタンを押してしまわないように */ act[b.dataset.a](b.dataset.v); return; } if (view === 'open' && R && e.target.closest('#deck')) { if (R.st === 'back') flip(); else { const q = $('#go'); q.classList.remove('see'); void q.offsetWidth; q.classList.add('see'); } } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); else if ((e.key === 'Enter' || e.key === ' ') && view === 'open' && !e.target.closest('button')) { e.preventDefault(); if (!e.repeat && !$('#go').disabled) step(); } });
  document.addEventListener('pointermove', e => { const c = R && R.el; if (c && R.st === 'ready') { const b = c.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - b.left) / b.width * 2 - 1)), y = Math.max(-1, Math.min(1, (e.clientY - b.top) / b.height * 2 - 1)); c.style.setProperty('--ry', `${x * 12}deg`); c.style.setProperty('--rx', `${-y * 9}deg`); c.style.setProperty('--mx', `${50 + x * 45}%`); c.style.setProperty('--my', `${50 + y * 45}%`); PackFoil.to(x, y); } });
  // 確かめ用（確認ページだけ）：決めたシードのパックを開ける
  if (document.body.dataset.test) window.PackApp = { get P() { return P; }, get R() { return R; }, get view() { return view; }, get kind() { return kind; }, get data() { return D; }, get p3() { return p3; }, act, openSeed(k, s) { kind = k; return ready[k]().then(() => { const f = C.draw; C.draw = q => f(q, s); decide(); C.draw = f; reveal(); }); } };
  home();
})();
