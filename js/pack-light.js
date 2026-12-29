// 高校野球パック：切れ目からもれる光と、飛び出す5枚（three.js。pack-3d.js の手に持ったパックに足す）
// ・色は4つ（白 → 青 → 金 → 虹）。どの色になるかは PackCore.light が、中身のシードから決める
// ・画面いっぱいの白い光や点滅は使わない。明るさはなめらかに変える
(function (root) {
  'use strict';
  const PW = 1, CUT = .8, N = 34, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), out = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3), io = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, back = t => { t = clamp(t, 0, 1) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; };
  const HUE = [['#ffffff', '#bfe4ff'], ['#d6ecff', '#2b7bff'], ['#fff3c4', '#ffab12'], null]; // しんの色・まわりの色。虹は横に色を変える
  const col = (lv, x, core) => (HUE[lv] ? HUE[lv][core ? 0 : 1] : `hsl(${Math.round(x * 320)},100%,${core ? 78 : 58}%)`);
  const rgba = (c, a) => { if (c[0] === 'h') return c.replace('hsl', 'hsla').replace(')', `,${a})`); const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  // 上へ広がる光の筋
  function rays(lv, seed) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); let s = seed; const r = () => { s = Math.imul(s ^ s >>> 13, 0x5bd1e995) + 0x9e3779b9 | 0; return (s >>> 0) / 4294967296; }; g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 30; i++) { const u = (i + r()) / 30, x0 = 126 + u * 260, sp = (u - .5) * 1.5 + (r() - .5) * .2, len = 250 + r() * 255, w0 = 3 + r() * 9, w1 = 16 + r() * 46, x1 = x0 + sp * len, y1 = 512 - len, q = g.createLinearGradient(0, 512, 0, y1), a = .16 + r() * .3; q.addColorStop(0, rgba(col(lv, u, 1), a)); q.addColorStop(.35, rgba(col(lv, u, 0), a * .62)); q.addColorStop(1, rgba(col(lv, u, 0), 0)); g.fillStyle = q; g.beginPath(); g.moveTo(x0 - w0, 512); g.lineTo(x0 + w0, 512); g.lineTo(x1 + w1, y1); g.lineTo(x1 - w1, y1); g.fill(); }
    g.globalCompositeOperation = 'destination-in'; for (const [x, y] of [[512, 0], [0, 512]]) { const q = g.createLinearGradient(0, 0, x, y); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(x ? .2 : .3, '#000'); q.addColorStop(x ? .8 : .94, '#000'); q.addColorStop(1, x ? 'rgba(0,0,0,0)' : '#000'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); } // 端で切れて見えないよう、ふちを消していく
    return c;
  }
  // 切れ目そのものと、まわりのにじみ
  function glow(lv) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); for (let x = 0; x < 256; x++) { const u = x / 255, e = Math.pow(Math.sin(Math.PI * clamp(u, 0, 1)), .35), q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, rgba(col(lv, u, 0), 0)); q.addColorStop(.38, rgba(col(lv, u, 0), .42 * e)); q.addColorStop(.5, rgba(col(lv, u, 1), 1 * e)); q.addColorStop(.62, rgba(col(lv, u, 0), .42 * e)); q.addColorStop(1, rgba(col(lv, u, 0), 0)); g.fillStyle = q; g.fillRect(x, 0, 1, 128); } return c;
  }
  function halo(lv) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), P = HUE[lv] ? [[128, 0]] : [[70, 0], [110, .3], [150, .6], [186, .9]]; g.globalCompositeOperation = 'lighter'; for (const [x, u] of P) { const q = g.createRadialGradient(x, 128, 0, x, 128, HUE[lv] ? 128 : 70); q.addColorStop(0, rgba(col(lv, u, 0), .6)); q.addColorStop(.45, rgba(col(lv, u, 0), .2)); q.addColorStop(1, rgba(col(lv, u, 0), 0)); g.fillStyle = q; g.fillRect(0, 0, 256, 256); } return c; }
  // T：three.js、g：手に持ったパック（動きも傾きも、これについていく）
  function make(T, g, old) {
    const tex = c => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; }, add = (c, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: c ? tex(c) : null, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, side: T.DoubleSide })); m.renderOrder = 5; g.add(m); return m; };
    const ha = add(halo(0), 3.6, 3.6), r1 = add(rays(0, 11), 2.5, 1.9), r2 = add(rays(0, 47), 2.5, 1.7), sl = add(glow(0), PW * 1.1, .2); ha.position.set(0, CUT, -.35); ha.renderOrder = -1; ha.material.depthTest = true; let lv = 0, made = { 0: [ha.material.map, r1.material.map, r2.material.map, sl.material.map] }, spark = null, cards = [], prev = 0;
    const set = n => { if (n === lv) return; lv = n; const M = made[n] || (made[n] = [tex(halo(n)), tex(rays(n, 11)), tex(rays(n, 47)), tex(glow(n))]);[ha, r1, r2, sl].forEach((m, i) => { m.material.map = M[i]; m.material.needsUpdate = true; }); prev = 1; };
    // 切っている間：切れた分だけ、切り始めた側からもれる
    function cut(p, dir, now) { prev *= .92; const k = io(p * 1.3), w = Math.max(.02, p), x = -dir * PW / 2 * (1 - w), br = .93 + Math.sin(now / 420) * .05 + Math.sin(now / 173) * .02, b = 1 + prev * .35; sl.scale.set(w, .7 + k * .7, 1); sl.position.set(x, CUT + .012, .1); sl.material.opacity = Math.min(1, p * 5) * .95 * br; r1.scale.set(.35 + w * .65, .3 + k * .55 * b, 1); r1.position.set(x, CUT + .95 * r1.scale.y, .08); r1.material.opacity = k * .75 * br * b; r2.scale.set(-(.35 + w * .65), .25 + k * .5 * b, 1); r2.position.set(x * .9, CUT + .85 * r2.scale.y, .09); r2.material.opacity = k * .5 * (1.9 - br); ha.material.opacity = k * .75 * b; ha.position.x = x * .6; }
    // 破れたあと：光が強まって、火の粉が上がる
    function burst(ms, now, dy) { const a = io(ms / 240), d = 1 - io((ms - 560) / 440), k = a * d, y = CUT - .05 + dy; sl.scale.set(1, 1.5 + a * .8, 1); sl.position.set(0, y, .1); sl.material.opacity = (1 - io((ms - 380) / 420)) * .95; for (const [r, o, s] of [[r1, .85, 1], [r2, .6, -1]]) { r.scale.set(s * (1 + a * .35), 1 + a * .45, 1); r.position.set(0, y + (r === r1 ? .95 : .85) * r.scale.y, r === r1 ? .08 : .09); r.material.opacity = Math.max(.0, o * d * (.6 + .4 * a)); } ha.position.set(0, y + .2 * a, -.35); ha.scale.setScalar(1 + a * .55); ha.material.opacity = Math.max(k, d * .7); sparks(ms); }
    function sparks(ms) { if (!spark) { const p = new Float32Array(N * 3), c = new Float32Array(N * 3), V = [], q = new T.Color(); for (let i = 0; i < N; i++) { const u = (i * .618034) % 1; V.push({ x: (u - .5) * PW, vx: (u - .5) * 1.7 + Math.sin(i * 9.1) * .22, vy: 1.3 + (Math.sin(i * 5.3) + 1) * .75, t: (i % 7) * 38 }); q.set(HUE[lv] ? HUE[lv][i % 3 ? 1 : 0] : `hsl(${Math.round(u * 320)},100%,66%)`).convertSRGBToLinear(); c.set([q.r, q.g, q.b], i * 3); } const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(p, 3)); G.setAttribute('color', new T.BufferAttribute(c, 3)); const dot = document.createElement('canvas'); dot.width = dot.height = 32; const h = dot.getContext('2d'), z = h.createRadialGradient(16, 16, 0, 16, 16, 16); z.addColorStop(0, '#fff'); z.addColorStop(.4, 'rgba(255,255,255,.75)'); z.addColorStop(1, 'rgba(255,255,255,0)'); h.fillStyle = z; h.fillRect(0, 0, 32, 32); const m = new T.Points(G, new T.PointsMaterial({ size: .075, map: new T.CanvasTexture(dot), vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false })); m.renderOrder = 6; g.add(m); spark = { m, V, p }; }
      const { m, V, p } = spark; V.forEach((v, i) => { const s = Math.max(0, ms - v.t) / 1000; p[i * 3] = v.x + v.vx * s; p[i * 3 + 1] = s ? CUT + v.vy * s - 1.15 * s * s : -9; p[i * 3 + 2] = .14; }); m.geometry.attributes.position.needsUpdate = true; m.material.opacity = 1 - io((ms - 700) / 600); }
    // 5枚：袋の口から順に飛び出し、扇にひらいて、1つの束に重なる。hints：めくる前の予告（0・1・2）
    const CH = .8 * 880 / 630;
    function deal(cv, hints) {
      const t = tex(cv), a = document.createElement('canvas'); a.width = 252; a.height = 352; const q = a.getContext('2d'), r = 13; q.fillStyle = '#fff'; q.beginPath(); q.moveTo(r, 0); q.arcTo(252, 0, 252, 352, r); q.arcTo(252, 352, 0, 352, r); q.arcTo(0, 352, 0, 0, r); q.arcTo(0, 0, 252, 0, r); q.fill(); const al = new T.CanvasTexture(a), G = new T.PlaneGeometry(.8, CH), H = new T.PlaneGeometry(.88, CH + .08);
      cards = hints.map(h => { const k = new T.Group(), m = new T.Mesh(G, new T.MeshBasicMaterial({ map: t, alphaMap: al, transparent: true, depthWrite: false, toneMapped: false })); if (h) { const e = new T.Mesh(H, new T.MeshBasicMaterial({ map: tex(edge(h)), transparent: true, depthWrite: false, toneMapped: false })); k.add(e); } k.add(m); k.visible = false; g.add(k); return k; });
    }
    function edge(h) { const c = document.createElement('canvas'); c.width = 126; c.height = 176; const q = c.getContext('2d'), z = q.createLinearGradient(0, 0, 126, 176); (h === 2 ? ['#ff5a7a', '#ffb03a', '#ffe95c', '#4fd68a', '#46a8ff', '#a56bff'] : ['#ffd977', '#e9a72a', '#ffe7a4', '#d9921a']).forEach((x, i, L) => z.addColorStop(i / (L.length - 1), x)); q.fillStyle = z; q.shadowColor = h === 2 ? '#fff' : '#ffc04a'; q.shadowBlur = 4; q.beginPath(); q.moveTo(12, 5); q.arcTo(121, 5, 121, 171, 8); q.arcTo(121, 171, 5, 171, 8); q.arcTo(5, 171, 5, 5, 8); q.arcTo(5, 5, 121, 5, 8); q.fill(); return c; }
    // k：最後の束の大きさ、half：画面の半分の幅（カードの奥行きでの長さ）
    const START = 120, STEP = 60, FLY = 600;
    function fly(ms, k, half) {
      const s = clamp(half * 1.02, .5, .85), Q = clamp((half - .4 * s * 1.25 - .02) / .48, .3, 1.1);
      cards.forEach((c, i) => {
        const t = (ms - START - i * STEP) / FLY; if (t < 0) { c.visible = false; return; } c.visible = true; const u = 1 - Math.pow(1 - clamp(t, 0, 1), 1.6), a = (i - 2) * -.25, v = 1 - u, X = -Math.sin(a) * Q, Y = .16 + (Math.cos(a) - 1) * Q, e = io((ms - 1130 - (4 - i) * 26) / 330);
        const x = u * u * X, y = v * v * .2 + 2 * v * u * 2.25 + u * u * Y, z = .55 * io((u - .4) / .6), free = u > .43;
        c.position.set(x * (1 - e), y * (1 - e), z); c.rotation.set(v * -.55 * io((u - .3) / .4), io((u - .35) / .3) * v * (i % 2 ? 2.1 : -2.1), a * io((u - .3) / .7) * (1 - e)); c.scale.setScalar((.5 + (s - .5) * io((u - .35) / .65)) * (1 - e) + k * e);
        c.children.forEach((m, n) => { m.material.depthTest = !free; m.renderOrder = free ? 20 + (4 - i) * 2 + n - (c.children.length - 1) : 1; });
      });
    }
    // 1枚出るたびに、袋がすこし沈む
    const kick = ms => { let y = 0; for (let i = 0; i < 5; i++) { const t = (ms - START - i * STEP - 40) / 150; if (t > 0 && t < 1) y -= Math.sin(t * Math.PI) * .045; } return y; };
    return { set, cut, burst, deal, fly, kick, top: () => cards[0], off() { [ha, r1, r2, sl].forEach(m => { m.material.opacity = 0; }); }, get lv() { return lv; } };
  }
  root.PackLight = { make };
})(window);
