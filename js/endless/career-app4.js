// スカウト20年記の画面（その4）：永年契約。契約書・10年ごとの号外・教え子の監督就任・引退の確認。決まりは js/career-endless.js
(function (root) {
  'use strict';
  const K = root.CareerKit, { V, act, C, D, SE, ER, MG, $, esc, put, btn, go, openSheet, closeSheet, snd, ga, reveal, stamp, pn } = K, EN = root.CareerEndless, S = () => K.S;

  // ---------- 契約書 ----------
  V.tenure = () => {
    const s = S(), ok = K.arg.ok; put('永年契約', `<section class="memo tn"><p class="to">${esc(s.team)}　${C.rankOf(s).name} 殿</p><h2>永年契約書</h2><ol class="job"><li><span><b>期限は、決めない</b><small>やめる年は、あなたが決める</small></span></li><li><span>クビにはしない<small>信頼が0になった年は、役職が1つ下がる</small></span></li><li><span>比べる相手は、いつもの自分<small>21年目からの査定は、直近5年の平均と比べる</small></span></li></ol><p class="fr">編成部長</p>${ok ? `<div class="seal">${stamp('契約', 'big')}</div>` : ''}</section>`, ok ? {} : { bar: btn('tenureNo', 'やめておく') + btn('signGo', 'サインする', { main: 1 }) });
    if (ok) reveal(900, btn('signed21', `${s.year + 1}年目へ`, { main: 1 }));
  };
  act.tenureNo = () => { snd.page(); go('end'); };
  act.signGo = () => { const s = S(); if (s.over) EN.sign(s); ga('career_endless'); go('tenure', { ok: 1 }); setTimeout(() => snd.stamp(), 120); };
  // 20年目のオフに決まっていた昇格の辞令は、サインの後に受け取る
  act.signed21 = () => { const s = S(); if (s.R && s.R.up) act.promo(); else act.year(); };

  // ---------- 10年ごとの号外 ----------
  const table = s => { const t = EN.total(s); return [['発掘', `${t.al}人`], ['一軍の主力', `${t.reg}人`], ['タイトル', `${t.T}回`], ['大記録', `${t.club}人`], ['優勝', `${t.v}回`], ['日本一', `${t.j}回`], ['息子・弟', `${t.kin}人`], ['監督になった', `${t.boss}人`]]; };
  const tot = s => `<dl class="tot">${table(s).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const nextLine = E => { const n = EN.nextGrade(E.score); return n ? `次の「${n[1]}」まで、あと${n[0] - E.score}点` : 'これより上の称号は、ない'; };
  V.mile = () => {
    const s = S(), E = SE.ending(s); put(`${s.year}年目　オフ`, `<section class="fin"><canvas id="cv" width="1200" height="675" role="img" aria-label="スポーツ紙の号外"></canvas><h2><small>勤続${s.year}年の称号</small>${E.grade}</h2><p class="nk">${/「/.test(E.name) ? esc(E.name) : `「${esc(E.name)}」`}</p><p class="nt">評価点 ${E.score}<br>${nextLine(E)}</p>${tot(s)}</section><div class="sh">${btn('share', 'Xに投稿', { main: 1 })}${btn('line', 'LINEで送る')}${btn('img', '画像を保存')}</div>`, { bar: btn('bye', '今年で引退する') + btn('mileNext', `${s.year + 1}年目へ`, { main: 1 }) }); root.CareerShare.draw($('#cv'), s, E);
  };
  act.mile = () => { snd.bell(); ga('career_mile'); go('mile'); }; act.mileNext = () => { if (S().R && S().R.up) act.promo(); else act.year(); };

  // ---------- 引退 ----------
  act.bye = () => { const s = S(); snd.tap(); openSheet(`<div class="ask"><p>${s.year}年目で、スカウトを引退しますか。</p><p class="nt">号外と歴代ベストナインが出て、ご褒美の試合もできます。気が変わったら、${s.year + 1}年目に戻れます。</p><div class="two">${btn('shut', 'まだ続ける')}${btn('byeGo', '引退する', { main: 1 })}</div></div>`); };
  act.byeGo = () => { const s = S(); closeSheet(); EN.retire(s); act.end2(); };

  // ---------- 教え子が、監督になった ----------
  V.mgrAl = () => { const s = S(), a = s.al.find(x => x.id === s.mgrNew.al), m = ER.mgrOf(s); put(`${s.year}年目`, `<section class="memo mg"><div class="fz">${MG.alum(s, a, 'lg')}</div><h2>${esc(a.nm)}が、<br>監督になった</h2><p class="pm">「見つけてもらった球団に、恩を返しに来ました」</p><p class="nt">${a.y}年目に${pn(a.pref)}で見つけた教え子。${SE.lifeLine(a)}。</p><dl class="gb"><div><dt>通りやすく</dt><dd>${m.a}</dd></div><div><dt>通りにくく</dt><dd>${m.b}</dd></div></dl><p class="nt">${m.st}をめざす。前の${esc(s.mgrNew.n)}監督は退任した。</p></section>`, { bar: btn('toBrief', '次へ', { main: 1 }) }); };

  // ---------- 手帳と契約更改に出す、称号までの道のり ----------
  K.gradeBox = () => { const E = SE.ending(S()), n = EN.nextGrade(E.score), p = EN.GRADE.slice().reverse().filter(g => g[0] <= E.score).pop() || [0]; return `<div class="nxr"><p>いまの称号<b>${E.grade}</b></p>${n ? `<span class="mtr"><i style="width:${Math.min(100, (E.score - p[0]) / (n[0] - p[0]) * 100).toFixed(0)}%"></i></span>` : ''}<small>${nextLine(E)}</small></div>`; };
  K.bookBox = () => { const s = S(); return `<p class="tt">永年契約　勤続${s.year}年目</p>${s.rank >= D.RANKS.length - 1 ? K.gradeBox() : ''}${tot(s)}`; };
})(window);
