// スカウト20年記の号外（1200×675）と、シェアの文
(function (root) {
  'use strict';
  // 紙面は js/scout-paper.js（ドラ1タイムズ）。ここでは、載せる言葉を決める
  function draw(cv, S, E) {
    const D = root.CareerData, en = S.endless, go = en && !S.over /* 節目の号外 */, ok = S.over === 'clear' || go, T = D.TEAMS.find(t => t.name === S.team), L = E.al.filter(a => a.war >= 1).slice(0, 3), life = root.CareerSeason.lifeLine, F = S.why || root.CareerEra.why(S), nn = ok ? root.CareerEra.nine(S) : null, best = nn ? [nn.field.find(x => x.p === '遊撃'), nn.field.find(x => x.p === '捕手'), nn.sp[0]].filter(x => x && x.a).slice(0, 3) : [];
    return root.ScoutPaper.draw(cv, {
      img: { src: `images/career/${go ? 'watch' : ok ? 'retire' : 'fired'}.webp`, top: 0, still: true }, color: T.color, credit: 'スカウト20年記　dreamteam9.com', top: `${S.year}年目`, badge: go ? '表彰' : ok ? '勇退' : '契約満了', name: ok ? E.grade === '勇退' ? '勇退' : E.grade : '契約満了', kicker: ok ? `${S.team}　${E.rank}` : F.k, main: go ? `勤続${S.year}年` : en ? `${S.year}年で勇退` : ok ? '20年を完走' : '電撃解任', sub: ok ? (/「/.test(E.name) ? E.name : `「${E.name}」`) : F.s,
      lead: L.length ? `教え子に${L[0].nm.replace(/[\s・]/g, '')}` : `${S.team}のスカウト`, body: `${ok ? `${[...(E.moved || []).map(m => m.from), S.team].join('と')}のスカウトとして${E.years}年を歩いた。${go ? '永年契約を結び、来年も歩く。' : ''}` : `${S.team}のスカウトが、${E.years}年目で職を解かれた。${F.b}`}入団した教え子は${E.al.length}人。${L.length ? `いちばんの教え子は${L[0].nm.replace(/\s/g, '')}で、${life(L[0]).replace(' ', '、')}。${L.length > 1 ? `${L.slice(1).map(a => a.nm.replace(/\s/g, '')).join('、')}も一軍で活躍した。` : ''}` : '一軍で活躍した教え子は、まだいない。'}${best.length > 1 ? `歴代ベストナインの${best.map(x => `${x.p.replace(/\d/, '')}は${bare(x.a.nm)}`).join('、')}。` : `最後の役職は${E.rank}。`}${E.fish ? `逃した魚は${E.fish.team}の${bare(E.fish.nm)}で、いまも夢に見る。` : ''}`,
      tableTitle: 'スカウトの成績', parts: [['発掘', '入団した選手', E.al.length], ['主力', '一軍の主力に', E.regulars], ['受賞', 'タイトルの数', E.titles], ['記録', '大記録の達成者', E.club.length], ['評価', '評価点', E.score]].map(([label, name, v], i) => ({ label, name, value: String(v), hot: i === 4 }))
    }, 'wide');
  }
  // 縦長の号外の下の段（調査の表と縦書きの記事）を、スマホ幅でも読める大きさで描き直す。長い記事は、紙面の下に横書きで出す（.xa）
  const JF = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic Medium", "YuGothic", "Meiryo", sans-serif', MF = '"Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "Noto Serif JP", "Noto Serif CJK JP", serif', ROT = /[ー〜～\-－（）()「」『』…―]/, HANG = /[、。]/, TINY = /[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/;
  function lower(cv, d) {
    const c = cv.getContext('2d'), y0 = 1000, L = 26, R = 1054, top = 1018, h = 306, put = (t, x, y, font, fill, al = 'left', max) => { c.font = font; c.fillStyle = fill; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y, max); };
    const down = (ch, x, y, s, font, fill) => { c.save(); c.translate(x, y); c.font = font; c.fillStyle = fill; c.textAlign = 'center'; c.textBaseline = 'middle'; if (ROT.test(ch)) c.rotate(Math.PI / 2); else if (HANG.test(ch)) c.translate(s * .55, -s * .55); else if (TINY.test(ch)) c.translate(s * .08, -s * .08); c.fillText(ch, 0, 0, s * 1.05); c.restore(); };
    c.save(); c.fillStyle = '#e6dfcc'; c.fillRect(0, 0, 1080, 49); put(d.top, L, 27, `800 34px ${JF}`, '#1c1917', 'left', 560); put(d.credit, R, 27, `800 32px ${JF}`, '#1c1917', 'right', 400);
    c.fillStyle = '#e4dcc8'; c.fillRect(0, y0, 1080, 1350 - y0);
    // 表：4行まで。いちばんの武器は赤い字
    const P = d.parts.slice().sort((a, b) => (b.hot ? 1 : 0) - (a.hot ? 1 : 0)).slice(0, 4), rh = (h - 58) / Math.max(3, P.length), w = 372; c.fillStyle = '#1c1917'; c.fillRect(L, top, w, 58); put(d.tableTitle, L + 14, top + 30, `900 36px ${JF}`, '#fff', 'left', w - 28);
    P.forEach((p, i) => { const y = top + 58 + rh * i; c.fillStyle = i % 2 ? '#d8cfb9' : '#efe8d8'; c.fillRect(L, y, w, rh); put(p.label, L + 14, y + rh / 2 + 2, `800 38px ${JF}`, '#1c1917', 'left', 190); put(p.value, L + w - 14, y + rh / 2 + 2, `900 ${p.value.length > 5 ? 38 : 46}px ${JF}`, p.hot ? '#c8102e' : '#1c1917', 'right', 168); }); c.strokeStyle = '#1c1917'; c.lineWidth = 2; c.strokeRect(L, top, w, h);
    // 赤い見出しと記事
    const lead = [...d.lead], ls = Math.min(48, h / lead.length); lead.forEach((ch, i) => down(ch, R - 26, top + ls * (i + .5), ls, `900 ${ls * .96}px ${JF}`, '#c8102e'));
    const K = (d.brief.match(/[0-9]+|[^\s]/g) || []).flatMap(q => (/^[0-9]{3,}$/.test(q) ? [...q] : [q])), W = R - 66 - (L + w + 24); let s = 46, per = 0; for (; s >= 33; s--) { per = Math.floor(h / (s * 1.07)); let used = 0, n = 1; K.forEach(k => { if (used >= per && !HANG.test(k)) { n++; used = 0; } used++; }); if (n * s * 1.5 <= W && (used > 2 || s < 38)) break; }
    let x = R - 66 - s * .75, u = 0; K.forEach(k => { if (u >= per && !HANG.test(k)) { x -= s * 1.5; u = 0; } down(k, x, top + s * 1.07 * (u + .5), s, `700 ${k.length > 1 ? s * .9 : s}px ${MF}`, '#1c1917'); u++; }); c.fillStyle = '#1c1917'; c.fillRect(L + w + 12, top, 2, h);
    const g = c.createRadialGradient(540, 675, 486, 540, 675, 972); g.addColorStop(0, 'rgba(160,130,80,0)'); g.addColorStop(1, 'rgba(160,130,80,.3)'); c.globalCompositeOperation = 'multiply'; c.fillStyle = g; c.fillRect(0, y0, 1080, 350); c.restore(); return s;
  }
  // 紙面を描き、下の段を描き直し、記事の全文を紙面の下に出す
  const full = (cv, d) => { const e = cv.parentNode && cv.parentNode.querySelector('.xa'); if (e) { e.textContent = ''; const b = document.createElement('b'); b.textContent = d.lead; e.append(b, d.body); } };
  const sheet = (cv, d) => { full(cv, d); return root.ScoutPaper.draw(cv, d, 'tall').then(() => { cv.dataset.s = lower(cv, d); }); };
  // 縦長の号外：下の大見出しが大きいときは、その手前までで名前を終わらせる（最後の字が隠れないように）
  const room = main => Math.round(Math.min(512, 734 - 1.32 * Math.min(222, 1151 / [...main].length)));
  const SLOT = ['1位', '2位', '3位', '4位', '5位', '育成'], bare = s => s.replace(/\s/g, ''), colorOf = n => root.CareerData.TEAMS.find(t => t.name === n).color;
  // 教え子の一報（大記録・タイトル・主力になった年）と、逃した魚。q は career-season.js の flashes、o は写真
  function flash(cv, S, a, q, o) {
    const D = root.CareerData, P = D.PREFS[a.pref].name, kind = D.CATS[a.cat].name, nm = bare(a.nm), fish = q.k === 'fish', month = a.t0 !== undefined ? D.TURNS[a.t0].m.replace('前年', '') : '', found = `${a.y}年目の${month ? month + 'に' : ''}${P}で見つけた${kind}`;
    const why = { steal: '推したが、先に指名された。', reject: '会議で推したが、通らなかった。', pass: `${a.lv ? `${a.lv}回も足を運びながら、` : ''}会議では名前を出さなかった。` }[a.why] || '';
    return sheet(cv, {
      ...o, mode: a.m === 'p' ? 'pitcher' : 'batter', color: colorOf(fish ? a.team : a.tm || S.team), credit: 'スカウト20年記', top: `${S.year}年目　オフ`, badge: fish ? '痛恨' : '', name: a.nm, room: room(q.main), kicker: fish ? '逃した魚は大きい' : q.kick, main: q.main, sub: fish ? `${a.team}で大きく育った` : q.line,
      brief: fish ? `${a.y}年目のドラフトで、${a.team}が${SLOT[a.r - 1]}で指名した選手。${why || '今年、花が開いた。'}` : `${found}。ドラフト${SLOT[a.r - 1]}で入団し、${q.t + 1}年目で${q.k === 'club' ? '大記録に届いた' : q.k === 'title' ? '頂点に立った' : 'チームの柱になった'}。`,
      lead: fish ? '担当は見ていた' : q.k === 'club' ? 'スカウトの勲章' : q.k === 'title' ? '見つけた人がいる' : '担当の目に狂いなし',
      body: fish ? `${a.team}の${nm}が、${q.main === '主力' ? '主力に育った' : `${q.main}に輝いた`}。${a.y}年目のドラフトで、${a.team}が${SLOT[a.r - 1]}で指名した選手だ。${S.team}の担当スカウトは、この選手を知っていた。${why}今季は${q.line.replace(/ /g, '、')}。逃した魚は、毎年大きくなっていく。` : `${a.tm || S.team}の${nm}が、入団${q.t + 1}年目で${q.k === 'club' ? `${q.main}を達成した` : q.k === 'title' ? `${q.main}に輝いた` : '一軍の主力になった'}。${found}で、ドラフト${SLOT[a.r - 1]}で入団した。今季は${q.line.replace(/ /g, '、')}。担当スカウトが足で見つけた選手が、チームを支えている。`,
      tableTitle: '今季の成績', parts: q.nums.map(([label, value], i) => ({ label, name: '', value, hot: i === 0 }))
    });
  }
  // 1位の抽選に勝ったときの号外
  function won(cv, S, c, n, o) {
    const D = root.CareerData, P = D.PREFS[c.pref].name, kind = D.CATS[c.cat].name; return sheet(cv, {
      photo: o.photo, img: o.img, lefty: o.lefty, mode: c.m === 'p' ? 'pitcher' : 'batter', color: colorOf(S.team), credit: 'スカウト20年記', top: `${S.year}年目　10月`, name: c.nm, room: room('引き当てた'), kicker: `${n}球団競合`, main: '引き当てた', sub: `${S.team}が${P}の${kind}を獲得`, lead: 'くじ運も実力', brief: `${n}球団の競合を、くじで制した。担当は${c.lv}回の視察を重ね、会議で1位に推していた。`, body: `${n}球団が1位で競合した${P}の${bare(c.nm)}（${c.pos}）の交渉権を、${S.team}が引き当てた。担当スカウトは${c.lv}回の視察を重ね、編成会議で1位に推した。${S.vow && S.vow.id === c.id ? '公言どおりの指名が、最高の形で実った。' : ''}入団すれば、将来のチームを背負う選手になる。`,
      tableTitle: '担当スカウトの調査', parts: (o.parts.length ? o.parts : [['評判', '—', false]]).map(([label, v, hot]) => ({ label, name: hot ? 'いちばんの武器' : '', value: String(v), hot })) });
  }
  // 海を渡ると決めていた選手が、交渉で入団を決めたときの号外
  function sea(cv, S, c, o, q) {
    const D = root.CareerData, P = D.PREFS[c.pref].name, kind = D.CATS[c.cat].name, nm = bare(c.nm), vow = q.how === 'vow'; return sheet(cv, {
      photo: o.photo, img: o.img, lefty: o.lefty, mode: c.m === 'p' ? 'pitcher' : 'batter', color: colorOf(S.team), credit: 'スカウト20年記', top: `${S.year}年目　12月`, name: c.nm, room: room('逆転入団'), kicker: '米挑戦から一転', main: '逆転入団', sub: `${S.team}が${SLOT[q.r - 1]}で${q.r === 1 ? '強行' : ''}指名`, lead: '3度の交渉実る', brief: `渡米を表明していた${c.pos}を、10月に指名。担当が3度通い、12月の会見で入団を決めた。`,
      body: `アメリカへ渡ると表明していた${P}の${nm}（${c.pos}）が、${S.team}に入団すると発表した。${S.team}は10月のドラフトで、本人の意思を知ったうえで${SLOT[q.r - 1]}で指名。担当スカウトが3度の交渉を重ね、12月の会見で答えが出た。${vow ? '7年目が終わったら海を渡ることを認めると、契約書に書いた。' : 'いつか海を渡る夢は、捨てていないという。'}担当は${c.lv ? `${c.lv}回の視察を重ねた` : '最後まで通い続けた'}スカウトだ。`,
      tableTitle: '担当スカウトの調査', parts: (o.parts.length ? o.parts : [['評判', '全国区', false]]).map(([label, v, hot]) => ({ label, name: hot ? 'いちばんの武器' : '', value: String(v), hot })) });
  }
  // 1位指名を公言したときの号外（1080×1350）
  function vow(cv, S, c, o) {
    const D = root.CareerData, T = D.TEAMS.find(t => t.name === S.team), P = D.PREFS[c.pref].name, kind = D.CATS[c.cat].name, nm = c.nm.replace(/\s/g, ''), pos = c.m === 'p' ? `${c.pos}の${c.hand}腕` : c.pos;
    return sheet(cv, {
      photo: o.photo, img: o.img, lefty: o.lefty, mode: c.m === 'p' ? 'pitcher' : 'batter', color: T.color, credit: 'スカウト20年記', top: `${S.year}年目　10月`, name: c.nm, room: room('1位指名'), kicker: `${S.team}が公言`, main: '1位指名', sub: `${P}の${kind}　${pos}`,
      lead: c.sea === 2 ? '強行指名を予告' : c.fame >= 70 ? '競合避けられるか' : c.fame >= 45 ? '単独指名を狙う' : '他球団に衝撃走る', brief: `担当スカウトが${c.lv}回の視察を重ね、会議で推した。${c.sea === 2 ? '本人は渡米を表明している。' : c.fame >= 45 ? 'ほかの球団の出方が焦点になる。' : 'ほかの球団も確認に動き出した。'}`, body: `${S.team}は、${P}の${c.place}の${nm}（${pos}）を、ドラフト1位で指名すると公言した。担当スカウトが${c.lv}回の視察を重ね、編成会議で推した。${o.top ? `球団は、将来の主力と見ている。` : ''}${c.sea === 2 ? '本人は、日本のプロには進まずアメリカへ渡ると表明している。指名した後の入団交渉が焦点になる。' : c.fame >= 70 ? '全国の球団が追う注目の選手で、ほかの球団の出方が焦点になる。' : c.fame >= 45 ? 'ほかにも関心を持つ球団があり、手を引くかどうかが見ものだ。' : 'ほとんど名前を知られていなかった選手で、ほかの球団も確認に動き出した。'}`,
      tableTitle: '担当スカウトの調査', parts: (o.parts.length ? o.parts : [['評判', '—', false]]).map(([label, v, hot]) => ({ label, name: hot ? 'いちばんの武器' : '', value: String(v), hot }))
    });
  }
  const URL = 'https://dreamteam9.com/scout-career.html';
  // 途中の熱い場面のシェアの文
  function tell(S, k, a, q) {
    const nm = a.nm, P = root.CareerData.PREFS[a.pref].name; return `${k === 'sea' ? `アメリカへ渡ると決めていた${nm}を強行指名。3度の交渉で、逆転入団！ ${S.team}のスカウト${S.year}年目` : k === 'won' ? `${q.n}球団競合の${nm}を引き当てた！ ${S.team}のスカウト${S.year}年目` : k === 'fish' ? `逃した魚は大きかった……。見送った${nm}が、${a.team}で${q.main}に（${q.line}）` : `${P}で見つけた${nm}が、入団${q.t + 1}年目で${q.k === 'star' ? '一軍の主力に' : q.k === 'club' ? `${q.main}を達成` : `${q.main}に`}（${q.line}）`}\n#スカウト20年記\n${URL}`;
  }
  function text(S, E) { const b = E.al[0]; return `${S.endless ? (S.over ? `スカウトを${S.year}年続けて引退。称号は「${E.grade}」。` : `スカウト${S.year}年目、まだ続けてる。称号は「${E.grade}」。`) : S.over === 'clear' ? `スカウトを20年勤め上げて${E.grade}。` : `${(S.why || root.CareerEra.why(S)).x}、${E.years}年目で電撃解任……。`}呼び名は${/「/.test(E.name) ? E.name : `「${E.name}」`}\n発掘${E.al.length}人・主力${E.regulars}人・タイトル${E.titles}・評価点${E.score}${b ? `\nいちばんの教え子は${b.nm}（${root.CareerSeason.lifeLine(b)}）` : ''}\n#スカウト20年記\nhttps://dreamteam9.com/scout-career.html`; }
  // 歴代ベストナイン（1200×675）。グラウンドの線の上に9人、右に投手陣
  const JP = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic Medium", "YuGothic", "Meiryo", sans-serif', MIN = '"Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "Noto Serif JP", "Noto Serif CJK JP", serif';
  const AT = { 捕手: [352, 588], 一塁: [566, 414], 二塁: [468, 318], 三塁: [138, 414], 遊撃: [236, 318], 左翼: [134, 214], 中堅: [352, 150], 右翼: [570, 214], 指名打者: [590, 588] };
  function nine(cv, S, E, N) {
    cv.width = 1200; cv.height = 675; const c = cv.getContext('2d'), col = colorOf(S.team), life = a => root.CareerSeason.lifeLine(a).replace(' 0ホールド', '').replace('通算0セーブ ', '通算'), T = (t, x, y, font, fill, align = 'left', max) => { c.font = font; c.fillStyle = fill; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(t, x, y, max); };
    c.fillStyle = '#f3ecda'; c.fillRect(0, 0, 1200, 675); c.fillStyle = '#1b1712'; c.fillRect(0, 0, 1200, 74); c.fillStyle = col; c.fillRect(0, 74, 1200, 6);
    T('俺が発掘した　歴代ベストナイン', 26, 51, `800 35px ${MIN}`, '#f6efdd', 'left', 660); T(`${S.team}のスカウト　${S.year}年の記録`, 1174, 48, `700 20px ${JP}`, '#d9ccb0', 'right', 420);
    // グラウンド：外野の芝・内野の土・線
    c.save(); c.beginPath(); c.rect(0, 80, 716, 595); c.clip(); c.fillStyle = '#dfe3c6'; c.beginPath(); c.moveTo(352, 616); c.lineTo(-40, 224); c.quadraticCurveTo(352, -60, 744, 224); c.closePath(); c.fill(); c.strokeStyle = '#b9b08a'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#e6d2a8'; c.beginPath(); c.moveTo(352, 616); c.lineTo(168, 432); c.quadraticCurveTo(352, 232, 536, 432); c.closePath(); c.fill(); c.fillStyle = '#dfe3c6'; c.beginPath(); c.moveTo(352, 556); c.lineTo(246, 450); c.lineTo(352, 344); c.lineTo(458, 450); c.closePath(); c.fill(); c.strokeStyle = '#fffdf4'; c.lineWidth = 4; c.beginPath(); c.moveTo(-40, 224); c.lineTo(352, 616); c.lineTo(744, 224); c.stroke(); c.fillStyle = '#fffdf4'; [[246, 450], [352, 344], [458, 450]].forEach(([x, y]) => { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-8, -8, 16, 16); c.restore(); }); c.fillStyle = '#d3bd8d'; c.beginPath(); c.arc(352, 452, 19, 0, 7); c.fill(); c.restore();
    // 札：守備位置・名前・通算・素質
    const card = (x, y, p, a) => { const w = 196, h = 82; x -= w / 2; y -= h / 2; c.fillStyle = 'rgba(40,28,12,.22)'; c.fillRect(x + 3, y + 4, w, h); c.fillStyle = '#fffdf6'; c.fillRect(x, y, w, h); c.fillStyle = a ? '#b3281d' : '#a59a83'; c.fillRect(x, y, 34, h); [...p.replace('指名打者', 'DH')].forEach((q, i, L) => T(q, x + 17, y + h / 2 + 8 + (i - (L.length - 1) / 2) * 24, `800 20px ${JP}`, '#fff', 'center')); if (!a) { T('空席', x + 44, y + 49, `700 20px ${MIN}`, '#8d816a'); return; } const nm = a.nm.replace(/　/g, ' '), s = Math.min(26, 150 / [...nm].length * 1.06); T(nm, x + 43, y + 31, `800 ${s}px ${MIN}`, '#1b1712', 'left', 148); T(life(a).replace('通算', ''), x + 43, y + 53, `700 15px ${JP}`, '#3d3325', 'left', 148); T(`素質 ${a.from.slice(0, 2).join('＋')}`, x + 43, y + 72, `600 12.500px ${JP}`, '#7a6c54', 'left', 148); };
    N.field.forEach(({ p, a }) => card(...AT[p], p, a));
    // 投手陣
    const x0 = 730; c.fillStyle = '#e9dfc6'; c.fillRect(x0 - 14, 80, 484, 595); T('先発ローテーション', x0 + 4, 118, `800 23px ${MIN}`, '#b3281d'); const line = (y, k, a) => { c.fillStyle = '#cdbf9f'; c.fillRect(x0 + 4, y + 21, 440, 1.500); T(k, x0 + 4, y + 4, `800 ${k.length > 1 ? 17 : 25}px ${MIN}`, '#7a6c54'); if (!a) { T('空席', x0 + 64, y + 4, `700 20px ${MIN}`, '#8d816a'); return; } T(a.nm.replace(/　/g, ' '), x0 + 64, y - 1, `800 23px ${MIN}`, '#1b1712', 'left', 210); T(`素質 ${a.from.slice(0, 2).join('＋')}`, x0 + 64, y + 16, `600 12.500px ${JP}`, '#7a6c54', 'left', 210); T(life(a).replace('通算', ''), x0 + 444, y + 4, `700 17px ${JP}`, '#3d3325', 'right', 164); };
    N.sp.forEach((q, i) => line(156 + i * 50, String(i + 1), q.a)); T('救援', x0 + 4, 474, `800 23px ${MIN}`, '#b3281d'); N.rp.forEach((q, i) => line(512 + i * 50, q.p.replace('中継ぎ', '中継'), q.a));
    T(/「/.test(E.name) ? E.name : `「${E.name}」`, x0 + 4, 612, `800 23px ${MIN}`, '#1b1712', 'left', 440); T(`発掘${E.al.length}人　タイトル${E.titles}　評価点${E.score}`, x0 + 4, 638, `700 16px ${JP}`, '#3d3325', 'left', 440); T('スカウト20年記　dreamteam9.com', x0 + 444, 662, `800 15px ${JP}`, '#7a6c54', 'right', 440);
  }
  function nineText(S, N) { const f = p => { const q = N.field.find(x => x.p === p); return q && q.a ? `${p} ${q.a.nm}` : ''; }, L = [f('捕手'), f('遊撃'), f('中堅'), N.sp[0].a ? `エース ${N.sp[0].a.nm}` : ''].filter(Boolean); return `${S.year}年で発掘した教え子の、歴代ベストナイン\n${L.join('\n')}\n${S.team}のスカウト\n#スカウト20年記\n${URL}`; }
  root.CareerShare = { sea, nine, nineText, draw, vow, flash, won, tell, text };
})(window);
