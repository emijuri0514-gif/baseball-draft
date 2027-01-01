// 高校野球パック：立体のパック（three.js r128。ほかのページと同じ js/vendor の物）。輪に並べる・傾ける・上のふちを切る
// ・形：中身でふくらんだ袋。上下は、縦のすじが入った圧着のふち。先はぎざぎざ
// ・箔の照り返し：明るい板を並べた小さな部屋を写し込む。毎フレームの反射の計算はしない
(function (root) {
  'use strict';
  let T = null; const PC = () => root.PackCard, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = t => 1 - Math.pow(1 - t, 3);
  const lib = () => (root.THREE ? Promise.resolve() : new Promise((o, x) => { const s = document.createElement('script'); s.src = 'js/vendor/three-r128.min.js'; s.onload = o; s.onerror = () => x(new Error('three')); document.head.appendChild(s); }));
  const PW = 1.0, PH = 1.9, CUT = .8; // CUT：切る高さ（上のふちの、すぐ下）
  const noise = (x, y) => Math.sin(x * 7.1 + y * 3.3) * .5 + Math.sin(x * 13.7 - y * 5.9 + 1.3) * .3 + Math.sin(x * 3.1 + y * 17.3 + .7) * .2;
  function bulge(x, y) { // x：-.5〜.5、y：-.95〜.95
    const top = .95 - .15, bot = -.95 + .15; if (y > top || y < bot) return Math.sin(x * 210) * .0032;
    const e = Math.min((top - y) / .34, (y - bot) / .34, 1), sx = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) * 2, 3.2))), k = Math.sin(Math.min(1, e) * Math.PI / 2), wr = (1 - Math.min(1, e)) * Math.sin(x * 34 + noise(x, y) * 2) * .012 * Math.min(1, e * 5);
    return .092 * sx * k + wr + noise(x, y) * .0035 * k;
  }
  // y0〜y1 の部分だけの面。front：表か裏
  function sheet(y0, y1, front, q = 1) {
    const nx = Math.round(64 * q), ny = Math.max(4, Math.round((y1 - y0) * 56 * q)), P = [], U = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = -PW / 2 + PW * i / nx, y = y0 + (y1 - y0) * j / ny; P.push(x, y, bulge(x, y) * (front ? 1 : -1)); U.push(front ? i / nx : 1 - i / nx, (y + PH / 2) / PH); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; front ? I.push(a, b, d, a, d, c) : I.push(a, d, b, a, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // 質感の絵：ふちのすじ（向き）と、箔の強さ、ぎざぎざの切り口
  function maps() {
    const w = 512, h = 972, C = PC(), cr = h * .075, n = C.mk(w, h), g = n.getContext('2d'), d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, e = y < cr || y > h - cr, k = e ? Math.sin(x / w * Math.PI * 2 * 58) * .55 : noise(x / w * 2.2, y / h * 5) * .05 + noise(x / w * 9, y / h * 20) * .035, v = e ? 0 : noise(y / h * 8, x / w * 3) * .06; d.data[i] = 128 + 127 * k; d.data[i + 1] = 128 + 127 * v; d.data[i + 2] = 235; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
    const a = C.mk(w, h), q = a.getContext('2d'); q.fillStyle = '#fff'; q.beginPath(); const z = 40, t = 7; q.moveTo(0, t); for (let i = 0; i < z; i++) { q.lineTo((i + .5) * w / z, 0); q.lineTo((i + 1) * w / z, t); } q.lineTo(w, h - t); for (let i = z; i > 0; i--) { q.lineTo((i - .5) * w / z, h); q.lineTo((i - 1) * w / z, h - t); } q.fill();
    const m = C.mk(8, h), r = m.getContext('2d'); r.fillStyle = '#000'; r.fillRect(0, 0, 8, h); const s = (y0, y1, rough, metal) => { r.fillStyle = `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`; r.fillRect(0, y0, 8, y1 - y0); }; s(0, h, .34, .42); s(0, cr * 1.62, .3, .78); s(h - cr, h, .3, .78);
    const tx = c => { const x = new T.CanvasTexture(c); x.anisotropy = 4; return x; }; return { n: tx(n), a: tx(a), m: tx(m) };
  }
  // 写り込む部屋：白い板の照明と、うすい桃・水色の板（箔の色の揺らぎ）
  function env(R, old) {
    const s = new T.Scene(); s.background = new T.Color(old ? 0x3a2c1c : 0x9db6cc); const box = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    box(0, 7, 3, 9, 2.2, old ? 0xffe9b8 : 0xffffff, 3.4); box(-6, 2, 4, 1.6, 8, old ? 0xffd48a : 0xffffff, 3); box(6, 1, 4, 1.1, 8, old ? 0xe9b25a : 0xcfe6ff, 2.6); box(-3, -1, 7, .7, 9, old ? 0xc98c3a : 0xffc4e2, 1.7); box(3.2, 0, 7, .7, 9, old ? 0xffe6ae : 0xb9f0ff, 1.8); box(0, -6, 3, 12, 3, old ? 0x1c130a : 0x6f8fae, .8);
    const g = new T.PMREMGenerator(R), t = g.fromScene(s, .035).texture; g.dispose(); return t;
  }
  function create(host, o) {
    // 立体は画面に出さない所（gl）で描き、ふつうの絵（cv）に写して見せる。立体の面がそのままでは黒く出るブラウザーがあるため
    const gl = document.createElement('canvas'), cv = document.createElement('canvas'), g2 = cv.getContext('2d'); cv.className = 'pk3'; host.appendChild(cv); let direct = false, seen = 0, sp = 1, slow = 0; const R = new T.WebGLRenderer({ canvas: gl, alpha: true, antialias: true, powerPreference: 'low-power' }); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    const S = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 40), M = maps(), envs = {}, G = { f: sheet(-PH / 2, PH / 2, true, .42), b: sheet(-PH / 2, PH / 2, false, .3), fl: sheet(-PH / 2, CUT, true), bl: sheet(-PH / 2, CUT, false), fu: sheet(CUT, PH / 2, true), bu: sheet(CUT, PH / 2, false) }, mats = {}; let kind = 'now', ring = null, solo = null, raf = 0, dead = false, spin = 0, vel = 0, tilt = { x: 0, y: 0, tx: 0, ty: 0 }, mode = 'ring', auto = 0, full = false, fx = 0, fy = 0, t0 = 0, cut = 0, fly = 0, dirty = 3, last = 0;
    S.add(new T.HemisphereLight(0xffffff, 0x8899aa, .55)); const key = new T.DirectionalLight(0xffffff, .9); key.position.set(-2, 4, 5); S.add(key);
    async function matOf(k) {
      if (mats[k]) return mats[k]; const c = await PC().pack(k); if (mats[k] || dead) return mats[k]; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); const old = k === 'old'; envs[old] = envs[old] || env(R, old);
      const base = { normalMap: M.n, normalScale: new T.Vector2(.55, .55), roughnessMap: M.m, metalnessMap: M.m, roughness: 1, metalness: 1, alphaMap: M.a, alphaTest: .5, envMap: envs[old], envMapIntensity: old ? 1.05 : .95, clearcoat: .6, clearcoatRoughness: .12 };
      const bk = PC().mk(320, 608), g = bk.getContext('2d'), K = PC().PACK[k]; g.drawImage(c, 0, 0, 320, 608); g.fillStyle = PC().grad(g, 0, 60, 320, 548, [K.c[0], K.c[1], K.c[0]]); g.fillRect(0, 74, 320, 486); g.fillStyle = 'rgba(255,255,255,.85)'; PC().text(g, '高校野球パック', 160, 200, { size: 30, max: 260, a: 'center', c: '#fff' }); PC().text(g, '5枚入り', 160, 240, { size: 20, max: 200, a: 'center', c: '#fff' }); const bt = new T.CanvasTexture(bk); bt.encoding = T.sRGBEncoding;
      return mats[k] = { f: new T.MeshPhysicalMaterial({ ...base, map: t }), b: new T.MeshPhysicalMaterial({ ...base, map: bt }) };
    }
    const one = m => { const g = new T.Group(); g.add(new T.Mesh(G.f, m.f), new T.Mesh(G.b, m.b)); return g; };
    const N = 8, RAD = 1.72;
    async function setKind(k) {
      kind = k; const m = await matOf(k); if (dead) return; if (ring) S.remove(ring); ring = new T.Group(); const soft = { f: m.f.clone(), b: m.b.clone() }; Object.values(soft).forEach(x => { x.transparent = true; x.opacity = .13; x.alphaTest = .1; x.depthWrite = false; });
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, p = one(m); p.position.set(Math.sin(a) * RAD, 0, Math.cos(a) * RAD); p.rotation.y = a; ring.add(p); const q = one(soft); q.position.set(Math.sin(a) * RAD, -PH - .05, Math.cos(a) * RAD); q.rotation.y = a; q.scale.y = -1; ring.add(q); }
      S.add(ring); if (solo) { S.remove(solo.g); solo = null; } mode = 'ring'; dirty = 9;
    }
    async function pickOne() { // 1つを手に取る
      const m = await matOf(kind); if (!m) return; const g = new T.Group(), low = new T.Group(), up = new T.Group(); low.add(new T.Mesh(G.fl, m.f), new T.Mesh(G.bl, m.b)); up.add(new T.Mesh(G.fu, m.f), new T.Mesh(G.bu, m.b)); g.add(low, up); S.add(g); solo = { g, low, up, li: root.PackLight ? root.PackLight.make(T, g, kind === 'old') : null, dir: 1 }; auto = 0; mode = 'pick'; t0 = performance.now(); cut = 0; fly = 0; dirty = 9; return new Promise(r => setTimeout(r, 620 / sp));
    }
    // 破る：ふちが飛び、光が強まり、5枚が飛び出して1つの束になる。途中で画面を押すと、そこで終わる
    let done = null; function tear(hints) {
      if (solo && solo.li && hints) { const C = PC(), c = C.mk(1, 1); C.back(c, kind === 'old'); solo.li.deal(c, hints); } mode = 'tear'; t0 = performance.now(); dirty = 9; tilt.tx = tilt.ty = 0; return new Promise(r => { const t = setTimeout(() => done && done(), (solo && solo.li ? 1600 : 900) / sp); done = () => { done = null; clearTimeout(t); r(); }; });
    }
    const size = () => { const w = host.clientWidth || 360, h = host.clientHeight || 480; if (full) { const b = host.getBoundingClientRect(), W = root.innerWidth, H = root.innerHeight; R.setPixelRatio(Math.min(root.devicePixelRatio || 1, W * H > 1300000 ? 1.25 : 2)); R.setSize(W, H); cam.setViewOffset(w, h, -b.left, -b.top, W, H); fx = b.left; fy = b.top; dirty = 9; return; } R.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = 9; };
    // 光とカードが枠で切れないよう、手に取ったあとは画面いっぱいに描く（パックの位置と大きさは変えない）
    // ここでも、ふつうは写して見せる。写す手間で動きが重くなる端末だけ、立体の面をそのまま重ねる
    const straight = () => { direct = true; gl.className = 'pk3 full gl'; cv.after(gl); }, only = copyOnly(R); let fr = 0;
    const spread = () => { full = true; cv.classList.add('full'); if (only === false) straight(); size(); };
    const weigh = dt => { if (only !== null || direct || !full || mode !== 'pick') return; fr++; slow += dt > 30 ? 1 : 0; if (fr === 30 && slow > 18) straight(); };
    function copy() {
      if (direct) { if (cv.width > 1) { cv.width = cv.height = 1; } return; } const w = gl.width, h = gl.height; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } else g2.clearRect(0, 0, w, h); g2.drawImage(gl, 0, 0);
      if (mode === 'ring') { const q = g2.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(.15, '#000'); q.addColorStop(.85, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g2.globalCompositeOperation = 'destination-in'; g2.fillStyle = q; g2.fillRect(0, 0, w, h); g2.globalCompositeOperation = 'source-over'; } // 左右の端は、うすく消す
      if (mode === 'ring' && ring && ++seen === 4 && dull()) o.onBlank && o.onBlank();
    }
    // 描いたはずの絵が、空か真っ黒なら true。平らな絵に替える
    function dull() { try { const t = document.createElement('canvas'); t.width = t.height = 24; const q = t.getContext('2d', { willReadFrequently: true }); q.drawImage(cv, 0, 0, 24, 24); const d = q.getImageData(6, 4, 12, 16).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 120 && d[i] + d[i + 1] + d[i + 2] > 60) n++; return n < d.length / 4 * .12; } catch (e) { return false; } }
    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(50, now - last); last = now; if (document.hidden) return; weigh(dt); if (full) { const b = host.getBoundingClientRect(); if (Math.abs(b.top - fy) + Math.abs(b.left - fx) > .5) size(); } const wide = host.clientWidth > 500, far = cam.aspect < .8 ? 1 : Math.max(.82, (1.66 / (cam.aspect * .268) - .86) / 5.35), hand = wide ? .98 : cam.aspect < .8 ? 1 : .82; // 広い画面では、両どなりのパックが切れない所まで引く
      // 近づく速さは、1秒に描く枚数が違っても同じにする
      const fr = dt / 16.667, ease = k => 1 - Math.pow(1 - k, fr); tilt.x += (tilt.tx - tilt.x) * ease(.14); tilt.y += (tilt.ty - tilt.y) * ease(.14);
      if (mode === 'ring' && ring) { const step = Math.PI * 2 / N; if (!drag) { spin += vel * fr; vel *= Math.pow(.94, fr); if (Math.abs(vel) < .004) { const to = Math.round(spin / step) * step; spin += (to - spin) * ease(.12); } } ring.rotation.y = spin; ring.visible = true; cam.position.set(0, .18, RAD + 5.35 * far); cam.lookAt(0, -.1, RAD - 1); }
      if (solo) {
        const t = ease(clamp((now - t0) * sp / 600, 0, 1)); if (mode === 'pick') { solo.g.position.set(0, 0, RAD + t * .55); if (ring) { ring.position.z = -t * 3; ring.children.forEach(c => { c.visible = t < .6; }); } cam.position.set(0, .18 * (1 - t), RAD + 5.35 * (far + (hand - far) * t)); cam.lookAt(0, -.1 * (1 - t), RAD - 1); if (t >= 1 && ring) ring.visible = false; }
        solo.g.rotation.y = tilt.x * .62 + Math.sin(now / 1500) * .035; solo.g.rotation.x = tilt.y * .42 + Math.sin(now / 1900) * .02;
        if (mode === 'pick' && auto) { const a = clamp((now - auto) * sp / 1050, 0, 1); cut = a * a * (3 - 2 * a); o.onCut && o.onCut(cut, 0, 1); if (a >= 1) { auto = 0; o.onOpen && o.onOpen(); } } if (solo.li && mode === 'pick') solo.li.cut(cut, solo.dir, now);
        if (mode === 'pick') { solo.up.position.y = cut * .035; solo.up.rotation.z = -cut * .05; solo.up.position.x = cut * .012; }
        if (mode === 'tear') { const f = clamp((now - t0) * sp / 900, 0, 1), e = f * f; solo.up.position.set(.05 + e * 1.5, .035 + Math.sin(f * 2.2) * .5 - e * .2, f * 1.1); solo.up.rotation.set(-f * 2.2, f * 1.4, -.05 - f * 2.6); const ms = (now - t0) * sp; if (solo.li) { const vh = 2 * Math.tan(cam.fov * Math.PI / 360), W = host.clientWidth, H = host.clientHeight, px = H / (vh * (cam.position.z - (RAD + .55 + .55))); solo.low.position.y = solo.li.kick(ms) - Math.pow(clamp((ms - 640) / 560, 0, 1), 2) * 3.4; solo.li.burst(ms, now, solo.low.position.y); solo.li.fly(ms, clamp(Math.min(W * .7, 320, H * .42) / (.8 * px), .5, 2), W / 2 / px); } else solo.low.position.y = -Math.pow(clamp((f - .35) / .65, 0, 1), 2) * 2.4; }
      }
      if (mode === 'ring' && !drag && Math.abs(vel) < .0005 && dirty <= 0 && now - idle > 200) { const step = Math.PI * 2 / N; if (Math.abs(spin - Math.round(spin / step) * step) < .0006) return; } dirty--; R.render(S, cam); copy();
    }
    // 切る線の場所と幅（画面の画素。線はパックより少しだけ長い）
    const cutLine = () => { const v = new T.Vector3(PW / 2, CUT, RAD + .55).project(cam), top = new T.Vector3(0, PH / 2, RAD + .55).project(cam), W = host.clientWidth, x = full ? (v.x + 1) / 2 * root.innerWidth - fx - W / 2 : v.x * W / 2, h = Math.min(x * 1.16, W / 2 - 14); return { y: full ? (1 - v.y) / 2 * root.innerHeight - fy : (1 - v.y) / 2 * host.clientHeight, l: W / 2 - h, w: h * 2, u: (top.y - v.y) / 2 * (full ? root.innerHeight : host.clientHeight) }; }; // u：切る線から、パックの上端まで
    let drag = null, idle = 0; const pt = e => (e.touches ? e.touches[0] : e);
    const down = e => { if (mode === 'tear') { if (done && performance.now() - t0 > 260) done(); return; } if (auto) return; const p = pt(e), b = host.getBoundingClientRect(); drag = { x: p.clientX, y: p.clientY, s: spin, lx: p.clientX, moved: 0, cutting: mode === 'pick' && (p.clientY - b.top) / b.height < .36, x0: p.clientX }; idle = performance.now(); };
    const move = e => { if (!drag) return; const p = pt(e), b = host.getBoundingClientRect(), dx = p.clientX - drag.x; drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(p.clientY - drag.y)); dirty = 9; idle = performance.now();
      if (mode === 'ring') { spin = drag.s + dx / b.width * 1.9; vel = (p.clientX - drag.lx) / b.width * .9; drag.lx = p.clientX; } else if (mode === 'pick') { if (drag.cutting) { const c = clamp(Math.abs(p.clientX - drag.x0) / Math.min(b.width * .52, cutLine().w * .8), 0, 1); if (c > cut) { cut = c; if (solo) solo.dir = p.clientX < drag.x0 ? -1 : 1; o.onCut && o.onCut(cut, p.clientX - b.left, solo ? solo.dir : 1); if (cut >= 1) { drag = null; o.onOpen && o.onOpen(); } } } else { tilt.tx = clamp(dx / b.width * 2, -1, 1); tilt.ty = clamp((p.clientY - drag.y) / b.height * 2, -1, 1); } }
      if (e.cancelable && drag && drag.moved > 6) e.preventDefault(); };
    const up = () => { if (!drag) return; const d = drag; drag = null; tilt.tx = tilt.ty = 0; if (mode === 'ring') { if (d.moved < 8) o.onPick && o.onPick(); } else if (mode === 'pick') { if (d.cutting && cut < 1) { cut = 0; o.onCut && o.onCut(0, 0); } else if (!d.cutting && d.moved < 6) o.onTap && o.onTap(); } };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture && cv.setPointerCapture(e.pointerId); down(e); }); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { drag = null; tilt.tx = tilt.ty = 0; });
    gl.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!dead && o.onLost) o.onLost(); }); const ro = root.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(host); size(); raf = requestAnimationFrame(frame);
    return { pace(v) { sp = v; }, setKind, warm: k => matOf(k).then(() => 0), pickOne, tear, cutLine, spread,
      // 束になったカードの、画面の上での場所（めくる画面のカードを、同じ所から動かすため）。まだ束になっていなければ null
      stack() { if (!solo || !solo.li || (performance.now() - t0) * sp < 1560) return null; const c = solo.li.top(), a = new T.Vector3(-.4, .8 * 880 / 630 / 2, 0).applyMatrix4(c.matrixWorld).project(cam), b = new T.Vector3(.4, -.8 * 880 / 630 / 2, 0).applyMatrix4(c.matrixWorld).project(cam), x = v => (v + 1) / 2 * root.innerWidth, y = v => (1 - v) / 2 * root.innerHeight; return { x: (x(a.x) + x(b.x)) / 2, y: (y(a.y) + y(b.y)) / 2, w: x(b.x) - x(a.x) }; }, autoCut() { if (mode === 'pick' && !auto) { drag = null; cut = 0; auto = performance.now(); dirty = 9; } }, light(n) { if (solo && solo.li) solo.li.set(n); }, turn: d => { vel = d * .05; dirty = 9; }, get mode() { return mode; }, canvas: cv, redraw: () => { dirty = 9; }, dispose() { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); Object.values(G).forEach(g => g.dispose()); R.dispose(); free(R.getContext()); cv.remove(); gl.remove(); } };
  }
  // ブラウザーが同時に持てる描画の場所は16個ほど。使い終わったら自分で返す（返さないと、古いものから勝手に捨てられていく）
  const free = g => { const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
  // true：いつも写して見せる（パソコンと、画像処理の部品がない環境）。false：いつもそのまま（確かめ用）。null：動きを見て決める
  const copyOnly = R => { const q = new URLSearchParams(location.search).get('copy'); if (q) return q === '1' ? true : q === '0' ? false : null; const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return /^(Win|Mac|Linux (x86|i))/.test(navigator.platform || '') || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '') || null; };
  let able = null; const can = () => { if (able === null) try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); able = !!g; free(g); } catch (e) { able = false; } return able; };
  root.Pack3D = { can, open: async (host, o) => { await lib(); T = root.THREE; return create(host, o); } };
})(window);
