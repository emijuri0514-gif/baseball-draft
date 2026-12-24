// スカウト20年記：編成会議の5人の顔。墨の線で描いた似顔絵の判。目・まゆ・口だけを、気持ちで描き分ける
// lv：-1 渋い顔・0 腕組み・1 うなずく・2 前のめり
(function (root) {
  'use strict';
  const K = '#1b1712', SK = '#f1d9b8', SD = '#dcbb92';
  // 首と服
  const suit = (c, tie) => `<path d="M8 66c2-10 10-13.500 17-15l7 5 7-5c7 1.500 15 5 17 15z" fill="${c}"/><path d="M25 51l7 8 7-8-2-4H27z" fill="#f6efdd"/><path d="M30.500 57h3l1.500 9h-6z" fill="${tie}"/>`;
  const jersey = c => `<path d="M7 66c1.500-10 9-14 18-15.500 2 3.500 12 3.500 14 0 9 1.500 16.500 5.500 18 15.500z" fill="${c}"/><path d="M25 50.500c2 5 12 5 14 0" fill="none" stroke="#f6efdd" stroke-width="2"/>`;
  const neck = '<path d="M26.500 42h11v9c-2 3.500-9 3.500-11 0z" fill="' + SD + '"/>';
  const head = (rx, ry, jaw) => `<path d="M${32 - rx} 26c0-${ry} ${rx * 2}-${ry} ${rx * 2} 0 0 ${jaw} -${rx * 0.42} ${ry + 6.500} -${rx} ${ry + 6.500}s-${rx}-${ry + 6.500 - jaw}-${rx}-${ry + 6.500}z" fill="${SK}"/>`;
  const ears = rx => `<path d="M${32 - rx + 0.500} 27c-3.500-2-4.500 5-.2 6.200zM${32 + rx - 0.500} 27c3.500-2 4.500 5 .2 6.200z" fill="${SD}"/>`;
  const P = {
    // 監督：帽子と、張ったあご
    mgr: { cloth: jersey('#2b2620'), rx: 13.500, ry: 17, jaw: 11, hair: '', top: `<path d="M17.500 23.500c0-13 8-17 14.500-17s14.500 4 14.500 17z" fill="${K}"/><path d="M15.500 24.500c6-3.500 27-3.500 33 0 1.500 1.200.6 2.800-1 2.500-8-1.800-23-1.800-31 0-1.600.3-2.500-1.300-1-2.500z" fill="#3a322a"/><path d="M29 16.500l3-4 3 4-3 3.500z" fill="#b3281d"/>`, jawline: '<path d="M22 41c3 4.500 6 6 10 6s7-1.500 10-6" fill="none" stroke="#a98a66" stroke-width="1.200" stroke-dasharray=".8 1.600"/>', by: 28.500, ey: 32.500, bw: 1.900 },
    // 1年目の案内役：日に焼けた顔と、つばの浅い帽子
    mentor: { cloth: jersey('#4a5b46'), rx: 13, ry: 16.500, jaw: 10, hair: '', top: '<path d="M18 22.500c0-11 7-14.500 14-14.500s14 3.500 14 14.500z" fill="#4a5b46"/><path d="M15 24c7-3.500 27-3.500 34 0 1.500 1 .6 2.600-1 2.300-9-1.600-23-1.600-32 0-1.600.3-2.500-1.300-1-2.300z" fill="#38473a"/>', beard: '<path d="M26.500 38.800q5.500-2.600 11 0-5.500 1-11 0z" fill="#8f8a80"/>', by: 28.500, ey: 32.500, bw: 2.200, wr: 1 },
    // 宿敵：中折れ帽と黒い眼鏡
    rival: { cloth: suit('#1d1d22', '#5b5040'), rx: 12, ry: 17.500, jaw: 8.500, top: `<path d="M19.500 21.500c-.5-10 3-15.500 7-15 2.500.3 3.500 1.500 5.500 1.500s3-1.200 5.500-1.500c4-.5 7.500 5 7 15z" fill="#26262c"/><path d="M19.500 18.500h25v3h-25z" fill="#b3281d"/><path d="M10.500 23.500c9-3.500 34-3.500 43 0-9 3-34 3-43 0z" fill="#17171b"/>`, glass: 'dark', by: 28, ey: 32, bw: 1.500 },
    // 編成部長：分けた白髪と眼鏡
    boss: { cloth: suit('#4a4a4f', '#b3281d'), rx: 12.500, ry: 17.500, jaw: 9, hair: '', top: '<path d="M19 27c-1.500-13 5-19 14-19 8 0 13.500 6 12 19-1.500-5-3-8-5-9.500-5 1.500-12 1-15.500-1.500-2.500 2-4.500 6-5.500 11z" fill="#8f8a80"/>', glass: 'round', by: 26.800, ey: 32, bw: 1.500 },
    // 古株：短い髪と太いまゆ、額のしわ
    old: { cloth: jersey('#6a5a43'), rx: 14, ry: 16.500, jaw: 10.500, top: '<path d="M18.500 25c-1.500-11 5-16 13.500-16s15 5 13.500 16c-1-4.500-2.500-7-4.500-8.500-6-1.200-12-1.200-18 0-2 1.500-3.500 4-4.500 8.500z" fill="#5d564b"/><path d="M27 21.500c3.500-1 6.500-1 10 0" fill="none" stroke="#a98a66" stroke-width="1"/>', by: 28, ey: 32.500, bw: 3, wr: 1 },
    // データ派：細い顔、そろえた前髪、四角い眼鏡
    data: { cloth: suit('#27313d', '#3d6f94'), rx: 11.500, ry: 18, jaw: 8, top: `<path d="M20 28c-2-14 4-20.500 12-20.500S46 14 44 28c-.6-4-1.500-6.500-2.500-8.500-6 1.500-14 1.500-19 0-1 2-2 4.500-2.500 8.500z" fill="${K}"/>`, glass: 'square', by: 26.500, ey: 32, bw: 1.300 },
    // 一芸派：波打つ長めの髪と、あごひげ
    roman: { cloth: jersey('#8a3a24'), rx: 12.500, ry: 17, jaw: 9, back: '<path d="M16.500 40c-4-12-2-32 15.500-33 17.500 1 19.500 21 15.500 33-2 2.500-5 1-4.500-2H21c.5 3-2.500 4.500-4.500 2z" fill="#4b3322"/>', top: '<path d="M19 28c-1-6 .5-9.500 3-12 4 3.500 8 2 10-1 2.500 4 7 5.500 11 2.500 2 2.500 2.500 6 2 10.500 2-13-4-20-13-20.500C22 8 17 15 19 28z" fill="#4b3322"/>', beard: '<path d="M28 45.500c1.500 4.500 6.500 4.500 8 0-2 1-6 1-8 0z" fill="#4b3322"/>', by: 28, ey: 32.500, bw: 1.600 }
  };
  function face(id, lv) {
    const q = P[id], e = q.ey, b = q.by, dx = id === 'data' ? 5 : 5.600, L = 32 - dx, R = 32 + dx, col = id === 'boss' ? '#8f8a80' : id === 'old' ? '#3b362e' : id === 'roman' ? '#4b3322' : K;
    const brow = { [-1]: [-1.200, 1.800], 0: [0.200, 0], 1: [-0.300, -0.600], 2: [-1.800, -2.400] }[lv], bl = (x, s) => `<path d="M${x - 3.400 * s} ${b + brow[0]}Q${x} ${b - 1.200 + (brow[0] + brow[1]) / 2} ${x + 3 * s} ${b + brow[1]}" stroke="${col}" stroke-width="${q.bw}" fill="none" stroke-linecap="round"/>`;
    const eye = x => (lv === -1 ? `<path d="M${x - 2.200} ${e}h4.400" stroke="${K}" stroke-width="1.700" stroke-linecap="round"/>` : lv === 0 ? `<path d="M${x - 2.300} ${e - 0.600}q2.300-1.300 4.600 0" stroke="${K}" stroke-width="1.200" fill="none" stroke-linecap="round"/><circle cx="${x}" cy="${e + 0.500}" r="1.200" fill="${K}"/>` : lv === 1 ? `<path d="M${x - 2.400} ${e + 0.700}q2.400-2.600 4.800 0" stroke="${K}" stroke-width="1.700" fill="none" stroke-linecap="round"/>` : `<ellipse cx="${x}" cy="${e}" rx="2.200" ry="2.200" fill="#fffaf0" stroke="${K}" stroke-width=".9"/><circle cx="${x}" cy="${e}" r="1.450" fill="${K}"/>`);
    const m = { [-1]: `<path d="M27.500 43.200q4.500-3 9 0" stroke="${K}" stroke-width="1.700" fill="none" stroke-linecap="round"/>`, 0: `<path d="M28 42h8" stroke="${K}" stroke-width="1.600" stroke-linecap="round"/>`, 1: `<path d="M27 41q5 3.800 10 0" stroke="${K}" stroke-width="1.700" fill="none" stroke-linecap="round"/>`, 2: `<path d="M26.800 40q5.200 1.300 10.400 0-.8 6-5.200 6t-5.200-6z" fill="#7a2018" stroke="${K}" stroke-width="1.200"/><path d="M28 40.700q4 .9 8 0l-.4 1.400h-7.200z" fill="#fffaf0"/>` }[lv];
    const glass = q.glass === 'dark' ? `${[L, R].map(x => `<path d="M${x - 5} ${e - 2.800}h10q.4 6-5 6t-5-6z" fill="${K}"/>`).join('')}<path d="M${L + 4} ${e - 2.200}h${(R - L - 8).toFixed(1)}" stroke="${K}" stroke-width="1.400"/>` : q.glass ? (q.glass === 'round' ? [L, R].map(x => `<circle cx="${x}" cy="${e}" r="4.300" fill="rgba(255,255,255,.28)" stroke="${K}" stroke-width="1.100"/>`) : [L, R].map(x => `<rect x="${x - 4.400}" y="${e - 3}" width="8.800" height="6.200" rx="1" fill="rgba(255,255,255,.28)" stroke="${K}" stroke-width="1.300"/>`)).join('') + `<path d="M${L + 4.200} ${e - 0.600}q1.400-.8 ${(R - L - 8.400).toFixed(1)} 0" stroke="${K}" stroke-width="1.100" fill="none"/>` : '';
    return `<svg viewBox="4 4 56 62" aria-hidden="true">${q.back || ''}${q.cloth}${neck}${ears(q.rx)}${head(q.rx, q.ry, q.jaw)}${q.jawline || ''}${eye(L)}${eye(R)}${glass}${bl(L, 1)}${bl(R, -1).replace(/M[^Q]+Q[^"]+/, `M${R + 3.400} ${b + brow[0]}Q${R} ${b - 1.200 + (brow[0] + brow[1]) / 2} ${R - 3} ${b + brow[1]}`)}<path d="M32 ${e + 1.500}l-1.600 4.300q1.200.9 2.600.2" stroke="#a98a66" stroke-width="1.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${q.wr ? `<path d="M${L - 3.500} ${e + 5}q1.500 2 1 4.500M${R + 3.500} ${e + 5}q-1.500 2-1 4.500" stroke="#a98a66" stroke-width="1" fill="none" stroke-linecap="round"/>` : ''}${m}${q.beard || ''}${q.top}</svg>`;
  }
  const WORD = { [-1]: '渋い顔', 0: '腕組み', 1: 'うなずく', 2: '前のめり' }, MATE = { [-1]: '沈黙', 0: '様子見', 1: '賛成', 2: '乗り気' };
  root.CareerFaces = { face, word: (id, lv) => (id === 'mgr' || id === 'boss' ? WORD : MATE)[lv] };
})(window);
