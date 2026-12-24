// スカウト20年記：一覧や調査書に出す、丸い小さな顔
// ・同じ人は、候補・調査書・入団・教え子の一覧で同じ顔。高校生のころとプロになってからで、髪・ひげ・被り物は変わる
// ・まだ試合を見ていない選手は、灰色の影のまま
// ・立体（js/career-portrait.js）で描く。立体を出せない端末・描くのが遅い端末では、平らな絵（js/career-looks.js の flat）にする
(function (root) {
  'use strict';
  const L = root.CareerLooks, D = root.CareerData, GL = root.CareerGL, esc = s => String(s).replace(/"/g, '&quot;'), col = t => (D.TEAMS.find(x => x.name === t) || { color: '#5b6472' }).color;
  // 顔の番号：周回ごとの番号と、選手の番号。周回が違えば、別の顔になる
  const run = S => S.run || (S.run = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)), num = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 90001; }, faceNo = (S, id) => num(run(S)) * 4096 + (id & 4095);
  const color = c => root.CareerShot.colorOf(c), grp = c => (c.cat === 'hs' ? 'hs' : 'am');
  // 同じ一覧に並ぶ人どうしで、似た写り方が続かないように、写り方の番号（sd）を選ぶ
  const plan = (list, o) => { const M = new Map(), S0 = []; list.forEach(p => { const f = p.f, w = o(p); let best = 0, bs = 99, bg = null; for (let sd = 0; sd < 10; sd++) { const g = L.sig(L.make(f, { ...w, sd })), s = S0.reduce((m, q) => { const v = L.near(g, q); return v > m ? v : m; }, 0); if (s < bs) { bs = s; best = sd; bg = g; } if (s <= 9) break; } S0.push(bg); M.set(p.id, best); }); return M; };
  let P = { k: '', c: null, a: null }; const seeds = S => { const k = `${run(S)}|${S.year}|${S.C.length}|${S.al.length}`; if (P.k !== k) P = { k, c: plan(S.C.map(c => ({ id: c.id, f: faceNo(S, c.id0 || c.id), c })), p => ({ g: grp(p.c), m: p.c.m, pos: p.c.pos, color: color(p.c) })), a: plan(S.al.map(a => ({ id: a.id, f: faceNo(S, a.id0 || a.id), c: a })), p => ({ g: 'pro', m: p.c.m, pos: p.c.pos, color: col(p.c.tm || S.team) })) }; return P; };
  const tag = (k, cls) => `<canvas class="mug${cls ? ` ${cls}` : ''}" data-mg="${esc(k)}" aria-hidden="true"></canvas>`, key = (f, g, c, m, pos, sd) => [f, g, m, pos, c, sd].join('|');
  const none = cls => tag('', cls), clip = (n, back, cls) => `<i class="mug clip${back ? ' rev' : ''}${cls ? ` ${cls}` : ''}" style="--n:${n}" aria-hidden="true"></i>`, cand = (S, c, cls) => tag(key(faceNo(S, c.id0 || c.id), grp(c), color(c), c.m, c.pos, seeds(S).c.get(c.id) || 0), cls), alum = (S, a, cls) => tag(key(faceNo(S, a.id0 || a.id), 'pro', col(a.tm || S.team), a.m, a.pos, seeds(S).a.get(a.id) || 0), cls), aid = (S, p, cls) => tag(key(faceNo(S, 3500 + (S.year * 3 + p.i) % 500), 'en', col(S.team), p.m, p.pos, p.i * 3), cls);

  // ---------- 描く ----------
  const made = new Map(), MAX = 170; let Q = [], on = 0, cost = [], flat = false, wait = null;
  const spec = k => { const [f, g, m, pos, color, sd] = k.split('|'); return L.make(+f, { g, m, pos, color, sd: +sd }); }, size = e => (e.classList.contains('lg') ? 216 : 138);
  const shown = (e, c) => { if (e.isConnected) e.getContext('2d').drawImage(c, 0, 0, e.width, e.height); };
  function shoot(k, s) { const id = `${k}|${s}|${flat ? 'f' : 's'}`, c0 = made.get(id); if (c0) { made.delete(id); made.set(id, c0); return c0; } const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = s; if (flat) L.flat(x, s, spec(k)); else { const t = performance.now(); root.CareerPortrait.mug(x, s, spec(k)); x.getImageData(0, 0, 1, 1); cost.push(performance.now() - t); } made.set(id, c); if (made.size > MAX) made.delete(made.keys().next().value); return c; }
  // 描くのが遅い端末は、平らな絵に替える（1週間）。最初の数人は、準備の時間が入るので数えない
  const heavy = () => cost.length >= 9 && cost.slice(3).sort((a, b) => a - b)[Math.floor((cost.length - 3) / 2)] > 75;
  function plain() { flat = true; Q = []; made.clear(); document.querySelectorAll('canvas.mug[data-d]').forEach(e => { e.removeAttribute('data-d'); }); scan(); }
  function step() {
    on = 0; if (GL.busy) { on = setTimeout(step, 220); return; } const t = performance.now(); Q = Q.filter(e => e.isConnected); Q.sort((a, b) => far(a) - far(b)); while (Q.length) { const e = Q.shift(); try { shown(e, shoot(e.dataset.mg, size(e))); } catch (err) { console.warn('mug:', err); return plain(); } if (!flat && heavy() && GL.slowFace()) return plain(); if (performance.now() - t > 11) break; } if (Q.length) on = requestAnimationFrame(step);
  }
  const far = e => { const r = e.getBoundingClientRect(); return r.bottom < 0 ? 1e5 - r.bottom : r.top > innerHeight ? r.top : 0; };
  const kick = () => { if (!on && Q.length) on = requestAnimationFrame(step); };
  function scan() {
    const N = [...document.querySelectorAll('canvas.mug:not([data-d])')]; if (!N.length) return; const want = N.filter(e => { const s = size(e); e.dataset.d = 1; e.width = e.height = s; const k = e.dataset.mg, c = k && (made.get(`${k}|${s}|${flat ? 'f' : 's'}`)); if (c) { shown(e, c); return false; } L.shade(e.getContext('2d'), s); return !!k; }); if (!want.length) return; if (!flat && GL.face() !== 'ok') { flat = true; } Q.push(...want); if (flat || (root.CareerPortrait && root.CareerPortrait.on)) return kick(); if (!wait) wait = GL.faces().then(() => { wait = null; kick(); }, () => { wait = null; plain(); });
  }
  let due = 0; const look = () => { if (!due) due = requestAnimationFrame(() => { due = 0; scan(); }); }; if (typeof MutationObserver !== 'undefined') new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true }); look();
  root.CareerMugs = { face: (f, g, o, cls) => tag(key(f, g, o.color, o.m, o.pos, o.sd || 0), cls), cand, alum, aid, none, clip, faceNo, plan, col, get flat() { return flat; }, get cost() { return cost; }, get left() { return Q.length; } };
})(window);
