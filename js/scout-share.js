// ドラフト候補ガチャ（draft-candidate.html）のシェア用の画像のうち「調査書だけ」（1080×1350）。新聞の一面は js/scout-paper.js
(function (root) {
  'use strict';
  const getLetterRank = v => root.ScoutCore.letterRank(v);
/* ---------- シェアの画像（Gemini の案の描き方。横長 1200×675 と縦長 1080×1920） ---------- */
// NPB 12球団 ＋ MLB組 チームカラー定義
const NPB_TEAM_COLORS = {
  '巨人': '#f97316',
  '阪神': '#facc15',
  'DeNA': '#38bdf8',
  '広島': '#ef4444',
  'ヤクルト': '#84cc16',
  '中日': '#3b82f6',
  'ソフトバンク': '#fde047',
  '福岡SB': '#fde047',
  '日本ハム': '#0ea5e9',
  'ロッテ': '#cbd5e1',
  '楽天': '#e11d48',
  'オリックス': '#eab308',
  '西武': '#60a5fa',
  'MLB組': '#a855f7'
};

// レア度別ビジュアルテーマ定義
const RARITY_THEMES = {
  UR: {
    badgeLabel: 'UR LEGEND',
    primary: '#f43f5e',
    secondary: '#38bdf8',
    gold: '#fde047',
    borderStops: ['#fde047', '#f43f5e', '#a855f7', '#38bdf8', '#34d399', '#fde047'],
    radarFill: 'rgba(244, 63, 94, 0.28)',
    radarStroke: '#fde047',
    glowLeft: 'rgba(244, 63, 94, 0.24)',
    glowRight: 'rgba(56, 189, 248, 0.24)'
  },
  SSR: {
    badgeLabel: 'SSR',
    primary: '#fbbf24',
    secondary: '#fef08a',
    gold: '#fde047',
    borderStops: ['#fef08a', '#f59e0b', '#fde047', '#b45309', '#fef08a'],
    radarFill: 'rgba(251, 191, 36, 0.28)',
    radarStroke: '#fde047',
    glowLeft: 'rgba(251, 191, 36, 0.25)',
    glowRight: 'rgba(217, 119, 6, 0.18)'
  },
  SR: {
    badgeLabel: 'SR',
    primary: '#fb7185',
    secondary: '#fda4af',
    gold: '#fecdd3',
    borderStops: ['#fda4af', '#e11d48', '#fb7185', '#9f1239', '#fda4af'],
    radarFill: 'rgba(251, 113, 133, 0.26)',
    radarStroke: '#fda4af',
    glowLeft: 'rgba(225, 29, 72, 0.22)',
    glowRight: 'rgba(56, 189, 248, 0.12)'
  },
  R: {
    badgeLabel: 'R',
    primary: '#38bdf8',
    secondary: '#34d399',
    gold: '#7dd3fc',
    borderStops: ['#7dd3fc', '#0284c7', '#34d399', '#0369a1', '#7dd3fc'],
    radarFill: 'rgba(56, 189, 248, 0.25)',
    radarStroke: '#38bdf8',
    glowLeft: 'rgba(14, 165, 233, 0.20)',
    glowRight: 'rgba(16, 185, 129, 0.16)'
  },
  N: {
    badgeLabel: 'N',
    primary: '#94a3b8',
    secondary: '#cbd5e1',
    gold: '#e2e8f0',
    borderStops: ['#94a3b8', '#475569', '#cbd5e1', '#334155', '#94a3b8'],
    radarFill: 'rgba(148, 163, 184, 0.22)',
    radarStroke: '#cbd5e1',
    glowLeft: 'rgba(100, 116, 139, 0.18)',
    glowRight: 'rgba(71, 85, 105, 0.15)'
  }
};

// 角丸矩形パス
function pathRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// 長い選手名でも絶対に「…」で切れず枠内に収める自動フォント縮小描画
function drawFittedText(ctx, text, x, y, maxWidth, initialSize, weight = '900', family = '"Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif', minSize = 11) {
  let size = initialSize;
  ctx.font = `${weight} ${size}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 0.5;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  ctx.fillText(text, x, y);
  return { width: ctx.measureText(text).width, size };
}

// 朱肉ハンコをCanvasに描くヘルパー
function drawCanvasHanko(ctx, cx, cy, radius, topTxt, mainTxt, botTxt) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(254, 226, 226, 0.85)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#c81e1e';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 6, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const JP = '"Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
  ctx.fillStyle = '#c81e1e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(radius * 0.25)}px ${JP}`;
  ctx.fillText(topTxt, 0, -radius * 0.48);
  ctx.font = `700 ${Math.round(radius * 0.62)}px Oswald, ${JP}`;
  ctx.fillText(mainTxt, 0, 2);
  if (botTxt) {
    ctx.font = `900 ${Math.round(radius * 0.22)}px ${JP}`;
    ctx.fillText(botTxt, 0, radius * 0.54);
  }
  ctx.restore();
}

// メイン公開関数：スポーツ新聞一面号外(1200×675) / 縦長新聞＋調査書(1080×1920) / 極秘調査書のみ(1080×1350)
function drawGachaShareCard(canvas, data) {
  canvas.width = 1080;
  canvas.height = 1350;
  renderScoutDossierOnly1080x1350(canvas.getContext('2d'), data);
}

function renderScoutDossierOnly1080x1350(ctx, data) {
  const W = 1080, H = 1350;
  const JP = '"Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';

  const desk = ctx.createLinearGradient(0, 0, W, H);
  desk.addColorStop(0, '#2c1e13');
  desk.addColorStop(1, '#18100a');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 0, W, H);

  const fx = 46, fy = 52, fw = W - 92, fh = H - 134;
  pathRoundRect(ctx, fx, fy, fw, fh, 28);
  ctx.fillStyle = '#faf5e8';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 32;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#78553a';
  ctx.stroke();

  pathRoundRect(ctx, W / 2 - 120, fy - 22, 240, 44, 12);
  ctx.fillStyle = '#94a3b8';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#475569';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#991b1b';
  ctx.font = `900 24px ${JP}`;
  ctx.fillText('CONFIDENTIAL // 12球団編成部・極秘スカウト調査書', fx + 48, fy + 76);

  pathRoundRect(ctx, fx + 44, fy + 98, fw - 88, 62, 14);
  ctx.fillStyle = '#fef2f2';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#dc2626';
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#991b1b';
  ctx.font = `900 26px ${JP}`;
  ctx.fillText(`調査書到着：${data.inquiryCount} / 12球団`, fx + 68, fy + 129);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1c1917';
  drawFittedText(ctx, data.playResult, fx + fw - 68, fy + 129, 500, 26, '900', JP, 18);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#b91c1c';
  ctx.font = `900 32px ${JP}`;
  // 顔写真（あるとき）：名前の左に置く。3枚が横に並んだ画像から、いまの時期の1枚を切り出す
  const px = data.face ? 196 : 0;
  if (data.face) { const w = data.face.width / 3; ctx.save(); ctx.shadowColor = 'rgba(40,25,10,.4)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5; ctx.fillStyle = '#fff'; ctx.fillRect(fx + 48, fy + 176, 172, 214); ctx.restore(); ctx.drawImage(data.face, w * data.faceAt, 0, w, data.face.height, fx + 55, fy + 183, 158, 200); ctx.fillStyle = '#b91c1c'; }
  ctx.fillText(data.catchphrase || '', fx + 52 + px, fy + 224, 660 - px);

  ctx.fillStyle = '#1c1917';
  drawFittedText(ctx, data.name, fx + 52 + px, fy + 316, 660 - px, 84, '900', JP, 42);

  ctx.fillStyle = '#57534e';
  ctx.font = `800 28px ${JP}`;
  ctx.fillText(`${data.roleLabel}／${data.handedness}　［経歴：${data.careerPath}］`, fx + 54 + px, fy + 368, 680 - px);

  drawCanvasHanko(ctx, fx + fw - 146, fy + 278, 92, `総合 ${data.rarity}`, String(data.overallScore), '編成極秘印');

  const lx = fx + 44, ly = fy + 406, lw = fw - 88, lh = 610;
  const n = data.parts.length;
  const rowH = lh / n;

  data.parts.forEach((part, i) => {
    const ry = ly + i * rowH;
    const isA = part.val >= 80;
    const rk = getLetterRank(part.val);

    pathRoundRect(ctx, lx, ry + 6, lw, rowH - 12, 16);
    ctx.fillStyle = isA ? '#fef2f2' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = isA ? 3.5 : 2;
    ctx.strokeStyle = isA ? '#dc2626' : '#d6cbb8';
    ctx.stroke();

    pathRoundRect(ctx, lx + 20, ry + 22, 10, rowH - 44, 5);
    ctx.fillStyle = rk.hex;
    ctx.fill();

    const cy = ry + rowH / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#44403c';
    ctx.font = `900 32px ${JP}`;
    ctx.fillText(part.catLabel, lx + 48, cy, 165);

    ctx.fillStyle = isA ? '#991b1b' : '#1c1917';
    drawFittedText(ctx, part.name, lx + 230, cy - 15, 430, 36, '900', JP, 22);
    ctx.fillStyle = '#78716c';
    ctx.font = `700 22px ${JP}`;
    ctx.fillText(`${part.team}${part.originLabel ? '（' + part.originLabel + '）' : ''}`, lx + 230, cy + 24, 430);

    ctx.textAlign = 'right';
    ctx.fillStyle = isA ? '#dc2626' : '#1c1917';
    let numRight = lx + lw - 32, numW = 80;
    if (part.kmh) {
      ctx.font = '700 24px Oswald, sans-serif';
      const uw = ctx.measureText('km/h').width;
      ctx.fillText('km/h', numRight, cy + 10);
      ctx.font = '700 58px Oswald, sans-serif';
      ctx.fillText(String(part.kmh), numRight - uw - 6, cy + 2);
      numW = uw + 6 + ctx.measureText(String(part.kmh)).width;
    } else {
      ctx.font = '700 60px Oswald, sans-serif';
      ctx.fillText(String(part.val), numRight, cy + 2);
      numW = Math.max(68, ctx.measureText(String(part.val)).width);
    }

    const bs = 50, bx = numRight - numW - 20 - bs, by = cy - bs / 2;
    pathRoundRect(ctx, bx, by, bs, bs, 10);
    ctx.fillStyle = rk.hex;
    ctx.fill();
    ctx.fillStyle = rk.rank === 'D' || rk.rank === 'E' || rk.rank === 'S' ? '#111827' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '700 28px Oswald, sans-serif';
    ctx.fillText(rk.rank, bx + bs / 2, cy + 2);
  });

  const yy = ly + lh + 22;
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(lx, yy, lw, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#57534e';
  ctx.font = `900 30px ${JP}`;
  ctx.fillText(data.footLabel || '1年目の年俸', lx + 10, yy + 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b91c1c';
  drawFittedText(ctx, data.salary, lx + lw - 10, yy + 62, lw - 240, 58, '900', JP, 26);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef3c7';
  ctx.font = `900 30px ${JP}`;
  ctx.fillText('AIドラフト｜ドラフト候補ガチャ', 56, H - 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde047';
  ctx.font = '700 26px Oswald, sans-serif';
  ctx.fillText('dreamteam9.com', W - 56, H - 32);
}

// ==================== 3. 縦長 (1080×1920)：上＝スポーツ紙一面号外 ＋ 中＝極秘調査書 ＋ 下＝1年目成績 ====================
  root.ScoutShareCard = { draw: drawGachaShareCard };
})(window);
