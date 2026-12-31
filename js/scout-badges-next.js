// ドラフト候補ガチャ：スクラップ帳の実績。1人を育て終えたときに、条件にあてはまるものを返す（画面の部品は持たない）
// id は保存済みの記録とそろえるため変えない。one：守備位置もタイプもばらばらに約4,500人を自動で育てて（プロの歩みは1人12通り）数えた「何人に1人か」。会見や予想の答え方で変わるものと、集めるものには付けない
(function () {
  'use strict';
  const NPB12 = ['巨人', '阪神', 'DeNA', '広島', 'ヤクルト', '中日', 'ソフトバンク', '日本ハム', 'ロッテ', '楽天', 'オリックス', '西武'];
  const ROUTES = ['hs', 'univ', 'indie', 'dokuritsu'], POS = ['先発', '中継ぎ', '抑え', '捕手', '一塁', '二塁', '三塁', '遊撃', '左翼', '中堅', '右翼', 'DH'];
  const GROUPS = [['draft', 'ドラフト'], ['year', '1年の成績'], ['life', '通算・歩み'], ['us', 'メジャー'], ['two', '二刀流'], ['book', '集める']];
  const LIST = [
    { g: 'draft', id: 'bid_monster', one: 12, title: '競合の怪物', desc: '3球団以上の1位指名が競合する' },
    { g: 'draft', id: 'bid_5', one: 20, title: '引く手あまた', desc: '5球団以上の1位指名が競合する' },
    { g: 'draft', id: 'bid_8', one: 30, title: '伝説の8球団', desc: '8球団以上の1位指名が競合する（実際のドラフトの最多は8球団）' },
    { g: 'draft', id: 'bid_12', one: 150, title: '12球団競合', desc: '12球団すべての1位指名が競合する' },
    { g: 'draft', id: 'solo_first', one: 25, title: '一本釣り', desc: '競合なしの単独1位で指名される' },
    { g: 'draft', id: 'full_inquiry', one: 5, title: '全球団から調査書', desc: '12球団すべてから調査書が届いてプロ入り' },
    { g: 'draft', id: 'trend_rider', one: 8, title: '時代の寵児', desc: 'その年の指名傾向が追い風で、1位指名' },
    { g: 'draft', id: 'hs_first', one: 20, title: '高校生の目玉', desc: '高校から、ドラフト1位でプロ入り' },
    { g: 'draft', id: 'ind_first', one: 50, title: '独立リーグの星', desc: '独立リーグから、ドラフト1位でプロ入り' },
    { g: 'draft', id: 'indie_revenge', one: 10, title: '逆襲のプロ入り', desc: '指名漏れや入団拒否から、出直してプロ入り' },
    { g: 'draft', id: 'revenge_first', one: 40, title: '出直しの1位', desc: '指名漏れや入団拒否から、ドラフト1位でプロ入り' },
    { g: 'draft', id: 'upset', one: 25, title: '大逆転', desc: '調査書をもらっていない球団から指名される' },
    { g: 'draft', id: 'yomi', title: '読みどおり', desc: '予想した球団から指名される' },
    { g: 'draft', id: 'soushi', title: '相思相愛', desc: '記者会見で「行きたい」と話した球団から指名される' },
    { g: 'draft', id: 'one_heart', title: '一途', desc: 'ほかの球団を断って待ち、意中の球団から指名される' },
    { g: 'draft', id: 'rank_bound_win', title: '強気の交渉', desc: '上位縛りで、3位以内の指名' },

    { g: 'year', id: 'rookie_title', one: 25, title: '1年目から主役', desc: 'プロ1年目に、タイトルや賞を獲る' },
    { g: 'year', id: 'gekokujo', one: 70, title: '下克上', desc: '4位以下・育成から、3年目までにタイトルや賞を獲る' },
    { g: 'year', id: 'teen_title', one: 100, title: '10代の王者', desc: '19歳までに、タイトルや賞を獲る' },
    { g: 'year', id: 'mvp', one: 30, title: 'MVP', desc: 'プロ野球でMVPに選ばれる' },
    { g: 'year', id: 'triple_three', one: 250, title: 'トリプルスリー', desc: '打率3割・30本塁打・30盗塁を、同じ年に' },
    { g: 'year', id: 'triple_crown', one: 250, title: '三冠王', desc: '首位打者・本塁打王・打点王を、同じ年に' },
    { g: 'year', id: 'avg_350', one: 150, title: '3割5分', desc: '日本で、規定打席に届いて打率.350以上' },
    { g: 'year', id: 'hr_50', one: 500, title: '50本塁打', desc: '日本で、1年に50本塁打' },
    { g: 'year', id: 'sb_50', one: 800, title: '50盗塁', desc: '日本で、1年に50盗塁' },
    { g: 'year', id: 'era_1', one: 30, title: '防御率1点台', desc: '日本で、規定投球回に届いて防御率1点台以下' },
    { g: 'year', id: 'sawamura', one: 100, title: '沢村賞', desc: '先発投手の最高の賞を獲る' },
    { g: 'year', id: 'era_0', one: 500, title: '防御率0点台', desc: '日本で、規定投球回に届いて防御率0点台' },
    { g: 'year', id: 'w_20', one: 2000, title: '20勝', desc: '日本で、1年に20勝' },
    { g: 'year', id: 'relief_40', one: 200, title: '勝利の方程式', desc: '日本で、1年に40セーブか40ホールド' },

    { g: 'life', id: 'ikusei_debut', one: 40, title: '育成から一軍へ', desc: '育成指名から、一軍の試合に出る' },
    { g: 'life', id: 'ikusei_title', one: 400, title: '育成から頂点へ', desc: '育成指名から、タイトルや賞を獲る' },
    { g: 'life', id: 'fa_move', one: 7, title: '新天地', desc: 'FAで、ほかの球団へ移る' },
    { g: 'life', id: 'one_club', one: 170, title: '生え抜き', desc: '1つの球団だけで、18年プレーする' },
    { g: 'life', id: 'title_10', one: 20, title: 'タイトルコレクター', desc: 'タイトルや賞を、通算10回獲る' },
    { g: 'life', id: 'mvp_3', one: 100, title: 'MVPの常連', desc: 'プロ野球のMVPに、3回選ばれる' },
    { g: 'life', id: 'late_title', one: 700, title: '遅咲き', desc: 'はじめてのタイトルや賞が、33歳以降' },
    { g: 'life', id: 'iron', one: 55, title: '鉄人', desc: '41歳になっても、現役を続ける' },
    { g: 'life', id: 'leave', title: '引き際の美学', desc: 'まだ一軍で戦えるうちに、余力を残して引退する' },
    { g: 'life', id: 'burn', one: 100, title: '燃え尽きるまで', desc: '燃え尽きるまで続けると決めてから、3年プレーする' },
    { g: 'life', id: 'meikyukai', one: 12, title: '金字塔', desc: '2000安打・400本塁打・300盗塁・200勝・250セーブ・250ホールド・2000奪三振のどれか' },
    { g: 'life', id: 'h_3000', one: 150, title: '3000安打', desc: '日米通算で3000安打' },
    { g: 'life', id: 'hr_500', one: 200, title: '500本塁打', desc: '日米通算で500本塁打' },
    { g: 'life', id: 'w_200', one: 300, title: '200勝', desc: '日米通算で200勝' },
    { g: 'life', id: 'relief_300', one: 60, title: '最後の砦', desc: '日米通算で300セーブか300ホールド' },
    { g: 'life', id: 'japan_rec', one: 1000, title: '日本記録', desc: '通算か1年間の日本記録に、並ぶか抜く' },
    { g: 'life', id: 'pay_100', one: 20, title: '100億円プレーヤー', desc: '生涯年俸が100億円を超える' },

    { g: 'us', id: 'major', one: 7, title: '海を渡る', desc: 'メジャーの試合に出場する' },
    { g: 'us', id: 'us_back', one: 12, title: '凱旋', desc: 'メジャーでプレーしたあと、日本に帰ってくる' },
    { g: 'us', id: 'us_10', one: 25, title: 'メジャー10年', desc: 'メジャーで10年プレーする' },
    { g: 'us', id: 'major_title', one: 20, title: '世界が認めた', desc: 'メジャーでタイトルを獲るか、世界一になる' },
    { g: 'us', id: 'us_ws2', one: 170, title: '世界一を2度', desc: 'メジャーで、2回世界一になる' },
    { g: 'us', id: 'us_rookie', one: 80, title: 'メジャー新人王', desc: 'メジャー1年目に新人王' },
    { g: 'us', id: 'us_deal', one: 120, title: '総額300億円', desc: 'メジャーの球団と、総額300億円以上の契約を結ぶ' },
    { g: 'us', id: 'us_best', one: 500, title: 'メジャーの頂点', desc: 'メジャーで、MVPかサイ・ヤング賞' },
    { g: 'us', id: 'us_direct', title: '直接、海の向こうへ', desc: '日本のプロ野球に入らず、メジャーの球団と契約する' },
    { g: 'us', id: 'us_climb', title: '這い上がり', desc: '日本のプロ野球に入らず、マイナーからメジャーの試合に出る' },
    { g: 'us', id: 'us_test', title: 'テスト生の星', desc: '入団テストから、メジャーの試合に出る' },
    { g: 'us', id: 'us_climb_fa', title: '下からの大型契約', desc: 'マイナーから上がり、メジャーで6年働いてFAになる' },
    { g: 'us', id: 'us_raid', title: '強行指名', desc: 'メジャー挑戦を表明したのに、ドラフトで指名される' },
    { g: 'us', id: 'us_turn', title: '一転、入団', desc: '強行指名した球団と話し合って、入団する' },
    { g: 'us', id: 'us_home', title: '逆輸入', desc: 'アメリカから帰って、ドラフトで指名される' },

    { g: 'two', id: 'two_pro', one: 60, title: '二刀流', desc: '二刀流のまま入団して、一軍の試合に出る' },
    { g: 'two', id: 'two_first', one: 150, title: '二刀流のドラ1', desc: '二刀流のまま、ドラフト1位でプロ入り' },
    { g: 'two', id: 'two_dd', one: 500, title: '投げて、打って', desc: '同じ年に、二桁勝利と二桁本塁打' },
    { g: 'two', id: 'two_us', one: 400, title: '海の向こうの二刀流', desc: 'メジャーでも、投手と野手の両方で試合に出る' },
    { g: 'two', id: 'two_100', one: 1200, title: '100勝100本塁打', desc: '日米通算で、100勝と100本塁打の両方' },
    { g: 'two', id: 'two_both', one: 1200, title: '両方で一番', desc: '投手のタイトルと、野手のタイトルの両方を獲る' },

    { g: 'book', id: 'legend_dna', one: 8, title: '伝説のDNA', desc: 'Sランクの能力か、OBの能力を2つ以上' },
    { g: 'book', id: 'pro_10', title: '10人をプロへ', desc: '育てた候補生が、10人プロ入りする' },
    { g: 'book', id: 'pro_100', title: '100人をプロへ', desc: '育てた候補生が、100人プロ入りする' },
    { g: 'book', id: 'route_4', title: '4つの道', desc: '高校・大学・社会人・独立リーグの、すべてからプロ入り' },
    { g: 'book', id: 'all_12', title: '12球団のドラ1', desc: '12球団すべてから、ドラフト1位が出る' },
    { g: 'book', id: 'pos_12', title: '全ポジションのドラ1', desc: '投手の3つの役割と野手の9つの守備位置、すべてからドラフト1位' }
  ];
  const PIT = ['最多勝', '最優秀防御率', '最多奪三振', '沢村賞', 'サイ・ヤング賞', '最多セーブ', '最優秀中継ぎ'], BAT = ['首位打者', '本塁打王', '打点王', '盗塁王', '最高出塁率', '最多安打', '三冠王', 'トリプルスリー'];
  // ctx：r 指名の結果、run（parts・bound・revenge・stage・position）、bid 1位指名で競合した球団の数、guess 予想が当たったか、wish 意中の球団だけで待っていたか、c プロの歩み（プロ入りしなければ null）、
  //      first 1年目のタイトル、feats 残った記録、sb スクラップ帳（teams1st・routes・pos1st・n。この候補生のぶんを足した後）
  function check({ r, run, bid, guess, wish, c, first, feats, sb }) {
    const got = new Set(), add = (id, ok) => { if (ok) got.add(id); };
    add('bid_monster', bid >= 3); add('bid_5', bid >= 5); add('bid_8', bid >= 8); add('bid_12', bid >= 12);
    add('all_12', NPB12.every(n => sb.teams1st[n])); add('route_4', ROUTES.every(k => sb.routes[k])); add('pos_12', POS.every(k => sb.pos1st[k])); add('pro_10', sb.n >= 10); add('pro_100', sb.n >= 100);
    add('legend_dna', run.parts.some(p => p.val >= 90) || run.parts.filter(p => p.team && p.team.includes('OB')).length >= 2);
    add('us_raid', !!run.usRaid); add('us_turn', !!r.raid); add('us_home', !!run.past && r.kind === 'pro');
    if (!c) return got;
    if (c.direct) { add('us_direct', true); add('us_climb', !!(c.major && c.major.tot.g)); add('us_test', c.direct.test && !!(c.major && c.major.tot.g)); add('us_climb_fa', !!(c.major && c.major.deal)); }
    const top = r.finalRound <= 1.5; // 外れ1位も1位に数える
    add('solo_first', r.finalRound === 1 && r.bidCount === 1); add('full_inquiry', r.kind === 'pro' && r.letters >= 12); add('trend_rider', top && r.trendTone === 'good'); add('hs_first', top && run.stage === 'hs'); add('ind_first', top && run.stage === 'dokuritsu' && !run.past);
    add('indie_revenge', run.revenge && r.kind === 'pro'); add('revenge_first', run.revenge && top); add('upset', r.upset); add('yomi', guess); add('soushi', r.love); add('one_heart', r.love && wish); add('rank_bound_win', run.bound === 'top3' && r.finalRound <= 3);
    const S = c.seasons, jp = S.filter(x => !x.us), us = S.filter(x => x.us), won = a => a.flatMap(x => x.won || []), jw = won(jp), uw = won(us), has = (a, w) => a.includes(w), cnt = (a, w) => a.filter(x => x === w).length;
    const all = k => S.reduce((n, x) => n + (x[k] || 0), 0), year = f => jp.some(f), era = x => (x.ip >= 143 ? x.er * 9 / x.ip : 99), t1 = S.find(x => (x.won || []).length), m = c.major, ik = r.finalRound === 7;
    add('gekokujo', r.finalRound >= 4 && S.slice(0, 3).some(x => (x.won || []).length > 0)); add('rookie_title', first.length > 0); add('teen_title', t1 && t1.age <= 19); add('mvp', has(jw, 'MVP')); add('triple_three', has(jw, 'トリプルスリー')); add('triple_crown', has(jw, '三冠王')); add('sawamura', has(jw, '沢村賞'));
    add('avg_350', year(x => x.ab + x.bb >= 443 && x.h / x.ab >= 0.35)); add('hr_50', year(x => x.hr >= 50)); add('sb_50', year(x => x.sb >= 50)); add('era_1', year(x => era(x) < 2)); add('era_0', year(x => era(x) < 1)); add('w_20', year(x => x.w >= 20)); add('relief_40', year(x => x.sv >= 40 || x.hld >= 40));
    add('ikusei_debut', ik && S.some(x => x.g > 0)); add('ikusei_title', ik && jw.length + uw.length > 0); add('fa_move', (c.used || []).some(u => u.pay && !u.own)); add('one_club', !us.length && jp.every(x => !x.club || x.club === r.team) && jp.filter(x => x.g > 0).length >= 18);
    add('title_10', jw.length + uw.length >= 10); add('mvp_3', cnt(jw, 'MVP') >= 3); add('late_title', t1 && t1.age >= 33); add('iron', S.some(x => x.age >= 41)); add('leave', c.ended === 'leave'); add('burn', c.ended === 'burn' && c.retireAge - c.lastAge >= 3); add('meikyukai', feats.marks.length > 0);
    add('h_3000', all('h') >= 3000); add('hr_500', all('hr') >= 500); add('w_200', all('w') >= 200); add('relief_300', all('sv') >= 300 || all('hld') >= 300); add('japan_rec', feats.japan.length + feats.year.length > 0); add('pay_100', c.totalManYen >= 1000000);
    if (m) {
      const on = m.tot.g > 0; add('major', on); add('us_back', on && m.back); add('us_10', us.filter(x => x.g > 0).length >= 10); add('major_title', m.titles.length > 0 || m.ws > 0); add('us_ws2', m.ws >= 2); add('us_rookie', has(uw, '新人王')); add('us_deal', m.deal && m.deal.pay * m.deal.years >= 3000000); add('us_best', has(uw, 'MVP') || has(uw, 'サイ・ヤング賞'));
    }
    if (c.way) {
      const both = x => x.way === 'two' && x.gp && x.gb, w = jw.concat(uw); add('two_pro', S.some(both)); add('two_first', top); add('two_dd', S.some(x => x.way === 'two' && x.w >= 10 && x.hr >= 10)); add('two_us', us.some(both)); add('two_100', all('w') >= 100 && all('hr') >= 100); add('two_both', w.some(x => PIT.includes(x)) && w.some(x => BAT.includes(x)));
    }
    return got;
  }
  // 出にくい順に並べる（数えた割合のないものは後ろ）
  const rare = ids => LIST.filter(b => ids.includes(b.id)).sort((a, b) => (b.one || 0) - (a.one || 0));
  window.ScoutBadges = { NPB12, ROUTES, POS, GROUPS, LIST, check, rare, of: id => LIST.find(b => b.id === id) };
})();
