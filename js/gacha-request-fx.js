// 能力値ガチャの「監督リクエスト」の演出（パチンコ風のカットイン → ポール際・コースぎわのスロー映像（4倍ルーペ）→ 責任審判の発表）。
// 画面（gacha-preview.html）から GachaRequestFX.run(config) を呼ぶ。外の画像・音は使わない（SVG・Canvas・Web Audio の合成音だけ）。
// config：{ mode: 'batter'|'pitcher', tier: 'red'|'gold', poleSide: 'left'|'right', kmh, tapLabel, upgrades: [{ label, beforeRank, beforeVal, afterName, afterRank, afterVal, diff }], isSkipped(), sound }
// 返り値：'close'（結果へ進む・飛ばした）
(function () {
  'use strict';
    class ManagerRequestSFX {
      constructor() {
        this.enabled = true;
        this.ctx = null;
      }

      init() {
        try {
          if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
          }
          if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(function () {});
          }
        } catch (e) {}
      }

      // Stage 1-A: プチュン電源落ち音＋審判ホイッスル
      playPuchunAndWhistle() {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;

          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(1750, now);
          o.frequency.exponentialRampToValueAtTime(36, now + 0.25);
          g.gain.setValueAtTime(0.42, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
          o.connect(g).connect(this.ctx.destination);
          o.start(now);
          o.stop(now + 0.29);

          const offsets = [0.28, 0.42];
          for (let i = 0; i < offsets.length; i++) {
            const ofs = offsets[i];
            const dur = i === 0 ? 0.09 : 0.17;
            const w = this.ctx.createOscillator();
            const wg = this.ctx.createGain();
            w.type = 'sine';
            w.frequency.setValueAtTime(2820, now + ofs);
            w.frequency.linearRampToValueAtTime(2960, now + ofs + dur);
            wg.gain.setValueAtTime(0.16, now + ofs);
            wg.gain.exponentialRampToValueAtTime(0.001, now + ofs + dur);
            w.connect(wg).connect(this.ctx.destination);
            w.start(now + ofs);
            w.stop(now + ofs + dur + 0.02);
          }
        } catch (e) {}
      }

      // Stage 1-B: パチンコ風「キュイーン！！」激熱チャイム
      playPachinkoCutin(tier) {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const isGold = tier === 'gold';

          const sub = this.ctx.createOscillator();
          const sg = this.ctx.createGain();
          sub.type = 'triangle';
          sub.frequency.setValueAtTime(140, now);
          sub.frequency.exponentialRampToValueAtTime(32, now + 0.35);
          sg.gain.setValueAtTime(0.6, now);
          sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
          sub.connect(sg).connect(this.ctx.destination);
          sub.start(now);
          sub.stop(now + 0.4);

          const detunes = [1, 1.014];
          for (let i = 0; i < detunes.length; i++) {
            const det = detunes[i];
            const ky = this.ctx.createOscillator();
            const kg = this.ctx.createGain();
            ky.type = 'sawtooth';
            ky.frequency.setValueAtTime(540 * det, now + 0.03);
            ky.frequency.exponentialRampToValueAtTime((isGold ? 3150 : 2150) * det, now + 0.36);
            ky.frequency.setValueAtTime((isGold ? 3150 : 2150) * det, now + 0.52);
            kg.gain.setValueAtTime(isGold ? 0.19 : 0.14, now + 0.03);
            kg.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
            ky.connect(kg).connect(this.ctx.destination);
            ky.start(now + 0.03);
            ky.stop(now + 0.62);
          }

          if (isGold) {
            const chimeFreqs = [1567.98, 2093.0, 2637.02, 3135.96];
            for (let i = 0; i < chimeFreqs.length; i++) {
              const bell = this.ctx.createOscillator();
              const bg = this.ctx.createGain();
              bell.type = 'sine';
              const t = now + 0.14 + i * 0.055;
              bell.frequency.setValueAtTime(chimeFreqs[i], t);
              bg.gain.setValueAtTime(0.17, t);
              bg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
              bell.connect(bg).connect(this.ctx.destination);
              bell.start(t);
              bell.stop(t + 0.27);
            }
          }
        } catch (e) {}
      }

      // Stage 2: ファウルポール直撃金属音「カァーーーン！！」
      playPoleClang() {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;

          const partials = [
            { f: 685,  vol: 0.34, dur: 0.95, type: 'triangle' },
            { f: 1148, vol: 0.28, dur: 0.85, type: 'sine' },
            { f: 1895, vol: 0.22, dur: 0.65, type: 'sine' },
            { f: 2740, vol: 0.15, dur: 0.45, type: 'triangle' }
          ];
          for (let i = 0; i < partials.length; i++) {
            const p = partials[i];
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = p.type;
            osc.frequency.setValueAtTime(p.f, now);
            osc.frequency.exponentialRampToValueAtTime(p.f * 0.985, now + p.dur);
            g.gain.setValueAtTime(p.vol, now);
            g.gain.exponentialRampToValueAtTime(0.0008, now + p.dur);
            osc.connect(g).connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + p.dur + 0.02);
          }

          const len = Math.floor(this.ctx.sampleRate * 0.07);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
          }
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(1600, now);
          const ng = this.ctx.createGain();
          ng.gain.setValueAtTime(0.36, now);
          ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
          src.connect(hp).connect(ng).connect(this.ctx.destination);
          src.start(now);
        } catch (e) {}
      }

      // Stage 2: 心拍音＆スローシャッター音
      playHeartbeat() {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const beats = [0, 0.16];
          for (let idx = 0; idx < beats.length; idx++) {
            const ofs = beats[idx];
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'sine';
            o.frequency.setValueAtTime(idx === 0 ? 78 : 94, now + ofs);
            o.frequency.exponentialRampToValueAtTime(30, now + ofs + 0.13);
            g.gain.setValueAtTime(idx === 0 ? 0.42 : 0.3, now + ofs);
            g.gain.exponentialRampToValueAtTime(0.001, now + ofs + 0.14);
            o.connect(g).connect(this.ctx.destination);
            o.start(now + ofs);
            o.stop(now + ofs + 0.15);
          }
        } catch (e) {}
      }

      playShutterTick() {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const o = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(1400, now);
          o.frequency.exponentialRampToValueAtTime(580, now + 0.02);
          g.gain.setValueAtTime(0.045, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
          o.connect(g).connect(this.ctx.destination);
          o.start(now);
          o.stop(now + 0.026);
        } catch (e) {}
      }

      // Stage 3: 判定覆る！！勝利ファンファーレ＆大歓声
      playOverturnFanfare() {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;

          const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
          for (let i = 0; i < notes.length; i++) {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sawtooth';
            const st = now + 0.04 + i * 0.07;
            const dur = i === notes.length - 1 ? 0.68 : 0.34;
            osc.frequency.setValueAtTime(notes[i], st);
            g.gain.setValueAtTime(0.16, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + dur);
            osc.connect(g).connect(this.ctx.destination);
            osc.start(st);
            osc.stop(st + dur + 0.02);
          }

          const dur = 1.15;
          const len = Math.floor(this.ctx.sampleRate * dur);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.6));
          }
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(960, now);
          const ng = this.ctx.createGain();
          ng.gain.setValueAtTime(0.22, now);
          ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
          src.connect(bp).connect(ng).connect(this.ctx.destination);
          src.start(now);
        } catch (e) {}
      }

      // Stage 3 (ガセ時): 判定通りブザー
      playUpholdBuzzer() {
        if (!this.enabled) return;
        try {
          this.init();
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const freqs = [220, 185];
          for (let i = 0; i < freqs.length; i++) {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sawtooth';
            const st = now + i * 0.18;
            osc.frequency.setValueAtTime(freqs[i], st);
            g.gain.setValueAtTime(0.16, st);
            g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
            osc.connect(g).connect(this.ctx.destination);
            osc.start(st);
            osc.stop(st + 0.24);
          }
        } catch (e) {}
      }
    }

    const reqSfx = new ManagerRequestSFX();

    /* =========================================================================
       2. 単一ワールド座標描画エンジン（引き映像と ZOOM×4.0 ルーペの100%光学同期）
          drawWorldScene(ctx, w, h, progress, state) を1xで描いた後、
          同じ drawWorldScene を ctx.scale(4, 4) でルーペ内に描画するため絶対にズレない！
       ========================================================================= */

    // 単位球面上の正確な3Dシーム曲線＋V字ステッチ＋円形クリッピングによる立体回転ボール描画
    function drawStitchedBall(ctx, x, y, r, spinAngle) {
      ctx.save();
      ctx.translate(x, y);

      // 1. リアルな3D球体陰影グラデーション
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.08, 0, 0, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.62, '#e2e8f0');
      grad.addColorStop(1, '#94a3b8');

      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // 2. 縫い目がボール輪郭の外へ絶対にはみ出さないよう r * 0.97 で厳密に円形クリップ
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.97, 0, Math.PI * 2);
      ctx.clip();

      // 3. 単位球面 (x^2 + y^2 + z^2 = 1) 上の3Dベースボールシームパラメトリック曲線
      const STEPS = 72;
      const a = 0.38;
      const cCoeff = 2 * Math.sqrt(a * (1 - a));

      // X軸スピン（バックスピン）＋ Y軸・Z軸の自然な傾きで2本の馬蹄形シームを立体表示
      const cosX = Math.cos(spinAngle);
      const sinX = Math.sin(spinAngle);
      const tiltY = 0.42;
      const cosY = Math.cos(tiltY);
      const sinY = Math.sin(tiltY);
      const tiltZ = 0.28;
      const cosZ = Math.cos(tiltZ);
      const sinZ = Math.sin(tiltZ);

      const pts = [];
      for (let i = 0; i <= STEPS; i++) {
        const u = (i / STEPS) * Math.PI * 2;
        let sx = Math.cos(u) + a * Math.cos(3 * u);
        let sy = Math.sin(u) - a * Math.sin(3 * u);
        let sz = cCoeff * Math.sin(2 * u);

        // 単位球面上に正規化
        const len = Math.hypot(sx, sy, sz) || 1;
        sx /= len;
        sy /= len;
        sz /= len;

        // X軸回転（ボールの回転スピン）
        const y1 = sy * cosX - sz * sinX;
        const z1 = sy * sinX + sz * cosX;
        const x1 = sx;

        // Y軸傾き
        const x2 = x1 * cosY + z1 * sinY;
        const z2 = -x1 * sinY + z1 * cosY;
        const y2 = y1;

        // Z軸傾き
        const rx = x2 * cosZ - y2 * sinZ;
        const ry = x2 * sinZ + y2 * cosZ;
        const rz = z2;

        pts.push({ px: rx * r, py: ry * r, rz: rz });
      }

      // 4. 手前側半球 (rz > -0.05) の連続シーム溝ライン描画
      ctx.strokeStyle = '#b91c1c';
      ctx.lineWidth = Math.max(0.55, r * 0.085);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i <= STEPS; i++) {
        const pt = pts[i];
        if (pt.rz > -0.05) {
          if (!drawing) {
            ctx.moveTo(pt.px, pt.py);
            drawing = true;
          } else {
            ctx.lineTo(pt.px, pt.py);
          }
        } else {
          drawing = false;
        }
      }
      ctx.stroke();

      // 5. シーム曲線に直交する左右対称の赤いV字シェブロン縫い目ステッチ (rz > 0.08)
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(0.45, r * 0.065);
      const halfW = r * 0.11;
      const backShift = r * 0.045;
      ctx.beginPath();
      for (let i = 0; i < STEPS; i += 2) {
        const curr = pts[i];
        if (curr.rz <= 0.08) continue;
        const prev = pts[(i - 1 + STEPS) % STEPS];
        const next = pts[(i + 1) % STEPS];
        const dx = next.px - prev.px;
        const dy = next.py - prev.py;
        const tLen = Math.hypot(dx, dy);
        if (tLen < 0.001) continue;

        const tx = dx / tLen;
        const ty = dy / tLen;
        const nx = -ty;
        const ny = tx;

        // 球面端に向かうほど奥行きに応じて自然にパース縮小
        const foreshorten = 0.55 + 0.45 * curr.rz;
        const hw = halfW * foreshorten;
        const bs = backShift * foreshorten;

        ctx.moveTo(curr.px + nx * hw - tx * bs, curr.py + ny * hw - ty * bs);
        ctx.lineTo(curr.px + tx * (bs * 0.5), curr.py + ty * (bs * 0.5));
        ctx.lineTo(curr.px - nx * hw - tx * bs, curr.py - ny * hw - ty * bs);
      }
      ctx.stroke();

      // クリップ解除後、繊細な球体リム（輪郭線）を描画
      ctx.restore();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.lineWidth = Math.max(0.4, r * 0.055);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    // 立体円柱シェーディング＋フェア側金網フィン付き「黄色いファウルポール」
    function drawShadedYellowFoulPole(ctx, poleX, topY, bottomY, fairDir, shakeX) {
      const px = poleX + shakeX;
      const cylR = 3.0;
      const finStart = cylR;
      const finEnd = 9.0;
      const finW = finEnd - finStart;
      const finX = fairDir > 0 ? (px + finStart) : (px - finEnd);

      ctx.save();
      // フェア側に張り出した黄色い金網メッシュフィン
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.fillRect(finX, topY + 4, finW, bottomY - topY - 8);
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(finX, topY + 4, finW, bottomY - topY - 8);

      ctx.beginPath();
      const stepY = 5.2;
      for (let y = topY + 4; y < bottomY - 5; y += stepY) {
        ctx.moveTo(finX, y);
        ctx.lineTo(finX + finW, Math.min(bottomY - 4, y + stepY * 0.85));
        ctx.moveTo(finX + finW, y);
        ctx.lineTo(finX, Math.min(bottomY - 4, y + stepY * 0.85));
      }
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.62)';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // 円柱ポール本体（立体ハイライト付き）
      const cylGrad = ctx.createLinearGradient(px - cylR, 0, px + cylR, 0);
      cylGrad.addColorStop(0, '#a16207');
      cylGrad.addColorStop(0.28, '#fde047');
      cylGrad.addColorStop(0.52, '#fef9c3');
      cylGrad.addColorStop(0.82, '#eab308');
      cylGrad.addColorStop(1, '#713f12');
      ctx.fillStyle = cylGrad;
      ctx.fillRect(px - cylR, topY, cylR * 2, bottomY - topY);

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(px, topY, cylR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 野手ポール際の単一パラメトリック打球軌道（アプローチ〜ポール通過 t=0.72 〜着弾 t=1.0 まで一貫）
    function computePoleBallPoint(t, W, H, poleX, fairDir, tier) {
      const tPole = 0.72;
      const passY = 72;
      const startY = H - 8;
      const landY = 104;

      let offsetFromPole = 0;
      let y = passY;
      let r = 4.5;

      if (tier === 'red') {
        // 🔥 赤カットイン：ファウルライン際へ切れつつも、ポール通過〜着弾まで一貫してフェア側（+14.2px -> +13.2px）を通過しフェア席に着弾！
        if (t <= tPole) {
          const u = t / tPole;
          const ease = 1 - Math.pow(1 - u, 1.85);
          offsetFromPole = 70 + (14.2 - 70) * ease;
          y = startY - (startY - passY) * u - Math.sin(u * Math.PI) * 26;
          r = 10.0 - 6.4 * u; // t=0.72 で半径 3.6px（ボール内縁 = 14.2 - 3.6 = +10.6 > 金網端 +9.0）
        } else {
          const u = (t - tPole) / (1 - tPole);
          offsetFromPole = 14.2 - 1.0 * u; // 絶対にファウル側(<=0)へ入らない！
          y = passY + (landY - passY) * (u * u);
          r = 3.6 - 0.8 * u;
        }
      } else if (tier === 'gold') {
        // 🌈 金・虹カットイン：t=0.72 で黄色いファウルポール／金網フィン（+4.2px）に直撃し、フェア席（+32px）へ跳ね返る！
        if (t <= tPole) {
          const u = t / tPole;
          const ease = 1 - Math.pow(1 - u, 1.75);
          offsetFromPole = 68 + (4.2 - 68) * ease;
          y = startY - (startY - passY) * u - Math.sin(u * Math.PI) * 26;
          r = 10.0 - 6.4 * u;
        } else {
          const u = (t - tPole) / (1 - tPole);
          offsetFromPole = 4.2 + 28.0 * (1 - Math.pow(1 - u, 1.3));
          y = passY - Math.sin(u * Math.PI) * 7 + (landY - passY + 7) * (u * u);
          r = 3.6 - 0.8 * u;
        }
      } else {
        // 💔 判定通り（ファウル）：ポール手前でラインを割り込み、ポール外側（-10.2px -> -21px）のファウルゾーンへ切れる
        if (t <= tPole) {
          const u = t / tPole;
          const ease = Math.pow(u, 0.82);
          offsetFromPole = 66 + (-10.2 - 66) * ease;
          y = startY - (startY - passY) * u - Math.sin(u * Math.PI) * 24;
          r = 10.0 - 6.4 * u;
        } else {
          const u = (t - tPole) / (1 - tPole);
          offsetFromPole = -10.2 - 11.0 * u;
          y = passY + (landY - passY + 6) * (u * u);
          r = 3.6 - 0.8 * u;
        }
      }

      return {
        bx: poleX + fairDir * offsetFromPole,
        by: y,
        br: Math.max(2.5, r),
        tPole: tPole,
        passY: passY
      };
    }

    // 野手ポール際ワールド描画（drawBatterPoleWorld）
    function drawBatterPoleWorld(ctx, W, H, p, state) {
      const isLeftPole = state.poleSide !== 'right';
      const fairDir = isLeftPole ? 1 : -1; // レフトポールなら右側(+1)がフェア、ライトポールなら左側(-1)がフェア
      const poleX = isLeftPole ? Math.round(W * 0.37) : Math.round(W * 0.63);
      const wallCornerY = 172;
      const poleTopY = 12;
      const tPole = 0.72;

      // 1. ナイター夜空＆フェア（エメラルド）／ファウル（ダークレッド）領域ティント
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#030712');
      sky.addColorStop(0.62, '#0a162e');
      sky.addColorStop(1, '#091d1e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      if (isLeftPole) {
        const fairTint = ctx.createLinearGradient(poleX, 0, W, 0);
        fairTint.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
        fairTint.addColorStop(1, 'rgba(16, 185, 129, 0.02)');
        ctx.fillStyle = fairTint;
        ctx.fillRect(poleX, 0, W - poleX, wallCornerY);

        const foulTint = ctx.createLinearGradient(0, 0, poleX, 0);
        foulTint.addColorStop(0, 'rgba(239, 68, 68, 0.03)');
        foulTint.addColorStop(1, 'rgba(239, 68, 68, 0.14)');
        ctx.fillStyle = foulTint;
        ctx.fillRect(0, 0, poleX, wallCornerY);
      } else {
        const fairTint = ctx.createLinearGradient(0, 0, poleX, 0);
        fairTint.addColorStop(0, 'rgba(16, 185, 129, 0.02)');
        fairTint.addColorStop(1, 'rgba(16, 185, 129, 0.16)');
        ctx.fillStyle = fairTint;
        ctx.fillRect(0, 0, poleX, wallCornerY);

        const foulTint = ctx.createLinearGradient(poleX, 0, W, 0);
        foulTint.addColorStop(0, 'rgba(239, 68, 68, 0.14)');
        foulTint.addColorStop(1, 'rgba(239, 68, 68, 0.03)');
        ctx.fillStyle = foulTint;
        ctx.fillRect(poleX, 0, W - poleX, wallCornerY);
      }
      ctx.restore();

      // 外野スタンド段差＆ペンライト
      ctx.fillStyle = '#0c1324';
      ctx.beginPath();
      ctx.moveTo(0, 88);
      ctx.lineTo(W, 82);
      ctx.lineTo(W, wallCornerY + 10);
      ctx.lineTo(0, wallCornerY + 10);
      ctx.closePath();
      ctx.fill();

      const bokehCols = ['#fde047', '#38bdf8', '#f43f5e', '#ffffff', '#34d399'];
      for (let i = 0; i < 48; i++) {
        const lx = (i * 53 + 17) % W;
        const ly = 88 + ((i * 23) % 66);
        ctx.fillStyle = bokehCols[i % bokehCols.length];
        ctx.globalAlpha = state.inLoupe ? 0.15 : (0.24 + 0.22 * Math.sin(p * 8 + i));
        ctx.beginPath();
        ctx.arc(lx, ly, state.inLoupe ? 1.0 : 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. グラウンド芝生・アンツーカー・湾曲100m外野フェンス・白いファウルライン
      ctx.save();
      ctx.fillStyle = '#3f2214';
      ctx.fillRect(0, wallCornerY + 16, W, H - wallCornerY);

      const fgStartX = isLeftPole ? (poleX - 32) : (poleX + 32);
      ctx.fillStyle = '#0c6340';
      ctx.beginPath();
      ctx.moveTo(fgStartX, H);
      ctx.lineTo(poleX, wallCornerY + 16);
      ctx.lineTo(isLeftPole ? W : 0, wallCornerY + 6);
      ctx.lineTo(isLeftPole ? W : 0, H);
      ctx.closePath();
      ctx.fill();

      // フェア側の湾曲ラバーフェンス
      ctx.fillStyle = '#172554';
      ctx.beginPath();
      ctx.moveTo(poleX, wallCornerY - 16);
      if (isLeftPole) {
        ctx.quadraticCurveTo(poleX + 150, wallCornerY - 28, W, wallCornerY - 34);
        ctx.lineTo(W, wallCornerY + 8);
        ctx.quadraticCurveTo(poleX + 150, wallCornerY + 12, poleX, wallCornerY + 18);
      } else {
        ctx.quadraticCurveTo(poleX - 150, wallCornerY - 28, 0, wallCornerY - 34);
        ctx.lineTo(0, wallCornerY + 8);
        ctx.quadraticCurveTo(poleX - 150, wallCornerY + 12, poleX, wallCornerY + 18);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(poleX, wallCornerY - 16);
      if (isLeftPole) ctx.quadraticCurveTo(poleX + 150, wallCornerY - 28, W, wallCornerY - 34);
      else ctx.quadraticCurveTo(poleX - 150, wallCornerY - 28, 0, wallCornerY - 34);
      ctx.stroke();

      if (!state.inLoupe) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.font = '700 18px Oswald, sans-serif';
        ctx.fillText('100m', isLeftPole ? (poleX + 26) : (poleX - 72), wallCornerY + 4);
      }

      // ファウル側フェンス＆白いファウルライン
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(poleX, wallCornerY - 9);
      ctx.lineTo(isLeftPole ? 0 : W, wallCornerY + 6);
      ctx.lineTo(isLeftPole ? 0 : W, wallCornerY + 28);
      ctx.lineTo(poleX, wallCornerY + 18);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(fgStartX, H);
      ctx.lineTo(poleX, wallCornerY + 18);
      ctx.stroke();
      ctx.restore();

      // 引き画面のみ：FAIR ZONE / FOUL ZONE 明示ラベル
      if (!state.inLoupe) {
        const drawHeader = function (x, align, title, sub, isFair) {
          ctx.save();
          ctx.textAlign = align;
          ctx.fillStyle = isFair ? '#34d399' : '#f87171';
          ctx.font = '900 11.5px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
          ctx.fillText(title, x, 22);
          ctx.fillStyle = isFair ? 'rgba(167, 243, 208, 0.85)' : 'rgba(254, 202, 202, 0.8)';
          ctx.font = '700 9.5px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
          ctx.fillText(sub, x, 35);
          ctx.restore();
        };
        if (isLeftPole) {
          drawHeader(12, 'left', '◀ FOUL ZONE', 'ポール外側＝ファウル', false);
          drawHeader(W - 12, 'right', 'FAIR ZONE ▶', 'ポール内側・直撃＝HR！', true);
        } else {
          drawHeader(12, 'left', '◀ FAIR ZONE', 'ポール内側・直撃＝HR！', true);
          drawHeader(W - 12, 'right', 'FOUL ZONE ▶', 'ポール外側＝ファウル', false);
        }
      }

      // 3. 黄色いファウルポール（直撃時は振動）
      const isDirectHit = state.tier === 'gold';
      const isFairPass = state.tier === 'red';
      const poleShake = (isDirectHit && p >= tPole && p < tPole + 0.22)
        ? Math.sin((p - tPole) * 190) * 2.1 * (1 - (p - tPole) / 0.22)
        : 0;
      drawShadedYellowFoulPole(ctx, poleX, poleTopY, wallCornerY - 13, fairDir, poleShake);

      // 4. 打球軌跡ライン
      ctx.save();
      ctx.strokeStyle = isDirectHit ? '#fde047' : (isFairPass ? '#34d399' : '#fb7185');
      ctx.lineWidth = state.inLoupe ? 1.0 : 2.3;
      ctx.setLineDash(state.inLoupe ? [2.2, 1.6] : [5, 4]);
      ctx.beginPath();
      const samples = 48;
      const maxS = Math.max(1, Math.floor(samples * Math.min(1, p)));
      for (let i = 0; i <= maxS; i++) {
        const pt = computePoleBallPoint((i / samples) * Math.min(1, p), W, H, poleX, fairDir, state.tier);
        if (i === 0) ctx.moveTo(pt.bx, pt.by);
        else ctx.lineTo(pt.bx, pt.by);
      }
      ctx.stroke();
      ctx.restore();

      // 5. ポール通過瞬間（t=0.72）のレーザー距離計測＆フェア席着弾リング
      const passPt = computePoleBallPoint(tPole, W, H, poleX, fairDir, state.tier);
      if (p >= tPole) {
        const afterProg = Math.min(1, (p - tPole) / 0.28);
        ctx.save();
        if (isFairPass) {
          const finEdgeX = poleX + fairDir * 9.0;
          const ballInnerEdgeX = passPt.bx - fairDir * passPt.br;

          ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
          ctx.lineWidth = state.inLoupe ? 0.85 : 1.5;
          ctx.beginPath();
          ctx.arc(passPt.bx, passPt.by, passPt.br, 0, Math.PI * 2);
          ctx.stroke();

          // ポール端〜ボール間のグリーンレーザー隙間ライン
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = state.inLoupe ? 0.8 : 1.7;
          ctx.beginPath();
          ctx.moveTo(finEdgeX, passPt.by - 7);
          ctx.lineTo(finEdgeX, passPt.by + 7);
          ctx.moveTo(ballInnerEdgeX, passPt.by - 7);
          ctx.lineTo(ballInnerEdgeX, passPt.by + 7);
          ctx.moveTo(finEdgeX, passPt.by);
          ctx.lineTo(ballInnerEdgeX, passPt.by);
          ctx.stroke();

          // フェア外野席のエメラルド着弾リング
          if (p > 0.88) {
            const landPt = computePoleBallPoint(1.0, W, H, poleX, fairDir, state.tier);
            const rPulse = 3.5 + ((p - 0.88) / 0.12) * 9.5;
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = state.inLoupe ? 1.0 : 2.0;
            ctx.beginPath();
            ctx.arc(landPt.bx, landPt.by, rPulse, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (isDirectHit) {
          // ポール直撃の黄金火花＆衝撃波リング
          ctx.strokeStyle = 'rgba(253, 224, 71, ' + (1 - afterProg * 0.72) + ')';
          ctx.lineWidth = state.inLoupe ? 1.1 : 2.4;
          ctx.beginPath();
          ctx.arc(passPt.bx, passPt.by, 3.5 + afterProg * 20, 0, Math.PI * 2);
          ctx.stroke();

          for (let sp = 0; sp < 12; sp++) {
            const ang = (sp / 12) * Math.PI * 2 + 0.25;
            const d1 = 2.5 + afterProg * 7;
            const d2 = 6.5 + afterProg * 18;
            ctx.strokeStyle = sp % 2 === 0 ? '#ffffff' : '#fb923c';
            ctx.lineWidth = state.inLoupe ? 0.75 : 1.7;
            ctx.beginPath();
            ctx.moveTo(passPt.bx + Math.cos(ang) * d1, passPt.by + Math.sin(ang) * d1);
            ctx.lineTo(passPt.bx + Math.cos(ang) * d2, passPt.by + Math.sin(ang) * d2);
            ctx.stroke();
          }

          if (p > 0.88) {
            const landPt = computePoleBallPoint(1.0, W, H, poleX, fairDir, state.tier);
            const rPulse = 3.5 + ((p - 0.88) / 0.12) * 9.5;
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = state.inLoupe ? 1.0 : 2.0;
            ctx.beginPath();
            ctx.arc(landPt.bx, landPt.by, rPulse, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          // ポール外側ファウルの赤レーザー隙間表示
          const poleOuterX = poleX - fairDir * 3.0;
          const ballFoulInnerX = passPt.bx + fairDir * passPt.br;
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = state.inLoupe ? 0.8 : 1.5;
          ctx.beginPath();
          ctx.arc(passPt.bx, passPt.by, passPt.br, 0, Math.PI * 2);
          ctx.moveTo(poleOuterX, passPt.by - 6);
          ctx.lineTo(poleOuterX, passPt.by + 6);
          ctx.moveTo(ballFoulInnerX, passPt.by - 6);
          ctx.lineTo(ballFoulInnerX, passPt.by + 6);
          ctx.moveTo(poleOuterX, passPt.by);
          ctx.lineTo(ballFoulInnerX, passPt.by);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. 現在時刻 p のボールを描画し、正確なボール座標 (bx, by) を返す
      const curBall = computePoleBallPoint(Math.min(1, p), W, H, poleX, fairDir, state.tier);
      drawStitchedBall(ctx, curBall.bx, curBall.by, curBall.br, p * 22);

      return {
        bx: curBall.bx,
        by: curBall.by,
        poleX: poleX,
        passY: passPt.passY,
        tCheck: tPole
      };
    }

    // 投手キャッチャー視点ワールド描画（drawPitcherZoneWorld）
    function drawPitcherZoneWorld(ctx, W, H, p, state) {
      const isGold = state.tier === 'gold';
      const isRed = state.tier === 'red';

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#050b18');
      bg.addColorStop(0.64, '#0a1d2e');
      bg.addColorStop(1, '#3b2314');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // バッターボックス白線＆打者足元シルエット
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(24, 186, 68, 36);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(46, 46, 26, 152);
      ctx.fillRect(36, 192, 44, 14);

      // 五角形ホームベース
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(132, 198);
      ctx.lineTo(232, 198);
      ctx.lineTo(244, 210);
      ctx.lineTo(182, 222);
      ctx.lineTo(120, 210);
      ctx.closePath();
      ctx.fill();

      // 3×3 ストライクゾーン白枠
      const zx = 128, zy = 38, zw = 108, zh = 134;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(zx, zy, zw, zh);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 0.85;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(zx + (zw / 3) * i, zy);
        ctx.lineTo(zx + (zw / 3) * i, zy + zh);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(zx, zy + (zh / 3) * i);
        ctx.lineTo(zx + zw, zy + (zh / 3) * i);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.3;
      ctx.strokeRect(zx, zy, zw, zh);

      // 外角低めターゲット十字
      const cornerX = zx + zw;
      const cornerY = zy + zh;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(cornerX - 9, cornerY);
      ctx.lineTo(cornerX + 9, cornerY);
      ctx.moveTo(cornerX, cornerY - 9);
      ctx.lineTo(cornerX, cornerY + 9);
      ctx.stroke();

      const startX = 182, startY = 94;
      const endR = 8.6;
      const endX = isGold ? cornerX : (isRed ? (cornerX + endR - 1.3) : (cornerX + endR + 9.2));
      const endY = isGold ? cornerY : (isRed ? (cornerY - 3.5) : (cornerY + 7.5));

      const tCheck = 0.86;
      const cp = Math.min(1, p / tCheck);
      const bx = startX + (endX - startX) * cp;
      const by = startY + (endY - startY) * (cp * cp);
      const br = 3.4 + (endR - 3.4) * cp;

      // 投球レーザー軌跡
      const trailGrad = ctx.createLinearGradient(startX, startY, bx, by);
      trailGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
      trailGrad.addColorStop(1, isGold ? 'rgba(250, 204, 21, 0.88)' : 'rgba(244, 63, 94, 0.78)');
      ctx.strokeStyle = trailGrad;
      ctx.lineWidth = br * 1.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      drawStitchedBall(ctx, bx, by, br, p * 26);

      // 到達時の接触レーザー／黄金スパーク
      if (p >= tCheck) {
        const ap = Math.min(1, (p - tCheck) / (1 - tCheck));
        ctx.save();
        if (isGold) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = state.inLoupe ? 1.1 : 2.0;
          ctx.beginPath();
          ctx.arc(endX, endY, endR + 2 + ap * 10, 0, Math.PI * 2);
          ctx.stroke();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(endX + Math.cos(a) * (endR + 1), endY + Math.sin(a) * (endR + 1));
            ctx.lineTo(endX + Math.cos(a) * (endR + 7 + ap * 7), endY + Math.sin(a) * (endR + 7 + ap * 7));
            ctx.stroke();
          }
        } else if (isRed) {
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(cornerX + 0.4, endY, 2.3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(cornerX + 1.1, endY);
          ctx.lineTo(endX - endR, endY);
          ctx.stroke();
        }
        ctx.restore();
      }

      return {
        bx: bx,
        by: by,
        tCheck: tCheck
      };
    }

    // 単一ワールド描画エントリ関数（1x引き描画と4xルーペ描画の両方でこの同一関数を呼ぶ！）
    function drawWorldScene(ctx, W, H, progress, state) {
      if (state.mode === 'batter') {
        return drawBatterPoleWorld(ctx, W, H, progress, state);
      }
      return drawPitcherZoneWorld(ctx, W, H, progress, state);
    }

    // メインモニター描画（1x 全体描画 -> 円形クリップ + translate(bx,by) + scale(4,4) で同一 drawWorldScene を拡大！）
    function renderReplayMonitorFrame(ctx, W, H, progress, baseState) {
      // 1. まず1倍でメインキャンバス全体を描画し、現在のボール座標 (bx, by) を取得
      const mainState = {
        mode: baseState.mode,
        tier: baseState.tier,
        poleSide: baseState.poleSide,
        inLoupe: false
      };
      const worldInfo = drawWorldScene(ctx, W, H, progress, mainState);

      // 2. コーナーに円形 ZOOM ×4.0 ルーペを配置し、ボール座標 (bx, by) を中心に4倍スケールで同じ drawWorldScene を呼ぶ！
      const ZOOM = 4.0;
      const isBatter = baseState.mode === 'batter';
      const isLeftPole = baseState.poleSide !== 'right';
      const loupeR = isBatter ? 74 : 68;
      const loupeX = isBatter ? (isLeftPole ? W - 94 : 94) : (W - 102);
      const loupeY = isBatter ? 112 : 96;

      ctx.save();

      // 引き映像上のズーム対象エリア枠（ルーペが映している正確な範囲）
      const sampleHalf = loupeR / ZOOM;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(worldInfo.bx - sampleHalf, worldInfo.by - sampleHalf, sampleHalf * 2, sampleHalf * 2);

      // 引き出しガイド線
      ctx.beginPath();
      const dirToLoupe = loupeX >= worldInfo.bx ? 1 : -1;
      ctx.moveTo(worldInfo.bx + dirToLoupe * sampleHalf, worldInfo.by);
      ctx.lineTo(loupeX - dirToLoupe * loupeR * 0.86, loupeY);
      ctx.stroke();

      // 円形クリッピング＋4倍光学拡大変換
      ctx.save();
      ctx.beginPath();
      ctx.arc(loupeX, loupeY, loupeR, 0, Math.PI * 2);
      ctx.clip();

      ctx.translate(loupeX, loupeY);
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-worldInfo.bx, -worldInfo.by);

      const loupeState = {
        mode: baseState.mode,
        tier: baseState.tier,
        poleSide: baseState.poleSide,
        inLoupe: true
      };
      drawWorldScene(ctx, W, H, progress, loupeState);
      ctx.restore();

      // ルーペ照準クロスヘア
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(loupeX - loupeR + 8, loupeY);
      ctx.lineTo(loupeX + loupeR - 8, loupeY);
      ctx.moveTo(loupeX, loupeY - loupeR + 8);
      ctx.lineTo(loupeX, loupeY + loupeR - 8);
      ctx.stroke();

      // 判定タイミング到達後のルーペ内ステータスバッジ
      if (progress >= worldInfo.tCheck - 0.02) {
        let bBg = 'rgba(6, 78, 59, 0.94)';
        let bFg = '#6ee7b7';
        let bText = isBatter ? 'FAIR +3.8cm' : 'STRIKE +3.2mm';

        if (baseState.tier === 'gold') {
          bBg = 'rgba(180, 83, 9, 0.95)';
          bFg = '#fef08a';
          bText = isBatter ? '🎯 ポール直撃！！ HR!!' : (baseState.kmh + 'km/h 極限レーザー!!');
        } else if (baseState.tier === 'fail') {
          bBg = 'rgba(127, 29, 29, 0.95)';
          bFg = '#fecaca';
          bText = isBatter ? 'FOUL -4.2cm' : 'BALL -4.5cm';
        }

        ctx.fillStyle = bBg;
        ctx.fillRect(loupeX - 66, loupeY - loupeR + 10, 132, 20);
        ctx.strokeStyle = bFg;
        ctx.lineWidth = 1;
        ctx.strokeRect(loupeX - 66, loupeY - loupeR + 10, 132, 20);
        ctx.fillStyle = bFg;
        ctx.font = '900 10.5px "Hiragino Sans", "Noto Sans CJK JP", "Yu Gothic Medium", Meiryo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(bText, loupeX, loupeY - loupeR + 24);
        ctx.textAlign = 'left';
      }

      // ルーペ外枠リング＆ ZOOM ×4.0 ラベル
      ctx.strokeStyle = progress >= worldInfo.tCheck
        ? (baseState.tier === 'fail' ? '#ef4444' : (baseState.tier === 'gold' ? '#fde047' : '#34d399'))
        : '#38bdf8';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(loupeX, loupeY, loupeR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(loupeX - 42, loupeY + loupeR - 9, 84, 17);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.strokeRect(loupeX - 42, loupeY + loupeR - 9, 84, 17);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 10.5px Oswald, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ZOOM ×4.0', loupeX, loupeY + loupeR + 3);
      ctx.textAlign = 'left';

      // 投手モード時はルーペ下にレーザー球速再計測カウンターを表示
      if (!isBatter) {
        const targetVel = baseState.kmh;
        const curVel = Math.round(142 + (targetVel - 142) * Math.min(1, progress * 1.15));
        ctx.fillStyle = '#090d16';
        ctx.fillRect(loupeX - 64, loupeY + loupeR + 11, 128, 28);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(loupeX - 64, loupeY + loupeR + 11, 128, 28);
        ctx.fillStyle = '#fde047';
        ctx.font = '700 16px Oswald, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RE-TRACK: ' + curVel + ' km/h', loupeX, loupeY + loupeR + 30);
        ctx.textAlign = 'left';
      }

      ctx.restore();
    }
    /* =========================================================================
       3. 3段階の演出（プチュン → 監督のカットイン → スロー映像 → 審判の発表）
       ========================================================================= */
    const sleepMs = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };
    const esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    // 日本語の文は「！」「、」の後でだけ改行する（break-keep と組み合わせる）
    const wrapJa = function (t) { return esc(t).replace(/([！、」]+)/g, '$1<wbr>'); };
    let verdictActionResolver = null;
    let skipped = false;

    function flashScreen(cls) {
      const f = document.getElementById('reqFlashOverlay');
      if (!f) return;
      f.className = 'fixed inset-0 ' + (cls || 'bg-white') + ' pointer-events-none opacity-80 transition-opacity duration-200 z-[80]';
      setTimeout(function () { f.classList.remove('opacity-80'); f.classList.add('opacity-0'); }, 75);
    }

    function closeAll() {
      const putsun = document.getElementById('putsunOverlay');
      const modal = document.getElementById('reqModalOverlay');
      putsun.classList.add('hidden', 'pointer-events-none'); putsun.classList.remove('flex');
      document.getElementById('hazardTop').classList.add('-translate-y-full');
      document.getElementById('hazardBottom').classList.add('translate-y-full');
      modal.classList.add('hidden', 'pointer-events-none'); modal.classList.remove('flex');
    }

    function isSkip(config) { return skipped || (config.isSkipped && config.isSkipped()); }

    async function runRequestSequence(config) {
      skipped = false;
      reqSfx.enabled = config.sound !== false;
      reqSfx.init();

      const putsun = document.getElementById('putsunOverlay');
      const crtBeam = document.getElementById('crtBeam');
      const modal = document.getElementById('reqModalOverlay');
      const s1Cutin = document.getElementById('stage1ManagerCutin');
      const s2Monitor = document.getElementById('stage2SlowMonitor');
      const s3Verdict = document.getElementById('stage3UmpireVerdict');
      const hazTop = document.getElementById('hazardTop');
      const hazBot = document.getElementById('hazardBottom');

      s1Cutin.classList.add('hidden');
      s2Monitor.classList.add('hidden');
      s3Verdict.classList.add('hidden');

      const isBatter = config.mode === 'batter';
      const isGold = config.tier === 'gold';
      const poleName = config.poleSide === 'right' ? 'ライトポール際' : 'レフトポール際';
      const kmh = config.kmh;

      // STAGE 1-A：プチュン（0.45秒）
      putsun.classList.remove('hidden', 'pointer-events-none');
      putsun.classList.add('flex');
      crtBeam.classList.remove('puchun-beam');
      void crtBeam.offsetWidth;
      crtBeam.classList.add('puchun-beam');
      reqSfx.playPuchunAndWhistle();
      await sleepMs(450);
      putsun.classList.add('hidden', 'pointer-events-none');
      putsun.classList.remove('flex');

      const tapeCls = isGold ? 'hazard-tape-gold' : 'hazard-tape-red';
      hazTop.className = 'absolute top-0 inset-x-0 h-8 sm:h-10 z-30 flex items-center justify-center border-b-2 border-yellow-400 ' + tapeCls + ' shadow-lg transition-transform duration-200 -translate-y-full pointer-events-none';
      hazBot.className = 'absolute bottom-0 inset-x-0 h-8 sm:h-10 z-30 flex items-center justify-center border-t-2 border-yellow-400 ' + tapeCls + ' shadow-lg transition-transform duration-200 translate-y-full pointer-events-none';
      modal.classList.remove('hidden', 'pointer-events-none');
      modal.classList.add('flex');
      await sleepMs(30);
      hazTop.classList.remove('-translate-y-full');
      hazBot.classList.remove('translate-y-full');
      if (isSkip(config)) { closeAll(); return 'close'; }

      // STAGE 1-B：監督の「□」カットイン（1.4秒）
      const borderWrap = document.getElementById('cutinBorderWrap');
      const bodyBg = document.getElementById('cutinBodyBg');
      const topBadge = document.getElementById('cutinTopBadge');
      const headline = document.getElementById('cutinHeadline');
      const quote = document.getElementById('cutinQuote');
      const neonBox = document.getElementById('mgrNeonBox');
      const aura = document.getElementById('mgrAuraCircle');
      document.getElementById('cutinTapBadge').textContent = config.tapLabel || '';

      if (isGold) {
        borderWrap.className = 'cutin-slash-banner relative w-full max-w-2xl p-1 sm:p-1.5 rounded-2xl rainbow-border shadow-[0_0_90px_rgba(250,204,21,0.92)]';
        bodyBg.className = 'relative rounded-xl overflow-hidden bg-gradient-to-r from-slate-950 via-amber-950/95 to-slate-950 px-4 py-4 sm:px-7 sm:py-5 flex flex-col sm:flex-row items-center gap-3 sm:gap-6';
        topBadge.textContent = '🌈 激熱レインボーカットイン！！';
        headline.textContent = config.upgrades.length >= 2 ? '激熱リクエスト！！2枠覚醒濃厚！？' : '激熱リクエスト！！';
        headline.className = 'title-slam text-2xl sm:text-4xl font-black italic tracking-tight leading-none rainbow-text';
        quote.innerHTML = wrapJa(isBatter
          ? ('「今の打球は' + poleName + 'に直撃してるぞ！！映像を出せ！！」')
          : ('「' + kmh + 'km/hで外角低めいっぱいだ！！レーザー計測を出せ！！」'));
        neonBox.setAttribute('stroke', '#fde047');
        aura.setAttribute('fill', 'rgba(250, 204, 21, 0.32)');
      } else {
        borderWrap.className = 'cutin-slash-banner relative w-full max-w-2xl p-1 rounded-2xl bg-gradient-to-r from-red-500 via-amber-400 to-red-600 shadow-[0_0_65px_rgba(239,68,68,0.85)]';
        bodyBg.className = 'relative rounded-xl overflow-hidden bg-gradient-to-r from-slate-950 via-red-950 to-slate-950 px-4 py-4 sm:px-7 sm:py-5 flex flex-col sm:flex-row items-center gap-3 sm:gap-6';
        topBadge.textContent = '🔥 ベンチから監督が飛び出した！！';
        headline.textContent = '監督リクエスト要求！！';
        headline.className = 'title-slam text-3xl sm:text-5xl font-black italic tracking-tight leading-none text-yellow-300';
        quote.innerHTML = wrapJa(isBatter
          ? ('「' + poleName + 'の内側（フェア側）を通ったぞ！検証を要求する！」')
          : '「外角低めの白線に3ミリかかっている！検証を要求する！」');
        neonBox.setAttribute('stroke', '#ef4444');
        aura.setAttribute('fill', 'rgba(239, 68, 68, 0.24)');
      }
      neonBox.classList.remove('neon-request-box');
      void neonBox.offsetWidth;
      neonBox.classList.add('neon-request-box');

      flashScreen(isGold ? 'bg-yellow-200' : 'bg-red-400');
      reqSfx.playPachinkoCutin(config.tier);
      s1Cutin.classList.remove('hidden');
      await sleepMs(1400);
      s1Cutin.classList.add('hidden');
      if (isSkip(config)) { closeAll(); return 'close'; }

      // STAGE 2：スロー映像（4倍ルーペ。2.6秒）
      document.getElementById('monitorSubjectBadge').textContent = isBatter
        ? (poleName + '（' + (config.poleSide === 'right' ? '一塁線カメラ' : '三塁線カメラ') + '）')
        : '捕手視点 外角低めレーザー＆球速再計測';
      document.getElementById('monitorNarration').textContent = isBatter
        ? ('🔍 ' + poleName + 'の内側（FAIR ZONE）通過か直撃ならホームラン！外側ならファウル…！')
        : '🔍 ストライクゾーン外角低めの白線にボールがかかっているか4倍ズーム検証中…';

      const prog = document.getElementById('monitorProgress');
      const fCounter = document.getElementById('monitorFrameCounter');
      const canvas = document.getElementById('reqMonitorCanvas');
      const LOGICAL_W = 520, LOGICAL_H = 230;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== LOGICAL_W * dpr || canvas.height !== LOGICAL_H * dpr) { canvas.width = LOGICAL_W * dpr; canvas.height = LOGICAL_H * dpr; }
      const ctx = canvas.getContext('2d');

      s2Monitor.classList.remove('hidden');
      reqSfx.playHeartbeat();
      const hb2 = setTimeout(function () { if (!isSkip(config)) reqSfx.playHeartbeat(); }, 850);
      const hb3 = setTimeout(function () { if (!isSkip(config)) reqSfx.playHeartbeat(); }, 1700);
      const dur = 2600, t0 = performance.now();
      let lastShutter = 0, clangPlayed = false;
      const drawState = { mode: config.mode, tier: config.tier, poleSide: config.poleSide, kmh: kmh };

      await new Promise(function (resolve) {
        const loop = function (now) {
          if (isSkip(config)) { resolve(); return; }
          const p = Math.min(1, (now - t0) / dur);
          prog.style.width = (p * 100).toFixed(1) + '%';
          fCounter.textContent = 'FRAME ' + String(Math.max(1, Math.floor(p * 120))).padStart(3, '0') + ' / 120';
          if (now - lastShutter > 125) { lastShutter = now; reqSfx.playShutterTick(); }
          if (isBatter && isGold && !clangPlayed && p >= 0.72) { clangPlayed = true; reqSfx.playPoleClang(); flashScreen('bg-yellow-200'); }
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderReplayMonitorFrame(ctx, LOGICAL_W, LOGICAL_H, p, drawState);
          ctx.restore();
          if (p < 1) requestAnimationFrame(loop); else resolve();
        };
        requestAnimationFrame(loop);
      });
      clearTimeout(hb2); clearTimeout(hb3);
      await sleepMs(150);
      s2Monitor.classList.add('hidden');
      if (isSkip(config)) { closeAll(); return 'close'; }

      // STAGE 3：責任審判の発表と、上がった能力
      document.getElementById('umpireHrSpin').style.display = isBatter ? 'block' : 'none';
      document.getElementById('verdictBigStamp').innerHTML = wrapJa(isBatter ? '判定覆る！！ホームラン！！' : '判定覆る！！ストライク！！');
      document.getElementById('verdictSubHeadline').innerHTML = wrapJa(isBatter
        ? (isGold ? (poleName + '直撃弾を確認！' + (config.upgrades.length >= 2 ? '2枠同時覚醒！！' : '能力覚醒！！')) : (poleName + '内側 +3.8cm 通過を確認！能力覚醒！！'))
        : (isGold ? (kmh + 'km/h 極限コーナー直撃を確認！' + (config.upgrades.length >= 2 ? '2枠同時覚醒！！' : '能力覚醒！！')) : '外角低め白線 +3.2mm 接触を確認！能力覚醒！！'));
      let cardsHtml = '';
      for (let i = 0; i < config.upgrades.length; i++) {
        const u = config.upgrades[i];
        cardsHtml +=
          '<div class="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-amber-500/20 via-yellow-400/15 to-emerald-500/20 border border-yellow-300/80">' +
            '<div class="min-w-0">' +
              '<div class="flex items-center gap-1.5">' +
                '<span class="px-2 py-0.5 rounded bg-yellow-400 text-slate-950 font-black text-xs shrink-0">' + esc(u.label) + '</span>' +
                '<span class="text-xs text-slate-300 line-through shrink-0">' + esc(u.beforeRank) + ' ' + esc(u.beforeVal) + '</span>' +
              '</div>' +
              '<div class="text-sm sm:text-base font-black text-white mt-1 break-keep">⚡ ' + esc(u.afterName) + '</div>' +
            '</div>' +
            '<div class="flex items-center gap-1.5 shrink-0">' +
              '<span class="px-1.5 py-0.5 rounded text-xs font-led font-black ' + (u.afterRank === 'S' ? 'rank-S' : 'bg-pink-500 text-white') + '">' + esc(u.afterRank) + '</span>' +
              '<span class="font-led text-xl sm:text-2xl font-black text-yellow-300 whitespace-nowrap">' + esc(u.afterVal) + '</span>' +
              '<span class="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 font-led text-[10px] font-bold whitespace-nowrap">+' + esc(u.diff) + '</span>' +
            '</div>' +
          '</div>';
      }
      document.getElementById('verdictUpgradeList').innerHTML = cardsHtml;
      flashScreen('bg-white');
      reqSfx.playOverturnFanfare();
      s3Verdict.classList.remove('hidden');

      const choice = await new Promise(function (resolve) { verdictActionResolver = resolve; });
      verdictActionResolver = null;
      if (choice === 'replay' && !isSkip(config)) return runRequestSequence(config);
      closeAll();
      return 'close';
    }

    function bind() {
      const done = function (v) { return function () { if (verdictActionResolver) verdictActionResolver(v); }; };
      document.getElementById('reqReplayAgainBtn').addEventListener('click', done('replay'));
      document.getElementById('reqNextBtn').addEventListener('click', done('close'));
      document.getElementById('reqSkipBtn').addEventListener('click', function () {
        skipped = true;
        if (verdictActionResolver) verdictActionResolver('close');
      });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();

    window.GachaRequestFX = { run: runRequestSequence };
})();
