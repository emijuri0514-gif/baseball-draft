// スカウト20年記の号外（1200×675）と、シェアの文
(function (root) {
  'use strict';
  // 紙面は js/scout-paper.js（ドラ1タイムズ）。ここでは、載せる言葉を決める
  function draw(cv, S, E) {
    const D = root.CareerData, ok = S.over === 'clear', T = D.TEAMS.find(t => t.name === S.team), L = E.al.filter(a => a.war >= 1).slice(0, 3), life = root.CareerSeason.lifeLine;
    return root.ScoutPaper.draw(cv, {
      photo: 'retire', color: T.color, credit: 'スカウト20年記　dreamteam9.com', top: `${S.year}年目`, badge: ok ? '勇退' : '契約満了', name: ok ? E.grade === '勇退' ? '勇退' : E.grade : '契約満了', kicker: `${S.team}　${E.rank}`, main: ok ? '20年を完走' : `${E.years}年目で退団`, sub: `「${E.name}」`,
      lead: L.length ? `教え子に${L[0].nm.replace(/[\s・]/g, '')}` : `${S.team}のスカウト`, body: `${S.team}のスカウトとして${E.years}年を歩いた。入団した教え子は${E.al.length}人。${L.length ? `いちばんの教え子は${L[0].nm.replace(/\s/g, '')}で、${life(L[0]).replace(' ', '、')}。${L.length > 1 ? `${L.slice(1).map(a => a.nm.replace(/\s/g, '')).join('、')}も一軍で活躍した。` : ''}` : '一軍で活躍した教え子は、まだいない。'}最後の役職は${E.rank}。`,
      tableTitle: 'スカウトの成績', parts: [['発掘', '入団した選手', E.al.length], ['主力', '一軍の主力に', E.regulars], ['受賞', 'タイトルの数', E.titles], ['記録', '大記録の達成者', E.club.length], ['評価', '評価点', E.score]].map(([label, name, v], i) => ({ label, name, value: String(v), hot: i === 4 }))
    }, 'wide');
  }
  function text(S, E) { const b = E.al[0]; return `${S.over === 'clear' ? `スカウトを20年勤め上げて${E.grade}。` : `${E.years}年目で契約満了……。`}呼び名は「${E.name}」\n発掘${E.al.length}人・主力${E.regulars}人・タイトル${E.titles}・評価点${E.score}${b ? `\nいちばんの教え子は${b.nm}（${root.CareerSeason.lifeLine(b)}）` : ''}\n#スカウト20年記\nhttps://dreamteam9.com/scout-career.html`; }
  root.CareerShare = { draw, text };
})(window);
