// スカウト20年記：永年契約。20年を勤め上げた後も、やめると言うまで続けて遊ぶときの決まり
// ・S.endless が 1 のときだけ働く。20年の遊び（S.endless がないとき）の計算と乱数の流れは、変えない
// ・クビはない。信頼が0になった年は、役職が1つ下がる。やめる年は、本人が決める
(function (root) {
  'use strict';
  const D = root.CareerData || require('./career-data.js'), C = root.CareerCore || require('./career-core.js');
  const on = S => !!(S && S.endless), MILE = 10, KEEP = 3600, OLD = 10; // 節目の間隔（年）、覚えておく氏名の数（およそ30年ぶん）、細かい成績を残しておく年数（引退から）
  const gone = (S, a) => a.st !== 'act' && S.year - (a.end || a.y) >= OLD;

  // ---------- 契約 ----------
  // 20年を終えた保存を、そのまま21年目へ進められる形にする
  function sign(S) { S.endless = 1; S.signY = S.year; S.over = null; S.phase = 'review'; C.count(S, 'endless'); return S; }
  // 自分で決めた年にやめる。続けたくなったら、back で元に戻る
  function retire(S) { S.over = 'clear'; S.phase = 'end'; S.byeY = S.year; return S; }
  function back(S) { S.over = null; S.phase = 'review'; delete S.byeY; return S; }

  // ---------- 査定 ----------
  // 球団が求める量。20年目までは、いつもの目安。そこから先は、直近5年の働きの平均に合わせて動く（1年に上がるのは3.5まで）
  function need(S, ten, base) {
    if (ten <= 20) return base(ten); const L = S.hist.filter(h => h.y > (S.base || 0) && h.y < S.year).slice(-5), av = L.reduce((s, h) => s + h.w, 0) / Math.max(1, L.length); return Math.round(C.clamp(av * 1.04, 28, Math.min(92, base(20) + (ten - 20) * 3.5)) * 10) / 10;
  }
  // 査定は、いつもの自分との比べっこ。直近5年の点の平均を、あらかじめ引いておく（いつもどおりの年は、信頼がほとんど動かない）
  function usual(S, items) { const raw = items.reduce((s, i) => s + i[1], 0), L = S.hist.filter(h => h.s !== undefined && h.y > (S.base || 0)).slice(-5); S.raw = raw; if (S.year <= 20 || L.length < 2) return 0; const v = Math.round(C.clamp(L.reduce((s, h) => s + h.s, 0) / L.length, 0, 30)); if (v) items.push(['いつもの年の分（直近5年の平均）', -v]); return v; }
  // 信頼が0になった年：役職を1つ下げて、信頼を40に戻す。もう一度上がるには、実績を積み直す
  function demote(S) { const was = S.rank; if (S.rank > 0) { S.pts = Math.min(S.pts, D.RANKS[S.rank].at - 45); S.rank--; S.pts = Math.max(S.pts, D.RANKS[S.rank].at); } S.trust = 40; C.count(S, 'down'); return { was, now: S.rank }; }
  // 年俸：1億円を超えたら、上がり方をゆるくする。いちばん多くて3億円
  function pay(S, sum, up) { const p = S.pay, v = p + Math.min(p, 10000) * C.clamp(sum, -15, 22) / 100 * (p > 10000 ? .5 : 1) + (up ? 250 : 0); return Math.max(500, Math.round(Math.min(v, Math.max(30000, p)) / 10) * 10); }
  const mile = y => y >= 20 && y % MILE === 0;

  // ---------- 教え子が監督になる ----------
  // 引退から2年以上たった、長く働いた教え子の中から1人。似た野球をする監督の型を当てる
  const type = a => (a.m === 'p' ? (a.dna.kmh >= 155 ? 5 : 0) : a.dna.pow >= 78 ? 1 : a.dna.run >= 78 ? 4 : a.dna.def >= 74 ? 0 : 2);
  function manager(S) {
    const was = S.mgr.al ? S.al.find(a => a.id === S.mgr.al) : null, L = S.al.filter(a => a.st === 'ret' && !a.tm && !a.mg && !a.men && a.war >= 14 && S.year - a.end >= 2 && S.year - a.end <= 22).sort((a, b) => b.war - a.war); if (!L.length || C.rnd(S) >= .55) return null;
    const a = C.weigh(S, L.slice(0, 5), x => x.war); a.mg = S.year; C.count(S, 'boss'); S.mgr = { i: type(a), y: S.year, end: S.year + 5 + Math.floor(C.rnd(S) * 4), al: a.id, n: a.nm.split(' ')[0] }; void was; return a;
  }

  // ---------- 二世・三世 ----------
  // 二世の次の代：3年から6年に一度。14年以上前に見つけて、長く働いた教え子が親になる
  const kinAt = S => S.year + 3 + Math.floor(C.rnd(S) * 4), parent = (S, a) => S.year - a.y >= 14 && a.war >= 8 && (gen(a) < 2 || a.age + S.year - a.y >= 39) /* 息子は、自分の子が高校生になる年まで待つ（親子三代） */, KAN = '〇一二三四五六七八九';
  const gen = a => (a.kin && a.kin.k === 'son' ? a.kin.g || 2 : 1), genWord = g => `親子${KAN[g] || g}代`;

  // ---------- 保存を軽くする ----------
  // 氏名は、いつまでも足し続けない。古い教え子の、年ごとの細かい成績は、主な年だけにする
  function slim(S) { if (S.names.length > KEEP + 200) { const k = x => x.nm.replace(/\s/g, ''), last = S.names.slice(-KEEP), has = new Set(last); S.names = [...S.al, ...S.other].map(k).filter(n => !has.has(n)).concat(last); } S.al.forEach(a => { if (a.slim || !gone(S, a)) return; a.slim = 1; a.log = a.log.map(x => (x.T || (a.best && x.y === a.best.yr) ? x : { y: x.y, w: x.w })); delete a.now; delete a.tx; delete a.heart; }); }

  // ---------- 称号と、二つ名 ----------
  const GRADE = [[9000, '球界の神話'], [6000, '球史そのもの'], [4200, '生ける伝説'], [2800, '球界の宝'], [1800, '名伯楽'], [1000, '名誉スカウト'], [420, '殿堂入り'], [300, '名スカウト'], [0, '勇退']], grade = v => GRADE.find(g => v >= g[0])[1], nextGrade = v => GRADE.slice().reverse().find(g => g[0] > v && g[0] >= 300) || null;
  function name(S) {
    const g = Math.max(1, ...S.al.map(gen)), club = S.al.filter(a => a.club).length, n = S.cnt.boss || 0, L = []; if (g >= 4) L.push([118, `${genWord(g)}を見届けた人`]); else if (g === 3) L.push([112, '親子三代を見つけた人']); if (n >= 3) L.push([114, '監督を3人育てた人']); else if (n) L.push([104, '教え子を監督にした人']); if (club >= 30) L.push([116, '大記録を30人に届けた目']); else if (club >= 15) L.push([110, '大記録を15人に届けた目']); else if (club >= 8) L.push([103, '大記録を見つける目']); if (S.year >= 60) L.push([117, '生き字引']); else if (S.year >= 40) L.push([106, '球団のご意見番']); return L;
  }
  // 手帳と節目の号外に出す、これまでの合計
  function total(S) { const PN = root.CareerPennant, al = S.al, c = PN ? PN.count(S) : { v: 0, j: 0 }; return { y: S.year, al: al.length, reg: al.filter(a => a.war >= 5).length, club: al.filter(a => a.club).length, T: S.sumT || 0, v: c.v, j: c.j, boss: S.cnt.boss || 0, kin: al.filter(a => a.kin).length, down: S.cnt.down || 0 }; }
  // 1億円を超えたら、億で書く
  const yen = n => (n < 10000 ? `${n}万円` : `${Math.floor(n / 10000)}億${n % 10000 ? `${n % 10000}万` : ''}円`);
  root.CareerEndless = { yen, on, sign, retire, back, need, usual, demote, pay, mile, manager, kinAt, parent, gen, genWord, slim, gone, grade, nextGrade, name, total, MILE, GRADE };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CareerEndless;
})(typeof window !== 'undefined' ? window : globalThis);
