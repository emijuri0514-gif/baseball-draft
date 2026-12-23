// スカウト20年記の号外（1200×675）と、シェアの文
(function (root) {
  'use strict';
  // 紙面は js/scout-paper.js（ドラ1タイムズ）。ここでは、載せる言葉を決める
  function draw(cv, S, E) {
    const D = root.CareerData, ok = S.over === 'clear', T = D.TEAMS.find(t => t.name === S.team), L = E.al.filter(a => a.war >= 1).slice(0, 3), life = root.CareerSeason.lifeLine;
    return root.ScoutPaper.draw(cv, {
      img: { src: `images/career/${ok ? 'retire' : 'fired'}.webp`, top: 0, still: true }, color: T.color, credit: 'スカウト20年記　dreamteam9.com', top: `${S.year}年目`, badge: ok ? '勇退' : '契約満了', name: ok ? E.grade === '勇退' ? '勇退' : E.grade : '契約満了', kicker: `${S.team}　${E.rank}`, main: ok ? '20年を完走' : `${E.years}年目で退団`, sub: `「${E.name}」`,
      lead: L.length ? `教え子に${L[0].nm.replace(/[\s・]/g, '')}` : `${S.team}のスカウト`, body: `${S.team}のスカウトとして${E.years}年を歩いた。入団した教え子は${E.al.length}人。${L.length ? `いちばんの教え子は${L[0].nm.replace(/\s/g, '')}で、${life(L[0]).replace(' ', '、')}。${L.length > 1 ? `${L.slice(1).map(a => a.nm.replace(/\s/g, '')).join('、')}も一軍で活躍した。` : ''}` : '一軍で活躍した教え子は、まだいない。'}最後の役職は${E.rank}。${E.fish ? `逃した魚は${E.fish.team}の${bare(E.fish.nm)}で、いまも夢に見る。` : ''}`,
      tableTitle: 'スカウトの成績', parts: [['発掘', '入団した選手', E.al.length], ['主力', '一軍の主力に', E.regulars], ['受賞', 'タイトルの数', E.titles], ['記録', '大記録の達成者', E.club.length], ['評価', '評価点', E.score]].map(([label, name, v], i) => ({ label, name, value: String(v), hot: i === 4 }))
    }, 'wide');
  }
  const SLOT = ['1位', '2位', '3位', '4位', '5位', '育成'], bare = s => s.replace(/\s/g, ''), colorOf = n => root.CareerData.TEAMS.find(t => t.name === n).color;
  // 教え子の一報（大記録・タイトル・主力になった年）と、逃した魚。q は career-season.js の flashes、o は写真
  function flash(cv, S, a, q, o) {
    const D = root.CareerData, P = D.PREFS[a.pref].name, kind = D.CATS[a.cat].name, nm = bare(a.nm), fish = q.k === 'fish', month = a.t0 !== undefined ? D.TURNS[a.t0].m.replace('前年', '') : '', found = `${a.y}年目の${month ? month + 'に' : ''}${P}で見つけた${kind}`;
    const why = { steal: '推したが、先に指名された。', reject: '会議で推したが、通らなかった。', pass: `${a.lv ? `${a.lv}回も足を運びながら、` : ''}会議では名前を出さなかった。` }[a.why] || '';
    return root.ScoutPaper.draw(cv, {
      ...o, mode: a.m === 'p' ? 'pitcher' : 'batter', color: colorOf(fish ? a.team : S.team), credit: 'スカウト20年記', top: `${S.year}年目　オフ`, badge: fish ? '痛恨' : '', name: a.nm, kicker: fish ? '逃した魚は大きい' : q.kick, main: q.main, sub: fish ? `${a.team}で大きく育った` : q.line,
      lead: fish ? '担当は見ていた' : q.k === 'club' ? 'スカウトの勲章' : q.k === 'title' ? '見つけた人がいる' : '担当の目に狂いなし',
      body: fish ? `${a.team}の${nm}が、${q.main === '主力' ? '主力に育った' : `${q.main}に輝いた`}。${a.y}年目のドラフトで、${a.team}が${SLOT[a.r - 1]}で指名した選手だ。${S.team}の担当スカウトは、この選手を知っていた。${why}今季は${q.line.replace(/ /g, '、')}。逃した魚は、毎年大きくなっていく。` : `${S.team}の${nm}が、入団${q.t + 1}年目で${q.k === 'club' ? `${q.main}を達成した` : q.k === 'title' ? `${q.main}に輝いた` : '一軍の主力になった'}。${found}で、ドラフト${SLOT[a.r - 1]}で入団した。今季は${q.line.replace(/ /g, '、')}。担当スカウトが足で見つけた選手が、チームを支えている。`,
      tableTitle: '今季の成績', parts: q.nums.map(([label, value], i) => ({ label, name: '', value, hot: i === 0 }))
    }, 'tall');
  }
  // 1位の抽選に勝ったときの号外
  function won(cv, S, c, n, o) {
    const D = root.CareerData, P = D.PREFS[c.pref].name, kind = D.CATS[c.cat].name; return root.ScoutPaper.draw(cv, {
      photo: o.photo, img: o.img, lefty: o.lefty, mode: c.m === 'p' ? 'pitcher' : 'batter', color: colorOf(S.team), credit: 'スカウト20年記', top: `${S.year}年目　10月`, name: c.nm, kicker: `${n}球団競合`, main: '引き当てた', sub: `${S.team}が${P}の${kind}を獲得`, lead: 'くじ運も実力', body: `${n}球団が1位で競合した${P}の${bare(c.nm)}（${c.pos}）の交渉権を、${S.team}が引き当てた。担当スカウトは${c.lv}回の視察を重ね、編成会議で1位に推した。${S.vow && S.vow.id === c.id ? '公言どおりの指名が、最高の形で実った。' : ''}入団すれば、将来のチームを背負う選手になる。`,
      tableTitle: '担当スカウトの調査', parts: (o.parts.length ? o.parts : [['評判', '—', false]]).map(([label, v, hot]) => ({ label, name: hot ? 'いちばんの武器' : '', value: String(v), hot })) }, 'tall');
  }
  // 1位指名を公言したときの号外（1080×1350）
  function vow(cv, S, c, o) {
    const D = root.CareerData, T = D.TEAMS.find(t => t.name === S.team), P = D.PREFS[c.pref].name, kind = D.CATS[c.cat].name, nm = c.nm.replace(/\s/g, ''), pos = c.m === 'p' ? `${c.pos}の${c.hand}腕` : c.pos;
    return root.ScoutPaper.draw(cv, {
      photo: o.photo, img: o.img, lefty: o.lefty, mode: c.m === 'p' ? 'pitcher' : 'batter', color: T.color, credit: 'スカウト20年記', top: `${S.year}年目　10月`, name: c.nm, kicker: `${S.team}が公言`, main: '1位指名', sub: `${P}の${kind}　${pos}`,
      lead: c.fame >= 70 ? '競合避けられるか' : c.fame >= 45 ? '単独指名を狙う' : '他球団に衝撃走る', body: `${S.team}は、${P}の${c.place}の${nm}（${pos}）を、ドラフト1位で指名すると公言した。担当スカウトが${c.lv}回の視察を重ね、編成会議で推した。${o.top ? `球団は、将来の主力と見ている。` : ''}${c.fame >= 70 ? '全国の球団が追う注目の選手で、ほかの球団の出方が焦点になる。' : c.fame >= 45 ? 'ほかにも関心を持つ球団があり、手を引くかどうかが見ものだ。' : 'ほとんど名前を知られていなかった選手で、ほかの球団も確認に動き出した。'}`,
      tableTitle: '担当スカウトの調査', parts: (o.parts.length ? o.parts : [['評判', '—', false]]).map(([label, v, hot]) => ({ label, name: hot ? 'いちばんの武器' : '', value: String(v), hot }))
    }, 'tall');
  }
  const URL = 'https://dreamteam9.com/scout-career.html';
  // 途中の熱い場面のシェアの文
  function tell(S, k, a, q) {
    const nm = a.nm, P = root.CareerData.PREFS[a.pref].name; return `${k === 'won' ? `${q.n}球団競合の${nm}を引き当てた！ ${S.team}のスカウト${S.year}年目` : k === 'fish' ? `逃した魚は大きかった……。見送った${nm}が、${a.team}で${q.main}に（${q.line}）` : `${P}で見つけた${nm}が、入団${q.t + 1}年目で${q.k === 'star' ? '一軍の主力に' : q.k === 'club' ? `${q.main}を達成` : `${q.main}に`}（${q.line}）`}\n#スカウト20年記\n${URL}`;
  }
  function text(S, E) { const b = E.al[0]; return `${S.over === 'clear' ? `スカウトを20年勤め上げて${E.grade}。` : `${E.years}年目で契約満了……。`}呼び名は「${E.name}」\n発掘${E.al.length}人・主力${E.regulars}人・タイトル${E.titles}・評価点${E.score}${b ? `\nいちばんの教え子は${b.nm}（${root.CareerSeason.lifeLine(b)}）` : ''}\n#スカウト20年記\nhttps://dreamteam9.com/scout-career.html`; }
  root.CareerShare = { draw, vow, flash, won, tell, text };
})(window);
