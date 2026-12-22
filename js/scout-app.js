// スカウト調査書ガチャ（scout.html）の画面の動き。計算は js/scout-core.js、1季の成績は js/gacha-core.js
/* =========================================================================
   1. Web Audio API 効果音エンジン（全メソッド完全try/catch保護）
   ========================================================================= */
class SoundEngine {
  constructor() { this.enabled = true; this.ctx = null; }
  init() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (e) {}
  }
  tone(freq, endFreq, dur, type = 'triangle', vol = 0.25, delay = 0) {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  noise(dur, filterFreq = 1000, vol = 0.22, filterType = 'bandpass') {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(filterFreq, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(f).connect(g).connect(this.ctx.destination);
      src.start(now);
    } catch (e) {}
  }
  whoosh(fast = false) { this.tone(fast ? 210 : 145, fast ? 640 : 440, 0.75, 'sine', 0.09); }
  whiff() { this.noise(0.22, 480, 0.34); }
  foul() { this.tone(1800, 360, 0.1, 'triangle', 0.38); this.noise(0.5, 800, 0.12); }
  batHit(grade, tier) {
    if (tier === 1 && grade === 'MISS') { this.tone(320, 95, 0.12, 'sawtooth', 0.28); return; }
    this.tone(grade === 'PERFECT' ? 1720 : 1280, 175, 0.19, 'triangle', 0.55);
    if (tier >= 3) this.tone(2450, 1720, 0.45, 'sine', 0.22);
    this.noise(tier >= 3 ? 1.4 : 0.7, 960, tier >= 3 ? 0.24 : 0.11);
  }
  mittPop(tier) {
    this.tone(tier >= 3 ? 195 : 145, 42, 0.16, 'triangle', tier >= 3 ? 0.65 : 0.42);
    this.noise(0.14, 1550, tier >= 3 ? 0.5 : 0.32);
    this.noise(tier >= 3 ? 1.35 : 0.65, 950, tier >= 3 ? 0.22 : 0.10);
  }
  batShatter() {
    this.tone(920, 110, 0.13, 'sawtooth', 0.45, 0);
    this.tone(740, 105, 0.13, 'sawtooth', 0.42, 0.035);
    this.mittPop(4);
  }
  fenceClang() {
    this.tone(430, 260, 0.34, 'triangle', 0.22);
    this.tone(710, 440, 0.32, 'square', 0.12);
    this.noise(0.28, 1200, 0.26);
  }
  boardSmash() {
    this.noise(0.68, 1900, 0.5, 'highshelf');
    [2150, 2820, 3400].forEach((f, i) => this.tone(f, f * 0.7, 0.22, 'sine', 0.13, i * 0.045));
  }
  firework() { this.noise(0.4, 580, 0.3, 'lowpass'); this.slotLock(true); }
  tick() { this.tone(750, 320, 0.032, 'triangle', 0.08); }
  slotLock(high = false) {
    (high ? [659, 987, 1318] : [440, 587]).forEach((f, i) => this.tone(f, null, 0.22, 'triangle', 0.16, i * 0.045));
  }
  siren() {
    this.tone(2800, 2920, 0.12, 'sine', 0.2, 0);
    this.tone(2800, 2920, 0.24, 'sine', 0.2, 0.17);
    this.tone(440, 860, 0.55, 'sawtooth', 0.12, 0.42);
  }
  fanfare() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, null, 0.48, 'triangle', 0.2, i * 0.075));
  }
  btnLevelUp(tier = 1) {
    const base = 520 + tier * 150;
    this.tone(base, base * 1.35, 0.11, 'sine', 0.16, 0);
    this.tone(base * 1.35, base * 1.75, 0.14, 'triangle', 0.18, 0.06);
  }
  swingCutin(colorKey) {
    if (colorKey === 'rainbow') {
      this.tone(580, 2950, 0.34, 'sawtooth', 0.20, 0);
      [1318, 1568, 2093, 2637].forEach((f, i) => this.tone(f, null, 0.22, 'sine', 0.16, 0.08 + i * 0.045));
    } else if (colorKey === 'gold') {
      [587, 880, 1174, 1760].forEach((f, i) => this.tone(f, f * 1.02, 0.28, 'triangle', 0.19, i * 0.04));
      this.noise(0.25, 1800, 0.16, 'highshelf');
    } else if (colorKey === 'red') {
      this.tone(330, 660, 0.22, 'sawtooth', 0.18, 0);
      this.tone(660, 880, 0.24, 'triangle', 0.18, 0.08);
    } else {
      this.tone(420, 620, 0.16, 'sine', 0.14, 0);
    }
  }
  mureRush() {
    // ジェット風船の「ピューー」。少しずつずらして何本も鳴らす
    for (let i = 0; i < 9; i++) this.tone(520 + (i % 4) * 70, 1650 + (i % 3) * 180, 0.9, 'sine', 0.06, i * 0.07);
    this.noise(1.1, 900, 0.12);
  }
  // ★ 次回予告の暗転の音。試し版15はこの関数がなく、次回予告の途中で止まって画面が黒いまま残っていた
  puchun() {
    this.tone(1200, 60, 0.18, 'square', 0.12, 0);
    this.noise(0.12, 2400, 0.1, 'highpass');
  }
  jikaiPreview() {
    // 重厚な「ジャーン！」＋ティンパニ風ロール＋高音ベル
    this.tone(110, 55, 0.75, 'sawtooth', 0.32, 0);
    this.tone(220, 218, 0.85, 'triangle', 0.22, 0.02);
    [440, 554.37, 659.25, 880].forEach((f, i) => this.tone(f, null, 0.65, 'triangle', 0.15, 0.18 + i * 0.08));
  }
  // ★ パチンコ代名詞の一発告知「キュイーン！！キュイキュイーン！！」
  kyuin() {
    if (!this.enabled) return;
    this.tone(620, 3150, 0.28, 'sawtooth', 0.24, 0);
    this.tone(640, 3220, 0.28, 'square', 0.13, 0.01);
    this.tone(880, 3400, 0.34, 'sawtooth', 0.24, 0.29);
    [1568, 2093, 2637, 3136, 3951].forEach((f, i) => this.tone(f, null, 0.22, 'sine', 0.16, 0.36 + i * 0.042));
  }
  // ★ 監督リクエスト発生時の「警報サイレン × キュイーン！！」緊急アラーム告知音
  requestAlarmKyuin(isRainbow = false) {
    if (!this.enabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      // 1) 警報レッドアラート・サイレン（「ウーーー！ウーーー！」2連サイレン）
      [0, 0.27].forEach((ofs) => {
        this.tone(440, 1320, 0.22, 'sawtooth', 0.19, ofs);
        this.tone(446, 1338, 0.22, 'square', 0.11, ofs);
        this.tone(1320, 620, 0.06, 'sawtooth', 0.14, ofs + 0.21);
      });
      // 2) 重なるパチンコ高速「キュイーーーン！！」スイープ
      this.tone(580, isRainbow ? 3650 : 3050, 0.34, 'sawtooth', 0.24, 0.16);
      this.tone(592, isRainbow ? 3710 : 3100, 0.34, 'square', 0.12, 0.17);
      if (isRainbow) {
        this.tone(920, 3850, 0.30, 'sawtooth', 0.22, 0.44);
      }
      // 3) 緊急警告ビーコン（「ピピピピッ！」）
      [0.04, 0.12, 0.20, 0.50, 0.58].forEach((ofs, idx) => {
        this.tone(idx >= 3 && isRainbow ? 2637 : 1975, null, 0.065, 'square', 0.12, ofs);
      });
    } catch (e) {}
  }
  // ★ 保留変化音（「ポコン♪」→高期待度は「ピキーン！」）
  holdUp(tier = 1) {
    if (tier >= 3) {
      this.tone(880, 2240, 0.18, 'sawtooth', 0.18, 0);
      this.tone(1760, 2637, 0.22, 'sine', 0.17, 0.07);
    } else {
      this.tone(540 + tier * 120, 860 + tier * 180, 0.12, 'triangle', 0.16, 0);
    }
  }
  // ★ 電光掲示板・調査書の「再調査（ギュイーン！赤ペン書き換え）」音
  reelRestart() {
    this.tone(180, 1480, 0.38, 'sawtooth', 0.22, 0);
    this.tone(360, 1960, 0.36, 'triangle', 0.18, 0.05);
    this.noise(0.32, 1600, 0.16, 'bandpass');
  }
  // ★ 朱肉ハンコ押印音（「ドンッ！」）
  hankoStamp(isBig = false) {
    this.tone(isBig ? 150 : 195, 48, isBig ? 0.19 : 0.13, 'triangle', isBig ? 0.34 : 0.24, 0);
    this.noise(isBig ? 0.14 : 0.09, 920, isBig ? 0.24 : 0.16, 'lowpass');
    if (isBig) this.tone(880, 1320, 0.16, 'sine', 0.14, 0.05);
  }
  // ★ スカウト大集結（群予告）音：報道カメラ連写シャッター＋スピードガン計測ピピッ！
  scoutShutterRush() {
    for (let i = 0; i < 8; i++) {
      const ofs = i * 0.14;
      setTimeout(() => {
        if (!this.enabled) return;
        this.noise(0.055, 3400, 0.18, 'highpass');
        this.tone(1650 + (i % 3) * 220, 1980, 0.05, 'square', 0.10, 0.02);
      }, ofs * 1000);
    }
  }
  // ★ スポーツ紙『一面号外』刷り上がり回転＆ドーン！告知音
  newspaperSlam() {
    this.noise(0.28, 1400, 0.20, 'bandpass');
    this.tone(130, 52, 0.36, 'sawtooth', 0.32, 0.16);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.tone(f, f * 1.01, 0.42, 'triangle', 0.18, 0.18 + idx * 0.045);
    });
  }
}
const sfx = new SoundEngine();

/* =========================================================================
   1-B. 甲子園アルプス席・吹奏楽（ブラスバンド）BGMシンセサイザー
   ・トランペット2本（主旋律＋ハモリ3度/6度）＋トロンボーン中音域＋スーザフォン（チューバ）低音
   ・マーチングスネア、バスドラム、クラッシュシンバル、ホイッスル風の立体吹奏楽サウンド！
   ・展開に応じて4段階の甲子園ブラバン応援曲へリアルタイム楽曲変化！
   ========================================================================= */
const BGM_TRACKS = {
  day_normal: {
    key: 'day_normal',
    title: '🎺 アルプス吹奏楽『青空の甲子園行進曲』',
    sub: 'KOSHIEN BRASS // 通常アルプス応援',
    icon: '🎺',
    bpm: 138,
    vol: 0.088,
    harmonySemis: -4, // 長3度・短3度下のトランペット＆ホルンセクション厚み
    snareStyle: 'march',
    // 爽やかで王道な高校野球・入場行進＆初回攻撃風ブラスマーチ（Fメジャー基調・全64ステップ=4小節ループ）
    melody: [
      // Bar 1: タン・タタ・タン・タン・パーン！ (ファンファーレ風)
      [65,2],[65,1],[69,1],[72,2],[72,2], [74,2],[72,2],[69,4],
      // Bar 2: 駆け上がるトランペット
      [70,2],[72,2],[74,2],[77,2],        [76,2],[74,2],[72,3],[0,1],
      // Bar 3: アルプス席の掛け合いフレーズ
      [69,2],[69,1],[72,1],[77,4],        [76,2],[74,2],[72,4],
      // Bar 4: 締め＆リピートへの橋渡し
      [70,2],[74,2],[72,2],[69,2],        [67,2],[72,2],[65,3],[0,1]
    ],
    // スーザフォン（チューバ）の「ボン・ボン・ボン・ボン」2拍子マーチングベース
    bass: [
      [41,2],[48,2],[41,2],[48,2], [46,2],[50,2],[41,2],[48,2],
      [46,2],[53,2],[41,2],[48,2], [43,2],[48,2],[48,2],[52,2],
      [41,2],[48,2],[45,2],[53,2], [48,2],[52,2],[41,2],[48,2],
      [46,2],[50,2],[41,2],[45,2], [43,2],[48,2],[41,4]
    ]
  },
  night_chance: {
    key: 'night_chance',
    title: '🎺 チャンス応援曲『アルプス疾風チャンステーマ』',
    sub: 'CHANCE BRASS!! // 得点圏チャンステーマ突入',
    icon: '📣',
    bpm: 156,
    vol: 0.092,
    harmonySemis: -5, // 力強い4度下ブラスハモリ（高校野球強豪校の威圧感！）
    snareStyle: 'upbeat',
    // 甲子園の得点圏で一気にスタンドが手拍子になるマイナー調・疾走ブラバン応援歌（Dマイナー基調）
    melody: [
      // Bar 1: 「タララ・タン・タン・ターー！」（手拍子＆コール前の煽り）
      [74,2],[0,1],[74,1],[77,2],[76,2], [74,2],[72,2],[69,3],[0,1],
      // Bar 2: 「タタタ・パーン！（ゴーゴー！レッツゴー！の間）」
      [70,2],[72,2],[74,2],[77,2],       [76,3],[0,1],[76,3],[0,1],
      // Bar 3: 高音トランペット絶叫フレーズ
      [74,2],[0,1],[74,1],[77,2],[81,2], [82,2],[81,2],[79,2],[77,2],
      // Bar 4: キメの3連打（「ダン・ダン・ダーン！」）
      [76,2],[77,2],[79,2],[76,2],       [74,2],[0,2],[74,3],[0,1]
    ],
    bass: [
      [38,2],[50,2],[38,2],[50,2], [48,2],[48,2],[45,2],[45,2],
      [46,2],[50,2],[46,2],[50,2], [45,2],[52,2],[45,2],[49,2],
      [38,2],[50,2],[41,2],[53,2], [43,2],[50,2],[46,2],[50,2],
      [45,2],[45,2],[49,2],[49,2], [50,2],[38,2],[50,4]
    ]
  },
  gekiatsu_reach: {
    key: 'gekiatsu_reach',
    title: '🔥 激熱魔曲！！『灼熱アルプス大進撃ブラス』',
    sub: 'GEKIATSU KOSHIEN!! // 甲子園・魔曲モード発動!!',
    icon: '🔥',
    bpm: 172,
    vol: 0.102,
    harmonySemis: -4,
    snareStyle: 'roll',
    // 9回裏大逆転の「魔曲」をイメージした威圧感MAXの重厚トロンボーン＆ハイノート・トランペット連打！（Cマイナー/Gフリジアン系）
    melody: [
      // Bar 1: 威圧のユニゾン刻み「ダ・ダ・ダ・ダーン！ダ・ダ・ダ・ダーン！」
      [72,2],[72,1],[72,1],[75,3],[0,1], [74,2],[74,1],[74,1],[77,3],[0,1],
      // Bar 2: 駆け上がる魔曲ホーン
      [75,2],[77,2],[79,2],[80,2],       [79,2],[77,2],[75,2],[74,2],
      // Bar 3: ハイノート・トランペット咆哮！！
      [79,2],[79,1],[79,1],[84,4],       [82,2],[80,2],[79,4],
      // Bar 4: 全管楽器キメのファンファーレ「ジャ・ジャ・ジャ・ジャーン！！」
      [77,2],[79,2],[80,2],[77,2],       [79,2],[71,2],[72,3],[0,1]
    ],
    bass: [
      [36,2],[48,2],[36,2],[48,2], [38,2],[50,2],[38,2],[50,2],
      [39,2],[51,2],[41,2],[53,2], [43,2],[50,2],[43,2],[47,2],
      [36,2],[48,2],[48,2],[36,2], [44,2],[51,2],[46,2],[50,2],
      [41,2],[44,2],[43,2],[38,2], [43,2],[47,2],[48,4]
    ]
  },
  fever_victory: {
    key: 'fever_victory',
    title: '🌈 勝利の校歌・栄冠ファンファーレ『歓喜のアルプス凱歌』',
    sub: 'VICTORY BRASS ANTHEM!! // 逆転サヨナラ大歓声!!',
    icon: '🏆',
    bpm: 158,
    vol: 0.096,
    harmonySemis: -4,
    snareStyle: 'festival',
    // サヨナラ本塁打・試合終了後のアルプス大歓喜シンフォニック・ブラスアンセム（Cメジャー高揚進行）
    melody: [
      // Bar 1: 高らかなトランペット勝利宣言
      [72,2],[76,2],[79,2],[84,4], [83,2],[84,2],[86,2],
      // Bar 2: 伸びやかな金管ハーモニー
      [84,3],[0,1],[79,2],[76,2],  [81,4],[79,3],[0,1],
      // Bar 3: 最高潮のクライマックス
      [77,2],[81,2],[84,2],[88,4], [86,2],[84,2],[83,2],
      // Bar 4: 栄光のロングトーン＆シンバル！
      [84,2],[86,2],[83,2],[79,2], [84,7],[0,1]
    ],
    bass: [
      [48,2],[55,2],[48,2],[52,2], [43,2],[50,2],[43,2],[55,2],
      [45,2],[52,2],[40,2],[47,2], [41,2],[48,2],[43,2],[50,2],
      [41,2],[48,2],[45,2],[53,2], [43,2],[50,2],[47,2],[55,2],
      [48,2],[43,2],[45,2],[43,2], [48,4],[36,4]
    ]
  }
};

class PachiMusicEngine {
  constructor(soundEngine) {
    this.sfx = soundEngine;
    this.currentKey = null;
    this.timer = null;
    this.stepIdx = 0;
    this.melCursor = { idx: 0, rem: 0 };
    this.basCursor = { idx: 0, rem: 0 };
    this.toastTimer = null;
    this.duckUntil = 0;
  }
  midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }
  // プチュン暗転・リクエスト警報キュイーン・次回予告中はBGMを一時的に絞ってSEを主役にする
  duck(ms = 1400) {
    if (!this.sfx.ctx) return;
    this.duckUntil = performance.now() + ms;
  }
  play(trackKey, opts = {}) {
    const tr = BGM_TRACKS[trackKey];
    if (!tr) return;
    const changed = this.currentKey !== trackKey;
    this.currentKey = trackKey;
    this.updateHeaderUI(tr, true);

    if (changed && opts.toast) {
      this.showToast(tr, opts.customSub);
    }
    if (!this.sfx.enabled) {
      this.stopTimerOnly();
      this.updateHeaderUI(tr, false);
      return;
    }
    this.sfx.init();
    if (!changed && this.timer) return;

    this.stopTimerOnly();
    this.stepIdx = 0;
    this.melCursor = { idx: 0, rem: 0 };
    this.basCursor = { idx: 0, rem: 0 };

    const stepMs = (60 / tr.bpm / 4) * 1000; // 16分音符
    const tickStep = () => {
      if (!this.sfx.enabled || !this.sfx.ctx || this.currentKey !== trackKey) return;
      const isDucked = performance.now() < this.duckUntil;
      const vScale = isDucked ? 0.18 : 1.0;
      const stepSec = stepMs / 1000;

      // 1. トランペット1st ＆ 2nd ＋ トロンボーン（吹奏楽ホーンセクション）
      if (this.melCursor.rem <= 0) {
        const item = tr.melody[this.melCursor.idx % tr.melody.length];
        const note = item[0], len = item[1];
        if (note > 0) {
          const dur = stepSec * len * 0.90;
          // 1st トランペット（華やかな金管アタック＋ベルの輝き）
          this.playBrassHorn(this.midiToFreq(note), dur, tr.vol * vScale, 'trumpet');
          // 2nd トランペット／アルトサックス（3度または4度下の厚みハモリ）
          const harmFreq = this.midiToFreq(note + (tr.harmonySemis || -4));
          this.playBrassHorn(harmFreq, dur * 0.95, tr.vol * 0.56 * vScale, 'horn');
          // 激熱魔曲や勝利曲では1オクターブ下のトロンボーンユニゾンを重ねて甲子園大編成ブラス感UP！
          if (trackKey === 'gekiatsu_reach' || trackKey === 'fever_victory') {
            this.playBrassHorn(this.midiToFreq(note - 12), dur * 0.92, tr.vol * 0.48 * vScale, 'trombone');
          }
        }
        this.melCursor.idx = (this.melCursor.idx + 1) % tr.melody.length;
        this.melCursor.rem = len - 1;
      } else {
        this.melCursor.rem--;
      }

      // 2. スーザフォン（チューバ）低音セクション
      if (this.basCursor.rem <= 0) {
        const bItem = tr.bass[this.basCursor.idx % tr.bass.length];
        const bNote = bItem[0], bLen = bItem[1];
        if (bNote > 0) {
          this.playTubaBass(this.midiToFreq(bNote), stepSec * bLen * 0.78, tr.vol * 0.95 * vScale);
        }
        this.basCursor.idx = (this.basCursor.idx + 1) % tr.bass.length;
        this.basCursor.rem = bLen - 1;
      } else {
        this.basCursor.rem--;
      }

      // 3. アルプス応援団パーカッション（大太鼓バスドラ・マーチングスネア・シンバル・メガホン手拍子）
      if (!isDucked) {
        const s = this.stepIdx % 16;
        // バスドラム（ドン・ドン！）
        if (s % 4 === 0) {
          this.sfx.tone(128, 44, 0.095, 'sine', tr.vol * 1.15);
        }
        // マーチングスネア＆手拍子（タッ・タタ・タッ！）
        if (tr.snareStyle === 'roll') {
          // 激熱魔曲：裏拍スネア強打＋細かいロール
          if (s % 4 === 2) this.playMarchingSnare(tr.vol * 0.72);
          else if (s === 14 || s === 15) this.playMarchingSnare(tr.vol * 0.48);
        } else if (tr.snareStyle === 'upbeat' || tr.snareStyle === 'festival') {
          // チャンステーマ＆勝利曲：アルプス手拍子（裏拍スネア＋8ビート刻み）
          if (s % 4 === 2) this.playMarchingSnare(tr.vol * 0.65);
          else if (s === 15) this.playMarchingSnare(tr.vol * 0.42);
        } else {
          // 通常行進曲：王道マーチ（2拍・4拍スネア＋付点ロール）
          if (s === 4 || s === 12) this.playMarchingSnare(tr.vol * 0.55);
          else if (s === 14) this.playMarchingSnare(tr.vol * 0.35);
        }
        // 小節頭のクラッシュシンバル（「シャーーーン！」で甲子園の青空感！）
        if (this.stepIdx % 32 === 0 && (trackKey === 'gekiatsu_reach' || trackKey === 'fever_victory' || this.stepIdx === 0)) {
          this.sfx.noise(0.36, 5200, tr.vol * 0.42, 'highpass');
        }
      }
      this.stepIdx++;
    };

    tickStep();
    this.timer = setInterval(tickStep, stepMs);
  }

  // ★ 金管楽器（トランペット／ホルン／トロンボーン）特有の「パーン！」という吹き始めリップアタック＆フィルター開きを再現
  playBrassHorn(freq, dur, vol, instrument = 'trumpet') {
    try {
      const ctx = this.sfx.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;

      // 2オシレーターわずかにデチューンさせて生ブラスバンドの複数人ユニゾン感を出す
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      o1.type = 'sawtooth';
      o2.type = instrument === 'horn' ? 'triangle' : 'sawtooth';

      // 金管特有の吹き始めわずかなピッチしゃくり上げ（5ミリ秒でジャストピッチへ）
      o1.frequency.setValueAtTime(freq * 0.988, now);
      o1.frequency.exponentialRampToValueAtTime(freq, now + 0.018);
      o2.frequency.setValueAtTime(freq * 1.004, now);

      // ブラス・フォルマント（吹き始めにベルがパッと明るく開き、その後まろやかに響く）
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(instrument === 'trumpet' ? 2.4 : 1.5, now);
      const peakCut = instrument === 'trumpet' ? Math.min(5600, freq * 6.5) : Math.min(3400, freq * 4.5);
      const bodyCut = instrument === 'trumpet' ? Math.min(3200, freq * 3.8) : Math.min(2100, freq * 2.8);
      filter.frequency.setValueAtTime(freq * 1.4, now);
      filter.frequency.exponentialRampToValueAtTime(peakCut, now + 0.026);
      filter.frequency.exponentialRampToValueAtTime(bodyCut, now + Math.min(0.16, dur * 0.6));

      // 音量エンベロープ（タンギングの歯切れよさと豊かなサステイン）
      gain.gain.setValueAtTime(0.0008, now);
      gain.gain.linearRampToValueAtTime(vol * 0.68, now + 0.016);
      gain.gain.exponentialRampToValueAtTime(vol * 0.48, now + Math.min(0.09, dur * 0.45));
      gain.gain.setValueAtTime(vol * 0.46, now + Math.max(0.02, dur - 0.035));
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      o1.connect(filter);
      o2.connect(filter);
      filter.connect(gain).connect(ctx.destination);

      o1.start(now);
      o2.start(now);
      o1.stop(now + dur + 0.02);
      o2.stop(now + dur + 0.02);
    } catch (e) {}
  }

  // ★ スーザフォン（チューバ）の太くて温かい「ボンッ・ボンッ」という金管低音
  playTubaBass(freq, dur, vol) {
    try {
      const ctx = this.sfx.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      sub.type = 'triangle';
      o.frequency.setValueAtTime(freq, now);
      sub.frequency.setValueAtTime(freq, now);
      f.type = 'lowpass';
      f.Q.setValueAtTime(1.8, now);
      f.frequency.setValueAtTime(freq * 4.2, now);
      f.frequency.exponentialRampToValueAtTime(freq * 2.1, now + dur * 0.7);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol * 0.75, now + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(f);
      sub.connect(f);
      f.connect(g).connect(ctx.destination);
      o.start(now);
      sub.start(now);
      o.stop(now + dur + 0.02);
      sub.stop(now + dur + 0.02);
    } catch (e) {}
  }

  // ★ 甲子園アルプス席のマーチングスネア（「タッ！」という張りのあるスナッピー音）
  playMarchingSnare(vol) {
    this.sfx.noise(0.075, 2450, vol * 0.85, 'bandpass');
    this.sfx.tone(240, 125, 0.045, 'triangle', vol * 0.55);
  }

  stopTimerOnly() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  }
  stop() {
    this.stopTimerOnly();
    this.currentKey = null;
    const lbl = document.getElementById('bgmTrackLabel');
    const eq = document.getElementById('bgmEqWrap');
    if (lbl) lbl.textContent = 'ブラバン待機中';
    if (eq) eq.classList.add('bgm-eq-paused');
  }
  syncMuteState() {
    if (!this.sfx.enabled) {
      this.stopTimerOnly();
      const eq = document.getElementById('bgmEqWrap');
      if (eq) eq.classList.add('bgm-eq-paused');
    } else if (this.currentKey) {
      const k = this.currentKey;
      this.currentKey = null;
      this.play(k, { toast: false });
    }
  }
  updateHeaderUI(tr, playing) {
    const chip = document.getElementById('bgmNowChip');
    const lbl = document.getElementById('bgmTrackLabel');
    const eq = document.getElementById('bgmEqWrap');
    if (chip) chip.classList.remove('hidden');
    if (lbl) lbl.textContent = tr.title;
    if (eq) eq.classList.toggle('bgm-eq-paused', !playing || !this.sfx.enabled);
  }
  showToast(tr, customSub) {
    const el = document.getElementById('bgmChangeToast');
    const box = document.getElementById('bgmChangeToastBox');
    if (!el || !box) return;
    document.getElementById('bgmToastIcon').textContent = tr.icon;
    document.getElementById('bgmToastSub').textContent = customSub || tr.sub;
    document.getElementById('bgmToastTitle').textContent = tr.title;
    if (tr.key === 'fever_victory') {
      box.className = 'flex items-center gap-2.5 px-4 py-2 rounded-full border-2 border-white border-rainbow shadow-2xl';
    } else if (tr.key === 'gekiatsu_reach') {
      box.className = 'flex items-center gap-2.5 px-4 py-2 rounded-full border-2 border-yellow-300 bg-gradient-to-r from-red-900 via-amber-700 to-red-900 shadow-2xl';
    } else {
      box.className = 'flex items-center gap-2.5 px-4 py-2 rounded-full border-2 border-sky-300 bg-slate-950/95 shadow-2xl';
    }
    el.classList.remove('hidden', 'pachi-bgm-toast');
    void el.offsetWidth;
    el.classList.add('pachi-bgm-toast');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), 2700);
  }
}
const bgm = new PachiMusicEngine(sfx);

/* =========================================================================
   2. 選手データ（data/gacha-players.json）と、能力の抽選・称号（js/gacha-core.js）
   ========================================================================= */
// 1季の成績は能力値ガチャと同じ js/gacha-core.js。レア度の区切り・進路ごとの抽選は js/scout-core.js（このページだけの値）
const SC = window.ScoutCore;
const G = Object.assign({}, window.GachaCore, {
  RARITY_CUTS: SC.RARITY_CUTS, rarityOf: SC.rarityOf, CAREER_PROFILES: SC.CAREER_PROFILES, FOCUS_WEAPONS: SC.FOCUS_WEAPONS,
  rollPartsWithBuild: SC.rollPartsWithBuild, yen: SC.yen
});
const TIMING_RULES = {
  PERFECT: { code: 'PERFECT', short: 'PERFECT', upgradeRate: G.TAP.PERFECT.upgradeRate, cls: 'border-yellow-300 bg-yellow-500/25 text-yellow-100' },
  GREAT: { code: 'GREAT', short: 'GREAT', upgradeRate: G.TAP.GREAT.upgradeRate, cls: 'border-red-400 bg-red-600/25 text-red-100' },
  GOOD: { code: 'GOOD', short: 'GOOD', upgradeRate: G.TAP.GOOD.upgradeRate, cls: 'border-slate-300 bg-slate-600/40 text-slate-100' },
  MISS: { code: 'MISS', short: 'MISS', upgradeRate: G.TAP.MISS.upgradeRate, cls: 'border-slate-500 bg-slate-800/90 text-slate-300' }
};

const FAIR_DIRS = {
  LF:  { key: 'LF',  name: 'レフト',   angle: -0.52, board: 'LF' },
  LCF: { key: 'LCF', name: '左中間',   angle: -0.26, board: 'LF' },
  CF:  { key: 'CF',  name: 'センター', angle:  0.00, board: 'CF' },
  RCF: { key: 'RCF', name: '右中間',   angle:  0.26, board: 'RF' },
  RF:  { key: 'RF',  name: 'ライト',   angle:  0.52, board: 'RF' }
};

const PITCH_COURSES = {
  OUT_LOW:  { name: '外角低めいっぱい', x:  0.21, y: 0.76 },
  OUT_HIGH: { name: '外角いっぱい',     x:  0.23, y: 1.02 },
  IN_CORNER:{ name: '内角ズバッと',     x: -0.21, y: 0.96 },
  HIGH_BALL:{ name: '高めのつり球',     x:  0.05, y: 1.18 }
};

// 名前を空けたときの自動の名前（実在の選手名と重ならない、球場や球団にちなんだ架空の名前）
const BATTER_POS = ['捕手', '一塁', '二塁', '三塁', '遊撃', '左翼', '中堅', '右翼', 'DH'];
const PITCHER_ROLES = ['先発', '中継ぎ', '抑え'];

const state = {
  mode: 'batter',
  career: 'hs',
  focusKey: 'pow',
  data: null,
  realNameSet: null,
  skipRequested: false,
  slotSpinning: false,
  slotSkipRequested: false,
  activeRAF: null,
  currentPlayer: null,
  currentYear: 1,
  lastStats: null,
  fxLog: null,
  draftRunning: false
};

// 能力値の色はゲーム本編と同じ（90以上は銀・80以上はピンク・70以上は赤…）
function getLetterRank(v) {
  if (v >= 90) return { rank: 'S', bg: 'rank-S', hex: '#c9d1da' };
  if (v >= 80) return { rank: 'A', bg: 'bg-pink-500 text-white', hex: '#ec4899' };
  if (v >= 70) return { rank: 'B', bg: 'bg-red-500 text-white', hex: '#ef4444' };
  if (v >= 60) return { rank: 'C', bg: 'bg-orange-500 text-white', hex: '#f97316' };
  if (v >= 50) return { rank: 'D', bg: 'bg-yellow-500 text-slate-950', hex: '#eab308' };
  if (v >= 40) return { rank: 'E', bg: 'bg-green-500 text-slate-950', hex: '#22c55e' };
  return { rank: 'F', bg: 'bg-blue-500 text-white', hex: '#3b82f6' };
}

