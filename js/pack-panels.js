// 高校野球パック：開封のほかの面（今回の収穫・得点の内訳・図鑑・出やすさ・ランキング・シェア）
(function (root) {
  'use strict';
  let X = null; const C = root.PackCore, K = root.PackCard, MED = ['', '銅', '銀', '金', '制覇'], RN = C.REGION;
  const pc = (a, b) => (b ? Math.floor(a / b * 1000) / 10 : 0), all = k => C.all(k), of = p => all('now').filter(x => x.p === p), esc = s => X.esc(s);
  const prefs = () => Array.from({ length: 47 }, (_, p) => { const L = of(p), n = X.count(L); return { p, all: L.length, n, m: C.medal(n, L.length), to: C.toNext(n, L.length) }; });
  // ---------- 今回の収穫：点が低いパックでも、図鑑が進んだことを出す ----------
  function gain(P) {
    const got = X.D.got, G = [], cs = P.cards.filter((c, i) => P.fresh[i]), old = P.kind === 'old', seen = new Set(Object.keys(got).map(id => { const x = C.get(id.startsWith('legacy_') ? 'old' : 'now', id); return x ? x.p : -1; }));
    const np = [...new Set(cs.map(c => c.p))].filter(p => !seen.has(p)); if (np.length) G.push({ k: 'hot', n: np.length > 2 ? `初めての県が${np.length}つ` : `初めての県　${np.map(p => K.NAMES[p]).join('・')}`, d: `${np.length > 2 ? `${np.map(p => K.NAMES[p]).join('・')}。` : ''}47都道府県のうち、${[...seen].filter(p => p >= 0).length + np.length}県目` });
    if (!old) for (const p of new Set(cs.map(c => c.p))) { const L = of(p), a = X.count(L), b = a + cs.filter(c => c.p === p).length, m = C.medal(b, L.length); if (m > C.medal(a, L.length)) G.push({ k: 'hot', n: m === 4 ? `${K.NAMES[p]}を制覇` : `${K.NAMES[p]}で${MED[m]}のしるし`, d: `${b}／${L.length}校` }); }
    const w = cs.filter(c => c.champ); if (w.length) G.push({ n: `甲子園で優勝した学校　${w.map(c => c.n).join('・')}`, d: `図鑑に${w.length}校` }); if (cs.length) G.push({ n: `図鑑に${cs.length}校を追加`, d: `ぜんぶで${X.mine() + new Set(cs.map(c => c.id)).size}校` }); else G.push({ n: '5校とも、引いたことのある学校', d: '重なった枚数は、図鑑に残る' }); return G.slice(0, 3);
  }
  // 段ごとの出現率（カード1枚あたり）。はじめの画面・広告を見る前・PCの右の面で使う
  const rates = k => { const s = C.stat(k), r = (n, L) => `<tr><th>${n}</th>${L.map(v => `<td>${v ? v.toFixed(1) : '0'}<small>%</small></td>`).join('')}</tr>`; return `<table class="prt"><caption>カード1枚の出現率</caption><tr><th></th>${C.RAR.map((n, i) => `<th scope="col"><i class="q${i}">${n}</i></th>`).join('')}</tr>${r('出現率', s.card)}${r('昇格なし', s.base)}</table>`; };
  // 同じ中身を縦に並べた形（PCの右の面。幅がせまいため）
  const tall = k => { const s = C.stat(k), v = x => (x ? x.toFixed(1) : '0') + '<small>%</small>'; return `<table class="prv"><tr><th></th><th>出現率</th><th>昇格なし</th></tr>${[5, 4, 3, 2, 1, 0].map(i => `<tr><th scope="row"><i class="q${i}">${C.RAR[i]}</i></th><td>${v(s.card[i])}</td><td>${v(s.base[i])}</td></tr>`).join('')}</table>`; };
  // ---------- 広い画面の左右 ----------
  function side() { return ['<div id="pnL"></div>', '<div id="pnR"></div>']; }
  function goals() {
    const A = prefs(), G = [], st = A.filter(a => a.n).length; if (st < 47) G.push({ n: '全47都道府県|から1校', a: st, b: 47 }); const near = A.filter(a => a.to && a.m < 4).sort((x, y) => (x.to - x.n) - (y.to - y.n) || y.n - x.n)[0]; if (near) G.push({ n: `${K.NAMES[near.p]}で|${MED[near.m + 1]}のしるし`, a: near.n, b: near.to, v: near.p });
    const W = all('now').filter(x => x.c), L = all('now').filter(x => x.t === 6); G.push({ n: '甲子園で|優勝した学校', a: X.count(W), b: W.length }, { n: 'レジェンドの母校', a: X.count(L), b: L.length }); return G.slice(0, 3);
  }
  const goalHtml = () => goals().map(g => `<li><span>${g.n.split('|').map(s => `<span class="nb1">${s}</span>`).join('')}</span><b>${g.a}<small>／${g.b}</small></b><i><em style="width:${pc(g.a, g.b)}%"></em></i></li>`).join('');
  function fill() {
    const l = X.$('#pnL'), r = X.$('#pnR'); if (!l || !C.size('now')) return; const D = X.D, s = C.stat(X.kind).pack;
    l.innerHTML = `<h2>次の目標</h2><ul class="gl">${goalHtml()}</ul>${X.btn('book', '図鑑を見る', `いま ${X.mine()}校`)}`;
    r.innerHTML = `<h2>最近の結果</h2>${D.hist.length ? `<ul class="hs">${D.hist.slice(0, 5).map(h => `<li><span>${X.SHORT[h.k]}<small>${h.d.slice(5).replace('-', '/')}</small></span><b>${h.t}</b></li>`).join('')}</ul>` : '<p class="nt">まだ、開けていません</p>'}<h2>${X.SHORT[X.kind]}のカード1枚の出現率</h2>${tall(X.kind)}<h2>1パックに1枚以上入る割合</h2><ul class="hs"><li><span>SR以上</span><b>${s.sr}%</b></li><li><span>SSR以上</span><b>${s.ssr}%</b></li><li><span>UR</span><b>${s.ur}%</b></li></ul>`;
  }
  // ---------- 大きく見る・得点の内訳 ----------
  const record = a => (a ? [[a[0] + a[1], `優勝${a[0] + a[1]}回（${[a[0] && `夏${a[0]}`, a[1] && `春${a[1]}`].filter(Boolean).join('・')}）`], [a[2], `準優勝${a[2]}回`], [a[3], `ベスト4 ${a[3]}回`], [a[4], `ベスト8 ${a[4]}回`]].filter(x => x[0]).map(x => x[1]).join('、') : '');
  function zoom(c) {
    const o = document.createElement('div'); o.className = 'zm'; o.dataset.a = 'close'; o.innerHTML = `<div class="zi"><div class="cd open big" data-r="${c.final}"><div class="in"><div class="f"><canvas></canvas><canvas class="fx"></canvas><div class="holo${c.st ? ' old' : ''}"></div></div></div></div><div class="ob" id="obs"></div></div><button type="button" class="bt thin" data-a="close"><b>閉じる</b></button>`; document.body.appendChild(o); X.guard();
    X.paint(o.querySelector('canvas'), c, c.final, false).then(() => {
      const lit = root.PackFoil.show(o.querySelector('.fx'), o.querySelector('canvas'), c, c.final); if (!lit) o.querySelector('.holo').classList.add(`r${c.final}`);
      const d = c.d, n = (c.st ? d.m : d.n) || 0, ph = d.ph, lc = ph && K.LIC[ph[2]], sub = { 'プロに進んだOB': (d.ob || []).slice(0, 3).map(p => `${p[0]}（${C.obName(p)}） +${C.obPt(p)}`).join('、') + (n > 3 ? `。ほか${n - 3}人は、点に入らない` : ''), '甲子園の成績': record(d.a), '甲子園の出場数': c.kos ? `夏${d.s || 0}回・春${d.h || 0}回` : 'まだ出ていない' };
      o.querySelector('#obs').innerHTML = `<h2>${esc(d.f || c.n)}</h2>${c.note ? `<p>${esc(c.note)}</p>` : ''}${lit ? `<p class="fo">光り方<b>${root.PackFoil.name(c, c.final)}</b></p>` : ''}${d.x ? `<ul class="fx1">${d.x.slice(0, 5).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<table class="bk2"><caption>得点の内訳</caption>${C.breakdown(c).map(([k, v]) => `<tr><th>${k}${sub[k] ? `<small>${esc(sub[k])}</small>` : ''}</th><td>${v > 0 ? '+' : ''}${v}</td></tr>`).join('')}<tr class="sum"><th>得点</th><td>${c.pts}</td></tr></table>${n > 1 ? '<p class="cr">OBの点は、2人目から半分ずつに減らして足しています</p>' : ''}${(d.ob || []).slice(3).map(p => `<span>${esc(p[0])}<small>${esc(p[3])}</small></span>`).join('')}${ph ? `<p class="cr">写真：<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(ph[3].replace(/ /g, '_'))}" target="_blank" rel="noopener nofollow">${esc(ph[1])}</a>／${lc[1] ? `<a href="${lc[1]}" target="_blank" rel="noopener nofollow license">${lc[0]}</a>` : lc[0]}。切り抜いて、枠と文字を重ねています</p>` : ''}`;
    }); tilt(o.querySelector('.cd'));
  }
  function tilt(e) { const f = p => { const b = e.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (p.clientX - b.left) / b.width * 2 - 1)), y = Math.max(-1, Math.min(1, (p.clientY - b.top) / b.height * 2 - 1)); e.style.setProperty('--ry', `${x * 16}deg`); e.style.setProperty('--rx', `${-y * 12}deg`); e.style.setProperty('--mx', `${50 + x * 45}%`); e.style.setProperty('--my', `${50 + y * 45}%`); root.PackFoil.to(x, y); }; e.addEventListener('pointermove', f); e.addEventListener('pointerleave', () => ['--rx', '--ry', '--mx', '--my'].forEach(k => e.style.removeProperty(k))); }
  // ---------- 図鑑 ----------
  let area = -1, rar = 'a';
  let bk = 'home'; // 図鑑の「戻る」の行き先。結果の画面から来たときは、結果に戻る
  async function book() {
    if (X.view === 'result') { bk = 'toRes'; X.resY = scrollY; } else if (X.view !== 'book') bk = 'home'; X.kill(); await X.ready.old().catch(() => 0); const now = all('now'), old = all('old'), A = prefs(), n = X.count(now), st = A.filter(a => a.n).length;
    X.show('book', `${X.head('図鑑', bk)}<section class="bk"><p><b>${X.mine()}</b><small>校を集めた（いまの学校 ${n}・復刻 ${X.count(old)}）</small></p></section>
      <label class="fd"><span>学校を探す</span><input id="q" type="search" placeholder="学校の名前" autocomplete="off"></label><div id="qr"></div>
      <h2 class="h">次の目標</h2><ul class="gl">${goalHtml()}</ul>
      <h2 class="h">地方と県<small>47都道府県のうち ${st}</small></h2><div class="chs" id="ar">${chips()}</div><div id="pf">${grid(A)}</div>${X.btn('pref', '復刻の棚', `${X.count(old)}／${old.length}`, 'wide', 'data-v="old"')}<div class="adf" data-ad="book"></div>`);
    typed(X.$('#q'), () => X.$('#qr'));
  }
  const chips = () => [[-1, '全国'], ...RN.map((r, i) => [i, r])].map(([i, r]) => `<button type="button" aria-pressed="${i === area}" data-a="area" data-v="${i}">${r}</button>`).join('');
  function grid(A) {
    const L = A.filter(a => area < 0 || C.AREA[a.p] === area), t = L.reduce((s, a) => [s[0] + a.n, s[1] + a.all], [0, 0]);
    return `<p class="ap"><span>${area < 0 ? '全国' : RN[area]}</span><i><em style="width:${Math.max(t[0] ? 1 : 0, pc(t[0], t[1]))}%"></em></i><b>${t[0]}<small>／${t[1]}校・${L.filter(a => a.n).length}／${L.length}県</small></b></p><div class="pf">${L.map(a => `<button type="button" class="m${a.m}" data-a="pref" data-v="${a.p}" style="--p:${a.to ? pc(a.n, a.to) : 100}%"><b>${K.NAMES[a.p]}${a.m ? `<i>${MED[a.m]}</i>` : ''}</b><small>${a.n}校${a.to ? `・あと${a.to - a.n}で${MED[a.m + 1]}` : ''}</small></button>`).join('')}</div><p class="nt">しるしは、銅が5校・銀が20校・金が半分・制覇がぜんぶ</p>`;
  }
  const item = (x, o) => { const c = C.cardOf(x), g = X.D.got[x.id] || 0; return g ? `<button type="button" class="r${c.final}${o ? ' old' : ''}" data-a="own" data-v="${x.id}"><i>${C.RAR[c.final]}</i><b>${esc(x.n)}</b><small>${g > 1 ? `${g}枚` : ''}</small></button>` : `<span class="r${c.final}"><i>${C.RAR[c.final]}</i><b>？</b></span>`; };
// ---------- 学校をさがす：引いた学校はカードを、まだの学校は伏せたカードを出す ----------
  let ALT = null; const SAME = { 國: '国', 學: '学', 澤: '沢', 濱: '浜', 﨑: '崎', 髙: '高', 邊: '辺', 邉: '辺', 廣: '広', 龍: '竜', 龜: '亀', 辯: '弁', 辨: '弁', 應: '応', 櫻: '桜', 眞: '真', 實: '実', 榮: '栄', 關: '関', 藏: '蔵', 惠: '恵', 圓: '円', 條: '条', 瀧: '滝', 齋: '斎', 齊: '斉', 豐: '豊', 黌: '黌', ヶ: 'ケ', ヵ: 'カ', が: 'ケ', 々: '々' };
  const norm = t => String(t).normalize('NFKC').replace(/[^\s]/g, c => SAME[c] || c).toLowerCase().replace(/[・･\-‐－ー.。]/g, '').replace(/第(?=[一二三四五六])/g, ''), core = t => norm(t).replace(/(高等学校|高校|中等教育学校)$/, '').replace(/^(.{0,4}?[都道府県]立|.{1,6}?[市区町村]立|私立|国立)(?=.{2,})/, '');
  function seekList(q) {
    const W = q.trim().split(/[\s　]+/).filter(Boolean); if (!W.length) return []; const N = W.map(core).filter(Boolean); if (!N.length) return []; const out = [];
    for (const x of [...all('now'), ...all('old')]) { const a = norm(x.n), b = ALT && ALT[x.id] ? core(ALT[x.id]) : '', p = norm(K.NAMES[x.p]); let s = 0; const hit = N.every(w => { if (a === w || b === w) { s += 9; return true; } if (a.startsWith(w) || b.startsWith(w)) { s += 5; return true; } if (a.includes(w) || b.includes(w)) { s += 3; return true; } return N.length > 1 && p.startsWith(w); }); if (hit && s) out.push([s, x]); }
    return out.sort((a, b) => b[0] - a[0] || !!a[1].st - !!b[1].st || a[1].n.length - b[1].n.length || a[1].p - b[1].p).map(a => a[1]);
  }
  let seekN = 0; const PER = 9;
  async function find(q, h = X.$('#qr'), more = 0) {
    if (!h) return; const my = ++seekN; if (!q.trim()) { h.innerHTML = '<p class="nt">学校の名前を入れると、カードが出ます。まだ引いていない学校は、伏せたカードです</p>'; return; } if (!ALT) { try { ALT = await X.J('data/pack/find.json'); } catch (e) { ALT = {}; } if (my !== seekN) return; }
    const L = seekList(q), S = L.slice(0, PER + more); h.innerHTML = L.length ? `<div class="sk">${S.map(x => { const g = X.D.got[x.id] || 0; return `<button type="button" data-a="${g ? 'own' : 'sec'}" data-v="${x.id}" aria-label="${esc(x.n)}${g ? '' : '。まだ引いていない'}"><canvas></canvas><small><b>${esc(x.n)}</b>${K.NAMES[x.p]}${x.st ? '・復刻' : ''}${g ? `・${g}枚` : ''}</small></button>`; }).join('')}</div>${L.length > S.length ? `<button type="button" class="bt thin" data-a="skMore" data-v="${more + PER}"><b>ほか${L.length - S.length}校を見る</b></button>` : ''}` : '<p class="nt">見つかりません。野球部の記載がない学校などは、まだ入っていません。「高校」を外して、短く入れてみてください</p>';
    const E = [...h.querySelectorAll('.sk canvas')]; for (let i = 0; i < E.length; i++) { if (my !== seekN || !E[i].isConnected) return; const x = S[i]; if (X.D.got[x.id]) { const c = C.cardOf(x); await X.paint(E[i], c, c.final, false); root.PackFoil.bake(E[i], c, c.final); } else K.secret(E[i], x); }
  }
  let seekQ = ''; const typed = (el, h) => { let t = 0; el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { seekQ = el.value; find(el.value, h()); }, 140); }); };
  async function seek() { const o = X.sheet('学校をさがす', '<label class="fd"><span>自分の高校は、入っている？</span><input id="sq" type="search" placeholder="学校の名前" autocomplete="off" enterkeyhint="search"></label><div id="sr"></div>', 'big'); await X.ready.old().catch(() => 0); const i = X.$('#sq'); if (!o.isConnected || !i) return; i.value = seekQ; typed(i, () => X.$('#sr')); find(seekQ, X.$('#sr')); if (!seekQ && root.matchMedia('(pointer: fine)').matches) i.focus(); }
  // 伏せたカードを大きく見る。どのパックに入っているかだけを伝える
  function secretBig(id) {
    const x = C.get(id.startsWith('legacy_') ? 'old' : 'now', id); if (!x) return; const P = x.st ? ['old'] : x.k >= C.T.line[1] ? ['now', 'mei'] : ['now'], o = document.createElement('div'); o.className = 'zm'; o.innerHTML = `<div class="zb"><canvas class="scv"></canvas><div class="ob"><h2>${esc(x.n)}</h2><p>${P.map(k => X.NAME[k]).join('と')}に入っている。引くと、写真と段が見られる</p>${P.map((k, i) => X.btn('goKind', `${X.NAME[k]}を選ぶ`, '', i ? '' : 'main', `data-v="${k}"`)).join('')}</div><button type="button" class="bt thin" data-a="close"><b>閉じる</b></button></div>`; document.body.appendChild(o); X.guard(); K.secret(o.querySelector('canvas'), x);
  }
  function pref(p) {
    const o = p === 'old', L = (o ? all('old') : of(+p)).map(x => ({ x, c: C.cardOf(x), g: X.D.got[x.id] || 0 })).sort((a, b) => !!b.g - !!a.g || b.c.final - a.c.final || b.c.pts - a.c.pts), g = L.filter(x => x.g), F = L.filter(x => (rar === 'a' ? 1 : rar === 'g' ? x.g : x.c.final === +rar)), a = o ? null : prefs()[+p];
    X.show('book', `${X.head(o ? '復刻の棚' : K.NAMES[p], 'book')}<p class="nt"><b>${g.length}／${L.length}校</b>${a && a.to ? `　あと${a.to - a.n}校で${MED[a.m + 1]}のしるし` : ''}<br>まだ引いていない学校は、段だけが見えます</p><div class="chs">${[['a', 'すべて'], ['g', '引いた学校'], ...[5, 4, 3, 2, 1, 0].map(r => [String(r), C.RAR[r]])].map(([v, l]) => `<button type="button" aria-pressed="${v === rar}" data-a="rar" data-v="${v}:${p}">${l}<small>${v === 'a' ? L.length : v === 'g' ? g.length : L.filter(x => x.c.final === +v).length}</small></button>`).join('')}</div><div class="ls">${F.slice(0, 460).map(({ x }) => item(x, o)).join('') || '<p class="nt">まだ、ありません</p>'}</div>`);
  }
  // ---------- 出やすさ ----------
  function odds() {
    const t = C.T, s = C.STAT, per = v => `約${Math.round(100 / v)}パックに1回`, row = (n, L) => `<tr><th>${n}</th>${L.map(v => `<td>${v ? v.toFixed(1) : 0}</td>`).join('')}</tr>`, th = `<tr><th></th>${C.RAR.map(r => `<th>${r}</th>`).join('')}</tr>`;
    X.sheet('出やすさ', `<h3>1パック（5枚）に、1枚以上入る割合</h3><table><tr><th></th><th>SR以上</th><th>SSR以上</th><th>UR</th></tr>${[['通常・今日', s.now], ['復刻', s.old], ['名門', s.mei]].map(([n, q]) => `<tr><th>${n}</th><td>${q.pack.sr}%</td><td>${q.pack.ssr}%</td><td>${q.pack.ur}%<small>${per(q.pack.ur)}</small></td></tr>`).join('')}</table>
      <h3>カード1枚の出現率（昇格を含む・%）</h3><table>${th}${row('通常・今日', s.now.card)}${row('復刻', s.old.card)}${row('名門', s.mei.card)}</table><h3>カード1枚の出現率（昇格なし・%）</h3><table>${th}${row('通常・今日', s.now.base)}${row('復刻', s.old.base)}${row('名門', s.mei.base)}</table><h3>切り口からもれる光の色と、中身</h3><table class="lgt"><tr><th></th><th>SR以上</th><th>SSR以上</th><th>UR</th></tr>${['白', '青', '金', '虹'].map((n, i) => `<tr><th><i class="g${i}"></i>${n}の光</th>${C.stat(X.kind).light[i].map(v => `<td>${v}%</td>`).join('')}</tr>`).join('')}</table><p class="sm2">いま選んでいる${X.SHORT[X.kind]}の値です。切り始める前に中身は決まっていて、途中でやめても変わりません。</p><p class="sm2">並んだパックは、どれを選んでも出やすさは同じです。20万パックを開けて数えた値です。${t.god * 100}%（約${Math.round(1 / t.god)}パックに1回）で、5枚とも強い特別なパックが出ます。</p>
      <details><summary>段と得点の決まり</summary><p>はじめの段は、甲子園の出場数（春と夏の合計）で決まります。C 0回・U 1〜4回・R 5〜11回・SR 12〜19回・SSR 20〜29回・UR 30回から。そこから、プロに進んだOBの実績で1〜2段上がることがあります。</p><p>OBの点は、プロに進んだ選手1人ごとに、下の表で決まります。実績がいくつあっても、いちばん上の1つだけを数えます。カードに名前が出る3人（点の高い順）の合計が、その学校のOBの点です。</p><table class="obt">${C.OB.slice(1).reverse().map(o => `<tr><th>${o.n}</th><td>${o.d}</td><td><b>${o.p}点</b></td></tr>`).join('')}</table><p>OBの点が${t.up[0]}点で1段、${t.up[1]}点で2段上がります。甲子園に出ていない学校も、${t.zero}点あればSRになります。</p><p>甲子園の成績は、1回ごとに優勝${t.win[0]}点・準優勝${t.win[1]}点・ベスト4 ${t.win[2]}点・ベスト8 ${t.win[3]}点。はじめての優勝は、さらに${t.first}点。</p><p>得点＝出場数＋OBの点＋成績の点。甲子園に出ていない学校はOBの点が${t.mulZero}倍、復刻は全体が${t.mulOld}倍です。カードを大きくすると、1枚ずつの内訳が見られます。</p><p>めくる前にカードが光るのは予告です。金の半分以上はSR以上で、残りは外れます。まれに出る虹は、URが決まっています。光らないSRやURも多くあります。</p>
      <h3>はじめの段の割合（カード1枚あたり・%）</h3><table>${th}${[['1・2枚目', t.odds[0]], ['3枚目', t.odds[2]], ['4枚目', t.odds[3]], ['5枚目', t.odds[4]], ['復刻', t.old], ['名門', t.mei]].map(([n, L]) => row(n, L)).join('')}</table></details>`);
  }
  // ---------- ランキング ----------
  // 点の取りやすさがパックごとに違うので、順位もパックごとに分ける。今日の1パックは全員が同じ5枚なので、順位は付けない
  const RK = ['now', 'old', 'mei']; let rk = 'now';
  async function rank(k) {
    rk = RK.includes(k) ? k : RK.includes(X.kind) ? X.kind : 'now'; const b = X.D.best[rk], g = X.D.reg[rk], m = X.D.sent[rk], done = g && m && m.seed === g.seed;
    const o = X.sheet('全国ランキング', `<div class="seg s3" role="tablist">${RK.map(v => `<button type="button" role="tab" aria-selected="${v === rk}" data-a="rk" data-v="${v}">${X.SHORT[v]}</button>`).join('')}</div><p class="sm2">点の取りやすさが違うため、順位はパック別</p><div class="mb"><span>${X.NAME[rk]}の自己ベスト</span><b>${b ? b.total : 'まだ'}</b><small id="rkMe">${b ? C.band(rk, b.total).n : '開けると、ここに残ります'}</small></div><div id="rkIn"></div><div id="rkL"><p class="nt">${PackRank.ready ? '読み込んでいます' : '全国ランキングは準備中です'}</p></div>`);
    if (!PackRank.ready) return;
    const off = b && (!g || b.total > g.total) ? `<p class="sm2">${g ? `${b.total}点は、ランキングにつながっていないときに引いたため、登録できるのは${g.total}点です` : 'この自己ベストは、ランキングにつながっていないときに引いたため、登録できません。つながっているときに引いたパックなら登録できます'}</p>` : '';
    X.$('#rkIn').innerHTML = off + (g ? `<label>ニックネーム<input id="nick" maxlength="10" value="${esc(X.set.nick)}" autocomplete="off"></label><p class="er" id="nkE" role="alert"></p>${X.btn('send', done ? '名前を変えて送り直す' : `${g.total}点を登録する`, '', done ? '' : 'main')}<p class="sm2">名前は全員に見えます。本名は入れないでください。送るのは、名前・合計・引いた5校と、この端末用のランダムな番号だけです</p>` : '');
    const T = await PackRank.top(rk); if (!o.isConnected || !X.$('#rkL')) return; let L = T && T.list ? T.list.map(x => ({ nick: x.nick, total: x.total })) : null;
    if (L && m) { let i = L.findIndex(x => x.nick === m.nick && x.total === m.total); if (i < 0 && Date.now() - m.at < 18e4) { L.push({ nick: m.nick, total: m.total }); L.sort((x, y) => y.total - x.total); i = L.findIndex(x => x.nick === m.nick && x.total === m.total); } if (i >= 0) L[i].me = 1; } // 登録したばかりの分は、一覧に載るまで1分ほどかかる
    if (L) L = L.slice(0, 100); if (L && g) { const n = L.filter(x => x.total > g.total).length + 1; X.$('#rkMe').textContent = n > 100 ? `100位まで、あと${Math.round((L[L.length - 1].total - g.total) * 10) / 10}点` : done ? `登録ずみ・${n}位` : `${b.total > g.total ? `${g.total}点で` : 'いま'}登録すると${n}位`; }
    X.$('#rkL').innerHTML = !L ? '<p class="nt">いまは、つながりません。自己ベストは、この端末に残っています</p>' : !L.length ? '<p class="nt">まだ、だれも登録していません</p>' : `<h3>${X.NAME[rk]}の上位100人</h3><ol class="tp">${L.map(x => `<li${x.me ? ' class="me1"' : ''}><b>${esc(x.nick)}</b><span>${Number(x.total) || 0}</span></li>`).join('')}</ol>`;
  }
  // ---------- シェア ----------
  const cur = () => X.P || (X.D.hist[0] && Object.assign(C.draw(X.D.hist[0].k, X.D.hist[0].s), { kind: X.D.hist[0].k }));
  function shareText(Q) { const b = C.bestOf(Q), B = C.band(Q.kind, Q.total); return `【高校野球パック】${X.NAME[Q.kind]}を開封\n合計 ${Q.total}点（評価「${B.n}」${B.top ? `・上位${B.top}%` : ''}）\n一番光った1枚：${b.n}（${C.RAR[b.final]}・甲子園${b.kos}回）${b.title ? `\n${b.title}` : ''}\n※出場数は2025年夏（第107回）まで\n${X.URL_}`; }
  // 5枚とも、学校の名前と段が読める大きさで並べる（上に3枚・下に2枚）
  async function shareImage(Q) {
    const W = 1200, cv = K.mk(W, 1350), old = Q.kind === 'old', ink = old ? '#f3dfae' : '#14223d', B = C.band(Q.kind, Q.total), L = Q.cards.slice().sort((a, b) => b.final - a.final || b.pts - a.pts), RC = ['#7d8796', '#5b7089', '#3f66ad', '#a4701a', '#7b3fb5', '#c8311f'], cw = 330, ch = cw * 880 / 630, art = [], cr = [];
    for (const c of L) { const f = K.mk(1, 1); await X.paint(f, c, c.final, false); root.PackFoil.bake(f, c, c.final); art.push(f); if (c.d && c.d.ph && c.d.ph[2] > 1) cr.push(`${c.n} ${c.d.ph[1]}（${K.LIC[c.d.ph[2]][0]}）`); }
    // 写真の作者（表示が必要な使用条件のものだけ）。1件ごとに区切り、入りきらない分は、絵を縦に伸ばして入れる
    let g = cv.getContext('2d'); const z = 26, lh = 36, R = []; g.font = `600 ${z}px ${K.SANS}`; cr.forEach((t, i) => { const u = (i ? '' : '写真（加工あり）：') + t + (i < cr.length - 1 ? '、' : ''), k = R.length - 1; if (k < 0 || g.measureText(R[k] + u).width > W - 100) R.push(u); else R[k] += u; });
    const y0 = 1262, H = y0 + R.length * lh + 88; cv.height = H; g = cv.getContext('2d');
    g.fillStyle = K.grad(g, 0, 0, 0, H, old ? ['#2b2118', '#0e0a07'] : ['#cfe9fa', '#ffffff', '#dfeaf2']); g.fillRect(0, 0, W, H); K.text(g, '高校野球パック', 50, 78, { size: 50, max: 480, c: ink }); K.text(g, X.NAME[Q.kind], 50, 124, { size: 32, max: 400, w: 700, c: ink });
    K.text(g, String(Q.total), W - 50, 100, { size: 96, max: 380, a: 'right', c: old ? '#f0c45a' : '#c8311f' }); K.text(g, `合計・評価「${B.n}」${B.top ? `上位${B.top}%` : ''}`, W - 50, 144, { size: 32, max: 600, a: 'right', w: 700, c: ink });
    const at = [[65, 172], [435, 172], [805, 172], [250, 728], [620, 728]]; for (let i = 0; i < 5; i++) {
      const c = L[i], [x, y] = at[i]; g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 20; g.shadowOffsetY = 9; g.drawImage(art[i], x, y, cw, ch); g.restore();
      const cy = y + ch + 44; g.fillStyle = RC[c.final]; K.rr(g, x, cy - 30, 58, 38, 8); g.fill(); K.text(g, C.RAR[c.final], x + 29, cy - 2, { size: 27, max: 52, a: 'center', c: '#fff' }); K.text(g, String(c.pts), x + cw, cy, { size: 31, max: 90, a: 'right', c: ink }); K.text(g, c.n, x + 70, cy, { size: 33, min: 20, max: cw - 70 - 86, c: ink });
    }
    R.forEach((l, i) => K.text(g, l, 50, y0 + 20 + i * lh, { size: z, max: W - 100, w: 600, c: old ? '#d8c594' : '#3d475c' }));
    K.text(g, `${Q.combo.map(c => c.n).join('・') || L[0].title || ''}`, 50, H - 28, { size: 30, max: 680, w: 700, c: ink }); K.text(g, 'dreamteam9.com', W - 50, H - 28, { size: 38, max: 380, a: 'right', c: ink }); return cv;
  }
  async function share() { const Q = cur(); if (!Q) return; const o = X.sheet('シェア', `<img id="shImg" alt="開封の結果の画像">${canFile() ? '<button type="button" class="bt main" data-a="postImg"><b>画像つきでシェア</b><small>XやLINEを選べる</small></button><button type="button" class="bt" data-a="postX"><b>Xに投稿<span class="sub">（文だけ）</span></b></button>' : '<button type="button" class="bt main" data-a="saveX"><b>画像を保存して、Xを開く</b><small>保存した画像を、投稿に付ける</small></button>'}<div class="rw"><button type="button" class="bt" data-a="imgSave"><b><span>画像を</span><span>保存</span></b></button><button type="button" class="bt" data-a="link"><b><span>リンクを</span><span>コピー</span></b></button><button type="button" class="bt" data-a="copy"><b><span>文を</span><span>コピー</span></b></button></div>`); const cv = await shareImage(Q); if (o.isConnected) X.$('#shImg').src = cv.toDataURL('image/jpeg', .9); }
  const file = async () => new File([await (await fetch(X.$('#shImg').src)).blob()], 'koukou-yakyu-pack.jpg', { type: 'image/jpeg' }), canFile = () => { try { return !!navigator.canShare && navigator.canShare({ files: [new File([new Blob(['a'])], 'a.jpg', { type: 'image/jpeg' })] }); } catch (e) { return false; } }, down = () => { const a = document.createElement('a'); a.href = X.$('#shImg').src; a.download = 'koukou-yakyu-pack.jpg'; a.click(); };
  const put = (t, m) => { const no = () => X.toast('コピーできませんでした'); if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => X.toast(m)).catch(no); else no(); };

  let names = null;
  const acts = {
    seek() { X.S.tap(); X.track('pack_seek'); seek(); }, sec(v) { X.S.tap(); secretBig(v); }, skMore(v) { X.S.tap(); const h = X.$('#sr') || X.$('#qr'); find(seekQ, h, +v); }, goKind(v) { X.S.tap(); X.close(); X.close(); X.toHome(v); },
    book() { X.S.tap(); book(); }, pref(v) { X.S.tap(); rar = 'a'; pref(v); }, area(v) { X.S.tap(); area = +v; X.$('#ar').innerHTML = chips(); X.$('#pf').innerHTML = grid(prefs()); }, rar(v) { X.S.tap(); const [r, p] = v.split(':'); rar = r; const y = scrollY; pref(p); scrollTo(0, y); }, own(v) { X.S.tap(); zoom(C.cardOf(C.get(v.startsWith('legacy_') ? 'old' : 'now', v))); },
    odds() { X.S.tap(); odds(); }, rank() { X.S.tap(); rank(); }, rk(v) { X.S.tap(); X.close(); rank(v); }, share() { X.S.tap(); X.track('pack_share'); share(); },
    async send() { const $ = X.$, n = $('#nick').value.trim(), k = rk; if (!names) { try { const d = await X.J('data/gacha-players.json'); names = PickCardSafety.buildRealNameSet(d.realNames || []); } catch (e) { names = new Set(); } } const e = PackRank.nick(n, names); if (e) { $('#nkE').textContent = e; return; } if (PackRank.left()) { $('#nkE').textContent = `あと${PackRank.left()}秒たつと、もう一度送れます`; return; } X.set.nick = n; if (!X.set.pid) X.set.pid = PackRank.pid(); X.store.set(X.SET, X.set); const b = X.D.reg[k], Q = Object.assign(C.draw(k, b.seed), { kind: k }), bt = $('[data-a=send]'); if (bt) bt.disabled = true; try { const r = await PackRank.send(Q, n, b.day, b.sig, X.set.pid); X.D.sent[k] = { nick: n, total: b.total, seed: b.seed, at: Date.now() }; X.save(); X.track('pack_rank_send'); X.close(); rank(k); X.toast(r && r.rank ? `登録しました。いま${r.rank}位` : '登録しました'); } catch (x) { if (bt) bt.disabled = false; $('#nkE').textContent = PackRank.why(x); } },
    async imgSave() { if (!X.$('#shImg').src) return; X.track('pack_image_save'); try { if (canFile()) { await navigator.share({ files: [await file()] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } down(); },
    async postImg() { if (!X.$('#shImg').src) return; X.track('pack_share_image'); try { await navigator.share({ files: [await file()], text: shareText(cur()) }); } catch (e) { if (!e || e.name !== 'AbortError') acts.postX(); } }, saveX() { if (!X.$('#shImg').src) return; down(); acts.postX(); },
    postX() { X.track('pack_share_x'); window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText(cur()))}`, '_blank', 'noopener,noreferrer'); }, copy() { put(shareText(cur()), '文をコピーしました'); }, link() { X.track('pack_link_copy'); put(X.URL_, 'リンクをコピーしました'); }
  };
  root.PackPanels = { init(x) { X = x; return acts; }, side, rates, fill, gain, zoom, shareText: () => shareText(cur()) };
})(window);
