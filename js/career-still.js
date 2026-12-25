// スカウト20年記の人物の場面（簡易表示）：あらかじめ撮った部屋・体・頭の写真を重ねて、立体（js/career-cast.js）と同じ呼び方で動かす
// ・会議室・根回し・自宅・学校・会場の席。立体を出せない端末・重い端末・立体を切ったときと、立体の用意ができる前に使う
// ・写真の置き場所は js/career-still-map.js。写真は、このゲームの立体の人物を撮ったもの（実在の人の写真ではない）
(function (root) {
  'use strict';
  const M = root.CareerStillMap, DIR = 'images/career/still/', VER = '1', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), io = t => t * t * (3 - 2 * t), reduce = !!(root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  // ---------- 写真 ----------
  const pics = new Map(); function pic(n) { let q = pics.get(n); if (q) return q; q = { i: new Image(), ok: false, bad: false }; q.p = new Promise(r => { q.i.onload = () => { (q.i.decode ? q.i.decode() : Promise.resolve()).catch(() => {}).then(() => { q.ok = true; r(q); }); }; q.i.onerror = () => { q.bad = true; pics.delete(n); r(q); }; }); q.i.src = `${DIR}${n}.webp?v=${VER}`; pics.set(n, q); return q; }

  // ---------- 1人 ----------
  // 姿勢と気持ちから、体と頭の写真を選ぶ
  const BODY = { lap: 'lap', bow: 'lap', point: 'rest', read: 'rest' };
  class Man {
    constructor(R, id, body, head, o = {}) { this.R = R; this.id = id; this.B = body; this.H = head; this.o = o; this.lv = 0; this.b = this.h = null; this.b0 = this.h0 = null; this.k = 1; this.talk = 0; this.nodT = this.shT = 9; this.nodN = 0; this.t = (o.vi || 0) * 1.7; this.act('rest', 0); this.k = 1; }
    has(L, ...n) { return n.find(x => L[x]) || Object.keys(L)[0]; }
    act(pose, lv = 0) {
      const p = BODY[pose] || pose, y = this.o.tone, up = pose === 'lean' || pose === 'open'; this.lv = lv; const b = p === 'rest' && y !== undefined ? this.has(this.B, `rest${y}`) : p === 'lap' && !this.B.lap ? this.has(this.B, 'slump', 'rest') : this.has(this.B, p, up ? 'open' : p, 'rest', `rest${y || 0}`);
      const h = p === 'lap' || p === 'slump' ? this.has(this.H, 'dn', 'sl', 'r0') : p === 'fold' ? this.has(this.H, lv < 0 ? 'fm' : 'f0', 'fm', 'r0') : up ? this.has(this.H, b === 'rest' ? 'r1' : 'l2', 'r1') : p === 'think' ? this.has(this.H, 'th', 'r0') : p === 'pump' ? this.has(this.H, 'pu', 'r1') : p === 'clap' ? this.has(this.H, 'cl', 'r1') : lv > 0 ? 'r1' : this.has(this.H, 'r0');
      if (b === this.b && h === this.h) return this; this.b0 = this.b; this.h0 = this.h; this.b = b; this.h = h; this.k = this.b0 ? 0 : 1; return this;
    }
    look() { return this; } say(s) { this.talk = Math.max(this.talk, s); return this; } nod(n = 2, k = 1) { this.nodT = 0; this.nodN = n; this.nodK = k; return this; } shake() { this.shT = 0; return this; } jump() { this.k = 1; return this; } face() { return { x: 0, y: 1.1, z: 0 }; }
    get busy() { return this.k < 1 || this.talk > 0 || this.nodT < .42 * this.nodN || this.shT < 1.1; }
    step(dt) { this.t += dt; this.k = Math.min(1, this.k + dt / .2); this.nodT += dt; this.shT += dt; this.talk = Math.max(0, this.talk - dt); }
    // 頭の真ん中（写真の座標）
    get at() { const r = this.H[this.h] || [0, 0, 0, 0, 700, 400, 80, 100]; return [this.fx(r[4] + r[6] / 2), r[5] + r[7] * .45]; }
    fx(x) { return (this.o.flip ? 2 * this.o.cx - x : x) + (this.o.dx || 0); }
    draw(g) {
      const o = this.o, bi = pic(this.R.sheet(this.id)), hi = pic(o.head), put = (q, r, a, dx = 0, dy = 0) => { if (!r || !q.ok || a <= 0) return; g.globalAlpha = a; g.save(); if (o.flip) { g.translate(2 * o.cx + (o.dx || 0), 0); g.scale(-1, 1); } else g.translate(o.dx || 0, 0); g.drawImage(q.i, r[0], r[1], r[2], r[3], r[4] + dx, r[5] + dy, r[6], r[7]); g.restore(); };
      const br = reduce ? 0 : Math.sin(this.t * 1.5) * .7, nd = this.nodT < .42 * this.nodN ? Math.pow(Math.sin(this.nodT / .42 * Math.PI), 2) * 7 * this.nodK : 0, sh = this.shT < 1.1 ? Math.sin(this.shT / 1.1 * Math.PI * 4) * 5 * Math.sin(this.shT / 1.1 * Math.PI) : 0, on = this.talk > 0 && Math.sin(this.t * 17) + Math.sin(this.t * 9.1 + 1) * .7 > .1, h = on && this.h === 'r0' && this.H.rt ? 'rt' : this.h, tb = on && h !== 'rt' ? 1.6 : 0;
      put(bi, this.B[this.b0], this.k < 1 ? 1 - this.k * .4 : 0); put(bi, this.B[this.b], this.k); put(hi, this.H[this.h0], this.k < 1 ? 1 - this.k : 0, sh, br); put(hi, this.H[h], this.k, sh, br + nd + tb); g.globalAlpha = 1;
    }
  }

  // ---------- 部屋 ----------
  const S = M ? M.sheets : {}, FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic Medium","YuGothic","Meiryo",sans-serif';
  const LIST = { meet: () => ['boss', 'mgr', 'data', 'old', 'roman'], nego: o => o.who || ['old', 'data', 'roman'], desk: o => ['mgr', 'boss', o.third || 'old'], home: o => ['player', ...(o.with || [])], school: o => ['player', ...(o.with || [])] };
  class Room {
    constructor(kind, o) {
      this.kind = kind; this.o = o; this.people = {}; this.bd = o.board || null; this.warm = this.warmTo = o.mood === undefined ? .6 : o.mood; this.cam = { wide: { p: [0, 1.2, .7] } }; this.plate = `plate-${kind}`; this.map = {}; this.order = []; const v = o.v || {}, one = (o.with || []).length === 1;
      LIST[kind](o).forEach((id, i) => {
        let set = kind, who = id, k = v[id] || 0, x = { vi: i }; if (kind === 'home' || kind === 'school') { set = 'talk'; if (id === 'player') { const f = (o.id || 0) % (M.N * 2), c = o.cat === 'hs' ? 'h' : 'a'; who = `y${c}`; x.tone = M.tone[f % M.N] || 0; x.head = `y/${f % M.N}${c}`; x.flip = f >= M.N; x.cx = M.mid; } else { if (id === 'coach' && o.alt && o.alt.coach) who = 'firm'; k = (o.id || 0) % 4; } }
        const bk = `${set}-${who}`, hk = x.head || `${set}-${who}${k}`; x.head = hk; const H = id === 'player' ? S[`y/${(o.id || 0) % M.N}${o.cat === 'hs' ? 'h' : 'a'}`] : S[hk]; if (!S[bk] || !H) return; this.map[id] = bk; this.people[id] = new Man(this, id, S[bk], H, x);
      }); this.order = Object.keys(this.people); if (one && this.people.player) this.pan = M.side; if (kind === 'home' || kind === 'school') this.order.reverse();
    }
    get names() { return [this.plate, ...Object.values(this.map), ...Object.values(this.people).map(p => p.o.head)]; }
    sheet(id) { return this.map[id]; } board(L) { this.bd = L; } mood(v, now) { this.warmTo = v; if (now) this.warm = v; }
    get busy() { return Math.abs(this.warm - this.warmTo) > .01 || Object.values(this.people).some(p => p.busy); }
    step(dt) { this.warm += (this.warmTo - this.warm) * (1 - Math.exp(-dt * 2)); for (const k in this.people) this.people[k].step(dt); }
    draw(g) {
      const q = pic(this.plate); if (q.ok) g.drawImage(q.i, 0, 0, M.W, M.H); const b = M.board; if (this.kind === 'meet' && this.bd && b) { g.textBaseline = 'middle'; g.textAlign = 'left'; const w = b[2] - b[0], h = b[3] - b[1], z = w / 1024; this.bd.slice(0, 6).forEach((r, i) => { const x = b[0] + (i < 3 ? 56 : 548) * z, y = b[1] + h * (.21 + (i % 3) * .293); g.globalAlpha = .88; g.fillStyle = r.me ? '#a8271c' : '#262a32'; g.font = `800 ${62 * z}px ${FONT}`; g.fillText(r.r, x, y, 150 * z); g.font = `800 ${(r.me ? 92 : 84) * z}px ${FONT}`; g.fillText(r.n, x + 164 * z, y, 270 * z); if (r.me) g.fillRect(x + 164 * z, y + 54 * z, Math.min(270 * z, g.measureText(r.n).width), 6 * z); }); g.globalAlpha = 1; }
      const k = M.card; if (this.kind === 'desk' && k && this.o.name) { /* 机の名札 */ g.fillStyle = this.o.color || '#1c2230'; g.fillRect(k[0], k[1], 15, k[3] - k[1]); g.fillStyle = '#23262c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 58px ${FONT}`; g.fillText(this.o.name, (k[0] + 15 + k[2]) / 2, (k[1] + k[3]) / 2 + 2, k[2] - k[0] - 60); }
      this.order.forEach(id => this.people[id].draw(g)); const c = 1 - this.warm; if ((this.kind === 'home' || this.kind === 'school') && c > .04) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = Math.min(.92, c); g.fillStyle = '#93a3bf'; g.fillRect(0, 0, M.W, M.H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    }
  }

  // ---------- 映す道具 ----------
  let cv = null, g = null, el = null, room = null, raf = 0, last = 0, W = 0, H = 0, D = 1, fade = 1, hold = 0; const cam = { x: 700, y: 500, z: 1, from: null, to: null, k: 1, dur: .7, age: 0, push: .035 };
  const size = () => { const w = Math.max(160, el.clientWidth), h = Math.max(120, el.clientHeight), d = Math.min((root.devicePixelRatio || 1) * (el.getBoundingClientRect().width / w || 1), 2); if (w === W && h === H && d === D && cv.width) return; W = w; H = h; D = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d); };
  // 枠いっぱいに映すときの倍率と、はみ出さない位置。low：下に字幕がある場面で、絵を上へずらしてよい幅（字幕の裏は、絵がなくてよい）
  let low = 0;
  const base = () => Math.max(W / M.W, H / M.H), fit = c => { const s = base() * c.z, hw = W / 2 / s, hh = H / 2 / s; return { z: c.z, x: clamp(c.x, hw, M.W - hw), y: clamp(c.y, hh, M.H - hh + low) }; };
  const aim = (s, o) => { if (s === 'wide' || !room.people[s]) { const f = M.view[room.kind] || M.view.home, z = room.pan ? Math.max(f[1], 1.18) : f[1], top = Math.min(...Object.values(room.people).map(p => (p.H.r0 || p.H[p.h] || [0, 0, 0, 0, 0, 300])[5])) - 26; /* 横に長い枠でも、頭の上と会議の白板を切らない */ const hh = H / 2 / (base() * z); return { x: M.W / 2 + (room.pan || 0), y: Math.min(room.kind === 'meet' ? Math.max(Math.min(f[0], 34 + hh), 710 - hh) : f[0], top + hh), z }; } const p = room.people[s], [x, y] = p.at, z = o.d && o.d < 1.25 ? 2.1 : 1.95, hd = p.H[p.h] || p.H.r0; return { x, y: Math.min(y + 96, (hd ? hd[5] : y - 60) - 16 + H / 2 / (base() * z)), z }; };
  const now = () => { const k = cam.from ? io(cam.k) : 1, a = cam.from || cam.to, b = cam.to, p = 1 + cam.push * (1 - Math.exp(-cam.age * .55)); return fit({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: (a.z + (b.z - a.z) * k) * p }); };
  const Still = {
    has: kind => !!(M && LIST[kind] && S && M.W), get room() { return room; }, get el() { return el; }, get canvas() { return cv; }, still: reduce, bad: null, SH: {},
    // 先に読んでおく。kind と中身は open と同じ
    warm(kind, o) { if (!Still.has(kind)) return; try { new Room(kind, o || {}).names.forEach(pic); } catch (e) { /* 読めなくても続ける */ } },
    fetch(L) { if (M) L.filter(n => n.startsWith('plate-') || S[n]).forEach(pic); },
    open(kind, o, box) { if (!cv) { cv = document.createElement('canvas'); cv.className = 'c3v'; cv.setAttribute('aria-hidden', 'true'); g = cv.getContext('2d'); } room = new Room(kind, o); W = H = 0; low = kind === 'desk' && box.querySelector('p') ? 118 : 0; Still.into(box); Still.shot('wide', { cut: 1 }); const L = room.names.map(pic), r = room; fade = L.every(q => q.ok) ? 1 : 0; box.style.background = `#6f695d url(${(M.lq || {})[kind] || ''}) 50% 50% / cover no-repeat`; const all = () => Promise.all(r.names.map(n => pic(n).p)); all().then(Q => (Q.some(q => q.bad) ? new Promise(z => setTimeout(z, 700)).then(all) : Q)).then(Q => { /* 届かない写真は、1度だけ取り直す */ if (room !== r) return; if (Q.some(q => q.bad)) { if (Still.bad) Still.bad(); return; } r.on = true; Still.paint(); Still.run(); }); if (fade) r.on = true; Still.paint(); Still.run(); return room; },
    into(box) { el = box; if (box && cv) { box.insertBefore(cv, box.firstChild); size(); Still.paint(); } },
    shot(s, o = {}) { const t = aim(s, o), c = cam.to ? now() : null; cam.from = o.cut || !c ? null : c; cam.to = t; cam.k = 0; cam.dur = (o.ms || 700) / 1000; cam.push = o.push === undefined ? .035 : o.push; cam.age = 0; return Still; },
    step(dt) { if (!room) return; room.step(dt); cam.age += dt; if (cam.from) { cam.k = Math.min(1, cam.k + dt / cam.dur); if (cam.k >= 1) cam.from = null; } if (room.on && fade < 1) fade = Math.min(1, fade + dt / .25); },
    paint() { if (!room || !el || !g || !cam.to) return; size(); const c = now(), s = base() * c.z * D; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); if (!room.on) return; g.setTransform(s, 0, 0, s, cv.width / 2 - c.x * s, cv.height / 2 - c.y * s); g.imageSmoothingQuality = 'high'; room.draw(g); cv.style.opacity = fade < 1 ? fade.toFixed(2) : ''; },
    // 動いている間は毎コマ、落ち着いたら1秒に12回だけ描く
    run() { if (raf) return; last = performance.now(); hold = 0; const f = t => { raf = 0; if (!room || !el || !el.isConnected || el.offsetParent === null || document.hidden) return; raf = requestAnimationFrame(f); const dt = Math.min(.1, (t - last) / 1000); last = t; Still.step(dt); hold += dt; if (room.busy || cam.from || cam.age < 3 || fade < 1 || (!reduce && hold > .083)) { hold = 0; Still.paint(); } }; raf = requestAnimationFrame(f); },
    pause(v) { if (v) { cancelAnimationFrame(raf); raf = 0; } else Still.run(); }, settle(sec = 1.2) { for (let i = 0; i < 12; i++) Still.step(sec / 12); Still.paint(); }, sync() { size(); },
    // 人の頭の下（枠の中の画素）
    spot(id) { const p = room && room.people[id]; if (!p) return null; const c = now(), s = base() * c.z, [x, y] = p.at; return [(x - c.x) * s + W / 2, (y - c.y) * s + H / 2, true]; },
    close() { cancelAnimationFrame(raf); raf = 0; room = null; if (cv && cv.parentNode) cv.remove(); if (el) el.style.background = ''; el = null; }, free() { Still.close(); }, pic, get pics() { return pics; }
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden && room) Still.run(); });
  root.CareerStill = Still;
})(window);