// レア度。tier は 3D の演出の強さ（4：看板直撃・バット粉砕、3：確信の一発・見逃し三振、2：フェンス直撃・空振り三振、1：ヒット・内野ゴロ）
const RARITY_STYLE = {
  UR: { badge: 'bg-gradient-to-r from-pink-500 via-amber-300 to-cyan-400 text-slate-950', border: 'border-pink-400' },
  SSR: { badge: 'bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950', border: 'border-amber-300' },
  SR: { badge: 'bg-slate-200 text-slate-950', border: 'border-sky-300' },
  R: { badge: 'bg-sky-400 text-slate-950', border: 'border-emerald-400' },
  N: { badge: 'bg-slate-500 text-white', border: 'border-slate-400' }
};
function titleInfo(mode, score) {
  const r = G.rarityOf(mode, score);
  return { tier: r.tier, level: r.level, code: r.code, label: r.label, ...RARITY_STYLE[r.code] };
}

// 選手名は「・」のところだけで折り返す（文字の途中で切らない）
function nameHTML(n) { return String(n).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/・/g, '・<wbr>'); }

// 実況の文は「！」「・」「へ」の後でだけ改行する（言葉の途中で折り返さない）
function telopHTML(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/([！、・へ]+)/g, '$1<wbr>'); }

// 最速の枠は km/h を大きく出す（点数は総合点の計算に使う。165km/h＝90点）
const UNIT_HTML = '<span class="text-[10px] font-bold ml-0.5">km/h</span>';
function valHTML(p) { return p.kmh ? `${p.kmh}${UNIT_HTML}` : String(p.val ?? '--'); }
function valText(p) { return p.kmh ? `${p.kmh}km/h` : String(p.val); }

function poolOf(mode) { return mode === 'batter' ? state.data.batters : state.data.pitchers; }

function preRollRandomParts(mode) {
  const parts = G.rollPartsWithBuild(mode, state.data, { career: state.career, focusKey: state.focusKey });
  const avg = G.scoreOf(parts);
  const baseRarity = titleInfo(mode, avg);
  // 投手の3Dの球速は、受け継いだ最速から0〜2km/h引いた数字（PERFECT のときは最速そのもの。describeVisualPlay）
  const vel = mode === 'pitcher' ? parts.find(p => p.key === 'vel') : null;
  const topSpeed = vel && vel.kmh ? vel.kmh : 152;
  const pitchSpeed = mode === 'pitcher'
    ? topSpeed - Math.floor(Math.random() * 3)
    : 146 + Math.floor(Math.random() * 10);
  return { parts, avg, baseRarity, pitchSpeed, topSpeed };
}

// 3D の打球・投球はタップの判定で決まる（PERFECT：場外ホームラン、GREAT：ホームラン、GOOD：フェンス直撃、MISS：ヒット。
// 投手は PERFECT：バット粉砕三振、GREAT：見逃し三振、GOOD：空振り三振、MISS：内野ゴロ）。レア度は能力の点で決まり、別のもの
const PLAY_TIER = { PERFECT: 4, GREAT: 3, GOOD: 2, MISS: 1 };
function describeVisualPlay(mode, rarity, tapInfo, speed) {
  const pt = PLAY_TIER[tapInfo.rule.code] || 1;
  const R = { ...rarity, playTier: pt };
  if (mode === 'batter') {
    const d = tapInfo.dir || FAIR_DIRS.CF;
    if (pt === 4) {
      const bName = d.board === 'CF' ? 'バックスクリーン看板' : (d.board === 'LF' ? 'レフト大看板' : 'ライト大看板');
      return { ...R, short: `${d.name}看板粉砕HR`, sub: `ESTIMATED 160m!! ${d.board} SCOREBOARD SMASH!!`, main: `推定160m！！${bName}粉砕・場外ホームラン！！！` };
    }
    if (pt === 3) return { ...R, short: `${d.name}確信HR`, sub: `NO DOUBT HOME RUN TO ${d.key}!!`, main: `${d.name}スタンドへ確信ホームラン！！` };
    if (pt === 2) return { ...R, short: `${d.name}フェンス直撃`, sub: `OFF THE ${d.key} WALL!!`, main: `${d.name}フェンス直撃ツーベース！` };
    return { ...R, short: `${d.name}前ヒット`, sub: `CLEAN SINGLE TO ${d.key}!`, main: `しぶとく抜けた！${d.name}前ヒット！` };
  } else {
    const c = tapInfo.course || PITCH_COURSES.OUT_LOW;
    if (pt === 4) return { ...R, short: `${speed}km/h バット粉砕三振`, sub: `${speed}km/h!! WOODEN BAT SHATTERED!!`, main: `${speed}km/h！！バット粉砕・圧巻の奪三振！！！` };
    if (pt === 3) return { ...R, short: `見逃し三振`, sub: `${speed}km/h FROZEN STRIKEOUT!!`, main: `${c.name}！一歩も動けず！！見逃し三振！！` };
    if (pt === 2) return { ...R, short: `空振り三振`, sub: `${speed}km/h SWING & MISS!!`, main: `キレ味抜群！空振り三振！！` };
    return { ...R, short: `内野ゴロ`, sub: `${speed}km/h WEAK GROUNDER!`, main: `打たせて取った！内野ゴロ！` };
  }
}

/* =========================================================================
   4. Three.js r128 デュアル3Dスタジアムエンジン（野手打撃視点 ＆ 投手マウンド視点）
   ========================================================================= */
class DualStadium3D {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.ok = true;
    this.inited = false;
    this.particles = [];
    this.rings = [];
    this.shards = [];
    this.splinters = [];
    this.signboards = {};
    this.trailPts = [];
    this.maxTrail = 20;
  }

  init() {
    if (this.inited) { this.resize(); return; }
    try {
      if (typeof THREE === 'undefined') { this.ok = false; return; }
      const w = Math.max(300, this.container.clientWidth || 720);
      const h = Math.max(300, this.container.clientHeight || 480);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x040814);
      this.scene.fog = new THREE.FogExp2(0x060d1f, 0.0022);
      this.camera = new THREE.PerspectiveCamera(48, w / h, 0.08, 600);

      this.renderer = new THREE.WebGLRenderer({ antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h, false);
      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);

      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => this.resize()).observe(this.container);
      }
      window.addEventListener('resize', () => this.resize());

      this.hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x15803d, 1.05);
      this.scene.add(this.hemiLight);
      this.dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
      this.dirLight.position.set(-45, 65, -40);
      this.scene.add(this.dirLight);
      this.lampMeshes = [];
      this.crowdPointsMat = null;
      this.timeMode = 'day';

      this.buildStadiumBase();
      this.buildSignboards();
      this.buildBatterModeActors();
      this.buildPitcherModeHomeActors();
      this.buildBallAndTrail();

      this.inited = true;
      this.resize();
    } catch (e) {
      console.warn('WebGL fallback:', e);
      this.ok = false;
    }
  }

  resize() {
    if (!this.ok || !this.renderer || !this.container) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
  }

  setTimeOfDay(mode = 'day') {
    if (!this.ok || !this.scene) return;
    this.timeMode = mode;
    if (mode === 'day') {
      // 普段のデーゲーム（爽やかな青空・太陽光・照明オフ）
      this.scene.background = new THREE.Color(0x3898ec);
      this.scene.fog = new THREE.FogExp2(0x7cc4fa, 0.0014);
      if (this.hemiLight) {
        this.hemiLight.color.setHex(0xffffff);
        this.hemiLight.groundColor.setHex(0x166534);
        this.hemiLight.intensity = 1.08;
      }
      if (this.dirLight) {
        this.dirLight.color.setHex(0xfffef5);
        this.dirLight.intensity = 1.18;
      }
      if (this.crowdPointsMat) {
        this.crowdPointsMat.color.setHex(0xf8fafc);
        this.crowdPointsMat.opacity = 0.45;
      }
      (this.lampMeshes || []).forEach(m => m.color.setHex(0x64748b));
    } else if (mode === 'sunset') {
      // 夕暮れトワイライト（中チャンス示唆）
      this.scene.background = new THREE.Color(0x3b1d36);
      this.scene.fog = new THREE.FogExp2(0x5b283a, 0.0019);
      if (this.hemiLight) {
        this.hemiLight.color.setHex(0xfed7aa);
        this.hemiLight.groundColor.setHex(0x14532d);
        this.hemiLight.intensity = 0.92;
      }
      if (this.dirLight) {
        this.dirLight.color.setHex(0xfb923c);
        this.dirLight.intensity = 1.12;
      }
      if (this.crowdPointsMat) {
        this.crowdPointsMat.color.setHex(0xfde047);
        this.crowdPointsMat.opacity = 0.72;
      }
      (this.lampMeshes || []).forEach(m => m.color.setHex(0xfef08a));
    } else {
      // ナイター（照明全開・いつもよりアツいチャンスゾーン！）
      this.scene.background = new THREE.Color(0x040814);
      this.scene.fog = new THREE.FogExp2(0x060d1f, 0.0022);
      if (this.hemiLight) {
        this.hemiLight.color.setHex(0xdbeafe);
        this.hemiLight.groundColor.setHex(0x064e3b);
        this.hemiLight.intensity = 0.82;
      }
      if (this.dirLight) {
        this.dirLight.color.setHex(0xfffbeb);
        this.dirLight.intensity = 0.98;
      }
      if (this.crowdPointsMat) {
        this.crowdPointsMat.color.setHex(0xfde047);
        this.crowdPointsMat.opacity = 0.88;
      }
      (this.lampMeshes || []).forEach(m => m.color.setHex(0xfffbeb));
    }
    if (this.renderer && this.camera) this.renderer.render(this.scene, this.camera);
  }

  buildStadiumBase() {
    // 刈り込みストライプ芝生
    const tc = document.createElement('canvas');
    tc.width = 256; tc.height = 256;
    const tctx = tc.getContext('2d');
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        tctx.fillStyle = (((x + y) / 32) % 2 === 0) ? '#0d6e47' : '#0a5838';
        tctx.fillRect(x, y, 32, 32);
      }
    }
    const turfTex = new THREE.CanvasTexture(tc);
    turfTex.wrapS = turfTex.wrapT = THREE.RepeatWrapping;
    turfTex.repeat.set(18, 18);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), new THREE.MeshLambertMaterial({ map: turfTex }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -55;
    this.scene.add(ground);

    // 内野土・マウンド・プレート・白線・ホームベース
    const dirtMat = new THREE.MeshLambertMaterial({ color: 0x8b4c2b, side: THREE.DoubleSide });
    const infield = new THREE.Mesh(new THREE.RingGeometry(0.05, 29, 40, 1, Math.PI * 0.24, Math.PI * 0.52), dirtMat);
    infield.rotation.x = -Math.PI / 2;
    infield.position.set(0, 0.02, 1.5);
    this.scene.add(infield);

    const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.8, 0.28, 28), dirtMat);
    mound.position.set(0, 0.14, -18.44);
    this.scene.add(mound);

    const chalkMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
    const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.16), chalkMat);
    rubber.position.set(0, 0.29, -18.44);
    this.scene.add(rubber);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.42), chalkMat);
    plate.position.set(0, 0.04, 0);
    this.scene.add(plate);

    [-0.92, 0.92].forEach(bx => {
      const box = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.57, 4), chalkMat);
      box.rotation.x = -Math.PI / 2;
      box.rotation.z = Math.PI / 4;
      box.scale.set(0.85, 1.5, 1);
      box.position.set(bx, 0.045, 0);
      this.scene.add(box);
    });

    [-1, 1].forEach(d => {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 120), chalkMat);
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = -d * Math.PI / 4;
      line.position.set(d * 42.4, 0.04, -42.4);
      this.scene.add(line);
    });

    // 湾曲外野フェンス (100m / 122m / 100m)
    const fc = document.createElement('canvas');
    fc.width = 1024; fc.height = 128;
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#0c2461'; fctx.fillRect(0, 0, 1024, 128);
    fctx.fillStyle = '#facc15'; fctx.fillRect(0, 0, 1024, 16);
    fctx.fillStyle = '#ffffff'; fctx.font = '900 48px sans-serif'; fctx.textAlign = 'center';
    fctx.fillText('100m', 120, 86); fctx.fillText('122m', 512, 86); fctx.fillText('100m', 904, 86);
    const fence = new THREE.Mesh(
      new THREE.CylinderGeometry(122, 122, 4.2, 56, 1, true, Math.PI * 0.72, Math.PI * 0.56),
      new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(fc), side: THREE.DoubleSide })
    );
    fence.position.y = 2.1;
    this.scene.add(fence);

    // 外野観客席＆ペンライト＋照明塔
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(148, 125, 16, 48, 1, true, Math.PI * 0.62, Math.PI * 0.76),
      new THREE.MeshLambertMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    stand.position.y = 11;
    this.scene.add(stand);

    const cGeo = new THREE.BufferGeometry();
    const pts = new Float32Array(1200 * 3);
    for (let i = 0; i < 1200; i++) {
      const a = Math.PI * 0.63 + Math.random() * Math.PI * 0.74;
      const r = 127 + Math.random() * 19;
      pts[i * 3] = Math.sin(a) * r;
      pts[i * 3 + 1] = 5 + Math.random() * 13;
      pts[i * 3 + 2] = Math.cos(a) * r;
    }
    cGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.crowdPointsMat = new THREE.PointsMaterial({ color: 0xfde047, size: 0.95, transparent: true, opacity: 0.8 });
    this.scene.add(new THREE.Points(cGeo, this.crowdPointsMat));

    [[-88, -108], [-38, -138], [38, -138], [88, -108]].forEach(([tx, tz]) => {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.2, 44, 8), new THREE.MeshLambertMaterial({ color: 0x334155 }));
      mast.position.set(tx, 22, tz);
      this.scene.add(mast);
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 1.2), lampMat);
      lamp.position.set(tx, 45, tz);
      lamp.lookAt(0, 0, -30);
      this.scene.add(lamp);
      this.lampMeshes.push(lampMat);
    });
  }

  makeBoardTex(title, colorHex, broken) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 220;
    const ctx = c.getContext('2d');
    ctx.fillStyle = broken ? '#19050a' : '#07152e';
    ctx.fillRect(0, 0, 512, 220);
    ctx.strokeStyle = broken ? '#f43f5e' : colorHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 204);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(broken ? 'SMASHED!! 160m!!' : title, 256, 125);
    return new THREE.CanvasTexture(c);
  }

  buildSignboards() {
    [
      { key: 'LF', angle: -0.44, w: 26, h: 12, title: 'AI DRAFT', col: '#f43f5e' },
      { key: 'CF', angle:  0.00, w: 34, h: 14, title: 'DREAMTEAM9.COM', col: '#38bdf8' },
      { key: 'RF', angle:  0.44, w: 26, h: 12, title: 'PLAY BALL', col: '#fbbf24' }
    ].forEach(cfg => {
      const px = Math.sin(cfg.angle) * 134, pz = -Math.cos(cfg.angle) * 134;
      const g = new THREE.Group();
      g.position.set(px, 22, pz);
      g.lookAt(0, 10, 0);
      g.add(new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 1.6, cfg.h + 1.6, 1.8), new THREE.MeshLambertMaterial({ color: 0x0f172a })));
      const nTex = this.makeBoardTex(cfg.title, cfg.col, false);
      const bTex = this.makeBoardTex(cfg.title, cfg.col, true);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), new THREE.MeshBasicMaterial({ map: nTex }));
      scr.position.z = 1.0;
      g.add(scr);
      this.scene.add(g);
      this.signboards[cfg.key] = { cfg, group: g, scr, nTex, bTex, pos: new THREE.Vector3(px, 22, pz) };
    });
  }

  buildBatterModeActors() {
    // マウンド上のAI投手
    this.moundPitcher = new THREE.Group();
    this.moundPitcher.position.set(0, 0.28, -18.35);
    const uMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 1.35, 10), uMat);
    body.position.y = 0.75;
    this.moundPitcher.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), uMat);
    head.position.y = 1.58;
    this.moundPitcher.add(head);
    this.scene.add(this.moundPitcher);

    // プレイヤー操作バット
    this.playerBatPivot = new THREE.Group();
    const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.022, 1.02, 16), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 }));
    bat.position.x = 0.52;
    bat.rotation.z = -Math.PI / 2;
    this.playerBatPivot.add(bat);
    this.scene.add(this.playerBatPivot);
  }

  buildPitcherModeHomeActors() {
    // 投手ガチャ専用：ホームベース上のライバル打者・2分割粉砕対応バット・3Dミット・バックネットスタンド
    this.pitcherHomeGroup = new THREE.Group();

    const backWall = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 7.5, 28, 1, true, -Math.PI * 0.35, Math.PI * 0.70),
      new THREE.MeshLambertMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    backWall.position.set(0, 3.8, -2);
    this.pitcherHomeGroup.add(backWall);

    // ストライクゾーンフレーム
    const sz = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.345, 4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    sz.rotation.z = Math.PI / 4;
    sz.scale.set(0.95, 1.32, 1);
    sz.position.set(0, 0.94, 0.02);
    this.pitcherHomeGroup.add(sz);

    // 3Dキャッチャーミット
    this.mittGroup = new THREE.Group();
    const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 16), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.5 }));
    mitt.scale.set(1.05, 1.15, 0.45);
    this.mittGroup.add(mitt);
    const mRing = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.18, 20), new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide }));
    mRing.position.z = -0.1;
    this.mittGroup.add(mRing);
    this.mittGroup.position.set(0.18, 0.86, 0.58);
    this.pitcherHomeGroup.add(this.mittGroup);

    // ライバル打者＋粉砕対応木製バット
    const rival = new THREE.Group();
    rival.position.set(-0.85, 0, 0.04);
    const rBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 1.38, 12), new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }));
    rBody.position.y = 0.74;
    rival.add(rBody);
    const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), new THREE.MeshLambertMaterial({ color: 0x991b1b }));
    rHead.position.y = 1.58;
    rival.add(rHead);

    this.rivalBatPivot = new THREE.Group();
    this.rivalBatPivot.position.set(0.24, 1.14, -0.04);

    const hMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.020, 0.46, 14), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    hMesh.position.x = 0.23;
    hMesh.rotation.z = -Math.PI / 2;
    this.rivalBatPivot.add(hMesh);

    this.rivalBatBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.024, 0.56, 16), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
    this.rivalBatBarrel.position.x = 0.74;
    this.rivalBatBarrel.rotation.z = -Math.PI / 2;
    this.rivalBatPivot.add(this.rivalBatBarrel);

    rival.add(this.rivalBatPivot);
    this.pitcherHomeGroup.add(rival);
    this.scene.add(this.pitcherHomeGroup);
  }

  buildBallAndTrail() {
    const bc = document.createElement('canvas');
    bc.width = 512; bc.height = 256;
    const bctx = bc.getContext('2d');
    bctx.fillStyle = '#ffffff'; bctx.fillRect(0, 0, 512, 256);
    bctx.strokeStyle = '#dc2626'; bctx.lineWidth = 6;
    bctx.beginPath();
    for (let x = 0; x <= 512; x += 8) {
      const y = 128 + Math.sin((x / 512) * Math.PI * 4) * 58;
      if (x === 0) bctx.moveTo(x, y); else bctx.lineTo(x, y);
    }
    bctx.stroke();

    this.ballGroup = new THREE.Group();
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 32, 32),
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(bc), roughness: 0.35 })
    );
    this.ballGroup.add(this.ballMesh);
    this.scene.add(this.ballGroup);

    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxTrail * 6), 3));
    this.trailMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    this.trailMesh = new THREE.Mesh(tGeo, this.trailMat);
    this.trailMesh.frustumCulled = false;
    this.scene.add(this.trailMesh);
  }

  clearFX() {
    this.trailPts = [];
    if (this.trailMesh) {
      this.trailMesh.geometry.attributes.position.array.fill(0);
      this.trailMesh.geometry.attributes.position.needsUpdate = true;
    }
    [...this.particles, ...this.rings, ...this.shards, ...this.splinters].forEach(o => this.scene.remove(o.mesh));
    this.particles = []; this.rings = []; this.shards = []; this.splinters = [];
    Object.values(this.signboards).forEach(sb => { sb.scr.material.map = sb.nTex; sb.scr.material.needsUpdate = true; });
  }

  pushTrail(pos, width = 0.12, hex = 0x38bdf8) {
    if (!this.trailMesh) return;
    this.trailMat.color.setHex(hex);
    this.trailPts.unshift(pos.clone());
    if (this.trailPts.length > this.maxTrail) this.trailPts.pop();
    if (this.trailPts.length < 2) return;
    const arr = this.trailMesh.geometry.attributes.position.array;
    for (let i = 0; i < this.maxTrail; i++) {
      const p = this.trailPts[Math.min(i, this.trailPts.length - 1)];
      const w = (1 - i / this.maxTrail) * width;
      const idx = i * 6;
      arr[idx] = p.x - w; arr[idx + 1] = p.y; arr[idx + 2] = p.z;
      arr[idx + 3] = p.x + w; arr[idx + 4] = p.y; arr[idx + 5] = p.z;
    }
    this.trailMesh.geometry.attributes.position.needsUpdate = true;
  }

  burst(origin, hex, count = 24, spd = 9, size = 0.22) {
    const geo = new THREE.SphereGeometry(size, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(origin);
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * spd;
      const vel = new THREE.Vector3(Math.cos(a) * s, 2 + Math.random() * s, Math.sin(a) * s);
      this.scene.add(mesh);
      this.particles.push({ mesh, vel, life: 1.0 });
    }
  }

  shockwave(origin, hex, maxS = 9) {
    const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.62, 28), mat);
    mesh.position.copy(origin);
    mesh.lookAt(this.camera.position);
    this.scene.add(mesh);
    this.rings.push({ mesh, mat, maxS, life: 1.0 });
  }

  stepFX(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vel.y -= 12 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.life -= dt * 1.1;
      p.mesh.scale.setScalar(Math.max(0.01, p.life));
      if (p.life <= 0) { this.scene.remove(p.mesh); this.particles.splice(i, 1); }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt * 2.0;
      r.mesh.scale.setScalar(0.5 + (1 - r.life) * r.maxS);
      r.mat.opacity = Math.max(0, r.life);
      if (r.life <= 0) { this.scene.remove(r.mesh); this.rings.splice(i, 1); }
    }
    this.shards.forEach(s => {
      s.vel.y -= 22 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += 6 * dt; s.mesh.rotation.y += 5 * dt;
    });
    this.splinters.forEach(w => {
      w.vel.y -= 13 * dt;
      w.mesh.position.addScaledVector(w.vel, dt);
      w.mesh.rotation.x += 12 * dt; w.mesh.rotation.z -= 14 * dt;
    });
  }

  setupBatterScene(batterSide) {
    if (!this.ok) return;
    this.clearFX();
    this.batterSide = batterSide;
    this.pitcherHomeGroup.visible = false;
    this.moundPitcher.visible = true;
    this.playerBatPivot.visible = true;
    if (batterSide === 'R') {
      this.playerBatPivot.position.set(-0.72, 1.12, 0.15);
      this.playerBatPivot.rotation.set(0.28, -2.1, 0.35);
    } else {
      this.playerBatPivot.position.set(0.72, 1.12, 0.15);
      this.playerBatPivot.rotation.set(0.28, -1.04, -0.35);
    }
    this.camera.position.set(0, 1.38, 3.1);
    this.camera.lookAt(0, 1.2, -18.44);
    this.ballGroup.position.set(-0.2, 1.85, -17.9);
    this.renderer.render(this.scene, this.camera);
  }

  setupPitcherScene(throwHand) {
    if (!this.ok) return;
    this.clearFX();
    this.throwHand = throwHand;
    this.moundPitcher.visible = false;
    this.playerBatPivot.visible = false;
    this.pitcherHomeGroup.visible = true;
    this.rivalBatBarrel.visible = true;
    this.rivalBatPivot.rotation.set(0.2, -1.95, 0.5);

    const hx = throwHand === 'R' ? -0.36 : 0.36;
    this.camera.position.set(hx * 0.6, 1.98, -21.3);
    this.camera.lookAt(0, 0.96, 0.6);
    this.ballGroup.position.set(hx, 1.76, -18.4);
    this.renderer.render(this.scene, this.camera);
  }

  renderApproach(isBatter, progress) {
    if (!this.ok) return;
    this.resize();
    const p = Math.max(0, Math.min(1.35, progress));
    if (isBatter) {
      const pos = new THREE.Vector3(-0.2 * (1 - Math.min(1, p)), 1.85 - 0.73 * p + Math.sin(Math.min(1, p) * Math.PI) * 0.2, -17.9 + 17.9 * p);
      this.ballGroup.position.copy(pos);
      this.ballMesh.rotation.x -= 0.55;
      this.pushTrail(pos, 0.08, 0x38bdf8);
    } else {
      const hx = this.throwHand === 'R' ? -0.36 : 0.36;
      const dip = Math.sin(Math.min(1, p) * Math.PI) * 0.18;
      this.camera.position.set(hx * 0.55, 1.98 - dip * 0.4, -21.3 + Math.min(1, p) * 0.8);
      this.camera.lookAt(0, 0.96, 0.6);
      this.ballGroup.position.set(hx, 1.65 + dip, -18.6 + Math.min(1, p) * 0.8);
      this.ballMesh.rotation.x += 0.25;
    }
    this.renderer.render(this.scene, this.camera);
  }

  async playFoul3D(isBatter, sideSign) {
    if (!this.ok) { await sleep(700); return; }
    this.trailPts = [];
    const start = performance.now();
    await new Promise(res => {
      const step = (now) => {
        const t = Math.min(1, (now - start) / 850);
        if (isBatter) {
          this.playerBatPivot.rotation.y = this.batterSide === 'R' ? -2.1 + Math.min(1, t * 4) * 3.6 : -1.04 - Math.min(1, t * 4) * 3.6;
          const ang = sideSign * (0.88 + t * 0.2);
          const pos = new THREE.Vector3(Math.sin(ang) * 75 * t, 1.1 + 16 * Math.sin(t * Math.PI), -Math.cos(ang) * 75 * t);
          this.ballGroup.position.copy(pos);
          this.camera.lookAt(pos);
          this.pushTrail(pos, 0.1, 0xf59e0b);
        } else {
          const p1 = Math.min(1, t * 2.2);
          if (t < 0.45) {
            const pos = new THREE.Vector3(0, 1.7 - 0.75 * p1, -17.8 + 17.8 * p1);
            this.ballGroup.position.copy(pos);
            this.rivalBatPivot.rotation.y = -1.95 + p1 * 2.0;
          } else {
            const u = (t - 0.45) / 0.55;
            this.ballGroup.position.set(sideSign * 4.5 * u, 0.95 + 4.5 * u, 11 * u);
          }
        }
        this.renderer.render(this.scene, this.camera);
        if (t < 1 && !state.skipRequested) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }

  async playBatterFlight(tier, dir, onTelop) {
    if (!this.ok) { if (onTelop) onTelop(); await sleep(900); return; }
    // スイング
    const sw0 = performance.now();
    await new Promise(r => {
      const s = (now) => {
        const p = Math.min(1, (now - sw0) / 170);
        this.playerBatPivot.rotation.y = this.batterSide === 'R' ? -2.1 + p * 3.7 : -1.04 - p * 3.7;
        this.renderer.render(this.scene, this.camera);
        if (p < 1) requestAnimationFrame(s); else r();
      };
      requestAnimationFrame(s);
    });

    this.playerBatPivot.visible = false;
    this.trailPts = [];
    const col = tier === 4 ? 0xf43f5e : (tier === 3 ? 0xfbbf24 : (tier === 2 ? 0x38bdf8 : 0x34d399));
    this.burst(new THREE.Vector3(0, 1.1, 0), col, 18, 7, 0.1);

    const sb = this.signboards[dir.board] || this.signboards.CF;
    const ang = tier === 4 ? sb.cfg.angle : dir.angle;
    const sinA = Math.sin(ang), cosA = Math.cos(ang);
    const dur = tier >= 3 ? 2250 : 1750;
    const t0 = performance.now();
    let prev = t0, hitEvt = false, telopDone = false;

    await new Promise(res => {
      const loop = (now) => {
        if (state.skipRequested) { res(); return; }
        const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
        const t = Math.min(1, (now - t0) / dur);
        const pos = new THREE.Vector3();

        if (tier === 1) {
          const d = 72 * t;
          const y = t < 0.58 ? 1.1 * (1 - t / 0.58) + Math.sin((t / 0.58) * Math.PI) * 3.4 : 0.16 + Math.abs(Math.sin(t * 14)) * (1 - t) * 1.4;
          pos.set(sinA * d, y, -cosA * d);
          this.camera.position.lerp(new THREE.Vector3(sinA * d * 0.35, 2.5 + t * 2.5, -cosA * d * 0.35 + 8), 0.14);
          this.camera.lookAt(pos);
        } else if (tier === 2) {
          if (t <= 0.72) {
            const u = t / 0.72;
            pos.set(sinA * 121 * u, 1.1 + 2.8 * u + Math.sin(u * Math.PI) * 17, -cosA * 121 * u);
            this.camera.position.lerp(new THREE.Vector3(pos.x * 0.72, Math.max(3, pos.y * 0.75 + 2), pos.z * 0.72 + 16), 0.14);
            this.camera.lookAt(pos);
          } else {
            if (!hitEvt) {
              hitEvt = true;
              sfx.fenceClang(); triggerShake(false);
              const wp = new THREE.Vector3(sinA * 121, 3.9, -cosA * 121);
              this.shockwave(wp, 0x38bdf8, 8);
              this.burst(wp, 0xfde047, 28, 11, 0.2);
            }
            const u = (t - 0.72) / 0.28;
            const d = 121 - u * 13;
            pos.set(sinA * d, Math.max(0.18, 3.9 * (1 - u * 1.3) + Math.abs(Math.sin(u * 6)) * 0.8), -cosA * d);
            this.camera.lookAt(pos);
          }
        } else if (tier === 3) {
          pos.set(sinA * 146 * t, 1.1 + 16 * t + Math.sin(t * Math.PI) * 31, -cosA * 146 * t);
          this.camera.position.lerp(new THREE.Vector3(pos.x * 0.56, Math.max(2.6, pos.y * 0.52 + 2), pos.z * 0.56 + 22), 0.12);
          this.camera.lookAt(pos);
          if (t >= 0.66 && !hitEvt) {
            hitEvt = true; sfx.firework();
            this.burst(new THREE.Vector3(sinA * 140 - 15, 42, -cosA * 140), 0xfbbf24, 40, 18, 0.5);
            this.burst(new THREE.Vector3(sinA * 140 + 15, 45, -cosA * 140), 0xf43f5e, 40, 18, 0.5);
          }
        } else {
          const smashT = 0.72;
          const d = (134 / smashT) * t;
          pos.set(sinA * d, 1.1 + ((22 - 1.1) / smashT) * t + Math.max(0, Math.sin((t / smashT) * Math.PI) * 13), -cosA * d);
          if (t < smashT) {
            this.camera.position.lerp(new THREE.Vector3(pos.x * 0.76, Math.max(3, pos.y * 0.75), pos.z * 0.76 + 18), 0.18);
            this.camera.lookAt(sb.pos);
          } else {
            if (!hitEvt) {
              hitEvt = true;
              sfx.boardSmash(); sfx.firework(); triggerFlash('bg-white'); triggerShake(true);
              sb.scr.material.map = sb.bTex; sb.scr.material.needsUpdate = true;
              this.shockwave(sb.pos, 0xf43f5e, 22);
              this.burst(sb.pos, 0xfde047, 45, 22, 0.45);
              for (let i = 0; i < 28; i++) {
                const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.2), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x38bdf8 : 0xfde047 }));
                m.position.copy(sb.pos).add(new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 7, 1));
                this.scene.add(m);
                this.shards.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * 24, 5 + Math.random() * 14, 8 + Math.random() * 16) });
              }
            }
            this.camera.lookAt(pos);
          }
        }

        if (t >= 0.52 && !telopDone) { telopDone = true; if (onTelop) onTelop(); }
        this.ballGroup.position.copy(pos);
        this.ballMesh.rotation.x -= 0.6;
        this.pushTrail(pos, tier >= 3 ? 0.2 : 0.12, col);
        this.stepFX(dt);
        this.renderer.render(this.scene, this.camera);
        if (t < 1) requestAnimationFrame(loop); else res();
      };
      requestAnimationFrame(loop);
    });
  }

  async playPitcherDelivery(tier, course, onTelop) {
    if (!this.ok) { if (onTelop) onTelop(); await sleep(900); return; }
    const hx = this.throwHand === 'R' ? -0.36 : 0.36;
    const startPos = new THREE.Vector3(hx, 1.74, -17.8);
    const mittPos = new THREE.Vector3(course.x, course.y, 0.55);
    this.mittGroup.position.set(course.x, course.y, 0.58);
    this.trailPts = [];
    sfx.whoosh(tier >= 3);

    const col = tier === 4 ? 0xf43f5e : (tier === 3 ? 0xfbbf24 : (tier === 2 ? 0x38bdf8 : 0x34d399));
    const pDur = tier === 4 ? 520 : (tier === 3 ? 600 : 680);
    const t0 = performance.now();

    await new Promise(res => {
      const step = (now) => {
        if (state.skipRequested) { res(); return; }
        const u = Math.min(1, (now - t0) / pDur);
        const pos = new THREE.Vector3().lerpVectors(startPos, mittPos, u);
        if (tier === 2) pos.x += Math.sin(u * Math.PI) * (this.throwHand === 'R' ? -0.35 : 0.35);
        pos.y += Math.sin(u * Math.PI) * (tier >= 3 ? 0.15 : 0.28);

        this.ballGroup.position.copy(pos);
        this.ballMesh.rotation.x += 0.8;
        this.pushTrail(pos, tier >= 3 ? 0.14 : 0.09, col);

        this.camera.position.set(hx * 0.3 * (1 - u), 1.9 - u * 0.46, -20.5 + u * 15.2);
        this.camera.lookAt(course.x * 0.4, 0.96, 0.55);

        // SSR見逃し三振以外ではライバル打者がスイング始動
        if (tier !== 3 && u > 0.6) {
          this.rivalBatPivot.rotation.y = -1.95 + ((u - 0.6) / 0.4) * 1.85;
        }
        this.renderer.render(this.scene, this.camera);
        if (u < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });

    if (state.skipRequested) return;

    // ミット到達後の4段階演出
    if (tier === 1) {
      sfx.batHit('MISS', 1);
      if (onTelop) onTelop();
      const r0 = performance.now();
      await new Promise(res => {
        const s = (now) => {
          const t = Math.min(1, (now - r0) / 1150);
          const gx = 3.0 * t, gz = -13 * t, gy = 0.16 + Math.abs(Math.sin(t * 14)) * (1 - t) * 0.5;
          this.ballGroup.position.set(gx, gy, gz);
          this.camera.lookAt(gx, 0.4, gz);
          this.renderer.render(this.scene, this.camera);
          if (t < 1 && !state.skipRequested) requestAnimationFrame(s); else res();
        };
        requestAnimationFrame(s);
      });
    } else if (tier === 2) {
      sfx.whiff();
      setTimeout(() => sfx.mittPop(2), 50);
      triggerShake(false);
      this.shockwave(mittPos, 0x38bdf8, 4.5);
      this.burst(mittPos, 0x38bdf8, 20, 7, 0.08);
      if (onTelop) onTelop();
    } else if (tier === 3) {
      sfx.mittPop(3); sfx.firework();
      triggerFlash('bg-yellow-200'); triggerShake(false);
      this.shockwave(mittPos, 0xfbbf24, 8);
      this.burst(mittPos, 0xfde047, 32, 9, 0.1);
      this.burst(new THREE.Vector3(-5, 9, 13), 0xfbbf24, 34, 11, 0.22);
      this.burst(new THREE.Vector3(5, 9, 13), 0x38bdf8, 34, 11, 0.22);
      if (onTelop) onTelop();
    } else {
      // UR：165km/h ライバル木製バット粉砕＆木片飛散！
      sfx.batShatter(); sfx.firework();
      triggerFlash('bg-white'); triggerShake(true);
      this.rivalBatBarrel.visible = false;
      const bp = new THREE.Vector3(-0.12, 1.08, 0.02);
      const barrelChunk = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.024, 0.54, 14), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
      barrelChunk.position.copy(bp);
      this.scene.add(barrelChunk);
      this.splinters.push({ mesh: barrelChunk, vel: new THREE.Vector3(2.6, 5.2, -2.5) });
      for (let i = 0; i < 22; i++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.18, 0.025), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf59e0b : 0xfef3c7 }));
        sp.position.copy(bp);
        this.scene.add(sp);
        this.splinters.push({ mesh: sp, vel: new THREE.Vector3((Math.random() - 0.3) * 7, 2 + Math.random() * 6, (Math.random() - 0.5) * 6) });
      }
      this.shockwave(mittPos, 0x38bdf8, 11);
      this.shockwave(bp, 0xf43f5e, 7);
      this.burst(mittPos, 0x38bdf8, 38, 11, 0.11);
      this.burst(new THREE.Vector3(0, 10, 14), 0xfde047, 42, 13, 0.25);
      if (onTelop) onTelop();
    }

    if (tier >= 2) {
      const a0 = performance.now();
      let prev = a0;
      await new Promise(res => {
        const after = (now) => {
          if (state.skipRequested) { res(); return; }
          const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
          const t = Math.min(1, (now - a0) / 1350);
          if (tier !== 3) this.rivalBatPivot.rotation.y = Math.min(1.65, 0.1 + t * 3.8);
          this.ballGroup.position.copy(mittPos);
          this.stepFX(dt);
          this.renderer.render(this.scene, this.camera);
          if (t < 1) requestAnimationFrame(after); else res();
        };
        requestAnimationFrame(after);
      });
    }
  }
}

