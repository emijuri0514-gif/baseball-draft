// ドラフト候補ガチャ（draft-candidate.html）のシェア用の画像。新聞の一面（横長 1200×675・縦長 1080×1920）と、調査書だけ（1080×1350）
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

// 能力値からランク文字と配色を取得
function getAbilityRankStyle(val) {
  if (val >= 90) return { rank: 'SS', bg1: '#ec4899', bg2: '#8b5cf6', text: '#ffffff', bar: '#f472b6' };
  if (val >= 85) return { rank: 'S',  bg1: '#fde047', bg2: '#d97706', text: '#0f172a', bar: '#fbbf24' };
  if (val >= 80) return { rank: 'A',  bg1: '#fb7185', bg2: '#e11d48', text: '#ffffff', bar: '#fb7185' };
  if (val >= 70) return { rank: 'B',  bg1: '#38bdf8', bg2: '#0284c7', text: '#0f172a', bar: '#38bdf8' };
  if (val >= 60) return { rank: 'C',  bg1: '#34d399', bg2: '#059669', text: '#0f172a', bar: '#34d399' };
  return                { rank: 'D',  bg1: '#64748b', bg2: '#334155', text: '#f8fafc', bar: '#94a3b8' };
}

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

// 面取り（チャンファー）SF・トレカ風フレームパス
function pathChamferRect(ctx, x, y, w, h, cut) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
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

// 背景スタジアムワイヤーフレーム＆ナイター照明エフェクト描画
function drawStadiumBackdrop(ctx, W, H, theme, isUR) {
  // 1. ベース濃紺グラデーション
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.5, '#0a1122');
  bg.addColorStop(1, '#06151c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. レア度連動アンビエントスポットライト
  const spot1 = ctx.createRadialGradient(W * 0.16, H * 0.12, 10, W * 0.16, H * 0.12, W * 0.55);
  spot1.addColorStop(0, theme.glowLeft);
  spot1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot1;
  ctx.fillRect(0, 0, W, H);

  const spot2 = ctx.createRadialGradient(W * 0.85, H * 0.86, 10, W * 0.85, H * 0.86, W * 0.52);
  spot2.addColorStop(0, theme.glowRight);
  spot2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = spot2;
  ctx.fillRect(0, 0, W, H);

  // 3. ナイター照明の斜光ビーム
  ctx.save();
  const beamL = ctx.createLinearGradient(0, 0, W * 0.45, H * 0.55);
  beamL.addColorStop(0, 'rgba(255,255,255,0.065)');
  beamL.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = beamL;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.26, 0);
  ctx.lineTo(W * 0.55, H);
  ctx.lineTo(W * 0.12, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 4. 野球ダイヤモンド幾何学ワイヤーフレーム（背景装飾）
  ctx.save();
  ctx.translate(W * 0.22, H * 0.92);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1.5;
  for (let r = 140; r <= 560; r += 140) {
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.stroke();
  }
  // ファウルライン＆ダイヤモンド
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-420, -420);
  ctx.moveTo(0, 0);
  ctx.lineTo(420, -420);
  ctx.stroke();

  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.06)';
  ctx.strokeRect(0, -180, 180, 180);
  ctx.restore();

  // 5. 微細LEDドットメッシュ
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  const step = 18;
  for (let y = 16; y < H; y += step) {
    for (let x = 16; x < W; x += step) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // 6. 外周メタリック・ホログラム二重フレーム
  const pad = 16;
  const borderGrad = ctx.createLinearGradient(0, 0, W, H);
  theme.borderStops.forEach((col, i) => {
    borderGrad.addColorStop(i / (theme.borderStops.length - 1), col);
  });

  ctx.save();
  pathChamferRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 22);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = isUR ? 4.5 : 3.5;
  ctx.shadowColor = theme.primary;
  ctx.shadowBlur = 16;
  ctx.stroke();
  ctx.restore();

  pathChamferRect(ctx, pad + 7, pad + 7, W - (pad + 7) * 2, H - (pad + 7) * 2, 17);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// 六角形RATING総合スコアエンブレム描画
