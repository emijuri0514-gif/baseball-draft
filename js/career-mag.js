// スカウト20年記：ドラフト特集号。会議の前に出る架空の雑誌『ドラフト画報』で、まだ見ていない選手も一覧で確かめられる
// ・注目の30人（順位・寸評・即戦力と将来性の印）、12球団の1位予想、同僚の推し（なぜ推すのか）の3つ
// ・印と予想は、編集部の見立て。本当の力とは少しずれるので、外れることもある。ほとんど知られていない選手は載らない
// ・ゲームの乱数は使わない（あとの展開を変えないため）
(function (root) {
  'use strict';
  const K = root.CareerKit, { V, act, C, D, M, DR, $, esc, put, btn, go, openSheet, toast, snd, ga, pn, who, mug } = K, S = () => K.S, N = 30, NAME = 'ドラフト画報', MARK = ['△', '○', '◎'];
  const hash = (a, b, c) => { let x = (a * 374761393 + b * 668265263 + c * 1274126177) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

  // ---------- 誌面を作る ----------
  const grade = (v, a, b) => (v >= a ? 2 : v >= b ? 1 : 0);
  function make(s) {
    if (s.mag && s.mag.y === s.year && s.mag.A) return s.mag; const mk = DR.market(s), h = (c, k) => hash(s.year, c.id, k) - 0.5, A = C.open(s);
    const L = A.filter(c => c.fame >= 22 || c.sea === 2).map(c => [c, (c.sea === 2 ? (100 - c.fame) * 0.12 : mk[c.id]) + h(c, 3) * 9 - (c.fame - 50) * 0.06]).sort((a, b) => a[1] - b[1]).slice(0, N).map(x => x[0]), m = {};
    A.forEach(c => { m[c.id] = [grade(C.nowOf(c) + h(c, 5) * 7, 66, 57), grade(C.topOf(c) + h(c, 7) * 8, 76, 71)]; });
    // 1位予想：本命は6割。残りは、2番手か3番手を挙げて外す
    const T = {}, Q = L.filter(c => c.sea !== 2); D.TEAMS.forEach((t, i) => { if (t.name === s.team) { T[t.name] = (Q.find(c => C.fits(s, c)) || Q[0]).id; return; } const R = Q.map(c => [c, DR.value(s, t.name, c)]).sort((a, b) => b[1] - a[1]), u = hash(s.year, i + 900, 11); T[t.name] = R[u < 0.6 ? 0 : u < 0.86 ? 1 : 2][0].id; });
    // 2位から先の狙い：1位で消えそうな選手を除いて、その球団の見立てが高い2人
    const A2 = {}, rest = Q.filter(c => mk[c.id] >= 11 && !Object.values(T).includes(c.id)); D.TEAMS.forEach((t, i) => { if (t.name !== s.team) A2[t.name] = rest.map(c => [c.id, DR.value(s, t.name, c) + (hash(s.year, i + 700, c.id) - 0.5) * 1.5]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]); });
    s.mag = { y: s.year, L: L.map(c => c.id), m, T, A: A2 }; [...s.mag.L, ...s.board.map(b => b.id)].forEach(id => { const c = C.byId(s, id); if (c && !c.f) c.seen = 1; }); return s.mag;
  }
  const mag = () => { const s = S(); return s && s.mag && s.mag.y === s.year ? s.mag : null; };
  // その選手の、雑誌での扱い。n：何位か（0は圏外）
  function of(c) { const g = mag(); if (!g || !c || c.f || !g.m[c.id]) return null; const [r, f] = g.m[c.id]; return { n: g.L.indexOf(c.id) + 1, r, f }; }
  // どの球団が狙っているか（自分の球団は除く）と、何位で消えそうか。消える順位は、順位を決める画面の「残る」と同じ計算で出す
  let mk0 = null; const market = () => { const s = S(), k = `${s.team}${s.year}`; if (!mk0 || mk0.k !== k) mk0 = { k, m: DR.market(s) }; return mk0.m; };
  const aim = c => { const g = mag(), o = { a: [], b: [] }; if (g && g.A) D.TEAMS.forEach(t => { if (t.name === S().team) return; if (g.T[t.name] === c.id) o.a.push(t); else if (g.A[t.name].includes(c.id)) o.b.push(t); }); return o; };
  // hot：2位以降で推すと、ほぼ消えている
  function fate(c) { if (!mag() || !c || c.f || c.sea === 2) return null; const n = aim(c).a.length, r = market()[c.id], out = [1, 2, 3, 4].find(i => DR.remain(r, i) < 0.5); if (n > 1) return { hot: 1, t: `1位で${n}球団が競合しそう` }; if (n) return { hot: 1, t: `1位で${aim(c).a[0].name}が狙いそう` }; return out ? { hot: out === 1 ? 1 : 0, t: `${out}位${out > 1 ? 'までに' : 'で'}消えそう` } : { hot: 0, t: '5位でも残りそう' }; }
  const LINE = {
    p: { pow: ['空振りを奪う球の力', '高めの球で押し込める', '力でねじ伏せる投球'], con: ['四球で崩れない制球', '外角低めに集められる', '狙った所へ投げ分ける'], sta: ['最後まで球威が落ちない', '球数が増えても乱れない', '投げ込んできた体の強さ'], vel: ['最速{k}km/hの{h}腕', '{k}km/hまで出る{h}腕', '球速は{k}km/h。まず速さで目を引く'] },
    b: { meet: ['どんな球にも合わせる打撃', '追い込まれてからも粘れる', '左右に打ち分けられる'], pow: ['当たれば柵を越える長打', '打球の速さが目を引く', '長打で流れを変えられる'], run: ['塁に出れば走る足', '内野ゴロを安打にする足', '次の塁を狙い続ける'], def: ['試合を変える守り', '守りから計算できる', '送球まで隙がない'], eye: ['ボール球を振らない目', '四球を選んで塁に出る', '球を長く見られる'] }
  };
  const word = c => { const T = LINE[c.m][c.top], t = T[Math.floor(hash(S().year, c.id, 17) * T.length)].replace('{k}', c.now.kmh).replace('{h}', c.hand), low = c.low && (c.lowOpen || c.lv >= 3 || (c.fame >= 45 && hash(S().year, c.id, 13) < 0.5)); return `${t}${low ? `。課題は${D.LABEL[c.m][c.low]}` : ''}`; };
  const marks = g => `<span class="mzm"><i>即戦力<b class="m${g.r}">${MARK[g.r]}</b></i><i>将来性<b class="m${g.f}">${MARK[g.f]}</b></i></span>`;

  // ---------- 表紙 ----------
  const SHOT = { p: ['candidate/paper-pitcher', 'candidate/paper-pitcher2', 'career/paper-dayp', 'career/paper-pitcher3'], b: ['candidate/paper-batter', 'candidate/paper-batter2', 'career/paper-dayb', 'career/paper-batter3'], c: ['career/paper-catcher2'] };
  V.mag = () => {
    const s = S(), g = make(s), c = C.byId(s, g.L[0]), P = SHOT[c.pos === '捕手' ? 'c' : c.m], src = P[s.year % P.length], hs = g.L.slice(0, 12).filter(i => C.byId(s, i).cat === 'hs').length;
    put('ドラフト特集号', `<section class="mgz" aria-label="${NAME}　10月号の表紙"><div class="mzp${!/catcher/.test(src) && (c.hand === '左') !== src.endsWith('batter2') ? ' flip' : ''}" style="background-image:url(images/${src}.webp)"></div><p class="mzt">${NAME}</p><p class="mzi"><span>10月号</span><span>${s.year}年目</span></p><div class="mzc"><p class="mzs"><b>${esc(c.nm)}</b>${who(c)}</p><h2>ドラフト特集<br>注目の${N}人</h2><p>12球団は、だれを狙うか<br>上位12人のうち、高校生は${hs}人</p></div></section>`, { bar: btn('magRead', '中を見る', { main: 1 }) + btn('magNext', '会議へ進む') });
  };

  // ---------- 中身 ----------
  let st = { t: 'l', f: 'all', by: 't', more: 0, y: 0 }, back = 0;
  const CAT = { all: ['全員', () => 1], hs: ['高校', c => c.cat === 'hs'], univ: ['大学', c => c.cat === 'univ'], corp: ['社会人ほか', c => c.cat === 'corp' || c.cat === 'ind'] };
  const fit = c => (C.fits(S(), c) ? '<em class="mzf">補強に合う</em>' : ''), pushBy = c => { const b = S().board.find(b => b.id === c.id && b.by !== 'me'); return b ? `<em class="mzu">${C.mateOf(S(), b.by).name}の推し</em>` : ''; };
  const fateTag = c => { const f = fate(c); return f ? `<span class="mzh${f.hot ? ' hot' : ''}">${f.t}</span>` : ''; };
  const line = (c, no, sub, right, k = '', x = '') => `<button type="button" class="mzr${k}" data-a="magOpen" data-v="${c.id}"><b class="mzo">${no}</b>${mug(c)}<span class="mzx"><b>${esc(c.nm)}${fit(c)}${pushBy(c)}</b><small>${pn(c.pref)}　${who(c)}${x}</small><span>${sub}</span>${k ? '' : fateTag(c)}</span>${right}</button>`;
  // 試合を見たのに、載っていない選手：ほかの球団に知られていない、自分だけの材料
  const left = () => { const L = C.open(S()).filter(c => c.lv && !of(c).n); return L.length && st.f === 'all' && st.more ? `<p class="nt lf">あなたが試合を見た選手のうち、${L.slice(0, 3).map(c => `<b>${esc(c.nm)}</b>`).join('、')}${L.length > 3 ? `ほか${L.length - 3}人` : ''}は、載っていません。</p>` : ''; };
  function list() { const s = S(), A = mag().L.map(i => C.byId(s, i)), L = A.map((c, i) => [c, i + 1]).filter(([c]) => CAT[st.f][1](c)), T = L.slice(0, st.more ? N : 8); return `<div class="flt mf" role="group" aria-label="絞り込み">${Object.entries(CAT).map(([k, [t, f]]) => { const n = A.filter(f).length; return `<button type="button" data-a="magF" data-v="${k}" aria-pressed="${st.f === k}"${n ? '' : ' disabled'}>${t}<small>${n}</small></button>`; }).join('')}</div>${T.map(([c, i]) => line(c, i, c.sea === 2 ? '海を渡ると、会見で話した' : word(c), marks(of(c)))).join('')}${L.length > T.length ? `<button type="button" class="mr" data-a="magMore">残り${L.length - T.length}人も見る</button>` : ''}${left()}<p class="nt">印は、編集部の見立てです。外れることもあります。</p>`; }
  // 球団別：1位の予想と、2位から先の狙い。選手別：1位の予想を、選手でまとめる
  const sw = () => `<div class="flt mf two2" role="group" aria-label="並べ方">${[['t', '球団別'], ['p', '選手別']].map(([k, t]) => `<button type="button" data-a="magBy" data-v="${k}" aria-pressed="${st.by === k}">${t}</button>`).join('')}</div>`;
  const aims = () => (st.by === 'p' ? guess() : teams());
  function teams() { const s = S(), g = mag(), nm = id => C.byId(s, id), chip = id => `<button type="button" data-a="magOpen" data-v="${id}">${esc(nm(id).nm)}<small>${who(nm(id))}</small></button>`; return `${sw()}${D.TEAMS.filter(t => t.name !== s.team).map(t => { const c = nm(g.T[t.name]), n = aim(c).a.length; return `<section class="mzq" style="--c:${t.color}"><h3>${t.name}</h3><div><button type="button" class="a1" data-a="magOpen" data-v="${c.id}"><i>1位</i>${esc(c.nm)}<small>${who(c)}${n > 1 ? `<b>${n}球団が競合しそう</b>` : ''}</small></button><p><i>次の狙い</i>${g.A[t.name].map(chip).join('')}</p></div></section>`; }).join('')}<p class="nt">編集部の予想です。1位も次の狙いも、当たるのは半分弱です。</p>`; }
  function guess() { const s = S(), g = mag(), G = {}; D.TEAMS.forEach(t => { (G[g.T[t.name]] = G[g.T[t.name]] || []).push(t); }); return `${sw()}${Object.entries(G).map(([id, T]) => [C.byId(s, +id), T]).sort((a, b) => b[1].length - a[1].length || (of(a[0]).n || 99) - (of(b[0]).n || 99)).map(([c, T]) => `<button type="button" class="mzr gs" data-a="magOpen" data-v="${c.id}">${mug(c)}<span class="mzx"><b>${esc(c.nm)}${fit(c)}${pushBy(c)}</b><small>${pn(c.pref)}　${who(c)}</small><span class="mzb">${T.map(t => `<i style="--c:${t.color}"${t.name === s.team ? ' class="me"' : ''}>${t.name}</i>`).join('')}</span></span><span class="mzn">${T.length > 1 ? `<b>${T.length}</b>球団` : '単独'}</span></button>`).join('')}<p class="nt">毎年、当たるのは12球団のうち5球団ほどです。</p>`; }
  const strong = c => /強豪|1部|名門/.test(c.place), key = c => (c.top === 'vel' ? '球の速さ' : D.LABEL[c.m][c.top]), WHY = {
    old: c => (strong(c) ? [`${c.place}で揉まれてきた。外れない`, `${c.place}の出だ。厳しい練習を知っている`] : c.fame >= 60 ? ['新聞で何度も名前を見た。間違いない', '名前で客も呼べる'] : C.fits(S(), c) ? ['補強ポイントに合う。現場も欲しがっている', '現場の注文どおりの選手だ'] : ['監督さんと付き合いが長い。悪い話は聞かない', '昔から見てきた土地の子だ']),
    data: c => (c.cat === 'ind' ? ['独立リーグの成績が、頭ひとつ出ている', '独立リーグに置いておくには、惜しい数字だ'] : c.cat === 'hs' ? ['高校生で、この数字はなかなか出ない', '同じ年ごろの数字では、上のほうだ'] : (of(c) || {}).r === 2 ? ['1年目から計算できる数字だ', '一軍の平均と比べても、見劣りしない'] : C.fits(S(), c) ? ['数字は、補強ポイントに合っている', '足りない所を、数字で埋められる'] : ['数字がそろっている。大きく外れない', 'この順位なら、割に合う']),
    roman: c => [`${key(c)}は、今年の候補でも指折りだ`, `この${key(c)}だけで、飯が食える`]
  }, why = (b, c) => `「${WHY[b.by](c)[S().board.indexOf(b) < 3 ? 0 : 1]}」`;
  function push() { const s = S(), L = s.board.map((b, i) => [C.byId(s, b.id), b, i]).filter(x => x[1].by !== 'me'); return `<p class="nt lead">会議の下書きに入っている選手です。あなたの推薦が通ると、入れ替わります。</p>${L.map(([c, b, i]) => { const n = C.mateOf(s, b.by).name; return line(c, M.SLOT[i], `${n}${why(b, c)}`, marks(of(c)), ' ps', tag(c)).replace(/<em class="mzu">.*?<\/em>/, ''); }).join('') || '<p class="no">下書きは、全員あなたの推薦になりました。</p>'}`; }
  const TAB = { l: [`注目の${N}人`, list], g: ['球団の狙い', aims], p: ['同僚の推し', push] };
  function show(keep) { back = 0; openSheet(`<article class="doc mgd"><header><h2>${NAME}</h2><p>${S().year}年目　10月号　ドラフト特集</p></header><div class="tb" role="tablist">${Object.entries(TAB).map(([k, [t]]) => `<button type="button" role="tab" data-a="magTab" data-v="${k}" aria-selected="${st.t === k}">${t}</button>`).join('')}</div>${TAB[st.t][1]()}</article>`, keep ? 'mgp st' : 'mgp'); $('#sheet .pp').scrollTop = keep || 0; }
  act.magRead = v => { if (!mag()) return; make(S()); snd.page(); st = { t: TAB[v] ? v : 'l', f: 'all', by: st.by, more: 0, y: 0 }; ga('career_mag'); show(); };
  act.magTab = v => { snd.tap(); st = { ...st, t: v, y: 0 }; show(1); }; act.magF = v => { snd.tap(); st.f = v; st.more = 0; show(1); };
  act.magBy = v => { snd.tap(); st.by = v; show(1); };
  act.magMore = () => { const y = $('#sheet .pp').scrollTop; snd.tap(); st.more = 1; show(y); };
  // 選手を開いたあと、雑誌の同じ所へ戻れるようにする
  // もう推薦した選手・見送られた選手には、推薦のボタンを出さない
  const said = c => S().rejected.includes(c) || S().board.some(b => b.id === c && (b.by === 'me' || b.fix));
  const ribbon = id => { const a = $('#sheet .doc'), w = a && a.querySelector('[data-a=slot]'); if (w && said(+id)) w.parentNode.remove(); if (back && a && !$('#sheet .mzk')) a.insertAdjacentHTML('beforeend', `<div class="one mzk">${btn('magBack', `『${NAME}』にもどる`)}</div>`); };
  act.magOpen = v => { st.y = $('#sheet .pp').scrollTop; act.open(v); back = 1; ribbon(v); }; act.magBack = () => { snd.page(); show(st.y || 1); };
  const tab0 = act.ptab; act.ptab = v => { tab0(v); ribbon(v.slice(1)); }; const open0 = act.open; act.open = v => { back = 0; open0(v); }; const shut0 = act.shut; act.shut = v => ($('#sheet .mzk') ? act.magBack() : shut0(v));

  // ---------- ほかの画面から使う ----------
  const btnMag = t => (mag() ? `<button type="button" class="mr mgb" data-a="magRead" data-v="${t || 'l'}">『${NAME}』を見る</button>` : '');
  const pt = c => { const g = of(c); return g && g.n && !c.lv ? (N + 1 - g.n) / 6 : 0; }, rank = c => { const g = of(c); return g ? (g.n ? `${g.n}位` : '圏外') : ''; }, tag = c => (of(c) ? `<i class="mzg${of(c).n ? '' : ' off'}">画報 ${rank(c)}</i>` : '');
  // 調査書の行：評判の下に、雑誌での扱いと、推している同僚の理由
  const names = L => L.map(t => t.name).join('、');
  const aimLine = c => { const f = fate(c), o = aim(c); return f ? `<b${f.hot ? ' class="hot"' : ''}>${f.t}</b>${o.a.length > 1 || o.b.length ? `<small class="nx">${[o.a.length > 1 ? `1位候補　${names(o.a)}` : '', o.b.length ? `2位以降で狙う　${names(o.b)}` : ''].filter(Boolean).join('<br>')}</small>` : ''}` : ''; };
  const aimRow = (c, line) => (S().phase !== 'scout' && aimLine(c) ? line('狙う球団', aimLine(c)) : '');
  // 順位を決める画面の上：狙っている球団
  const aimBox = c => { const f = fate(c), o = aim(c); return f ? `<p class="mzw${f.hot ? ' hot' : ''}"><b>${f.t}</b>${o.a.length > 1 ? names(o.a) : o.b.length ? `2位以降で狙う球団　${names(o.b)}` : ''}</p>` : ''; };
  // 会議の下書き：自分が推した選手が、その順位まで残らなそうなとき
  const stay = (c, i) => (i && i < 5 && fate(c) && DR.remain(market()[c.id], i) < 0.35 ? `<i class="mzg">${M.SLOT[i]}では残らなそう</i>` : tag(c));
  const lines = (c, line) => { const g = of(c); if (!g || S().phase === 'scout') return ''; const b = S().board.find(b => b.id === c.id && b.by !== 'me'); return line('画報', `<b>${g.n ? `注目の${g.n}位` : '載っていない'}</b>${marks(g)}<small class="nx">${g.n ? word(c) : '印は、編集部に聞いた見立て'}</small>`) + (c.lv ? '' : aimRow(c, line)) + (b ? line(C.mateOf(S(), b.by).name, why(b, c)) : ''); };
  root.CareerMag = { NAME, make, of, rank, pt, tag, lines, btnMag, mag, aim, fate, fateTag, aimRow, aimBox, stay };
})(typeof window !== 'undefined' ? window : globalThis);