let stadium = null;

/* =========================================================================
   5. タイミング判定・ファウル粘り・ルーレット・143試合シミュレーション
   ========================================================================= */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function showScreen(id) {
  ['screenSetup', 'screen3D', 'screenBoard', 'screenResult'].forEach(s => {
    const el = document.getElementById(s);
    if (el) el.classList.toggle('hidden', s !== id);
  });
  // 演出の間は説明の文を出さず、画面のいちばん上から見せる
  const about = document.getElementById('gachaAbout');
  if (about) about.classList.toggle('hidden', id === 'screen3D' || id === 'screenBoard');
  window.scrollTo(0, 0);
}

function triggerFlash(cls = 'bg-white') {
  const el = document.getElementById('flashOverlay');
  el.className = `fixed inset-0 ${cls} pointer-events-none opacity-80 transition-opacity duration-200 z-50`;
  setTimeout(() => el.classList.replace('opacity-80', 'opacity-0'), 65);
}

function triggerShake(mega = false) {
  const st = document.getElementById('appStage');
  st.classList.remove('shake-active', 'mega-shake-active');
  void st.offsetWidth;
  st.classList.add(mega ? 'mega-shake-active' : 'shake-active');
}

function evaluateTap(isBatter, delta, handSide, canFoul, isTimeout) {
  if (isTimeout) {
    return isBatter
      ? { foul: false, rule: TIMING_RULES.MISS, dir: handSide === 'R' ? FAIR_DIRS.RF : FAIR_DIRS.LF, label: 'MISS（振り遅れ）' }
      : { foul: false, rule: TIMING_RULES.MISS, course: PITCH_COURSES.HIGH_BALL, label: 'MISS（高めに浮いた）' };
  }

  // 極端な早遅タップ時は1回だけドラマチックなファウル打ち直し！
  if (canFoul && (delta < -0.33 || delta > 0.31)) {
    const early = delta < 0;
    const sign = handSide === 'R' ? (early ? -1 : 1) : (early ? 1 : -1);
    return {
      foul: true,
      sign,
      desc: isBatter
        ? (early ? '引っ張りすぎてファウルゾーンへ切れた！仕切り直してもう1球！' : '食らいついてファウルカット！粘って次の球へ！')
        : '相手打者がファウルチップで粘った！勝負のもう1球！'
    };
  }

  const ad = Math.abs(delta);
  const rule = ad <= 0.085 ? TIMING_RULES.PERFECT : (ad <= 0.19 ? TIMING_RULES.GREAT : (ad <= 0.31 ? TIMING_RULES.GOOD : TIMING_RULES.MISS));

  if (isBatter) {
    let z = delta < -0.19 ? 0 : (delta < -0.065 ? 1 : (delta <= 0.065 ? 2 : (delta <= 0.19 ? 3 : 4)));
    const mapR = [FAIR_DIRS.LF, FAIR_DIRS.LCF, FAIR_DIRS.CF, FAIR_DIRS.RCF, FAIR_DIRS.RF];
    const mapL = [FAIR_DIRS.RF, FAIR_DIRS.RCF, FAIR_DIRS.CF, FAIR_DIRS.LCF, FAIR_DIRS.LF];
    const dir = handSide === 'R' ? mapR[z] : mapL[z];
    return { foul: false, rule, dir, label: `${rule.short} ｜ ${dir.name}方向` };
  } else {
    const flip = handSide === 'L' ? -1 : 1;
    const base = ad <= 0.085 ? PITCH_COURSES.OUT_LOW : (delta < 0 ? PITCH_COURSES.OUT_HIGH : (delta <= 0.22 ? PITCH_COURSES.IN_CORNER : PITCH_COURSES.HIGH_BALL));
    const course = { name: base.name, x: base.x * flip, y: base.y };
    return { foul: false, rule, course, label: `${rule.short} ｜ ${course.name}` };
  }
}

/* =========================================================================
   パチンコ演出ディレクター（先読み時間帯・ボタン色変化・スイングカットイン・群予告・次回予告）
   ※抽選結果自体は既存ロジック100%そのまま。事前抽選された内容＆リクエスト結果と矛盾しない信頼度で演出を選択！
   ========================================================================= */
const PACHI_BTN_STYLES = {
  blue:    { cls: 'pachi-btn-blue',    tag: 'BLUE',    jp: '青' },
  green:   { cls: 'pachi-btn-green',   tag: 'GREEN',   jp: '緑' },
  red:     { cls: 'pachi-btn-red',     tag: 'RED',     jp: '赤' },
  gold:    { cls: 'pachi-btn-gold',    tag: 'GOLD',    jp: '金（激熱）' },
  rainbow: { cls: 'pachi-btn-rainbow', tag: 'RAINBOW', jp: '虹（超激熱）' }
};

// 事前抽選（preRoll）から「時間帯（デーゲーム／夕暮れ／ナイター）」と「スイングボタン先読み色」を決定
function planPreReadPachinkoFX(preRoll) {
  const lv = preRoll.baseRarity.level; // 0:N, 1:R, 2:SR, 3:SSR, 4:UR
  const u = Math.random();

  // 1) 時間帯：普段はデーゲーム（昼）。高レア素体や好機時ほどナイターになりやすい（ナイター＝いつもよりちょっと熱い！）
  let timeMode = 'day';
  if (lv >= 4) {
    timeMode = u < 0.82 ? 'night' : 'sunset';
  } else if (lv === 3) {
    timeMode = u < 0.58 ? 'night' : (u < 0.78 ? 'sunset' : 'day');
  } else if (lv === 2) {
    timeMode = u < 0.28 ? 'night' : (u < 0.44 ? 'sunset' : 'day');
  } else {
    // N・Rでも「ナイターだからリクエストワンチャンあるかも！」と思わせる適度な先読み割合（約14%）
    timeMode = u < 0.14 ? 'night' : (u < 0.22 ? 'sunset' : 'day');
  }

  // 2) アクションボタン初期色と「投球途中の色昇格（青→赤、赤→金など）」計画
  // 普段は赤ベースや青・緑が混ざり、SSR/UR時は金や虹への昇格が発生しやすい
  let startColor = 'red';
  let upgradeTo = null;
  const r = Math.random();

  if (lv >= 4) {
    // UR素体：高確率で金・虹へ変化！たまに赤のまま矛盾当たりも残す
    if (r < 0.35) { startColor = 'red'; upgradeTo = 'rainbow'; }
    else if (r < 0.72) { startColor = 'red'; upgradeTo = 'gold'; }
    else if (r < 0.88) { startColor = 'gold'; upgradeTo = 'rainbow'; }
    else { startColor = 'red'; }
  } else if (lv === 3) {
    // SSR素体
    if (r < 0.34) { startColor = 'red'; upgradeTo = 'gold'; }
    else if (r < 0.58) { startColor = 'green'; upgradeTo = 'red'; }
    else if (r < 0.85) { startColor = 'red'; }
    else { startColor = 'gold'; }
  } else if (lv === 2) {
    // SR素体
    if (r < 0.28) { startColor = 'blue'; upgradeTo = 'red'; }
    else if (r < 0.55) { startColor = 'green'; }
    else { startColor = 'red'; }
  } else {
    // N / R素体（普段は赤中心、たまに青・緑）
    if (r < 0.28) startColor = 'blue';
    else if (r < 0.48) startColor = 'green';
    else startColor = 'red';
  }

  // 3) 保留玉（HOLDボール）の初期色と、投球中の「保留変化（白→赤、青→金など）」計画
  let holdStart = 'white';
  let holdUpgrade = null;
  const hr = Math.random();
  if (lv >= 4) {
    holdStart = hr < 0.45 ? 'blue' : 'red';
    holdUpgrade = hr < 0.42 ? 'rainbow' : 'gold';
  } else if (lv === 3) {
    holdStart = hr < 0.5 ? 'white' : 'green';
    holdUpgrade = hr < 0.52 ? 'gold' : 'red';
  } else if (lv === 2) {
    holdStart = 'white';
    holdUpgrade = hr < 0.65 ? 'red' : 'green';
  } else {
    holdStart = hr < 0.72 ? 'white' : 'blue';
    if (hr > 0.88) holdUpgrade = 'green';
  }

  return { timeMode, startColor, upgradeTo, holdStart, holdUpgrade };
}

function applyHoldBallUI(colorKey, animatePop = false) {
  const el = document.getElementById('holdBallMain');
  if (!el) return;
  ['hold-white', 'hold-blue', 'hold-green', 'hold-red', 'hold-gold', 'hold-rainbow', 'pachi-hold-pop', 'pachi-hold-hot'].forEach(c => el.classList.remove(c));
  el.classList.add(`hold-${colorKey || 'white'}`);
  if (colorKey === 'red' || colorKey === 'gold' || colorKey === 'rainbow') {
    el.classList.add('pachi-hold-hot');
  }
  if (animatePop) {
    void el.offsetWidth;
    el.classList.add('pachi-hold-pop');
  }
  el.textContent = colorKey === 'rainbow' ? '🌈' : (colorKey === 'gold' ? '🔥' : '⚾');
}

function setPachiFrameGlow(tierKey) {
  const z1 = document.getElementById('actionTapZone');
  const z2 = document.querySelector('#screenBoard .scout-clipboard');
  [z1, z2].forEach(el => {
    if (!el) return;
    el.classList.remove('pachi-frame-red', 'pachi-frame-gold', 'pachi-frame-rainbow');
    if (tierKey === 'red') el.classList.add('pachi-frame-red');
    else if (tierKey === 'gold') el.classList.add('pachi-frame-gold');
    else if (tierKey === 'rainbow') el.classList.add('pachi-frame-rainbow');
  });
}

function resetPatoLamps() {
  ['hudPatoLamp', 'boardPatoLamp'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('is-lit');
  });
}

// ★ 一発告知「キュイーン！！」点灯（リクエスト成功またはUR確定のときだけ鳴る脳汁確定告知！）
function triggerKyuinPatoLamp() {
  ['hudPatoLamp', 'boardPatoLamp'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('is-lit');
  });
  sfx.kyuin();
  triggerFlash('bg-white');
  triggerShake(true);
}

function applyActionBtnColor(btn, colorKey, baseLabel, animateUp = false) {
  if (!btn) return;
  Object.values(PACHI_BTN_STYLES).forEach(s => btn.classList.remove(s.cls));
  btn.classList.remove('bg-red-600', 'pachi-btn-up');
  const st = PACHI_BTN_STYLES[colorKey] || PACHI_BTN_STYLES.red;
  btn.classList.add(st.cls);
  if (animateUp) {
    void btn.offsetWidth;
    btn.classList.add('pachi-btn-up');
  }
  if (colorKey === 'gold' || colorKey === 'rainbow') {
    btn.textContent = `🔥 ${baseLabel}【${st.jp}】`;
  } else {
    btn.textContent = baseLabel;
  }
}

function updateTimeSlotHUD(timeMode) {
  const badge = document.getElementById('hudTimeBadge');
  const wrap = document.getElementById('hudTimeSlotWrap');
  if (!badge || !wrap) return;
  if (timeMode === 'night') {
    badge.textContent = '🌃 ナイター（好機!）';
    badge.className = 'text-[11px] sm:text-xs font-black text-yellow-300 whitespace-nowrap';
    wrap.className = 'led-board px-2.5 py-1.5 rounded-xl border border-yellow-400/80';
  } else if (timeMode === 'sunset') {
    badge.textContent = '🌇 夕暮れ（ざわ…）';
    badge.className = 'text-[11px] sm:text-xs font-black text-amber-300 whitespace-nowrap';
    wrap.className = 'led-board px-2.5 py-1.5 rounded-xl border border-amber-400/70';
  } else {
    badge.textContent = '☀️ デーゲーム';
    badge.className = 'text-[11px] sm:text-xs font-black text-sky-300 whitespace-nowrap';
    wrap.className = 'led-board px-2.5 py-1.5 rounded-xl border border-sky-400/50';
  }
}

// タップ直後〜スイング/投球の瞬間に割り込む「カットイン（色×選手ランク）」「群予告」を決定＆再生
async function playPostTapPachinkoFX(player) {
  if (state.skipRequested) return;
  const isBatter = player.mode === 'batter';
  const finalLv = player.finalPlay.level; // 0:N, 1:R, 2:SR, 3:SSR, 4:UR
  const hasWinReq = player.upgraded;      // リクエスト成功確定か
  const reqCount = player.upgradedIdx.length;
  const hasAnyReq = !!(player.request && player.request.show);
  const bestPart = player.finalParts.slice().sort((a, b) => b.val - a.val)[0];

  // 期待度スコア（0〜4）を算出して「ハズレなのに金・虹が出る」ガセを防ぎつつ、熱い時だけ脳汁演出を出す
  let heat = 0;
  if (finalLv >= 4 || reqCount >= 2 || (player.request && player.request.color === 'rainbow')) heat = 4; // 虹・超激熱クラス
  else if (finalLv === 3 || hasWinReq) heat = 3; // 金〜強赤クラス
  else if (finalLv === 2 || hasAnyReq || player.tap.rule.code === 'PERFECT') heat = 2; // 赤・チャンスクラス
  else if (player.tap.rule.code === 'GREAT') heat = 1; // 緑クラス
  else heat = 0; // 青・通常クラス

  // カットイン発生判定（毎回全部出るとくどいので、通常時は45%で軽めカットイン、中〜激熱時は高確率〜確定で発生）
  const cutinRoll = Math.random();
  const shouldShowCutin = heat >= 3 ? true : (heat === 2 ? cutinRoll < 0.85 : (heat === 1 ? cutinRoll < 0.58 : cutinRoll < 0.36));

  if (shouldShowCutin && !state.skipRequested) {
    let cKey = 'blue';
    if (heat === 4) cKey = Math.random() < 0.62 ? 'rainbow' : 'gold';
    else if (heat === 3) cKey = Math.random() < 0.58 ? 'gold' : 'red';
    else if (heat === 2) cKey = Math.random() < 0.72 ? 'red' : 'green';
    else if (heat === 1) cKey = Math.random() < 0.65 ? 'green' : 'blue';
    else cKey = 'blue';

    // カットインに登場するキャラ（継承した実在選手名やレジェンドOB/MLB組と連動させると熱い！）
    const isLegendTeam = bestPart && (bestPart.team.includes('OB') || bestPart.team.includes('MLB'));
    let charTitle = '';
    let avatar = isBatter ? '⚾' : '🔥';
    let quote = '';
    let expectLabel = '';

    if (cKey === 'rainbow') {
      avatar = '🌈';
      charTitle = `伝説降臨：${bestPart.name}`;
      quote = isBatter ? '「この一振り、歴史に刻め――！！」' : '「魂のストレートで粉砕せよ――！！」';
      expectLabel = '超激熱!! 覚醒濃厚!?';
    } else if (cKey === 'gold') {
      avatar = isLegendTeam ? '👑' : '⚡';
      charTitle = `${isLegendTeam ? 'レジェンド' : '超一流'}：${bestPart.name}`;
      quote = isBatter ? '「迷わず振り抜け！特大アーチの予感だ！！」' : '「ミットを突き破れ！渾身の勝負球！！」';
      expectLabel = '激アツ!! 大チャンス!';
    } else if (cKey === 'red') {
      avatar = '🔥';
      charTitle = `主力参戦：${bestPart.name}`;
      quote = isBatter ? '「甘い球は逃すな！スタンドへ運べ！」' : '「コーナーいっぱいに投げ込め！！」';
      expectLabel = 'チャンスUP!!';
    } else if (cKey === 'green') {
      avatar = isBatter ? '🏏' : '🧤';
      charTitle = `先発メンバー声援`;
      quote = isBatter ? '「タイミング合ってるぞ！食らいつけ！」' : '「テンポよく投げ込んでいこう！」';
      expectLabel = '期待度 中';
    } else {
      avatar = '📣';
      charTitle = 'ベンチからの声援';
      quote = isBatter ? '「まずはセンター返しでいこう！」' : '「低めを意識して丁寧に！」';
      expectLabel = '期待度 小';
    }

    const ov = document.getElementById('swingCutinOverlay');
    const band = document.getElementById('swingCutinBand');
    { const fig = document.getElementById('swingCutinFigure');
      fig.src = isBatter ? 'images/gacha/cutin-batter.webp' : 'images/gacha/cutin-pitcher.webp';
      fig.style.setProperty('--fig-glow', { blue: '#38bdf8', green: '#34d399', red: '#ef4444', gold: '#fde047', rainbow: '#f472b6' }[cKey] || '#ef4444');
      fig.classList.toggle('is-rainbow', cKey === 'rainbow'); }
    document.getElementById('swingCutinTierChip').textContent = `${cKey.toUpperCase()} CUT-IN`;
    document.getElementById('swingCutinExpectChip').textContent = expectLabel;
    document.getElementById('swingCutinCharName').textContent = charTitle;
    document.getElementById('swingCutinQuote').textContent = quote;
    document.getElementById('swingCutinRightStamp').textContent =
      cKey === 'rainbow' ? 'LEGEND!!' : (cKey === 'gold' ? 'GEKIATSU!!' : (cKey === 'red' ? 'CHANCE!!' : 'GO!!'));

    band.className = `pachi-swing-band pachi-band-${cKey}`;
    // ★ 試し版15では 0.86 秒で消えて文字が読めなかった。金・虹は長めに見せる
    const cutinMs = (cKey === 'gold' || cKey === 'rainbow') ? 2500 : 2100;
    band.style.setProperty('--cutin-ms', cutinMs + 'ms');
    if (state.fxLog) state.fxLog.cutinColor = cKey;
    // ★ 金・虹カットイン発生で台枠が発光し、BGMが激熱リーチ曲へ「楽曲変化」！！
    if (cKey === 'rainbow') {
      setPachiFrameGlow('rainbow');
      bgm.play('gekiatsu_reach', { toast: true, customSub: '🌈 RAINBOW CUT-IN // 超激熱楽曲変化!!' });
    } else if (cKey === 'gold') {
      setPachiFrameGlow('gold');
      bgm.play('gekiatsu_reach', { toast: true, customSub: '🔥 GOLD CUT-IN // 激熱楽曲変化!!' });
    } else if (cKey === 'red') {
      setPachiFrameGlow('red');
      if (bgm.currentKey === 'day_normal') {
        bgm.play('night_chance', { toast: true, customSub: '⚡ CHANCE UP // 応援歌ヒートアップ!!' });
      }
    }

    ov.classList.remove('hidden');
    sfx.swingCutin(cKey);
    if (cKey === 'gold' || cKey === 'rainbow') triggerFlash('bg-yellow-200');

    // ★ リクエスト覚醒またはUR確定時の一部（約45%）で、カットイン中に突然「キュイーン!!」一発告知パトランプが炸裂！
    if ((player.upgraded || player.finalPlay.level >= 4) && (cKey === 'rainbow' || (cKey === 'gold' && Math.random() < 0.45))) {
      setTimeout(() => { if (!state.skipRequested) triggerKyuinPatoLamp(); }, 420);
    }

    await sleep(cutinMs);
    ov.classList.add('hidden');
  }

  // 群予告（パチンコ王道の激アツ演出：heat >= 3 のとき高確率で画面を横切る！）
  const shouldShowMure = !state.skipRequested && (
    (heat === 4 && Math.random() < 0.78) ||
    (heat === 3 && Math.random() < 0.48)
  );
  if (shouldShowMure) {
    if (state.fxLog) state.fxLog.mure = true;
    await playMureFlockFX(player, heat);
  }
}

async function playMureFlockFX(player, heat) {
  const ov = document.getElementById('mureFlockOverlay');
  const box = document.getElementById('mureUnitsContainer');
  const banner = document.getElementById('mureBannerTop');
  if (!ov || !box) return;
  box.innerHTML = '';
  // いつもは球場のいろいろな色。いちばん熱いとき（heat 4）は金と虹の風船が混ざる
  const colors = heat >= 4
    ? ['#fde047', '#facc15', '#f59e0b', '#ffffff', '#f472b6', '#38bdf8', '#a855f7', '#34d399']
    : ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#ec4899', '#ffffff', '#a855f7'];
  banner.innerHTML = `<span class="inline-block px-4 py-1 rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-slate-950 font-black text-xs sm:text-sm tracking-widest shadow-2xl border-2 border-white">
    🎈 ジェット風船が舞い上がった！！${heat >= 4 ? ' 激アツ！！' : ''}
  </span>`;
  // 上がる高さは球場の枠の高さに合わせる（画面の高さで決めると、一瞬で枠の外に抜けてしまった）
  box.style.setProperty('--h', `${Math.max(320, ov.clientHeight || box.clientHeight || 460) + 120}px`);
  const count = 46;
  const rnd = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < count; i++) {
    const b = document.createElement('div');
    b.className = 'pachi-balloon';
    b.style.left = `${(i / count) * 100 + rnd(-2, 2)}%`;
    b.style.setProperty('--bc', colors[i % colors.length]);
    b.style.setProperty('--dx1', `${rnd(-30, 30)}px`);
    b.style.setProperty('--dx2', `${rnd(-60, 60)}px`);
    b.style.setProperty('--dx3', `${rnd(-90, 90)}px`);
    b.style.setProperty('--r0', `${rnd(-25, 25)}deg`);
    b.style.setProperty('--r1', `${rnd(-25, 25)}deg`);
    b.style.setProperty('--dur', `${rnd(2.4, 3.1).toFixed(2)}s`);
    b.style.animationDelay = `${rnd(0, 0.6).toFixed(2)}s`;
    box.appendChild(b);
  }
  if (bgm.currentKey !== 'gekiatsu_reach') {
    bgm.play('gekiatsu_reach', { toast: true, customSub: '🎈 群予告発生!! // 激熱楽曲変化!!' });
  }
  setPachiFrameGlow(heat >= 4 ? 'rainbow' : 'gold');
  ov.classList.remove('hidden');
  sfx.mureRush();
  await sleep(3200);
  ov.classList.add('hidden');
  box.innerHTML = '';
}

// ★ 進路決定・進学・社会人・ドラフト会議開幕の映画風『次回予告』トランジション演出！
async function playStoryTransitionPreview({ topBar = 'NEXT CHAPTER PREVIEW', kicker = '― 次 回 予 告 ―', subLead, mainTitle, footerTag, bgmKey = null, bgmToastSub = '', duration = 2450 }) {
  const ov = document.getElementById('jikaiPreviewOverlay');
  const card = document.getElementById('jikaiCardBody');
  const topEl = document.getElementById('jikaiTopBarLabel');
  const kickEl = document.getElementById('jikaiHeaderKicker');
  const subEl = document.getElementById('jikaiSubLead');
  const mainEl = document.getElementById('jikaiMainTitle');
  const footEl = document.getElementById('jikaiFooterTag');
  if (!ov || !card) return;

  if (topEl) topEl.textContent = topBar;
  if (kickEl) kickEl.textContent = kicker;
  if (subEl) subEl.textContent = subLead;
  if (mainEl) mainEl.textContent = mainTitle;
  if (footEl) footEl.textContent = footerTag;

  card.classList.remove('jikai-card-anim');
  void card.offsetWidth;
  card.classList.add('jikai-card-anim');

  ov.classList.remove('ov-hidden');
  ov.classList.add('ov-active');
  let skipped = false;
  try {
    bgm.duck(duration);
    sfx.puchun();
    setTimeout(() => { if (!skipped) sfx.jikaiPreview(); }, 200);
    const skipBtn = document.getElementById('jikaiSkipBtn');
    await Promise.race([
      sleep(duration),
      new Promise(r => {
        if (skipBtn) skipBtn.onclick = () => { skipped = true; r(); };
      })
    ]);
    if (skipBtn) skipBtn.onclick = null;
  } finally {
    ov.classList.remove('ov-active');
    ov.classList.add('ov-hidden');
    if (bgmKey) {
      bgm.play(bgmKey, { toast: !!bgmToastSub, customSub: bgmToastSub || undefined });
    }
  }
}

// パチンコ王道『次回予告』演出（リクエスト成功時やUR誕生時など、激アツ展開の直前に暗転して映画予告風に告知！）
async function maybePlayJikaiPreviewFX(player) {
  if (state.skipRequested) return;
  const isUR = player.finalPlay.level >= 4;
  const isWinReq = player.upgraded;
  const isTwoUp = player.upgradedIdx.length >= 2;

  // 激アツ時のみ発生（リクエスト成功時の58%、2枚覚醒やURなら82%で発生。ガセなしの高信頼度演出！）
  let rate = 0;
  if (isUR || isTwoUp) rate = 0.82;
  else if (isWinReq) rate = 0.58;
  else if (player.finalPlay.level === 3) rate = 0.28;

  if (rate <= 0 || Math.random() >= rate) return;

  const ov = document.getElementById('jikaiPreviewOverlay');
  const card = document.getElementById('jikaiCardBody');
  const subEl = document.getElementById('jikaiSubLead');
  const mainEl = document.getElementById('jikaiMainTitle');
  const footEl = document.getElementById('jikaiFooterTag');
  if (!ov || !card) return;

  if (isTwoUp) {
    subEl.textContent = 'ベンチから飛び出す監督！覆る判定、二人の伝説が同時に目覚める――';
    mainEl.textContent = '『審判団、衝撃の2枚同時覚醒！』';
    footEl.textContent = 'NEXT // DOUBLE OVER-TURN CONFIRMED!?';
  } else if (isWinReq) {
    subEl.textContent = '際どい判定に球場騒然！光学4倍ズームが映し出す真実とは――';
    mainEl.textContent = '『リクエスト要求！奇跡の逆転判定！』';
    footEl.textContent = 'NEXT // MANAGER CHALLENGE REACH!!';
  } else if (isUR) {
    subEl.textContent = '時代と海を越えて集いし至高の才能、100人に1人の怪物が生まれる――';
    mainEl.textContent = `『伝説降臨！${player.name}、覚醒！』`;
    footEl.textContent = 'NEXT // UR LEGEND ARRIVAL!!';
  } else {
    subEl.textContent = '電光掲示板に刻まれる黄金の輝き、球界を揺るがす超新星――';
    mainEl.textContent = `『主力集結！${player.epithet}！』`;
    footEl.textContent = 'NEXT // HIGH RARITY CHANCE!!';
  }

  card.classList.remove('jikai-card-anim');
  void card.offsetWidth;
  card.classList.add('jikai-card-anim');

  if (state.fxLog) state.fxLog.jikai = true;
  ov.classList.remove('ov-hidden');
  ov.classList.add('ov-active');
  try {
    bgm.duck(2500);
    sfx.puchun();
    setTimeout(() => { if (!state.skipRequested) sfx.jikaiPreview(); }, 220);
    // 文字を読めるよう少し長く。上の「演出を飛ばす」でいつでも抜けられる
    const skipBtn = document.getElementById('jikaiSkipBtn');
    await Promise.race([sleep(2600), new Promise(r => { if (skipBtn) skipBtn.onclick = r; })]);
    if (skipBtn) skipBtn.onclick = null;
  } finally {
    ov.classList.remove('ov-active');
    ov.classList.add('ov-hidden');
    if (!state.skipRequested) {
      setPachiFrameGlow(isUR || isTwoUp ? 'rainbow' : 'gold');
      bgm.play('gekiatsu_reach', { toast: true, customSub: '🎬 次回予告発展!! // 激熱リーチBGM突入!!' });
    }
  }
}

