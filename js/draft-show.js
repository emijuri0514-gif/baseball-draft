// ドラフト会議の放送風の見せ方（会場のモニターに指名を映す）
// ・指名・抽選・採点の計算はしない。index.html から「だれが、だれを」を受け取って見せるだけ
// ・進む時間は index.html のタイマーが決める。ここは、その時間の中で絵を切り替える
// ・会場は js/draft-hall.js、抽選の画面は js/draft-lot.js（封筒）と js/draft-crew.js（並ぶ代表）
(function () {
  const COLORS = { 巨人: '#f97316', 阪神: '#eab308', DeNA: '#0ea5e9', ヤクルト: '#1fa855', 中日: '#2563eb', 広島: '#dc2626', オリックス: '#2a4aa0', ロッテ: '#6b7280', ソフトバンク: '#facc15', 楽天: '#9f1239', 日本ハム: '#5bb6e4', 西武: '#0891b2' };
  const FULL = { 巨人: '読売ジャイアンツ', 阪神: '阪神タイガース', DeNA: '横浜DeNAベイスターズ', ヤクルト: '東京ヤクルトスワローズ', 中日: '中日ドラゴンズ', 広島: '広島東洋カープ', オリックス: 'オリックス・バファローズ', ロッテ: '千葉ロッテマリーンズ', ソフトバンク: '福岡ソフトバンクホークス', 楽天: '東北楽天ゴールデンイーグルス', 日本ハム: '北海道日本ハムファイターズ', 西武: '埼玉西武ライオンズ' };
  // モニターでの球団の呼び方（実際の会議の読み上げに合わせる）
  const CALL = { 巨人: '読売', 阪神: '阪神', DeNA: '横浜DeNA', ヤクルト: '東京ヤクルト', 中日: '中日', 広島: '広島東洋', オリックス: 'オリックス', ロッテ: '千葉ロッテ', ソフトバンク: '福岡ソフトバンク', 楽天: '東北楽天', 日本ハム: '北海道日本ハム', 西武: '埼玉西武' };
  const TAG = { ソフトバンク: 'ソフトB' }, TAG5 = { ソフトバンク: 'ソフトB', オリックス: 'オリ', 日本ハム: '日ハム', ヤクルト: 'ヤク' }; // 代表の足もとの札（人が多いときは短く）
  // 名字と名前の切れ目。4文字は2と2、5文字は2と3、3文字は2と1が基本で、合わない人だけ書く
  const CUT1 = '丸佳浩 東克樹 牧秀悟 宗佑磨 林琢真 柳裕也 星知弥 高太一 森翔平 森友哉 岡大海 岸孝之 達孝太 王貞治 岸潤一郎'.split(' '), CUT3 = '佐々木泰 加治屋蓮 甲斐野央 佐々木俊輔 佐々木朗希 大瀬良大地 小深田大翔 奈良間大己 五十幡亮汰 長谷川信哉 谷川原健太'.split(' ');
  const cut = s => { const n = s.replace(/（.*?）$/, ''); if (n === 'ダルビッシュ有') return ['ダルビッシュ', '有']; if (!/^[一-龥々ヶ﨑髙ぁ-ん]+$/u.test(n) || n.length < 3 || n.length > 5) return [n]; const k = CUT1.includes(n) ? 1 : CUT3.includes(n) ? 3 : 2; return [n.slice(0, k), n.slice(k)]; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = (cls, html, tag) => { const e = document.createElement(tag || 'div'); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const ink = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b > .36 ? '#15171c' : '#ffffff'; };
  const base = t => t.baseName || t.name.replace('(AI)', ''), short = t => t.name.replace('(AI)', ''), color = t => COLORS[base(t)] || '#64748b', full = t => FULL[short(t)] || short(t), call = t => CALL[short(t)] || short(t);
  const SCREEN = '#e2e8f6', chev = d => `<svg width="10" height="16" viewBox="0 0 10 16" fill="none" stroke="currentColor" stroke-width="2.4"><path d="${d < 0 ? 'M8.5 1.5 2 8l6.500 6.500' : 'M1.500 1.500 8 8l-6.500 6.500'}"/></svg>`;

  // ---------- 重さの見張り ----------
  // 立体の苦手な端末（画像処理の部品を使えないブラウザと、前に重かった端末）では、抽選の立体を省く（封筒だけの画面にする）
  // lot：抽選の立体が、細かさを下げても遅かった。1週間覚える。?3d=on で省かない・?3d=off でいつも省く
  const LITE = 'dt9_draft_lite_v1', WEEK = 7 * 864e5, q3 = new URLSearchParams(location.search).get('3d'); let mem = {}; try { mem = JSON.parse(localStorage.getItem(LITE)) || {}; } catch (e) { /* 覚えられない端末では、閉じるまで */ }
  const heavy = k => { mem[k] = Date.now(); try { localStorage.setItem(LITE, JSON.stringify(mem)); } catch (e) { /* 覚えられない端末 */ } };
  const soft = () => { if (soft.v === undefined) { soft.v = true; try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); if (g) { const d = g.getExtension('WEBGL_debug_renderer_info'), e = g.getExtension('WEBGL_lose_context'); soft.v = /swiftshader|llvmpipe|software|basic render/i.test(d ? String(g.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''); if (e) e.loseContext(); } } catch (e) { /* 使えない */ } } return soft.v; };
  const lite = k => q3 === 'off' || (q3 !== 'on' && (soft() || Date.now() - (mem[k] || 0) < WEEK));

  class DraftShow {
    constructor(game) {
      this.g = game; this.timers = []; this.open = false; this.closing = 0; this.round = 0; this.reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const r = this.root = el('ds'); r.hidden = true; r.id = 'ds'; r.setAttribute('role', 'region'); r.setAttribute('aria-label', 'ドラフト会議の会場');
      r.innerHTML = `<div class="ds-scene"><canvas class="ds-hall"></canvas><div class="ds-mon"><div class="ds-led"></div></div></div><div class="ds-lot"></div><div class="ds-top"><b></b><span></span></div><div class="ds-l3"><i></i><div><div class="r1"></div><div class="r2"></div></div></div><div class="ds-ctl"></div><div class="ds-say" aria-live="polite"></div>`;
      const $ = s => r.querySelector(s); this.scene = $('.ds-scene'); this.hallCv = $('.ds-hall'); this.mon = $('.ds-mon'); this.led = $('.ds-led'); this.lotBox = $('.ds-lot'); this.top = $('.ds-top'); this.l3 = $('.ds-l3'); this.ctl = $('.ds-ctl'); this.say = $('.ds-say');
      document.body.appendChild(r); this.meas = document.createElement('canvas').getContext('2d'); this.font = getComputedStyle(document.body).fontFamily;
      r.addEventListener('click', e => { if (e.target.closest('button')) return; if (e.target.closest('.ds-l3')) { this.telopOff(); return; } if (this.onTap) this.onTap(); });
      let rs = 0; window.addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => this.resize(), 160); });
      this.size(); this.bake();
    }

    // ---------- 大きさと会場 ----------
    size() {
      const W = window.innerWidth, H = window.innerHeight, wide = W > H && W >= 700; this.W = W; this.H = H; this.wide = wide; this.B = 344; // 中身の寸法は、幅344の画面として組む
      const w = wide ? Math.min(W * .42, (H - 40) * .66) : Math.min(W * .88, (H - 40) * .55, 560), h = w * .89, gap = w * .062, s = this.mon.style, m = this.m = { x: Math.round((W - w) / 2), y: Math.round(40 + gap + Math.min(14, H * .012)), w: Math.round(w), h: Math.round(h) };
      Object.assign(s, { left: m.x + 'px', top: m.y + 'px', width: m.w + 'px', height: m.h + 'px' });
      this.u = m.w / this.B; this.root.style.setProperty('--u', this.u + 'px'); this.scene.style.setProperty('--ox', m.x + m.w / 2 + 'px'); this.scene.style.setProperty('--oy', m.y + m.h * .7 + 'px'); this.root.classList.toggle('wide', wide);
      const l = this.l3.style, c = this.ctl.style; l.top = 'auto'; if (wide) { l.left = '32px'; l.width = '420px'; l.bottom = '28px'; c.left = 'auto'; c.width = '380px'; } else { l.left = '12px'; l.width = W - 24 + 'px'; l.bottom = '68px'; c.left = '0'; c.width = 'auto'; }
    }
    // 会場の絵を、画面より少し広く置く（寄り引きで端が見えないように）。絵が届くまでは、面とぼかしの絵
    bake() {
      if (!window.DraftHall) return; const px = .04, W = this.W, H = this.H, o = { w: W * (1 + px * 2), h: H * (1 + px * 2), mon: { x: this.m.x + W * px, y: this.m.y + H * px, w: this.m.w, h: this.m.h } }, key = this.key = W + 'x' + H, plain = () => { this.hall = DraftHall.plain(o); this.paint(); };
      this.hallReady = false; if (!this.hall) plain();
      this.hallWait = DraftHall.photo(this.wide ? 'w' : 'p', o).then(r => { if (this.key !== key) return; this.swap(r); this.hallReady = true; }).catch(() => { if (this.key === key) try { plain(); } catch (e) { /* 前の絵のまま続ける */ } }).then(() => { if (this.key === key) this.bakeStage(); });
    }
    // 抽選のときに代表の後ろへ映す会場（ステージに寄った絵）。大きさは画面によらないので、焼くのは1回だけ
    stageBack() { if (!this.back) { const v = DraftCrew.view(); this.back = { cv: this.mixed(DraftHall.plain({ w: v.w, h: v.h, stage: v })), w: v.w, h: v.h, lens: v.lens, led: [-4.1, 4.1, 3.3176, 10.6156] }; } return this.back; }
    bakeStage() { if (this.stageJob || !this.lotOk()) return; this.stageJob = DraftHall.stagePhoto().then(r => { this.stageBack().cv = this.mixed(r); this.stageReady = true; if (this.lot && !this.lot.dead) this.lot.crew.swap(this.back); }).catch(() => {}).then(() => DraftCrew.prepare(() => this.warm(), () => this.calm())); }
    // 抽選の下準備をしてよいとき：抽選を映していない。会場を閉じているあいだは、ページのほうで動く演出をしていないかも聞く（game.calm）
    calm() { return !this.lot && (this.open || !this.g.calm || this.g.calm()); }
    // 抽選の描画を、前もって1回だけ空で動かしておく。一度にやると画面が止まるので、8ミリ秒くらいずつに分け、静かな画面のときだけ進める
    warm(n = 0) {
      if (this.warmJob || this.warmed || !this.lotOk()) return; if (!window.THREE) { if (n < 60) setTimeout(() => this.warm(n + 1), 500); return; } // three.js が届くのを待つ
      const it = this.warmJob = DraftLot.warm({ n: 2, wide: false, round: 1, top: 40, bottom: 0, teams: [{ color: '#888888' }, { color: '#888888' }], player: '', back: this.stageBack(), seed: 1 });
      const go = () => { if (this.warmJob !== it) return; if (!this.calm()) { setTimeout(go, 400); return; } let end = false; try { const t = performance.now(); while (!end && performance.now() - t < 8) end = it.next().done; } catch (e) { end = true; /* 抽選のときに準備する */ } if (end) { this.warmJob = null; this.warmed = true; } else setTimeout(go, 40); }; go();
    }
    cool() { const it = this.warmJob; if (!it) return; this.warmJob = null; try { it.return(); } catch (e) { /* 片づけられなくても続ける */ } }
    resize() { if (window.innerWidth === this.W && Math.abs(window.innerHeight - this.H) < 90) return; this.size(); this.bake(); if (this.redraw) this.redraw(); if (this.lot) this.lot.resize(); }
    // 会場の照明の絵に、モニターの光を足す
    mixed(h, c = document.createElement('canvas')) { const w = h.a.width, e = h.a.height, t = document.createElement('canvas'), q = t.getContext('2d'); c.width = t.width = w; c.height = t.height = e; const g = c.getContext('2d'); q.drawImage(h.l, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = SCREEN; q.fillRect(0, 0, w, e); g.drawImage(h.a, 0, 0); g.globalCompositeOperation = 'lighter'; g.drawImage(t, 0, 0); return c; }
    paint() { this.mixed(this.hall, this.hallCv); }

    // 計算が終わったら、仮の絵からゆっくり入れ替える
    swap(r) { let o = null; if (this.open && !this.reduce) { o = document.createElement('canvas'); o.className = 'ds-hall'; o.width = this.hallCv.width; o.height = this.hallCv.height; o.getContext('2d').drawImage(this.hallCv, 0, 0); this.hallCv.after(o); } this.hall = r; this.paint(); if (o) { void o.offsetWidth; o.style.transition = 'opacity .6s'; o.style.opacity = 0; setTimeout(() => o.remove(), 700); } }

    // ---------- 開く・閉じる ----------
    show() { clearTimeout(this.closing); this.closing = 0; if (this.open) return; this.open = true; this.root.hidden = false; this.root.classList.remove('out', 'lot'); this.scene.classList.add('far'); void this.scene.offsetWidth; this.scene.classList.remove('far'); this.note(); }
    // 簡易表示にしていることを、1回だけ知らせる
    note() { if (this.told || !lite('lot')) return; this.told = true; const e = el('ds-note', '重い端末のため、簡易表示にしています', 'p'); e.setAttribute('role', 'status'); if (!this.wide) e.style.top = this.m.y + this.m.h + 12 + 'px'; this.root.appendChild(e); setTimeout(() => e.remove(), 4000); }
    // 同じ流れの中で次の表示が来たら、閉じずに続ける
    close(now) { if (!now && this.keep > performance.now()) return; this.keep = 0; clearTimeout(this.closing); if (!this.open) return; const f = () => { this.open = false; document.body.classList.remove('ds-end'); this.stop(); this.onTap = null; this.redraw = null; this.telopOff(); this.root.classList.add('out'); this.round = 0; this.closing = setTimeout(() => { this.root.hidden = true; this.root.classList.remove('lot'); this.ctl.style.bottom = ''; if (this.lot) this.lot.stop(); }, this.reduce ? 0 : 220); }; if (now) f(); else this.closing = setTimeout(f, 0); }
    at(ms, f) { this.timers.push(setTimeout(f, ms)); }
    stop() { this.timers.forEach(clearTimeout); this.timers = []; }
    // 決まった流れを見せて、終わったら next。途中で押されたら、すぐ next
    run(total, steps, next) { this.stop(); let end = false; const fin = () => { if (end) return; end = true; this.stop(); if (this.onTap === fin) this.onTap = null; next(); }; steps.forEach(([ms, f]) => ms <= 0 ? f() : this.at(ms, f)); this.at(total, fin); this.onTap = fin; }
    head(l, r) { this.top.children[0].textContent = l; this.top.children[1].textContent = r || ''; }
    buttons(list) { this.ctl.innerHTML = ''; list.filter(Boolean).forEach(([t, f, main]) => { const b = el(main ? 'main' : '', esc(t), 'button'); b.type = 'button'; b.addEventListener('click', f); this.ctl.appendChild(b); }); }
    speak(t) { this.say.textContent = t; }

    // ---------- モニターの中（白地に黒い字） ----------
    page(p) { const old = this.cur; this.mon.querySelectorAll('.ds-page.was').forEach(e => e.remove()); if (old) { old.classList.remove('on'); old.classList.add('was'); } p.classList.add('ds-page', 'on'); this.mon.classList.toggle('tab', /ds-all|ds-roster/.test(p.className)); this.mon.insertBefore(p, this.led); this.cur = p; return p; }
    // 場面が変わる前に、モニターを無地に戻す（前の場面が残って見えないように）
    blank() { this.mon.querySelectorAll('.ds-page').forEach(e => e.remove()); this.cur = null; this.callOf = null; }
    fit(text, max, size, min, ls = 0) { const n = [...text].length; for (let s = size; ; s -= 1) { this.meas.font = `800 ${s}px ${this.font}`; if (this.meas.measureText(text).width + n * ls * s <= max || s <= min) return s; } }
    fitU(text, max, size, min, ls) { return this.fit(text, max * this.u, size * this.u, min * this.u, ls); }
    disp(p) { return this.g.short(p.name); }
    title(a, b) { return el('ds-title', `<b>${esc(a)}</b><span>${esc(b)}</span><div class="ds-mark">AIドラフト</div>`); }
    name(p) { const q = cut(p.name), t = q.join(''), s = this.fitU(t + (q.length > 1 ? '　' : ''), 296, 58, 18, .02); return `<div class="ds-name" style="font-size:${s}px">${q.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="ds-sub"><span>${esc(this.g.pos(p))}</span><span>${esc(this.g.belong(p))}</span></div>`; }
    card(t, round, inner) { return el('ds-call', `<div class="ds-club"><i style="background:${color(t)}"></i><b>${esc(call(t))}</b><em>第${round}巡</em></div><div class="ds-who">${inner}</div><div class="ds-mark">AIドラフト</div>`); }

    // ---------- 1球団ずつの指名（2巡目から） ----------
    cap(o) { this.head(`第${o.round}巡　${o.mode}`, o.order ? `${o.order}／${o.total}` : ''); }
    controls() { this.buttons([this.g.canSkip() && ['自分の番まで進む', () => this.g.skipAll()], ['選手一覧を見る', () => this.g.toList()]]); this.onTap = () => this.g.advance(); }
    // 指名を待つ球団を映す（この間が「ため」になる）
    clock(o) { // {team, round, mode, order, total}
      const hold = this.open ? Math.max(0, (this.holdTo || 0) - performance.now())  : 0; this.show(); if (!hold) this.stop(); this.controls(); // 自分の指名を映しているあいだは、それが終わってから切り替える
      const go = () => { this.cap(o); this.page(this.card(o.team, o.round, '<div class="ds-wait">選択希望選手</div>')); this.callOf = o.team.id; };
      if (this.round !== o.round) { this.round = o.round; const f = () => { this.cap(o); this.callOf = null; this.page(this.title(`第${o.round}巡`, o.mode)); }; if (hold) this.at(hold, f); else f(); this.at(hold + 470, go); } else if (hold) this.at(hold, go); else go();
    }
    // 指名された選手を映す
    pick(o) { // {team, player, round, mode, order, total, mine, hold}
      this.show(); this.stop(); this.controls(); this.cap(o); this.round = o.round; this.telopOff(); let p = this.cur; const ready = p && p.classList.contains('ds-call') && this.callOf === o.team.id, d = ready ? 0 : o.mine ? 180 : 300; if (!ready) { p = this.card(o.team, o.round, '<div class="ds-wait">選択希望選手</div>'); this.page(p); } this.callOf = null;
      const f = () => { p.querySelector('.ds-who').innerHTML = this.name(o.player); this.speak(`第${o.round}巡 ${full(o.team)} ${o.player.name} ${this.g.pos(o.player)}`); }; if (d) this.at(d, f); else f(); this.at(d + 240, () => this.telop(o.team, o.player)); this.holdTo = o.hold ? performance.now() + o.hold : 0;
    }

    // ---------- 選手紹介の帯 ----------
    band(t, r1, r2) { this.l3.style.setProperty('--c', color(t)); this.l3.querySelector('.r1').innerHTML = r1; this.l3.querySelector('.r2').innerHTML = r2; clearTimeout(this.l3t); this.l3.classList.add('on'); }
    telop(t, p, ms = 2300) { this.band(t, `<b style="font-size:${this.fit(p.name, 190, 21, 13, .03)}px">${esc(p.name)}</b><span>${esc(this.g.pos(p))}</span><em>${esc(this.g.kind(p))}</em>`, this.g.stats(p).map(([k, v]) => `<div><small>${esc(k)}</small><b>${v}</b></div>`).join('')); this.l3t = setTimeout(() => this.telopOff(), ms); }
    telopWin(t, p) { this.band(t, `<b style="font-size:${this.fit(full(t), this.l3.clientWidth - 150, 19, 11, .03)}px">${esc(full(t))}</b><em class="hot">交渉権獲得</em>`, `<div class="win"><b>${esc(p.name)}</b><span>${esc(this.g.pos(p))}　${esc(this.g.belong(p))}</span>${t.isUser ? '<i>あなた</i>' : ''}</div>`); }
    telopOff(now) { clearTimeout(this.l3t); if (now) { this.l3.style.transition = 'none'; this.l3.classList.remove('on'); void this.l3.offsetWidth; this.l3.style.transition = ''; } else this.l3.classList.remove('on'); }

    // ---------- 同時指名（1巡目など） ----------
    fill(t, e) { const n = this.disp(e.player), one = this.cols === 1; t.lastChild.innerHTML = `<b style="font-size:${this.fitU(n, one ? 168 : this.B / this.cols - 24, one ? 26 : 18, 8, 0)}px">${esc(n)}</b><small>${e.vow ? `<em class="ds-vow${e.vow === '公言どおり' ? '' : ' no'}">${one ? e.vow : e.vow === '公言どおり' ? '公言' : '公言と別'}</em>` : ''}${esc(this.g.belong(e.player))}</small>`; }
    all(em, list, state) { // 全球団の指名を1枚に
      const n = list.length, cols = this.cols = n <= 4 ? 1 : n <= 8 ? 2 : 3, p = el('ds-all', `<div class="ds-cap">${this.capHtml}<em>${esc(em || '')}</em></div>`), d = el('ds-tiles' + (cols === 1 ? ' one' : '')); d.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
      list.forEach(e => { const t = el('ds-tile ' + ((state && state[e.team.id]) || '')); t.style.setProperty('--c', color(e.team)); t.dataset.id = e.team.id; t.innerHTML = `<span>${esc(short(e.team))}</span><div></div>`; if (e.done) this.fill(t, e); d.appendChild(t); }); p.appendChild(d); this.page(p); return d;
    }
    first(o, next) { // {entries, round, again}
      this.keep = 0; this.show(); this.telopOff(); const es = this.entries = o.entries.map(e => ({ team: e.team, player: e.player, vow: e.vow || '', done: false })), me = es.find(e => e.team.isUser), ot = es.filter(e => e !== me), kind = o.again ? '再指名' : '選択希望選手', st = []; this.capHtml = `<b>第${o.round}巡</b>${kind}`; this.round = o.round; this.head(`第${o.round}巡　${kind}`, `${es.length}球団`); this.buttons([['発表を飛ばす', () => this.onTap && this.onTap()]]); let t = 0;
      if (!o.again) { st.push([0, () => this.page(this.title(`第${o.round}巡`, '選択希望選手'))]); t = 560; }
      if (ot.length) { let d; st.push([t, () => { d = this.all('', es); }]); t += 300; const dt = Math.min(360, 1540 / ot.length); ot.forEach((e, i) => st.push([t + i * dt, () => { e.done = true; this.fill(d.querySelector(`[data-id="${e.team.id}"]`), e); }])); t += ot.length * dt + (me ? 160 : 700); }
      if (me) { let p; st.push([t, () => { p = this.page(this.card(me.team, o.round, '<div class="ds-wait">選択希望選手</div>')); }]); t += 700; st.push([t, () => { me.done = true; p.querySelector('.ds-who').innerHTML = this.name(me.player); this.speak(`第${o.round}巡 ${full(me.team)} ${me.player.name} ${this.g.pos(me.player)}`); }]); st.push([t + 240, () => this.telop(me.team, me.player, 2400)]); t += 1020; }
      this.run(t, st, () => { es.forEach(e => { e.done = true; }); next(); });
    }
    // 発表が終わったところ。競合があれば並べて見せて抽選へ、なければ一覧で締める
    result(o, next) { // {conflicts:[{player,teams}], skipped}
      const es = this.entries || [], st8 = {}, tag = {}, any = o.conflicts.length > 0, by = {}; es.forEach(e => (by[e.player.id] = by[e.player.id] || []).push(e)); const same = Object.values(by).filter(g => g.length > 1), open = new Set(o.conflicts.map(c => c.player.id)); this.lotAll = o.conflicts.length; this.lotN = 0;
      if (any) es.forEach(e => { st8[e.team.id] = 'dim'; }); same.forEach(g => g.forEach(e => { if (open.has(e.player.id)) st8[e.team.id] = 'hit'; else if (o.skipped) { st8[e.team.id] = 'done'; tag[e.team.id] = e.team.roster.includes(e.player) ? '獲得' : '外れ'; } })); // 飛ばした抽選は、結果だけを札で示す
      const n = o.conflicts.length + (o.skipped || 0); this.buttons([[any ? '抽選へ進む' : '次へ進む', () => this.onTap && this.onTap()]]); const st = [[0, () => { const d = this.all(n ? `競合 ${n}件` : '', es, st8); Object.keys(tag).forEach(k => { const q = d.querySelector(`[data-id="${k}"]`); if (q) q.appendChild(el('ds-out' + (tag[k] === '獲得' ? ' got' : ''), tag[k], 'em')); }); }]];
      if (any) { st.push([460, () => this.telopOff()]); st.push([720, () => this.versus(o.conflicts[0])]); this.run(1720, st, next); } else this.run(es.length > 4 ? 1500 : 1100, st, () => { this.telopOff(); next(); });
    }
    slabs(teams, size) { const n = teams.length, cols = n <= 3 ? n : n === 4 ? 2 : n <= 9 ? 3 : 4, fs = Math.min(...teams.map(t => this.fitU(short(t), this.B / cols - 16, n <= 4 ? size : 20, 10, .02))); return `<div class="ds-slabs" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${teams.map((t, i) => `<div class="ds-slab" style="background:${color(t)};color:${ink(color(t))};font-size:${fs}px;animation-delay:${i * 55}ms">${esc(short(t))}</div>`).join('')}</div>`; }
    versus(c) { const n = c.teams.length; this.page(el('ds-vs', `<div class="ds-cap">${this.capHtml || ''}<em class="hot">${n}球団競合</em></div><div class="ds-who">${this.name(c.player)}</div>${this.slabs(c.teams, 28)}`)); this.speak(`${c.player.name} ${n}球団競合 抽選`); }
    // 外れた球団が次の選手を選んでいるあいだ
    waitAgain(o) { this.show(); this.stop(); this.telopOff(); this.onTap = null; this.keep = performance.now() + 1600; this.capHtml = `<b>第${o.round}巡</b>再指名`; this.head(`第${o.round}巡　再指名`, `${o.teams.length}球団`); this.buttons([]); this.page(el('ds-vs again', `<div class="ds-cap">${this.capHtml}</div>${this.slabs(o.teams, 28)}`)); }

    // ---------- 抽選（ステージに並ぶ代表と封筒。DraftLot が描く） ----------
    lotOk() { return !lite('lot') && !!(window.DraftLot && window.DraftCrew && DraftLot.supported()); } // three.js が届けば、抽選の立体を出せる端末か
    canLot() { return this.lotOk() && !!window.THREE; }
    lotteryOpen() { return this.open && this.root.classList.contains('lot') && !!this.lot; }
    // 出せたら true。描画の道具を作れない端末では、片づけて false（呼んだ側は、立体を使わない抽選に替える）
    lottery(o) { try { this.stageLot(o); return true; } catch (e) { DraftLot.ok = false; try { if (this.lot) this.lot.destroy(); } catch (x) { /* 作りかけ */ } this.lot = null; this.lotBox.innerHTML = ''; this.root.classList.remove('lot'); this.stop(); setTimeout(() => { throw e; }); /* エラーの記録には残す */ return false; } }
    stageLot(o) { // {teams, player, round, user, names, onPick, onSkip}
      this.cool(); this.show(); this.stop(); this.telopOff(true); this.onTap = null; const n = o.teams.length, q = cut(o.player.name); this.root.classList.add('lot'); this.root.classList.remove('flat'); this.blank(); this.lotN = (this.lotN || 0) + 1; this.head(`第${o.round}巡　抽選${this.lotAll > 1 && this.lotN <= this.lotAll ? ` ${this.lotN}／${this.lotAll}` : ''}`, `${o.player.name}　${n}球団競合`); this.speak(`${o.player.name} ${n}球団の抽選`); this.lotTeams = o.teams;
      if (this.lot) this.lot.destroy(); this.lot = null; this.lotBox.innerHTML = '<div class="ds-envs"></div><div class="ds-reps"></div><div class="ds-ask"><span></span></div>'; this.ask(o.user ? '封筒を1つ選んでください' : '');
      const cv = DraftLot.canvas(); this.lotBox.prepend(cv); this.lot = new DraftLot(cv, { n, wide: this.wide, round: o.round, top: 40, bottom: 68, user: o.user, reduce: this.reduce, teams: o.teams.map(t => ({ color: color(t), isUser: !!t.isUser })), player: q.join('　'), back: this.stageBack(), seed: o.round * 13 + o.teams.reduce((a, t) => a + t.id, 0) }); const box = this.lotBox.querySelector('.ds-envs'); this.labs = [];
      this.lot.rects().forEach((q, i) => { if (o.user) { const b = el('ds-env', '', 'button'); b.type = 'button'; b.setAttribute('aria-label', `${i + 1}番目の封筒`); Object.assign(b.style, { left: q.x + 'px', top: q.y + 'px', width: q.w + 'px', height: q.h + 'px' }); b.addEventListener('click', () => o.onPick(i)); b.addEventListener('pointerdown', () => this.lot.lift(i)); box.appendChild(b); } const l = el('ds-elab', ''); Object.assign(l.style, { left: q.x + q.w / 2 + 'px', top: q.y + q.h + 4 + 'px', opacity: 0 }); box.appendChild(l); this.labs.push(l); });
      const rb = this.lotBox.querySelector('.ds-reps'); this.tags = o.teams.map(t => { const d = el('ds-rep' + (t.isUser ? ' me' : ''), esc(t.isUser ? 'あなた' : (n > 4 ? TAG5 : TAG)[short(t)] || short(t))); d.style.setProperty('--c', color(t)); rb.appendChild(d); return d; }); this.tagW = []; this.won = -1; this.lot.onmove = () => this.follow(); this.lot.onflat = () => this.root.classList.add('flat'); this.follow();
      if (o.names) o.names.forEach((t, i) => this.lab(i, t)); this.buttons(o.user ? [] : [['結果だけ見る', () => o.onSkip()]]);
    }
    // 球団名の札を、代表の足もと（後ろの列と箱の後ろの人は頭の上）と、封筒の下に付けて動かす。判が押されたら、当てた球団の札だけを大きく残す
    follow() {
      const l = this.lot, S = l.region(l.k).S, won = l.p && l.t >= l.press ? l.crew.win : -1, few = this.tags.length <= 6; if (won >= 0 && this.won !== won) { this.tags[won].classList.add('won'); this.tagW = []; } this.won = won;
      this.tags.forEach((d, i) => { const w = i === won, p = l.crew.at[i], up = p.back || p.mid || w, [x0, y0] = l.crew.spot(i, up), hw = (this.tagW[i] || (this.tagW[i] = d.offsetWidth)) / 2 + 2, h = w ? 24 : this.wide ? 24 : 18, x = Math.max(hw, Math.min(S.w - hw, x0)), y = up ? Math.max(h + 2, y0) : Math.min(y0, S.h - h - 3); d.style.transform = `translate(${(S.x + x).toFixed(1)}px,${(S.y + y).toFixed(1)}px) translate(-50%,${up ? '-100%' : '0'})`; d.style.visibility = l.only || l.t > l.end - 170 || (won >= 0 ? !w : l.k > 1.02 || (!few && l.k > .5 && !this.lotTeams[i].isUser)) ? 'hidden' : 'visible'; });
      if (l.p && l.t < 700) this.labs.forEach((e, i) => { const [x, y] = l.foot(i); e.style.left = x + 'px'; e.style.top = y + 4 + 'px'; });
    }
    lab(i, t) { const l = this.labs[i]; if (!l) return; l.textContent = t.isUser ? `あなた（${short(t)}）` : short(t); l.style.setProperty('--c', color(t)); l.style.opacity = 1; }
    ask(t) { const a = this.lotBox.querySelector('.ds-ask'); a.firstChild.textContent = t; a.style.opacity = t ? 1 : 0; }
    waitOther(i) { this.lotBox.querySelectorAll('.ds-env').forEach(b => { b.disabled = true; }); this.lot.lift(i); this.ask('相手が封筒を選ぶのを待っています'); }
    leaveLot() { const l = this.lot; l.stop(); this.shownLot = true; this.blank(); this.head(`第${this.round || 1}巡`, ''); setTimeout(() => { if (this.lot === l) this.root.classList.remove('lot'); }, 0); }
    who(t) { return Math.max(0, this.lotTeams.findIndex(x => x.id === t.id)); }
    // 封筒を開けずに、結果だけ出す
    quick(o, next) { this.stop(); this.ask(''); this.labs.forEach(l => { l.style.opacity = 0; }); this.lot.jump(this.who(o.winner)); this.telopWin(o.winner, o.player); let left = false; const done = () => { if (left) return; left = true; this.stop(); this.onTap = null; this.telopOff(true); this.leaveLot(); this.shownLot = false; next(); }; /* 続けて押されても1回だけ */ this.buttons([['次へ進む', done]]); this.onTap = done; this.at(1200, done); }
    openEnv(o, next) { // {assigned, selected, win, winner, player, card}
      this.stop(); this.lotBox.querySelectorAll('.ds-env').forEach(b => b.remove()); this.ask(''); const mineIn = o.assigned.some(t => t.isUser), lost = mineIn && !o.winner.isUser, sp = mineIn ? 1 : 1.25; o.assigned.forEach((t, i) => this.lab(i, t)); const T = this.lot.play({ first: mineIn ? o.selected : o.win, win: o.win, lost, speed: sp, crew: this.who(o.winner) }); let over = false;
      this.at(260, () => this.labs.forEach(l => { l.style.opacity = 0; })); if (lost) { const a = this.lotBox.querySelector('.ds-ask'), D = this.lot.region(1).D; this.at(1480, () => { a.classList.add('no'); a.style.left = D.x + 'px'; a.style.right = 'auto'; a.style.width = D.w + 'px'; a.style.top = D.y + (D.h - 68) * .46 + 'px'; a.style.bottom = 'auto'; this.ask('交渉権なし'); }); this.at(2280, () => this.ask('')); }
      const result = () => { if (over) return; over = true; this.stop(); this.ask(''); this.labs.forEach(l => { l.style.opacity = 0; }); this.lot.finish(); this.telopWin(o.winner, o.player); this.speak(`交渉権確定 ${full(o.winner)} ${o.player.name}`); let left = false; const done = () => { if (left) return; left = true; this.stop(); this.onTap = null; this.telopOff(true); this.leaveLot(); next(); }; // 続けて押されても1回だけ
        if (o.card) { this.onTap = null; this.buttons([['1位指名カード', () => { done(); o.card(); }], ['次へ進む', done, true]]); } else { this.buttons([['次へ進む', done]]); this.onTap = done; this.at(mineIn ? 1900 : 1070, done); } };
      this.buttons([['結果まで進める', result]]); this.onTap = result; this.at(T - 160, result);
    }

    // ---------- 締めくくり ----------
    ending(o) { // {team, teams, rounds, reserve, board, save}
      this.cool(); if (this.lot) { this.lot.destroy(); this.lot = null; } if (window.DraftLot) DraftLot.free(); this.show(); this.stop(); this.telopOff(); document.body.classList.add('ds-end'); this.round = 0; this.callOf = null; this.head('指名終了', `${o.teams.length}球団　全${o.rounds}巡`); this.buttons([]); this.ctl.style.bottom = (o.reserve || 0) + 'px'; this.page(this.title('全巡終了', `${o.teams.length}球団 ${o.teams.length * o.rounds}人を指名`)); this.speak('全ての指名が終わりました');
      const go = () => { this.onTap = null; this.stop(); this.page(this.roster(o)); this.buttons([['全球団の指名を見る', () => o.board()], ['画像を保存', () => o.save(this.poster(o))]]); }; this.at(1500, go); this.onTap = go; this.redraw = go;
    }
    roster(o) { const ro = o.team.roster, rows = Math.ceil(ro.length / 2); return el('ds-roster', `<div class="ds-club"><i style="background:${color(o.team)}"></i><b>${esc(call(o.team))}</b><em>指名選手</em></div><ol style="grid-template-rows:repeat(${rows},minmax(0,1fr))">${ro.map((p, i) => { const n = this.disp(p), tr = o.team.picks && o.team.picks[i] !== p; return `<li${tr ? ' class="tr"' : ''}><small>${tr ? '⇄' : i + 1}</small><b style="font-size:${this.fitU(n, 96, 17, 9, 0)}px">${esc(n)}</b><span>${esc(this.pos1(p))}</span></li>`; }).join('')}</ol><div class="ds-mark">AIドラフト</div>`); }
    pos1(p) { return this.g.pos(p).replace(/^投手（(.*)）$/, '$1'); }
    // 総括の1枚（1080×1350）。画面と同じ会場・同じモニターの構図で、そのまま画像として使える
    poster(o) {
      const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), m = this.m, F = (s, w = 800) => { g.font = `${w} ${s}px ${this.font}`; }, fitF = (t, max, s, min, w) => { for (; ; s--) { F(s, w); if (g.measureText(t).width <= max || s <= min) return s; } };
      // 会場：モニターの幅が 1000 になる大きさで置く
      const MW = 1000, X = 40, Y = 70, z = MW / m.w, MH = m.h * z; g.fillStyle = '#050608'; g.fillRect(0, 0, W, H); g.drawImage(this.hallCv, X - m.x * z - this.W * .04 * z, Y - m.y * z - this.H * .04 * z, this.W * 1.08 * z, this.H * 1.08 * z);
      g.textBaseline = 'middle'; g.fillStyle = '#08090c'; g.fillRect(X - 10, Y - 10, MW + 20, MH + 20); g.fillStyle = SCREEN; g.fillRect(X, Y, MW, MH); g.fillStyle = color(o.team); g.fillRect(X + 40, Y + 38, 96, 60); g.textAlign = 'left'; g.fillStyle = '#15171c'; fitF(call(o.team), 440, 50, 28); g.fillText(call(o.team), X + 160, Y + 69); g.textAlign = 'right'; F(30, 700); g.fillStyle = '#4b5263'; g.fillText(`${o.teams.length}球団　全${o.rounds}巡`, X + MW - 40, Y + 70, 300);
      const ro = o.team.roster, rows = Math.ceil(ro.length / 2), yt = Y + 122, yb = Y + MH - 88, rh = (yb - yt) / rows, cw = (MW - 80 - 32) / 2; ro.forEach((p, i) => { const x = X + 40 + (i < rows ? 0 : cw + 32), y = yt + (i % rows) * rh; g.fillStyle = '#b9c2d6'; g.fillRect(x, y + rh - 1, cw, 2); g.textAlign = 'right'; F(28, 700); g.fillStyle = '#5a6274'; g.fillText(o.team.picks && o.team.picks[i] !== p ? '⇄' : String(i + 1), x + 36, y + rh / 2, 40); g.textAlign = 'left'; const n = this.disp(p); g.fillStyle = '#15171c'; fitF(n, cw - 160, Math.min(46, rh * .5), 20); g.fillText(n, x + 54, y + rh / 2, cw - 155); g.textAlign = 'right'; F(25, 700); g.fillStyle = '#4b5263'; g.fillText(this.pos1(p), x + cw, y + rh / 2, 98); });
      g.textAlign = 'left'; F(46, 900); g.fillStyle = '#b3281d'; g.fillText('AIドラフト', X + 40, Y + MH - 42); g.textAlign = 'right'; F(30, 700); g.fillStyle = '#4b5263'; g.fillText('dreamteam9.com', X + MW - 40, Y + MH - 41, 300); return c;
    }

    // ---------- 指名ボード（ドラフト画面の中） ----------
    board(host, o) { // {teams, rounds, fresh:{team,index}, pending}
      const b = this.bd || (this.bd = { view: 'round', team: null, r: null, follow: true }), me = o.teams.find(t => t.isUser), W = host.clientWidth, table = W / (o.teams.length + .6) > 58; this.boardArgs = [host, o]; const filled = Math.max(1, ...o.teams.map(t => t.roster.length)); if (b.follow || b.r === null || b.r > o.rounds) b.r = Math.min(o.rounds, filled); if (!o.teams.some(t => t.id === b.team)) b.team = (me || o.teams[0]).id;
      const mark = p => { const m = this.g.mark(p); return m ? `<sup>${m}</sup>` : ''; }, isNew = (t, i) => o.fresh && o.fresh.team.id === t.id && o.fresh.index === i, pend = (t, i) => o.pending && t.isUser && i === t.roster.length ? o.pending : null; let h;
      if (table) h = `<table><thead><tr><th class="r">巡</th>${o.teams.map(t => `<th style="background:${color(t)};color:${ink(color(t))}">${esc(short(t))}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: o.rounds }, (_, i) => `<tr><td class="r">${i + 1}</td>${o.teams.map(t => { const p = (t.picks || t.roster)[i], q = pend(t, i); return `<td class="${t.isUser ? 'me' : ''}${isNew(t, i) ? ' new' : ''}" style="--c:${color(t)}">${p ? esc(this.disp(p)) + mark(p) : q ? `<i>${esc(this.disp(q))}（送信済み）</i>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
      else {
        const cell = (t, i, lab) => { const p = (t.picks || t.roster)[i], q = pend(t, i), n = p || q ? this.disp(p || q) : ''; return `<div class="dsb-cell${t.isUser && b.view === 'round' ? ' me' : ''}${isNew(t, i) ? ' new' : ''}" style="--c:${color(t)}"><small>${esc(lab)}${p ? `<span>${esc(this.pos1(p))}</span>` : q ? '<span>送信済み</span>' : ''}</small><b${n ? ` style="font-size:${this.fit(n, W / 2 - 56, 18, 11, 0)}px"` : ''}>${n ? esc(n) + (p ? mark(p) : '') : '&#8203;'}</b></div>`; }, tm = o.teams.find(t => t.id === b.team), seg = (v, x) => `<button type="button" data-v="${v}" aria-pressed="${b.view === v}">${x}</button>`;
        h = `<div class="dsb-bar"><div class="dsb-seg">${seg('round', '巡ごと')}${seg('team', '球団ごと')}</div>${b.view === 'round' ? `<div class="dsb-nav"><button type="button" data-d="-1" aria-label="前の巡"${b.r <= 1 ? ' disabled' : ''}>${chev(-1)}</button><b>第${b.r}巡</b><button type="button" data-d="1" aria-label="次の巡"${b.r >= o.rounds ? ' disabled' : ''}>${chev(1)}</button></div>` : ''}</div>`;
        h += b.view === 'round' ? `<div class="dsb-grid">${o.teams.map(t => cell(t, b.r - 1, short(t))).join('')}</div>` : `<div class="dsb-teams" style="grid-template-columns:repeat(${Math.min(4, o.teams.length)},1fr)">${o.teams.map(t => `<button type="button" data-t="${t.id}" aria-pressed="${t === tm}" style="--c:${color(t)};--t:${ink(color(t))}">${esc(short(t))}</button>`).join('')}</div><div class="dsb-grid" style="grid-auto-flow:column;grid-template-rows:repeat(${Math.ceil(o.rounds / 2)},auto)">${Array.from({ length: o.rounds }, (_, i) => cell(tm, i, `${i + 1}巡`)).join('')}</div>`;
      }
      const marks = o.teams.flatMap(t => (t.picks || t.roster).map(p => this.g.mark(p))), note = [['M', 'M＝MLB組'], ['OB', 'OB＝引退した選手'], ['G', 'G＝ガチャの選手']].filter(x => marks.includes(x[0])).map(x => x[1]).join('　'); let d = host.querySelector('.dsb');
      if (!d) { d = el('dsb'); host.appendChild(d); d.addEventListener('click', e => { const q = e.target.closest('button'), s = this.bd; if (!q) return; if (q.dataset.v) s.view = q.dataset.v; if (q.dataset.d) { const n = this.boardArgs[1]; s.r += +q.dataset.d; s.follow = s.r >= Math.max(1, ...n.teams.map(t => t.roster.length)); } if (q.dataset.t) s.team = this.boardArgs[1].teams.find(t => String(t.id) === q.dataset.t).id; this.board(this.boardArgs[0], { ...this.boardArgs[1], fresh: null }); }); }
      d.innerHTML = `<div class="dsb-in">${h}<div class="ds-led"></div></div>${note ? `<p class="dsb-note">${note}</p>` : ''}`;
    }
  }
  DraftShow.lite = lite; DraftShow.heavy = heavy; window.DraftShow = DraftShow;
})();
