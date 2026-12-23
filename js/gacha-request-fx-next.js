// ★ 確認ページ用：投手のスロー映像の球を、なめらかに見えるようにした版。本番に入れるときは js/gacha-request-fx.js に置き換えて、このファイルを消す
// 能力値ガチャの「監督リクエスト」の演出（パチンコ風）。プチュン → 監督のカットイン（虹・赤）→ ポール際・コースぎわのスロー映像（4倍ルーペ）→ 責任審判の発表。
// 画面（gacha.html）から GachaRequestFX.run(config) を呼ぶ。色と入れ替わる枚数は gacha-core.js の rollRequest で先に決まっている。
// config：{ mode: 'batter'|'pitcher', side: 'left'|'right', color: 'rainbow'|'red', count: 0|1|2, kmh, tapLabel, sound, isSkipped(),
//           upgrades: [{ label, beforeRank, beforeVal, afterName, afterRank, afterVal, diff }] }
// 監督の写真は、カットインは images/gacha/request-manager-*.webp（リクエストを求めるしぐさ）、判定が覆ったときは request-overturn-*.webp（喜ぶしぐさ）から毎回1枚
// （直前と同じものは避ける）。判定通りのときは審判の写真（request-umpire.webp）。音は Web Audio の合成音だけ
(function () {
  'use strict';
  const MANAGER_IMAGES = ['images/gacha/request-manager-1.webp', 'images/gacha/request-manager-2.webp', 'images/gacha/request-manager-3.webp', 'images/gacha/request-manager-4.webp', 'images/gacha/request-manager-5.webp', 'images/gacha/request-manager-6.webp'];
  const OVERTURN_IMAGES = ['images/gacha/request-overturn-1.webp', 'images/gacha/request-overturn-2.webp', 'images/gacha/request-overturn-3.webp'];
  const UMPIRE_IMAGE = 'images/gacha/request-umpire.webp';
  let lastOverturn = -1;
  const MANAGER_QUOTES = ['「今のプレー、映像で確かめてくれ！！」', '「ちょっと待った！リクエストだ！！」', '「絶対に入ってる！検証を要求する！」', '「判定に異議あり！映像を出せ！！」'];
  let lastImg = -1;
    /* =========================================================================
       2. Web Audio API シンセ効果音（外部ファイルゼロ・全メソッド try/catch 保護）
       ========================================================================= */
    const sfx = {
      on: true,
      ctx: null,
      init: function () {
        try {
          if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
          }
          if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
        } catch (e) {}
      },
      puchun: function () {
        if (!this.on) return;
        try {
          this.init();
          const t = this.ctx.currentTime;
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = "sine";
          o.frequency.setValueAtTime(1520, t);
          o.frequency.exponentialRampToValueAtTime(35, t + 0.36);
          g.gain.setValueAtTime(0.42, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
          o.connect(g).connect(this.ctx.destination);
          o.start(t); o.stop(t + 0.4);
        } catch (e) {}
      },
      cutin: function (isRainbow) {
        if (!this.on) return;
        try {
          this.init();
          const t = this.ctx.currentTime;
          // 重低音インパクト
          const bass = this.ctx.createOscillator(), bg = this.ctx.createGain();
          bass.type = "triangle";
          bass.frequency.setValueAtTime(165, t);
          bass.frequency.exponentialRampToValueAtTime(34, t + 0.42);
          bg.gain.setValueAtTime(0.55, t);
          bg.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
          bass.connect(bg).connect(this.ctx.destination);
          bass.start(t); bass.stop(t + 0.46);

          // ★ リクエスト発生：緊急警報アラーム（「ウー！ウー！」）＋ パチンコ「キュイーン！！」融合音
          const sweeps = isRainbow ? [0, 0.24, 0.48] : [0, 0.28];
          sweeps.forEach(function (ofs, idx) {
            [1, 1.018].forEach(function (det) {
              const o = sfx.ctx.createOscillator(), g = sfx.ctx.createGain();
              o.type = "sawtooth";
              const st = t + ofs;
              const topF = (isRainbow ? 3450 : 2850) * det + idx * 180;
              o.frequency.setValueAtTime(520 * det, st);
              o.frequency.exponentialRampToValueAtTime(topF, st + 0.21);
              o.frequency.exponentialRampToValueAtTime(920 * det, st + 0.27);
              g.gain.setValueAtTime(0.16, st);
              g.gain.exponentialRampToValueAtTime(0.001, st + 0.29);
              o.connect(g).connect(sfx.ctx.destination);
              o.start(st); o.stop(st + 0.31);
            });
          });

          // 警報ビーコンの高速ピピピッ（緊急事態感）
          const alarmNotes = isRainbow ? [1760, 2349, 2637, 3520, 4186] : [1480, 987, 1480, 987];
          alarmNotes.forEach(function (freq, idx) {
            const b = sfx.ctx.createOscillator(), g2 = sfx.ctx.createGain();
            b.type = isRainbow ? "sine" : "square";
            const st = t + 0.08 + idx * (isRainbow ? 0.055 : 0.11);
            b.frequency.setValueAtTime(freq, st);
            g2.gain.setValueAtTime(isRainbow ? 0.18 : 0.10, st);
            g2.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
            b.connect(g2).connect(sfx.ctx.destination);
            b.start(st); b.stop(st + 0.16);
          });
        } catch (e) {}
      },
      heartbeat: function () {
        if (!this.on) return;
        try {
          this.init();
          const t = this.ctx.currentTime;
          [0, 0.16].forEach(function (ofs, idx) {
            const o = sfx.ctx.createOscillator(), g = sfx.ctx.createGain();
            o.type = "sine";
            o.frequency.setValueAtTime(idx === 0 ? 78 : 96, t + ofs);
            o.frequency.exponentialRampToValueAtTime(30, t + ofs + 0.13);
            g.gain.setValueAtTime(0.38, t + ofs);
            g.gain.exponentialRampToValueAtTime(0.001, t + ofs + 0.14);
            o.connect(g).connect(sfx.ctx.destination);
            o.start(t + ofs); o.stop(t + ofs + 0.15);
          });
        } catch (e) {}
      },
      tick: function () {
        if (!this.on) return;
        try {
          this.init();
          const t = this.ctx.currentTime;
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = "square";
          o.frequency.setValueAtTime(1380, t);
          o.frequency.exponentialRampToValueAtTime(580, t + 0.02);
          g.gain.setValueAtTime(0.036, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
          o.connect(g).connect(this.ctx.destination);
          o.start(t); o.stop(t + 0.026);
        } catch (e) {}
      },
      clang: function () {
        if (!this.on) return;
        try {
          this.init();
          const t = this.ctx.currentTime;
          [1190, 1785, 2510, 3180].forEach(function (f, i) {
            const o = sfx.ctx.createOscillator(), g = sfx.ctx.createGain();
            o.type = i % 2 === 0 ? "triangle" : "sine";
            o.frequency.setValueAtTime(f, t);
            o.frequency.exponentialRampToValueAtTime(f * 0.96, t + 0.8);
            g.gain.setValueAtTime(0.24 / (i + 1), t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.82);
            o.connect(g).connect(sfx.ctx.destination);
            o.start(t); o.stop(t + 0.84);
          });
        } catch (e) {}
      },
      fanfare: function () {
        if (!this.on) return;
        try {
          this.init();
          const t = this.ctx.currentTime;
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
            const o = sfx.ctx.createOscillator(), g = sfx.ctx.createGain();
            o.type = "sawtooth";
            const st = t + i * 0.07, dur = i === 4 ? 0.62 : 0.32;
            o.frequency.setValueAtTime(f, st);
            g.gain.setValueAtTime(0.15, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + dur);
            o.connect(g).connect(sfx.ctx.destination);
            o.start(st); o.stop(st + dur + 0.02);
          });
        } catch (e) {}
      },
      buzzer: function () {
        if (!this.on) return;
        try {
          this.init();
          const t = this.ctx.currentTime;
          [186, 140].forEach(function (f, i) {
            const o = sfx.ctx.createOscillator(), g = sfx.ctx.createGain();
            o.type = "sawtooth";
            const st = t + i * 0.17;
            o.frequency.setValueAtTime(f, st);
            g.gain.setValueAtTime(0.14, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
            o.connect(g).connect(sfx.ctx.destination);
            o.start(st); o.stop(st + 0.24);
          });
        } catch (e) {}
      }
    };

    /* =========================================================================
       3. ズレ完全ゼロの単位球面3Dステッチボール描画 (`drawBaseball`)
          a=0.72, b=0.28 -> ux = a*cos(t) - b*cos(3t), uy = a*sin(t) + b*sin(3t), uz = 2*sqrt(a*b)*sin(2t)
          すべての t で ux^2 + uy^2 + uz^2 === 1.000000 となる厳密球面曲線
       ========================================================================= */
    const SEAM_SPHERE_120 = (function () {
      const list = [];
      const N = 120;
      const a = 0.72, b = 0.28;
      const c = 2 * Math.sqrt(a * b);
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * Math.PI * 2;
        list.push({
          // 球の表面に乗る縫い目の曲線（a + b = 1 のとき x² + y² + z² = 1）。符号を逆にすると球から外れて縫い目が崩れる
          ux: a * Math.cos(t) + b * Math.cos(3 * t),
          uy: a * Math.sin(t) - b * Math.sin(3 * t),
          uz: c * Math.sin(2 * t)
        });
      }
      return list;
    })();

    function drawBaseball(ctx, bx, by, r, spinAngle) {
      if (r < 1.2) return;
      ctx.save();
      ctx.translate(bx, by);

      // 球体陰影塗りつぶし
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.08, 0, 0, r);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.68, "#f8fafc");
      grad.addColorStop(1, "#cbd5e1");
      ctx.fillStyle = grad;
      ctx.fill();

      // 球体内部 (r * 0.96) に厳密クリッピング
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
      ctx.clip();

      const cy = Math.cos(spinAngle), sy = Math.sin(spinAngle);
      const rxAng = spinAngle * 0.62;
      const cx = Math.cos(rxAng), sx = Math.sin(rxAng);
      const cz = Math.cos(0.34), sz = Math.sin(0.34);

      const len = SEAM_SPHERE_120.length;
      const proj = new Array(len);
      for (let i = 0; i < len; i++) {
        const p = SEAM_SPHERE_120[i];
        const x1 = p.ux * cy + p.uz * sy;
        const z1 = -p.ux * sy + p.uz * cy;
        const y2 = p.uy * cx - z1 * sx;
        const z2 = p.uy * sx + z1 * cx;
        const rx = x1 * cz - y2 * sz;
        const ry = x1 * sz + y2 * cz;
        proj[i] = { rx: rx, ry: ry, rz: z2, sx: rx * r, sy: ry * r };
      }

      // 表側半球 (rz > 0) のみ赤い縫い目を描画（rz <= 0 でパスを切断）
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = Math.max(0.55, r * 0.086);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      let down = false;
      for (let i = 0; i < len; i++) {
        const q = proj[i];
        if (q.rz > 0) {
          if (!down) { ctx.moveTo(q.sx, q.sy); down = true; }
          else { ctx.lineTo(q.sx, q.sy); }
        } else {
          down = false;
        }
      }
      ctx.stroke();

      // 対称V字シェブロンステッチ
      if (r >= 2.8) {
        const mod = len - 1;
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = Math.max(0.45, r * 0.068);
        ctx.beginPath();
        for (let i = 0; i < mod; i += 2) {
          const cur = proj[i];
          if (cur.rz <= 0.08) continue;
          const prv = proj[(i - 1 + mod) % mod];
          const nxt = proj[(i + 1) % mod];
          const dx = nxt.sx - prv.sx;
          const dy = nxt.sy - prv.sy;
          const d = Math.hypot(dx, dy);
          if (d < 0.001) continue;
          const tx = dx / d, ty = dy / d;
          const nx = -ty, ny = tx;
          const depth = 0.3 + 0.7 * cur.rz;
          const wing = r * 0.095 * depth;
          const back = r * 0.042 * depth;
          ctx.moveTo(cur.sx + nx * wing - tx * back, cur.sy + ny * wing - ty * back);
          ctx.lineTo(cur.sx, cur.sy);
          ctx.lineTo(cur.sx - nx * wing - tx * back, cur.sy - ny * wing - ty * back);
        }
        ctx.stroke();
      }

      ctx.restore(); // クリップ解除

      // 外周立体リム陰影
      ctx.strokeStyle = "rgba(15, 23, 42, 0.34)";
      ctx.lineWidth = Math.max(0.5, r * 0.055);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    /* =========================================================================
       4. 100%光学同期の単一シーン描画 `drawWorldScene(ctx, W, H, progress, state)`
          （到達時刻 t = 0.72 まで結果色を伏せるノー・スポイラー設計）
       ========================================================================= */
    function getBatterTrackPoint(t, W, H, poleX, fairDir, outcome) {
      const tHit = 0.72;
      const startY = H - 10, passY = 78, landY = 114;
      let ofs, y, r;

      if (outcome === "direct_2") {
        if (t <= tHit) {
          const u = t / tHit;
          ofs = 68 + (3.8 - 68) * (1 - Math.pow(1 - u, 1.78));
          y = startY - (startY - passY) * u - Math.sin(u * Math.PI) * 26;
          r = 10.4 - 6.5 * u;
        } else {
          const u = (t - tHit) / (1 - tHit);
          ofs = 3.8 + 27 * (1 - Math.pow(1 - u, 1.3));
          y = passY - Math.sin(u * Math.PI) * 7 + (landY - passY + 7) * (u * u);
          r = 3.9 - 0.8 * u;
        }
      } else if (outcome === "edge_1") {
        if (t <= tHit) {
          const u = t / tHit;
          ofs = 69 + (14.4 - 69) * (1 - Math.pow(1 - u, 1.84));
          y = startY - (startY - passY) * u - Math.sin(u * Math.PI) * 26;
          r = 10.4 - 6.5 * u;
        } else {
          const u = (t - tHit) / (1 - tHit);
          ofs = 14.4 - 0.7 * u;
          y = passY + (landY - passY) * (u * u);
          r = 3.9 - 0.8 * u;
        }
      } else {
        if (t <= tHit) {
          const u = t / tHit;
          ofs = 67 + (-10.6 - 67) * (1 - Math.pow(1 - u, 1.72));
          y = startY - (startY - passY) * u - Math.sin(u * Math.PI) * 25;
          r = 10.4 - 6.5 * u;
        } else {
          const u = (t - tHit) / (1 - tHit);
          ofs = -10.6 - 11.5 * u;
          y = passY + (landY - passY + 6) * (u * u);
          r = 3.9 - 0.8 * u;
        }
      }
      return { bx: poleX + fairDir * ofs, by: y, br: Math.max(2.7, r), tHit: tHit };
    }

    function drawWorldScene(ctx, W, H, progress, state) {
      const tHit = 0.72;
      const revealed = progress >= tHit;

      if (state.mode === "batter") {
        const isLeft = state.side !== "right";
        const fairDir = isLeft ? 1 : -1;
        const poleX = isLeft ? Math.round(W * 0.37) : Math.round(W * 0.63);
        const wallY = 186;

        // ナイター夜空＆ゾーン背景
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, "#040814");
        sky.addColorStop(0.65, "#0a1730");
        sky.addColorStop(1, "#071d1e");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = "rgba(16, 185, 129, 0.11)";
        if (isLeft) ctx.fillRect(poleX, 0, W - poleX, wallY);
        else ctx.fillRect(0, 0, poleX, wallY);

        ctx.fillStyle = "rgba(239, 68, 68, 0.09)";
        if (isLeft) ctx.fillRect(0, 0, poleX, wallY);
        else ctx.fillRect(poleX, 0, W - poleX, wallY);

        ctx.fillStyle = "#0b1324";
        ctx.fillRect(0, 96, W, wallY - 84);

        if (!state.inLoupe) {
          ctx.font = "900 11px sans-serif";
          ctx.textAlign = "left";
          ctx.fillStyle = isLeft ? "#f87171" : "#34d399";
          ctx.fillText(isLeft ? "◀ FOUL ZONE" : "◀ FAIR ZONE (HR)", 12, 22);
          ctx.textAlign = "right";
          ctx.fillStyle = isLeft ? "#34d399" : "#f87171";
          ctx.fillText(isLeft ? "FAIR ZONE (HR) ▶" : "FOUL ZONE ▶", W - 12, 22);
          ctx.textAlign = "left";
        }

        // 外野グラウンド・湾曲100mラバーフェンス・白いファウルライン
        ctx.fillStyle = "#432315";
        ctx.fillRect(0, wallY + 14, W, H - wallY);
        const lineStartX = isLeft ? poleX - 32 : poleX + 32;
        ctx.fillStyle = "#0d6843";
        ctx.beginPath();
        ctx.moveTo(lineStartX, H);
        ctx.lineTo(poleX, wallY + 14);
        ctx.lineTo(isLeft ? W : 0, wallY + 6);
        ctx.lineTo(isLeft ? W : 0, H);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "#172554";
        ctx.beginPath();
        ctx.moveTo(poleX, wallY - 16);
        if (isLeft) {
          ctx.quadraticCurveTo(poleX + 155, wallY - 28, W, wallY - 34);
          ctx.lineTo(W, wallY + 10);
          ctx.lineTo(poleX, wallY + 16);
        } else {
          ctx.quadraticCurveTo(poleX - 155, wallY - 28, 0, wallY - 34);
          ctx.lineTo(0, wallY + 10);
          ctx.lineTo(poleX, wallY + 16);
        }
        ctx.closePath();
        ctx.fill();

        if (!state.inLoupe) {
          ctx.fillStyle = "rgba(255,255,255,0.85)";
          ctx.font = "800 16px sans-serif";
          ctx.fillText("100m", isLeft ? poleX + 24 : poleX - 68, wallY + 4);
        }

        ctx.strokeStyle = "#facc15";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(poleX, wallY - 16);
        if (isLeft) ctx.quadraticCurveTo(poleX + 155, wallY - 28, W, wallY - 34);
        else ctx.quadraticCurveTo(poleX - 155, wallY - 28, 0, wallY - 34);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(lineStartX, H);
        ctx.lineTo(poleX, wallY + 16);
        ctx.stroke();

        // 黄色いファウルポール＋フェア側金網フィン
        const shakeX = (state.outcome === "direct_2" && revealed && progress < tHit + 0.24)
          ? Math.sin((progress - tHit) * 195) * 2.4 * (1 - (progress - tHit) / 0.24)
          : 0;
        ctx.save();
        ctx.translate(shakeX, 0);
        const finW = 6.5;
        const finX = fairDir > 0 ? poleX + 2.5 : poleX - 2.5 - finW;
        ctx.fillStyle = "rgba(250, 204, 21, 0.24)";
        ctx.fillRect(finX, 18, finW, wallY - 34);
        ctx.strokeStyle = "rgba(253, 224, 71, 0.8)";
        ctx.lineWidth = 0.85;
        ctx.strokeRect(finX, 18, finW, wallY - 34);
        ctx.beginPath();
        for (let y = 22; y < wallY - 18; y += 7) {
          ctx.moveTo(finX, y);
          ctx.lineTo(finX + finW, y + 4);
        }
        ctx.stroke();

        const pGrad = ctx.createLinearGradient(poleX - 3, 0, poleX + 3, 0);
        pGrad.addColorStop(0, "#ca8a04");
        pGrad.addColorStop(0.45, "#fef08a");
        pGrad.addColorStop(1, "#a16207");
        ctx.fillStyle = pGrad;
        ctx.fillRect(poleX - 3, 12, 6, wallY - 26);
        ctx.restore();

        // 打球軌跡（t < 0.72 はネタバレ防止のニュートラル水色）
        ctx.save();
        ctx.strokeStyle = !revealed
          ? "#bae6fd"
          : (state.outcome === "direct_2" ? "#fde047" : (state.outcome === "edge_1" ? "#34d399" : "#94a3b8"));
        ctx.lineWidth = state.inLoupe ? 1.0 : 2.2;
        ctx.setLineDash(state.inLoupe ? [2, 1.5] : [5, 4]);
        ctx.beginPath();
        const steps = 46;
        const maxStep = Math.max(1, Math.floor(steps * progress));
        for (let i = 0; i <= maxStep; i++) {
          const pt = getBatterTrackPoint((i / steps) * progress, W, H, poleX, fairDir, state.outcome);
          if (i === 0) ctx.moveTo(pt.bx, pt.by);
          else ctx.lineTo(pt.bx, pt.by);
        }
        ctx.stroke();
        ctx.restore();

        // ポール到達瞬間 (t >= 0.72) エフェクト
        const imp = getBatterTrackPoint(tHit, W, H, poleX, fairDir, state.outcome);
        if (revealed) {
          const ap = Math.min(1, (progress - tHit) / 0.28);
          ctx.save();
          if (state.outcome === "direct_2") {
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = state.inLoupe ? 1.2 : 2.4;
            ctx.beginPath();
            ctx.arc(imp.bx, imp.by, 4 + ap * 20, 0, Math.PI * 2);
            ctx.stroke();
            for (let k = 0; k < 12; k++) {
              const a = (k / 12) * Math.PI * 2 + 0.2;
              ctx.strokeStyle = k % 2 === 0 ? "#ffffff" : "#fb923c";
              ctx.lineWidth = state.inLoupe ? 0.9 : 1.7;
              ctx.beginPath();
              ctx.moveTo(imp.bx + Math.cos(a) * (3 + ap * 6), imp.by + Math.sin(a) * (3 + ap * 6));
              ctx.lineTo(imp.bx + Math.cos(a) * (8 + ap * 18), imp.by + Math.sin(a) * (8 + ap * 18));
              ctx.stroke();
            }
          } else if (state.outcome === "edge_1") {
            const finEdge = poleX + fairDir * 9.0;
            const ballEdge = imp.bx - fairDir * imp.br;
            ctx.strokeStyle = "#34d399";
            ctx.lineWidth = state.inLoupe ? 0.85 : 1.6;
            ctx.beginPath();
            ctx.arc(imp.bx, imp.by, imp.br, 0, Math.PI * 2);
            ctx.moveTo(finEdge, imp.by - 6); ctx.lineTo(finEdge, imp.by + 6);
            ctx.moveTo(ballEdge, imp.by - 6); ctx.lineTo(ballEdge, imp.by + 6);
            ctx.moveTo(finEdge, imp.by); ctx.lineTo(ballEdge, imp.by);
            ctx.stroke();
          } else {
            ctx.strokeStyle = "#94a3b8";
            ctx.lineWidth = state.inLoupe ? 0.85 : 1.5;
            ctx.beginPath();
            ctx.arc(imp.bx, imp.by, imp.br, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        const cur = getBatterTrackPoint(progress, W, H, poleX, fairDir, state.outcome);
        drawBaseball(ctx, cur.bx, cur.by, cur.br, progress * 22);
        return { bx: cur.bx, by: cur.by, revealed: revealed };
      }

      // ==================== 投手モード：捕手視点 3×3ストライクゾーン検証 ====================
      const isLeftBat = state.side === "right";
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#050b18");
      bg.addColorStop(0.65, "#0a1d2e");
      bg.addColorStop(1, "#3b2314");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // ホームベース
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(145, 218); ctx.lineTo(245, 218); ctx.lineTo(257, 230); ctx.lineTo(195, 242); ctx.lineTo(133, 230);
      ctx.closePath();
      ctx.fill();

      // 打者シルエット
      const boxX = isLeftBat ? 280 : 32;
      ctx.strokeStyle = "rgba(255,255,255,0.4)";
      ctx.lineWidth = 2.2;
      ctx.strokeRect(boxX, 204, 66, 36);
      ctx.fillStyle = "rgba(15,23,42,0.92)";
      ctx.fillRect(boxX + 14, 54, 16, 160);
      ctx.fillRect(boxX + 36, 60, 16, 154);

      // ストライクゾーン3x3枠
      const zx = 141, zy = 44, zw = 108, zh = 142;
      ctx.fillStyle = "rgba(56, 189, 248, 0.08)";
      ctx.fillRect(zx, zy, zw, zh);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
      ctx.lineWidth = 0.9;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(zx + (zw / 3) * i, zy); ctx.lineTo(zx + (zw / 3) * i, zy + zh);
        ctx.moveTo(zx, zy + (zh / 3) * i); ctx.lineTo(zx + zw, zy + (zh / 3) * i);
        ctx.stroke();
      }
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.4;
      ctx.strokeRect(zx, zy, zw, zh);

      const outDir = isLeftBat ? -1 : 1;
      const cornerX = isLeftBat ? zx : zx + zw;
      const cornerY = zy + zh;
      ctx.strokeStyle = "rgba(250, 204, 21, 0.8)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cornerX - 10, cornerY); ctx.lineTo(cornerX + 10, cornerY);
      ctx.moveTo(cornerX, cornerY - 10); ctx.lineTo(cornerX, cornerY + 10);
      ctx.stroke();

      const startX = 195, startY = 94, endR = 9.2;
      const endX = state.outcome === "direct_2"
        ? cornerX
        : (state.outcome === "edge_1" ? cornerX + outDir * (endR - 1.5) : cornerX + outDir * (endR + 6.6));
      const endY = state.outcome === "direct_2"
        ? cornerY
        : (state.outcome === "edge_1" ? cornerY - 2.5 : cornerY + 5.2);

      // ★ 球は、コースに近づくほどゆっくりにする（最後の溜め）。前は同じ速さのまま、急に止まっていた
      const cu = Math.min(1, progress / tHit), cp = 1 - Math.pow(1 - cu, 1.35);
      const bx = startX + (endX - startX) * cp;
      const by = startY + (endY - startY) * (cp * cp);
      const br = 3.6 + (endR - 3.6) * cp;

      // 投球軌跡（到達前は共通のニュートラル水色）
      ctx.strokeStyle = !revealed
        ? "rgba(186, 230, 253, 0.76)"
        : (state.outcome === "direct_2" ? "rgba(250, 204, 21, 0.92)" : (state.outcome === "edge_1" ? "rgba(52, 211, 153, 0.88)" : "rgba(148, 163, 184, 0.8)"));
      ctx.lineWidth = br * 1.12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // ★ 回転：前は 25（1コマで縫い目が隣の縫い目より先まで進み、大きく映した球がかくかくして見えた）。スロー映像らしくゆっくり回し、止まるときは回転も止める
      drawBaseball(ctx, bx, by, br, 0.9 + 4.4 * (1 - Math.pow(1 - progress, 1.8)));

      if (revealed) {
        const ap = Math.min(1, (progress - tHit) / 0.28);
        ctx.save();
        if (state.outcome === "direct_2") {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = state.inLoupe ? 1.1 : 2.2;
          ctx.beginPath();
          ctx.arc(endX, endY, endR + 2 + ap * 14, 0, Math.PI * 2);
          ctx.stroke();
        } else if (state.outcome === "edge_1") {
          ctx.fillStyle = "#22c55e";
          ctx.beginPath();
          ctx.arc(cornerX, endY, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = state.inLoupe ? 0.9 : 1.6;
          ctx.beginPath();
          ctx.moveTo(cornerX, endY);
          ctx.lineTo(endX - outDir * endR, endY);
          ctx.stroke();
        }
        ctx.restore();
      }

      return { bx: bx, by: by, revealed: revealed };
    }

    function renderMonitorWithOpticalLoupe(ctx, W, H, progress, cfg) {
      // 1) 1倍のメイン画面を描画しボール中心座標 {bx, by} を取得
      const world = drawWorldScene(ctx, W, H, progress, {
        mode: cfg.mode, side: cfg.side, outcome: cfg.outcome, inLoupe: false
      });

      // 2) 円形クリップ＋ctx.scale(4, 4) でまったく同じ drawWorldScene を再投影！
      const ZOOM = 4.0;
      const isBatter = cfg.mode === "batter";
      const lr = isBatter ? 76 : 72;
      const lx = isBatter ? (cfg.side !== "right" ? W - 100 : 100) : (W - 108);
      const ly = isBatter ? 116 : 102;

      ctx.save();
      const half = lr / ZOOM;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.3;
      ctx.strokeRect(world.bx - half, world.by - half, half * 2, half * 2);

      const dir = lx >= world.bx ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(world.bx + dir * half, world.by);
      ctx.lineTo(lx - dir * lr * 0.85, ly);
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(lx, ly);
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-world.bx, -world.by);
      drawWorldScene(ctx, W, H, progress, {
        mode: cfg.mode, side: cfg.side, outcome: cfg.outcome, inLoupe: true
      });
      ctx.restore();

      // 到達後 (progress >= 0.72) のみ計測バッジを表示
      if (world.revealed) {
        let bg = "rgba(6, 78, 59, 0.95)", fg = "#6ee7b7";
        let txt = isBatter ? "FAIR +3.8cm 内側通過HR!" : "STRIKE +3.2mm 白線かすめ!";
        if (cfg.outcome === "direct_2") {
          bg = "rgba(180, 83, 9, 0.96)"; fg = "#fef08a";
          txt = isBatter ? "🎯 ポール直撃！！ HR!!" : ("🎯 " + cfg.kmh + "km/h コーナー真芯直撃!!");
        } else if (cfg.outcome === "miss_0") {
          bg = "rgba(51, 65, 85, 0.95)"; fg = "#cbd5e1";
          txt = isBatter ? "-4.2cm FOUL (外側)" : "-1.8cm BALL (外れ)";
        }
        ctx.fillStyle = bg;
        ctx.fillRect(lx - 78, ly - lr + 10, 156, 20);
        ctx.strokeStyle = fg;
        ctx.strokeRect(lx - 78, ly - lr + 10, 156, 20);
        ctx.fillStyle = fg;
        ctx.font = "900 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(txt, lx, ly - lr + 23.5);
        ctx.textAlign = "left";
      }

      ctx.strokeStyle = world.revealed
        ? (cfg.outcome === "miss_0" ? "#94a3b8" : (cfg.outcome === "direct_2" ? "#fde047" : "#34d399"))
        : "#38bdf8";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(lx - 42, ly + lr - 9, 84, 17);
      ctx.fillStyle = "#fde047";
      ctx.font = "700 10.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("ZOOM ×4.0", lx, ly + lr + 3);
      ctx.textAlign = "left";

      // 投手レーザー球速表示
      if (!isBatter) {
        const kmh = Math.round(cfg.kmh - 10 + 10 * Math.min(1, progress / 0.72));
        ctx.fillStyle = "#090d16";
        ctx.fillRect(lx - 62, ly + lr + 11, 124, 24);
        ctx.strokeStyle = "#facc15";
        ctx.strokeRect(lx - 62, ly + lr + 11, 124, 24);
        ctx.fillStyle = "#fde047";
        ctx.font = "800 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("LASER: " + kmh + " km/h", lx, ly + lr + 27);
        ctx.textAlign = "left";
      }

      ctx.restore();
    }

    /* =========================================================================
       4つの段階の進め方
       ========================================================================= */
    const waitMs = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    // 日本語の文は「！」「、」「」」の後でだけ改行する（word-break: keep-all と組み合わせる）
    const wrapJa = function (t) { return esc(t).replace(/([！、」]+)/g, '$1<wbr>'); };
    let verdictResolver = null;
    let skipped = false;

    function flashScreen(colorHex) {
      const fl = document.getElementById('reqFlashOverlay');
      if (!fl) return;
      fl.style.background = colorHex;
      fl.style.opacity = '0.85';
      setTimeout(function () { fl.style.opacity = '0'; }, 85);
    }
    function closeAllOverlays() {
      ['cutinOverlay', 'puchunStage', 'reqReplayOverlay', 'verdictPanel'].forEach(function (id) {
        const el = document.getElementById(id);
        el.classList.remove('ov-active');
        el.classList.add('ov-hidden');
      });
    }
    function isSkip(config) { return skipped || (config.isSkipped && config.isSkipped()); }

    async function runRequestSequence(config) {
      skipped = false;
      sfx.on = config.sound !== false;
      sfx.init();
      const isRainbow = config.color === 'rainbow';
      const isBatter = config.mode === 'batter';
      const outcome = config.count >= 2 ? 'direct_2' : (config.count === 1 ? 'edge_1' : 'miss_0');
      const poleLabel = config.side === 'right' ? 'ライトポール際' : 'レフトポール際';
      const kmh = config.kmh;

      const cutinOv = document.getElementById('cutinOverlay');
      const puchunStg = document.getElementById('puchunStage');
      const cutinCard = document.getElementById('cutinCardWrap');
      const replayOv = document.getElementById('reqReplayOverlay');
      const monPanel = document.getElementById('monitorPanel');
      const verdPanel = document.getElementById('verdictPanel');

      // 1. プチュン（0.45秒）
      cutinCard.style.display = 'none';
      cutinOv.classList.remove('ov-hidden'); cutinOv.classList.add('ov-active');
      puchunStg.classList.remove('ov-hidden'); puchunStg.classList.add('ov-active');
      const pLine = document.getElementById('puchunLine');
      pLine.classList.remove('puchun-line'); void pLine.offsetWidth; pLine.classList.add('puchun-line');
      sfx.puchun();
      await waitMs(450);
      puchunStg.classList.remove('ov-active'); puchunStg.classList.add('ov-hidden');
      if (isSkip(config)) { closeAllOverlays(); return 'close'; }

      // 2. 監督のカットイン（1.4秒）。写真は毎回1枚を選ぶ
      document.getElementById('hazTop').className = 'hazard-strip ' + (isRainbow ? 'hazard-gold' : 'hazard-red');
      document.getElementById('hazBot').className = 'hazard-strip ' + (isRainbow ? 'hazard-gold' : 'hazard-red');
      const outerBdr = document.getElementById('cutinOuterBorder');
      const bigText = document.getElementById('cutinBigText');
      outerBdr.className = 'cutin-pop ' + (isRainbow ? 'border-rainbow' : 'border-crimson');
      if (isRainbow) {
        document.getElementById('cutinTierBadge').textContent = '🌈 激熱レインボーカットイン！！';
        document.getElementById('cutinProbBadge').textContent = '入れ替え確定！（2枚 80%）';
        bigText.className = 'slam-stamp txt-rainbow'; bigText.style.color = '';
      } else {
        document.getElementById('cutinTierBadge').textContent = '🔥 監督リクエスト発動！！';
        document.getElementById('cutinProbBadge').textContent = '期待度 70%（2枚 20%・1枚 50%）';
        bigText.className = 'slam-stamp'; bigText.style.color = '#fde047';
      }
      document.getElementById('cutinPoseNameChip').textContent = config.tapLabel || '';
      document.getElementById('cutinQuoteSub').innerHTML = wrapJa(MANAGER_QUOTES[Math.floor(Math.random() * MANAGER_QUOTES.length)]);
      let k = Math.floor(Math.random() * MANAGER_IMAGES.length);
      if (MANAGER_IMAGES.length > 1 && k === lastImg) k = (k + 1) % MANAGER_IMAGES.length;
      lastImg = k;
      const rimCol = isRainbow ? '#fde047' : '#fb7185', neonCol = isRainbow ? '#fef08a' : '#fde047';
      document.getElementById('cutinVisualStage').innerHTML =
        '<div style="position:relative; width:100%; height:100%; display:flex; align-items:center; justify-content:center;">' +
          '<img src="' + MANAGER_IMAGES[k] + '" alt="" style="max-height:100%; width:auto; max-width:100%; border-radius:12px; object-fit:contain; filter:drop-shadow(0 0 12px ' + rimCol + ');" />' +
          '<svg viewBox="0 0 360 226" preserveAspectRatio="none" style="position:absolute; inset:0; width:100%; height:100%; pointer-events:none;">' +
            '<rect x="14" y="10" width="332" height="206" rx="10" fill="none" stroke="' + neonCol + '" stroke-width="2.5" stroke-dasharray="14 7" class="neon-draw"/>' +
          '</svg>' +
        '</div>';
      cutinCard.style.display = 'flex';
      flashScreen(isRainbow ? '#fef08a' : '#f87171');
      sfx.cutin(isRainbow);
      await waitMs(1400);
      cutinOv.classList.remove('ov-active'); cutinOv.classList.add('ov-hidden');
      if (isSkip(config)) { closeAllOverlays(); return 'close'; }

      // 3. スロー映像（2.65秒）。0.72 までは当たり外れを見せない
      verdPanel.classList.remove('ov-active'); verdPanel.classList.add('ov-hidden');
      monPanel.style.display = 'block';
      replayOv.classList.remove('ov-hidden'); replayOv.classList.add('ov-active');
      document.getElementById('monTitleText').textContent = isBatter ? '🎥 ' + poleLabel + ' スロー検証カメラ' : '🎥 捕手視点 外角低めレーザー検証';
      const cap = document.getElementById('monCaption');
      cap.textContent = isBatter ? '🔍 切れるか！？残るか！？ポール直撃か！？' : '🔍 外角低めいっぱい…白線にかかるか！？';
      cap.style.color = '#fef08a';
      // 途中で文が替わっても行の数が変わらないように、いちばん長い文の高さを先に取っておく（変わると、画面全体が上下に動く）
      const CAPS = isBatter ? { direct_2: '🎯 カァーーーン！！ポール直撃ホームラン！！', edge_1: '⚾ 残った！ポール内側 +3.8cm ホームラン！', miss_0: '💦 ポール外側 -4.2cm ファウル…' }
        : { direct_2: '🎯 ' + kmh + 'km/h コーナーど真ん中に直撃！！', edge_1: '⚾ かかった！白線 +3.2mm ストライク！', miss_0: '💦 外角へ -1.8cm ボール…' };
      { const first = cap.textContent; cap.style.minHeight = ''; let h = cap.offsetHeight; cap.textContent = CAPS[outcome]; h = Math.max(h, cap.offsetHeight); cap.textContent = first; cap.style.minHeight = h + 'px'; }
      const canvas = document.getElementById('reqReplayCanvas');
      const LW = 560, LH = 260;
      // 描く細かさは、画面に出ている幅に合わせる（スマホの幅で 1120px のまま描くと、遅い端末で半分のコマに落ちた）。それでも遅ければ、途中でもう一段下げる
      let dpr = Math.min(2, Math.min(window.devicePixelRatio || 1, 2.4) * (canvas.clientWidth || LW) / LW), prevAt = 0, seen = 0, late = 0;
      const fit = function () { const w = Math.round(LW * dpr); if (canvas.width !== w) { canvas.width = w; canvas.height = Math.round(LH * dpr); } };
      fit();
      const ctx = canvas.getContext('2d');
      sfx.heartbeat();
      const hb2 = setTimeout(function () { if (!isSkip(config)) sfx.heartbeat(); }, 920);
      const dur = 2650, t0 = performance.now();
      let lastTick = 0, lastFrame = 0, hitTriggered = false;
      await new Promise(function (resolve) {
        function animFrame(now) {
          if (isSkip(config)) { resolve(); return; }
          const p = Math.min(1, (now - t0) / dur);
          if (prevAt && seen < 14 && ++seen > 3 && now - prevAt > 24 && ++late === 5) { dpr *= 0.62; fit(); }
          prevAt = now;
          document.getElementById('monProgress').style.width = (p * 100).toFixed(1) + '%';
          const fr = Math.max(1, Math.floor(p * 120)); if (fr !== lastFrame) { lastFrame = fr; document.getElementById('monFrameCounter').textContent = 'FRAME ' + String(fr).padStart(3, '0') + ' / 120'; }
          if (now - lastTick > 120) { lastTick = now; sfx.tick(); }
          if (!hitTriggered && p >= 0.72) {
            hitTriggered = true;
            if (outcome === 'direct_2') {
              sfx.clang(); flashScreen('#fef08a');
              cap.textContent = CAPS[outcome];
              cap.style.color = '#fde047';
            } else if (outcome === 'edge_1') {
              cap.textContent = CAPS[outcome];
              cap.style.color = '#34d399';
            } else {
              cap.textContent = CAPS[outcome];
              cap.style.color = '#cbd5e1';
            }
          }
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderMonitorWithOpticalLoupe(ctx, LW, LH, p, { mode: config.mode, side: config.side, outcome: outcome, kmh: kmh });
          ctx.restore();
          if (p < 1) requestAnimationFrame(animFrame); else resolve();
        }
        requestAnimationFrame(animFrame);
      });
      clearTimeout(hb2);
      await waitMs(160);
      if (isSkip(config)) { closeAllOverlays(); return 'close'; }

      // 4. 責任審判の発表
      monPanel.style.display = 'none';
      verdPanel.classList.remove('ov-hidden'); verdPanel.classList.add('ov-active');
      const vFrame = document.getElementById('verdictFrame');
      const vTitle = document.getElementById('verdictMainTitle');
      const vNote = document.getElementById('verdictSubNote');
      const vList = document.getElementById('verdictUpgradeList');
      const vImg = document.getElementById('verdictImage');
      if (config.count > 0) {
        let o = Math.floor(Math.random() * OVERTURN_IMAGES.length);
        if (OVERTURN_IMAGES.length > 1 && o === lastOverturn) o = (o + 1) % OVERTURN_IMAGES.length;
        lastOverturn = o;
        vImg.src = OVERTURN_IMAGES[o];
        document.getElementById('verdictRays').style.display = 'flex';
        vFrame.className = config.count >= 2 ? 'border-rainbow' : 'border-crimson';
        vFrame.style.background = '';
        document.getElementById('verdictEnBadge').textContent = config.count >= 2 ? 'OVERTURNED // 2 SLOTS UP!!' : 'OVERTURNED // 1 SLOT UP!';
        vTitle.innerHTML = wrapJa(config.count >= 2 ? '判定覆る！！2枚同時に入れ替え！！' : '判定覆る！！能力アップ！');
        vTitle.className = config.count >= 2 ? 'slam-stamp txt-rainbow' : 'slam-stamp';
        vTitle.style.color = '#fde047';
        vNote.innerHTML = wrapJa(isBatter
          ? (config.count >= 2 ? 'ポール直撃でホームラン！低い2つの能力が、その項目の上位10人の誰かに入れ替わった！' : 'ポールの内側でホームラン！いちばん低い能力が、その項目の上位10人の誰かに入れ替わった！')
          : (config.count >= 2 ? kmh + 'km/h がコーナーに直撃してストライク！低い2つの能力が、その項目の上位10人の誰かに入れ替わった！' : '白線にかかってストライク！いちばん低い能力が、その項目の上位10人の誰かに入れ替わった！'));
        vList.innerHTML = config.upgrades.map(function (u) {
          return '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px 12px; border-radius:12px; background:rgba(250,204,21,0.16); border:1px solid #fde047;">' +
              '<div style="min-width:0;">' +
                '<div style="display:flex; align-items:center; gap:6px;">' +
                  '<span style="padding:2px 8px; border-radius:5px; background:#facc15; color:#090d16; font-weight:900; font-size:12px;">' + esc(u.label) + '</span>' +
                  '<span style="font-size:12px; color:#94a3b8; text-decoration:line-through;">' + esc(u.beforeRank) + ' ' + esc(u.beforeVal) + '</span>' +
                '</div>' +
                '<div style="font-size:14px; font-weight:900; color:#fff; margin-top:3px; word-break:keep-all;">⚡ ' + esc(u.afterName) + '</div>' +
              '</div>' +
              '<div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">' +
                '<span class="font-num" style="font-size:20px; font-weight:900; color:#fde047; white-space:nowrap;">' + esc(u.afterRank) + ' ' + esc(u.afterVal) + '</span>' +
                '<span class="font-num" style="padding:1px 6px; border-radius:5px; background:#34d399; color:#04121b; font-size:11px; font-weight:800; white-space:nowrap;">+' + esc(u.diff) + '</span>' +
              '</div>' +
            '</div>';
        }).join('');
        flashScreen('#ffffff');
        sfx.fanfare();
      } else {
        vImg.src = UMPIRE_IMAGE;
        document.getElementById('verdictRays').style.display = 'none';
        vFrame.className = '';
        vFrame.style.background = '#334155';
        document.getElementById('verdictEnBadge').textContent = 'CALL STANDS // NO CHANGE';
        vTitle.innerHTML = wrapJa('判定通り…（入れ替えなし）');
        vTitle.className = 'slam-stamp';
        vTitle.style.color = '#cbd5e1';
        vNote.innerHTML = wrapJa(isBatter ? 'ポールの外側を通ってファウル。能力はそのままです。' : 'わずかに外れてボール。能力はそのままです。');
        vList.innerHTML = '';
        sfx.buzzer();
      }
      const action = await new Promise(function (res) { verdictResolver = res; });
      verdictResolver = null;
      if (action === 'again' && !isSkip(config)) return runRequestSequence(config);
      closeAllOverlays();
      return 'close';
    }

    function bind() {
      document.getElementById('reqReplayAgainBtn').addEventListener('click', function () { if (verdictResolver) verdictResolver('again'); });
      document.getElementById('reqNextBtn').addEventListener('click', function () { if (verdictResolver) verdictResolver('close'); });
      document.querySelectorAll('.req-skip-btn').forEach(function (b) {
        b.addEventListener('click', function () { skipped = true; if (verdictResolver) verdictResolver('close'); });
      });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
    // 演出の間は html に req-fx-open を付け、後ろの画面の動きを止める（gacha.html の CSS）。どの終わり方でも必ず外す
    async function run(config) {
      const root = document.documentElement;
      root.classList.add('req-fx-open');
      try { return await runRequestSequence(config); } finally { root.classList.remove('req-fx-open'); }
    }
    window.GachaRequestFX = { run: run, images: MANAGER_IMAGES.concat(OVERTURN_IMAGES, [UMPIRE_IMAGE]) };
})();