async function run3DInteractivePhase(preRoll, handInfo) {
  showScreen('screen3D');
  await sleep(25);
  if (!stadium) stadium = new DualStadium3D('threeContainer');
  stadium.init();

  const isBatter = state.mode === 'batter';
  const handSide = isBatter ? handInfo.batterSide : handInfo.throwHand;

  // パチンコ先読み計画（普段はデーゲーム、ナイターならチャンス！＋保留玉＆ボタン色変化＋初期BGM）
  resetPatoLamps();
  setPachiFrameGlow(null);
  const pachiPlan = planPreReadPachinkoFX(preRoll);
  preRoll.pachiPlan = pachiPlan;
  if (state.fxLog) state.fxLog.timeMode = pachiPlan.timeMode;
  stadium.setTimeOfDay(pachiPlan.timeMode);
  updateTimeSlotHUD(pachiPlan.timeMode);
  applyHoldBallUI(pachiPlan.holdStart, false);

  // ★ ナイター突入時は最初からチャンスBGMへ楽曲変化！（デーゲームは通常マーチ、夕暮れもチャンス曲）
  if (pachiPlan.timeMode === 'night') {
    setPachiFrameGlow('red');
    bgm.play('night_chance', { toast: true, customSub: '🌃 ナイター突入!! // 先読み楽曲変化!!' });
  } else if (pachiPlan.timeMode === 'sunset') {
    bgm.play('night_chance', { toast: true, customSub: '🌇 夕暮れスタジアム // チャンスBGM' });
  } else {
    bgm.play('day_normal', { toast: false });
  }

  document.getElementById('hudSpeedLabel').textContent = isBatter ? 'PITCH SPEED' : 'MAX VELOCITY';
  const baseBtnLabel = isBatter ? 'タップでスイング' : 'タップで投げる';
  applyActionBtnColor(document.getElementById('actionTriggerBtn'), pachiPlan.startColor, baseBtnLabel, false);
  document.getElementById('hudGuideText').textContent = isBatter
    ? (handSide === 'R' ? '右打席：早め＝レフト ／ 真芯＝センター ／ 遅め＝ライト' : '左打席：早め＝ライト ／ 真芯＝センター ／ 遅め＝レフト')
    : (handSide === 'R' ? '右投げ：早め＝外角 ／ ジャスト＝外角低めビタビタ ／ 遅め＝内角' : '左投げ：早め＝外角 ／ ジャスト＝外角低めビタビタ ／ 遅め＝内角');

  document.getElementById('gaugeLeftText').textContent = isBatter ? '◀ 早め:引張' : '◀ 早め:外角';
  document.getElementById('gaugeRightText').textContent = isBatter ? '遅め:流し ▶' : '遅め:内角 ▶';

  let fouledOnce = false;
  while (true) {
    document.getElementById('hudPitchNum').textContent = fouledOnce ? '2球目 (粘り)' : '1球目';
    const res = await runSingleAttempt(isBatter, handSide, preRoll.pitchSpeed, !fouledOnce, preRoll.pachiPlan);
    if (state.skipRequested || !res.foul) return res;

    fouledOnce = true;
    // ★ パチンコの「擬似連（もう1球粘り）」らしく、ファウル後の2球目はBGMや保留が1段階ヒートアップすることも！
    if (bgm.currentKey === 'day_normal') {
      bgm.play('night_chance', { toast: true, customSub: '⚾ 粘りの2球目（擬似連）!! // 応援歌チェンジ!!' });
    }
    document.getElementById('foulDescText').textContent = res.desc;
    document.getElementById('foulPopup').classList.remove('hidden');
    document.getElementById('actionTriggerBtn').classList.add('hidden');
    sfx.foul();
    await stadium.playFoul3D(isBatter, res.sign);
    await sleep(450);
    document.getElementById('foulPopup').classList.add('hidden');
  }
}

function runSingleAttempt(isBatter, handSide, speed, canFoul, pachiPlan) {
  if (isBatter) { stadium.setupBatterScene(handSide); sfx.whoosh(false); }
  else { stadium.setupPitcherScene(handSide); }

  const tapZone = document.getElementById('actionTapZone');
  const btn = document.getElementById('actionTriggerBtn');
  const hudLayer = document.getElementById('timingHudLayer');
  const ring = document.getElementById('approachRingCircle');
  const dot = document.getElementById('timingCursorDot');
  const speedVal = document.getElementById('hudSpeedVal');

  document.getElementById('timingJudgePopup').classList.add('hidden');
  document.getElementById('playTelopOverlay').classList.add('hidden');
  const baseBtnLabel = isBatter ? 'タップでスイング' : 'タップで投げる';
  if (pachiPlan) {
    applyActionBtnColor(btn, pachiPlan.startColor, baseBtnLabel, false);
    applyHoldBallUI(pachiPlan.holdStart, false);
  }
  let btnUpgraded = false;
  let holdUpgraded = false;
  hudLayer.classList.remove('hidden');
  btn.classList.remove('hidden');
  speedVal.textContent = '--- km/h';

  const t0 = performance.now();
  const sweetMs = 1320, limitMs = 1820;

  return new Promise(resolve => {
    let done = false;
    const cleanup = () => {
      if (state.activeRAF) cancelAnimationFrame(state.activeRAF);
      tapZone.removeEventListener('pointerdown', onTap);
      btn.removeEventListener('pointerdown', onBtn);
      window.removeEventListener('keydown', onKey);
    };
    const finish = (timeout = false) => {
      if (done) return;
      done = true; cleanup();
      const p = state.skipRequested ? 1.0 : ((performance.now() - t0) / sweetMs);
      speedVal.textContent = `${speed} km/h`;
      hudLayer.classList.add('hidden');
      resolve(evaluateTap(isBatter, p - 1.0, handSide, canFoul, timeout));
    };
    const onTap = (e) => { e.preventDefault(); finish(false); };
    const onBtn = (e) => { e.preventDefault(); e.stopPropagation(); finish(false); };
    const onKey = (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); finish(false); } };

    tapZone.addEventListener('pointerdown', onTap);
    btn.addEventListener('pointerdown', onBtn);
    window.addEventListener('keydown', onKey);

    const tick = (now) => {
      if (done) return;
      if (state.skipRequested) { finish(false); return; }
      const el = now - t0;
      if (el >= limitMs) { finish(true); return; }
      if (isBatter && el > 380) speedVal.textContent = `${speed} km/h`;
      if (!holdUpgraded && pachiPlan && pachiPlan.holdUpgrade && el > 340) {
        holdUpgraded = true;
        applyHoldBallUI(pachiPlan.holdUpgrade, true);
        const hLv = { green: 1, red: 2, gold: 3, rainbow: 4 }[pachiPlan.holdUpgrade] || 1;
        sfx.holdUp(hLv);
        if (hLv >= 3) setPachiFrameGlow(pachiPlan.holdUpgrade === 'rainbow' ? 'rainbow' : 'gold');
      }
      if (!btnUpgraded && pachiPlan && pachiPlan.upgradeTo && el > 560) {
        btnUpgraded = true;
        applyActionBtnColor(btn, pachiPlan.upgradeTo, baseBtnLabel, true);
        const lvMap = { green: 1, red: 2, gold: 3, rainbow: 4 };
        sfx.btnLevelUp(lvMap[pachiPlan.upgradeTo] || 2);
        if (pachiPlan.upgradeTo === 'gold' || pachiPlan.upgradeTo === 'rainbow') {
          setPachiFrameGlow(pachiPlan.upgradeTo);
          bgm.play('gekiatsu_reach', { toast: true, customSub: '🔥 ボタン激熱変化!! // 楽曲昇格!!' });
        }
      }

      const p = el / sweetMs, d = p - 1.0;
      const r = p <= 1 ? 118 - 76 * p : Math.max(16, 42 - (p - 1) * 70);
      const sweet = Math.abs(d) <= 0.085;
      ring.setAttribute('r', r.toFixed(1));
      ring.setAttribute('stroke', sweet ? '#facc15' : (d < 0 ? '#e2e8f0' : '#ef4444'));
      ring.setAttribute('stroke-width', sweet ? '7' : '4.5');
      dot.style.left = `${Math.max(4, Math.min(96, 50 + (d / 0.45) * 46)).toFixed(1)}%`;

      stadium.renderApproach(isBatter, p);
      state.activeRAF = requestAnimationFrame(tick);
    };
    state.activeRAF = requestAnimationFrame(tick);
  });
}

/* =========================================================================
   5-A. キャリアスロット進行エンジン（高卒[基礎値] → 大学[全採用 or 2枠交換] → 社会人[全採用 or 1枠交換]）
   ========================================================================= */
// 進路と市場トレンドは js/scout-core.js（node の確かめ用プログラムと同じ定義）
const STAGE_META = SC.STAGE_META;
const DRAFT_YEAR_TRENDS = SC.TRENDS;

function pickRandomTrend(excludeKey = null) {
  const pool = DRAFT_YEAR_TRENDS.filter(t => t.key !== excludeKey);
  return pool[Math.floor(Math.random() * pool.length)];
}

function ensureStageTrends(forceReroll = false) {
  if (!state.stageTrends || forceReroll) {
    const hs = pickRandomTrend(state.stageTrends ? state.stageTrends.hs?.key : null);
    const univ = pickRandomTrend(hs.key);
    const indie = pickRandomTrend(univ.key);
    const dokuritsu = pickRandomTrend(indie.key);
    state.stageTrends = { hs, univ, indie, dokuritsu };
  }
  return state.stageTrends;
}

function getTrendForStage(stageKey) {
  const st = ensureStageTrends(false);
  return st[stageKey] || st.hs;
}

function getStageNewspaperEditionLabel(stageKey) {
  if (stageKey === 'hs') return '高校ドラフト年（18歳時）市場展望';
  if (stageKey === 'univ') return '4年後・大学ドラフト年（22歳時）市場展望';
  if (stageKey === 'indie') return '3年後・社会人ドラフト年（25歳時）市場展望';
  return '翌年・独立リーグ逆襲ドラフト年（26歳時）市場展望';
}

function syncSetupTrendUI() {
  const tr = getTrendForStage('hs');
  const posEl = document.getElementById('positionSelect');
  const handEl = document.getElementById('handednessSelect');
  const fit = tr.evalFit({
    mode: state.mode,
    parts: null,
    stageKey: 'hs',
    focusKey: state.focusKey,
    position: posEl ? posEl.value : '遊撃手',
    handedness: handEl ? handEl.value : '右投右打'
  });
  const hEl = document.getElementById('setupTrendHeadline');
  const sEl = document.getElementById('setupTrendSummary');
  const bEl = document.getElementById('setupTrendFitBadge');
  if (hEl) hEl.textContent = tr.headline;
  if (sEl) sEl.textContent = tr.summary;
  if (bEl) {
    bEl.textContent = fit.badge;
    bEl.className = fit.tone === 'good'
      ? 'px-2.5 py-0.5 rounded-full bg-red-100 border border-red-500 text-red-800 text-[10px] font-black'
      : (fit.tone === 'bad'
        ? 'px-2.5 py-0.5 rounded-full bg-sky-100 border border-sky-500 text-sky-900 text-[10px] font-black'
        : 'px-2.5 py-0.5 rounded-full bg-stone-200 border border-stone-400 text-stone-700 text-[10px] font-black');
  }
}

function syncBoardTrendUI(stageKey, mode, parts, focusKey) {
  const tr = getTrendForStage(stageKey);
  const posEl = document.getElementById('positionSelect');
  const handEl = document.getElementById('handednessSelect');
  const fit = tr.evalFit({
    mode,
    parts,
    stageKey,
    focusKey,
    position: state.activePosition || (posEl ? posEl.value : ''),
    handedness: state.activeHandedness || (handEl ? handEl.value : '')
  });

  const pillEl = document.getElementById('boardTrendEditionPill');
  const titleEl = document.getElementById('boardTrendPaperTitle');
  const headEl = document.getElementById('boardTrendHeadline');
  const badgeEl = document.getElementById('boardTrendFitBadge');
  const hintEl = document.getElementById('boardTrendNextHint');
  if (pillEl) pillEl.textContent = stageKey === 'hs' ? '今年度・朝刊' : '年次経過・新紙面!';
  if (titleEl) titleEl.textContent = `📰 ドラ1タイムズ｜${getStageNewspaperEditionLabel(stageKey)}`;
  if (headEl) headEl.textContent = tr.headline;
  if (badgeEl) {
    badgeEl.textContent = fit.badge;
    badgeEl.className = fit.tone === 'good'
      ? 'px-2.5 py-0.5 rounded-full bg-red-100 border border-red-500 text-red-800 text-[10px] font-black'
      : (fit.tone === 'bad'
        ? 'px-2.5 py-0.5 rounded-full bg-sky-100 border border-sky-500 text-sky-900 text-[10px] font-black'
        : 'px-2.5 py-0.5 rounded-full bg-stone-200 border border-stone-400 text-stone-700 text-[10px] font-black');
  }
  if (hintEl) {
    hintEl.textContent = stageKey === 'hs' ? '※大学へ進学すると4年後の新しい市場トレンドに変わります'
      : (stageKey === 'univ' ? '※社会人へ進むと3年後の新しい市場トレンドに変わります'
      : '※この年の市場トレンドが最終ドラフト会議の指名に直結します');
  }
  state.activeBoardStage = stageKey;
  state.activeBoardParts = parts;
  state.activeBoardFocus = focusKey;
}

function openTrendNewspaperModal(stageKey, parts = null, focusKey = null) {
  const tr = getTrendForStage(stageKey);
  const posEl = document.getElementById('positionSelect');
  const handEl = document.getElementById('handednessSelect');
  const fit = tr.evalFit({
    mode: state.mode,
    parts,
    stageKey,
    focusKey: focusKey || state.focusKey,
    position: state.activePosition || (posEl ? posEl.value : ''),
    handedness: state.activeHandedness || (handEl ? handEl.value : '')
  });
  showNewspaperGogaiModal({
    topPill: '市場展望',
    dateLabel: getStageNewspaperEditionLabel(stageKey),
    kicker: `12球団スカウト編成会議 徹底分析レポート // キーワード：${tr.tag}`,
    subStamp: fit.tone === 'good' ? '追い風トレンド!!' : (fit.tone === 'bad' ? '逆風トレンド…' : '標準相場'),
    subHeadline: tr.summary,
    mainHeadline: tr.headline.replace(/[『』]/g, ''),
    articleBody: `${tr.detail} （現在の候補生との相性判定：${fit.badge}）`,
    sideBoxLabel: '調査書補正目安',
    sideBoxNum: fit.delta > 0 ? `+${Math.max(1, Math.round(fit.delta / 4))}通` : (fit.delta < 0 ? `${Math.min(-1, Math.round(fit.delta / 4))}通` : '±0通'),
    rankTag: tr.tag
  });
}

/* =========================================================================
   5-A3. 編成部スクラップ帳（12球団ドラ1制覇スタンプ ＆ 号外実績バッジ全8種）
   ========================================================================= */
const SCRAPBOOK_KEY = 'dt9_scout_scrapbook_v1';
const NPB_12_NAMES = ['巨人', '阪神', 'DeNA', '広島', 'ヤクルト', '中日', 'ソフトバンク', '日本ハム', 'ロッテ', '楽天', 'オリックス', '西武'];
const SCRAP_BADGE_DEFS = [
  { id: 'bid_monster',    icon: '👑', title: '競合の怪物',         desc: '3球団以上のドラフト1位競合を獲得' },
  { id: 'full_inquiry',   icon: '✉️', title: '12球団調査書コンプ', desc: '12球団すべてから調査書が届く' },
  { id: 'gekokujo',       icon: '⚡', title: '痛快・大下克上',     desc: '4位以下・育成指名から1年目タイトル獲得' },
  { id: 'rank_bound_win', icon: '⚖️', title: '強気交渉成立',       desc: '「上位3位縛り」を宣言して3位以内指名を獲得' },
  { id: 'indie_revenge',  icon: '🔥', title: '逆襲のプロ入り',     desc: '指名漏れ・見送りからリベンジ修行を経てNPB入り' },
  { id: 'trend_rider',    icon: '📰', title: '時代の寵児',         desc: '市場トレンド「追い風」に乗ってドラフト1位指名' },
  { id: 'meikyukai',      icon: '🏆', title: '金字塔（大記録）',   desc: '通算2000安打・400本塁打・300盗塁・200勝・250セーブ・250ホールド・2000奪三振のどれかを達成' },
  { id: 'legend_dna',     icon: '🌟', title: '伝説のDNA',          desc: 'Sランク(90+)またはOB選手から2枠以上継承' }
];

function loadScrapbook() {
  try {
    const raw = JSON.parse(localStorage.getItem(SCRAPBOOK_KEY) || '{}');
    return {
      teams1st: (raw && typeof raw.teams1st === 'object' && raw.teams1st) ? raw.teams1st : {},
      badges: (raw && typeof raw.badges === 'object' && raw.badges) ? raw.badges : {}
    };
  } catch (e) {
    return { teams1st: {}, badges: {} };
  }
}

function saveScrapbook(data) {
  try { localStorage.setItem(SCRAPBOOK_KEY, JSON.stringify(data)); } catch (e) {}
}

function renderScrapbookUI() {
  const sb = loadScrapbook();
  const tGrid = document.getElementById('scrapTeamsGrid');
  const bGrid = document.getElementById('scrapBadgesGrid');
  const sumEl = document.getElementById('scrapProgressSummary');
  const tCount = NPB_12_NAMES.filter(n => sb.teams1st[n]).length;
  const bCount = SCRAP_BADGE_DEFS.filter(b => sb.badges[b.id]).length;
  if (sumEl) sumEl.textContent = `ドラ1制覇 ${tCount}/12 ｜ 実績 ${bCount}/${SCRAP_BADGE_DEFS.length}`;

  if (tGrid) {
    tGrid.innerHTML = NPB_12_NAMES.map(name => {
      const hit = sb.teams1st[name];
      return `<div class="scrap-team-stamp ${hit ? 'is-cleared' : ''}" title="${hit ? `ドラ1指名達成（${hit}）` : `${name}からのドラ1指名で刻印`}">
        <span>${name}</span>
        <span class="text-[9px] mt-0.5">${hit ? '💮 1位済' : '未達成'}</span>
      </div>`;
    }).join('');
  }
  if (bGrid) {
    bGrid.innerHTML = SCRAP_BADGE_DEFS.map(b => {
      const ok = !!sb.badges[b.id];
      return `<div class="scrap-badge-card ${ok ? 'is-unlocked' : ''}">
        <span class="text-base leading-none">${ok ? b.icon : '🔒'}</span>
        <div class="min-w-0">
          <div class="text-xs font-black leading-tight">${b.title}</div>
          <div class="text-[10px] ${ok ? 'text-stone-600' : 'text-stone-400'} font-bold leading-tight mt-0.5">${b.desc}</div>
        </div>
      </div>`;
    }).join('');
  }
}

let achToastTimer = null;
function showAchievementToast(labels) {
  if (!labels || !labels.length) return;
  const el = document.getElementById('achievementToast');
  const txt = document.getElementById('achievementToastText');
  if (!el || !txt) return;
  txt.textContent = labels.join(' ／ ');
  el.classList.add('hidden');
  void el.offsetWidth;
  el.classList.remove('hidden');
  if (achToastTimer) clearTimeout(achToastTimer);
  achToastTimer = setTimeout(() => el.classList.add('hidden'), 3450);
}

function checkAndUnlockScrapbook(player, stats, lifetimeRes = null) {
  if (!player) return;
  const sb = loadScrapbook();
  const newlyUnlocked = [];
  const dr = player.draftResult;
  const prof = player.draftProfile;

  // 1) 12球団ドラ1スタンプ（1位競合・単独1位・外れ1位）
  if (dr && (dr.bidCount >= 1 || dr.finalRound <= 1.5) && NPB_12_NAMES.includes(dr.team)) {
    if (!sb.teams1st[dr.team]) {
      sb.teams1st[dr.team] = player.name;
      newlyUnlocked.push(`💮 ${dr.team}ドラ1スタンプ刻印！`);
    }
  }

  const unlockBadge = (id) => {
    if (!sb.badges[id]) {
      sb.badges[id] = true;
      const def = SCRAP_BADGE_DEFS.find(x => x.id === id);
      if (def) newlyUnlocked.push(`${def.icon}『${def.title}』獲得！`);
    }
  };

  if (dr && dr.bidCount >= 3) unlockBadge('bid_monster');
  if (prof && prof.inquiryCount >= 12) unlockBadge('full_inquiry');
  if (dr && dr.finalRound >= 4 && stats && stats.titles && stats.titles.length > 0) unlockBadge('gekokujo');
  if (dr && player.draftBound === 'top3' && dr.finalRound <= 3) unlockBadge('rank_bound_win');
  if (dr && player.isRevengeSuccess) unlockBadge('indie_revenge');
  if (dr && (dr.bidCount >= 1 || dr.finalRound <= 1.5) && prof && prof.trendTone === 'good') unlockBadge('trend_rider');
  if (lifetimeRes && lifetimeRes.isRecord) unlockBadge('meikyukai'); // id は保存済みのバッジとそろえるため前のまま

  const hasS = player.finalParts.some(p => p.val >= 90);
  const obCount = player.finalParts.filter(p => p.team && p.team.includes('OB')).length;
  if (hasS || obCount >= 2) unlockBadge('legend_dna');

  if (newlyUnlocked.length > 0) {
    saveScrapbook(sb);
    renderScrapbookUI();
    showAchievementToast(newlyUnlocked);
  }
}

/* =========================================================================
   5-A4. 引退までのプロ通算キャリア一括シミュレーター（実働年数・生涯年俸・大記録）
   ========================================================================= */
const parseSalaryManYen = SC.parseSalaryManYen; // 「1億2,000万円」の「,」も扱える（js/scout-core.js）

function formatLargeManYen(manTotal) {
  const m = Math.round(manTotal / 100) * 100;
  if (m >= 10000) {
    const oku = Math.floor(m / 10000);
    const rem = m % 10000;
    return `${oku}億${rem > 0 ? rem.toLocaleString() + '万' : ''}円`;
  }
  return `${m.toLocaleString()}万円`;
}

// 引退までの通算（計算は js/scout-core.js の simulateCareer。ここでは画面に出す形にそろえる）
// 大記録＝ゲームの中の呼び名「金字塔」（野手 通算2000安打・400本塁打・300盗塁、投手 通算200勝・250セーブ・250ホールド・2000奪三振）
function simulateFullProCareer(player) {
  const c = SC.simulateCareer(player, state.data);
  const t = c.tot;
  const careerAvgStr = t.ab > 0 ? (t.h / t.ab).toFixed(3).replace(/^0/, '') : '.000';
  const careerEraStr = t.ip > 0 ? (t.er * 9 / t.ip).toFixed(2) : '0.00';
  const metrics = player.mode === 'batter'
    ? [
        { label: '通算安打',   value: `${t.h.toLocaleString()}安打`, hi: t.h >= 2000 },
        { label: '通算本塁打', value: `${t.hr}本`,                   hi: t.hr >= 400 },
        { label: '通算打点',   value: `${t.rbi.toLocaleString()}点`, hi: t.rbi >= 1000 },
        { label: '通算打率',   value: careerAvgStr,                  hi: (t.h / Math.max(1, t.ab)) >= 0.285 },
        { label: '通算盗塁',   value: `${t.sb}盗塁`,                 hi: t.sb >= 300 },
        { label: '通算四死球', value: `${t.bb.toLocaleString()}`,    hi: t.bb >= 800 },
        { label: '獲得タイトル', value: `${c.titles}回`,             hi: c.titles >= 3 },
        { label: '現役実働',   value: `${c.yearsCount}年`,           hi: c.yearsCount >= 16 }
      ]
    : [
        { label: '通算勝利',   value: `${t.w}勝${t.l}敗`,            hi: t.w >= 200 },
        { label: '通算防御率', value: careerEraStr,                  hi: Number(careerEraStr) <= 2.60 },
        { label: '通算セーブ/H', value: `${t.sv}S / ${t.hld}H`,      hi: t.sv >= 250 || t.hld >= 250 },
        { label: '通算奪三振', value: `${t.so.toLocaleString()}`,    hi: t.so >= 2000 },
        { label: '通算登板',   value: `${t.g}試合`,                  hi: t.g >= 500 },
        { label: '通算投球回', value: `${Math.round(t.ip)}回`,       hi: t.ip >= 2000 },
        { label: '獲得タイトル', value: `${c.titles}回`,             hi: c.titles >= 3 },
        { label: '現役実働',   value: `${c.yearsCount}年`,           hi: c.yearsCount >= 16 }
      ];
  const topTitlesStr = Object.entries(c.titleCounts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}×${n}回`).join('、');
  const teamName = player.draftResult ? player.draftResult.team : 'プロ球界';
  const recText = (c.legends.length ? c.legends : c.records)[0] || '';
  let headline;
  if (c.isLegend) headline = `👑 伝説級の大記録！${recText ? recText + '達成、' : ''}${teamName}の歴史に名を刻む！`;
  else if (c.isRecord) headline = `🏆 金字塔！${recText}を達成！${c.yearsCount}年間の現役生活で大記録を打ち立てる！`;
  else if (c.titles >= 3 || c.totalManYen >= 300000) headline = `🌟 球界を代表するスターとして${c.yearsCount}年間活躍！`;
  else if (c.yearsCount >= 13) headline = `🔥 いぶし銀の一軍戦力として実働${c.yearsCount}年を完走！ファンに愛された名選手`;
  else headline = `⚾ 実働${c.yearsCount}年（${c.entryAge}〜${c.retireAge}歳）のプロ野球人生を駆け抜ける！`;
  return {
    entryAge: c.entryAge, retireAge: c.retireAge, yearsCount: c.yearsCount,
    totalManYen: c.totalManYen, earningsStr: formatLargeManYen(c.totalManYen),
    isRecord: c.isRecord, isLegend: c.isLegend, records: c.records, legends: c.legends, recordText: recText,
    totalTitlesCount: c.titles,
    topTitlesStr: topTitlesStr || '主要個人タイトル獲得なし',
    bestSummary: c.best.summary || `${c.entryAge}歳シーズン`,
    metrics, headline,
    mainRecordText: player.mode === 'batter'
      ? `通算${t.h.toLocaleString()}安打・${t.hr}本塁打・${t.rbi.toLocaleString()}打点（打率${careerAvgStr}）`
      : `通算${t.w}勝${t.l}敗・${t.sv}S・${t.hld}H・${t.so.toLocaleString()}奪三振（防御率${careerEraStr}）`
  };
}

// ★ 新演出1：激アツ群予告『ネット裏に12球団スカウト視察団が大集結！！』
async function playScoutFlockRushFX(bestPart, stageMeta) {
  if (state.slotSkipRequested || state.skipRequested) return;
  const ov = document.getElementById('scoutFlockOverlay');
  const stage = document.getElementById('scoutFlockStage');
  const banner = document.getElementById('scoutFlockBanner');
  if (!ov || !stage) return;

  const isLegend = bestPart && bestPart.val >= 86;
  banner.textContent = isLegend
    ? `🚨 超激熱！！「${bestPart.label}」に異常値計測！12球団編成トップ＆報道陣がネット裏に殺到！！ 📸`
    : `🕶️ 激アツ群予告！！ネット裏に12球団スカウト陣がスピードガンを手に大集結！！ 📡`;

  const scoutLines = [
    { icon: '🕶️', team: '阪神スカウト',     color: '#facc15', msg: '特A二重丸だ！すぐ調査書を手配しろ！' },
    { icon: '📡', team: 'ソフトバンク編成', color: '#fde047', msg: 'スピードガン計測確認！今年の1位候補だ！' },
    { icon: '📋', team: '巨人チーフ',       color: '#f97316', msg: 'スター性抜群！編成会議の最上位に載せるぞ！' },
    { icon: '🔭', team: '日本ハム編成',     color: '#0ea5e9', msg: 'スケール感が桁違いだ…！その年一番の素材！' },
    { icon: '🕶️', team: '広島スカウト',     color: '#ef4444', msg: '惚れ惚れする馬力じゃ！絶対マークしろ！' },
    { icon: '📡', team: 'DeNAデータ班',     color: '#38bdf8', msg: 'トラックマン数値がプロ一軍トップ級です！' },
    { icon: '📋', team: '中日スカウト',     color: '#3b82f6', msg: '本物の逸材だ…調査書を速達で送れ！' },
    { icon: '🔭', team: 'オリックス編成',   color: '#eab308', msg: 'この尖った才能、うちなら超一流に化ける！' },
    { icon: '🕶️', team: '西武スカウト',     color: '#60a5fa', msg: '走攻守に華がある！競合覚悟で追いかけるぞ！' },
    { icon: '📋', team: 'ヤクルト編成',     color: '#84cc16', msg: '即戦力以上の輝き！リスト最上位マーク！' },
    { icon: '📡', team: 'ロッテスカウト',   color: '#cbd5e1', msg: '幕張の看板になれる逸材を見つけたぞ！' },
    { icon: '🔭', team: '楽天スカウト',     color: '#e11d48', msg: '全国トップクラス！12球団争奪戦になるぞ！' },
    { icon: '📸', team: 'スポーツ紙デスク', color: '#f43f5e', msg: '明日の一面はこいつで決まりだ！！' }
  ];

  stage.innerHTML = '';
  ov.classList.remove('ov-hidden');
  ov.classList.add('ov-active');
  sfx.scoutShutterRush();

  scoutLines.forEach((sc, idx) => {
    const el = document.createElement('div');
    el.className = 'scout-rush-unit';
    const topPct = 17 + ((idx * 19) % 68);
    const dur = (1.65 + (idx % 4) * 0.16).toFixed(2);
    const delay = (idx * 0.085).toFixed(3);
    el.style.top = `${topPct}%`;
    el.style.setProperty('--sc-dur', `${dur}s`);
    el.style.animationDelay = `${delay}s`;
    el.style.borderColor = sc.color;
    el.innerHTML = `
      <span class="text-xl leading-none">${sc.icon}</span>
      <div>
        <div class="text-[10px] font-black" style="color:${sc.color}">${sc.team}</div>
        <div class="text-xs sm:text-sm font-black text-white">${sc.msg}</div>
      </div>`;
    stage.appendChild(el);
  });

  await sleep(2150);
  ov.classList.remove('ov-active');
  ov.classList.add('ov-hidden');
  stage.innerHTML = '';
}

// ★ 新演出2：架空の新聞『ドラ1タイムズ』の一面号外モーダル演出
async function showNewspaperGogaiModal({
  topPill = '号外',
  dateLabel = 'ドラフト特別号外',
  kicker = '12球団調査書殺到・一面独占スクープ',
  subStamp = '特A一面掲載!!',
  subHeadline = '',
  mainHeadline = '',
  articleBody = '',
  sideBoxLabel = '届いた調査書',
  sideBoxNum = '',
  rankTag = 'ドラ1候補',
  autoCloseMs = 0
}) {
  const ov = document.getElementById('newspaperFrontOverlay');
  const card = document.getElementById('gogaiSheetCard');
  const closeBtn = document.getElementById('gogaiCloseBtn');
  if (!ov || !card) return;

  document.getElementById('gogaiTopPill').textContent = topPill;
  document.getElementById('gogaiDateLabel').textContent = dateLabel;
  document.getElementById('gogaiKicker').textContent = kicker;
  document.getElementById('gogaiSubStamp').textContent = subStamp;
  document.getElementById('gogaiSubHeadline').textContent = subHeadline;
  document.getElementById('gogaiMainHeadline').textContent = mainHeadline;
  document.getElementById('gogaiArticleBody').textContent = articleBody;
  document.getElementById('gogaiSideBoxLabel').textContent = sideBoxLabel;
  document.getElementById('gogaiInquiryNum').textContent = sideBoxNum;
  document.getElementById('gogaiRankTag').textContent = rankTag;

  card.classList.remove('gogai-paper-slam');
  void card.offsetWidth;
  card.classList.add('gogai-paper-slam');

  ov.classList.remove('ov-hidden');
  ov.classList.add('ov-active');
  bgm.duck(1800);
  sfx.newspaperSlam();

  await new Promise(resolve => {
    let timer = null;
    const done = () => {
      if (timer) clearTimeout(timer);
      if (closeBtn) closeBtn.onclick = null;
      resolve();
    };
    if (closeBtn) closeBtn.onclick = done;
    if (autoCloseMs > 0) timer = setTimeout(done, autoCloseMs);
  });

  ov.classList.remove('ov-active');
  ov.classList.add('ov-hidden');
}

// 能力の抽選（js/scout-core.js）。再挑戦の上乗せ（2回引いて良い方）は指名漏れのときだけ
function rollStageParts(mode, stageKey, focusKey, revengeBoost = false) {
  return SC.rollStageParts(mode, state.data, stageKey, focusKey, revengeBoost);
}

function updateCareerStepperUI(currentStageKey, playerName, position) {
  const stepper = document.getElementById('boardCareerStepper');
  if (stepper) stepper.classList.remove('hidden');
  const showDoku = currentStageKey === 'dokuritsu' || (state.hasVisitedDokuritsu);
  if (currentStageKey === 'dokuritsu') state.hasVisitedDokuritsu = true;
  document.getElementById('stepPillDokuritsu').classList.toggle('hidden', !showDoku);
  document.getElementById('stepArrowDokuritsu').classList.toggle('hidden', !showDoku);

  const order = showDoku ? ['hs', 'univ', 'indie', 'dokuritsu', 'draft'] : ['hs', 'univ', 'indie', 'draft'];
  const curIdx = order.indexOf(currentStageKey);
  const pillIds = { hs: 'stepPillHs', univ: 'stepPillUniv', indie: 'stepPillIndie', dokuritsu: 'stepPillDokuritsu', draft: 'stepPillDraft' };
  order.forEach((k, idx) => {
    const el = document.getElementById(pillIds[k]);
    if (!el) return;
    el.classList.remove('is-current', 'is-done');
    if (idx === curIdx) el.classList.add('is-current');
    else if (idx < curIdx) el.classList.add('is-done');
  });
  const sumEl = document.getElementById('stepPlayerSummary');
  if (sumEl && playerName) sumEl.textContent = `${playerName}（${position}）`;
}

function buildSlotRowsSkeleton(parts) {
  const box = document.getElementById('slotsContainer');
  box.innerHTML = '';
  parts.forEach((p, i) => {
    const row = document.createElement('div');
    row.id = `sRow-${i}`;
    row.className = 'flex items-center justify-between gap-2 p-3 rounded-xl bg-white/95 border border-stone-300 shadow-sm';
    row.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-[92px]">
        <span id="sBar-${i}" class="w-1.5 h-8 rounded-full bg-stone-300"></span>
        <div>
          <div class="text-[10px] font-led text-stone-400">${p.en}</div>
          <div class="text-sm font-black text-stone-900">${p.label}</div>
        </div>
      </div>
      <div class="flex-1 min-w-0">
        <div id="sName-${i}" class="text-sm font-bold text-stone-500 leading-snug break-keep">実地視察中…</div>
        <div id="sTeam-${i}" class="text-[10px] font-bold text-stone-400 leading-snug">---</div>
      </div>
      <div class="flex items-center gap-2">
        <span id="sRank-${i}" class="font-led min-w-[28px] h-7 px-1 rounded-md flex items-center justify-center font-black text-xs bg-stone-200 text-stone-500">-</span>
        <span id="sVal-${i}" class="font-led text-2xl font-black text-stone-400 w-10 text-right">--</span>
      </div>`;
    box.appendChild(row);
  });
}

