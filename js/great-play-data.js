// 「あの神プレーを体験しよう」の場面データ。場面は、下の SCENES に1つ足せば増やせる（描画と判定は js/great-play-stage.js・js/great-play-app.js）
//
// 座標（メートル）：[x, z]。本塁が [0, 0]、一塁側が x のプラス、センター側が z のマイナス。高さ y は別に書く
// 時刻（秒）：打球がバットに当たった時が 0
//
// text   … 画面に出す文。who・name・when・lead（2行まで）・ops（操作。上から順に）
// look   … 球場の見た目：'domeLight'（明るい屋根）／'night'（夜の屋外）／'domeDark'（暗い屋根）。ground：'turf'（塁のまわりだけ土）／'dirt'（内野が土）
// ball   … 打球。hops は地面に着く所 [時刻, x, z]、tops はそのあいだの高さ。catchAt は捕る所 [時刻, x, y, z]。past は捕れなかったときの続き
// run    … 自分の動き [時刻, x, 目の高さ, z]。捕る操作をする時刻より後は、操作しなかったときの動き
// catch  … kind：'dive'（飛びつく）／'scoop'（前へ出てすくう）／'backhand'（逆シングル）
//          reach：操作してからグラブが届くまでの秒数。good・fair：ぴったり／捕れる、のずれの幅（ミリ秒）
//          eye：捕る瞬間の目の位置、rest：そのあと止まる位置。see：捕る瞬間に見ている所。after：捕って滑る間に見る所。rise：滑ったあと、ひざ立ちになる時の目の高さ（そこから倒れながら投げる）。slow：手を出してから捕るまでの、時計の速さ。dust：足もとが土の時だけ 'dirt'
// step   … 捕ったあとに塁を踏む場面だけ書く。at：塁の場所、after：捕ってから何秒後に踏むか、good・fair：ずれの幅（ミリ秒）、hold：踏んでから投げる構えまでの秒数
// throw  … kind：'flip'（グラブトス）／'arm'（腕を振って投げる）。省くと、捕っただけで終わる場面になる
//          target：受け手（actors の id と、どちらの手か）。at：的の場所 [x, y, z]。frame：画面のどこに的を置くか（-1〜1）
//          lead：走りながら受ける時の、体から見た手の場所 [右, 高さ, 前]。的は、その手について動く
//          good・fair：向きのずれの幅（度）。power：[弱すぎる, 強すぎる]（1秒に画面の高さの何倍か）。無ければ強さは見ない
//          limit：投げるまでの秒数。fly：球が届くまでの秒数。zoom：投げたあと、どこまで寄るか（画角）。swing：向きが fair のときに的からずれる幅（m）
// relay  … 受けた味方が、さらにほかの塁へ送る場面だけ書く。by・to：actors の id、at：届く場所、wait：受けてから投げるまで、fly：届くまで
// actors … 味方・走者など。moves は上から順に実行する。on：何の時から数えるか（hit・catch・step・aim・rel・got。prev は1つ前の動きが終わった時）、at：何秒後か、if：'ok'（うまくいった時）／'ng'
(function (root) {
  //          lag：球が届いてから何秒後に着くか（vmax より速くは走らない。dur の代わりに書く）
  'use strict';
  const hit = sec => ({ id: 'bat', side: 'o', at: [-0.95, -0.35], face: [6, -0.35], pose: 'stance', bat: true, moves: [{ on: 'hit', at: -0.285, pose: 'swing', dur: 0.75 }, { on: 'hit', at: 0.55, bat: false, to: [18.4, -18.6], dur: sec, pose: 'run' }] });
  const CATCHER = { id: 'c', side: 'd', at: [0, 1.5], face: [0, -18], pose: 'squat', gear: true, moves: [] };
  const UMP = { id: 'ump', side: 'u', at: [0.3, 2.5], face: [0, -18], pose: 'crouch', moves: [] };
  const pitcher = (x, off) => ({ id: 'p', side: 'd', at: [x, -18.6], face: [x, 0], pose: 'ready', y: 0.25, moves: [{ on: 'hit', at: -1.29, pose: 'pitch', dur: 1.3 }, { on: 'hit', at: 0.2, pose: 'ease', to: [x + off, -17.4], dur: 0.5, face: [x + off * 3, -40] }] });

  const SCENES = [
    {
      id: 'kikuchi', who: '菊池涼介', name: '神の手', when: '2017年WBC　オランダ戦',
      lead: ['二遊間へ鋭い打球。飛びついて捕り、', '腹ばいのまま、後ろの二塁へトスする。'],
      ops: [{ how: 'タップ', what: '輪が球に重なった時に、飛びつく' }, { how: 'スワイプ', what: '二塁に入る味方のグラブへ、指ではらう' }],
      cue: { catch: '輪が重なったらタップ', aim: '二塁のグラブへスワイプ' },
      say: { ok: '腹ばいのままのトスが届き、二塁で封殺', near: 'トスがそれて、二塁は封殺できず', late: 'トスが遅れて、二塁は封殺できず', far: '打球は二遊間を抜けていった' },
      look: 'domeLight', ground: 'turf', glove: '#b5652c',
      ball: { hops: [[0.36, 0.62, -15.2]], tops: [0.35, 2.75], catchAt: [1.50, 2.68, 0.30, -41.6], past: [[1.58, 2.8, -43.2], [2.2, 3.5, -53], [3.2, 4.3, -67], [4.9, 5.1, -81]] },
      run: [[-9, 8.8, 1.32, -43.6], [0.2, 8.8, 1.30, -43.6], [0.6, 7.6, 1.46, -43.3], [1.2, 4.75, 1.26, -42.3], [1.7, 3.5, 1.35, -41.9], [2.7, 3.2, 1.5, -41.9]],
      catch: { kind: 'dive', reach: 0.30, good: 70, fair: 155, label: '飛びつき', eye: [3.42, 0.62, -41.95], rest: [2.85, 0.37, -41.8], rise: 0.80, see: [2.05, 0.42, -40.95], after: [1.2, 0.15, -41.95], slow: 0.3, roll: 0.34, hold: 0.80 },
      throw: { kind: 'flip', target: { id: 'ss', hand: 'L' }, at: [1.12, 0.76, -39.95], frame: [-0.26, 0.06], roll: -0.26, fov: 64, good: 7, fair: 14, limit: 1.7, fly: 0.62, arc: 0.75, swing: 0.42, label: 'トスの向き' },
      actors: [hit(4.2), CATCHER, UMP, pitcher(-0.4, -0.3),
        { id: 'ss', side: 'd', at: [-8.6, -43.2], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.35, to: [0.10, -38.85], dur: 1.75, pose: 'run' }, { on: 'hit', at: 2.11, pose: 'stretch', face: [2.7, -41.8] }] },
        { id: 'r1', side: 'o', at: [14.2, -24.8], face: [0, -38.8], pose: 'ready', moves: [{ on: 'hit', at: 0.1, to: [7.0, -32.0], dur: 2.1, pose: 'run' }, { on: 'aim', at: -0.1, to: [2.4, -36.5], dur: 1.95, pose: 'run' }, { on: 'prev', to: [0.72, -38.15], dur: 0.55, pose: 'slide', dust: 1 }, { on: 'rel', to: [2.4, -36.5], lag: 0.1, vmax: 9.6, pose: 'run' }, { on: 'prev', to: [0.72, -38.15], dur: 0.5, pose: 'slide', dust: 1 }] },
        { id: '1b', side: 'd', at: [15.8, -22.4], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.2, to: [19, -19.6], dur: 1.5, pose: 'run' }, { on: 'hit', at: 1.75, pose: 'ready', face: [0, -40] }] },
        { id: '3b', side: 'd', at: [-15.6, -25], face: [0, 0], pose: 'ready', moves: [] },
        { id: 'u2', side: 'u', at: [-1.6, -35.0], face: [1, -39.5], pose: 'crouch', moves: [{ on: 'got', at: 0.25, if: 'ok', pose: 'outcall', dur: 1.5 }, { on: 'got', at: 0.25, if: 'ng', pose: 'safe' }] }]
    },
    {
      id: 'ichiro', who: 'イチロー', name: 'レーザービーム', when: '2001年4月11日　マリナーズ 対 アスレチックス',
      lead: ['打球は右前へ。走者が三塁をねらう。', '前へ出て捕り、三塁へまっすぐ投げる。'],
      ops: [{ how: 'タップ', what: '輪が球に重なった時に、すくい上げる' }, { how: 'スワイプ', what: '三塁のグラブへ向けて、速くはらう' }],
      cue: { catch: '輪が重なったらタップ', aim: '三塁へ、速くスワイプ' },
      say: { ok: '送球がまっすぐ届き、三塁でタッチアウト', near: '送球がそれて、三塁はセーフ', late: '送球が遅れて、三塁はセーフ', weak: '送球が弱く、三塁はセーフ', far: '打球を後ろへそらした' },
      look: 'night', ground: 'dirt', glove: '#8a5a34',
      ball: { hops: [[0.30, 3.3, -9.5], [0.86, 9.6, -28], [1.32, 14.6, -42.5], [1.70, 18.3, -53.6], [1.98, 20.9, -61.2]], tops: [0.9, 1.5, 0.95, 0.55, 0.28], catchAt: [2.2, 22.7, 0.2, -66.5], past: [[2.36, 23.9, -70], [2.8, 27, -79], [3.6, 30.4, -89], [4.8, 33, -97]] },
      run: [[-9, 26.4, 1.6, -80.4], [0.25, 26.4, 1.58, -80.4], [0.7, 25.8, 1.6, -78.4], [1.98, 23.25, 1.5, -68.3], [2.5, 22.9, 1.55, -66.6], [3.2, 22.8, 1.6, -66.2]],
      catch: { kind: 'scoop', reach: 0.24, good: 65, fair: 145, label: '捕球', eye: [23.05, 0.98, -67.25], rest: [22.3, 1.62, -65.5], see: [22.3, 0.35, -65.4], slow: 0.42, roll: 0, hold: 0.55 },
      throw: { kind: 'arm', target: { id: '3b', hand: 'L' }, at: [-18.55, 0.62, -19.55], frame: [0.02, 0.12], roll: 0, fov: 30, good: 6, fair: 13, power: [0.8, 99], limit: 1.6, fly: 1.15, arc: 0.7, weakArc: 5.2, swing: 0.75, zoom: 11.5, label: '送球の向き' },
      actors: [hit(4.2), CATCHER, UMP, pitcher(0, 0.6),
        { id: '3b', side: 'd', at: [-16.5, -23.5], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.6, to: [-18.75, -18.95], dur: 1.2, pose: 'run' }, { on: 'hit', at: 1.85, pose: 'tag', face: [10, -56] }, { on: 'got', at: 0.10, if: 'ok', pose: 'tag', face: [-17.2, -21.4] }] },
        { id: 'r1', side: 'o', at: [14.4, -24.6], face: [0, -38.8], pose: 'ready', moves: [{ on: 'hit', at: 0.05, to: [0.2, -40.2], dur: 2.35, pose: 'run' }, { on: 'catch', at: 0.2, to: [-17.7, -22.7], dur: 2.95, pose: 'run' }, { on: 'prev', to: [-19.2, -20.35], dur: 0.6, pose: 'slide', dust: 1 }, { on: 'rel', to: [-17.7, -22.7], lag: -0.05, vmax: 9.8, pose: 'run' }, { on: 'prev', to: [-19.2, -20.35], dur: 0.55, pose: 'slide', dust: 1 }] },
        { id: 'ss', side: 'd', at: [-9.5, -42], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.4, to: [-4.4, -33.4], dur: 1.6, pose: 'run' }, { on: 'hit', at: 2.05, pose: 'ease', face: [22, -66] }] },
        { id: '2b', side: 'd', at: [8.6, -44], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.3, to: [12.2, -50], dur: 1.5, pose: 'run' }, { on: 'hit', at: 1.85, pose: 'ease', face: [22, -66] }] },
        { id: '1b', side: 'd', at: [15.8, -25.6], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.3, to: [18.7, -20.4], dur: 1.3, pose: 'run' }, { on: 'hit', at: 1.7, pose: 'ease', face: [22, -66] }] },
        { id: 'cf', side: 'd', at: [2, -88], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.4, to: [15, -82], dur: 2.8, pose: 'run' }] },
        { id: 'u3', side: 'u', at: [-21.3, -21.4], face: [-19, -19.6], pose: 'crouch', moves: [{ on: 'got', at: 0.8, if: 'ok', pose: 'outcall', dur: 1.5 }, { on: 'got', at: 0.4, if: 'ng', pose: 'safe' }] }]
    },
    {
      id: 'ibata', who: '井端弘和', name: 'なんという井端', when: '2008年クライマックスシリーズ　巨人戦',
      lead: ['二塁ベースのそばへ強い打球。下がりながら', '捕り、自分でベースを踏んで、一塁へ投げる。'],
      ops: [{ how: 'タップ', what: '輪が球に重なった時に、捕る' }, { how: 'タップ', what: '輪が二塁に重なった時に、踏む' }, { how: 'スワイプ', what: '一塁のグラブへ向けて、速くはらう' }],
      cue: { catch: '輪が重なったらタップ', step: 'もう一度タップで、二塁を踏む', aim: '一塁へ、速くスワイプ' },
      say: { ok: '自分で二塁を踏み、一塁へ送って併殺', near: '送球がそれて、併殺にはできず', late: '送球が遅れて、併殺にはできず', weak: '送球が弱く、併殺にはできず', step: '二塁を踏みそこね、併殺にはできず', far: '打球は二遊間を抜けていった' },
      look: 'domeLight', ground: 'turf', glove: '#6b3d22',
      ball: { hops: [[0.14, -0.16, -7.2], [0.52, -0.46, -20.5], [0.86, -0.63, -30.2], [1.10, -0.74, -36.0]], tops: [0.5, 0.62, 0.42, 0.16], catchAt: [1.22, -0.80, 0.20, -38.25], past: [[1.40, -0.92, -42], [1.9, -1.2, -51], [2.9, -1.7, -66], [4.6, -2.3, -82]] },
      run: [[-9, -5.6, 1.32, -36.6], [0.12, -5.6, 1.30, -36.6], [0.45, -4.5, 1.42, -37.2], [1.0, -1.95, 1.18, -38.45], [1.6, -1.1, 1.25, -38.9], [2.6, -0.9, 1.45, -39.2]],
      catch: { kind: 'scoop', reach: 0.24, good: 65, fair: 145, label: '捕球', eye: [-1.18, 0.86, -38.78], rest: [-0.62, 1.34, -39.3], see: [-0.72, 0.30, -37.6], slow: 0.38, dust: 'dirt', roll: -0.06, hold: 0.45 },
      step: { at: [0, 0.085, -38.8], after: 0.72, good: 75, fair: 165, hold: 0.42, label: '二塁を踏む' },
      throw: { kind: 'arm', target: { id: '1b', hand: 'L' }, at: [18.75, 1.1, -20.1], frame: [0.02, 0.12], roll: 0, fov: 40, good: 6, fair: 13, power: [0.7, 99], limit: 1.45, fly: 0.78, arc: 0.4, weakArc: 3.4, swing: 0.6, zoom: 17, label: '送球の向き' },
      actors: [hit(4.55), CATCHER, UMP, pitcher(0.75, 0.6),
        { id: '2b', side: 'd', at: [6.4, -38.4], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.25, to: [2.7, -40.6], dur: 1.6, pose: 'run' }, { on: 'hit', at: 1.86, pose: 'ease', face: [0, -39] }] },
        { id: '1b', side: 'd', at: [16.2, -21.5], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.3, to: [19.15, -19.75], dur: 1.2, pose: 'run' }, { on: 'hit', at: 1.55, pose: 'receive', face: [0, -39] }, { on: 'rel', at: 0.35, pose: 'stretch', face: [0, -39] }] },
        { id: '3b', side: 'd', at: [-14.6, -19.5], face: [0, 0], pose: 'ready', moves: [] },
        { id: 'r1', side: 'o', at: [14.6, -24.2], face: [0, -38.8], pose: 'ready', moves: [{ on: 'hit', at: 0.1, to: [6.3, -34.9], dur: 2.0, pose: 'run' }, { on: 'hit', at: 2.1, to: [3.6, -38.4], dur: 0.8, pose: 'slide', dust: 1 }] },
        { id: 'r2', side: 'o', at: [-3.6, -36.6], face: [-19, -19], pose: 'ready', moves: [{ on: 'hit', at: 0.05, to: [-18.6, -20.1], dur: 3.1, pose: 'run' }] },
        { id: 'r3', side: 'o', at: [-18.0, -17.6], face: [0, 0], pose: 'ready', moves: [{ on: 'hit', at: 0.05, to: [-0.8, -0.8], dur: 3.3, pose: 'run' }] },
        { id: 'cf', side: 'd', at: [1, -86], face: [0, 0], pose: 'ready', moves: [] },
        { id: 'u1', side: 'u', at: [22.6, -23.4], face: [19.4, -19.4], pose: 'crouch', moves: [{ on: 'got', at: 0.25, if: 'ok', pose: 'outcall', dur: 1.5 }, { on: 'got', at: 0.25, if: 'ng', pose: 'safe' }] }]
    }
  ];
  root.GreatPlayData = { SCENES };
})(window);