function drawHexScoreEmblem(ctx, cx, cy, radius, scoreNum, theme) {
  ctx.save();
  const drawHex = (r) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 3;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  theme.borderStops.forEach((c, idx) => ringGrad.addColorStop(idx / (theme.borderStops.length - 1), c));

  drawHex(radius);
  ctx.fillStyle = '#090f1d';
  ctx.shadowColor = theme.primary;
  ctx.shadowBlur = 16;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = ringGrad;
  ctx.stroke();

  drawHex(radius - 6);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10px Oswald, sans-serif';
  ctx.fillText('OVERALL', cx, cy - radius * 0.36);

  ctx.fillStyle = theme.gold;
  const formatted = Number(scoreNum).toFixed(1);
  ctx.font = `700 ${Math.round(radius * 0.62)}px Oswald, sans-serif`;
  ctx.fillText(formatted, cx, cy + radius * 0.24);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
  ctx.fillText('総合点', cx, cy + radius * 0.58);
  ctx.restore();
}

// 五角形（5軸）能力レーダーチャート描画
function drawPentagonRadar(ctx, cx, cy, radius, parts, theme) {
  ctx.save();
  const count = Math.min(5, parts.length);
  const levels = [0.4, 0.6, 0.8, 1.0];

  // 同心五角形グリッド
  levels.forEach((lv, idx) => {
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / count;
      const r = radius * lv;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (idx === levels.length - 1) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
    }
    ctx.strokeStyle = idx === levels.length - 1 ? 'rgba(148, 163, 184, 0.38)' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = idx === levels.length - 1 ? 1.5 : 1;
    ctx.stroke();
  });

  // 中心からの軸線
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / count;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 能力値ポリゴン塗りつぶし＋発光ライン
  const pts = parts.slice(0, 5).map((p, i) => {
    const ang = -Math.PI / 2 + (i * Math.PI * 2) / count;
    const norm = Math.max(0.22, Math.min(1.0, p.val / 100));
    return {
      x: cx + Math.cos(ang) * (radius * norm),
      y: cy + Math.sin(ang) * (radius * norm),
      lx: cx + Math.cos(ang) * (radius + 22),
      ly: cy + Math.sin(ang) * (radius + 18),
      label: p.catLabel,
      val: p.val
    };
  });

  ctx.beginPath();
  pts.forEach((pt, i) => {
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.closePath();
  ctx.fillStyle = theme.radarFill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = theme.radarStroke;
  ctx.shadowColor = theme.primary;
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 頂点ノードと軸ラベル
  pts.forEach((pt) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = theme.primary;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 12px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
    ctx.fillText(pt.label, pt.lx, pt.ly);
  });

  ctx.restore();
}