// ★ 各ステージ（高卒／大学／社会人）のスカウト調査票査定ルーレット＆スカウト群予告演出
async function spinCareerSlotRoulette(mode, stageKey, targetParts, focusKey) {
  const meta = STAGE_META[stageKey] || STAGE_META.hs;
  showScreen('screenBoard');
  if (window.dtAds) { window.dtAds.show('gacha_board'); if (window.dtAds.fillNow) window.dtAds.fillNow('gacha_board'); }

  document.getElementById('careerInteractiveArea').classList.add('hidden');
  syncBoardTrendUI(stageKey, mode, targetParts, focusKey);
  resetPatoLamps();
  const hankoRankEl = document.getElementById('boardHankoRank');
  if (hankoRankEl) hankoRankEl.textContent = '調査中';
  setPachiFrameGlow(null);

  const weaponList = G.FOCUS_WEAPONS[mode] || [];
  const wInfo = weaponList.find(w => w.key === focusKey) || weaponList[weaponList.length - 1];

  document.getElementById('boardSubKicker').textContent = meta.kicker;
  document.getElementById('boardMainTitle').textContent = meta.boardTitle;
  document.getElementById('boardTimingBadge').textContent = meta.ageLabel;
  document.getElementById('boardPlayBadge').textContent = focusKey !== 'any' && wInfo ? `重点調査：${wInfo.short}` : '総合バランス視察';
  document.getElementById('boardAvgPreview').textContent = '査定中…';
  document.getElementById('boardFooterMsg').textContent = `🔍 スカウト陣が${meta.short}の試合を視察中… 実在・MLB・OB選手の誰に近い才能か査定しています`;

  if (stageKey === 'hs') {
    bgm.play('day_normal', { toast: false });
  }

  buildSlotRowsSkeleton(targetParts);

  // このステージにAランク(80以上)の逸材能力が含まれているかチェック（含まれていればスカウト大集結の群予告を発動！）
  const firstHighIdx = targetParts.findIndex(p => p.val >= 80);
  const bestHighPart = targetParts.slice().sort((a, b) => b.val - a.val)[0];
  let flockPlayed = false;

  const pool = poolOf(mode);
  const n = targetParts.length;
  const locked = new Array(n).fill(false);
  state.slotSpinning = true;
  state.slotSkipRequested = false;

  const timer = setInterval(() => {
    if (state.slotSkipRequested) return;
    let spin = false;
    targetParts.forEach((p, i) => {
      if (!locked[i]) {
        spin = true;
        const r = pool[Math.floor(Math.random() * pool.length)];
        const tEl = document.getElementById(`sTeam-${i}`);
        const nEl = document.getElementById(`sName-${i}`);
        const vEl = document.getElementById(`sVal-${i}`);
        if (tEl) tEl.textContent = `比較対象：${r.t}`;
        if (nEl) nEl.innerHTML = nameHTML(r.n);
        if (vEl) vEl.innerHTML = p.key === 'vel' ? (r.kmh ? `${r.kmh}${UNIT_HTML}` : '---') : String(r[p.key] ?? '--');
      }
    });
    if (spin) sfx.tick();
  }, 65);

  for (let i = 0; i < n; i++) {
    await sleep(i === n - 1 ? 520 : 330);
    if (state.slotSkipRequested) break;
    const realPart = targetParts[i];

    // ★ A/Sランク才能の直前で『ネット裏に12球団スカウト陣が大集結！！』群予告が発生！
    if (!flockPlayed && i === firstHighIdx && !state.slotSkipRequested) {
      flockPlayed = true;
      document.getElementById('boardFooterMsg').textContent = `🕶️ ざわつくネット裏…！！12球団のスカウトが一斉にスピードガンを構えた！！`;
      await playScoutFlockRushFX(bestHighPart, meta);
    }

    // Aランク（80以上）の約55%で「仮査定C/D → 再計測で赤ペン特A書き換え！」演出
    if (realPart.val >= 80 && Math.random() < 0.55 && !state.slotSkipRequested) {
      locked[i] = true;
      const lowCandidates = pool.filter(x => x[realPart.key] != null && x[realPart.key] <= 66);
      const fakeP = lowCandidates.length ? lowCandidates[Math.floor(Math.random() * lowCandidates.length)] : pool[0];
      const fakeVal = fakeP[realPart.key] ?? 62;
      applySlotUI(i, { ...realPart, name: fakeP.n, team: fakeP.t, val: fakeVal, kmh: realPart.key === 'vel' ? (fakeP.kmh || 149) : undefined }, false);
      sfx.hankoStamp(false);
      await sleep(240);
      if (state.slotSkipRequested) break;

      const rowEl = document.getElementById(`sRow-${i}`);
      if (rowEl) rowEl.classList.add('slot-restarting');
      document.getElementById('boardFooterMsg').textContent = `⚡ 待った！！担当スカウトが「${realPart.label}」の調査票を赤ペンで書き直しているーー！！`;
      sfx.reelRestart();
      locked[i] = false;
      await sleep(480);
      if (rowEl) rowEl.classList.remove('slot-restarting');
      if (state.slotSkipRequested) break;
      locked[i] = true;
    } else {
      locked[i] = true;
    }

    applySlotUI(i, realPart, false);
    sfx.hankoStamp(realPart.val >= 80);
    if (realPart.val >= 80) triggerFlash('bg-amber-100');
  }

  clearInterval(timer);
  state.slotSpinning = false;
  state.slotSkipRequested = false;

  // スキップされた場合も全枠を確定表示する
  targetParts.forEach((p, i) => applySlotUI(i, p, false));
  const avg = G.scoreOf(targetParts);
  const rar = titleInfo(mode, avg);
  document.getElementById('boardAvgPreview').textContent = `${avg}点（${rar.label}）`;

  const hankoWrap = document.getElementById('boardPatoLamp');
  if (hankoRankEl) {
    hankoRankEl.textContent = rar.level >= 3 ? '特A印' : (rar.level === 2 ? '上位印' : (bestHighPart.val >= 80 ? '注目印' : '調査済'));
  }
  if (hankoWrap && (rar.level >= 2 || bestHighPart.val >= 80)) {
    hankoWrap.classList.add('is-lit');
  }

  document.getElementById('boardFooterMsg').textContent =
    stageKey === 'hs' ? '📋 高校視察が完了！届いた『調査書』の枚数を見て、プロ志望届か大学進学か決断してください'
    : (stageKey === 'univ' ? '📋 大学視察が完了！基礎値2枠を更新するか全採用を選び、進路を決断してください'
    : '📋 社会人最終視察が完了！最後の1枠を更新するか全採用を決めて、いざドラフト会議へ！');
}

// ★ NPB 12球団それぞれから『ドラフト調査書』が届くかを判定するエンジン（0〜12球団）
// 調査書（js/scout-core.js）。球団ごとの好みはこの回の乱数の種で決まる。縛りで入団を断った後は state.boundPenalty だけ興味が下がる
function computeInquiryLetters(mode, parts, stageKey, focusKey) {
  const posEl = document.getElementById('positionSelect');
  const handEl = document.getElementById('handednessSelect');
  return SC.computeInquiry({
    mode, data: state.data, parts, stageKey, focusKey,
    position: state.activePosition || (posEl ? posEl.value : ''),
    handedness: state.activeHandedness || (handEl ? handEl.value : ''),
    trend: getTrendForStage(stageKey), seed: state.sessionSeed || 1, penalty: state.boundPenalty || 0
  });
}

// 現時点の能力・年齢・届いた調査書枚数から、進路判断用のスカウト暫定予想を算出
// 進路を決めるときの見込み。ドラフトの決め方（調査書の数と上位マーク）と同じ表で出す
function getProvisionalScoutPreview(mode, parts, stageKey, focusKey) {
  const inq = computeInquiryLetters(mode, parts, stageKey, focusKey);
  const { count, hotCount, avg, rar, minPart } = inq;
  const fc = SC.forecastOf(inq);
  const icon = { kyogo: '🔥', top: '🎯', upper: '🎯', middle: '⚡', lower: '⚡', edge: '🌱', none: '💦' }[fc.key];
  const rankText = `${icon} ${fc.text}`;
  const weak = `弱点「${minPart.label}（${valText(minPart)}）」`;
  let advice;
  if (fc.key === 'kyogo' || fc.key === 'top') {
    advice = `${count}球団から調査書、うち${hotCount}球団が上位マーク。今プロ志望届を出せば1位入札が見込める。`;
  } else if (fc.key === 'upper' || fc.key === 'middle') {
    advice = stageKey === 'hs'
      ? `${count}球団から調査書。上位〜中位の指名圏。${weak}を磨いて1位を狙うなら大学進学もあり（ただし大学は周りのレベルも上がる）。`
      : stageKey === 'univ'
        ? `${count}球団から調査書。即戦力候補として上位〜中位の指名圏。社会人でもう1枠だけ磨く手もある。`
        : `${count}球団から調査書。補強ポイントが合う球団からの指名に期待してドラフトへ。`;
  } else if (fc.key === 'lower' || fc.key === 'edge') {
    advice = stageKey === 'hs'
      ? `調査書は${count}球団。このままだと下位〜育成。大学で2枠を入れ替えて出直すのもあり。`
      : stageKey === 'univ'
        ? `調査書は${count}球団。下位〜育成の見込み。社会人で一芸を磨くか、ここで勝負するか。`
        : `調査書は${count}球団。下位〜育成からの下克上を目指してドラフトへ。`;
  } else {
    advice = stageKey === 'hs' ? '調査書は0通。ここは進学して力をつけるのがおすすめ。'
      : stageKey === 'univ' ? '調査書は0通。社会人で最後の一芸に賭けよう。'
      : '調査書は0通。指名漏れの覚悟で、それでも会議を待つ。';
  }
  return { avg, rar, rankText, advice, inquiry: inq };
}

// ★ 高卒→大学→社会人（＋指名漏れ/順位縛り拒否時のリベンジ独立L編）の進路選択＆能力交換フェーズ
async function runCareerSlotProgression(mode, playerName, position, resumeCtx = null) {
  let currentStage = 'hs';
  let currentFocus = state.focusKey;
  let careerPath = ['hs'];
  let baseParts = null;

  if (resumeCtx) {
    // ★ ドラフト指名漏れ ／ 順位縛り見送りからの『逆襲リベンジ突入』！
    currentStage = resumeCtx.nextStage;
    currentFocus = resumeCtx.lastFocusKey || state.focusKey;
    careerPath = resumeCtx.careerPath.concat([currentStage]);
    if (currentStage === 'dokuritsu') {
      // 独立リーグ再挑戦のたびに新しい年度の市場トレンド紙面を発行！
      state.stageTrends.dokuritsu = pickRandomTrend(state.stageTrends.dokuritsu?.key);
    }
    updateCareerStepperUI(currentStage, playerName, position);
    if (resumeCtx.boundMiss) {
      // 縛りで断った翌年：能力は入れ替えない（今の能力のまま）。抽選の演出はせず、調査書のボードだけ出す
      baseParts = resumeCtx.prevParts.map(p => ({ ...p }));
      const meta = STAGE_META[currentStage];
      showScreen('screenBoard');
      syncBoardTrendUI(currentStage, mode, baseParts, currentFocus);
      document.getElementById('boardSubKicker').textContent = meta.kicker;
      document.getElementById('boardMainTitle').textContent = '🔥 独立リーグ・翌年のドラフトへ（能力はそのまま）';
      document.getElementById('boardTimingBadge').textContent = `独立L（${state.entryAgeOverride || meta.entryAge}歳）`;
      document.getElementById('boardPlayBadge').textContent = '縛りで断った翌年';
      document.getElementById('boardFooterMsg').textContent = '能力は入れ替えずに、翌年のドラフト会議を待つ';
      buildSlotRowsSkeleton(baseParts);
      baseParts.forEach((p, i) => applySlotUI(i, p, false));
      document.getElementById('boardAvgPreview').textContent = `${G.scoreOf(baseParts)}点（${titleInfo(mode, G.scoreOf(baseParts)).label}）`;
    } else {
      const rolledParts = rollStageParts(mode, currentStage, currentFocus, !!resumeCtx.undrafted); // 上乗せは指名漏れのときだけ
      await spinCareerSlotRoulette(mode, currentStage, rolledParts, currentFocus);
      baseParts = { __compareBase: resumeCtx.prevParts, __rolledNew: rolledParts };
    }
  } else {
    // 1) まずは高卒視察スロットを回して「基礎値」を決定！
    updateCareerStepperUI('hs', playerName, position);
    baseParts = rollStageParts(mode, 'hs', currentFocus, false);
    await spinCareerSlotRoulette(mode, 'hs', baseParts, currentFocus);
  }

  while (true) {
    const decision = await promptCareerDecisionUI(mode, currentStage, baseParts, currentFocus);
    baseParts = decision.chosenParts;
    currentFocus = decision.nextFocusKey;
    const chosenBound = decision.draftBound || 'any';

    const weaponList = G.FOCUS_WEAPONS[mode] || [];
    const wObj = weaponList.find(w => w.key === currentFocus) || weaponList[weaponList.length - 1];
    const wName = (currentFocus !== 'any' && wObj) ? wObj.short : '総合力';

    if (decision.action === 'draft') {
      const inqFinal = computeInquiryLetters(mode, baseParts, currentStage, currentFocus);
      const boundTag = chosenBound === 'top3' ? '【上位3位縛り宣言】' : (chosenBound === 'shihaika' ? '【支配下縛り】' : '');
      const stageLabel = currentStage === 'hs' ? `高卒18歳でプロ志望届を提出${boundTag}（調査書 ${inqFinal.count}球団）`
        : (currentStage === 'univ' ? `大学4年間の集大成！プロ志望届提出${boundTag}（調査書 ${inqFinal.count}球団）`
        : (currentStage === 'indie' ? `社会人野球の最終兵器！プロ志望届提出${boundTag}（調査書 ${inqFinal.count}球団）`
        : `独立リーグから執念の再挑戦${boundTag}！（調査書 ${inqFinal.count}球団）`));
      const isHot = inqFinal.count >= 8 || inqFinal.hotCount >= 2;
      await playStoryTransitionPreview({
        topBar: 'PRO BASEBALL DRAFT CONFERENCE',
        kicker: '― 運 命 の 日 ―',
        subLead: `${stageLabel}―― 12球団の編成テーブルが今、決断を下す！`,
        mainTitle: `『ドラフト会議、開幕！${playerName}の名は呼ばれるか！？』`,
        footerTag: isHot ? `🔥 ${inqFinal.count}球団から調査書殺到！1位入札なるか!?` : '🎤 12球団ドラフト生中継スタート!!',
        bgmKey: isHot ? 'gekiatsu_reach' : 'night_chance',
        bgmToastSub: '🎤 プロ野球ドラフト会議 開幕!! // 運命の1巡目入札へ!!',
        duration: 2550
      });
      return {
        finalStage: currentStage,
        careerPath,
        parts: baseParts,
        lastFocusKey: currentFocus,
        inquiryInfo: inqFinal,
        draftBound: chosenBound
      };
    }

    // ★ 進学（univ）または社会人（indie）へ進むときの映画風『次回予告』演出！（次の年の市場トレンドも予告！）
    currentStage = decision.nextStage;
    careerPath.push(currentStage);
    state.focusKey = currentFocus;
    const nextTr = getTrendForStage(currentStage);

    if (currentStage === 'univ') {
      await playStoryTransitionPreview({
        topBar: 'NEXT CHAPTER // 4 YEARS LATER (UNIVERSITY)',
        kicker: '― 次 回 予 告 ―',
        subLead: `4年後の市場予測：${nextTr.tag}――「${wName}」を極めし新たな才能が目覚める！`,
        mainTitle: `『いざ大学野球の舞台へ！${playerName}、飛躍の4年間！』`,
        footerTag: '🎓 大学視察抽選 ＆ 基礎値2枠交換 ＋ 市場トレンド変化!!',
        bgmKey: 'night_chance',
        bgmToastSub: '🎓 大学野球編突入!! // 4年後のドラフト市場へ!!',
        duration: 2350
      });
    } else {
      await playStoryTransitionPreview({
        topBar: 'FINAL CHAPTER // 3 YEARS LATER (CORPORATE)',
        kicker: '― 次 回 予 告 ―',
        subLead: `3年後の市場予測：${nextTr.tag}――「${wName}」に魂を込めたラストチャンス！`,
        mainTitle: `『覚悟の社会人入り！${playerName}、最後の一芸覚醒！』`,
        footerTag: '🏢 社会人視察抽選 ＆ 基礎値1枠交換 ＋ 市場トレンド変化!!',
        bgmKey: 'gekiatsu_reach',
        bgmToastSub: '🏢 社会人野球編突入!! // 3年後のドラフト市場へ!!',
        duration: 2350
      });
    }

    updateCareerStepperUI(currentStage, playerName, position);
    const rolledParts = rollStageParts(mode, currentStage, currentFocus, false);
    await spinCareerSlotRoulette(mode, currentStage, rolledParts, currentFocus);
    baseParts = { __compareBase: baseParts, __rolledNew: rolledParts };
  }
}

// 画面下部パネルで「交換枠選び（大学=2つ／社会人=1つ）または全採用」＋「ドラフト or 次の進路」を選ばせるPromise
function promptCareerDecisionUI(mode, stageKey, partsOrPair, currentFocusKey) {
  return new Promise(resolve => {
    const area = document.getElementById('careerInteractiveArea');
    const swapBox = document.getElementById('careerSwapBox');
    const declareBtn = document.getElementById('declareDraftBtn');
    const advBox = document.getElementById('advanceNextStageBox');
    const advBtn = document.getElementById('advanceCareerBtn');
    const nextWRow = document.getElementById('nextStageWeaponRow');
    const nextWTitle = document.getElementById('nextStageWeaponTitle');
    const ageBadge = document.getElementById('careerAgeBadge');

    const meta = STAGE_META[stageKey];
    const isCompare = !!(partsOrPair && partsOrPair.__compareBase);
    const oldBase = isCompare ? partsOrPair.__compareBase : partsOrPair;
    const newRoll = isCompare ? partsOrPair.__rolledNew : null;
    const maxSwaps = meta.maxSwaps; // hs:0, univ:2, indie:1

    let nextFocusKey = currentFocusKey;
    let draftBound = state.draftBound || 'any';
    // 独立Lからの再挑戦は縛りなしだけ（最後のチャンスなので）
    const boundBoxEl = document.getElementById('draftBoundBox');
    if (stageKey === 'dokuritsu') { draftBound = 'any'; state.draftBound = 'any'; }
    if (boundBoxEl) boundBoxEl.classList.toggle('hidden', stageKey === 'dokuritsu');
    let buildMode = 'swap'; // 'swap' | 'replace'
    let selectedSwapIdx = [];

    if (isCompare && newRoll) {
      // 基礎値と比べて一番プラス幅が大きい順に maxSwaps 個（大学=2つ、社会人=1つ）を初期選択！
      const ranked = oldBase.map((bp, idx) => ({ idx, diff: newRoll[idx].val - bp.val }))
        .sort((a, b) => b.diff - a.diff);
      selectedSwapIdx = ranked.slice(0, maxSwaps).map(x => x.idx);

      // もし「新スロット丸ごと全部採用」の方が交換ビルドより総合点が高ければ、初期タブを 'replace' にする親切設計
      const swapPreviewParts = oldBase.map((bp, idx) => selectedSwapIdx.includes(idx) ? newRoll[idx] : bp);
      if (G.scoreOf(newRoll) > G.scoreOf(swapPreviewParts)) {
        buildMode = 'replace';
      } else {
        buildMode = 'swap';
      }
    }

    const getActiveParts = () => {
      if (!isCompare || !newRoll) return oldBase.slice();
      if (buildMode === 'replace') return newRoll.slice();
      return oldBase.map((bp, idx) => selectedSwapIdx.includes(idx) ? newRoll[idx] : bp);
    };

    const syncAllPreviewUI = () => {
      const activeParts = getActiveParts();
      const ready = !isCompare || buildMode === 'replace' || selectedSwapIdx.length === maxSwaps;

      // 上の電光掲示板もリアルタイムに現在の選択ビルドへ同期（交換した枠は黄色ハイライト！）
      activeParts.forEach((p, idx) => {
        const isChanged = isCompare && (buildMode === 'replace' || selectedSwapIdx.includes(idx));
        applySlotUI(idx, p, isChanged);
      });
      const curAvg = G.scoreOf(activeParts);
      const curRar = titleInfo(mode, curAvg);
      document.getElementById('boardAvgPreview').textContent = `${curAvg}点（${curRar.label}）`;

      // Swap Box 更新（大学・社会人のみ）
      if (isCompare && newRoll) {
        swapBox.classList.remove('hidden');
        document.getElementById('swapStageKicker').textContent =
          stageKey === 'univ' ? 'UNIVERSITY BUILD // 基礎値2つ交換 or 大卒能力全採用' : 'CORPORATE BUILD // 基礎値1つ交換 or 社会人能力全採用';
        document.getElementById('swapStageHeading').textContent =
          stageKey === 'univ'
            ? '🎓 大学スロットの能力をそのまま使うか、基礎値の能力【2つ】と交換するか選択'
            : '🏢 社会人スロットの能力で行くか、基礎値の能力【1つ】と交換するか決定';

        document.getElementById('btnModeSwapTitle').textContent =
          `🔄 基礎値の能力【${maxSwaps}つ】と交換する`;
        document.getElementById('btnModeSwapDesc').textContent =
          stageKey === 'univ'
            ? 'これまでの強みを3つ残し、選んだ2枠を大学スロットの能力に入れ替える'
            : 'これまでの強みを残し、選んだ1枠だけを社会人スロットの能力に入れ替える';
        document.getElementById('btnModeReplaceTitle').textContent =
          stageKey === 'univ' ? '✨ 大学スロットの能力を【全部】使う' : '✨ 社会人スロットの能力で【全部】行く';

        document.getElementById('btnModeSwap').classList.toggle('is-active', buildMode === 'swap');
        document.getElementById('btnModeReplace').classList.toggle('is-active', buildMode === 'replace');

        const chip = document.getElementById('swapCounterChip');
        if (buildMode === 'replace') {
          chip.textContent = `${meta.short}レポート全項目を採用中`;
          chip.className = 'px-3 py-1 rounded-full bg-sky-800 text-white text-xs font-black';
        } else if (selectedSwapIdx.length === maxSwaps) {
          chip.textContent = `赤丸更新 ${selectedSwapIdx.length} / ${maxSwaps} 選択OK ✓`;
          chip.className = 'px-3 py-1 rounded-full bg-red-700 text-white text-xs font-black';
        } else {
          chip.textContent = `あと ${maxSwaps - selectedSwapIdx.length}枠 選んでください (${selectedSwapIdx.length}/${maxSwaps})`;
          chip.className = 'px-3 py-1 rounded-full bg-red-500 text-white text-xs font-black animate-pulse';
        }

        document.getElementById('swapTapInstruction').textContent =
          buildMode === 'swap'
            ? `💡 下のリストをタップして、交換する【${maxSwaps}枠】を選べます（緑の＋表記が能力アップ枠です）`
            : `💡 現在は「${meta.short}スロットの能力をすべて使う」モードです（個別交換したい場合は左上のタブをタップ）`;

        // 比較リスト描画（紙の査定比較表＋赤ペン丸印デザイン）
        const rowsEl = document.getElementById('swapCompareRows');
        rowsEl.innerHTML = oldBase.map((bp, idx) => {
          const np = newRoll[idx];
          const diff = np.kmh && bp.kmh ? (np.kmh - bp.kmh) : (np.val - bp.val);
          const diffUnit = np.kmh && bp.kmh ? 'km/h' : '';
          const diffStr = diff > 0 ? `+${diff}${diffUnit}` : `${diff}${diffUnit}`;
          const diffCls = diff > 0 ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
            : (diff < 0 ? 'bg-rose-100 text-rose-800 border-rose-300' : 'bg-stone-100 text-stone-500 border-stone-300');

          const usingNew = buildMode === 'replace' || selectedSwapIdx.includes(idx);
          const activeP = usingNew ? np : bp;
          const rkB = getLetterRank(bp.val);
          const rkN = getLetterRank(np.val);
          const rkA = getLetterRank(activeP.val);

          return `
            <div data-swap-idx="${idx}" class="swap-row-card ${buildMode === 'swap' ? 'is-clickable' : ''} ${usingNew ? 'is-swapped' : ''}">
              <div class="w-16 shrink-0">
                <div class="text-xs font-black text-stone-900">${bp.label}</div>
                <div class="text-[9px] font-bold text-stone-500">${bp.originLabel || '高校査定'}</div>
              </div>
              <div class="flex-1 min-w-0 flex flex-wrap items-center gap-1.5 text-xs">
                <span class="px-1.5 py-0.5 rounded bg-stone-100 border border-stone-300 text-stone-700 font-bold ${usingNew ? 'opacity-50 line-through' : ''}">
                  旧:${rkB.rank} ${valText(bp)} <span class="hidden sm:inline text-[10px] text-stone-500">(${bp.name})</span>
                </span>
                <span class="text-stone-400 font-black">➔</span>
                <span class="px-1.5 py-0.5 rounded border ${usingNew ? 'bg-red-50 border-red-500 text-red-900 font-black' : 'bg-stone-50 border-stone-300 text-stone-600 font-bold'}">
                  ${meta.short}:${rkN.rank} ${valText(np)} <span class="hidden sm:inline text-[10px] text-stone-500">(${np.name})</span>
                </span>
                <span class="px-1.5 py-0.5 rounded border text-[10px] font-black ${diffCls}">${diffStr}</span>
              </div>
              <div class="shrink-0 text-right flex items-center gap-2">
                <span class="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-black ${usingNew ? 'bg-red-700 text-white' : 'bg-stone-200 text-stone-600'}">
                  ${buildMode === 'replace' ? '⭕全採用' : (usingNew ? '⭕更新' : '維持')}
                </span>
                <span class="font-led px-1.5 py-0.5 rounded text-xs font-black ${rkA.bg}">${rkA.rank}</span>
                <span class="font-led text-lg font-black ${usingNew ? 'text-red-700' : 'text-stone-900'} min-w-[34px] text-right">${valHTML(activeP)}</span>
              </div>
            </div>`;
        }).join('');

        const baseAvg = G.scoreOf(oldBase);
        const deltaAvg = Math.round((curAvg - baseAvg) * 10) / 10;
        const dSign = deltaAvg > 0 ? `+${deltaAvg}` : `${deltaAvg}`;
        document.getElementById('swapBuildSummary').innerHTML =
          `旧評点 ${baseAvg} ➔ <span class="text-stone-900">${curAvg}点（${curRar.label}）</span> <span class="${deltaAvg >= 0 ? 'text-emerald-700' : 'text-rose-700'}">(${dSign})</span>`;
      } else {
        swapBox.classList.add('hidden');
      }

      // 今期の市場トレンド新聞バナーも現在の選択ビルドでリアルタイム更新！
      syncBoardTrendUI(stageKey, mode, activeParts, nextFocusKey);

      // 順位縛りボタンの状態同期
      const boundHintEl = document.getElementById('draftBoundEffectHint');
      document.querySelectorAll('#draftBoundRow [data-bound]').forEach(b => {
        b.classList.toggle('is-active', b.dataset.bound === draftBound);
      });
      if (boundHintEl) {
        boundHintEl.textContent = draftBound === 'top3'
          ? `🔥 強気の縛り：3位以内なら契約金+${SC.TUNE.bound.top3.bonusMan.toLocaleString()}万円＆年俸ずっと${Math.round((SC.TUNE.bound.top3.salaryMult - 1) * 100)}%増し。4位以下は入団を断って次の進路へ（取り消し不可・その後は評価が下がる）`
            : (draftBound === 'shihaika'
              ? `📋 支配下縛り：支配下なら年俸ずっと${Math.round((SC.TUNE.bound.shihaika.salaryMult - 1) * 100)}%増し。育成指名なら入団を断って次の進路へ（取り消し不可・その後は評価が下がる）`
              : '🙇 縛りなし：育成指名でも入団します（宣言しても指名のされ方は変わりません）');
      }

      // ★ 12球団『調査書』到着メーター ＆ スカウト暫定評価更新
      const scout = getProvisionalScoutPreview(mode, activeParts, stageKey, nextFocusKey);
      const inq = scout.inquiry;
      document.getElementById('inquiryCountHeadline').innerHTML =
        `調査書 <span class="text-red-700 font-led text-3xl mx-0.5">${inq.count}</span> / 12球団 から到着！` +
        (inq.hotCount > 0 ? `<span class="ml-2 text-xs font-black text-red-700 bg-red-100 border border-red-300 px-2 py-0.5 rounded-full">🔥上位マーク ${inq.hotCount}球団</span>` : '');

      const envGrid = document.getElementById('inquiryEnvelopesGrid');
      if (envGrid) {
        envGrid.innerHTML = inq.teams.map((t, idx) => {
          const cls = t.hot ? 'is-hot' : (t.arrived ? 'is-arrived' : '');
          const icon = t.hot ? '🧧' : (t.arrived ? '✉️' : '▫️');
          return `<span class="inquiry-env-pill ${cls}" style="animation-delay:${(idx * 0.025).toFixed(3)}s">
            <span>${icon}</span><span>${t.name}</span>
          </span>`;
        }).join('');
      }
      ageBadge.textContent = (stageKey === 'dokuritsu' && state.entryAgeOverride) ? `🔥 独立L（${state.entryAgeOverride}歳・縛りで断った翌年）` : meta.ageLabel;
      document.getElementById('careerScoutRankPreview').textContent = scout.rankText;
      document.getElementById('careerScoutAdviceText').textContent = scout.advice;

      declareBtn.disabled = !ready;
      advBtn.disabled = !ready;

      if (stageKey === 'hs') {
        declareBtn.textContent = `🎤 プロ志望届を提出！（調査書${inq.count}球団・高卒18歳でドラフト会議へ！）`;
        advBox.classList.remove('hidden');
        nextWTitle.textContent = '🎓 大学4年間で重点強化するアピール武器（変更OK）';
        advBtn.textContent = '🎓 プロ見送り → 大学へ進学して調査書を増やす！（次回予告 ＆ 2枠更新）';
        advBtn.className = 'w-full py-3.5 px-4 rounded-xl bg-sky-900 hover:bg-sky-800 disabled:opacity-45 text-white font-black text-sm sm:text-base tracking-wide shadow transition cursor-pointer';
      } else if (stageKey === 'univ') {
        declareBtn.textContent = `🎤 プロ志望届を提出！（調査書${inq.count}球団・大卒22歳でドラフト会議へ！）`;
        advBox.classList.remove('hidden');
        nextWTitle.textContent = '🏢 社会人野球で重点強化するアピール武器（変更OK）';
        advBtn.textContent = '🏢 就職 → 社会人野球へ進んで最終強化！（次回予告 ＆ 1枠更新）';
        advBtn.className = 'w-full py-3.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 disabled:opacity-45 text-amber-200 font-black text-sm sm:text-base tracking-wide shadow transition cursor-pointer';
      } else if (stageKey === 'indie') {
        declareBtn.textContent = `🎤 プロ志望届を提出！（調査書${inq.count}球団・社会人25歳でドラフト会議へ！）`;
        advBox.classList.add('hidden');
      } else {
        declareBtn.textContent = `🎤 背水のプロ志望届を提出！（調査書${inq.count}球団・独立L26歳で逆襲のドラフトへ！）`;
        advBox.classList.add('hidden');
      }
    };

    const renderNextWeaponChips = () => {
      const weapons = G.FOCUS_WEAPONS[mode] || [];
      nextWRow.innerHTML = weapons.map(w =>
        `<button type="button" data-next-weapon="${w.key}" class="weapon-chip-btn ${w.key === nextFocusKey ? 'is-active' : ''}" style="padding:6px 10px;font-size:11px;">${w.label}</button>`
      ).join('');
    };

    // イベントハンドラ登録（クリーンアップ付き）
    const onModeSwap = () => {
      if (buildMode !== 'swap') { buildMode = 'swap'; sfx.tick(); syncAllPreviewUI(); }
    };
    const onModeReplace = () => {
      if (buildMode !== 'replace') { buildMode = 'replace'; sfx.tick(); syncAllPreviewUI(); }
    };
    const onRowClick = (e) => {
      if (buildMode !== 'swap') return;
      const card = e.target.closest('[data-swap-idx]');
      if (!card) return;
      const idx = Number(card.dataset.swapIdx);
      if (maxSwaps === 1) {
        selectedSwapIdx = [idx];
      } else {
        if (selectedSwapIdx.includes(idx)) {
          selectedSwapIdx = selectedSwapIdx.filter(x => x !== idx);
        } else {
          if (selectedSwapIdx.length >= maxSwaps) selectedSwapIdx.shift();
          selectedSwapIdx.push(idx);
        }
      }
      sfx.tick();
      syncAllPreviewUI();
    };
    const onWeaponClick = (e) => {
      const b = e.target.closest('[data-next-weapon]');
      if (!b) return;
      nextFocusKey = b.dataset.nextWeapon;
      sfx.tick();
      renderNextWeaponChips();
      syncAllPreviewUI();
    };

    const boundRowEl = document.getElementById('draftBoundRow');
    const onBoundClick = (e) => {
      const b = e.target.closest('[data-bound]');
      if (!b) return;
      draftBound = b.dataset.bound;
      state.draftBound = draftBound;
      sfx.tick();
      syncAllPreviewUI();
    };

    const cleanup = () => {
      document.getElementById('btnModeSwap').removeEventListener('click', onModeSwap);
      document.getElementById('btnModeReplace').removeEventListener('click', onModeReplace);
      document.getElementById('swapCompareRows').removeEventListener('click', onRowClick);
      if (boundRowEl) boundRowEl.removeEventListener('click', onBoundClick);
      nextWRow.removeEventListener('click', onWeaponClick);
      declareBtn.removeEventListener('click', onDeclare);
      advBtn.removeEventListener('click', onAdvance);
    };

    const onDeclare = () => {
      if (isCompare && buildMode === 'swap' && selectedSwapIdx.length !== maxSwaps) return;
      const chosen = getActiveParts();
      cleanup();
      sfx.hankoStamp(true);
      area.classList.add('hidden');
      resolve({ action: 'draft', chosenParts: chosen, nextFocusKey, draftBound });
    };

    const onAdvance = () => {
      if (isCompare && buildMode === 'swap' && selectedSwapIdx.length !== maxSwaps) return;
      const chosen = getActiveParts();
      const nextStage = stageKey === 'hs' ? 'univ' : 'indie';
      cleanup();
      sfx.btnLevelUp(stageKey === 'hs' ? 2 : 3);
      area.classList.add('hidden');
      resolve({ action: 'advance', nextStage, chosenParts: chosen, nextFocusKey });
    };

    document.getElementById('btnModeSwap').addEventListener('click', onModeSwap);
    document.getElementById('btnModeReplace').addEventListener('click', onModeReplace);
    document.getElementById('swapCompareRows').addEventListener('click', onRowClick);
    if (boundRowEl) boundRowEl.addEventListener('click', onBoundClick);
    nextWRow.addEventListener('click', onWeaponClick);
    declareBtn.addEventListener('click', onDeclare);
    advBtn.addEventListener('click', onAdvance);

    renderNextWeaponChips();
    syncAllPreviewUI();
    area.classList.remove('hidden');
  });
}

