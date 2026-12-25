// スカウト20年記のドラフト当日の見せ方と、カットイン。
// ・会場・モニター・抽選箱は、AIドラフト本編の部品（js/draft-show.js・draft-hall.js・draft-lot.js・draft-crew.js）をそのまま使う。本編のファイルは変えない
// ・「だれが、だれを」は js/career-app.js が決める。ここは順に見せるだけ
(function (root) {
  'use strict';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RATE = 1.35, FAST = 2.2, CLOCK = 900, NAME = 1420, MINE = 1500; // CLOCK・NAME は本編の1球団の長さ。RATE は、本編より速める割合

  let sh = null, loading = null, hurry = false, skip = false, // skip：自分の番まで飛ばす。hurry：この会議の終わりまで早送りする
     cur = null, live = 0;
  // 1拍。時間が来るか、画面が押されたら次へ
  const beat = ms => new Promise(ok => { const f = () => { clearTimeout(t); if (cur === f) cur = null; ok(); }, t = setTimeout(f, ms); cur = f; }), advance = () => { if (cur) cur(); };

  // 抽選の立体の、重さの見張り。始めの10コマを除いた40コマの平均が 55ms より遅ければ、次の抽選から簡易表示（2D の封筒）にする。1週間覚える
  const LK = 'dt9_scout_career_lot_v1', q3 = new URLSearchParams(location.search).get('3d'); let heavy = q3 === 'off' ? 1 : 0; if (!q3) try { heavy = Date.now() - (+localStorage.getItem(LK) || 0) < 7 * 864e5 ? 1 : 0; } catch (e) { /* 覚えられない端末 */ }
  // 会場の絵の計算を省くかどうかは、本編（js/draft-show.js）が決める
  const weak = () => !!(root.DraftShow && root.DraftShow.lite('lot'));
  const plainLot = () => !!(heavy || weak() || (root.Career3D && root.Career3D.off)), say = t => { if (!sh || sh.root.querySelector('.cs-note')) return; const e = document.createElement('p'); e.className = 'cs-note'; e.setAttribute('role', 'status'); e.textContent = t; sh.root.appendChild(e); setTimeout(() => e.remove(), 3600); };
  function watch() { let last = 0, n = 0, sum = 0; const f = t => { if (heavy || !sh || !sh.lot) return; const g = last ? t - last : 0; last = t; if (g && g < 500 && ++n > 10) sum += g; if (n >= 50) { const m = sum / 40, D = root.DraftLot; if (m > 55 && (q3 !== 'on' || root.C3TEST) && (D.dpr <= 1 || m > 90)) { heavy = 1; try { localStorage.setItem(LK, String(Date.now())); } catch (e) { /* 覚えられない端末 */ } say('この端末では重いので、次の抽選から簡易表示にします'); return; } n = 0; sum = 0; } requestAnimationFrame(f); }; requestAnimationFrame(f); }

  // 会場の絵：本編と同じ計算（js/draft-hall.js）を、縦長と横長の画面で前もって済ませたもの。モニターの位置を合わせて置く。どの端末でも同じ会場が出て、その場の計算も要らない
  const HALL = { p: { w: 640, h: 980, x: 148.5, y: 104.76, m: 343 }, w: { w: 1700, h: 980, x: 566, y: 122, m: 568 } }, hp = {}, hallPic = k => hp[k] || (hp[k] = Promise.all(['a', 'l'].map(n => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = `images/career/hall/${k}-${n}.webp`; }))).catch(e => { delete hp[k]; throw e; }));
  function hallAt(I, q, o) { const s = o.mon.w / q.m, d = Math.min(root.devicePixelRatio || 1, 1.5), x = o.mon.x - q.x * s, y = o.mon.y - q.y * s, w = q.w * s, h = q.h * s, lay = i => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(o.w * d); c.height = Math.round(o.h * d); g.scale(d, d); g.imageSmoothingQuality = 'high'; const flip = X => { g.save(); g.translate(X, 0); g.scale(-1, 1); g.drawImage(i, 0, y, w, h); g.restore(); }; if (x > 0) flip(x + .5); if (x + w < o.w) flip(x + w * 2 - .5); g.drawImage(i, x, y, w, h); if (y + h < o.h) g.drawImage(i, 0, i.naturalHeight - 2, i.naturalWidth, 1, x - w, y + h - 1, w * 3, o.h - y - h + 1); return c; }; const a = lay(I[0]); return { a, l: lay(I[1]), w: a.width, h: a.height }; }
  const make = Base => class CareerShow extends Base {
    bake() {
      const px = .04, W = this.W, H = this.H, o = { w: W * (1 + px * 2), h: H * (1 + px * 2), mon: { x: this.m.x + W * px, y: this.m.y + H * px, w: this.m.w, h: this.m.h } }, k = this.wide ? 'w' : 'p', key = W + 'x' + H; if (this.job) { this.job.cancel(); this.job = null; } this.hallReady = false; this.key = key; if (!this.hall) { this.hall = root.DraftHall.plain(o); this.paint(); }
      hallPic(k).then(I => { if (this.key !== key) return; this.swap(hallAt(I, HALL[k], o)); this.hallReady = true; if (this.canLot()) this.bakeStage(); }, () => { if (this.key === key) super.bake(); });
    }
    // 抽選の後ろの絵も、前もって済ませたものを使う（読めなかったら、本編と同じ計算をする）
    bakeStage() {
      if (this.stageJob || !root.DraftCrew) return;
      this.stageJob = hallPic('stage').then(([a, l]) => { this.stageBack().cv = this.mixed({ a, l }); this.stageReady = true; if (this.lot && !this.lot.dead) this.lot.crew.swap(this.back); root.DraftCrew.prepare(() => this.warm()); }, () => { this.stageJob = null; super.bakeStage(); });
    }
    canLot() { return !plainLot() && super.canLot(); }
    note() { /* 知らせは、抽選のときに出す */ }
    constructor(game) { super({ short: n => n.replace(/[\s　]+/g, ''), mark: () => '', canSkip: () => !skip, skipAll: () => { skip = true; advance(); }, toList: () => {}, advance, ...game }); this.rate = 1; }
    at(ms, f) { super.at(ms / this.rate, f); }
    // 名前に空白があれば、そこで姓と名に分ける
    name(p) { const q = p.name.split(/[ 　]+/); if (q.length < 2) return super.name(p); const s = this.fitU(q.join('　'), 296, 58, 18, .02); return `<div class="ds-name" style="font-size:${s}px">${q.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="ds-sub"><span>${esc(this.g.pos(p))}</span><span>${esc(this.g.belong(p))}</span></div>`; }
    // 6巡目は育成ドラフトとして見せる
    title(a, b) { return a === '第6巡' ? super.title('育成', '選手選択') : super.title(a, b); }
    card(t, round, inner) { const p = super.card(t, round, inner); if (round === 6) p.querySelector('.ds-club em').textContent = '育成'; return p; }
    // 次の球団を映したら、読み上げ用の文を空にし、選手紹介の帯も消す（前の球団の選手が残らないように）
    clock(o) { super.clock(o); this.speak(''); this.telopOff(true); }
    cap(o) { this.head(o.round === 6 ? '育成ドラフト' : `第${o.round}巡　${o.mode}`, o.order ? `${o.order}／${o.total}` : ''); }
    controls() { this.buttons([this.g.canSkip() && ['自分の番まで進む', () => this.g.skipAll()], !hurry && ['ずっと早送り', () => { hurry = true; this.g.skipAll(); }]]); this.onTap = () => this.g.advance(); }
    // 12球団の一覧：モニターには球団と選手の名前だけを出し、自分の球団の指名は、下の客席の所に大きく出す
    fill(t, e) { super.fill(t, e); const n = this.disp(e.player), b = t.querySelector('b'), s = t.querySelector('small'); if (this.cols > 1) { if (s) s.remove(); b.style.fontSize = this.fitU(n, this.B / this.cols - 22, 23, 10, 0) + 'px'; } if (e.team.isUser) this.own(e); }
    all(em, list, state) { this.mine(null); const d = super.all(em, list, state), e = list.find(x => x.team.isUser); if (e) { this.mine(e); const g = list.filter(x => x.done && e.done && x.player.id === e.player.id).length; if (e.done) { this.telopOff(true); this.own(e, g); } } return d; }
    // どこと重なったかを読めるように、出そろった一覧は長めに映す
    result(o, next) { const r = this.rate; this.rate = r * 0.4; super.result(o, () => { this.rate = r; next(); }); }
    page(p) { if (!p.classList.contains('ds-all')) this.mine(null); return super.page(p); }
    show() { super.show(); if (!this.meBox) { this.meBox = document.createElement('div'); this.meBox.className = 'cs-me'; this.root.appendChild(this.meBox); } }
    mine(e) { if (!this.meBox) return; this.meBox.hidden = !e; if (e) { this.meBox.style.setProperty('--c', e.team ? this.colorOf(e.team) : '#888'); this.meBox.innerHTML = `<small>${esc(e.team.name)}（あなた）の1位</small><b>発表を待っています</b>`; } }
    own(e, n) { if (!this.meBox) return; this.meBox.hidden = false; this.meBox.innerHTML = `<small>${esc(e.team.name)}（あなた）の1位</small><b>${esc(e.player.name)}</b><span>${esc(this.g.pos(e.player))}　${esc(this.g.belong(e.player))}</span>${n ? `<em class="${n > 1 ? 'hot' : ''}">${n > 1 ? `${n}球団が競合` : '単独'}</em>` : ''}`; }
    colorOf(t) { return root.CareerData.TEAMS.find(x => x.name === t.name).color; }
    // 抽選の絵も同じ割合で速める（play が返す長さは、at で割られる分を戻しておく）
    quicken() { const l = this.lot, play = l.play.bind(l), r = this.rate; l.play = q => play({ ...q, speed: (q.speed || 1) * r }) * r; }
  };
  function load(game) {
    if (!loading) { loading = root.ShowLoad.load(make, game).then(x => { if (root.CareerCrew) root.CareerCrew.hook(); return (sh = x); }); loading.catch(() => { loading = null; }); }
    return loading;
  }

  // ---------- 自分たちの席（立体） ----------
  // モニターに名前を出したまま、その下に、監督・部長・同僚の反応を映す。作れない端末では null。k：ok 指名できた・won くじを引き当てた・lost くじに外れた
  let desk0 = null; const desk = async (k, tx, g) => { const f = sh && desk0; if (!f) return false; if (g) { sh.show(); sh.callOf = null; sh.page(sh.card(g.team, 1, sh.name(g.player))); } const m = sh.m, e = document.createElement('div'); e.className = `cs-desk ${k}`; const wide = sh.wide, w = wide ? Math.min(560, sh.W * 0.42) : sh.W, top = Math.round(m.y + m.h + (wide ? 18 : 12)), room = sh.H - top - (wide ? 74 : 72); e.style.cssText = `top:${top}px;width:${Math.round(w)}px;height:${Math.round(Math.max(118, Math.min(wide ? 300 : w * 0.74, room)))}px`; e.innerHTML = `<p><b>${esc(tx)}</b></p>`; sh.root.appendChild(e); sh.telopOff(true); sh.mine(null); let on = false; try { on = f(e, k); } catch (x) { on = false; } if (!on) { e.remove(); return false; } sh.at(2350, advance); await beat(9000); e.classList.add('out'); await new Promise(r => setTimeout(r, 120)); e.remove(); return true; };
  // 自分の推薦が呼ばれる前に、モニターへ寄る
  const eye = v => { if (sh) sh.root.classList.toggle('cs-eye', !!v); };

  // ---------- 1巡目の1回ぶん ----------
  // o：{ entries:[{team, player}], lots:[{player, teams, win（球団）, me（自分が入っているか）, note（追っていた選手か）}], again, fast, cuts:[カットイン], sound }
  async function lap(o) {
    let met = false; const id = ++live, ok = () => id === live; if (!o.again) hurry = false; skip = false; if (root.CareerCrew && !plainLot()) { const L = o.fast ? o.lots.filter(l => l.me || l.note) : o.lots, all = []; L.forEach(l => l.teams.forEach(t => { if (!all.some(x => x.name === t.name)) all.push(t); })); root.CareerCrew.plan(all, o.year || 1); } sh.rate = o.fast ? FAST : RATE; await new Promise(n => sh.first({ entries: o.entries, round: 1, again: o.again }, n)); if (!ok()) return false;
    const lots = o.fast ? o.lots.filter(l => l.me || l.note) : o.lots; await new Promise(n => sh.result({ conflicts: lots.map(l => ({ player: l.player, teams: l.teams })), skipped: 0 }, n)); if (!ok()) return false;
    for (const l of lots) { sh.mine(null); if (l.me) o.sound('crowd'); await lot(l, o.sound); if (!ok()) return false; if (l.me && !o.fast && !hurry && !(l.win.isUser && o.sea)) { met = await desk(l.win.isUser ? 'won' : 'lost', l.win.isUser ? `${l.player.name}を、引き当てた` : `${l.player.name}は、${l.win.name}へ`, { team: l.win, player: l.player }); if (!ok()) return false; } }
    if (o.own && !o.sea && !o.fast && !hurry && !o.lots.some(l => l.me)) { met = await desk('ok', o.own.tx, o.entries.find(e => e.team.isUser)); if (!ok()) return false; }
    for (const c of o.cuts) { if (met && c.kind === 'mine') continue; await cut(c); if (!ok()) return false; } return true;
  }
  // 簡易表示の抽選：封筒を1つ選ぶ（当たりは、選ぶ前に決まっている）
  const draw2 = n => new Promise(ok => { const e = document.createElement('div'); e.className = 'cs-lot2'; e.innerHTML = `<p>封筒を1つ選んでください</p><div>${Array.from({ length: n }, (_, i) => `<button type="button" aria-label="${i + 1}つ目の封筒"><i></i>${i + 1}</button>`).join('')}</div>`; e.addEventListener('click', x => { x.stopPropagation(); const b = x.target.closest('button'); if (!b || e.dataset.d) return; e.dataset.d = 1; b.classList.add('on'); setTimeout(() => { e.remove(); sh.ctl.style.visibility = ''; ok(); }, 650); }); sh.ctl.style.visibility = 'hidden'; /* 封筒を選ぶ間は、下のボタンを隠す */ sh.root.appendChild(e); });
  function lot(l, sound) {
    return new Promise(next => {
      const n = l.teams.length, w = l.teams.indexOf(l.win), end = () => { sound(l.me && l.win.isUser ? 'good' : l.me ? 'bad' : 'page'); next(); };
      if (!sh.canLot()) { sh.versus({ player: l.player, teams: l.teams }); sh.buttons([['次へ進む', () => sh.onTap && sh.onTap()]]); sh.onTap = advance; /* 押すと、すぐ次へ進む */ if (plainLot() && !lot.told) { lot.told = 1; say('抽選は、封筒を選ぶ簡易表示にしています'); } (l.me ? draw2(n) : beat(1100)).then(() => { sh.telopWin(l.win, l.player); return beat(1500); }).then(() => { sh.telopOff(true); end(); }); return; }
      let done = false; const go = q => { if (done) return; done = true; setTimeout(() => sound('stamp'), 900); sh.openEnv({ winner: l.win, player: l.player, ...q }, end); };
      // 封筒を選ぶ前に当たりは決まっている。選んだ封筒に合わせて、だれがどれを持つかを並べる
      const pick = i => { const others = l.teams.filter(t => !t.isUser && t !== l.win), seat = Array(n).fill(null); seat[i] = l.teams.find(t => t.isUser); let win = i; if (!l.win.isUser) { win = (i + 1 + Math.floor(Math.random() * (n - 1))) % n; seat[win] = l.win; } for (let k = 0; k < n; k++) if (!seat[k]) seat[k] = others.pop(); go({ assigned: seat, selected: i, win }); };
      sh.lottery({ teams: l.teams, player: l.player, round: 1, user: !!l.me, names: l.me ? null : l.teams, onPick: pick, onSkip: () => { if (done) return; done = true; sh.quick({ winner: l.win, player: l.player }, end); } }); sh.quicken(); watch(); if (!l.me) sh.at(1000, () => go({ assigned: l.teams, selected: w, win: w }));
    });
  }

  // ---------- 2巡目から ----------
  // o：{ round, list:[{team, player, mine, no, cut}], fast, sound }
  async function picks(o) {
    const id = ++live, brief = o.round > 2; skip = !!o.fast || hurry || brief; if (brief && !picks.told) { picks.told = 1; say('3巡目からは、自分の球団と、追っていた選手だけを映します'); }
    for (const g of o.list) {
      const r = sh.rate = o.fast || hurry ? FAST : RATE; if (skip && !g.mine && !g.cut) continue; const hot = g.own && !o.fast && !hurry, q = { team: g.team, round: o.round, mode: '選択希望選手', order: g.no, total: 12 };
      if (hot) eye(1); sh.clock(q); await beat((hot ? CLOCK * 1.7 : CLOCK) / r); if (id !== live) return false;
      sh.pick({ ...q, player: g.player, mine: g.mine }); o.sound(g.mine ? 'stamp' : 'page'); await beat((hot ? 1250 : g.mine ? MINE : NAME) / r); if (id !== live) return false;
      if (hot) { const on = await desk('ok', g.own); eye(0); if (id !== live) return false; if (on) { skip = brief; continue; } }
      if (g.cut) { await cut(g.cut); if (id !== live) return false; } if (g.mine && !o.fast && !hurry) skip = brief;
    }
    return true;
  }
  const close = () => { live++; eye(0); document.querySelectorAll('.cs-desk').forEach(e => e.remove()); if (cur) { const f = cur; cur = null; f(); } if (sh) { sh.close(true); sh.telopOff(true); sh.speak(''); sh.root.hidden = true; if (sh.meBox) sh.meBox.hidden = true; } /* 消える途中の絵が、次の画面に重ならないように、その場で消す */ document.querySelectorAll('.cut').forEach(e => e.remove()); };

  // ---------- カットイン ----------
  const over = (e, ms, sound) => new Promise(ok => { (sh && sh.open ? sh.root : document.body).appendChild(e); if (sound) sound(); let end = false; const f = () => { if (end) return; end = true; clearTimeout(t); e.classList.add('out'); setTimeout(() => { e.remove(); ok(); }, 160); }, t = setTimeout(f, ms); e.addEventListener('click', x => { x.stopPropagation(); f(); }); });
  // 追っていた選手が指名された：写真と文字を分けた1枚の札。{ kind, color, photo, flip, kick, name, sub, ms, sound }
  function cut(o) { const e = document.createElement('div'); e.className = `cut k-${o.kind} s-${o.shot}`; e.style.setProperty('--c', o.color); e.style.setProperty('--n', Math.max(5, [...o.name].length)); e.setAttribute('role', 'status'); e.innerHTML = `<div class="band"><i class="${o.flip ? 'flip' : ''}" style="background-image:url('${o.photo}')"></i><div class="tx"><small>${esc(o.kick)}</small><b>${esc(o.name)}</b><span>${esc(o.sub)}</span></div>${o.no ? `<div class="nos" aria-label="背番号${o.no[0]}から${o.no[1]}へ"><s>${o.no[0]}</s><b>${o.no[1]}</b></div>` : ''}${o.face ? `<em>${o.face}</em>` : ''}</div>`; if (o.no) e.classList.add('k-up'); return over(e, o.ms, o.sound); }
  // その月に起こっていること：画面いっぱいの写真と大きな見出し。{ img, at, m, t, e, s, ms, sound }
  // 写真は、読み終わってから出す（1.2秒待っても来なければ、文字だけで出す）
  async function month(o) { const pre = new Image(); pre.src = o.img; await Promise.race([pre.decode().catch(() => {}), new Promise(r => setTimeout(r, 1200))]); if (o.live && !o.live()) return; const e = document.createElement('div'); e.className = `mon${pre.naturalWidth ? '' : ' np'}`; if (pre.naturalWidth) e.style.setProperty('--im', `url('${pre.src}')`); e.setAttribute('role', 'status'); e.innerHTML = `<i style="background-image:url('${o.img}');background-position:${o.at || '50% 50%'}"></i><div class="tx"><small>${esc(o.m)}</small><b style="font-size:min(60px,${Math.min(12, 90 / [...o.t].length).toFixed(1)}vw)">${esc(o.t)}</b>${o.e ? `<em>${esc(o.e)}</em>` : ''}<span>${esc(o.s)}</span>${o.n ? `<u>${esc(o.n)}</u>` : ''}</div>`; return over(e, o.ms, o.sound); }

  root.CareerShow = { set desk(f) { desk0 = f; }, load, lap, picks, close, cut, month, get ready() { return !!sh; } };
})(window);