// 斜めカットのメタリックレア度プレート描画
function drawSkewedRarityPlaque(ctx, x, y, w, h, theme) {
  ctx.save();
  const skew = 12;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  theme.borderStops.forEach((c, idx) => grad.addColorStop(idx / (theme.borderStops.length - 1), c));

  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - skew, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.shadowColor = theme.primary;
  ctx.shadowBlur = 14;
  ctx.fill();
  ctx.shadowBlur = 0;

  // 光沢斜線
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.55, y);
  ctx.lineTo(x + w * 0.68, y);
  ctx.lineTo(x + w * 0.58 - skew, y + h);
  ctx.lineTo(x + w * 0.45 - skew, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#090d16';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 20px Oswald, sans-serif';
  ctx.fillText(theme.badgeLabel, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

// ピル型タグバッジ描画（描画幅を返す）
function drawPillTag(ctx, x, y, h, text, bgStyle, borderStyle, textStyle) {
  ctx.save();
  ctx.font = '900 13px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
  const tw = ctx.measureText(text).width;
  const w = tw + 24;
  pathRoundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bgStyle;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = borderStyle;
  ctx.stroke();

  ctx.fillStyle = textStyle;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
  return w;
}

// 継承パーツ1行カード描画（長い外国人選手名やリクエストバッジが絶対に重ならない2段構造）
function drawInheritedPartCard(ctx, x, y, w, h, part) {
  ctx.save();
  const teamColor = NPB_TEAM_COLORS[part.team] || NPB_TEAM_COLORS[String(part.team).replace(/^OB（(.*)）$/, '$1')] || '#64748b';
  const rk = getAbilityRankStyle(part.val);

  // カード背景
  pathRoundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = part.upgraded ? 'rgba(30, 27, 46, 0.92)' : 'rgba(13, 20, 36, 0.9)';
  ctx.fill();
  ctx.lineWidth = part.upgraded ? 1.6 : 1;
  ctx.strokeStyle = part.upgraded ? 'rgba(251, 191, 36, 0.65)' : 'rgba(148, 163, 184, 0.18)';
  ctx.stroke();

  // 左端の球団カラー発光ストリップ
  ctx.save();
  pathRoundRect(ctx, x + 8, y + 10, 5, h - 20, 3);
  ctx.fillStyle = teamColor;
  ctx.shadowColor = teamColor;
  ctx.shadowBlur = 8;
  ctx.fill();
  ctx.restore();

  // 右側：ランクバッジ ＋ 大きな能力数値
  const scoreRightX = x + w - 14;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = part.val >= 85 ? '#fde047' : '#ffffff';
  let numW = 48;
  if (part.kmh) {
    // 最速は km/h を大きく出す（点数は総合点に使う）
    ctx.font = '700 15px Oswald, sans-serif';
    const unitW = ctx.measureText('km/h').width;
    ctx.fillText('km/h', scoreRightX, y + h / 2 + 8);
    ctx.font = '700 32px Oswald, sans-serif';
    ctx.fillText(String(part.kmh), scoreRightX - unitW - 3, y + h / 2 + 2);
    numW = unitW + 3 + ctx.measureText(String(part.kmh)).width + 8;
  } else {
    ctx.font = '700 32px Oswald, sans-serif';
    ctx.fillText(String(part.val), scoreRightX, y + h / 2 + 2);
  }

  const rankBoxSize = 28;
  const rankBoxX = scoreRightX - numW - rankBoxSize;
  const rankBoxY = y + (h - rankBoxSize) / 2;
  const rGrad = ctx.createLinearGradient(rankBoxX, rankBoxY, rankBoxX, rankBoxY + rankBoxSize);
  rGrad.addColorStop(0, rk.bg1);
  rGrad.addColorStop(1, rk.bg2);
  pathRoundRect(ctx, rankBoxX, rankBoxY, rankBoxSize, rankBoxSize, 6);
  ctx.fillStyle = rGrad;
  ctx.fill();

  ctx.fillStyle = rk.text;
  ctx.textAlign = 'center';
  ctx.font = '700 15px Oswald, sans-serif';
  ctx.fillText(rk.rank, rankBoxX + rankBoxSize / 2, rankBoxY + rankBoxSize / 2 + 1);

  // 上段：能力名 ｜ 引き継ぎ選手フルネーム（自動縮小） ＋ 球団タグ
  const contentLeftX = x + 22;
  const contentMaxRight = rankBoxX - 12;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 13px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
  ctx.fillText(part.catLabel, contentLeftX, y + 27);

  ctx.font = '700 13px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
  const nameStartX = contentLeftX + Math.max(54, ctx.measureText(part.catLabel).width + 12);
  // 球団タグと覚醒タグに必要な幅を先に計算
  let tagReserve = 0;
  ctx.font = '700 11px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
  const teamText = part.team;
  const teamTagW = ctx.measureText(teamText).width + 14;
  tagReserve += teamTagW + 6;
  const awakeTagW = part.upgraded ? 56 : 0;
  if (part.upgraded) tagReserve += awakeTagW + 5;

  const availableNameW = Math.max(85, contentMaxRight - nameStartX - tagReserve);
  ctx.fillStyle = '#f8fafc';
  const drawnName = drawFittedText(ctx, part.name, nameStartX, y + 28, availableNameW, 17, '900', '"Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif', 11.5);

  // 球団ピル
  const teamPillX = nameStartX + Math.min(drawnName.width, availableNameW) + 7;
  pathRoundRect(ctx, teamPillX, y + 13, teamTagW, 18, 5);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = teamColor;
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.font = '700 10.5px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
  ctx.fillText(teamText, teamPillX + teamTagW / 2, y + 25.5);

  // リクエスト覚醒バッジ
  if (part.upgraded) {
    const awX = teamPillX + teamTagW + 5;
    pathRoundRect(ctx, awX, y + 13, awakeTagW, 18, 5);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 10px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
    ctx.fillText('⚡覚醒', awX + awakeTagW / 2, y + 25.5);
  }

  // 下段：20セグメント発光パワーゲージバー
  const barX = contentLeftX;
  const barY = y + h - 21;
  const barW = contentMaxRight - barX;
  const barH = 8;
  pathRoundRect(ctx, barX, barY, barW, barH, 4);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  ctx.fill();

  const fillW = Math.max(8, barW * Math.min(1, part.val / 100));
  const bGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
  bGrad.addColorStop(0, teamColor);
  bGrad.addColorStop(1, rk.bar);
  pathRoundRect(ctx, barX, barY, fillW, barH, 4);
  ctx.fillStyle = bGrad;
  ctx.fill();

  // セグメント目盛り線
  ctx.fillStyle = 'rgba(9, 13, 22, 0.55)';
  for (let s = 1; s < 10; s++) {
    ctx.fillRect(barX + (barW / 10) * s, barY, 1.5, barH);
  }

  ctx.restore();
}

// 折り返しテキスト描画ヘルパー
function drawWrappedParagraph(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const chars = Array.from(String(text || ''));
  let line = '';
  let lineIdx = 0;
  for (let i = 0; i < chars.length; i++) {
    const test = line + chars[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineIdx * lineHeight);
      lineIdx++;
      if (lineIdx >= maxLines - 1) {
        line = chars.slice(i).join('');
        while (ctx.measureText(line + '…').width > maxWidth && line.length > 1) {
          line = line.slice(0, -1);
        }
        if (line.length < chars.length - i) line += '…';
        break;
      }
      line = chars[i];
    } else {
      line = test;
    }
  }
  if (line && lineIdx < maxLines) {
    ctx.fillText(line, x, y + lineIdx * lineHeight);
  }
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
function drawGachaShareCard(canvas, data, format = 'landscape') {
  const ctx = canvas.getContext('2d');
  if (format === 'portrait') {
    canvas.width = 1080;
    canvas.height = 1920;
    renderNewspaperPortrait1080x1920(ctx, data);
  } else if (format === 'card') {
    canvas.width = 1080;
    canvas.height = 1350;
    renderScoutDossierOnly1080x1350(ctx, data);
  } else {
    canvas.width = 1200;
    canvas.height = 675;
    renderNewspaperLandscape1200x675(ctx, data);
  }
}

// ==================== 1. 横長 (1200×675)：左＝スポーツ紙一面号外 × 右＝極秘スカウト調査書 ====================
function renderNewspaperLandscape1200x675(ctx, data) {
  const W = 1200, H = 675;
  const JP = '"Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';

  const desk = ctx.createLinearGradient(0, 0, W, H);
  desk.addColorStop(0, '#2c1e13');
  desk.addColorStop(1, '#18100a');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 0, W, H);

  // ---------- 左カラム (x:22..724, w:702)：架空の新聞『ドラ1タイムズ 号外』紙面 ----------
  const nx = 22, ny = 20, nw = 702, nh = H - 40;
  ctx.save();
  ctx.fillStyle = '#f6f2e8';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 22;
  ctx.fillRect(nx, ny, nw, nh);
  ctx.shadowBlur = 0;
  ctx.strokeRect(nx, ny, nw, nh);

  ctx.fillStyle = 'rgba(120, 113, 108, 0.08)';
  for (let py = ny + 68; py < ny + nh; py += 12) {
    for (let px = nx + 8; px < nx + nw; px += 12) {
      ctx.fillRect(px, py, 1.5, 1.5);
    }
  }

  const mastGrad = ctx.createLinearGradient(nx, ny, nx + nw, ny);
  mastGrad.addColorStop(0, '#b91c1c');
  mastGrad.addColorStop(0.6, '#dc2626');
  mastGrad.addColorStop(1, '#991b1b');
  ctx.fillStyle = mastGrad;
  ctx.fillRect(nx + 2, ny + 2, nw - 4, 62);
  ctx.fillStyle = '#111827';
  ctx.fillRect(nx + 2, ny + 64, nw - 4, 4);

  pathRoundRect(ctx, nx + 16, ny + 14, 92, 36, 5);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.fillStyle = '#7f1d1d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawFittedText(ctx, data.gogaiPill || '号外', nx + 62, ny + 33, 82, 20, '900', JP, 13);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `italic 900 30px ${JP}`;
  ctx.fillText('ドラ1タイムズ', nx + 118, ny + 34, 330);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fef08a';
  ctx.font = `900 14px ${JP}`;
  ctx.fillText(`✉️ 事前調査書 ${data.inquiryCount}/12球団`, nx + nw - 16, ny + 25);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px Oswald, sans-serif';
  ctx.fillText('dreamteam9.com', nx + nw - 16, ny + 47);

  ctx.fillStyle = '#1c1917';
  ctx.fillRect(nx + 18, ny + 80, nw - 36, 32);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fde047';
  drawFittedText(ctx, data.newsKicker || `${data.playResult}！${data.catchphrase}`, nx + 28, ny + 97, nw - 56, 15, '900', JP, 11);

  const bigTitle1 = data.draftHeadlineTop || `${data.playResult}！！`;
  const bigTitle2 = `${data.name}（${data.careerPath}）プロへ！`;

  const drawOutlinedHeadline = (txt, hx, hy, maxW, initSz) => {
    let sz = initSz;
    ctx.font = `900 ${sz}px ${JP}`;
    while (ctx.measureText(txt).width > maxW && sz > 24) {
      sz -= 1;
      ctx.font = `900 ${sz}px ${JP}`;
    }
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#111827';
    ctx.strokeText(txt, hx + 2, hy + 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(txt, hx, hy);
    ctx.fillStyle = '#dc2626';
    ctx.fillText(txt, hx, hy);
  };
  ctx.textBaseline = 'alphabetic';
  drawOutlinedHeadline(bigTitle1, nx + 20, ny + 166, nw - 40, 46);
  drawOutlinedHeadline(bigTitle2, nx + 20, ny + 220, nw - 40, 40);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#a8a29e';
  ctx.lineWidth = 1.5;
  ctx.fillRect(nx + 18, ny + 238, nw - 36, 98);
  ctx.strokeRect(nx + 18, ny + 238, nw - 36, 98);

  ctx.fillStyle = '#1c1917';
  ctx.font = `700 15px ${JP}`;
  ctx.textAlign = 'left';
  drawWrappedParagraph(ctx, data.newsBody || data.scoutNote, nx + 30, ny + 264, nw - 60, 23, 3);

  const sy = ny + 350;
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(nx + 18, sy, nw - 36, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 14px ${JP}`;
  ctx.textAlign = 'left';
  ctx.fillText(`📊 プロ${data.seasonYear}年目（143試合フル完走）公式成績`, nx + 28, sy + 19);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde047';
  ctx.fillText(`推定年俸：${data.salary}`, nx + nw - 28, sy + 19);

  const stList = data.stats.slice(0, 6);
  const cols = 3;
  const cellW = (nw - 36 - 16) / cols;
  const cellH = 84;
  stList.forEach((st, idx) => {
    const c = idx % cols, r = Math.floor(idx / cols);
    const cx = nx + 18 + c * (cellW + 8);
    const cy = sy + 36 + r * (cellH + 8);
    ctx.fillStyle = st.hi ? '#fef2f2' : '#ffffff';
    ctx.strokeStyle = st.hi ? '#dc2626' : '#cbd5e1';
    ctx.lineWidth = st.hi ? 2.5 : 1.5;
    pathRoundRect(ctx, cx, cy, cellW, cellH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = st.hi ? '#b91c1c' : '#57534e';
    ctx.font = `900 13px ${JP}`;
    ctx.fillText(st.label + (st.hi ? ' ⭕' : ''), cx + cellW / 2, cy + 23);

    ctx.fillStyle = st.hi ? '#dc2626' : '#111827';
    ctx.font = '700 36px Oswald, sans-serif';
    ctx.fillText(String(st.value), cx + cellW / 2, cy + 66);
  });

  const ty = sy + 36 + 2 * (cellH + 8) + 6;
  ctx.textAlign = 'left';
  ctx.font = `900 14px ${JP}`;
  if (data.titles && data.titles.length) {
    ctx.fillStyle = '#b91c1c';
    drawFittedText(ctx, `🏆 獲得タイトル：${data.titles.join(' ／ ')}`, nx + 20, ty + 18, nw - 40, 15, '900', JP, 11);
  } else {
    ctx.fillStyle = '#57534e';
    ctx.fillText(`📋 寸評：${data.catchphrase}（${data.roleLabel}・${data.handedness}）`, nx + 20, ty + 18);
  }
  ctx.restore();

  // ---------- 右カラム (x:742..1178, w:436)：『極秘スカウト調査書クリップボード』 ----------
  const dx = 742, dy = 26, dw = 436, dh = H - 46;
  ctx.save();
  pathRoundRect(ctx, dx, dy, dw, dh, 18);
  ctx.fillStyle = '#faf5e8';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 20;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#78553a';
  ctx.stroke();

  pathRoundRect(ctx, dx, dy, dw, 22, 14);
  ctx.fillStyle = '#78553a';
  ctx.fill();
  pathRoundRect(ctx, dx + dw / 2 - 54, dy - 10, 108, 22, 6);
  ctx.fillStyle = '#94a3b8';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#475569';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#991b1b';
  ctx.font = `900 11px ${JP}`;
  ctx.fillText('CONFIDENTIAL // 極秘スカウト調査書', dx + 20, dy + 44);

  ctx.fillStyle = '#1c1917';
  drawFittedText(ctx, data.name, dx + 20, dy + 82, 285, 34, '900', JP, 20);
  ctx.fillStyle = '#57534e';
  ctx.font = `800 13px ${JP}`;
  ctx.fillText(`${data.roleLabel}／${data.handedness}［${data.careerPath}］`, dx + 20, dy + 104);

  drawCanvasHanko(ctx, dx + dw - 62, dy + 72, 44, `総合${data.rarity}`, String(data.overallScore), '編成印');

  ctx.fillStyle = '#1c1917';
  ctx.fillRect(dx + 18, dy + 120, dw - 36, 2);

  const listY = dy + 132;
  const listH = dh - 200;
  const nParts = data.parts.length;
  const pRowH = listH / nParts;

  data.parts.forEach((p, idx) => {
    const ry = listY + idx * pRowH;
    const isA = p.val >= 80;
    const rk = getLetterRank(p.val);

    pathRoundRect(ctx, dx + 16, ry + 3, dw - 32, pRowH - 7, 10);
    ctx.fillStyle = isA ? '#fef2f2' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = isA ? 2.2 : 1.2;
    ctx.strokeStyle = isA ? '#dc2626' : '#d6cbb8';
    ctx.stroke();

    pathRoundRect(ctx, dx + 24, ry + 11, 6, pRowH - 23, 3);
    ctx.fillStyle = rk.hex;
    ctx.fill();

    const midY = ry + pRowH / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#44403c';
    ctx.font = `900 15px ${JP}`;
    ctx.fillText(p.catLabel, dx + 38, midY);

    ctx.fillStyle = isA ? '#991b1b' : '#1c1917';
    drawFittedText(ctx, p.name, dx + 108, midY - 8, 195, 17, '900', JP, 12);
    ctx.fillStyle = '#78716c';
    ctx.font = `700 11px ${JP}`;
    ctx.fillText(`${p.team}${p.originLabel ? '・' + p.originLabel : ''}`, dx + 108, midY + 12, 195);

    const numTxt = p.kmh ? `${p.kmh}` : `${p.val}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = isA ? '#dc2626' : '#1c1917';
    if (p.kmh) {
      ctx.font = '700 12px Oswald, sans-serif';
      ctx.fillText('km/h', dx + dw - 24, midY + 5);
      ctx.font = '700 26px Oswald, sans-serif';
      ctx.fillText(numTxt, dx + dw - 52, midY + 1);
    } else {
      ctx.font = '700 28px Oswald, sans-serif';
      ctx.fillText(numTxt, dx + dw - 26, midY + 1);
    }

    const rBoxX = dx + dw - (p.kmh ? 118 : 88);
    pathRoundRect(ctx, rBoxX, midY - 13, 26, 26, 6);
    ctx.fillStyle = rk.hex;
    ctx.fill();
    ctx.fillStyle = rk.rank === 'D' || rk.rank === 'E' || rk.rank === 'S' ? '#111827' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '700 15px Oswald, sans-serif';
    ctx.fillText(rk.rank, rBoxX + 13, midY + 1);
  });

  const fy = dy + dh - 54;
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(dx + 18, fy, dw - 36, 1.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#991b1b';
  ctx.font = `900 14px ${JP}`;
  ctx.fillText(`✉️ 調査書 ${data.inquiryCount}/12球団`, dx + 20, fy + 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1c1917';
  drawFittedText(ctx, `🏆 ${data.playResult}`, dx + dw - 20, fy + 26, 250, 14, '900', JP, 11);
  ctx.restore();
}

// ==================== 2. 極秘調査書だけ (1080×1350)：クリップボード調査票単体 ====================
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
  ctx.fillText(`✉️ 調査書到着：${data.inquiryCount} / 12球団`, fx + 68, fy + 129);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#1c1917';
  drawFittedText(ctx, `🏆 ${data.playResult}`, fx + fw - 68, fy + 129, 500, 26, '900', JP, 18);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#b91c1c';
  ctx.font = `900 32px ${JP}`;
  ctx.fillText(data.catchphrase || '', fx + 52, fy + 224, 660);

  ctx.fillStyle = '#1c1917';
  drawFittedText(ctx, data.name, fx + 52, fy + 316, 660, 84, '900', JP, 42);

  ctx.fillStyle = '#57534e';
  ctx.font = `800 28px ${JP}`;
  ctx.fillText(`${data.roleLabel}／${data.handedness}　［経歴：${data.careerPath}］`, fx + 54, fy + 368, 680);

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
  ctx.fillText('1年目活躍査定・推定年俸', lx + 10, yy + 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#b91c1c';
  ctx.font = `900 58px ${JP}`;
  ctx.fillText(data.salary, lx + lw - 10, yy + 62);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fef3c7';
  ctx.font = `900 30px ${JP}`;
  ctx.fillText('📋 AIドラフト｜ドラフト候補ガチャ', 56, H - 32);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde047';
  ctx.font = '700 26px Oswald, sans-serif';
  ctx.fillText('dreamteam9.com', W - 56, H - 32);
}

// ==================== 3. 縦長 (1080×1920)：上＝スポーツ紙一面号外 ＋ 中＝極秘調査書 ＋ 下＝1年目成績 ====================
function renderNewspaperPortrait1080x1920(ctx, data) {
  const W = 1080, H = 1920;
  const JP = '"Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';

  const desk = ctx.createLinearGradient(0, 0, W, H);
  desk.addColorStop(0, '#2c1e13');
  desk.addColorStop(1, '#18100a');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 0, W, H);

  const nx = 36, ny = 36, nw = W - 72, nh = 490;
  ctx.fillStyle = '#f6f2e8';
  ctx.fillRect(nx, ny, nw, nh);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#111827';
  ctx.strokeRect(nx, ny, nw, nh);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(nx + 3, ny + 3, nw - 6, 82);
  ctx.fillStyle = '#111827';
  ctx.fillRect(nx + 3, ny + 85, nw - 6, 5);

  pathRoundRect(ctx, nx + 22, ny + 18, 124, 50, 8);
  ctx.fillStyle = '#fde047';
  ctx.fill();
  ctx.fillStyle = '#7f1d1d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawFittedText(ctx, data.gogaiPill || '号外', nx + 84, ny + 44, 112, 28, '900', JP, 18);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `italic 900 42px ${JP}`;
  ctx.fillText('ドラ1タイムズ', nx + 160, ny + 45, 520);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#fef08a';
  ctx.font = `900 22px ${JP}`;
  ctx.fillText(`✉️ 調査書 ${data.inquiryCount}/12球団`, nx + nw - 24, ny + 45);

  ctx.fillStyle = '#1c1917';
  ctx.fillRect(nx + 24, ny + 106, nw - 48, 44);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fde047';
  drawFittedText(ctx, data.newsKicker || data.catchphrase, nx + 38, ny + 130, nw - 76, 22, '900', JP, 15);

  ctx.textBaseline = 'alphabetic';
  const h1 = data.draftHeadlineTop || `${data.playResult}！！`;
  const h2 = `${data.name}（${data.careerPath}）プロへ！`;
  [ [h1, ny + 224, 62], [h2, ny + 298, 52] ].forEach(([txt, hy, initSz]) => {
    let sz = initSz;
    ctx.font = `900 ${sz}px ${JP}`;
    while (ctx.measureText(txt).width > nw - 56 && sz > 28) { sz -= 1; ctx.font = `900 ${sz}px ${JP}`; }
    ctx.lineWidth = 10; ctx.strokeStyle = '#111827'; ctx.strokeText(txt, nx + 28, hy + 2);
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffffff'; ctx.strokeText(txt, nx + 26, hy);
    ctx.fillStyle = '#dc2626'; ctx.fillText(txt, nx + 26, hy);
  });

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(nx + 24, ny + 324, nw - 48, 142);
  ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 2;
  ctx.strokeRect(nx + 24, ny + 324, nw - 48, 142);
  ctx.fillStyle = '#1c1917';
  ctx.font = `700 23px ${JP}`;
  drawWrappedParagraph(ctx, data.newsBody || data.scoutNote, nx + 40, ny + 362, nw - 80, 34, 3);

  // 2) 中段：極秘スカウト調査書
  const dx = 36, dy = 556, dw = W - 72, dh = 740;
  pathRoundRect(ctx, dx, dy, dw, dh, 24);
  ctx.fillStyle = '#faf5e8';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#78553a';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#991b1b';
  ctx.font = `900 22px ${JP}`;
  ctx.fillText(`📋 極秘スカウト調査書｜${data.roleLabel}・${data.handedness}`, dx + 36, dy + 50);
  drawCanvasHanko(ctx, dx + dw - 110, dy + 88, 66, `総合${data.rarity}`, String(data.overallScore), '編成印');

  ctx.fillStyle = '#1c1917';
  drawFittedText(ctx, `${data.name}（${data.catchphrase}）`, dx + 36, dy + 106, dw - 240, 42, '900', JP, 24);

  const ly = dy + 148, lh = dh - 172;
  const rowH = lh / data.parts.length;
  data.parts.forEach((part, idx) => {
    const ry = ly + idx * rowH;
    const isA = part.val >= 80;
    const rk = getLetterRank(part.val);
    pathRoundRect(ctx, dx + 30, ry + 5, dw - 60, rowH - 10, 14);
    ctx.fillStyle = isA ? '#fef2f2' : '#ffffff'; ctx.fill();
    ctx.lineWidth = isA ? 3 : 1.5;
    ctx.strokeStyle = isA ? '#dc2626' : '#d6cbb8'; ctx.stroke();

    const cy = ry + rowH / 2;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#44403c'; ctx.font = `900 28px ${JP}`;
    ctx.fillText(part.catLabel, dx + 54, cy, 150);

    ctx.fillStyle = isA ? '#991b1b' : '#1c1917';
    drawFittedText(ctx, `${part.name}（${part.team}）`, dx + 220, cy, 500, 30, '900', JP, 20);

    ctx.textAlign = 'right';
    ctx.fillStyle = isA ? '#dc2626' : '#1c1917';
    ctx.font = '700 46px Oswald, sans-serif';
    ctx.fillText(part.kmh ? `${part.kmh}km/h` : String(part.val), dx + dw - 54, cy + 2);

    const rbx = dx + dw - (part.kmh ? 240 : 168);
    pathRoundRect(ctx, rbx, cy - 21, 42, 42, 8);
    ctx.fillStyle = rk.hex; ctx.fill();
    ctx.fillStyle = rk.rank === 'D' || rk.rank === 'E' || rk.rank === 'S' ? '#111827' : '#ffffff';
    ctx.textAlign = 'center'; ctx.font = '700 24px Oswald, sans-serif';
    ctx.fillText(rk.rank, rbx + 21, cy + 2);
  });

  // 3) 下段：1年目143試合シーズン成績
  const sx = 36, sy = 1320, sw = W - 72, sh = 510;
  pathRoundRect(ctx, sx, sy, sw, sh, 24);
  ctx.fillStyle = '#fbf7ee'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#c7b99e'; ctx.stroke();

  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#991b1b'; ctx.font = `900 28px ${JP}`;
  ctx.fillText(`📊 プロ${data.seasonYear}年目・143試合フルシーズン成績`, sx + 36, sy + 52);
  ctx.textAlign = 'right'; ctx.fillStyle = '#b91c1c'; ctx.font = `900 34px ${JP}`;
  ctx.fillText(`推定年俸 ${data.salary}`, sx + sw - 36, sy + 52);

  const stList = data.stats.slice(0, 6);
  const cw = (sw - 72 - 24) / 3, ch = 156;
  stList.forEach((st, idx) => {
    const c = idx % 3, r = Math.floor(idx / 3);
    const cx = sx + 36 + c * (cw + 12), cy = sy + 78 + r * (ch + 12);
    pathRoundRect(ctx, cx, cy, cw, ch, 14);
    ctx.fillStyle = st.hi ? '#fef2f2' : '#ffffff'; ctx.fill();
    ctx.lineWidth = st.hi ? 3 : 1.5;
    ctx.strokeStyle = st.hi ? '#dc2626' : '#cbd5e1'; ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = st.hi ? '#b91c1c' : '#57534e';
    ctx.font = `900 22px ${JP}`;
    ctx.fillText(st.label + (st.hi ? ' ⭕' : ''), cx + cw / 2, cy + 44);
    ctx.fillStyle = st.hi ? '#dc2626' : '#111827';
    ctx.font = '700 64px Oswald, sans-serif';
    ctx.fillText(String(st.value), cx + cw / 2, cy + 122);
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#991b1b';
  ctx.font = `900 24px ${JP}`;
  const titleTxt = data.titles && data.titles.length ? `🏆 獲得タイトル：${data.titles.join(' ／ ')}` : `🏆 ${data.playResult}（調査書 ${data.inquiryCount}/12球団）`;
  drawFittedText(ctx, titleTxt, sx + 36, sy + sh - 30, sw - 72, 25, '900', JP, 18);

  ctx.fillStyle = '#fef3c7'; ctx.font = `900 28px ${JP}`;
  ctx.fillText('📰 AIドラフト｜ドラフト候補ガチャ', 48, H - 32);
  ctx.textAlign = 'right'; ctx.fillStyle = '#fde047'; ctx.font = '700 26px Oswald, sans-serif';
  ctx.fillText('dreamteam9.com', W - 48, H - 32);
}
  root.ScoutShareCard = { draw: drawGachaShareCard };
})(window);