// ★ 最終3Dスカウト視察後に「監督リクエスト」が発生したときだけ開く最終覚醒ボード演出
async function runFinalRequestBoard(player) {
  if (!player.request || !player.request.show) return;
  showScreen('screenBoard');
  document.getElementById('careerInteractiveArea').classList.add('hidden');
  updateCareerStepperUI('draft', player.name, player.position);

  const pct = Math.round(player.tap.rule.upgradeRate * 100);
  document.getElementById('boardSubKicker').textContent = 'FINAL SCOUT REVIEW // スカウト最終再査定';
  document.getElementById('boardMainTitle').textContent = '🚨 視察試合リクエスト覚醒ジャッジ';
  document.getElementById('boardTimingBadge').textContent = `${player.tap.rule.short}（リクエスト率 ${pct}%）`;
  document.getElementById('boardPlayBadge').textContent = player.initPlay.short;

  buildSlotRowsSkeleton(player.initialParts);
  player.initialParts.forEach((p, i) => applySlotUI(i, p, false));
  document.getElementById('boardAvgPreview').textContent = `点 ${player.initialAvg}（${player.initPlay.label}）`;

  if (!player.upgraded) {
    const isRb = player.request.color === 'rainbow';
    bgm.duck(5200);
    sfx.requestAlarmKyuin(isRb);
    setPachiFrameGlow('red');
    triggerFlash('bg-red-500');
    triggerShake(false);
    const bp = document.getElementById('boardPatoLamp');
    if (bp) bp.classList.add('is-lit');
    document.getElementById('boardFooterMsg').textContent = '🚨 緊急警報！！視察試合の判定に監督リクエスト発動！！';
    await sleep(780);
    if (state.skipRequested) return;
    await showReplayModal(player);
    if (bp) bp.classList.remove('is-lit');
    setPachiFrameGlow(null);
    document.getElementById('boardFooterMsg').textContent = '判定通り。現在の能力でドラフト会議へ向かう！';
    await sleep(700);
  } else {
    const isRb = player.request && player.request.color === 'rainbow';
    bgm.duck(5400);
    sfx.requestAlarmKyuin(isRb);
    setPachiFrameGlow(isRb ? 'rainbow' : 'red');
    triggerFlash(isRb ? 'bg-yellow-200' : 'bg-red-500');
    triggerShake(true);
    const bp = document.getElementById('boardPatoLamp');
    if (bp) bp.classList.add('is-lit');
    document.getElementById('boardFooterMsg').textContent = '🚨 緊急警報！！視察試合の判定に監督リクエスト発動！！';
    await sleep(780);
    if (state.skipRequested) return;

    await showReplayModal(player);
    triggerKyuinPatoLamp();
    setPachiFrameGlow('rainbow');
    bgm.play('fever_victory', { toast: true, customSub: '🚨 OVERTURNED!! // ドラフト直前に能力覚醒!!' });
    sfx.fanfare();
    triggerFlash('bg-yellow-200');
    triggerShake(player.finalPlay.tier >= 3);

    for (const idx of player.upgradedIdx) {
      applySlotUI(idx, player.finalParts[idx], true);
      await sleep(260);
    }
    document.getElementById('boardAvgPreview').textContent = `点 ${player.initialAvg} → ${player.finalAvg}（${player.finalPlay.label}）`;
    document.getElementById('boardFooterMsg').textContent = '判定が覆った！！スカウト評価が急上昇してドラフト会場へ！！';
    await sleep(950);
  }
}

function applySlotUI(i, part, awake) {
  const row = document.getElementById(`sRow-${i}`);
  if (!row) return;
  const rk = getLetterRank(part.val);
  const isA = part.val >= 80;
  document.getElementById(`sBar-${i}`).style.backgroundColor = rk.hex;
  document.getElementById(`sTeam-${i}`).textContent = `${part.team}タイプ${isA ? '（⭕特A評価！）' : ''}`;
  const nEl = document.getElementById(`sName-${i}`);
  nEl.innerHTML = `${nameHTML(part.name)} <span class="text-[10px] font-bold text-stone-500">級の${part.label}</span>`;
  nEl.className = isA ? 'text-sm font-black text-red-700 leading-snug break-keep' : 'text-sm font-black text-stone-900 leading-snug break-keep';
  const rEl = document.getElementById(`sRank-${i}`);
  rEl.textContent = rk.rank;
  rEl.className = `font-led min-w-[28px] h-7 px-1 rounded-md flex items-center justify-center font-black text-xs ${rk.bg}`;
  const vEl = document.getElementById(`sVal-${i}`);
  vEl.innerHTML = valHTML(part);
  vEl.className = `font-led text-2xl font-black ${part.kmh ? 'whitespace-nowrap' : 'w-10'} text-right ${isA ? 'text-red-700' : 'text-stone-900'}`;
  if (isA || awake) {
    row.className = `flex items-center justify-between gap-2 p-3 rounded-xl red-pen-circle ${awake ? 'slot-shatter-upgrade' : 'slot-locked'}`;
  } else {
    row.className = 'flex items-center justify-between gap-2 p-3 rounded-xl bg-white border border-stone-300 shadow-sm slot-locked';
  }
}

// 監督リクエストの演出（パチンコ風。js/gacha-request-fx.js）。2枠上がったときと UR になったときは金・虹、ほかは赤
async function showReplayModal(player) {
  if (!window.GachaRequestFX || !player.request) return;
  const dirKey = player.tap.dir ? player.tap.dir.key : 'CF';
  const upgrades = player.upgradedIdx.map(i => {
    const b = player.initialParts[i], a = player.finalParts[i];
    return {
      label: a.label,
      beforeRank: getLetterRank(b.val).rank, beforeVal: valText(b),
      afterName: a.name, afterRank: getLetterRank(a.val).rank, afterVal: valText(a),
      diff: a.kmh && b.kmh ? `${a.kmh - b.kmh}km/h` : `${a.val - b.val}`
    };
  });
  await window.GachaRequestFX.run({
    mode: player.mode, color: player.request.color, count: player.upgradedIdx.length,
    side: dirKey === 'RF' || dirKey === 'RCF' ? 'right' : 'left',
    kmh: player.shownSpeed || 155,
    tapLabel: `${player.tap.rule.code}　リクエスト ${Math.round(player.tap.rule.upgradeRate * 100)}%`,
    upgrades, sound: sfx.enabled,
    isSkipped: () => state.skipRequested
  });
}

/* =========================================================================
   5-B. スカウト注目度（★1〜★5）算出 ＆ 12球団AI模擬ドラフト会議エンジン
   ・実力（能力平均・突出武器）と注目度（3D視察プレー結果・パチンコ演出の派手さ）の2軸評価！
   ・球団ごとの補強ポイント＆スカウト好みの違いで「競合ドラ1」「一本釣り」「隠し玉下位指名→下克上」が生まれる
   ========================================================================= */
// 12球団（指名先の名前と色だけ。好みは遊ぶたびにくじで決まる架空の設定。js/scout-core.js）
const NPB_12_SCOUTS = SC.TEAMS;

function evaluateDraftProfile(player) {
  const lv = player.finalPlay.level; // 0:N, 1:R, 2:SR, 3:SSR, 4:UR
  const sortedParts = player.finalParts.slice().sort((a, b) => b.val - a.val);
  const maxPart = sortedParts[0];
  const secondPart = sortedParts[1] || maxPart;
  const minPart = sortedParts[sortedParts.length - 1];
  const spread = maxPart.val - minPart.val;
  const aCount = player.finalParts.filter(p => p.val >= 80).length;
  const legendParts = player.finalParts.filter(p => p.team && (p.team.includes('OB') || p.team.includes('MLB')));

  // 1) スカウト注目度（HEAT 15〜100）：総合ランク ＋ 年齢ブランド ＋ 希少A/S武器ボーナス ＋ レジェンド継承度！
  let heat = 28 + lv * 12; // N=28, R=40, SR=52, SSR=64, UR=76
  const reasons = [];

  if (player.career === 'hs') {
    heat += 11;
    reasons.push('🧢 高卒18歳ロマン株');
  } else if (player.career === 'univ') {
    heat += 5;
    reasons.push('🎓 大学球界の即戦力');
  } else {
    heat += 2;
    reasons.push('🏢 社会人屈指の実戦派');
  }

  // 突出した一芸武器ボーナス（Aランク以上がレアになったため、80超えが1つあるだけでスカウト大注目！）
  if (maxPart.val >= 86) {
    heat += 20;
    reasons.push(`👑 規格外の怪物武器「${maxPart.label} ${valText(maxPart)}」`);
  } else if (maxPart.val >= 82) {
    heat += 16;
    reasons.push(`💎 世代屈指の特A武器「${maxPart.label} ${valText(maxPart)}」`);
  } else if (maxPart.val >= 80) {
    heat += 13;
    reasons.push(`✨ 希少Aランク武器「${maxPart.label} ${valText(maxPart)}」`);
  } else if (maxPart.val >= 77) {
    heat += 8;
    reasons.push(`🔥 上位B武器「${maxPart.label} ${valText(maxPart)}」`);
  } else if (maxPart.val >= 75) {
    heat += 4;
  }

  if (aCount >= 2) {
    heat += 10;
    reasons.push(`🔥 Aランク${aCount}項目揃いの超逸材`);
  } else if (secondPart.val >= 77) {
    heat += 5;
    reasons.push(`⚡ 二刀の好武器（${maxPart.label}＆${secondPart.label}）`);
  }

  if (legendParts.length >= 2) {
    heat += 7;
    reasons.push(`🌟 レジェンド級才能を${legendParts.length}枠継承`);
  } else if (legendParts.length === 1) {
    heat += 4;
    reasons.push(`🌟 ${legendParts[0].name}級の才能片鱗`);
  }

  if (minPart.val <= 54 && maxPart.val >= 80) {
    reasons.push(`🎲 弱点（${minPart.label}${valText(minPart)}）抱える劇薬`);
  }

  heat = Math.max(15, Math.min(100, Math.round(heat)));
  const stars = heat >= 84 ? 5 : (heat >= 68 ? 4 : (heat >= 52 ? 3 : (heat >= 38 ? 2 : 1)));
  const starStr = '★'.repeat(stars) + '☆'.repeat(5 - stars);

  // 2) 実力×年齢×尖り具合から決まる「ドラフト番付タイプ」
  let archetype = '';
  let forecastRank = '';
  let forecastNote = '';

  if (lv >= 3 && stars >= 4) {
    archetype = lv >= 4 ? '👑 10年に1人の超目玉' : '👑 世代No.1の目玉候補';
    forecastRank = lv >= 4 ? 'ドラフト1位競合必至！（4〜6球団注目）' : 'ドラフト1位入札濃厚（複数球団競合か）';
    forecastNote = '実力・スター性ともに文句なしの特Aランク。1巡目入札での激しいくじ引き争奪戦が予想される。';
  } else if (player.career === 'hs' && (lv >= 2 || maxPart.val >= 84)) {
    archetype = '🌟 高校球界の怪物ロマン株';
    forecastRank = 'ドラフト1位（競合または一本釣り濃厚）';
    forecastNote = '18歳にしてプロ主力級の武器を持つ超高校級素材！将来性を高く買う球団が1巡目で入札する見込み。';
  } else if (maxPart.val >= 83 && spread >= 22) {
    archetype = '⚡ 劇薬ロマン一芸枠';
    forecastRank = '単独1位〜ドラフト3位（球団により評価真っ二つ）';
    forecastNote = `「${maxPart.label} ${valText(maxPart)}」の破壊力は世代屈指。弱点に目をつぶってでも欲しがるロマン派球団が狙う！`;
  } else if (lv >= 2) {
    archetype = player.career === 'indie' ? '🏢 即戦力スペシャリスト' : '🎯 即戦力上位候補';
    forecastRank = '外れ1位〜ドラフト2位・3位予想';
    forecastNote = '能力のまとまりが良く計算が立つ好選手。1巡目抽選を外した球団や2巡目ウェーバーでの指名有力候補。';
  } else if (lv === 1 || stars >= 3) {
    archetype = '🔥 支配下中位チャレンジャー';
    forecastRank = 'ドラフト3位〜5位予想';
    forecastNote = 'キラリと光る持ち味があり、補強ポイントが合致する球団から中位〜下位での指名がかかる見込み。';
  } else {
    archetype = '🌱 支配下下位〜育成ギリギリ候補';
    forecastRank = 'ドラフト6位〜育成ドラフト予想';
    forecastNote = '支配下枠で滑り込めるか、育成指名からの下克上になるか…会議終盤まで目が離せない緊張の立場！';
  }

  // 3) 調査書データと完全連動して球団興味ランキングを作成（調査書を送った球団が優先的に指名！）
  const inq = player.inquiryInfo || computeInquiryLetters(player.mode, player.finalParts, player.career, player.focusKey);
  const inquiryCount = inq.count;
  const hotCount = inq.hotCount;
  // 縛りは注目度を上げない（指名のされ方は変わらない。成功したときだけごほうび）
  if (player.draftBound === 'top3') reasons.unshift('⚖️ 上位3位縛り宣言');
  else if (player.draftBound === 'shihaika') reasons.unshift('📋 支配下縛り');
  if (inq.trendFit && inq.trendFit.tone === 'good') {
    heat = Math.min(100, heat + 6);
    reasons.unshift(`📰 市場追い風（${inq.trend.tag}）`);
  } else if (inq.trendFit && inq.trendFit.tone === 'bad') {
    heat = Math.max(15, heat - 5);
    reasons.unshift(`📰 市場逆風（${inq.trend.tag}）`);
  }
  reasons.unshift(`✉️ 調査書 ${inquiryCount}/12球団`);

  // 指名の予想は、ドラフトの決め方（調査書の数と上位マーク）と同じ表から出す
  const fc = SC.forecastOf(inq);
  forecastRank = fc.text;
  forecastNote = {
    kyogo: '上位マークの球団が多く、1巡目入札での抽選が濃厚。',
    top: '上位マークの球団が1位入札に動く可能性がある。入札が無ければ外れ1位〜上位指名。',
    upper: '1巡目の入札が無くても、上位で名前が呼ばれる見込み。',
    middle: '補強ポイントが合う球団から、中位での指名が見込める。',
    lower: '中位〜下位での指名争い。育成もありうる。会議の終盤まで目が離せない。',
    edge: '支配下の最後の枠か、育成指名か。ぎりぎりの立場。',
    none: '調査書が届いていない。指名漏れの覚悟が要る。'
  }[fc.key] || forecastNote;
  const teamInterests = inq.sortedTeams;

  return { heat, stars, starStr, inquiryCount, hotCount, trendTone: inq.trendFit ? inq.trendFit.tone : 'neutral', trendTag: inq.trend ? inq.trend.tag : '', inquiryTeams: inq.teams, reasons: reasons.slice(0, 4), archetype, forecastRank, forecastNote, teamInterests };
}

function initDraftPanelUI(player) {
  const prof = evaluateDraftProfile(player);
  player.draftProfile = prof;
  player.draftResult = null;

  document.getElementById('cardCareerBadge').textContent =
    player.careerPathLabel || player.careerShort;
  document.getElementById('cardAttentionStars').textContent = `✉️ 調査書 ${prof.inquiryCount}/12球団（${prof.starStr}）`;
  document.getElementById('cardDraftTeamStamp').textContent = '📋 ドラフト会議 指名待ち';
  document.getElementById('cardDraftTeamStamp').className = 'font-black text-stone-700';

  const inqBadge = document.getElementById('draftInquiryTotalBadge');
  if (inqBadge) inqBadge.textContent = `✉️ 調査書 ${prof.inquiryCount} / 12球団`;
  document.getElementById('draftArchetypeBadge').textContent = prof.archetype;
  document.getElementById('draftStarText').textContent = prof.starStr;
  document.getElementById('draftHeatNum').textContent = `HEAT ${prof.heat}`;
  document.getElementById('draftReasonChips').innerHTML = prof.reasons.map(r =>
    `<span class="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-[10px] font-bold text-amber-200">${r}</span>`
  ).join('');
  document.getElementById('draftForecastRank').textContent = prof.forecastRank;
  document.getElementById('draftForecastNote').textContent = prof.forecastNote;

  const top3 = prof.teamInterests.slice(0, 3).map(t => t.name).join('・');
  document.getElementById('draftInterestedHint').textContent = `熱視線：${top3} など`;
  document.getElementById('draftRoundStatus').textContent = '📢 12球団スカウト着席完了！まもなく第1巡入札が始まります…';

  const grid = document.getElementById('draftTeamsGrid');
  const inqMap = new Map((prof.inquiryTeams || []).map(x => [x.name, x]));
  grid.innerHTML = NPB_12_SCOUTS.map((t, idx) => {
    const iq = inqMap.get(t.name);
    const subTxt = iq && iq.hot ? '🧧 1位候補マーク' : (iq && iq.arrived ? '✉️ 調査書送付済' : '未送付');
    const subCls = iq && iq.hot ? 'text-rose-300' : (iq && iq.arrived ? 'text-amber-200' : 'text-slate-500');
    return `
    <div id="dTeamCell-${idx}" class="draft-team-cell">
      <span class="inline-block w-2 h-2 rounded-full mr-1 align-middle" style="background:${t.color}"></span>
      <span class="align-middle">${t.name}</span>
      <div id="dTeamSub-${idx}" class="text-[9px] ${subCls} font-bold mt-0.5">${subTxt}</div>
    </div>`;
  }).join('');

  document.getElementById('draftLotteryStage').classList.add('hidden');
  document.getElementById('draftFinalBanner').classList.add('hidden');
  document.getElementById('runDraftSimBtn').classList.add('hidden');
  }

// 指名の速報：AIドラフトの12球団が実在の選手を指名していく様子を1人ずつ流す（作った選手の番が来たら止める。発表は会議の画面で）
async function playPickTicker(events) {
  const box = document.getElementById('draftPickTicker');
  const statusEl = document.getElementById('draftRoundStatus');
  if (!box) return;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rLabel = r => (r === 1 ? '1巡目（入札）' : r === 1.5 ? '外れ1位' : r === 7 ? '育成' : `${r}巡目`);
  box.innerHTML = '<div class="text-[10px] text-slate-500 mb-1">タップで早送り</div>';
  box.classList.remove('hidden');
  let fast = false;
  box.onclick = () => { fast = true; };
  let cur = null;
  for (const e of events) {
    if (e.isMe) break;
    if (e.round !== cur) {
      cur = e.round;
      box.insertAdjacentHTML('beforeend', `<div class="pt-1.5 text-amber-300 font-black">【${rLabel(cur)}】</div>`);
      statusEl.textContent = cur === 1 ? '📢 第1巡選択希望選手…12球団が入札！' : `⏳ ${rLabel(cur)}の指名…名前はまだ呼ばれない…`;
      if (!fast) await sleep(450);
    }
    const t = NPB_12_SCOUTS.find(x => x.name === e.team);
    const idx = NPB_12_SCOUTS.findIndex(x => x.name === e.team);
    const lot = e.bidders && e.bidders.length > 1 ? `<span class="text-rose-300">（${e.bidders.length}球団の抽選）</span>` : '';
    box.insertAdjacentHTML('beforeend', `<div><span class="inline-block w-2 h-2 rounded-full mr-1 align-middle" style="background:${t ? t.color : '#999'}"></span>${esc(e.team)}：<span class="text-white">${esc(e.name)}</span>${lot}</div>`);
    box.scrollTop = box.scrollHeight;
    const cell = idx >= 0 ? document.getElementById(`dTeamCell-${idx}`) : null;
    if (cell && !fast) { cell.classList.add('is-scanning'); setTimeout(() => cell.classList.remove('is-scanning'), 140); }
    if (!fast) { sfx.tick(); await sleep(e.round === 1 ? 260 : 120); }
  }
  box.onclick = null;
}

