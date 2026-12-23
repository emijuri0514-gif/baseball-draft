// ドラフト候補ガチャのドラフト会議を、AIドラフト本編と同じ放送風の会場（js/draft-show.js・draft-hall.js・draft-lot.js・draft-crew.js）で見せる。
// ・本編のファイルは変えず、ここで候補ガチャに要る絵（控室の場面・育成の席・状況の帯・予想のボタン・紙吹雪）だけを足す
// ・「だれが、だれを」と見せる順番は js/scout-app.js の playDraft が決める。ここは絵を出すだけ
(function (root) {
  'use strict';
  const VER = '20261223e'; // index.html の DRAFT_SHOW_VER と同じ値にする（読み込んだファイルを、本編とこのページで使い回すため）
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const el = (cls, html) => { const e = document.createElement('div'); e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const add = (tag, o) => new Promise((ok, ng) => { const e = document.createElement(tag); Object.assign(e, o); e.onload = ok; e.onerror = () => { e.remove(); ng(new Error('draft-show')); }; document.head.appendChild(e); });

  let loading = null;
  // game：draft-show.js に渡す、選手の表示のしかた（pos・belong・kind・stats）
  function load(game) {
    if (!loading) {
      loading = Promise.all([add('link', { rel: 'stylesheet', href: `css/draft-show.css?v=${VER}` }), ...['draft-hall', 'draft-show', 'draft-crew-next', 'draft-lot'].map(f => add('script', { async: false, src: `js/${f}.js?v=${VER}` }))])
        .then(() => { if (!window.THREE && root.DraftLot.supported()) add('script', { src: 'js/vendor/three-r128.min.js' }).catch(() => {}); return new (make())(game); });
      loading.catch(() => { loading = null; });
    }
    return loading;
  }

  const make = () => class ScoutShow extends root.DraftShow {
    constructor(game) {
      super({ short: n => n, mark: () => '', canSkip: () => false, ...game });
      this.stat = el('sh-stat', ''); this.stat.setAttribute('aria-live', 'polite'); this.panel = el('sh-panel', ''); this.root.classList.add('sh'); this.root.append(this.stat, this.panel);
    }
    size() { super.size(); this.root.style.setProperty('--mb', this.m.y + this.m.h + 'px'); }
    close(now) { super.close(now); if (now) { this.status(''); this.lower(''); this.focus(null); this.rain(null); this.roomOff(true); } }
    // 名前に空白があれば、そこで姓と名に分ける
    name(p) { const q = p.name.split(/[ 　]+/); if (q.length < 2) return super.name(p); const s = this.fitU(q.join('　'), 296, 58, 18, .02); return `<div class="ds-name" style="font-size:${s}px">${q.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="ds-sub"><span>${esc(this.g.pos(p))}</span><span>${esc(this.g.belong(p))}</span></div>`; }
    disp(p) { return p.sn || p.name; }

    // モニターの下の1行と、その下の空き（予想のボタン・調査書の球団・控室の小窓）、いちばん下の操作
    status(html) { this.stat.innerHTML = html ? `<span>${html}</span>` : ''; }
    lower(html) { this.panel.innerHTML = html || ''; }
    ctlHtml(html) { if (this.ctl.innerHTML !== html) this.ctl.innerHTML = html; }
    // 心音に合わせて、まわりが球団の色に暗くなる
    focus(c) { this.root.style.setProperty('--tc', c || 'transparent'); this.root.classList.toggle('sh-focus', !!c); }
    rain(c) { const o = this.root.querySelector('.confetti'); if (o) o.remove(); if (c) { const e = el('confetti', Array.from({ length: 34 }, (_, n) => `<i style="left:${(n * 29) % 100}%;background:${['#f3f1ea', '#b3281d', c][n % 3]};animation-delay:${(n % 9) * 0.13}s"></i>`).join('')); e.setAttribute('aria-hidden', 'true'); this.root.appendChild(e); } }

    // 控室の場面。会場のモニターには映さず、画面いっぱいに切り替える。html があれば、文字はそのまま出す
    room(o) { this.roomOff(true); const e = this.rm = el(`dr-scene ${o.cls || ''}`, o.html || `<p><small>${o.small || ''}</small><b>${o.big}</b>${o.foot ? `<span>${o.foot}</span>` : ''}</p>`); e.style.backgroundImage = `url('${o.img}')`; this.root.insertBefore(e, this.stat); return e; }
    roomOff(now) { const e = this.rm; if (!e) return; this.rm = null; if (now) e.remove(); else { e.classList.add('out'); setTimeout(() => e.remove(), 220); } }
    // 1球団の指名。label があれば「第◯巡」の代わりに出す
    call(t, round, inner, label) { const p = this.card(t, round, inner); if (label) p.querySelector('.ds-club em').textContent = label; return this.page(p); }
    // ほかの選手の抽選を1枚に。戻り値を呼ぶと、当てた球団だけが残る
    lots(rows) { const p = el('ds-all sh-lots', `<div class="ds-cap">${this.capHtml}<em>競合 ${rows.length}件</em></div><ul>${rows.map(r => `<li><b>${esc(this.disp(r.p))}</b><span>${r.teams.map(t => `<i data-w="${t === r.win ? 1 : 0}" style="background:${this.colorOf(t)}">${esc(t.name)}</i>`).join('')}</span></li>`).join('')}</ul>`); this.page(p); return () => p.classList.add('done'); }
    colorOf(t) { const s = document.createElement('div'); s.innerHTML = this.slabs([t], 20); return s.querySelector('.ds-slab').style.background; }
    // 育成：12球団の席。指名を終えた球団から暗くなる
    seats(teams, cap) { const p = el('ds-vs sh-seats', `<div class="ds-cap">${cap}<em></em></div>${this.slabs(teams, 20)}`); [...p.querySelectorAll('.ds-slab')].forEach((d, i) => { d.dataset.t = teams[i].baseName; }); return this.page(p); }

    // 作った選手の抽選：代表が並んで封筒を開け、当てた球団がガッツポーズ。画面を押しても飛ばない（飛ばすのは右下のボタンだけ）。終わったら next
    mine(o, next) { this.draw({ ...o, lead: 1600, speed: 1 }, next); } // {teams, win（番号）, hope（行きたい球団の番号。なければ -1）, player, sound}
    // ほかの選手の抽選：同じ場面を、少し速く。終わると自動で次へ進む。「残りはまとめて見る」を押すと next('all')
    other(o, next) { this.draw({ ...o, hope: -1, lead: 1000, speed: 1.25, auto: 1150 }, next); }
    draw(o, next) {
      let over = false, all = false; const w = o.teams[o.win], n = o.teams.length, fade = () => this.labs.forEach(l => { l.style.opacity = 0; }), done = () => { this.ctl.classList.remove('slim'); this.stop(); this.onTap = null; this.telopOff(true); this.leaveLot(); this.shownLot = false; next(all ? 'all' : ''); };
      this.lottery({ teams: o.teams, player: o.player, round: 1, user: false, names: o.teams, onSkip: () => {} }); this.onTap = null; if (!o.rest) this.ctl.classList.add('slim');
      if (n > 3 && !this.wide) { this.lot.o.bottom = 100; this.lot.resize(); this.lot.rects().forEach((q, i) => { this.labs[i].style.left = q.x + q.w / 2 + 'px'; this.labs[i].style.top = q.y + q.h + 4 + 'px'; }); } // 封筒の札が、下のボタンに隠れないように
      if (o.hope >= 0) { this.tags[o.hope].classList.add('hope'); this.tags[o.hope].insertAdjacentHTML('beforeend', '<u>希望</u>'); this.tagW = []; }
      const result = () => { if (over) return; over = true; this.stop(); fade(); this.lot.finish(); this.telopWin(w, o.player); if (o.hope >= 0) this.l3.querySelector('.win').insertAdjacentHTML('beforeend', `<i>${o.hope === o.win ? '希望どおり' : '希望とは別の球団'}</i>`); this.speak(`交渉権確定 ${w.name} ${o.player.name}`); o.sound('win'); this.ctl.classList.remove('slim'); this.buttons([['次へ進む', done, true]]); if (o.auto) { this.onTap = done; this.at(o.auto, done); } };
      const start = () => { this.at(260, fade); const T = this.lot.play({ first: o.win, win: o.win, lost: false, speed: o.speed, crew: o.win }); this.at(this.lot.press / o.speed, () => o.sound('stamp')); this.at(T - 160, result); };
      this.buttons([['結果だけ見る', result], ...(o.rest ? [['残りはまとめて見る', () => { all = true; over = true; done(); }]] : [])]); o.sound('drum'); this.at(o.lead, start);
    }
  };

  root.ScoutShow = { load };
})(window);
