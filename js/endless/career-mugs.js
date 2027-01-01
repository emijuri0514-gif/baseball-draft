// スカウト20年記：一覧・調査書・入団発表・年表に出す顔写真
// ・同じ人は、候補・調査書・交渉の席・入団・教え子の一覧・教え子カードで同じ顔（番号は faceNo）。高校生・大学と社会人・プロで、髪と被り物は変わる
// ・写真（images/career/p）は、このゲームの立体の人物を前もって撮ったもの。実在の人の写真ではない。帽子と襟の色だけ、球団の色を重ねる
// ・まだ試合を見ていない選手は、新聞の切り抜き（clip）のまま
(function (root) {
  'use strict';
  const D = root.CareerData, N = 96, EN = 24, DIR = 'images/career/p/', VER = '1', esc = s => String(s).replace(/"/g, '&quot;'), col = t => (D.TEAMS.find(x => x.name === t) || { color: '#5b6472' }).color, pick = (a, n) => a[((n % a.length) + a.length) % a.length];
  // ---------- 顔の番号 ----------
  // 1つの周回の中で、いまいる候補と教え子の顔が重ならないように決め、決めた番号は最後まで変えない（0〜95。足りないときだけ、左右を反した96〜191）
  const run = S => S.run || (S.run = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)), num = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 90001; };
  function faceNo(S, id) {
    const M = S.fm || (S.fm = {}); if (M[id] !== undefined) return M[id]; if (S.endless) { const a = S.al.find(x => x.fc !== undefined && (x.id0 || x.id) === id); if (a) return a.fc; } const live = new Set([...S.C, ...S.al, ...S.other].map(c => c.id0 || c.id)); live.add(id); for (const k in M) if (!live.has(+k)) delete M[k];
    // 永年契約：引退して10年たった教え子の顔は、その人の記録に移し、新しい選手が使えるようにする（本人の顔は変わらない）
    if (S.endless) S.al.forEach(a => { const k = a.id0 || a.id; if (a.fc !== undefined || M[k] === undefined || a.st === 'act' || S.year - (a.end || a.y) < 10) return; a.fc = M[k]; delete M[k]; });
    const used = new Set(Object.values(M)), at = (num(run(S)) + id * 29) % N; for (const add of [0, N]) for (let i = 0; i < N; i++) { const n = (at + i) % N + add; if (!used.has(n)) return (M[id] = n); } return (M[id] = at);
  }
  // 学校・会社の色（帽子と襟）と、写真の後ろの色
  const CAPS = ['#1b2a4a', '#7a1f22', '#16171b', '#1c4a36', '#2b3f8c', '#5b2140', '#22303c', '#a8481f', '#3a3f47', '#0f4c5c'], BACK = [['#b7c3c6', '#8fa08c'], ['#c9b79a', '#a98d68'], ['#aeb7bf', '#87919b'], ['#bfc6c0', '#93a08f'], ['#a9b9c9', '#7e93a8'], ['#cdc3b0', '#a39a86']];
  const tag = (k, cls) => `<canvas class="mug${cls ? ` ${cls}` : ''}" data-mg="${esc(k)}" aria-hidden="true"></canvas>`, key = (f, g, c) => [f, g, c].join('|'), no = (S, c) => faceNo(S, c.id0 || c.id);
  const none = cls => tag('', cls), clip = (n, back, cls) => `<i class="mug clip${back ? ' rev' : ''}${cls ? ` ${cls}` : ''}" style="--n:${n}" aria-hidden="true"></i>`, cand = (S, c, cls) => { const f = no(S, c); return tag(key(f, c.cat === 'hs' ? 'hs' : 'am', (root.CareerShot && c.cat ? root.CareerShot.colorOf(c) : pick(CAPS, (c.pref || 0) * 7 + (c.cat || '').length * 3 + (c.id0 || c.id)))), cls); }, alum = (S, a, cls) => tag(key(no(S, a), 'pro', col(a.tm || a.team || S.team)), cls), aidNo = (S, p) => (num(run(S)) + S.year * 3 + p.i) % EN, aid = (S, p, cls) => tag(key((num(run(S)) + S.year * 3 + p.i) % (EN * 2), 'en', col(S.team)), cls), crew = (id, k = 0, cls) => tag(key(k, id, ''), cls);

  // ---------- 写真を読んで、描く ----------
  // 1枚の写真は、左半分が人（周りは透ける）、右半分が帽子と襟の場所
  const pics = new Map(), pic = n => { let q = pics.get(n); if (q) return q; q = { i: new Image(), ok: false }; q.p = new Promise(r => { q.i.onload = () => { q.ok = true; r(q); }; q.i.onerror = () => { pics.delete(n); r(null); }; }); q.i.src = `${DIR}${n}.webp?v=${VER}`; pics.set(n, q); return q; };
  const spec = k => { const [f, g, c] = k.split('|'), n = +f, m = g === 'en' ? EN : N, own = { hs: 1, am: 1, pro: 1, en: 1 }[g]; return { crew: !own, n: own ? `${n % m}-${g}` : `${g}${n}`, flip: own && n >= m, color: c, back: pick(BACK, n * 5 + g.length) }; };
  // 帽子と襟に色を重ねた人だけの絵（周りは透ける）
  const made = new Map(); function man(q, color, s) {
    const id = `${q.i.src}|${color}|${s}`, c0 = made.get(id); if (c0) return c0; const h = q.i.naturalHeight, w = q.i.naturalWidth / 2, mk = o => { const c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', o); x.imageSmoothingQuality = 'high'; return [c, x]; }, [c, x] = mk(); x.drawImage(q.i, 0, 0, w, h, 0, 0, s, s);
    if (color) { const [t, y] = mk({ willReadFrequently: true }), [u, z] = mk(); y.drawImage(q.i, w, 0, w, h, 0, 0, s, s); const d = y.getImageData(0, 0, s, s), a = d.data; for (let i = 0; i < a.length; i += 4) { a[i + 3] = a[i]; a[i] = a[i + 1] = a[i + 2] = 255; } y.putImageData(d, 0, 0); z.drawImage(c, 0, 0); z.globalCompositeOperation = 'multiply'; z.fillStyle = tint(color); z.fillRect(0, 0, s, s); z.globalCompositeOperation = 'destination-in'; z.drawImage(c, 0, 0); z.drawImage(t, 0, 0); x.drawImage(u, 0, 0); }
    made.set(id, c); if (made.size > 90) made.delete(made.keys().next().value); return c;
  }
  // 明るい灰色の帽子に掛ける色。色あいが変わらないように、3色を同じ割合で明るくする
  const tint = c => { const v = parseInt(c.slice(1), 16), L = [v >> 16, v >> 8 & 255, v & 255], k = Math.min(1.24, 255 / Math.max(...L, 1)); return `rgb(${L.map(q => Math.round(q * k + 4)).join()})`; };
  const S0 = e => (e.classList.contains('lg') ? [216, 264] : [120, 146]);
  // 頭の範囲（帽子のつばと耳まで）：上の端 t、左右の真ん中 c、幅 d。写真の一辺を1とした割合。肩は数えない
  const head = q => q.b || (q.b = (() => { const m = 50, k = document.createElement('canvas'); k.width = k.height = m; const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(q.i, 0, 0, q.i.naturalWidth / 2, q.i.naturalHeight, 0, 0, m, m); const a = x.getImageData(0, 0, m, m).data; let t = m, l = m, r = 0; for (let y = 0; y < m / 2; y++) for (let i = 0; i < m; i++) if (a[(y * m + i) * 4 + 3] > 50) { t = Math.min(t, y); l = Math.min(l, i); r = Math.max(r, i + 1); } return r ? { t: t / m, c: (l + r) / 2 / m, d: (r - l) / m } : { t: 0, c: .5, d: .6 }; })());
  // 頭が、枠の中に全部入る大きさと位置で描く。上は少し空け、左右は頭を真ん中に寄せる（写真の端は見せない）
  const fit = (b, w, h) => { const n = Math.round(Math.max(h * 1.01, Math.min(h * 1.10, w * .86 / b.d))); return { n, x: Math.max(w - n, Math.min(0, w / 2 - b.c * n)), y: Math.max(h - n, h * .055 - b.t * n) }; };
  function paint(e, q, s) { const [w, h] = S0(e), x = e.getContext('2d'), g = x.createLinearGradient(0, 0, 0, h), f = fit(head(q), w, h), c = man(q, s.color, f.n); g.addColorStop(0, s.back[0]); g.addColorStop(1, s.back[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.save(); if (s.flip) { x.translate(w, 0); x.scale(-1, 1); } x.drawImage(c, f.x, f.y); x.restore(); }
  // 写真が届くまでと、届かなかったときの、灰色の影
  function shade(e) { const [w, h] = S0(e), x = e.getContext('2d'); x.fillStyle = '#bdb7a6'; x.fillRect(0, 0, w, h); x.fillStyle = '#a39c8a'; x.beginPath(); x.ellipse(w / 2, h * .40, w * .19, h * .19, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(w / 2, h * 1.02, w * .42, h * .34, 0, 0, 7); x.fill(); }
  // 海外の球場の遠景に、候補を大きく重ねる
  async function abroad(e) { const s = spec(e.dataset.ab), k = +e.dataset.k, [q, b] = await Promise.all([pic(s.n).p, pic(`../sea-${k}`).p]); if (!e.isConnected) return; const w = e.width = Math.round(e.clientWidth * 2), h = e.height = Math.round(e.clientHeight * 2), x = e.getContext('2d'); x.imageSmoothingQuality = 'high'; if (b) { const i = b.i, z = Math.max(w / i.naturalWidth, h / i.naturalHeight), W = i.naturalWidth * z, H = i.naturalHeight * z; x.drawImage(i, (w - W) / 2, (h - H) * .7, W, H); } if (!q) return; const n = Math.round(h * .99), c = man(q, s.color, n), v = document.createElement('canvas'), y = v.getContext('2d'); v.width = v.height = n; y.drawImage(c, 0, 0); const g = y.createLinearGradient(0, 0, n, 0); [[0, 0], [.09, 1], [.91, 1], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(0,0,0,${a})`)); y.globalCompositeOperation = 'destination-in'; y.fillStyle = g; y.fillRect(0, 0, n, n); y.globalCompositeOperation = 'source-atop'; y.fillStyle = ['rgba(38,52,84,.16)', 'rgba(150,96,40,.13)', 'rgba(120,84,60,.10)'][k]; y.fillRect(0, 0, n, n); const at = w * .30 - n / 2; x.save(); if (s.flip) { x.translate(w * .60, 0); x.scale(-1, 1); } x.drawImage(v, s.flip ? w * .60 - w * .30 - n / 2 : at, h - n); x.restore(); }
  function scan() {
    document.querySelectorAll('canvas.abr:not([data-d])').forEach(e => { e.dataset.d = 1; abroad(e); });
    document.querySelectorAll('canvas.mug:not([data-d])').forEach(e => { const [w, h] = S0(e), k = e.dataset.mg; e.dataset.d = 1; e.width = w; e.height = h; if (!k) return shade(e); const s = spec(k), q = pic(s.n); if (q.ok) return paint(e, q, s); shade(e); q.p.then(r => { if (r && e.isConnected) paint(e, r, s); }); });
  }
  let due = 0; const look = () => { if (!due) due = requestAnimationFrame(() => { due = 0; scan(); }); }; if (typeof MutationObserver !== 'undefined') new MutationObserver(look).observe(document.documentElement, { childList: true, subtree: true }); look();
  root.CareerMugs = { fit, cand, alum, aid, aidNo, none, clip, crew, faceNo, no, col, N,
    // 海外の球場に立つ助っ人候補。k：どの球場か（0 米国・1 カリブ・2 メキシコ）
    abroad: (S, p, k) => `<canvas class="abr" data-ab="${esc(key((num(run(S)) + S.year * 3 + p.i) % (EN * 2), 'en', col(S.team)))}" data-k="${k}" aria-hidden="true"></canvas>`,
    // カードや号外に置く、周りの透けた胸から上の絵（プロの姿）。f：顔の番号、color：球団の色
    bust: async (f, color, s = 400) => { const p = spec(key(f, 'pro', color)), q = await pic(p.n).p; if (!q) return null; const c = man(q, color, s); if (!p.flip) return c; const m = document.createElement('canvas'); m.width = m.height = s; const x = m.getContext('2d'); x.translate(s, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return m; } };
})(window);