// ★ 12球団AI模擬ドラフト会議の実行！（1位競合くじ引き ／ 単独1位 ／ 外れ1位〜育成 ／ 順位縛り見送り＆指名漏れ→逆襲リベンジ！）
async function runInteractiveDraftConference(opts = {}) {
  const player = state.currentPlayer;
  if (!player || state.draftRunning) return { accepted: true };
  state.draftRunning = true;
  sfx.init();

  const prof = player.draftProfile || evaluateDraftProfile(player);
  const btn = document.getElementById('runDraftSimBtn');
  const statusEl = document.getElementById('draftRoundStatus');
  const lotStage = document.getElementById('draftLotteryStage');
  const finBanner = document.getElementById('draftFinalBanner');
  const revBox = document.getElementById('draftRevengeBox');

  btn.disabled = true;
  btn.classList.add('hidden');
  lotStage.classList.add('hidden');
  finBanner.classList.add('hidden');
  if (revBox) revBox.classList.add('hidden');

  NPB_12_SCOUTS.forEach((_, idx) => {
    const c = document.getElementById(`dTeamCell-${idx}`);
    const s = document.getElementById(`dTeamSub-${idx}`);
    if (c) c.className = 'draft-team-cell';
    if (s) { s.textContent = '検討中…'; s.className = 'text-[9px] text-slate-400 font-bold mt-0.5'; }
  });

  // 指名は調査書で決まる（js/scout-core.js の decideDraft）：上位マーク（🧧）の球団が1位入札、無ければ届いた球団の数で順位が決まる。
  // 縛りの宣言は指名のされ方を変えない
  const inq = player.inquiryInfo || computeInquiryLetters(player.mode, player.finalParts, player.career, player.focusKey);
  // AIドラフト本体の12球団AIで指名する（js/scout-draft-engine.js）。読み込めないときは調査書の表で決める
  let decision, engineRes = null;
  try {
    statusEl.textContent = '📢 12球団の編成会議が始まります…';
    const w = await ScoutDraftEngine.load();
    const stats = {}; player.finalParts.forEach(x => { stats[x.key] = x.val; });
    engineRes = ScoutDraftEngine.simulate(w, { entry: { sid: 'scout', mode: player.mode, name: player.name, position: player.position, rarity: player.finalPlay.code, stats }, inquiry: inq, stage: player.career });
    const tObj = n => inq.teams.find(t => t.name === n) || NPB_12_SCOUTS.find(t => t.name === n);
    decision = { bidCount: engineRes.bidCount, bidders: engineRes.bidders.map(tObj), finalRound: engineRes.finalRound, winner: engineRes.team ? tObj(engineRes.team) : null };
    if (engineRes.bidCount === 1) decision.winner = decision.bidders[0];
    if (engineRes.bidCount >= 2) decision.winner = null;
  } catch (e) {
    engineRes = null;
    decision = SC.decideDraft(inq);
  }
  let bidCount = decision.bidCount;
  let finalRound = decision.finalRound; // 1=1位, 1.5=外れ1位, 2..6=2〜6位, 7=育成1位, 8=指名漏れ

  // Stage 1: 第1巡選択希望選手・12球団スキャンルーレット演出
  statusEl.textContent = '📢「第1巡選択希望選手…」12球団が入札用紙を提出中…';
  bgm.duck(3500);
  for (let step = 0; step < 14; step++) {
    const idx = step % 12;
    NPB_12_SCOUTS.forEach((_, j) => {
      const el = document.getElementById(`dTeamCell-${j}`);
      if (el) el.classList.toggle('is-scanning', j === idx || j === (idx + 6) % 12);
    });
    sfx.tick();
    await sleep(85);
  }
  NPB_12_SCOUTS.forEach((_, j) => {
    const el = document.getElementById(`dTeamCell-${j}`);
    if (el) el.classList.remove('is-scanning');
  });

  if (engineRes) await playPickTicker(engineRes.events);

  let winnerTeam = null;
  let rankLabel = '';

  if (bidCount >= 1) {
    const bidders = decision.bidders;
    const bidderNames = new Set(bidders.map(b => b.name));

    NPB_12_SCOUTS.forEach((t, idx) => {
      const cell = document.getElementById(`dTeamCell-${idx}`);
      const sub = document.getElementById(`dTeamSub-${idx}`);
      if (bidderNames.has(t.name)) {
        cell.classList.add('is-bid');
        sub.textContent = '🔥 1位入札!!';
        sub.className = 'text-[9px] text-yellow-300 font-black mt-0.5';
      } else {
        sub.textContent = '他選手を指名';
      }
    });

    if (bidCount === 1) {
      winnerTeam = bidders[0];
      rankLabel = 'ドラフト1位（単独一本釣り）';
      sfx.fanfare();
      triggerFlash('bg-yellow-200');
      statusEl.textContent = `🎯 ${winnerTeam.name}が単独1位指名！！見事一本釣り！！`;
      await sleep(650);
    } else {
      sfx.requestAlarmKyuin(bidCount >= 4);
      triggerFlash('bg-yellow-200');
      triggerShake(true);
      statusEl.textContent = `🚨 緊急速報！！なんと ${bidCount}球団 が1位指名で競合！！抽選へ！！`;

      const lotTitle = document.getElementById('draftLotteryTitle');
      const envBox = document.getElementById('draftEnvelopesBox');
      lotTitle.textContent = `🔥 ${bidders.map(b => b.name).join('・')} の${bidCount}球団競合！！封筒を1枚タップして開封せよ！`;
      envBox.innerHTML = '';
      lotStage.classList.remove('hidden');

      const shuffled = bidders.slice().sort(() => Math.random() - 0.5);
      winnerTeam = await new Promise(resolve => {
        shuffled.forEach((teamObj, eIdx) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'draft-envelope-btn';
          b.style.animationDelay = `${(eIdx * 0.18).toFixed(2)}s`;
          b.innerHTML = `<div class="text-lg leading-none mb-1">✉️</div><div>抽選封筒 #${eIdx + 1}</div><div class="text-[10px] text-amber-700 font-bold mt-0.5">タップで開封</div>`;
          b.addEventListener('click', () => resolve(teamObj), { once: true });
          envBox.appendChild(b);
        });
      });

      lotStage.classList.add('hidden');
      triggerKyuinPatoLamp();
      rankLabel = `ドラフト1位（${bidCount}球団競合）`;
    }
  } else {
    NPB_12_SCOUTS.forEach((_, idx) => {
      const sub = document.getElementById(`dTeamSub-${idx}`);
      if (sub) sub.textContent = '1巡目 他選手';
    });
    statusEl.textContent = '💦 第1巡入札では名前が呼ばれず… 外れ1位・2巡目以降を待ちます…';
    sfx.whiff();
    await sleep(780);

    const sequence = engineRes ? [{ r: finalRound, label: SC.roundLabel(finalRound, 0) }].filter(x => x.r < 8) : [
      { r: 1.5, label: '外れ1位（1巡目再入札）' },
      { r: 2,   label: 'ドラフト2位' },
      { r: 3,   label: 'ドラフト3位' },
      { r: 4,   label: 'ドラフト4位' },
      { r: 5,   label: 'ドラフト5位' },
      { r: 6,   label: 'ドラフト6位' },
      { r: 7,   label: '育成ドラフト1位' }
    ];

    for (const step of sequence) {
      statusEl.textContent = `⏳ 現在【${step.label}】の指名中… 名前は呼ばれるか…！？`;
      for (let k = 0; k < 3; k++) {
        const pickIdx = Math.floor(Math.random() * 12);
        const cell = document.getElementById(`dTeamCell-${pickIdx}`);
        if (cell) { cell.classList.add('is-scanning'); setTimeout(() => cell.classList.remove('is-scanning'), 125); }
        sfx.tick();
        await sleep(130);
      }

      if (step.r === finalRound) {
        winnerTeam = decision.winner;
        rankLabel = step.label;
        if (step.r <= 2) {
          sfx.fanfare();
          triggerFlash('bg-yellow-200');
        } else {
          sfx.hankoStamp(true);
        }
        break;
      } else {
        await sleep(180);
      }
    }
  }

  // ★ 順位縛りチェック ＆ 指名漏れ判定！
  const bound = player.draftBound || 'any';
  const isUndrafted = (finalRound === 8 || !winnerTeam);
  const isBoundMiss = !isUndrafted && SC.boundMissed(bound, finalRound);

  if (isUndrafted || isBoundMiss) {
    NPB_12_SCOUTS.forEach((_, idx) => {
      const sub = document.getElementById(`dTeamSub-${idx}`);
      if (sub) { sub.textContent = '選択終了'; sub.className = 'text-[9px] text-rose-400 font-bold mt-0.5'; }
    });
    sfx.whiff();
    triggerShake(false);

    // 指名漏れは次の進路で出直す（上乗せ付き）。縛りで断ったときは独立Lで1年待ち、今の能力のまま翌年のドラフトへ
    const curEntryAge = player.entryAge || (STAGE_META[player.career] || STAGE_META.hs).entryAge;
    const nextRevengeStage = isBoundMiss ? 'dokuritsu' : (player.career === 'hs' ? 'univ' : (player.career === 'univ' ? 'indie' : 'dokuritsu'));
    const nextStageName = isBoundMiss ? `🔥 独立リーグ（翌年・${curEntryAge + 1}歳。能力はそのまま）`
      : nextRevengeStage === 'univ' ? '🎓 大学野球（4年後・2枠更新）'
      : (nextRevengeStage === 'indie' ? '🏢 社会人野球（3年後・1枠更新）' : '🔥 独立リーグ（翌年・背水の覚醒1枠更新）');

    const revSub = document.getElementById('draftRevengeSub');
    const revHead = document.getElementById('draftRevengeHeadline');
    const revDesc = document.getElementById('draftRevengeDesc');
    const btnGoRev = document.getElementById('btnGoRevengeStage');
    const btnFallback = document.getElementById('btnFallbackAccept');

    if (isUndrafted) {
      statusEl.textContent = '💦「全球団、選択終了…」無念の指名漏れとなりました…';
      revSub.textContent = 'UNDRAFTED // 屈辱の指名漏れ…ここから這い上がれ！';
      revHead.textContent = `無念の指名漏れ…（事前調査書 ${prof.inquiryCount}球団）`;
      if (player.career === 'dokuritsu') {
        // 独立Lでの指名漏れは最後：調査書が SC.TUNE.lastStandLetters 通以上なら育成の最後の枠、足りなければここで現役を終える
        const canSlot = prof.inquiryCount >= SC.TUNE.lastStandLetters;
        revDesc.textContent = canSlot
          ? '独立リーグでの最後の挑戦も、支配下では名前が呼ばれませんでした。調査書を送ってくれた球団が、育成の最後の枠で手を挙げています。'
          : (prof.inquiryCount ? `独立リーグでの最後の挑戦でしたが、調査書は${prof.inquiryCount}通だけ。手を挙げる球団は現れませんでした。ここでユニフォームを脱ぎます。` : '独立リーグでの最後の挑戦でしたが、調査書は1通も届きませんでした。ここでユニフォームを脱ぎます。');
        btnGoRev.textContent = '⚾ 現役を終える';
        btnGoRev.classList.toggle('hidden', canSlot);
        btnFallback.textContent = '🌱 育成の最後の枠でプロ入りする';
        btnFallback.classList.toggle('hidden', !canSlot);
      } else {
        revDesc.textContent = `待合室に名前が呼ばれることはありませんでした。しかしこの悔しさをバネに【${nextStageName}】へ進めば、リベンジ覚醒ボーナス付きで能力を鍛え直して再挑戦できます！`;
        btnGoRev.textContent = `🔥 ${nextStageName}へ進み、スカウトを見返すリベンジ修行へ！！`;
        btnGoRev.classList.remove('hidden');
        btnFallback.classList.add('hidden');
      }
    } else {
      const bName = bound === 'top3' ? '上位3位縛り' : '支配下縛り';
      statusEl.textContent = `⚡【${bName}発動】${winnerTeam.name}が${rankLabel}で指名検討も、条件未達につきプロ入り拒否・見送り！`;
      revSub.textContent = `RANK BOUND TRIGGERED // ${bName}により入団見送り！`;
      revHead.textContent = `${winnerTeam.name}の${rankLabel}評価を蹴り、さらなる高みへ！`;
      revDesc.textContent = `宣言した「${bName}」に届かなかったため、入団を断りました。縛りは取り消せません。【${nextStageName}】で1年待ち、能力は入れ替えずに翌年のドラフトに出ます。断ったことで各球団の興味も少し下がります。`;
      btnGoRev.textContent = `🔥 ${nextStageName}へ進んで、もう一度ドラフトを目指す`;
      btnGoRev.classList.remove('hidden');
      btnFallback.classList.add('hidden');
    }

    revBox.classList.remove('hidden');

    const userChoice = await new Promise(resolve => {
      const onRev = () => { cleanupRev(); resolve('revenge'); };
      const onAcc = () => { cleanupRev(); resolve('accept_fallback'); };
      const cleanupRev = () => {
        btnGoRev.removeEventListener('click', onRev);
        btnFallback.removeEventListener('click', onAcc);
      };
      btnGoRev.addEventListener('click', onRev);
      btnFallback.addEventListener('click', onAcc);
    });

    revBox.classList.add('hidden');

    if (userChoice === 'revenge' && isUndrafted && player.career === 'dokuritsu') {
      // 現役を終える（プロ入りならず）
      state.draftRunning = false;
      statusEl.textContent = '⚾ プロ入りはならなかった。それでも、ここまで追いかけた日々は消えない。';
      return { accepted: false, ended: true };
    }
    if (userChoice === 'revenge') {
      state.draftRunning = false;
      if (isBoundMiss) state.boundPenalty = SC.TUNE.boundMissPenalty;
      return { accepted: false, nextStage: nextRevengeStage, undrafted: isUndrafted, boundMiss: isBoundMiss, entryAge: isBoundMiss ? curEntryAge + 1 : null };
    }

    // Fallback accepted (either retracted rank-bound, or dokuritsu final development slot!)
    if (isUndrafted) {
      winnerTeam = prof.teamInterests[0];
      finalRound = 7;
      rankLabel = '育成ドラフト最終枠';
    }
  }

  // 交渉権獲得球団セルをゴールド発光！
  const winIdx = NPB_12_SCOUTS.findIndex(t => t.name === winnerTeam.name);
  if (winIdx >= 0) {
    const wCell = document.getElementById(`dTeamCell-${winIdx}`);
    const wSub = document.getElementById(`dTeamSub-${winIdx}`);
    if (wCell) { wCell.classList.remove('is-bid', 'is-scanning'); wCell.classList.add('is-winner'); }
    if (wSub) { wSub.textContent = '🎊 交渉権確定!!'; wSub.className = 'text-[9px] text-slate-950 font-black mt-0.5'; }
  }

  const jerseyPool = finalRound === 7
    ? [121, 125, 128, 132]
    : (bidCount >= 1 || finalRound <= 1.5)
      ? (player.mode === 'pitcher' ? [11, 17, 18, 19, 21] : [1, 3, 5, 7, 8, 9, 55])
      : (player.mode === 'pitcher' ? [28, 34, 41, 46, 47, 54] : [25, 31, 38, 44, 51, 61]);
  const jerseyNo = jerseyPool[Math.floor(Math.random() * jerseyPool.length)];

  player.draftResult = {
    team: winnerTeam.name,
    color: winnerTeam.color,
    rankLabel,
    bidCount,
    finalRound,
    jerseyNo
  };

  statusEl.textContent = `🎊 交渉権確定！！【${winnerTeam.name}】が ${rankLabel} で指名！（背番号 ${jerseyNo}）`;
  document.getElementById('draftFinalSub').textContent =
    player.isRevengeCandidate ? 'REVENGE ACCOMPLISHED // 涙のリベンジ指名達成!!'
    : (finalRound === 7 ? 'DEVELOPMENT DRAFT // 育成からの下克上スタート!!' : 'NEGOTIATION RIGHTS ACQUIRED // 交渉権確定!!');
  document.getElementById('draftFinalHeadline').textContent =
    `祝・${winnerTeam.name} ${rankLabel}指名！（背番号${jerseyNo}）`;
  const quoteKind = player.isRevengeCandidate ? 'grit' : (finalRound <= 1 ? 'star' : (finalRound === 7 ? 'raw' : (player.career === 'hs' ? 'raw' : (inq.maxPart && inq.maxPart.val >= 80 ? 'tool' : 'ready'))));
  document.getElementById('draftFinalScoutQuote').textContent = `スカウトのひと言「${SC.scoutQuote(quoteKind)}」`;
  finBanner.classList.remove('hidden');

  if (bidCount >= 2 || finalRound <= 1.5) {
    bgm.play('fever_victory', { toast: true, customSub: `🏆 ${winnerTeam.name} ${rankLabel}!! // 歓喜のアルプス凱歌!!` });
  }

  const stamp = document.getElementById('cardDraftTeamStamp');
  stamp.textContent = `🏆 ${winnerTeam.name} ${rankLabel}（#${jerseyNo}）`;
  stamp.className = 'font-black text-red-700';

  if (player.isRevengeCandidate) player.isRevengeSuccess = true;

  refreshNewspaperSection(player);
  updateScoutCommentWithDraft(player);

  // 結果は1回で決まり（やり直しなし。縛りのごほうびを引き直せないように）
  btn.classList.add('hidden');
  state.draftRunning = false;
  return { accepted: true };
}

function updateScoutCommentWithDraft(player) {
  if (!state.lastStats) return;
  const base = state.lastStats.comment;
  const dr = player.draftResult;
  if (!dr) {
    document.getElementById('scoutComment').textContent = base;
    return;
  }
  const hasTitle = state.lastStats.titles && state.lastStats.titles.length > 0;
  let prefix = `【${dr.team}・${dr.rankLabel}（背番号${dr.jerseyNo}）】`;
  if (dr.finalRound >= 4 && hasTitle) {
    prefix += `ドラフト下位・育成評価を覆してタイトルを獲得する痛快な大下克上を達成！ `;
  } else if (dr.bidCount >= 2 && hasTitle) {
    prefix += `${dr.bidCount}球団競合ドラ1の期待に100点満点で応える衝撃のルーキーイヤー！ `;
  } else if (dr.bidCount >= 1) {
    prefix += `ドラフト1位の注目を集めてプロの世界へ飛び込み、`;
  } else if (dr.finalRound === 7) {
    prefix += `3桁背番号から支配下登録を勝ち取り一軍フル完走！ `;
  }
  document.getElementById('scoutComment').textContent = prefix + base;
}

// ★ ドラフト結果＆1年目成績から架空の新聞『ドラ1タイムズ』の一面記事の見出し・本文を生成！
function buildNewspaperData(player, stats) {
  const dr = player.draftResult;
  const prof = player.draftProfile || { inquiryCount: 6, stars: 3 };
  const maxP = player.finalParts.slice().sort((a, b) => b.val - a.val)[0];
  const titles = stats && stats.titles ? stats.titles : [];
  const hasTitle = titles.length > 0;

  if (dr && player.isRevengeSuccess && (dr.bidCount >= 1 || dr.finalRound <= 3)) {
    return {
      isGogaiWorthy: true,
      topPill: '逆襲の号外',
      editionBadge: '指名漏れからの大逆転一面',
      dateLabel: 'ドラフト会議 感涙特報',
      kicker: `かつての悔しさを力に変えた！調査書${prof.inquiryCount}球団で掴んだ栄光`,
      subStamp: '涙のリベンジ達成!!',
      subHeadline: `${player.careerPathLabel}の険しい道のりを経て「${maxP.label}${valText(maxP)}」が開花！`,
      mainHeadline: `見返したぞ！！${player.name}、${dr.team}から執念の${dr.rankLabel}指名！`,
      articleBody: `一度はドラフトの壁に跳ね返された${player.name}が、不屈の鍛錬で能力を塗り替え${dr.team}（背番号${dr.jerseyNo}）の交渉権を勝ち取った！` + (stats ? ` プロ1年目は「${stats.summary}」（推定年俸${stats.salary}）と堂々の活躍。` : ''),
      sideBoxLabel: '軌跡ルート',
      sideBoxNum: player.careerShort,
      rankTag: `${dr.team} #${dr.jerseyNo}`
    };
  }

  if (dr && dr.finalRound >= 4 && hasTitle) {
    const cleanTitle = titles[0].replace(/^\S+\s/, '');
    return {
      isGogaiWorthy: true,
      topPill: '大下克上号外',
      editionBadge: '大下克上・特別一面',
      dateLabel: `シーズン終了特報（YEAR ${state.currentYear}）`,
      kicker: `事前調査書${prof.inquiryCount}球団・${dr.rankLabel}からの奇跡！！`,
      subStamp: '球界騒然の下克上!!',
      subHeadline: `スカウトの節穴か、執念の覚醒か――背番号${dr.jerseyNo}がプロの世界をひっくり返した！`,
      mainHeadline: `${dr.team}・${player.name}、衝撃の「${cleanTitle}」大下克上！！`,
      articleBody: `${dr.rankLabel}で入団した${player.name}（${player.careerShort}）が143試合を完走し「${stats.summary}」をマーク！見事タイトルを獲得し、推定年俸は${stats.salary}へ大暴騰した。`,
      sideBoxLabel: '獲得タイトル',
      sideBoxNum: `${titles.length}冠`,
      rankTag: `${dr.team}の救世主`
    };
  }

  if (dr && dr.bidCount >= 2) {
    return {
      isGogaiWorthy: true,
      topPill: 'ドラフト号外',
      editionBadge: `${dr.bidCount}球団競合・一面特報`,
      dateLabel: 'ドラフト会議 緊急号外',
      kicker: `調査書${prof.inquiryCount}球団殺到の超目玉！運命の抽選決着`,
      subStamp: `${dr.bidCount}球団競合ドラ1!!`,
      subHeadline: `${maxP.name}級の「${maxP.label}${valText(maxP)}」にスカウト惚れた！黄金の右手が交渉権を引き当てる`,
      mainHeadline: `${dr.team}が交渉権獲得！！怪物・${player.name}に背番号「${dr.jerseyNo}」`,
      articleBody: `${dr.bidCount}球団が第1巡入札で激突した世代の主役・${player.name}（${player.careerShort}・${player.position}）は${dr.team}へ！担当スカウトも「${player.epithet}として球史に名を刻む逸材」と絶賛した。` + (stats ? ` 1年目成績：${stats.summary}。` : ''),
      sideBoxLabel: '1位競合球団',
      sideBoxNum: `${dr.bidCount}球団`,
      rankTag: `調査書 ${prof.inquiryCount}/12通`
    };
  }

  if (dr && (dr.bidCount === 1 || dr.finalRound <= 1.5)) {
    const tag = dr.bidCount === 1 ? '鮮やか単独1位一本釣り' : '外れ1位で射止めた大器';
    return {
      isGogaiWorthy: true,
      topPill: 'ドラフト号外',
      editionBadge: 'ドラフト1位・一面',
      dateLabel: 'ドラフト会議 特報版',
      kicker: `${tag}！調査書${prof.inquiryCount}球団の逸材が${dr.team}へ`,
      subStamp: '祝・ドラフト1位!!',
      subHeadline: `最大の武器は${maxP.name}ゆずりの「${maxP.label}${valText(maxP)}」！即一軍の期待背負う`,
      mainHeadline: `祝・${dr.team}1位指名！${player.name}、背番号「${dr.jerseyNo}」でいざ開幕へ`,
      articleBody: `事前に${prof.inquiryCount}球団から調査書が届いていた${player.name}（${player.careerShort}）を${dr.team}が${dr.rankLabel}で指名！` + (stats ? ` プロ1年目は「${stats.summary}」（推定年俸${stats.salary}）を記録。` : ''),
      sideBoxLabel: '届いた調査書',
      sideBoxNum: `${prof.inquiryCount}/12`,
      rankTag: `${dr.team} #${dr.jerseyNo}`
    };
  }

  const teamName = dr ? dr.team : '注目球団';
  const rkLbl = dr ? dr.rankLabel : 'ドラフト候補';
  const jNo = dr ? dr.jerseyNo : '--';
  return {
    isGogaiWorthy: false,
    topPill: 'ドラフト特報',
    editionBadge: dr && dr.finalRound === 7 ? '育成からの挑戦' : 'ドラフト指名速報',
    dateLabel: 'ドラフト会議 詳報面',
    kicker: `調査書${prof.inquiryCount}球団到着・キラリと光る「${maxP.label}${valText(maxP)}」`,
    subStamp: `${teamName}指名!!`,
    subHeadline: `${player.epithet}！${player.careerPathLabel || player.careerShort}で培った実力で一軍定着を狙う`,
    mainHeadline: `${teamName}・${rkLbl}！${player.name}（背番号${jNo}）プロの世界へ`,
    articleBody: `${teamName}から${rkLbl}指名を受けた${player.name}（${player.position}）。${maxP.name}タイプの${maxP.label}を武器に這い上がる。` + (stats ? ` 1年目143試合結果：${stats.summary}（推定年俸${stats.salary}）。` : ''),
    sideBoxLabel: '届いた調査書',
    sideBoxNum: `${prof.inquiryCount}/12`,
    rankTag: `${teamName} #${jNo}`
  };
}

function refreshNewspaperSection(player) {
  const card = document.getElementById('resultNewspaperCard');
  if (!card || !player) return;
  const nd = buildNewspaperData(player, state.lastStats);
  player.newspaperData = nd;
  card.classList.remove('hidden');
  document.getElementById('newsEditionBadge').textContent = nd.editionBadge;
  document.getElementById('newsKickerLine').textContent = `【${nd.dateLabel}】${nd.kicker}`;
  document.getElementById('newsBigHeadline').textContent = nd.mainHeadline;
  document.getElementById('newsLeadCopy').textContent = nd.articleBody;
  document.getElementById('cardReplayedStamp').classList.toggle('hidden', !nd.isGogaiWorthy);
}

async function showResultScreen(player) {
  showScreen('screenResult');
  {
    const sb = document.getElementById('saveGachaPlayerBtn');
    sb.disabled = !!player.savedSid;
    sb.textContent = player.savedSid ? '🗄️ 編成部に保存しました' : '🗄️ この選手の調査書を編成部に保存する（AIドラフト本編で使える）';
    document.getElementById('saveGachaMsg').classList.add('hidden');
  }
  window.scrollTo({ top: 0 });
  if (window.dtAds) window.dtAds.show('gacha_result');

  const card = document.getElementById('holoCard');
  card.className = 'scout-clipboard w-full max-w-md rounded-2xl p-5 sm:p-6 select-none cursor-grab active:cursor-grabbing relative';

  const rb = document.getElementById('cardRarityBadge');
  rb.textContent = `総合 ${player.finalPlay.label}`;
  rb.className = `title-in font-led px-2.5 py-0.5 rounded text-sm font-black tracking-wider ${player.finalPlay.badge}`;

  document.getElementById('draftConferenceTitle').textContent = `🎤 AIドラフト会議：${player.name}（${player.careerShort}・${player.position}）`;
  document.getElementById('cardPlayBadge').textContent = `${STAGE_META[player.career] ? STAGE_META[player.career].ageLabel : player.careerShort}`;
  document.getElementById('cardTimingBadge').textContent = `注目:${player.weaponShort}`;
  document.getElementById('cardReplayedStamp').classList.add('hidden');
  document.getElementById('resultNewspaperCard').classList.add('hidden');

  document.getElementById('cardEpithet').textContent = player.epithet;
  document.getElementById('cardPlayerName').textContent = player.name;
  document.getElementById('cardPosText').textContent = `${player.position}／${player.handedness}`;
  document.getElementById('cardAvgScore').textContent = player.finalAvg;

  const list = document.getElementById('cardPartsList');
  list.innerHTML = '';
  player.finalParts.forEach((p) => {
    const rk = getLetterRank(p.val);
    const isA = p.val >= 80;
    const d = document.createElement('div');
    d.className = `flex items-center justify-between text-sm py-1.5 px-2 rounded-lg ${isA ? 'bg-red-50 border border-red-300' : 'border-b border-stone-200 last:border-none'}`;
    d.innerHTML = `
      <div class="flex items-center gap-2 min-w-0">
        <span class="w-1.5 h-8 rounded-full shrink-0" style="background:${rk.hex}"></span>
        <span class="text-stone-700 font-black w-16 shrink-0 whitespace-nowrap">${p.label}</span>
        <div class="min-w-0">
          <div class="${isA ? 'text-red-800 font-black' : 'text-stone-900 font-bold'} leading-snug break-keep">${nameHTML(p.name)}</div>
          <div class="text-[10px] text-stone-500 font-bold leading-snug">${p.team}${p.originLabel ? `<span class="ml-1.5 px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 font-black">${p.originLabel}</span>` : ''}${p.isFocus ? '<span class="ml-1 text-red-700 font-black">⭕重点</span>' : ''}</div>
        </div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0 ml-2">
        <span class="font-led px-1.5 py-0.5 rounded text-[11px] font-black ${rk.bg}">${rk.rank}</span>
        <span class="font-led font-black text-lg ${isA ? 'text-red-700' : 'text-stone-900'} ${p.kmh ? 'whitespace-nowrap' : 'w-7'} text-right">${valHTML(p)}</span>
      </div>`;
    list.appendChild(d);
  });

  const seasonBoard = document.getElementById('seasonStatsBoard');
  seasonBoard.classList.add('opacity-50');
  document.getElementById('seasonBoardTitle').textContent = 'プロ1年目・143試合フルシーズン追跡記録（指名球団決定後に解禁！）';
  document.getElementById('statsGrid').innerHTML = '';
  document.getElementById('titlesList').innerHTML = '<span class="text-xs text-stone-500 font-bold">ドラフト会議の指名結果を待っています…</span>';
  document.getElementById('scoutComment').textContent = '上のAIドラフト会議で入団球団が決まると、プロ1年目の143試合追跡記録が表示されます。';
  document.getElementById('cardSalary').textContent = '指名待ち';

  // 通算キャリアパネルを初期状態にセット
  const lifePanel = document.getElementById('careerLifetimePanel');
  const lifeBody = document.getElementById('lifetimeResultBody');
  const lifeBtn = document.getElementById('runLifetimeSimBtn');
  const entryMeta = STAGE_META[player.career] || STAGE_META.hs;
  document.getElementById('lifetimeEntryAgeChip').textContent = player.entryAge ? `${entryMeta.short}（${player.entryAge}歳）入団` : `${entryMeta.ageLabel}入団`;
  lifePanel.classList.add('opacity-50');
  lifeBody.classList.add('hidden');
  lifeBtn.disabled = true;
  lifeBtn.textContent = '🏆 引退までのプロ通算成績＆生涯年俸を一気にシミュレート！';

  initDraftPanelUI(player);

  await sleep(420);
  const draftOutcome = await runInteractiveDraftConference();
  if (draftOutcome && draftOutcome.ended) return { status: 'ended' };
  if (draftOutcome && draftOutcome.accepted === false) {
    return { status: 'revenge', nextStage: draftOutcome.nextStage, undrafted: !!draftOutcome.undrafted, boundMiss: !!draftOutcome.boundMiss, entryAge: draftOutcome.entryAge };
  }

  seasonBoard.classList.remove('opacity-50');
  lifePanel.classList.remove('opacity-50');
  lifeBtn.disabled = false;

  const teamPrefix = player.draftResult ? `【${player.draftResult.team} 入団】` : '';
  document.getElementById('seasonBoardTitle').textContent = `${teamPrefix}プロ1年目・143試合フルシーズン追跡記録`;
  await renderSeasonYear(player, state.currentYear);

  // スクラップ帳（12球団ドラ1スタンプ＆実績バッジ）の判定・記録！
  checkAndUnlockScrapbook(player, state.lastStats, null);

  const nd = player.newspaperData;
  if (nd && nd.isGogaiWorthy && !state.skipRequested) {
    await sleep(360);
    await showNewspaperGogaiModal(nd);
  }
  return { status: 'completed' };
}

function simulateSeason(player) {
  return player.mode === 'batter'
    ? G.simulateBatter(player.finalParts)
    : G.simulatePitcher(player.finalParts, player.position);
}

async function renderSeasonYear(player, yr) {
  document.getElementById('seasonYearBadge').textContent = `YEAR ${yr}`;
  document.getElementById('nextYearBtnText').textContent = `翌年（${yr + 1}年目）をシミュレート`;
  document.getElementById('cardSalary').textContent = '';
  const sim = simulateSeason(player);
  if (player.draftBound && player.draftBound !== 'any' && player.draftResult && !SC.boundMissed(player.draftBound, player.draftResult.finalRound)) {
    const boosted = Math.min(100000, Math.round(parseSalaryManYen(sim.salary) * SC.TUNE.bound[player.draftBound].salaryMult));
    sim.salary = G.yen(boosted);
  }
  state.lastStats = sim;
  document.getElementById('cardSalary').textContent = sim.salary;

  const grid = document.getElementById('statsGrid');
  grid.className = sim.metrics.length >= 7 ? 'grid grid-cols-2 sm:grid-cols-4 gap-2.5' : 'grid grid-cols-2 sm:grid-cols-3 gap-2.5';
  grid.innerHTML = sim.metrics.map(m => `
    <div class="rounded-xl bg-white border-2 ${m.hi ? 'border-red-600 bg-red-50/70 shadow-sm' : 'border-stone-300'} p-3 text-center slot-locked">
      <div class="text-[11px] font-black ${m.hi ? 'text-red-700' : 'text-stone-500'}">${m.label}${m.hi ? ' ⭕' : ''}</div>
      <div class="font-led text-2xl sm:text-3xl font-black ${m.hi ? 'text-red-700' : 'text-stone-900'} mt-0.5">${m.value}</div>
    </div>`).join('');

  document.getElementById('titlesList').innerHTML = sim.titles.length
    ? sim.titles.map(t => `<span class="px-3 py-1 rounded-full bg-red-700 text-amber-100 font-black text-xs shadow">🏆 ${t}</span>`).join('')
    : `<span class="text-xs text-stone-500 font-bold">タイトル獲得なし</span>`;
  updateScoutCommentWithDraft(player);
  refreshNewspaperSection(player);
  sfx.hankoStamp(sim.titles.length > 0);
}

/* =========================================================================
   6. 流れ・名前のチェック・シェアの画像・はじめの準備
   ========================================================================= */
// 名前を空けたとき・「おまかせ」のときの名前（js/gacha-names.js。王道・野球ことば・助っ人風・古風・球場グルメ・きらきらからランダム）。
// 実在の選手名や使えない言葉になったときは作り直す
function randomName() {
  for (let i = 0; i < 20; i++) {
    const n = GachaNames.random(state.mode);
    if (!PickCardSafety.check(n, state.realNameSet) && PickCardSafety.countChars(n) <= 12) return n;
  }
  return '神宮 太郎';
}

function nameProblem(raw) {
  if (!raw) return null;
  const reason = PickCardSafety.check(raw, state.realNameSet);
  if (reason === 'real_name') return '実在の選手名は使えません';
  if (reason === 'banned_word') return '使えない言葉が含まれています';
  return null;
}

async function startGachaFlow() {
  if (!state.data) return;
  const rawName = PickCardSafety.sanitize(document.getElementById('playerNameInput').value).trim();
  const problem = nameProblem(rawName);
  const err = document.getElementById('nameError');
  if (problem) { err.textContent = problem; err.classList.remove('hidden'); return; }
  err.classList.add('hidden');

  sfx.init();
  track('scout_play');
  ScoutDraftEngine.load().catch(() => {}); // ドラフト会議で使う AIドラフトを先に読み込んでおく
  state.skipRequested = false;
  state.slotSpinning = false;
  state.slotSkipRequested = false;
  state.currentYear = 1;
  state.draftBound = 'any';
  state.boundPenalty = 0;
  state.entryAgeOverride = null;
  state.hasVisitedDokuritsu = false;
  state.sessionSeed = Math.floor(Math.random() * 100000) + 1;
  ensureStageTrends(false);
  document.getElementById('skipAnimBtn').classList.remove('hidden');

  const playerName = rawName || randomName();
  const position = document.getElementById('positionSelect').value;
  const handedness = document.getElementById('handednessSelect').value;
  state.activePosition = position;
  state.activeHandedness = handedness;

  let resumeCtx = null;
  let isRevengeCandidate = false;

  try {
    while (true) {
      document.getElementById('skipAnimBtn').classList.remove('hidden');
      const careerRes = await runCareerSlotProgression(state.mode, playerName, position, resumeCtx);
      const finalParts = careerRes.parts;
      const finalStage = careerRes.finalStage;
      state.career = finalStage;

      const finalAvg = G.scoreOf(finalParts);
      const rarInfo = titleInfo(state.mode, finalAvg);
      const careerInfo = G.CAREER_PROFILES[finalStage] || G.CAREER_PROFILES.hs;
      const pathLabel = careerRes.careerPath.map(k => (STAGE_META[k] ? STAGE_META[k].short : k)).join('→');
      const weaponList = G.FOCUS_WEAPONS[state.mode] || [];
      const weaponInfo = weaponList.find(w => w.key === careerRes.lastFocusKey) || weaponList[weaponList.length - 1];
      const velPart = state.mode === 'pitcher' ? finalParts.find(p => p.key === 'vel') : null;
      const shownSpeed = velPart && velPart.kmh ? velPart.kmh : 152;

      const finalPlay = {
        ...rarInfo,
        playTier: rarInfo.tier,
        short: pathLabel,
        sub: 'DRAFT CANDIDATE',
        main: `${pathLabel}／プロ志望届提出`
      };
      const compatTap = {
        label: `武器:${weaponInfo ? weaponInfo.short : 'バランス'}`,
        rule: {
          code: 'DRAFT',
          short: `武器:${weaponInfo ? weaponInfo.short : 'バランス'}`,
          upgradeRate: 0,
          cls: 'border-amber-300 bg-amber-500/20 text-amber-100'
        }
      };

      const player = {
        mode: state.mode, name: playerName, position, handedness,
        career: finalStage,
        careerShort: STAGE_META[finalStage] ? STAGE_META[finalStage].short : careerInfo.short,
        careerPathLabel: pathLabel,
        careerLabel: careerInfo.label,
        focusKey: careerRes.lastFocusKey,
        weaponShort: weaponInfo ? weaponInfo.short : 'バランス',
        draftBound: careerRes.draftBound || 'any',
        entryAge: state.entryAgeOverride || undefined, // 縛りで断った翌年に入ったときだけ
        isRevengeCandidate,
        isRevengeSuccess: false,
        tap: compatTap,
        initialParts: finalParts,
        initialAvg: finalAvg,
        initPlay: finalPlay,
        upgraded: false,
        upgradedIdx: [],
        finalParts,
        finalAvg,
        finalPlay,
        shownSpeed,
        request: { show: false, color: null, count: 0 },
        epithet: G.epithet(state.mode, finalParts, position),
        inquiryInfo: careerRes.inquiryInfo || computeInquiryLetters(state.mode, finalParts, finalStage, careerRes.lastFocusKey),
        lifetimeCareer: null,
        draftResult: null
      };
      state.currentPlayer = player;

      document.getElementById('skipAnimBtn').classList.add('hidden');
      const res = await showResultScreen(player);

      if (res && res.status === 'revenge') {
        // ★ 指名漏れ または 順位縛り拒否からの『逆襲の次回予告』！！
        isRevengeCandidate = true;
        state.sessionSeed = Math.floor(Math.random() * 100000) + 1;
        const nextSt = res.nextStage;
        const nextMeta = STAGE_META[nextSt] || STAGE_META.dokuritsu;
        const nextTr = getTrendForStage(nextSt);
        await playStoryTransitionPreview({
          topBar: 'REVENGE CHAPTER // NEVER GIVE UP',
          kicker: '― 逆 襲 の 予 告 ―',
          subLead: `ドラフトの悔しさを胸に${nextMeta.short}へ―― 次期市場「${nextTr.tag}」でスカウトを見返せ！`,
          mainTitle: `『屈辱からの再起！${playerName}、執念の覚醒編！』`,
          footerTag: res.undrafted ? `🔥 ${nextMeta.short}リベンジ覚醒ボーナス発動!!` : `⚖️ 縛りを貫いて${nextMeta.short}へ`,
          bgmKey: 'gekiatsu_reach',
          bgmToastSub: res.undrafted ? `🔥 ${nextMeta.short}逆襲編突入!! // リベンジ覚醒ボーナス発動!!` : `⚖️ ${nextMeta.short}編突入!!`,
          duration: 2450
        });
        resumeCtx = {
          nextStage: nextSt,
          prevParts: finalParts,
          careerPath: careerRes.careerPath,
          lastFocusKey: careerRes.lastFocusKey,
          undrafted: res.undrafted,
          boundMiss: res.boundMiss
          };
          state.draftBound = 'any';
          state.entryAgeOverride = res.boundMiss ? res.entryAge : null;
          continue;
      }
      break;
    }
  } catch (e) {
    console.warn('Flow recovered:', e);
    document.getElementById('skipAnimBtn').classList.add('hidden');
    showScreen('screenSetup');
  }
}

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
  ctx.fillText('📋 AIドラフト｜スカウト調査書ガチャ', 56, H - 32);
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
  ctx.fillText('📰 AIドラフト｜スカウト調査書ガチャ', 48, H - 32);
  ctx.textAlign = 'right'; ctx.fillStyle = '#fde047'; ctx.font = '700 26px Oswald, sans-serif';
  ctx.fillText('dreamteam9.com', W - 48, H - 32);
}

let shareFormat = 'landscape';
let shareImageUrl = '', shareImageName = 'dreamteam9-gacha.png';
// ★ スマホは <a download> だと「ダウンロードしますか」と出るだけで写真に入らない。
//   AIドラフト本体と同じく、まず OS の共有シート（「画像を保存」で写真に入る）を開き、使えない端末だけダウンロードにする。
//   画像は描いた時点で data URL にしてあるので、押した直後に同期で Blob にして share() を呼ぶ（待つと押した操作と見なされない）
function saveShareImage() {
  if (!shareImageUrl) return;
  try {
    const parts = shareImageUrl.split(',');
    const bin = atob(parts[1]);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const file = new File([arr], shareImageName, { type: 'image/png' });
    if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch(() => {});
      return;
    }
  } catch (e) { /* 共有できなければダウンロードにする */ }
  const a = document.createElement('a');
  a.href = shareImageUrl;
  a.download = shareImageName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
function shareData() {
  const p = state.currentPlayer, s = state.lastStats;
  const dr = p.draftResult;
  const prof = p.draftProfile || { inquiryCount: 6, stars: 3 };
  const nd = p.newspaperData || buildNewspaperData(p, s);
  const draftTag = dr ? `${dr.team} ${dr.rankLabel}（#${dr.jerseyNo}）` : (p.careerPathLabel || p.careerShort);
  const headlineTop = (dr && dr.finalRound >= 4 && s.titles && s.titles.length)
    ? `${dr.team}・大下克上タイトル！！`
    : (dr && dr.bidCount >= 2 ? `${dr.bidCount}球団競合！${dr.team}ドラ1！！`
    : (dr ? `祝・${dr.team} ${dr.rankLabel}！！` : `調査書${prof.inquiryCount}球団の逸材！！`));
  return {
    rarity: p.finalPlay.code,
    inquiryCount: prof.inquiryCount,
    careerPath: p.careerPathLabel || p.careerShort,
    gogaiPill: nd.topPill || '号外',
    newsKicker: nd.kicker,
    draftHeadlineTop: headlineTop,
    newsBody: nd.articleBody,
    playResult: draftTag,
    catchphrase: p.epithet,
    name: p.name,
    roleLabel: `${p.mode === 'batter' ? '野手' : '投手'}・${p.position}`,
    handedness: p.handedness,
    overallScore: p.finalAvg,
    salary: s.salary,
    seasonYear: state.currentYear,
    parts: p.finalParts.map((x) => ({ catLabel: x.label, name: x.name, team: x.team, kmh: x.kmh, val: x.val, originLabel: x.originLabel || '' })),
    stats: s.metrics.slice(0, 6),
    titles: s.titles.map(t => t.replace(/^\S+\s/, '')),
    scoutNote: s.comment
  };
}
function renderShare() {
  const cv = document.getElementById('shareCanvas');
  drawGachaShareCard(cv, shareData(), shareFormat);
  const url = cv.toDataURL('image/png');
  document.getElementById('sharePreviewImg').src = url;
  shareImageUrl = url;
  shareImageName = shareFormat === 'portrait' ? 'dreamteam9-gacha-tate.png' : shareFormat === 'card' ? 'dreamteam9-gacha-card.png' : 'dreamteam9-gacha.png';
  document.querySelectorAll('.share-format-btn').forEach(b => {
    b.className = `share-format-btn px-3 py-1.5 rounded-lg text-xs font-black ${b.dataset.format === shareFormat ? 'bg-yellow-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`;
  });
  document.getElementById('sharePreviewWrap').style.maxWidth = shareFormat === 'portrait' ? '320px' : shareFormat === 'card' ? '420px' : '100%';
}
// GA4 は回数だけ（イベントの名前だけで、選手名・入力した文字・能力は送らない。新しいカスタム定義は作らない）
// ==========================================
// ★ 2026-12-18 ガチャの選手を保存する（10人まで）。AIドラフト（index.html）の「ガチャの選手も入れる」で読む。
//   この端末のブラウザ（localStorage）にだけ置き、サーバーにも GA4 にも名前や能力は送らない。形を変えるときは index.html の読み込み側も直す
// ==========================================
const GACHA_SAVE_KEY = 'dt9_gacha_saved_v1';
const GACHA_SAVE_MAX = 10;
function loadSavedPlayers() {
  try {
    const a = JSON.parse(localStorage.getItem(GACHA_SAVE_KEY) || '[]');
    return Array.isArray(a) ? a.filter(x => x && x.sid && x.name && x.stats) : [];
  } catch (e) { return []; }
}
function storeSavedPlayers(list) {
  try { localStorage.setItem(GACHA_SAVE_KEY, JSON.stringify(list.slice(0, GACHA_SAVE_MAX))); return true; } catch (e) { return false; }
}
function savedEntryFrom(p) {
  const stats = {};
  p.finalParts.forEach(x => { if (['meet', 'pow', 'run', 'def', 'con', 'sta'].includes(x.key)) stats[x.key] = x.val; });
  return {
    sid: 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    savedAt: new Date().toISOString().slice(0, 10),
    mode: p.mode, name: p.name, position: p.position, handedness: p.handedness,
    rarity: p.finalPlay.code, score: p.finalAvg, epithet: p.epithet,
    career: p.careerPathLabel || p.careerShort || '高卒',
    attentionStars: p.draftProfile ? p.draftProfile.stars : 3,
    draftMemo: p.draftResult ? `${p.draftResult.team} ${p.draftResult.rankLabel}` : '',
    src: 'scout', // このページで作った選手（ドラフト側は mode と stats だけ読む）
    stats
  };
}
function savedStatsText(e) {
  const st = e.stats || {};
  return e.mode === 'pitcher' ? `球威${st.pow}・制球${st.con}・スタ${st.sta}` : `ミ${st.meet}・パ${st.pow}・走${st.run}・守${st.def}`;
}
function savedRowHtml(e, btnLabel, btnCls) {
  const div = document.createElement('div');
  div.textContent = e.name;
  const safeName = div.innerHTML;
  return `<li class="flex items-center justify-between gap-2 rounded-xl bg-white border border-stone-300 px-3 py-2 shadow-sm">
    <div class="min-w-0"><div class="text-sm font-black text-stone-900 truncate"><span class="text-red-700 mr-1">[${e.rarity}]</span>${safeName}</div>
    <div class="text-[11px] text-stone-600 font-bold">${e.career ? `<span class="text-amber-900 font-black mr-1">[${e.career}]</span>` : ''}${e.position}・${savedStatsText(e)}${e.draftMemo ? ` <span class="text-red-700 font-black">／${e.draftMemo}</span>` : ''}</div></div>
    <button type="button" data-sid="${e.sid}" class="${btnCls} shrink-0 px-3 py-1.5 rounded-lg text-xs font-black">${btnLabel}</button></li>`;
}
function renderSavedPlayers() {
  const list = loadSavedPlayers();
  document.getElementById('savedCountText').textContent = `${list.length}/${GACHA_SAVE_MAX}`;
  const ul = document.getElementById('savedPlayersList');
  ul.innerHTML = list.length ? list.map(e => savedRowHtml(e, '破棄', 'saved-del-btn bg-stone-200 hover:bg-stone-300 text-stone-700 border border-stone-400')).join('')
    : '<li class="text-xs text-slate-500">まだいません</li>';
}
function markSaved(msg) {
  const btn = document.getElementById('saveGachaPlayerBtn');
  btn.disabled = true; btn.textContent = '保存しました';
  const m = document.getElementById('saveGachaMsg');
  m.textContent = msg; m.classList.remove('hidden');
  renderSavedPlayers();
}

// 起動時に1回だけ：市場トレンドの紙面・スクラップ帳・通算のボタンなどの仕掛け
// （試し版では markSaved の中にあり、保存するまで通算のボタンが動かず、保存のたびに二重に付いていた）
function initScoutExtras() {
  ensureStageTrends(false);
  syncSetupTrendUI();
  renderScrapbookUI();

  document.getElementById('positionSelect').addEventListener('change', syncSetupTrendUI);
  document.getElementById('handednessSelect').addEventListener('change', syncSetupTrendUI);

  document.getElementById('rerollSetupTrendBtn')?.addEventListener('click', () => {
    sfx.tick();
    ensureStageTrends(true);
    syncSetupTrendUI();
  });
  document.getElementById('openSetupTrendModalBtn')?.addEventListener('click', () => {
    openTrendNewspaperModal('hs', null, state.focusKey);
  });
  document.getElementById('openBoardTrendModalBtn').addEventListener('click', () => {
    openTrendNewspaperModal(state.activeBoardStage || 'hs', state.activeBoardParts || null, state.activeBoardFocus || state.focusKey);
  });

  document.getElementById('resetScrapbookBtn').addEventListener('click', () => {
    if (!confirm('編成部スクラップ帳（12球団ドラ1スタンプ＆実績バッジ）の記録を初期化しますか？（保存した選手データは消えません）')) return;
    try { localStorage.removeItem(SCRAPBOOK_KEY); } catch (e) {}
    renderScrapbookUI();
  });

  document.getElementById('runLifetimeSimBtn').addEventListener('click', () => {
    const p = state.currentPlayer;
    if (!p) return;
    sfx.init();
    const life = simulateFullProCareer(p);
    p.lifetimeCareer = life;

    document.getElementById('lifetimeSpanBadge').textContent = `現役${life.yearsCount}年（${life.entryAge}歳〜${life.retireAge}歳）`;
    const honors = [];
    if (life.isLegend) honors.push('<span class="px-2 py-0.5 rounded bg-gradient-to-r from-pink-500 via-amber-300 to-cyan-300 text-slate-950 text-xs font-black">👑 伝説級</span>');
    (life.records || []).forEach(r => honors.push(`<span class="px-2 py-0.5 rounded bg-red-600 text-white text-xs font-black">🏆 ${r}</span>`));
    if (life.totalManYen >= 500000) honors.push('<span class="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 text-xs font-black">💰 生涯50億円突破</span>');
    document.getElementById('lifetimeHonorBadges').innerHTML = honors.join('');

    document.getElementById('lifetimeHeadline').textContent = life.headline;
    document.getElementById('lifetimeTotalEarnings').textContent = life.earningsStr;

    document.getElementById('lifetimeMetricsGrid').innerHTML = life.metrics.map(m => `
      <div class="rounded-xl bg-white border-2 ${m.hi ? 'border-red-600 bg-red-50/70 shadow-sm' : 'border-stone-300'} p-2.5 text-center slot-locked">
        <div class="text-[10px] font-black ${m.hi ? 'text-red-700' : 'text-stone-500'}">${m.label}${m.hi ? ' ⭕' : ''}</div>
        <div class="font-led text-xl sm:text-2xl font-black ${m.hi ? 'text-red-700' : 'text-stone-900'} mt-0.5">${m.value}</div>
      </div>`).join('');

    document.getElementById('lifetimePeakLine').textContent = `🔥 キャリアハイ：${life.bestSummary}`;
    document.getElementById('lifetimeTitlesLine').textContent = `🏆 通算タイトル内訳（計${life.totalTitlesCount}回）：${life.topTitlesStr}`;

    document.getElementById('lifetimeResultBody').classList.remove('hidden');
    // 通算は1人につき1回（引き直して大記録を狙えないように）
    document.getElementById('runLifetimeSimBtn').textContent = '🏁 これがこの選手の現役生活';
    document.getElementById('runLifetimeSimBtn').disabled = true;

    if (life.isRecord || life.isLegend) {
      sfx.fanfare();
      triggerFlash('bg-amber-100');
    } else {
      sfx.hankoStamp(true);
    }
    checkAndUnlockScrapbook(p, state.lastStats, life);
  });

  document.getElementById('openLifetimeGogaiBtn').addEventListener('click', () => {
    const p = state.currentPlayer;
    if (!p || !p.lifetimeCareer) return;
    const lf = p.lifetimeCareer;
    const teamName = p.draftResult ? p.draftResult.team : 'プロ球界';
    showNewspaperGogaiModal({
      topPill: lf.isRecord ? '金字塔号外' : '引退特報',
      dateLabel: `現役引退・記念特別号（実働${lf.yearsCount}年）`,
      kicker: `${teamName}一筋・${lf.entryAge}歳入団から${lf.retireAge}歳までの大軌跡`,
      subStamp: lf.isLegend ? '伝説級の大記録!!' : (lf.isRecord ? `祝・${lf.recordText}!!` : `実働${lf.yearsCount}年完走!!`),
      subHeadline: `キャリアハイは${lf.bestSummary}！生涯獲得タイトル計${lf.totalTitlesCount}回`,
      mainHeadline: lf.isRecord
        ? `伝説の背番号よ永遠に！${p.name}、${lf.recordText}の金字塔！！`
        : `${teamName}・${p.name}が現役引退！${lf.yearsCount}年で${lf.mainRecordText.split('（')[0]}`,
      articleBody: `${p.draftResult ? p.draftResult.rankLabel : 'ドラフト'}でプロ入りした${p.name}（${p.careerPathLabel}）が${lf.retireAge}歳でユニフォームを脱いだ。${lf.mainRecordText}、プロ生涯獲得年俸は総額${lf.earningsStr}に到達した。`,
      sideBoxLabel: '生涯獲得年俸',
      sideBoxNum: lf.earningsStr.replace('円', ''),
      rankTag: lf.isLegend ? '伝説級' : (lf.isRecord ? '金字塔' : `実働${lf.yearsCount}年`)
    });
  });
}
function saveCurrentPlayer() {
  const p = state.currentPlayer;
  if (!p || p.savedSid) return;
  const list = loadSavedPlayers();
  const entry = savedEntryFrom(p);
  if (list.length >= GACHA_SAVE_MAX) { openSavedFullModal(entry); return; }
  list.push(entry);
  if (!storeSavedPlayers(list)) { alert('このブラウザでは保存できませんでした（プライベートブラウズなど）'); return; }
  p.savedSid = entry.sid;
  track('scout_save');
  markSaved(`保存しました（${list.length}/${GACHA_SAVE_MAX}）。AIドラフトの最初の画面で選べます`);
}
let pendingSaveEntry = null;
function openSavedFullModal(entry) {
  pendingSaveEntry = entry;
  document.getElementById('savedFullList').innerHTML = loadSavedPlayers().map(e => savedRowHtml(e, '入れ替える', 'saved-swap-btn bg-emerald-500 hover:bg-emerald-400 text-slate-950')).join('');
  const m = document.getElementById('savedFullModal');
  m.classList.remove('hidden'); m.classList.add('flex');
}
function closeSavedFullModal() {
  pendingSaveEntry = null;
  const m = document.getElementById('savedFullModal');
  m.classList.add('hidden'); m.classList.remove('flex');
}

function track(name) { try { if (typeof gtag === 'function') gtag('event', name); } catch (e) { /* 記録できなくても続ける */ } }

function openShareModal() {
  if (!state.currentPlayer || !state.lastStats) return;
  track('scout_share_open');
  renderShare();
  const modal = document.getElementById('shareModal');
  modal.classList.remove('hidden'); modal.classList.add('flex');
}

function buildShareString() {
  const p = state.currentPlayer, s = state.lastStats;
  if (!p || !s) return '';
  const inqCnt = p.draftProfile ? p.draftProfile.inquiryCount : 6;
  const statLine = shareFormat === 'card' ? `📋 編成評点：${p.finalAvg}点（${p.finalPlay.label}）` : `📊 1年目成績：${s.summary}`;
  const draftLine = p.draftResult
    ? `✉️ 調査書：${inqCnt}/12球団到着 ➔ 🏆 ${p.draftResult.team} ${p.draftResult.rankLabel}（#${p.draftResult.jerseyNo}）\n`
    : `✉️ 調査書：${inqCnt}/12球団到着（${p.careerShort}）\n`;
  const headline = p.newspaperData ? `📰『${p.newspaperData.mainHeadline}』\n` : '';
  const lifeLine = p.lifetimeCareer
    ? `\n🏆 通算(${p.lifetimeCareer.yearsCount}年)：${p.lifetimeCareer.mainRecordText}／生涯年俸 ${p.lifetimeCareer.earningsStr}${p.lifetimeCareer.isRecord ? `【${p.lifetimeCareer.recordText}】` : ''}`
    : '';
  return `【スカウト調査書ガチャ｜ドラ1タイムズ号外】\n${headline}${draftLine}${statLine}\n💰 1年目推定年俸：${s.salary}${lifeLine}\nhttps://dreamteam9.com/scout.html`;
}

function syncModeUI() {
  const isB = state.mode === 'batter';
  document.querySelectorAll('.mode-tab').forEach(b => {
    const on = b.dataset.mode === state.mode;
    b.className = on
      ? 'mode-tab py-3 px-3 rounded-lg font-black text-sm transition bg-red-700 text-white shadow'
      : 'mode-tab py-3 px-3 rounded-lg font-black text-sm transition text-stone-600 hover:text-stone-900';
  });
  document.getElementById('posLabel').textContent = isB ? 'ポジション' : '起用（先発・中継ぎ・抑え）';
  const opts = isB ? BATTER_POS : PITCHER_ROLES;
  document.getElementById('positionSelect').innerHTML = opts.map(o => `<option value="${o}">${o}</option>`).join('');
  // キャリア育成ガイドの補足文言は野手・投手共通のまま維持
  const pcEl = document.getElementById('partsCountText'); if (pcEl) pcEl.textContent = isB ? 'ミート・パワー・走力・守備・選球眼の5つ' : '球威・制球・スタミナ・最速の4つ';

  // アピール武器チップを野手／投手モードに合わせて切り替え
  const weapons = G.FOCUS_WEAPONS[state.mode] || [];
  if (!weapons.some(w => w.key === state.focusKey)) {
    state.focusKey = isB ? 'pow' : 'vel';
  }
  renderBuildSelectors();
}

function renderBuildSelectors() {
  const weapons = G.FOCUS_WEAPONS[state.mode] || [];
  const row = document.getElementById('weaponSelectRow');
  if (row) {
    row.innerHTML = weapons.map(w =>
      `<button type="button" data-weapon="${w.key}" class="weapon-chip-btn ${w.key === state.focusKey ? 'is-active' : ''}">${w.label}</button>`
    ).join('');
  }
  const curW = weapons.find(w => w.key === state.focusKey) || weapons[weapons.length - 1];
  const wDesc = document.getElementById('weaponDescText');
  if (wDesc && curW) wDesc.textContent = curW.note;
  syncSetupTrendUI();
}

// 「もう一度」で読み直したときの選び方を戻す
function restoreRetry() {
  let r = null;
  try { r = JSON.parse(sessionStorage.getItem('gachaRetry') || 'null'); sessionStorage.removeItem('gachaRetry'); } catch (e) { r = null; }
  if (!r) return false;
  if (r.mode === 'batter' || r.mode === 'pitcher') state.mode = r.mode;
  if (r.career && G.CAREER_PROFILES[r.career]) state.career = r.career;
  if (r.focusKey) state.focusKey = r.focusKey;
  syncModeUI();
  const pos = document.getElementById('positionSelect');
  if ([...pos.options].some(o => o.value === r.position)) pos.value = r.position;
  const hand = document.getElementById('handednessSelect');
  if ([...hand.options].some(o => o.value === r.handedness)) hand.value = r.handedness;
  if (typeof r.name === 'string') {
    const v = PickCardSafety.truncateChars(PickCardSafety.sanitizeTyping(r.name), 12);
    document.getElementById('playerNameInput').value = v;
    document.getElementById('nameCount').textContent = `${PickCardSafety.countChars(v)}/12`;
  }
  return true;
}

window.addEventListener('DOMContentLoaded', () => {
  syncModeUI();
  if (restoreRetry()) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    // ★ 2026-12-17 名前の欄ではなく、昇格率の説明から見せる（プレイボールまで少しスクロールする間に、最初の画面の下の広告が届くように）。
    //   下の広告は画面に近づくのを待たずに、ここで読み込みを始める
    requestAnimationFrame(() => {
      document.getElementById('setupForm').scrollIntoView({ block: 'start' });
      if (window.dtAds && window.dtAds.fillNow) window.dtAds.fillNow('gacha_setup');
    });
  }
  initScoutExtras();
  const playBtn = document.getElementById('playBallBtn');
  playBtn.disabled = true;
  fetch('data/gacha-players.json').then(r => { if (!r.ok) throw new Error('http-' + r.status); return r.json(); }).then(d => {
    state.data = d;
    state.realNameSet = PickCardSafety.buildRealNameSet(d.realNames || []);
    playBtn.disabled = false;
  }).catch(e => { console.error(e); playBtn.textContent = '選手のデータを読み込めませんでした'; });

  // カードを傾ける
  const card = document.getElementById('holoCard');
  const glare = document.getElementById('holoGlare');
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    card.style.transform = `rotateX(${(0.5 - py) * 22}deg) rotateY(${(px - 0.5) * 24}deg) scale3d(1.02,1.02,1.02)`;
    card.style.setProperty('--mx', `${px * 100}%`);
    card.style.setProperty('--my', `${py * 100}%`);
    card.style.setProperty('--foil-x', `${(px - 0.5) * 18}%`);
    card.style.setProperty('--foil-y', `${(py - 0.5) * 18}%`);
    glare.style.opacity = '1';
  });
  const resetCard = () => { card.style.transform = 'none'; glare.style.opacity = '0'; };
  card.addEventListener('pointerleave', resetCard);
  card.addEventListener('pointercancel', resetCard);

  document.querySelectorAll('.mode-tab').forEach(btn => {
    btn.addEventListener('click', () => { state.mode = btn.dataset.mode; syncModeUI(); });
  });



  document.getElementById('weaponSelectRow').addEventListener('click', e => {
    const b = e.target.closest('[data-weapon]');
    if (!b) return;
    state.focusKey = b.dataset.weapon;
    sfx.tick();
    renderBuildSelectors();
  });

  document.getElementById('runDraftSimBtn').addEventListener('click', async () => {
    await runInteractiveDraftConference({ ignoreBound: true, noUndrafted: true });
    if (state.currentPlayer) checkAndUnlockScrapbook(state.currentPlayer, state.lastStats, state.currentPlayer.lifetimeCareer);
    if (state.currentPlayer) {
      const teamPrefix = state.currentPlayer.draftResult ? `【${state.currentPlayer.draftResult.team} 入団】` : '';
      document.getElementById('seasonBoardTitle').textContent = `${teamPrefix}プロ${state.currentYear}年目・143試合フルシーズン追跡記録`;
      refreshNewspaperSection(state.currentPlayer);
    }
  });
  document.getElementById('replayGogaiBtn').addEventListener('click', () => {
    if (state.currentPlayer && state.currentPlayer.newspaperData) {
      showNewspaperGogaiModal(state.currentPlayer.newspaperData);
    }
  });

  const nameInput = document.getElementById('playerNameInput');
  nameInput.addEventListener('input', () => {
    let v = PickCardSafety.sanitizeTyping(nameInput.value);
    if (PickCardSafety.countChars(v) > 12) v = PickCardSafety.truncateChars(v, 12);
    if (v !== nameInput.value) nameInput.value = v;
    document.getElementById('nameCount').textContent = `${PickCardSafety.countChars(v)}/12`;
    document.getElementById('nameError').classList.add('hidden');
  });
  document.getElementById('randomNameBtn').addEventListener('click', () => {
    nameInput.value = randomName();
    nameInput.dispatchEvent(new Event('input'));
  });

  document.getElementById('soundToggleBtn').addEventListener('click', () => {
    sfx.enabled = !sfx.enabled;
    document.getElementById('soundLabel').textContent = sfx.enabled ? '🔊 音・BGM オン' : '🔇 音・BGM オフ';
    bgm.syncMuteState();
  });

  document.getElementById('skipAnimBtn').addEventListener('click', () => {
    // キャリアスロット回転中は「今のスロット演出だけ即確定」させ、進路・交換の選択は飛ばさない
    if (state.slotSpinning) {
      state.slotSkipRequested = true;
    } else if (!document.getElementById('careerInteractiveArea').classList.contains('hidden')) {
      // 進路選択画面で押した場合は何もしない（ボタンで進路を選んでもらう）
    } else {
      state.skipRequested = true;
    }
  });
  document.querySelectorAll('.req-skip-btn').forEach(b => b.addEventListener('click', () => { state.skipRequested = true; }));
  playBtn.addEventListener('click', startGachaFlow);

  document.getElementById('simNextYearBtn').addEventListener('click', () => {
    if (!state.currentPlayer) return;
    state.currentYear += 1;
    renderSeasonYear(state.currentPlayer, state.currentYear);
  });

  document.getElementById('openShareCardBtn').addEventListener('click', openShareModal);
  document.getElementById('saveGachaPlayerBtn').addEventListener('click', saveCurrentPlayer);
  document.getElementById('savedFullCancel').addEventListener('click', closeSavedFullModal);
  document.getElementById('savedFullList').addEventListener('click', e => {
    const b = e.target.closest('.saved-swap-btn');
    if (!b || !pendingSaveEntry) return;
    const entry = pendingSaveEntry;
    const list = loadSavedPlayers().filter(x => x.sid !== b.dataset.sid);
    list.push(entry);
    closeSavedFullModal();
    if (!storeSavedPlayers(list)) return;
    if (state.currentPlayer) state.currentPlayer.savedSid = entry.sid;
    track('scout_save');
    markSaved(`入れ替えて保存しました（${list.length}/${GACHA_SAVE_MAX}）`);
  });
  document.getElementById('savedPlayersList').addEventListener('click', e => {
    const b = e.target.closest('.saved-del-btn');
    if (!b) return;
    const target = loadSavedPlayers().find(x => x.sid === b.dataset.sid);
    if (!target || !confirm(`${target.name} を消しますか？`)) return;
    storeSavedPlayers(loadSavedPlayers().filter(x => x.sid !== b.dataset.sid));
    renderSavedPlayers();
  });
  renderSavedPlayers();
  document.querySelectorAll('.share-format-btn').forEach(b => b.addEventListener('click', () => { shareFormat = b.dataset.format; renderShare(); }));
  document.getElementById('closeModalBtn').addEventListener('click', () => {
    const m = document.getElementById('shareModal');
    m.classList.add('hidden'); m.classList.remove('flex');
  });
  document.getElementById('downloadCardLink').addEventListener('click', () => { track('scout_image_save'); saveShareImage(); });
  document.getElementById('postToXBtn').addEventListener('click', () => {
    track('scout_share_x');
    const txt = buildShareString();
    if (txt) window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(txt)}`, '_blank', 'noopener,noreferrer');
  });
  document.getElementById('copyShareTextBtn').addEventListener('click', () => {
    const txt = buildShareString();
    if (!txt) return;
    const done = () => { const fb = document.getElementById('copyFeedback'); fb.classList.remove('hidden'); setTimeout(() => fb.classList.add('hidden'), 2400); };
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done).catch(() => {});
  });

  // 「もう一度ガチャを回す」はページを読み直す（最初の画面の広告もそのたびに新しく出る）。
  // 野手／投手・ポジション・投打・名前は sessionStorage で引き継ぎ、読み直した後は選手名などを決めるところを画面のいちばん上に出す
  document.getElementById('retryGachaBtn').addEventListener('click', () => {
    try {
      sessionStorage.setItem('gachaRetry', JSON.stringify({
        mode: state.mode,
        career: state.career,
        focusKey: state.focusKey,
        position: document.getElementById('positionSelect').value,
        handedness: document.getElementById('handednessSelect').value,
        name: document.getElementById('playerNameInput').value
      }));
    } catch (e) { /* 保存できなくても読み直す */ }
    location.reload();
  });
});
